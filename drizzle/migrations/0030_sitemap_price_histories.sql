CREATE OR REPLACE FUNCTION public.sitemap_price_histories()
RETURNS TABLE(object_id text, points jsonb)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT h.object_id,
         jsonb_agg(jsonb_build_object('date', h.observed_at, 'price', h.price, 'store', h.store) ORDER BY h.observed_at, h.id)
  FROM public.product_price_history h
  WHERE h.price > 0
  GROUP BY h.object_id
  HAVING count(DISTINCT (h.observed_at AT TIME ZONE 'UTC')::date) >= 2
  ORDER BY h.object_id
$$;

GRANT EXECUTE ON FUNCTION public.sitemap_price_histories() TO anon, authenticated, service_role;