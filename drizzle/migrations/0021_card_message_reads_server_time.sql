CREATE OR REPLACE FUNCTION public.card_message_reads_stamp()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  NEW.last_read_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS card_message_reads_stamp ON public.card_message_reads;
CREATE TRIGGER card_message_reads_stamp BEFORE INSERT OR UPDATE ON public.card_message_reads
FOR EACH ROW EXECUTE FUNCTION public.card_message_reads_stamp();