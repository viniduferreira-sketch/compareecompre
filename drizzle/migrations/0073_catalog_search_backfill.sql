-- lovable-cron-fallback-reviewed: one-off bounded backfill; the job unschedules itself after the last batch (about 25 runs in total)
CREATE TABLE public.catalog_search_backfill_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  cursor text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.catalog_search_backfill_state TO service_role;
ALTER TABLE public.catalog_search_backfill_state ENABLE ROW LEVEL SECURITY;
INSERT INTO public.catalog_search_backfill_state (cursor) VALUES ('awin-17698-45366939355');

CREATE OR REPLACE FUNCTION public.catalog_search_backfill_step(_n integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE c text; last_id text; n integer;
BEGIN
  SELECT cursor INTO c FROM public.catalog_search_backfill_state WHERE singleton AND NOT done FOR UPDATE SKIP LOCKED;
  IF c IS NULL THEN RETURN 0; END IF;
  CREATE TEMP TABLE _batch ON COMMIT DROP AS
    SELECT p.object_id, p.source, p.record, p.last_synced_at FROM public.partner_catalog p WHERE p.object_id > c ORDER BY p.object_id LIMIT least(greatest(_n, 1), 10000);
  SELECT count(*), max(object_id) INTO n, last_id FROM _batch;
  IF n = 0 THEN
    UPDATE public.catalog_search_backfill_state SET done = true, updated_at = now() WHERE singleton;
    PERFORM cron.unschedule('catalog-search-backfill');
    RETURN 0;
  END IF;
  INSERT INTO public.catalog_search
    SELECT r.* FROM _batch b CROSS JOIN LATERAL public.catalog_search_row(b.object_id, b.source, b.record, b.last_synced_at) r
    WHERE coalesce(b.record->>'title','') <> '' ON CONFLICT (object_id) DO NOTHING;
  INSERT INTO public.catalog_search_text (object_id, title_norm, fts)
    SELECT b.object_id, lower(unaccent(b.record->>'title')),
      setweight(to_tsvector('simple', unaccent(b.record->>'title')), 'A') || setweight(to_tsvector('simple', unaccent(coalesce(b.record->>'brand',''))), 'B') || setweight(to_tsvector('simple', unaccent(coalesce(b.record->>'categoryName',''))), 'C')
    FROM _batch b WHERE coalesce(b.record->>'title','') <> '' ON CONFLICT (object_id) DO NOTHING;
  UPDATE public.catalog_search_backfill_state SET cursor = last_id, updated_at = now() WHERE singleton;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.catalog_search_backfill_step(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_search_backfill_step(integer) TO service_role;

SELECT cron.schedule('catalog-search-backfill', '* * * * *', 'select public.catalog_search_backfill_step(6000)');