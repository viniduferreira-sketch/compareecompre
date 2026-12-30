CREATE TABLE public.product_indexing_settings (
  object_id text PRIMARY KEY CHECK (length(object_id) BETWEEN 3 AND 130 AND object_id ~ '^[A-Za-z0-9_.-]+$'),
  permitir_index boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.product_indexing_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_indexing_settings TO authenticated;
GRANT ALL ON public.product_indexing_settings TO service_role;
ALTER TABLE public.product_indexing_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public indexing authorization" ON public.product_indexing_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage indexing authorization" ON public.product_indexing_settings FOR ALL TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());
COMMENT ON TABLE public.product_indexing_settings IS 'Manual product SEO exceptions independent of partner imports. Missing row means noindex. Product URLs remain excluded from sitemap.';
COMMENT ON COLUMN public.product_indexing_settings.permitir_index IS 'Default false. Only explicit true permits indexing while existing availability and visibility protections still apply.';