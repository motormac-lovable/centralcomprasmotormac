CREATE TABLE public.card_status_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  card_id uuid NOT NULL REFERENCES public.kanban_cards(id) ON DELETE CASCADE,
  from_status public.card_status,
  to_status public.card_status NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_status_events_card_idx ON public.card_status_events (card_id, changed_at);
CREATE INDEX card_status_events_changed_at_idx ON public.card_status_events (changed_at);

GRANT SELECT ON public.card_status_events TO authenticated;
GRANT ALL ON public.card_status_events TO service_role;

ALTER TABLE public.card_status_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Etapas visiveis a quem ve a solicitacao" ON public.card_status_events
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.kanban_cards c WHERE c.id = card_status_events.card_id));

-- Somente registro: nunca bloqueia nem altera a movimentação do card.
CREATE OR REPLACE FUNCTION public.log_card_status_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      INSERT INTO public.card_status_events (card_id, from_status, to_status, changed_by, changed_at)
      VALUES (NEW.id, NULL, NEW.status, auth.uid(), COALESCE(NEW.created_at, now()));
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.card_status_events (card_id, from_status, to_status, changed_by)
      VALUES (NEW.id, OLD.status, NEW.status, auth.uid());
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.log_card_status_event() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER zzz_log_card_status_event
  AFTER INSERT OR UPDATE OF status ON public.kanban_cards
  FOR EACH ROW EXECUTE FUNCTION public.log_card_status_event();