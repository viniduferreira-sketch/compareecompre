CREATE OR REPLACE FUNCTION public.recent_price_drops(_min_percent numeric DEFAULT 5, _days integer DEFAULT 7, _max_percent numeric DEFAULT 70)
 RETURNS TABLE(object_id text, store text, previous_price numeric, current_price numeric, drop_percent numeric, changed_at timestamp with time zone)
 LANGUAGE sql STABLE SET search_path TO 'public'
AS $function$
  WITH recent AS (
    SELECT h.object_id, h.store, h.price, h.observed_at, h.id
    FROM public.product_price_history h
    WHERE h.observed_at >= now() - make_interval(days => _days + 1)
  ), prior AS (
    SELECT p.* FROM (SELECT DISTINCT r.object_id, r.store FROM recent r) k
    CROSS JOIN LATERAL (
      SELECT h.object_id, h.store, h.price, h.observed_at, h.id FROM public.product_price_history h
      WHERE h.object_id = k.object_id AND h.store = k.store AND h.observed_at < now() - make_interval(days => _days + 1)
      ORDER BY h.observed_at DESC, h.id DESC LIMIT 1
    ) p
  ), obs AS (
    SELECT s.object_id, s.store, s.price, s.observed_at, s.id,
      lead(s.observed_at) OVER w AS next_at,
      row_number() OVER (PARTITION BY s.object_id, s.store ORDER BY s.observed_at DESC, s.id DESC) AS rn_desc
    FROM (SELECT * FROM recent UNION ALL SELECT * FROM prior) s
    WINDOW w AS (PARTITION BY s.object_id, s.store ORDER BY s.observed_at, s.id)
  ), cur AS (
    SELECT o.object_id, o.store, o.price, o.observed_at FROM obs o
    WHERE o.rn_desc = 1 AND o.observed_at >= now() - make_interval(days => _days)
  ), ref AS (
    SELECT DISTINCT ON (o.object_id, o.store) o.object_id, o.store, o.price AS ref_price
    FROM obs o
    WHERE o.rn_desc > 1 AND o.next_at - o.observed_at >= interval '24 hours'
      AND o.next_at >= now() - make_interval(days => _days)
    ORDER BY o.object_id, o.store, o.observed_at, o.id
  )
  SELECT c.object_id, c.store, r.ref_price, c.price, round((r.ref_price - c.price) / r.ref_price * 100, 1), c.observed_at
  FROM cur c JOIN ref r ON r.object_id = c.object_id AND r.store = c.store
  WHERE r.ref_price > 0 AND c.price > 0
    AND (r.ref_price - c.price) / r.ref_price * 100 >= _min_percent
    AND (r.ref_price - c.price) / r.ref_price * 100 <= _max_percent
  ORDER BY (r.ref_price - c.price) / r.ref_price DESC
  LIMIT 500
$function$;