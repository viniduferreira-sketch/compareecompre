CREATE OR REPLACE FUNCTION public.catalog_size_group_members(_keys text[])
RETURNS TABLE(object_id text, source text, group_key text, title text, size text, status text, grouped_title text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.object_id, c.source, c.record->>'group_key', c.record->>'title', c.record->>'size', c.record->>'status', c.record->>'grouped_title'
  FROM public.partner_catalog c
  WHERE c.record->>'group_key' = ANY(_keys)
    AND c.record->>'group_key' LIKE '%|colour:title'
$$;
REVOKE ALL ON FUNCTION public.catalog_size_group_members(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_size_group_members(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.patch_catalog_grouped_titles(_updates jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE affected integer;
BEGIN
  UPDATE public.partner_catalog AS c
  SET record = CASE WHEN u.value->>'grouped_title' IS NULL THEN c.record - 'grouped_title'
                    ELSE c.record || jsonb_build_object('grouped_title', u.value->>'grouped_title') END
  FROM jsonb_array_elements(_updates) AS u(value)
  WHERE c.object_id = u.value->>'objectID' AND c.source = u.value->>'source';
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END; $$;
REVOKE ALL ON FUNCTION public.patch_catalog_grouped_titles(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.patch_catalog_grouped_titles(jsonb) TO service_role;