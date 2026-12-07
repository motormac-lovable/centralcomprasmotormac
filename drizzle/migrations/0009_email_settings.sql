CREATE TABLE IF NOT EXISTS public.email_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  mode text NOT NULL DEFAULT 'gmail' CHECK (mode IN ('gmail','manual')),
  smtp_host text,
  smtp_port integer CHECK (smtp_port IS NULL OR (smtp_port BETWEEN 1 AND 65535)),
  smtp_user text,
  smtp_password text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT ALL ON public.email_settings TO service_role;
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.email_settings (id, mode) VALUES (true, 'gmail') ON CONFLICT (id) DO NOTHING;