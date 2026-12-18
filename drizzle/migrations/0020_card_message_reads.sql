CREATE TABLE IF NOT EXISTS public.card_message_reads (
  card_id uuid NOT NULL REFERENCES public.kanban_cards(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, user_id)
);
CREATE INDEX IF NOT EXISTS card_message_reads_user_idx ON public.card_message_reads (user_id, card_id);

GRANT SELECT, INSERT, UPDATE ON public.card_message_reads TO authenticated;
GRANT ALL ON public.card_message_reads TO service_role;

ALTER TABLE public.card_message_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS card_message_reads_select_own ON public.card_message_reads;
CREATE POLICY card_message_reads_select_own ON public.card_message_reads
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS card_message_reads_insert_own ON public.card_message_reads;
CREATE POLICY card_message_reads_insert_own ON public.card_message_reads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS card_message_reads_update_own ON public.card_message_reads;
CREATE POLICY card_message_reads_update_own ON public.card_message_reads
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Não lidas por card para o usuário logado. SECURITY INVOKER: a RLS de card_messages continua valendo.
-- Mensagens antigas já lidas no modelo global (read_at preenchido) permanecem lidas para quem ainda não tem registro próprio.
CREATE OR REPLACE FUNCTION public.my_unread_message_counts()
RETURNS TABLE (card_id uuid, unread integer, buyer_name text, i_sent boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT m.card_id,
         count(*) FILTER (
           WHERE m.sender_id <> auth.uid()
             AND CASE WHEN r.last_read_at IS NULL THEN m.read_at IS NULL ELSE m.created_at > r.last_read_at END
         )::integer AS unread,
         c.buyer_name,
         bool_or(m.sender_id = auth.uid()) AS i_sent
  FROM public.card_messages m
  JOIN public.kanban_cards c ON c.id = m.card_id
  LEFT JOIN public.card_message_reads r ON r.card_id = m.card_id AND r.user_id = auth.uid()
  GROUP BY m.card_id, c.buyer_name
  HAVING count(*) FILTER (
           WHERE m.sender_id <> auth.uid()
             AND CASE WHEN r.last_read_at IS NULL THEN m.read_at IS NULL ELSE m.created_at > r.last_read_at END
         ) > 0;
$$;
REVOKE ALL ON FUNCTION public.my_unread_message_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_unread_message_counts() TO authenticated, service_role;