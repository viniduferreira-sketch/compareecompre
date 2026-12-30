ALTER TABLE public.ml_pilot_offers ADD COLUMN IF NOT EXISTS seller_sales integer;
ALTER TABLE public.ml_pilot_sellers ADD COLUMN IF NOT EXISTS sales integer;

DROP FUNCTION public.ml_pilot_public_offers(text);
CREATE FUNCTION public.ml_pilot_public_offers(_object_id text)
RETURNS TABLE(item_id text, seller_nickname text, seller_sales integer, reputation_level text, official_store boolean, mercado_lider text, price numeric, free_shipping boolean, affiliate_url text, verified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT o.item_id, o.seller_nickname, o.seller_sales, o.reputation_level, o.official_store, o.mercado_lider, o.price, o.free_shipping, o.affiliate_url, o.verified_at
 FROM public.ml_pilot_offers o JOIN public.ml_pilot_products p ON p.object_id = o.object_id
 WHERE o.object_id = _object_id AND p.active AND o.verified_at > now() - interval '24 hours'
   AND EXISTS (SELECT 1 FROM public.ml_pilot_settings s WHERE s.singleton AND s.enabled)
 ORDER BY o.price, o.item_id
 LIMIT 3
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_public_offers(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ml_pilot_public_offers(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.finish_ml_pilot_product(_object_id text, _catalog_product_id text, _match_status text, _next_check_at timestamptz, _error text, _replace boolean, _offers jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.ml_pilot_products SET catalog_product_id = _catalog_product_id, match_status = _match_status,
   next_check_at = _next_check_at, last_checked_at = now(), last_error = _error, updated_at = now()
 WHERE object_id = _object_id;
 IF _replace THEN
   DELETE FROM public.ml_pilot_offers WHERE object_id = _object_id;
   INSERT INTO public.ml_pilot_offers (object_id, catalog_product_id, item_id, seller_id, seller_nickname, seller_sales, reputation_level, official_store, mercado_lider, price, free_shipping, affiliate_url, verified_at)
   SELECT _object_id, o->>'catalog_product_id', o->>'item_id', (o->>'seller_id')::bigint, o->>'seller_nickname', nullif(o->>'seller_sales', '')::integer,
     o->>'reputation_level', coalesce((o->>'official_store')::boolean, false), nullif(o->>'mercado_lider', ''), (o->>'price')::numeric,
     coalesce((o->>'free_shipping')::boolean, false), o->>'affiliate_url', now()
   FROM jsonb_array_elements(coalesce(_offers, '[]'::jsonb)) o;
 END IF;
END $$;