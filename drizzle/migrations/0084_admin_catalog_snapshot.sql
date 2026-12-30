CREATE TABLE public.admin_catalog_snapshot (id boolean PRIMARY KEY DEFAULT true CHECK (id), summary jsonb NOT NULL, refreshed_at timestamptz NOT NULL);
GRANT SELECT ON public.admin_catalog_snapshot TO authenticated;
GRANT ALL ON public.admin_catalog_snapshot TO service_role;
ALTER TABLE public.admin_catalog_snapshot ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_catalog_snapshot_read ON public.admin_catalog_snapshot FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE FUNCTION public.refresh_admin_catalog_snapshot() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public SET statement_timeout = '30s' AS $$
WITH grouped AS MATERIALIZED (
 SELECT source, coalesce(store, 'Sem loja') AS store,
 CASE WHEN popularity < 20 THEN '0–19' WHEN popularity < 40 THEN '20–39' WHEN popularity < 60 THEN '40–59' WHEN popularity < 80 THEN '60–79' ELSE '80–100' END AS bucket,
 count(*) AS n, bool_or(price > 0 AND status IS DISTINCT FROM 'unavailable' AND quality_status IS DISTINCT FROM 'rejected' AND site_hidden IS NOT TRUE AND price_review_status IS DISTINCT FROM 'pending') AS active
 FROM public.catalog_items GROUP BY 1,2,3
), sources AS (SELECT source AS label, sum(n)::bigint AS count FROM grouped GROUP BY source),
 stores AS (SELECT store AS label, sum(n)::bigint AS count, bool_or(active) AS active FROM grouped GROUP BY store),
 ranges AS (SELECT bucket AS label, sum(n)::bigint AS count FROM grouped GROUP BY bucket)
INSERT INTO public.admin_catalog_snapshot(id, summary, refreshed_at)
SELECT true, jsonb_build_object('total', coalesce((SELECT sum(n) FROM grouped),0), 'activeStores', (SELECT count(*) FROM stores WHERE active),
 'sources', coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY count DESC) FROM sources s),'[]'::jsonb),
 'stores', coalesce((SELECT jsonb_agg(jsonb_build_object('label',label,'count',count) ORDER BY count DESC) FROM (SELECT * FROM stores ORDER BY count DESC LIMIT 10) s),'[]'::jsonb),
 'distribution', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY label) FROM ranges r),'[]'::jsonb)), now()
ON CONFLICT(id) DO UPDATE SET summary = excluded.summary, refreshed_at = excluded.refreshed_at;
$$;
REVOKE ALL ON FUNCTION public.refresh_admin_catalog_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_admin_catalog_snapshot() TO service_role;
CREATE FUNCTION public.admin_catalog_summary() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN (SELECT summary || jsonb_build_object('catalogUpdatedAt', refreshed_at) FROM public.admin_catalog_snapshot WHERE id);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_catalog_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_catalog_summary() TO authenticated, service_role;
SELECT public.refresh_admin_catalog_snapshot();
SELECT cron.schedule('refresh-admin-catalog-summary', '46 * * * *', 'SELECT public.refresh_admin_catalog_snapshot()');