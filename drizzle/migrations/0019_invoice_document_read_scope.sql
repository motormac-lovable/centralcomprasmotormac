CREATE OR REPLACE FUNCTION public.can_read_invoice_document(_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.profiles p JOIN public.kanban_cards c ON c.id::text = split_part(_path, '/', 1)
   WHERE p.id = auth.uid() AND p.is_active AND NOT p.is_deleted
   AND (
     public.has_role(p.id, 'owner') OR public.has_role(p.id, 'admin')
     OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='buyer')
     OR c.requester_id=p.id
     OR (nullif(lower(btrim(c.requester_email)), '') IS NOT NULL AND lower(btrim(c.requester_email))=app_private.current_user_email())
     OR (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='comprador_setorial') AND (
       c.assigned_to=p.id
       OR (nullif(lower(btrim(p.full_name)), '') IS NOT NULL AND lower(btrim(p.full_name))=lower(btrim(c.buyer_name)))
       OR (app_private.current_user_email()='compradorsetorial@motormac.com.br' AND c.data->>'tipo_fluxo'='setorial')
     ))
   )
 );
$$;
REVOKE ALL ON FUNCTION public.can_read_invoice_document(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_invoice_document(text) TO authenticated, service_role;
DROP POLICY IF EXISTS invoice_documents_staff_all ON storage.objects;
DROP POLICY IF EXISTS invoice_documents_requester_read ON storage.objects;
CREATE POLICY invoice_documents_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='invoice-documents' AND public.can_read_invoice_document(name));
CREATE POLICY invoice_documents_staff_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='invoice-documents' AND (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')));
CREATE POLICY invoice_documents_staff_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id='invoice-documents' AND (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')))
WITH CHECK (bucket_id='invoice-documents' AND (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')));
CREATE POLICY invoice_documents_staff_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id='invoice-documents' AND (public.has_role(auth.uid(),'buyer') OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner')));