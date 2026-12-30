CREATE TABLE public.import_attribute_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL CHECK (source IN ('awin','lomadee','mercadolivre')),
  import_id uuid,
  batch integer NOT NULL DEFAULT 0,
  checked integer NOT NULL DEFAULT 0 CHECK (checked >= 0),
  without_attributes integer NOT NULL DEFAULT 0 CHECK (without_attributes >= 0),
  lost integer NOT NULL DEFAULT 0 CHECK (lost >= 0),
  lost_examples jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX import_attribute_checks_source_created ON public.import_attribute_checks (source, created_at DESC);
GRANT SELECT ON public.import_attribute_checks TO authenticated;
GRANT ALL ON public.import_attribute_checks TO service_role;
ALTER TABLE public.import_attribute_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY import_attribute_checks_admin_read ON public.import_attribute_checks FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
COMMENT ON TABLE public.import_attribute_checks IS 'Per import batch: products of types with attribute filters (checked), written without any attribute (without_attributes) and that had attributes before but none after the write (lost).';