ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS roster_cursor text;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS roster_started_at timestamptz;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS roster_seen_at timestamptz;

-- Reserve due products for ten minutes so overlapping runs never process the same product.
CREATE FUNCTION public.claim_ml_pilot_products(_limit integer)
RETURNS TABLE(object_id text, gtin text, catalog_product_id text, match_status text, our_item_id text, last_checked_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.ml_pilot_products p SET next_check_at = now() + interval '10 minutes'
 WHERE p.object_id IN (
   SELECT object_id FROM public.ml_pilot_products
   WHERE active AND next_check_at <= now()
   ORDER BY next_check_at, object_id
   LIMIT greatest(1, least(_limit, 200))
   FOR UPDATE SKIP LOCKED)
 RETURNING p.object_id, p.gtin, p.catalog_product_id, p.match_status, p.our_item_id, p.last_checked_at
$$;
REVOKE ALL ON FUNCTION public.claim_ml_pilot_products(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ml_pilot_products(integer) TO service_role;

-- One write per product: match result, schedule and (when the API answered) the full replacement of its offers.
CREATE FUNCTION public.finish_ml_pilot_product(_object_id text, _catalog_product_id text, _match_status text, _next_check_at timestamptz, _error text, _replace boolean, _offers jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.ml_pilot_products SET catalog_product_id = _catalog_product_id, match_status = _match_status,
   next_check_at = _next_check_at, last_checked_at = now(), last_error = _error, updated_at = now()
 WHERE object_id = _object_id;
 IF _replace THEN
   DELETE FROM public.ml_pilot_offers WHERE object_id = _object_id;
   INSERT INTO public.ml_pilot_offers (object_id, catalog_product_id, item_id, seller_id, seller_nickname, reputation_level, official_store, mercado_lider, price, free_shipping, affiliate_url, verified_at)
   SELECT _object_id, o->>'catalog_product_id', o->>'item_id', (o->>'seller_id')::bigint, o->>'seller_nickname', o->>'reputation_level',
     coalesce((o->>'official_store')::boolean, false), nullif(o->>'mercado_lider', ''), (o->>'price')::numeric,
     coalesce((o->>'free_shipping')::boolean, false), o->>'affiliate_url', now()
   FROM jsonb_array_elements(coalesce(_offers, '[]'::jsonb)) o;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.finish_ml_pilot_product(text, text, text, timestamptz, text, boolean, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_ml_pilot_product(text, text, text, timestamptz, text, boolean, jsonb) TO service_role;