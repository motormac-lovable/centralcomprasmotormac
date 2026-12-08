CREATE OR REPLACE FUNCTION public.decide_quotation_lot(_child_id uuid, _action text, _supplier_id text DEFAULT '', _justificativa text DEFAULT '') RETURNS public.kanban_cards
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.kanban_cards;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.quotation_lots WHERE child_id=_child_id) THEN RAISE EXCEPTION 'Lote não encontrado'; END IF;
  PERFORM set_config('app.quotation_decision',_child_id::text,true);
  IF _action='aprovar' THEN c:=public.approve_kanban_card(_child_id,_supplier_id,_justificativa);
  ELSIF _action='rejeitar' THEN c:=public.reject_kanban_card(_child_id,_justificativa);
  ELSE RAISE EXCEPTION 'Decisão inválida'; END IF;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.decide_quotation_lot(uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.decide_quotation_lot(uuid,text,text,text) TO authenticated,service_role;

DO $$ DECLARE definition text; BEGIN
  definition:=pg_get_functiondef('public.submit_quotation_lot(uuid)'::regprocedure);
  IF strpos(definition,'PERFORM set_config(''app.quotation_submit''')=0 THEN
    IF strpos(definition,'UPDATE public.kanban_cards SET status=''aguardando_aprovacao''')=0 THEN RAISE EXCEPTION 'Trecho de envio do lote não encontrado'; END IF;
    definition:=replace(definition,'UPDATE public.kanban_cards SET status=''aguardando_aprovacao''','PERFORM set_config(''app.quotation_submit'',c.id::text,true); UPDATE public.kanban_cards SET status=''aguardando_aprovacao''');
    EXECUTE definition;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.discard_quotation_lot(_child_id uuid,_motivo text) RETURNS public.kanban_cards
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.kanban_cards; actor_name text;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')) OR public.has_role(auth.uid(),'auditor') OR public.has_role(auth.uid(),'aprovador') THEN RAISE EXCEPTION 'Ação exclusiva da equipe de Compras'; END IF;
  IF NULLIF(trim(_motivo),'') IS NULL THEN RAISE EXCEPTION 'Motivo obrigatório'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.quotation_lots WHERE child_id=_child_id) THEN RAISE EXCEPTION 'Lote não encontrado'; END IF;
  SELECT * INTO c FROM public.kanban_cards WHERE id=_child_id FOR UPDATE;
  IF c.status<>'em_cotacao' THEN RAISE EXCEPTION 'Apenas rascunhos podem ser descartados'; END IF;
  SELECT COALESCE(full_name,email,'Comprador') INTO actor_name FROM public.profiles WHERE id=auth.uid() AND is_active AND NOT is_deleted;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil inativo'; END IF;
  PERFORM set_config('app.quotation_discard',c.id::text,true);
  UPDATE public.kanban_cards SET status='cotacoes_rejeitadas',observations=observations||jsonb_build_array(jsonb_build_object('at',now(),'author',actor_name,'text','Rascunho de lote descartado. Motivo: '||trim(_motivo))) WHERE id=c.id RETURNING * INTO c;
  RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.discard_quotation_lot(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.discard_quotation_lot(uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.guard_quotation_links() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE link public.quotation_lots; expected public.card_status; decision boolean;
BEGIN
  SELECT * INTO link FROM public.quotation_lots WHERE child_id=OLD.id;
  IF FOUND THEN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Lote vinculado não pode ser excluído'; END IF;
    IF NEW.data->'lote_cotacao' IS DISTINCT FROM OLD.data->'lote_cotacao' OR NEW.data->'itens' IS DISTINCT FROM OLD.data->'itens' OR NEW.data->'pecas' IS DISTINCT FROM OLD.data->'pecas' OR NEW.requester_id IS DISTINCT FROM OLD.requester_id OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.title IS DISTINCT FROM OLD.title OR NEW.codigo_unico IS DISTINCT FROM OLD.codigo_unico THEN RAISE EXCEPTION 'Identificação e itens do lote são fixos'; END IF;
    decision:=COALESCE(current_setting('app.quotation_decision',true),'')=NEW.id::text;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF OLD.status='em_cotacao' AND NEW.status='aguardando_aprovacao' AND COALESCE(current_setting('app.quotation_submit',true),'')=NEW.id::text THEN NULL;
      ELSIF OLD.status='em_cotacao' AND NEW.status='cotacoes_rejeitadas' AND COALESCE(current_setting('app.quotation_discard',true),'')=NEW.id::text THEN NULL;
      ELSIF OLD.status='aguardando_aprovacao' AND NEW.status IN ('pedidos_gerados','cotacoes_rejeitadas') AND decision THEN NULL;
      ELSE RAISE EXCEPTION 'A fase do lote muda somente pelo envio e pela decisão oficial'; END IF;
    END IF;
    IF OLD.status<>'em_cotacao' AND NOT decision AND (NEW.suppliers IS DISTINCT FROM OLD.suppliers OR NEW.attachments IS DISTINCT FROM OLD.attachments OR NEW.data->'aprovacao' IS DISTINCT FROM OLD.data->'aprovacao') THEN RAISE EXCEPTION 'Cotação do lote bloqueada após envio'; END IF;
  ELSIF EXISTS(SELECT 1 FROM public.quotation_lots WHERE parent_id=OLD.id) THEN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Solicitação fracionada não pode ser excluída'; END IF;
    IF NEW.data->'itens' IS DISTINCT FROM OLD.data->'itens' OR NEW.data->'pecas' IS DISTINCT FROM OLD.data->'pecas' OR (OLD.data->'fracionamento'->>'total_itens' IS NOT NULL AND NEW.data->'fracionamento'->>'total_itens' IS DISTINCT FROM OLD.data->'fracionamento'->>'total_itens') THEN RAISE EXCEPTION 'Itens originais de uma solicitação fracionada são fixos'; END IF;
    expected:=public.quotation_parent_status(OLD.id);
    IF NEW.status IS DISTINCT FROM expected THEN RAISE EXCEPTION 'A fase da solicitação fracionada é determinada pelos seus lotes'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;