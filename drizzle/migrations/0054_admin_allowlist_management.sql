ALTER TABLE public.admin_access_emails ADD COLUMN IF NOT EXISTS is_owner boolean NOT NULL DEFAULT false;
ALTER TABLE public.admin_access_emails ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.admin_access_emails ADD COLUMN IF NOT EXISTS added_by uuid;
INSERT INTO public.admin_access_emails(email, is_owner) VALUES ('viniduferreira@gmail.com', true)
  ON CONFLICT (email) DO UPDATE SET is_owner = true;

CREATE OR REPLACE FUNCTION public.protect_owner_admin_email() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.is_owner THEN RAISE EXCEPTION 'O e-mail do dono não pode ser removido.'; END IF;
  IF TG_OP = 'UPDATE' AND OLD.is_owner AND (NOT NEW.is_owner OR NEW.email <> OLD.email) THEN RAISE EXCEPTION 'O e-mail do dono não pode ser alterado.'; END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS protect_owner_admin_email ON public.admin_access_emails;
CREATE TRIGGER protect_owner_admin_email BEFORE UPDATE OR DELETE ON public.admin_access_emails
  FOR EACH ROW EXECUTE FUNCTION public.protect_owner_admin_email();

CREATE OR REPLACE FUNCTION public.caller_is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
$$;

CREATE OR REPLACE FUNCTION public.admin_list_admins() RETURNS TABLE(email text, is_owner boolean, created_at timestamptz, has_account boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.caller_is_admin() THEN RAISE EXCEPTION 'Acesso restrito ao administrador.'; END IF;
  RETURN QUERY SELECT a.email, a.is_owner, a.created_at,
    EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = a.email)
  FROM public.admin_access_emails a ORDER BY a.is_owner DESC, a.email;
END $$;

CREATE OR REPLACE FUNCTION public.admin_add_admin(_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(trim(_email));
BEGIN
  IF NOT public.caller_is_admin() THEN RAISE EXCEPTION 'Acesso restrito ao administrador.'; END IF;
  IF e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(e) > 254 THEN RAISE EXCEPTION 'E-mail inválido.'; END IF;
  INSERT INTO public.admin_access_emails(email, added_by) VALUES (e, auth.uid()) ON CONFLICT (email) DO NOTHING;
  INSERT INTO public.user_roles(user_id, role)
    SELECT u.id, 'admin' FROM auth.users u WHERE lower(u.email) = e AND u.email_confirmed_at IS NOT NULL
    ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.admin_remove_admin(_email text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(trim(_email));
BEGIN
  IF NOT public.caller_is_admin() THEN RAISE EXCEPTION 'Acesso restrito ao administrador.'; END IF;
  IF EXISTS (SELECT 1 FROM public.admin_access_emails WHERE email = e AND is_owner) THEN RAISE EXCEPTION 'O e-mail do dono não pode ser removido.'; END IF;
  DELETE FROM public.admin_access_emails WHERE email = e;
  DELETE FROM public.user_roles r USING auth.users u WHERE r.user_id = u.id AND lower(u.email) = e AND r.role = 'admin';
END $$;

-- Used only by the server-side account creation step: tells whether an e-mail is authorized and already has an account.
CREATE OR REPLACE FUNCTION public.admin_signup_status(_email text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM public.admin_access_emails WHERE email = lower(trim(_email))) THEN 'denied'
    WHEN EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = lower(trim(_email))) THEN 'existing'
    ELSE 'new' END
$$;

REVOKE ALL ON FUNCTION public.caller_is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_admins() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_add_admin(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_remove_admin(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_signup_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.caller_is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_admins() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_add_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_admin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_signup_status(text) TO service_role;