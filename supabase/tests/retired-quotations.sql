-- Run against a populated installation. Every change is rolled back.
BEGIN;
DO $test$
DECLARE
  original public.kanban_cards;
  moved public.kanban_cards;
BEGIN
  SELECT * INTO original FROM public.kanban_cards
    WHERE status = 'pedidos_gerados' AND kind <> 'contratos' LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Teste exige um pedido gerado existente.'; END IF;
  UPDATE public.kanban_cards SET status = 'cotacoes_aprovadas'
    WHERE id = original.id RETURNING * INTO moved;
  IF moved.status <> 'pedidos_gerados' THEN
    RAISE EXCEPTION 'A coluna inativa não foi ignorada.';
  END IF;
  IF moved.data IS DISTINCT FROM original.data
     OR moved.approver_id IS DISTINCT FROM original.approver_id
     OR moved.suppliers IS DISTINCT FROM original.suppliers
     OR moved.observations IS DISTINCT FROM original.observations THEN
    RAISE EXCEPTION 'O encaminhamento alterou aprovação, pedido ou histórico.';
  END IF;
END;
$test$;
ROLLBACK;