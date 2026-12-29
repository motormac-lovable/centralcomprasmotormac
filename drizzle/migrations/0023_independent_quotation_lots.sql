ALTER TABLE public.kanban_cards ADD COLUMN IF NOT EXISTS codigo_raiz text;
COMMENT ON COLUMN public.kanban_cards.codigo_raiz IS 'Código da solicitação original (#CODIGO) dos cards criados por desmembramento em lotes; somente rastreio.';
CREATE INDEX IF NOT EXISTS kanban_cards_codigo_raiz_idx ON public.kanban_cards(codigo_raiz) WHERE codigo_raiz IS NOT NULL;

DROP TRIGGER IF EXISTS guard_quotation_links ON public.kanban_cards;
DROP TRIGGER IF EXISTS sync_quotation_parent ON public.kanban_cards;
DROP FUNCTION IF EXISTS public.guard_quotation_links();
DROP FUNCTION IF EXISTS public.sync_quotation_parent();
DROP FUNCTION IF EXISTS public.quotation_parent_status(uuid);

UPDATE public.kanban_cards c SET codigo_raiz='#'||p.codigo_unico
FROM public.quotation_lots l JOIN public.kanban_cards p ON p.id=l.parent_id
WHERE c.id=l.child_id AND c.codigo_raiz IS NULL;

DO $$
DECLARE p record; key_name text; items jsonb; active integer[]; remaining jsonb; nd jsonb;
BEGIN
  FOR p IN SELECT k.id,k.data FROM public.kanban_cards k WHERE k.status IN ('em_cotacao','aguardando_aprovacao') AND EXISTS(SELECT 1 FROM public.quotation_lots l WHERE l.parent_id=k.id) LOOP
    key_name := CASE WHEN jsonb_typeof(p.data->'itens')='array' AND jsonb_array_length(p.data->'itens')>0 THEN 'itens' ELSE 'pecas' END;
    items := p.data->key_name;
    IF items IS NULL OR jsonb_typeof(items)<>'array' THEN CONTINUE; END IF;
    SELECT COALESCE(array_agg(DISTINCT i),'{}'::integer[]) INTO active
      FROM public.quotation_lots l JOIN public.kanban_cards c ON c.id=l.child_id CROSS JOIN LATERAL unnest(l.item_indices) AS i
      WHERE l.parent_id=p.id AND c.status<>'cotacoes_rejeitadas';
    SELECT COALESCE(jsonb_agg(value ORDER BY ordinality),'[]'::jsonb) INTO remaining
      FROM jsonb_array_elements(items) WITH ORDINALITY WHERE NOT ((ordinality-1)::integer=ANY(active));
    nd := (p.data - 'fracionamento') || jsonb_build_object(key_name, remaining);
    IF key_name='pecas' THEN
      nd := nd || jsonb_build_object('partNumbers', COALESCE((SELECT string_agg(value->>'pn', ', ') FROM jsonb_array_elements(remaining)),''));
    END IF;
    UPDATE public.kanban_cards SET data=nd, status='em_cotacao',
      suppliers=CASE WHEN jsonb_typeof(suppliers)='array' THEN COALESCE((SELECT jsonb_agg(value - 'itens_lote') FROM jsonb_array_elements(suppliers)),'[]'::jsonb) ELSE suppliers END,
      observations=COALESCE(observations,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('at',now(),'author','Sistema','text','Lotes convertidos em cards independentes: os materiais que estão em lotes ativos saíram desta solicitação, que segue como solicitação normal.'))
    WHERE id=p.id;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.create_quotation_lot(_parent_id uuid, _indices integer[]) RETURNS public.kanban_cards
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.kanban_cards; c public.kanban_cards; items jsonb; selected jsonb; remaining jsonb; child_data jsonb; parent_data jsonb; key_name text; n integer; total integer; actor_name text; cleaned integer[]; resumo text;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')) OR public.has_role(auth.uid(),'auditor') OR public.has_role(auth.uid(),'aprovador') THEN RAISE EXCEPTION 'Ação exclusiva da equipe de Compras'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND is_active AND NOT is_deleted) THEN RAISE EXCEPTION 'Perfil inativo'; END IF;
  SELECT * INTO p FROM public.kanban_cards WHERE id=_parent_id FOR UPDATE;
  IF NOT FOUND OR p.status<>'em_cotacao' OR p.kind='contratos' OR p.data ? 'lote_cotacao' OR p.data ? 'fracionamento' OR EXISTS(SELECT 1 FROM public.quotation_lots WHERE child_id=p.id) THEN RAISE EXCEPTION 'Lotes podem ser criados somente a partir da solicitação original em Em Cotação'; END IF;
  key_name := CASE WHEN jsonb_typeof(p.data->'itens')='array' AND jsonb_array_length(p.data->'itens')>0 THEN 'itens' ELSE 'pecas' END;
  items := p.data->key_name;
  IF items IS NULL OR jsonb_typeof(items)<>'array' THEN RAISE EXCEPTION 'Solicitação sem múltiplos itens'; END IF;
  total := jsonb_array_length(items);
  IF total<2 THEN RAISE EXCEPTION 'Solicitação sem múltiplos itens'; END IF;
  SELECT array_agg(DISTINCT v ORDER BY v) INTO cleaned FROM unnest(_indices) AS v;
  IF cleaned IS NULL OR cardinality(cleaned)=0 OR array_position(cleaned,NULL) IS NOT NULL OR EXISTS(SELECT 1 FROM unnest(cleaned) v WHERE v<0 OR v>=total) THEN RAISE EXCEPTION 'Selecione itens válidos'; END IF;
  IF cardinality(cleaned)>=total THEN RAISE EXCEPTION 'Mantenha ao menos 1 material na solicitação original'; END IF;
  SELECT COALESCE(max(numero),0)+1 INTO n FROM public.quotation_lots WHERE parent_id=p.id;
  SELECT jsonb_agg(value ORDER BY ordinality) INTO selected FROM jsonb_array_elements(items) WITH ORDINALITY WHERE (ordinality-1)::integer=ANY(cleaned);
  SELECT COALESCE(jsonb_agg(value ORDER BY ordinality),'[]'::jsonb) INTO remaining FROM jsonb_array_elements(items) WITH ORDINALITY WHERE NOT ((ordinality-1)::integer=ANY(cleaned));
  SELECT string_agg(COALESCE(NULLIF(value->>'codigo',''),NULLIF(value->>'pn',''),'s/ código')||' - '||COALESCE(NULLIF(value->>'material',''),NULLIF(value->>'descricao',''),'s/ descrição'),'; ') INTO resumo FROM jsonb_array_elements(selected);
  SELECT COALESCE(NULLIF(full_name,''),email,'Comprador') INTO actor_name FROM public.profiles WHERE id=auth.uid();
  child_data := p.data - ARRAY['itens','pecas','partNumbers','fracionamento','lote_cotacao','aprovacao','compliance','faturamento','dados_pagamento','recebimento','protocolo_pipefy','pedido_compra','aprovacao_fallback_global','aprovacao_fallback_global_em','aprovacao_fallback_departamento'];
  child_data := child_data || jsonb_build_object(key_name,selected,'lote_cotacao',jsonb_build_object('parent_id',p.id,'numero',n,'codigo_pai',p.codigo_unico,'total_itens',total,'indices',to_jsonb(cleaned)));
  IF key_name='pecas' THEN
    child_data := child_data || jsonb_build_object('itens',(SELECT jsonb_agg(value || jsonb_build_object('codigo',value->>'pn','material',value->>'descricao','quantidade',COALESCE(value->>'quantidade','1'),'unidadeMedida',COALESCE(value->>'unidade','UN'))) FROM jsonb_array_elements(selected)), 'partNumbers',(SELECT string_agg(value->>'pn',', ') FROM jsonb_array_elements(selected)));
  END IF;
  INSERT INTO public.kanban_cards(kind,title,summary,status,requester_id,requester_name,requester_email,unidade,empresa,data,buyer_name,assigned_to,buyer_assigned_at,codigo_unico,codigo_raiz,observations)
  VALUES(p.kind,'#'||p.codigo_unico||' - Lote '||n,p.summary,'em_cotacao',p.requester_id,p.requester_name,p.requester_email,p.unidade,p.empresa,child_data,actor_name,auth.uid(),now(),p.codigo_unico||'-L'||n,'#'||p.codigo_unico,jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Lote criado a partir da solicitação #'||p.codigo_unico||' (Lote '||n||'). Materiais: '||resumo||'.'))) RETURNING * INTO c;
  INSERT INTO public.quotation_lots(parent_id,child_id,numero,item_indices,total_items,created_by) VALUES(p.id,c.id,n,cleaned,total,auth.uid());
  parent_data := p.data || jsonb_build_object(key_name,remaining);
  IF key_name='pecas' THEN
    parent_data := parent_data || jsonb_build_object('partNumbers',COALESCE((SELECT string_agg(value->>'pn',', ') FROM jsonb_array_elements(remaining)),''));
  END IF;
  UPDATE public.kanban_cards SET data=parent_data,
    suppliers=CASE WHEN jsonb_typeof(suppliers)='array' THEN COALESCE((SELECT jsonb_agg(value - 'itens_lote') FROM jsonb_array_elements(suppliers)),'[]'::jsonb) ELSE suppliers END,
    observations=COALESCE(observations,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Desmembramento: materiais transferidos para o card #'||p.codigo_unico||' - Lote '||n||': '||resumo||'. Revise os valores do mapa comparativo desta solicitação, se houver.'))
  WHERE id=p.id;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.create_quotation_lot(uuid,integer[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_quotation_lot(uuid,integer[]) TO authenticated,service_role;