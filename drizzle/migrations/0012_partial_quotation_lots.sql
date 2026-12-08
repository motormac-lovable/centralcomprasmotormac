CREATE TABLE public.quotation_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES public.kanban_cards(id),
  child_id uuid NOT NULL UNIQUE REFERENCES public.kanban_cards(id),
  numero integer NOT NULL,
  item_indices integer[] NOT NULL,
  total_items integer NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(parent_id, numero)
);
GRANT SELECT ON public.quotation_lots TO authenticated;
GRANT ALL ON public.quotation_lots TO service_role;
ALTER TABLE public.quotation_lots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read linked quotation lots" ON public.quotation_lots FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.kanban_cards c WHERE c.id = child_id));
CREATE INDEX quotation_lots_parent_idx ON public.quotation_lots(parent_id);

CREATE OR REPLACE FUNCTION public.quotation_parent_status(_parent_id uuid) RETURNS public.card_status
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH lots AS (
    SELECT l.item_indices, c.status FROM public.quotation_lots l JOIN public.kanban_cards c ON c.id=l.child_id WHERE l.parent_id=_parent_id
  ), counts AS (
    SELECT COALESCE(sum(cardinality(item_indices)) FILTER (WHERE status='pedidos_gerados'),0) AS bought,
      COALESCE(sum(cardinality(item_indices)) FILTER (WHERE status IN ('aguardando_aprovacao','pedidos_gerados')),0) AS sent,
      (SELECT max(total_items) FROM public.quotation_lots WHERE parent_id=_parent_id) AS total FROM lots
  ) SELECT CASE WHEN bought=total THEN 'pedidos_gerados'::public.card_status WHEN sent=total THEN 'aguardando_aprovacao'::public.card_status ELSE 'em_cotacao'::public.card_status END FROM counts;
$$;
REVOKE ALL ON FUNCTION public.quotation_parent_status(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quotation_parent_status(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.create_quotation_lot(_parent_id uuid, _indices integer[]) RETURNS public.kanban_cards
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.kanban_cards; c public.kanban_cards; items jsonb; selected jsonb; child_data jsonb; key_name text; n integer; total integer; actor_name text; cleaned integer[];
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')) OR public.has_role(auth.uid(),'auditor') OR public.has_role(auth.uid(),'aprovador') THEN RAISE EXCEPTION 'Ação exclusiva da equipe de Compras'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND is_active AND NOT is_deleted) THEN RAISE EXCEPTION 'Perfil inativo'; END IF;
  SELECT * INTO p FROM public.kanban_cards WHERE id=_parent_id FOR UPDATE;
  IF NOT FOUND OR p.status<>'em_cotacao' OR p.kind='contratos' OR EXISTS(SELECT 1 FROM public.quotation_lots WHERE child_id=p.id) THEN RAISE EXCEPTION 'Lotes disponíveis somente no card pai em Em Cotação'; END IF;
  key_name := CASE WHEN jsonb_typeof(p.data->'itens')='array' AND jsonb_array_length(p.data->'itens')>0 THEN 'itens' ELSE 'pecas' END;
  items := p.data->key_name;
  IF items IS NULL OR jsonb_typeof(items)<>'array' THEN RAISE EXCEPTION 'Solicitação sem múltiplos itens'; END IF;
  total := jsonb_array_length(items);
  IF total<2 THEN RAISE EXCEPTION 'Solicitação sem múltiplos itens'; END IF;
  SELECT array_agg(DISTINCT v ORDER BY v) INTO cleaned FROM unnest(_indices) AS v;
  IF cleaned IS NULL OR cardinality(cleaned)=0 OR array_position(cleaned,NULL) IS NOT NULL OR EXISTS(SELECT 1 FROM unnest(cleaned) v WHERE v<0 OR v>=total) THEN RAISE EXCEPTION 'Selecione itens válidos'; END IF;
  IF EXISTS(SELECT 1 FROM public.quotation_lots l JOIN public.kanban_cards k ON k.id=l.child_id WHERE l.parent_id=p.id AND k.status<>'cotacoes_rejeitadas' AND l.item_indices && cleaned) THEN RAISE EXCEPTION 'Um dos itens já está reservado em outro lote. Atualize a solicitação.'; END IF;
  SELECT COALESCE(max(numero),0)+1 INTO n FROM public.quotation_lots WHERE parent_id=p.id;
  SELECT jsonb_agg(value ORDER BY ordinality) INTO selected FROM jsonb_array_elements(items) WITH ORDINALITY WHERE (ordinality-1)::integer=ANY(cleaned);
  SELECT COALESCE(NULLIF(full_name,''),email,'Comprador') INTO actor_name FROM public.profiles WHERE id=auth.uid();
  child_data := p.data - ARRAY['itens','pecas','partNumbers','fracionamento','lote_cotacao','aprovacao','compliance','faturamento','dados_pagamento','recebimento','protocolo_pipefy','pedido_compra','aprovacao_fallback_global','aprovacao_fallback_global_em','aprovacao_fallback_departamento'];
  child_data := child_data || jsonb_build_object(key_name,selected,'lote_cotacao',jsonb_build_object('parent_id',p.id,'numero',n,'codigo_pai',p.codigo_unico,'total_itens',total,'indices',to_jsonb(cleaned)));
  IF key_name='pecas' THEN
    child_data := child_data || jsonb_build_object('itens',(SELECT jsonb_agg(value || jsonb_build_object('codigo',value->>'pn','material',value->>'descricao','quantidade',COALESCE(value->>'quantidade','1'),'unidadeMedida',COALESCE(value->>'unidade','UN'))) FROM jsonb_array_elements(selected)), 'partNumbers',(SELECT string_agg(value->>'pn',', ') FROM jsonb_array_elements(selected)));
  END IF;
  INSERT INTO public.kanban_cards(kind,title,summary,status,requester_id,requester_name,requester_email,unidade,empresa,data,buyer_name,assigned_to,buyer_assigned_at,codigo_unico,observations)
  VALUES(p.kind,'#'||p.codigo_unico||' - Lote '||n,cardinality(cleaned)||' de '||total||' itens da solicitação original','em_cotacao',p.requester_id,p.requester_name,p.requester_email,p.unidade,p.empresa,child_data,actor_name,auth.uid(),now(),p.codigo_unico||'-L'||n,jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Lote '||n||' criado com '||cardinality(cleaned)||' de '||total||' itens.'))) RETURNING * INTO c;
  INSERT INTO public.quotation_lots(parent_id,child_id,numero,item_indices,total_items,created_by) VALUES(p.id,c.id,n,cleaned,total,auth.uid());
  UPDATE public.kanban_cards SET data=data||jsonb_build_object('fracionamento',jsonb_build_object('total_itens',total,'item_key',key_name)), observations=observations||jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Lote '||n||' criado: '||cardinality(cleaned)||' itens reservados para cotação.')) WHERE id=p.id;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.create_quotation_lot(uuid,integer[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_quotation_lot(uuid,integer[]) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.submit_quotation_lot(_child_id uuid) RETURNS public.kanban_cards
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.kanban_cards; parent uuid; dept text; actor_name text; s jsonb; line jsonb; item jsonb; count_items integer; sum_total numeric; unit_value numeric; line_total numeric; qtd numeric; fallback boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')) OR public.has_role(auth.uid(),'auditor') OR public.has_role(auth.uid(),'aprovador') THEN RAISE EXCEPTION 'Ação exclusiva da equipe de Compras'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND is_active AND NOT is_deleted) THEN RAISE EXCEPTION 'Perfil inativo'; END IF;
  SELECT parent_id INTO parent FROM public.quotation_lots WHERE child_id=_child_id;
  IF parent IS NULL THEN RAISE EXCEPTION 'Lote não encontrado'; END IF;
  PERFORM 1 FROM public.kanban_cards WHERE id=parent FOR UPDATE;
  SELECT * INTO c FROM public.kanban_cards WHERE id=_child_id FOR UPDATE;
  IF c.status<>'em_cotacao' THEN RAISE EXCEPTION 'Lote não está em cotação'; END IF;
  count_items:=jsonb_array_length(c.data->'itens');
  IF jsonb_array_length(c.suppliers)<1 OR jsonb_array_length(c.attachments)<1 THEN RAISE EXCEPTION 'Cadastre ao menos 1 fornecedor e anexe ao menos 1 orçamento'; END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(c.suppliers) v WHERE v->>'chosen'='true')<>1 THEN RAISE EXCEPTION 'Indique o fornecedor vencedor do lote'; END IF;
  FOR s IN SELECT value FROM jsonb_array_elements(c.suppliers) LOOP
    IF jsonb_typeof(s->'itens_lote') IS DISTINCT FROM 'array' OR jsonb_array_length(s->'itens_lote')<>count_items THEN RAISE EXCEPTION 'Preencha valores de todos os itens para cada fornecedor'; END IF;
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(c.attachments) a WHERE a->>'path'=s->>'proposta_path') THEN RAISE EXCEPTION 'Vincule a proposta comercial de cada fornecedor'; END IF;
    sum_total:=0;
    FOR idx IN 0..count_items-1 LOOP
      line:=s->'itens_lote'->idx; item:=c.data->'itens'->idx;
      unit_value:=NULLIF(line->>'valor_unitario','')::numeric;
      line_total:=NULLIF(line->>'valor_total','')::numeric;
      qtd:=replace(COALESCE(item->>'quantidade','1'),',','.')::numeric;
      IF unit_value IS NULL OR line_total IS NULL OR unit_value<=0 OR line_total<=0 OR qtd<=0 OR abs(round(unit_value*qtd,2)-line_total)>0.01 THEN RAISE EXCEPTION 'Valores unitários e totais inválidos para os itens do lote'; END IF;
      sum_total:=sum_total+line_total;
    END LOOP;
    IF abs(sum_total-(s->>'valor')::numeric)>0.01 THEN RAISE EXCEPTION 'Valor do fornecedor diferente da soma dos itens'; END IF;
  END LOOP;
  dept:=NULLIF(trim(c.data->>'departamento'),'');
  fallback:=dept IS NOT NULL AND NOT public.has_approver_for_department(dept);
  SELECT COALESCE(NULLIF(full_name,''),email,'Comprador') INTO actor_name FROM public.profiles WHERE id=auth.uid();
  UPDATE public.kanban_cards SET status='aguardando_aprovacao',data=data||jsonb_build_object('aprovacao_fallback_global',fallback,'aprovacao_fallback_departamento',dept,'aprovacao_fallback_global_em',CASE WHEN fallback THEN now() ELSE NULL END),observations=observations||jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Lote enviado para aprovação pelas alçadas vigentes.')) WHERE id=c.id RETURNING * INTO c;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.submit_quotation_lot(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_quotation_lot(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.sync_quotation_parent() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE parent uuid; next_status public.card_status; bought integer; n integer;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  SELECT parent_id,numero INTO parent,n FROM public.quotation_lots WHERE child_id=NEW.id;
  IF parent IS NULL THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.kanban_cards WHERE id=parent FOR UPDATE;
  next_status:=public.quotation_parent_status(parent);
  SELECT COALESCE(sum(cardinality(l.item_indices)),0) INTO bought FROM public.quotation_lots l JOIN public.kanban_cards c ON c.id=l.child_id WHERE l.parent_id=parent AND c.status='pedidos_gerados';
  UPDATE public.kanban_cards SET status=next_status,data=jsonb_set(data,'{fracionamento,atendidos}',to_jsonb(bought),true), observations=observations||jsonb_build_array(jsonb_build_object('at',now(),'author','Sistema','text',CASE WHEN NEW.status='pedidos_gerados' THEN 'Lote '||n||' aprovado. Itens comprados: '||bought||'.' WHEN NEW.status='cotacoes_rejeitadas' THEN 'Lote '||n||' rejeitado. Itens liberados para nova cotação; justificativa registrada no lote.' ELSE 'Lote '||n||' enviado para aprovação.' END)) WHERE id=parent;
  RETURN NEW;
END $$;
CREATE TRIGGER sync_quotation_parent AFTER UPDATE OF status ON public.kanban_cards FOR EACH ROW EXECUTE FUNCTION public.sync_quotation_parent();

CREATE OR REPLACE FUNCTION public.guard_quotation_links() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE link public.quotation_lots; expected public.card_status;
BEGIN
  SELECT * INTO link FROM public.quotation_lots WHERE child_id=OLD.id;
  IF FOUND THEN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Lote vinculado não pode ser excluído'; END IF;
    IF NEW.data->'lote_cotacao' IS DISTINCT FROM OLD.data->'lote_cotacao' OR NEW.data->'itens' IS DISTINCT FROM OLD.data->'itens' OR NEW.data->'pecas' IS DISTINCT FROM OLD.data->'pecas' OR NEW.requester_id IS DISTINCT FROM OLD.requester_id OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.title IS DISTINCT FROM OLD.title OR NEW.codigo_unico IS DISTINCT FROM OLD.codigo_unico THEN RAISE EXCEPTION 'Identificação e itens do lote são fixos'; END IF;
    IF OLD.status IN ('aguardando_aprovacao','pedidos_gerados','cotacoes_rejeitadas') AND NEW.status='em_cotacao' THEN RAISE EXCEPTION 'Itens rejeitados devem ser cotados em um novo lote'; END IF;
  ELSIF EXISTS(SELECT 1 FROM public.quotation_lots WHERE parent_id=OLD.id) THEN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Solicitação fracionada não pode ser excluída'; END IF;
    IF NEW.data->'itens' IS DISTINCT FROM OLD.data->'itens' OR NEW.data->'pecas' IS DISTINCT FROM OLD.data->'pecas' OR NEW.data->'fracionamento'->>'total_itens' IS DISTINCT FROM OLD.data->'fracionamento'->>'total_itens' THEN RAISE EXCEPTION 'Itens originais de uma solicitação fracionada são fixos'; END IF;
    expected:=public.quotation_parent_status(OLD.id);
    IF NEW.status IS DISTINCT FROM expected THEN RAISE EXCEPTION 'A fase da solicitação fracionada é determinada pelos seus lotes'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_quotation_links BEFORE UPDATE OR DELETE ON public.kanban_cards FOR EACH ROW EXECUTE FUNCTION public.guard_quotation_links();