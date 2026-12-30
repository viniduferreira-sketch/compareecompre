CREATE OR REPLACE FUNCTION public.catalog_group_variants(_source text, _group_key text)
RETURNS TABLE(object_id text, size text, price numeric, quality_status text, price_review_status text, site_hidden text, last_synced_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.object_id, c.record->>'size', NULLIF(c.record->>'price', '')::numeric,
         c.record->>'quality_status', c.record->>'price_review_status', c.record->>'site_hidden', c.last_synced_at
  FROM public.partner_catalog c
  WHERE c.record->>'group_key' = _group_key
    AND c.source = _source
    AND _group_key NOT LIKE 'single:%'
    AND c.record->>'status' = 'active'
  LIMIT 80
$$;

REVOKE ALL ON FUNCTION public.catalog_group_variants(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_group_variants(text, text) TO anon, authenticated, service_role;