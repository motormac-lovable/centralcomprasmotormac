-- Transactional regression: all cards created by this test are rolled back.
BEGIN;
DO $test$
DECLARE actor uuid; c public.kanban_cards; sent public.kanban_cards; done public.kanban_cards; denied boolean := false;
BEGIN
 SELECT p.id INTO actor FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id
 WHERE r.role='owner' AND p.is_active AND NOT p.is_deleted LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Teste exige Proprietário ativo'; END IF;
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 INSERT INTO public.kanban_cards(codigo_unico,kind,title,status,requester_email,data)
 VALUES('TESTE-DIR-001','contratos','TESTE TRANSACIONAL CONTRATOS','solicitacoes_abertas','teste@example.invalid',
 '{"tipo":"Aditivo de contrato","objeto":"Validação transacional","razaoSocial":"Fornecedor de teste","nomeGestor":"Gestor de teste","telefone":"51999999999","contratoAnterior":"ANT-123","fluxo_contrato_diretoria":true}') RETURNING * INTO c;
 sent := public.contract_director_action(c.id,'enviar','');
 IF sent.status <> 'aguardando_aprovacao' OR sent.data->>'diretoria_email' <> 'vanessa@motormac.com.br' THEN RAISE EXCEPTION 'Roteamento da Diretoria incorreto'; END IF;
 BEGIN PERFORM public.contract_director_action(c.id,'aprovar',''); EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Decisão exclusiva da Diretoria' THEN RAISE; END IF; denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Proprietário aprovou contrato exclusivo da Diretoria'; END IF;
 denied:=false;
 BEGIN UPDATE public.kanban_cards SET status='pedidos_gerados' WHERE id=c.id; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%Diretoria%' THEN RAISE; END IF; denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Entrada manual indevida em Pedidos Gerados'; END IF;
 denied:=false;
 BEGIN PERFORM public.contract_director_action(c.id,'rejeitar','Motivo de teste'); EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Decisão exclusiva da Diretoria' THEN RAISE; END IF; denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Rejeição fora da Diretoria'; END IF;
 -- Desenvolvedor/Proprietário: aprova retificação e rejeita contrato novo sem documento físico.
 INSERT INTO public.kanban_cards(codigo_unico,kind,title,status,data)
 VALUES('TESTE-DIR-004','contratos','TESTE DESENVOLVEDOR RETIFICACAO','aguardando_aprovacao',
 '{"tipo":"Retificação de saldo de contrato","fluxo_contrato_diretoria":true,"aprovacao_diretoria":true}') RETURNING * INTO c;
 done := public.contract_director_action(c.id,'aprovar','');
 IF done.status <> 'pedidos_gerados' OR done.data->>'contrato_decisao_autoridade' <> 'Desenvolvedor' THEN RAISE EXCEPTION 'Desenvolvedor não aprovou retificação autorizada'; END IF;
 INSERT INTO public.kanban_cards(codigo_unico,kind,title,status,data)
 VALUES('TESTE-DIR-005','contratos','TESTE DESENVOLVEDOR SEM DOCUMENTO','aguardando_aprovacao',
 '{"tipo":"Contrato novo sem documento físico","fluxo_contrato_diretoria":true,"aprovacao_diretoria":true}') RETURNING * INTO c;
 sent := public.contract_director_action(c.id,'rejeitar','Justificativa transacional');
 IF sent.status <> 'solicitacoes_abertas' OR sent.data->>'aprovacao_diretoria' <> 'false' OR sent.data->>'contrato_decisao_autoridade' <> 'Desenvolvedor' THEN RAISE EXCEPTION 'Desenvolvedor não rejeitou contrato autorizado'; END IF;
 INSERT INTO public.kanban_cards(codigo_unico,kind,title,status,data) VALUES('TESTE-DIR-002','contratos','TESTE TRANSACIONAL APOLLO','pedidos_gerados','{}') RETURNING * INTO c;
 done := public.contract_director_action(c.id,'apollo','');
 IF done.status <> 'pedidos_gerados' OR done.data->>'contrato_lancado_apollo' <> 'true' OR done.data->>'contrato_lancado_apollo_em' IS NULL THEN RAISE EXCEPTION 'Lançamento Apollo incorreto'; END IF;
 sent := public.contract_director_action(c.id,'apollo','');
 IF sent.observations IS DISTINCT FROM done.observations THEN RAISE EXCEPTION 'Lançamento Apollo duplicou histórico'; END IF;
 INSERT INTO public.kanban_cards(codigo_unico,kind,title,status,data) VALUES('TESTE-DIR-003','frete','TESTE TRANSACIONAL FRETE','solicitacoes_abertas','{}') RETURNING * INTO c;
 denied:=false;
 BEGIN PERFORM public.contract_director_action(c.id,'enviar',''); EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Ação exclusiva de Contratos' THEN RAISE; END IF; denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Fluxo de Contratos alterou Frete'; END IF;
 RAISE NOTICE 'Diretoria, dois tipos do Desenvolvedor, entrada manual, Apollo idempotente e isolamento de categorias: OK';
END $test$;
ROLLBACK;
