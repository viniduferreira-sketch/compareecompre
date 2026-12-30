CREATE OR REPLACE FUNCTION public.telegram_ml_candidates(_min_percent numeric, _limit integer)
RETURNS TABLE(object_id text, our_price numeric, ml_price numeric, item_id text, seller_nickname text, official_store boolean, mercado_lider text, verified_at timestamptz, cheaper_percent numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 WITH best AS (
  SELECT DISTINCT ON (o.object_id) o.object_id, p.our_price, o.price, o.item_id, o.seller_nickname, o.official_store, o.mercado_lider, o.verified_at
  FROM public.ml_pilot_offers o JOIN public.ml_pilot_products p ON p.object_id = o.object_id
  WHERE p.active AND p.stage = 'included' AND p.our_price IS NOT NULL AND p.our_price > 0
    AND o.verified_at > now() - interval '24 hours'
    AND EXISTS (SELECT 1 FROM public.ml_pilot_settings s WHERE s.singleton AND s.enabled)
    AND EXISTS (SELECT 1 FROM public.ml_pilot_departments d WHERE d.department = p.department AND d.enabled)
  ORDER BY o.object_id, o.price, o.item_id
 )
 SELECT b.object_id, b.our_price, b.price, b.item_id, b.seller_nickname, b.official_store, b.mercado_lider, b.verified_at,
        round((b.our_price - b.price) / b.our_price * 100, 1)
 FROM best b
 WHERE b.price <= b.our_price * (1 - _min_percent / 100)
 ORDER BY (b.our_price - b.price) / b.our_price DESC
 LIMIT greatest(1, least(_limit, 500))
$$;
REVOKE ALL ON FUNCTION public.telegram_ml_candidates(numeric, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_ml_candidates(numeric, integer) TO service_role;