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
    IF NEW.data->'itens' IS DISTINCT FROM OLD.data->'itens' OR NEW.data->'pecas' IS DISTINCT FROM OLD.data->'pecas' OR (OLD.data->'fracionamento'->>'total_itens' IS NOT NULL AND NEW.data->'fracionamento'->>'total_itens' IS DISTINCT FROM OLD.data->'fracionamento'->>'total_itens') THEN RAISE EXCEPTION 'Itens originais de uma solicitação fracionada são fixos'; END IF;
    expected:=public.quotation_parent_status(OLD.id);
    IF NEW.status IS DISTINCT FROM expected THEN RAISE EXCEPTION 'A fase da solicitação fracionada é determinada pelos seus lotes'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;