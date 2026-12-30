CREATE OR REPLACE FUNCTION public.recent_price_drops(_min_percent numeric DEFAULT 5, _days integer DEFAULT 7)
RETURNS TABLE(object_id text, store text, previous_price numeric, current_price numeric, drop_percent numeric, changed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH recent AS (
    SELECT DISTINCT h.object_id, h.store FROM public.product_price_history h
    WHERE h.observed_at >= now() - make_interval(days => _days)
  ), obs AS (
    SELECT x.object_id, x.store, x.price, x.observed_at, x.id,
           lead(x.observed_at) OVER w AS next_at,
           row_number() OVER (PARTITION BY x.object_id, x.store ORDER BY x.observed_at DESC, x.id DESC) AS rn_desc
    FROM recent r JOIN public.product_price_history x ON x.object_id = r.object_id AND x.store = r.store
    WINDOW w AS (PARTITION BY x.object_id, x.store ORDER BY x.observed_at, x.id)
  ), cur AS (
    SELECT object_id, store, price, observed_at FROM obs WHERE rn_desc = 1
  ), ref AS (
    -- Earliest earlier price still in effect during the window that stayed registered for at least 24 hours.
    SELECT DISTINCT ON (o.object_id, o.store) o.object_id, o.store, o.price AS ref_price
    FROM obs o
    WHERE o.rn_desc > 1 AND o.next_at IS NOT NULL
      AND o.next_at - o.observed_at >= interval '24 hours'
      AND o.next_at >= now() - make_interval(days => _days)
    ORDER BY o.object_id, o.store, o.observed_at, o.id
  )
  SELECT c.object_id, c.store, r.ref_price, c.price, round((r.ref_price - c.price) / r.ref_price * 100, 1), c.observed_at
  FROM cur c JOIN ref r USING (object_id, store)
  WHERE r.ref_price > 0 AND c.price > 0 AND (r.ref_price - c.price) / r.ref_price * 100 >= _min_percent
  ORDER BY (r.ref_price - c.price) / r.ref_price DESC
  LIMIT 500
$$;
GRANT EXECUTE ON FUNCTION public.recent_price_drops(numeric, integer) TO anon, authenticated, service_role;