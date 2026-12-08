CREATE OR REPLACE FUNCTION public.list_platform_buyers()
RETURNS TABLE(full_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT p.full_name FROM public.user_roles r
  JOIN public.profiles p ON p.id = r.user_id
  WHERE r.role = 'buyer' AND p.is_active AND NOT p.is_deleted
    AND coalesce(trim(p.full_name),'') <> ''
  ORDER BY 1
$$;
REVOKE EXECUTE ON FUNCTION public.list_platform_buyers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_platform_buyers() TO authenticated, service_role;