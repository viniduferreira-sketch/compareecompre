CREATE TABLE public.price_drops_cache (
  object_id text NOT NULL,
  store text NOT NULL,
  previous_price numeric NOT NULL,
  current_price numeric NOT NULL,
  drop_percent numeric NOT NULL,
  changed_at timestamptz NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (object_id, store)
);
GRANT SELECT ON public.price_drops_cache TO anon, authenticated;
GRANT ALL ON public.price_drops_cache TO service_role;
ALTER TABLE public.price_drops_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Quedas de preço são públicas" ON public.price_drops_cache FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.refresh_price_drops_cache()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET statement_timeout = '120s' AS $$
DECLARE n integer;
BEGIN
  CREATE TEMP TABLE _drops ON COMMIT DROP AS SELECT * FROM public.recent_price_drops(5, 7, 70);
  DELETE FROM public.price_drops_cache WHERE true;
  INSERT INTO public.price_drops_cache (object_id, store, previous_price, current_price, drop_percent, changed_at)
    SELECT DISTINCT ON (object_id, store) object_id, store, previous_price, current_price, drop_percent, changed_at FROM _drops;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.refresh_price_drops_cache() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_price_drops_cache() TO service_role;

SELECT public.refresh_price_drops_cache();