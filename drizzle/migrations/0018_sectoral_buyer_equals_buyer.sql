CREATE OR REPLACE FUNCTION app_private.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND (role = _role OR (_role = 'buyer'::public.app_role AND role = 'comprador_setorial'::public.app_role))
  )
$function$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id
        AND (role = _role OR (_role = 'buyer'::public.app_role AND role = 'comprador_setorial'::public.app_role))
    )
    OR (
      _role = 'owner'::public.app_role
      AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user_id AND lower(u.email) = 'herllon.souza@motormac.com.br')
    )
$function$;