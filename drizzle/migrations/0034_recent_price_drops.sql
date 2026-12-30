CREATE OR REPLACE FUNCTION public.recent_price_drops(_min_percent numeric DEFAULT 5, _days integer DEFAULT 7)
RETURNS TABLE(object_id text, store text, previous_price numeric, current_price numeric, drop_percent numeric, changed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH recent AS (
    SELECT DISTINCT h.object_id, h.store FROM public.product_price_history h
    WHERE h.observed_at >= now() - make_interval(days => _days)
  ), cur AS (
    SELECT r.object_id, r.store, c.price, c.observed_at
    FROM recent r CROSS JOIN LATERAL (
      SELECT price, observed_at FROM public.product_price_history x
      WHERE x.object_id = r.object_id AND x.store = r.store ORDER BY observed_at DESC, id DESC LIMIT 1) c
  ), ref AS (
    SELECT c.*, COALESCE(
      (SELECT price FROM public.product_price_history x WHERE x.object_id = c.object_id AND x.store = c.store
        AND x.observed_at < now() - make_interval(days => _days) ORDER BY observed_at DESC, id DESC LIMIT 1),
      (SELECT price FROM public.product_price_history x WHERE x.object_id = c.object_id AND x.store = c.store
        ORDER BY observed_at, id LIMIT 1)) AS ref_price
    FROM cur c
  )
  SELECT object_id, store, ref_price, price, round((ref_price - price) / ref_price * 100, 1), observed_at
  FROM ref WHERE ref_price > 0 AND price > 0 AND (ref_price - price) / ref_price * 100 >= _min_percent
  ORDER BY (ref_price - price) / ref_price DESC
  LIMIT 500
$$;
GRANT EXECUTE ON FUNCTION public.recent_price_drops(numeric, integer) TO anon, authenticated, service_role;