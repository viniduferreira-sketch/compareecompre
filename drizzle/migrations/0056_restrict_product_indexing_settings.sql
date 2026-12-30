ALTER POLICY "Public indexing authorization" ON public.product_indexing_settings TO authenticated USING (public.caller_is_admin());
REVOKE SELECT ON public.product_indexing_settings FROM anon;
CREATE FUNCTION public.product_indexing_permission(_object_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE((SELECT s.permitir_index FROM public.product_indexing_settings s
    WHERE s.object_id = _object_id AND length(_object_id) BETWEEN 3 AND 130
      AND _object_id ~ '^[A-Za-z0-9_.-]+$'), false);
$$;
REVOKE ALL ON FUNCTION public.product_indexing_permission(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_indexing_permission(text) TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.product_indexing_permission(text) IS 'Public scalar SEO decision for one exact product ID; no settings listing or writes. Missing or invalid IDs return false.';