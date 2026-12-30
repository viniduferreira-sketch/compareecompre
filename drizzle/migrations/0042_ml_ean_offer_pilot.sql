CREATE TABLE public.ml_pilot_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 enabled boolean NOT NULL DEFAULT true,
 backoff_until timestamptz,
 backoff_level integer NOT NULL DEFAULT 0,
 roster_refreshed_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid
);
GRANT SELECT, UPDATE ON public.ml_pilot_settings TO authenticated;
GRANT ALL ON public.ml_pilot_settings TO service_role;
ALTER TABLE public.ml_pilot_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_settings_admin_read ON public.ml_pilot_settings FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY ml_pilot_settings_admin_update ON public.ml_pilot_settings FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
INSERT INTO public.ml_pilot_settings (singleton) VALUES (true);

CREATE TABLE public.ml_pilot_products (
 object_id text PRIMARY KEY,
 source text NOT NULL,
 department text NOT NULL,
 gtin text NOT NULL,
 title text NOT NULL DEFAULT '',
 our_item_id text,
 catalog_product_id text,
 match_status text NOT NULL DEFAULT 'pending' CHECK (match_status IN ('pending','matched','no_match','error')),
 active boolean NOT NULL DEFAULT true,
 next_check_at timestamptz NOT NULL DEFAULT now(),
 last_checked_at timestamptz,
 last_error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ml_pilot_products TO authenticated;
GRANT ALL ON public.ml_pilot_products TO service_role;
ALTER TABLE public.ml_pilot_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_products_admin_read ON public.ml_pilot_products FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX ml_pilot_products_due_idx ON public.ml_pilot_products (next_check_at) WHERE active;

CREATE TABLE public.ml_pilot_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 object_id text NOT NULL REFERENCES public.ml_pilot_products(object_id) ON DELETE CASCADE,
 source text NOT NULL DEFAULT 'mercadolivre',
 catalog_product_id text NOT NULL,
 item_id text NOT NULL,
 seller_id bigint NOT NULL,
 seller_nickname text NOT NULL,
 reputation_level text NOT NULL,
 official_store boolean NOT NULL DEFAULT false,
 mercado_lider text,
 price numeric NOT NULL CHECK (price > 0),
 free_shipping boolean NOT NULL DEFAULT false,
 affiliate_url text NOT NULL,
 verified_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (object_id, item_id)
);
GRANT SELECT ON public.ml_pilot_offers TO authenticated;
GRANT ALL ON public.ml_pilot_offers TO service_role;
ALTER TABLE public.ml_pilot_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_offers_admin_read ON public.ml_pilot_offers FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX ml_pilot_offers_object_idx ON public.ml_pilot_offers (object_id, price);

CREATE TABLE public.ml_pilot_sellers (
 seller_id bigint PRIMARY KEY,
 nickname text NOT NULL,
 level_id text,
 power_seller_status text,
 checked_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ml_pilot_sellers TO authenticated;
GRANT ALL ON public.ml_pilot_sellers TO service_role;
ALTER TABLE public.ml_pilot_sellers ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_sellers_admin_read ON public.ml_pilot_sellers FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE TABLE public.ml_pilot_runs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 kind text NOT NULL CHECK (kind IN ('roster','refresh','skipped')),
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 search_calls integer NOT NULL DEFAULT 0,
 items_calls integer NOT NULL DEFAULT 0,
 user_calls integer NOT NULL DEFAULT 0,
 products integer NOT NULL DEFAULT 0,
 matched integer NOT NULL DEFAULT 0,
 offers integer NOT NULL DEFAULT 0,
 rate_limited integer NOT NULL DEFAULT 0,
 note text
);
GRANT SELECT ON public.ml_pilot_runs TO authenticated;
GRANT ALL ON public.ml_pilot_runs TO service_role;
ALTER TABLE public.ml_pilot_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_runs_admin_read ON public.ml_pilot_runs FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX ml_pilot_runs_started_idx ON public.ml_pilot_runs (started_at DESC);

-- Visitors only ever receive up to three offers verified in the last 24 hours, and none while the pilot is off.
CREATE FUNCTION public.ml_pilot_public_offers(_object_id text)
RETURNS TABLE(item_id text, seller_nickname text, reputation_level text, official_store boolean, mercado_lider text, price numeric, free_shipping boolean, affiliate_url text, verified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT o.item_id, o.seller_nickname, o.reputation_level, o.official_store, o.mercado_lider, o.price, o.free_shipping, o.affiliate_url, o.verified_at
 FROM public.ml_pilot_offers o JOIN public.ml_pilot_products p ON p.object_id = o.object_id
 WHERE o.object_id = _object_id AND p.active AND o.verified_at > now() - interval '24 hours'
   AND EXISTS (SELECT 1 FROM public.ml_pilot_settings s WHERE s.singleton AND s.enabled)
 ORDER BY o.price, o.item_id
 LIMIT 3
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_public_offers(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ml_pilot_public_offers(text) TO anon, authenticated, service_role;

ALTER TABLE public.outbound_clicks ADD COLUMN IF NOT EXISTS seller_name text;
COMMENT ON COLUMN public.outbound_clicks.seller_name IS 'Marketplace seller of the clicked offer; no visitor identifier.';
CREATE OR REPLACE FUNCTION public.record_outbound_click(payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE allowed integer;
BEGIN
 INSERT INTO public.outbound_click_budget(singleton,minute,used) VALUES(true,date_trunc('minute',now()),1)
 ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute, used=CASE WHEN outbound_click_budget.minute=excluded.minute THEN outbound_click_budget.used+1 ELSE 1 END
 WHERE outbound_click_budget.minute<>excluded.minute OR outbound_click_budget.used<300
 RETURNING used INTO allowed;
 IF allowed IS NULL THEN RETURN false; END IF;
 INSERT INTO public.outbound_clicks(offer_id,source,store_name,category,page_type,placement,referrer_host,utm_source,utm_medium,utm_campaign,device,article_slug,seller_name)
 VALUES(payload->>'offer_id',payload->>'source',payload->>'store_name',payload->>'category',payload->>'page_type',payload->>'placement',payload->>'referrer_host',payload->>'utm_source',payload->>'utm_medium',payload->>'utm_campaign',payload->>'device',payload->>'article_slug',payload->>'seller_name');
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_outbound_click(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_outbound_click(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.outbound_click_report() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 WITH recent AS (SELECT * FROM public.outbound_clicks WHERE created_at>=now()-interval '30 days'),
 sources AS (SELECT source AS label,count(*) AS count FROM recent GROUP BY source ORDER BY count DESC),
 stores AS (SELECT store_name AS label,count(*) AS count FROM recent GROUP BY store_name ORDER BY count DESC,store_name LIMIT 10),
 sellers AS (SELECT source||' · '||seller_name AS label,count(*) AS count FROM recent WHERE seller_name IS NOT NULL GROUP BY source,seller_name ORDER BY count DESC,seller_name LIMIT 10),
 categories AS (SELECT coalesce(category,'Sem categoria') AS label,count(*) AS count FROM recent GROUP BY category ORDER BY count DESC),
 placements AS (SELECT page_type||' / '||placement AS label,count(*) AS count FROM recent GROUP BY page_type,placement ORDER BY count DESC),
 items AS (SELECT offer_id,source,store_name,CASE WHEN page_type='cupom' THEN 'cupom' ELSE 'produto' END AS kind,count(*) AS count FROM recent GROUP BY offer_id,source,store_name,CASE WHEN page_type='cupom' THEN 'cupom' ELSE 'produto' END ORDER BY count DESC,offer_id LIMIT 20)
 SELECT jsonb_build_object('today',(SELECT count(*) FROM recent WHERE created_at>=date_trunc('day',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'),'days7',(SELECT count(*) FROM recent WHERE created_at>=now()-interval '7 days'),'days30',(SELECT count(*) FROM recent),'sources',coalesce((SELECT jsonb_agg(sources) FROM sources),'[]'::jsonb),'stores',coalesce((SELECT jsonb_agg(stores) FROM stores),'[]'::jsonb),'sellers',coalesce((SELECT jsonb_agg(sellers) FROM sellers),'[]'::jsonb),'categories',coalesce((SELECT jsonb_agg(categories) FROM categories),'[]'::jsonb),'placements',coalesce((SELECT jsonb_agg(placements) FROM placements),'[]'::jsonb),'items',coalesce((SELECT jsonb_agg(items) FROM items),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.outbound_click_report() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.outbound_click_report() TO authenticated;