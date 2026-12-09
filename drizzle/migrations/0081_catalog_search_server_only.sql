-- Product search runs only from the site's server, which validates every request before calling it.
REVOKE ALL ON FUNCTION public.catalog_search(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.catalog_search_multi(jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_search(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.catalog_search_multi(jsonb, boolean) TO service_role;