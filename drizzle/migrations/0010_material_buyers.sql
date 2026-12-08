CREATE TABLE public.material_buyer_overrides (
  codigo text PRIMARY KEY,
  buyer_name text NOT NULL,
  updated_by uuid,
  updated_by_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.material_buyer_overrides TO authenticated;
GRANT ALL ON public.material_buyer_overrides TO service_role;
ALTER TABLE public.material_buyer_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mbo read" ON public.material_buyer_overrides FOR SELECT TO authenticated USING (true);
CREATE POLICY "mbo admin insert" ON public.material_buyer_overrides FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE POLICY "mbo admin update" ON public.material_buyer_overrides FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE POLICY "mbo admin delete" ON public.material_buyer_overrides FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));

CREATE TABLE public.material_buyer_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigos text[] NOT NULL,
  to_buyer text NOT NULL,
  motivo text,
  suggested_by uuid NOT NULL DEFAULT auth.uid(),
  suggested_by_name text,
  status text NOT NULL DEFAULT 'pending',
  decided_by uuid,
  decided_by_name text,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.material_buyer_suggestions TO authenticated;
GRANT ALL ON public.material_buyer_suggestions TO service_role;
ALTER TABLE public.material_buyer_suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mbs read" ON public.material_buyer_suggestions FOR SELECT TO authenticated
  USING (suggested_by = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE POLICY "mbs insert" ON public.material_buyer_suggestions FOR INSERT TO authenticated
  WITH CHECK (suggested_by = auth.uid() AND status = 'pending'
    AND (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')));
CREATE POLICY "mbs decide" ON public.material_buyer_suggestions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));