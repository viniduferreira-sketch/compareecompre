CREATE TABLE public.page_editorials (
  page_type text NOT NULL CHECK (page_type IN ('categoria','subcategoria','loja')),
  page_key text NOT NULL CHECK (char_length(page_key) BETWEEN 1 AND 200),
  content_md text NOT NULL DEFAULT '' CHECK (char_length(content_md) <= 50000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (page_type, page_key)
);
GRANT SELECT ON public.page_editorials TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.page_editorials TO authenticated;
GRANT ALL ON public.page_editorials TO service_role;
ALTER TABLE public.page_editorials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Editorial texts are public" ON public.page_editorials FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins insert editorial texts" ON public.page_editorials FOR INSERT TO authenticated WITH CHECK (public.caller_is_admin());
CREATE POLICY "Admins update editorial texts" ON public.page_editorials FOR UPDATE TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());
CREATE POLICY "Admins delete editorial texts" ON public.page_editorials FOR DELETE TO authenticated USING (public.caller_is_admin());

CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 255),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read contact messages" ON public.contact_messages FOR SELECT TO authenticated USING (public.caller_is_admin());