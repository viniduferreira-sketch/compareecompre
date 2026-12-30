CREATE TABLE public.ml_pilot_departments (
 department text PRIMARY KEY,
 position integer NOT NULL,
 enabled boolean NOT NULL DEFAULT true,
 state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','gate','gate_failed','trial','approved')),
 gate_started_at timestamptz,
 gate_measured_at timestamptz,
 gate_sample integer,
 gate_matched integer,
 gate_green integer,
 state_note text,
 trial_started_at timestamptz,
 approved_at timestamptz,
 approved_by uuid,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid
);
GRANT SELECT, UPDATE ON public.ml_pilot_departments TO authenticated;
GRANT ALL ON public.ml_pilot_departments TO service_role;
ALTER TABLE public.ml_pilot_departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_departments_admin_read ON public.ml_pilot_departments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY ml_pilot_departments_admin_update ON public.ml_pilot_departments FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
INSERT INTO public.ml_pilot_departments (department, position, enabled, state, approved_at, state_note) VALUES
 ('Celulares', 1, true, 'approved', now(), 'Ligado no piloto inicial'),
 ('Eletrônicos', 2, true, 'approved', now(), 'Ligado no piloto inicial'),
 ('Casa', 3, true, 'queued', NULL, NULL),
 ('Games', 4, true, 'queued', NULL, NULL),
 ('Beleza', 5, true, 'queued', NULL, NULL),
 ('Esportes', 6, true, 'queued', NULL, NULL),
 ('Brinquedos', 7, true, 'queued', NULL, NULL),
 ('Ferramentas e Construção', 8, true, 'queued', NULL, NULL),
 ('Livros e Papelaria', 9, true, 'queued', NULL, NULL),
 ('Alimentos e Bebidas', 10, true, 'queued', NULL, NULL),
 ('Automotivo', 11, true, 'queued', NULL, NULL),
 ('Moda', 12, false, 'queued', NULL, 'Só liga manualmente');

ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS expansion_paused boolean NOT NULL DEFAULT false;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS expansion_pause_reason text;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS expansion_paused_at timestamptz;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS daily_limit integer NOT NULL DEFAULT 500;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS daily_limit_effective integer NOT NULL DEFAULT 500;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS expansion_day date;
ALTER TABLE public.ml_pilot_settings ADD COLUMN IF NOT EXISTS cycle_overrun_at timestamptz;
ALTER TABLE public.ml_pilot_settings ADD CONSTRAINT ml_pilot_settings_daily_limit_range CHECK (daily_limit BETWEEN 0 AND 5000 AND daily_limit_effective BETWEEN 0 AND 5000);

ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'prospect';
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS included_at timestamptz;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS gate_sample boolean NOT NULL DEFAULT false;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS popularity numeric NOT NULL DEFAULT 0;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS our_price numeric;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS green_offers integer;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS price_spread numeric;
ALTER TABLE public.ml_pilot_products ADD COLUMN IF NOT EXISTS measured_at timestamptz;
-- Every product already in the pilot belongs to the departments that were switched on (Celulares, Eletrônicos).
UPDATE public.ml_pilot_products SET stage = 'included', included_at = created_at, measured_at = last_checked_at;
UPDATE public.ml_pilot_products p SET green_offers = s.n, price_spread = s.spread
FROM (SELECT object_id, count(*)::int AS n, (max(price) - min(price)) / nullif(min(price), 0) AS spread FROM public.ml_pilot_offers GROUP BY object_id) s
WHERE s.object_id = p.object_id;
ALTER TABLE public.ml_pilot_products ADD CONSTRAINT ml_pilot_products_stage_check CHECK (stage IN ('prospect','measuring','measured','included'));
CREATE INDEX IF NOT EXISTS ml_pilot_products_department_stage_idx ON public.ml_pilot_products (department, stage) WHERE active;

CREATE TABLE public.ml_pilot_daily (
 day date PRIMARY KEY,
 with_block jsonb NOT NULL DEFAULT '{}'::jsonb,
 included_new integer NOT NULL DEFAULT 0,
 daily_limit integer,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ml_pilot_daily TO authenticated;
GRANT ALL ON public.ml_pilot_daily TO service_role;
ALTER TABLE public.ml_pilot_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_daily_admin_read ON public.ml_pilot_daily FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE TABLE public.ml_pilot_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT now(),
 department text,
 kind text NOT NULL,
 note text NOT NULL
);
GRANT SELECT ON public.ml_pilot_events TO authenticated;
GRANT ALL ON public.ml_pilot_events TO service_role;
ALTER TABLE public.ml_pilot_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY ml_pilot_events_admin_read ON public.ml_pilot_events FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX ml_pilot_events_at_idx ON public.ml_pilot_events (at DESC);

-- Refresh claims: included products first, then products being measured for the expansion (never while it is paused),
-- only in departments that are switched on.
CREATE OR REPLACE FUNCTION public.claim_ml_pilot_products(_limit integer)
RETURNS TABLE(object_id text, gtin text, catalog_product_id text, match_status text, our_item_id text, last_checked_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.ml_pilot_products p SET next_check_at = now() + interval '10 minutes'
 WHERE p.object_id IN (
   SELECT q.object_id FROM public.ml_pilot_products q
   JOIN public.ml_pilot_departments d ON d.department = q.department AND d.enabled
   WHERE q.active AND q.next_check_at <= now()
     AND (q.stage = 'included' OR (q.stage = 'measuring' AND NOT coalesce((SELECT s.expansion_paused FROM public.ml_pilot_settings s WHERE s.singleton), false)))
   ORDER BY (q.stage = 'included') DESC, q.next_check_at, q.object_id
   LIMIT greatest(1, least(_limit, 200))
   FOR UPDATE OF q SKIP LOCKED)
 RETURNING p.object_id, p.gtin, p.catalog_product_id, p.match_status, p.our_item_id, p.last_checked_at
$$;

CREATE OR REPLACE FUNCTION public.finish_ml_pilot_product(_object_id text, _catalog_product_id text, _match_status text, _next_check_at timestamptz, _error text, _replace boolean, _offers jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 UPDATE public.ml_pilot_products SET catalog_product_id = _catalog_product_id, match_status = _match_status,
   next_check_at = _next_check_at, last_checked_at = now(), last_error = _error, updated_at = now(),
   stage = CASE WHEN _replace AND stage = 'measuring' THEN 'measured' ELSE stage END,
   measured_at = CASE WHEN _replace THEN now() ELSE measured_at END
 WHERE object_id = _object_id;
 IF _replace THEN
   DELETE FROM public.ml_pilot_offers WHERE object_id = _object_id;
   INSERT INTO public.ml_pilot_offers (object_id, catalog_product_id, item_id, seller_id, seller_nickname, seller_sales, reputation_level, official_store, mercado_lider, price, free_shipping, affiliate_url, verified_at)
   SELECT _object_id, o->>'catalog_product_id', o->>'item_id', (o->>'seller_id')::bigint, o->>'seller_nickname', nullif(o->>'seller_sales', '')::integer,
     o->>'reputation_level', coalesce((o->>'official_store')::boolean, false), nullif(o->>'mercado_lider', ''), (o->>'price')::numeric,
     coalesce((o->>'free_shipping')::boolean, false), o->>'affiliate_url', now()
   FROM jsonb_array_elements(coalesce(_offers, '[]'::jsonb)) o;
   -- Price difference between all listed offers (ours included), used to rank products for the expansion.
   UPDATE public.ml_pilot_products p SET green_offers = s.n,
     price_spread = CASE WHEN s.n = 0 THEN NULL ELSE (greatest(s.hi, coalesce(p.our_price, s.hi)) - least(s.lo, coalesce(p.our_price, s.lo))) / nullif(least(s.lo, coalesce(p.our_price, s.lo)), 0) END
   FROM (SELECT count(*)::int AS n, max((o->>'price')::numeric) AS hi, min((o->>'price')::numeric) AS lo FROM jsonb_array_elements(coalesce(_offers, '[]'::jsonb)) o) s
   WHERE p.object_id = _object_id;
 END IF;
END $$;

-- Visitors only see offers of included products in switched-on departments, verified in the last 24 hours.
CREATE OR REPLACE FUNCTION public.ml_pilot_public_offers(_object_id text)
RETURNS TABLE(item_id text, seller_nickname text, seller_sales integer, reputation_level text, official_store boolean, mercado_lider text, price numeric, free_shipping boolean, affiliate_url text, verified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT o.item_id, o.seller_nickname, o.seller_sales, o.reputation_level, o.official_store, o.mercado_lider, o.price, o.free_shipping, o.affiliate_url, o.verified_at
 FROM public.ml_pilot_offers o JOIN public.ml_pilot_products p ON p.object_id = o.object_id
 WHERE o.object_id = _object_id AND p.active AND p.stage = 'included' AND o.verified_at > now() - interval '24 hours'
   AND EXISTS (SELECT 1 FROM public.ml_pilot_settings s WHERE s.singleton AND s.enabled)
   AND EXISTS (SELECT 1 FROM public.ml_pilot_departments d WHERE d.department = p.department AND d.enabled)
 ORDER BY o.price, o.item_id
 LIMIT 3
$$;

-- Queue prospects for measurement: most accessed (outbound clicks in 30 days) first, then popularity.
CREATE FUNCTION public.ml_pilot_queue_measure(_department text, _limit integer, _gate boolean)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 WITH clicks AS (SELECT offer_id, count(*) AS n FROM public.outbound_clicks WHERE created_at >= now() - interval '30 days' GROUP BY offer_id),
 picked AS (SELECT p.object_id FROM public.ml_pilot_products p LEFT JOIN clicks c ON c.offer_id = p.object_id
   WHERE p.active AND p.department = _department AND p.stage = 'prospect'
   ORDER BY coalesce(c.n, 0) DESC, p.popularity DESC, p.object_id
   LIMIT greatest(0, least(_limit, 1000))),
 upd AS (UPDATE public.ml_pilot_products p SET stage = 'measuring', gate_sample = p.gate_sample OR _gate, next_check_at = now(), updated_at = now()
   FROM picked WHERE p.object_id = picked.object_id RETURNING 1)
 SELECT count(*)::int FROM upd
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_queue_measure(text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ml_pilot_queue_measure(text, integer, boolean) TO service_role;

-- Include measured products with a catalog match: most accessed first, then the biggest price difference between offers.
CREATE FUNCTION public.ml_pilot_include(_department text, _limit integer)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 WITH clicks AS (SELECT offer_id, count(*) AS n FROM public.outbound_clicks WHERE created_at >= now() - interval '30 days' GROUP BY offer_id),
 picked AS (SELECT p.object_id FROM public.ml_pilot_products p LEFT JOIN clicks c ON c.offer_id = p.object_id
   WHERE p.active AND p.department = _department AND p.stage = 'measured' AND p.match_status = 'matched'
   ORDER BY coalesce(c.n, 0) DESC, p.price_spread DESC NULLS LAST, p.popularity DESC, p.object_id
   LIMIT greatest(0, least(_limit, 1000))),
 upd AS (UPDATE public.ml_pilot_products p SET stage = 'included', included_at = now(), updated_at = now()
   FROM picked WHERE p.object_id = picked.object_id RETURNING 1)
 SELECT count(*)::int FROM upd
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_include(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ml_pilot_include(text, integer) TO service_role;

-- Per-department coverage (admin reads through RLS; the routine reads with the service role).
CREATE FUNCTION public.ml_pilot_department_stats()
RETURNS TABLE(department text, eligible integer, included integer, with_block integer, new_today integer, prospects integer, measuring integer, measured_matched integer,
  gate_total integer, gate_pending integer, gate_matched integer, gate_green integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 WITH fresh AS (SELECT DISTINCT object_id FROM public.ml_pilot_offers WHERE verified_at > now() - interval '24 hours'),
 today AS (SELECT (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo') AS start)
 SELECT p.department,
   count(*) FILTER (WHERE p.active)::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'included')::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'included' AND f.object_id IS NOT NULL)::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'included' AND p.included_at >= (SELECT start FROM today))::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'prospect')::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'measuring')::int,
   count(*) FILTER (WHERE p.active AND p.stage = 'measured' AND p.match_status = 'matched')::int,
   count(*) FILTER (WHERE p.gate_sample)::int,
   count(*) FILTER (WHERE p.gate_sample AND p.stage = 'measuring')::int,
   count(*) FILTER (WHERE p.gate_sample AND p.measured_at IS NOT NULL AND p.match_status = 'matched')::int,
   count(*) FILTER (WHERE p.gate_sample AND p.measured_at IS NOT NULL AND coalesce(p.green_offers, 0) > 0)::int
 FROM public.ml_pilot_products p LEFT JOIN fresh f ON f.object_id = p.object_id
 GROUP BY p.department
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_department_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ml_pilot_department_stats() TO authenticated, service_role;

-- Inputs of the automatic brakes, in one read.
CREATE FUNCTION public.ml_pilot_health()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 WITH runs AS (SELECT coalesce(sum(search_calls + items_calls + user_calls), 0)::int AS calls, coalesce(sum(rate_limited), 0)::int AS limited
   FROM public.ml_pilot_runs WHERE started_at >= now() - interval '6 hours'),
 inc AS (SELECT p.object_id, p.department, greatest(p.last_checked_at, p.included_at) AS seen FROM public.ml_pilot_products p
   JOIN public.ml_pilot_departments d ON d.department = p.department AND d.enabled
   WHERE p.active AND p.stage = 'included' AND p.match_status = 'matched'),
 offs AS (SELECT o.verified_at FROM public.ml_pilot_offers o JOIN inc ON inc.object_id = o.object_id),
 blocks AS (SELECT inc.department, count(DISTINCT inc.object_id)::int AS n FROM inc JOIN public.ml_pilot_offers o ON o.object_id = inc.object_id
   WHERE o.verified_at > now() - interval '24 hours' GROUP BY inc.department)
 SELECT jsonb_build_object(
   'calls6h', (SELECT calls FROM runs), 'rateLimited6h', (SELECT limited FROM runs),
   'offersTotal', (SELECT count(*) FROM offs), 'offersStale', (SELECT count(*) FROM offs WHERE verified_at < now() - interval '24 hours'),
   'refreshTotal', (SELECT count(*) FROM inc), 'late4h', (SELECT count(*) FROM inc WHERE seen < now() - interval '10 hours'),
   'late6h', (SELECT count(*) FROM inc WHERE seen < now() - interval '12 hours'),
   'withBlock', coalesce((SELECT jsonb_object_agg(department, n) FROM blocks), '{}'::jsonb))
$$;
REVOKE ALL ON FUNCTION public.ml_pilot_health() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ml_pilot_health() TO authenticated, service_role;