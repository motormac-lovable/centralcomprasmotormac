DO $migration$
DECLARE
  definition text;
  retired_destination constant text := 'next_status := CASE WHEN card.kind = ''frete'' THEN ''pedidos_gerados''::public.card_status ELSE ''cotacoes_aprovadas''::public.card_status END;';
  direct_destination constant text := 'next_status := ''pedidos_gerados''::public.card_status;';
BEGIN
  SELECT pg_get_functiondef('public.approve_kanban_card(uuid,text,text)'::regprocedure) INTO definition;
  IF position(retired_destination IN definition) > 0 THEN
    EXECUTE replace(definition, retired_destination, direct_destination);
  ELSIF position(direct_destination IN definition) = 0 THEN
    RAISE EXCEPTION 'Destino da aprovação não reconhecido; migração interrompida para preservar as regras existentes.';
  END IF;
END;
$migration$;
CREATE OR REPLACE FUNCTION public.redirect_retired_approved_quotations()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'cotacoes_aprovadas'::public.card_status THEN
    NEW.status := 'pedidos_gerados'::public.card_status;
  END IF;
  IF NEW.kind = 'contratos' AND NEW.status = 'pedidos_gerados'::public.card_status THEN
    IF TG_OP = 'INSERT' THEN
      NEW.ready_for_apollo_integration := true;
    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
      NEW.ready_for_apollo_integration := true;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS a_redirect_retired_approved_quotations ON public.kanban_cards;
CREATE TRIGGER a_redirect_retired_approved_quotations
BEFORE INSERT OR UPDATE OF status ON public.kanban_cards
FOR EACH ROW EXECUTE FUNCTION public.redirect_retired_approved_quotations();