CREATE OR REPLACE FUNCTION public.admin_remove_admin(_email text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE e text := lower(trim(_email)); me text;
BEGIN
  IF NOT public.caller_is_admin() THEN RAISE EXCEPTION 'Acesso restrito ao administrador.'; END IF;
  SELECT lower(email) INTO me FROM auth.users WHERE id = auth.uid();
  IF e = me THEN RAISE EXCEPTION 'Você não pode remover a própria conta.'; END IF;
  IF EXISTS (SELECT 1 FROM public.admin_access_emails WHERE email = e AND is_owner) THEN RAISE EXCEPTION 'O e-mail do dono não pode ser removido.'; END IF;
  IF (SELECT count(*) FROM public.admin_access_emails WHERE email <> e) = 0 THEN RAISE EXCEPTION 'Não é possível remover o último administrador.'; END IF;
  DELETE FROM public.admin_access_emails WHERE email = e;
  DELETE FROM public.user_roles r USING auth.users u WHERE r.user_id = u.id AND lower(u.email) = e AND r.role = 'admin';
END $function$;