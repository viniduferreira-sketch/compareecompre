CREATE UNLOGGED TABLE public.catalog_search_cache (
  key text PRIMARY KEY,
  result jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.catalog_search_cache TO service_role;
ALTER TABLE public.catalog_search_cache ENABLE ROW LEVEL SECURITY;
CREATE INDEX catalog_search_cache_expires_idx ON public.catalog_search_cache (expires_at);

CREATE OR REPLACE FUNCTION public.catalog_search(_req jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions SET work_mem = '24MB' AS $$
DECLARE
  w text := public.catalog_filter_sql(_req->'where');
  boost text := CASE WHEN jsonb_typeof(_req->'boost') = 'object' THEN '((' || public.catalog_filter_sql(_req->'boost') || ') is true)' ELSE 'false' END;
  lim integer := least(greatest(coalesce((_req->>'limit')::integer, 20), 0), 1000);
  pg integer := least(greatest(coalesce((_req->>'page')::integer, 0), 0), 1000);
  dist boolean := coalesce((_req->>'distinct')::boolean, true);
  ord text := coalesce(_req->>'order', 'relevance');
  maxv integer := least(greatest(coalesce((_req->>'maxValues')::integer, 100), 1), 1000);
  typo boolean := coalesce((_req->>'typo')::boolean, true);
  pick text[] := CASE WHEN jsonb_typeof(_req->'attrs') = 'array' AND jsonb_array_length(_req->'attrs') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(_req->'attrs')) END;
  strip text[] := ARRAY['description','qa','attributes','spec_attributes','images'];
  words text[]; tsq tsquery; n integer;
  tjoin text := ''; tcond text := ''; tr text := '0::real';
  fcols text := ''; fsql text := ''; csql text := ''; fname text; fcol text; c jsonb; i integer := 0; hasattrs boolean := false;
  orderby text; hitexpr text; hits text; stmt text; result jsonb; attempt integer;
BEGIN
  SELECT array_agg(x) INTO words FROM regexp_split_to_table(lower(unaccent(left(coalesce(_req->>'q',''), 120))), '[^a-z0-9]+') x WHERE x <> '';
  n := coalesce(cardinality(words), 0);
  IF n > 0 THEN
    tsq := to_tsquery('simple', quote_literal(words[n]) || ':*');
    IF n > 1 THEN tsq := plainto_tsquery('simple', array_to_string(words[1:n-1], ' ')) && tsq; END IF;
    tjoin := ' join public.catalog_search_text t on t.object_id = s.object_id';
    tcond := ' and t.fts @@ $1';
    tr := 'ts_rank(t.fts, $1)';
  END IF;
  orderby := CASE ord WHEN 'price_asc' THEN 'price asc nulls last, popularity desc, object_id'
    WHEN 'price_desc' THEN 'price desc nulls last, popularity desc, object_id'
    ELSE 'round(tr::numeric, 1) desc, b desc, popularity desc, object_id' END;
  FOR fname IN SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(_req->'facets') = 'array' THEN _req->'facets' ELSE '[]'::jsonb END) LIMIT 40 LOOP
    i := i + 1;
    fcol := NULL;
    SELECT m.col INTO fcol FROM (VALUES
      ('source','s.source'),('store','s.store'),('brand','s.brand'),('categoryName','s.category_name'),('productType','s.product_type'),
      ('department','s.department'),('site_type','s.site_type'),('department_type','s.department_type'),('status','s.status'),
      ('quality_status','s.quality_status'),('freeShipping','s.free_shipping')
    ) m(f, col) WHERE m.f = fname;
    IF fcol IS NOT NULL THEN
      fcols := fcols || format(', %s as f%s', fcol, i);
      fsql := fsql || format(', %L, (select coalesce(jsonb_object_agg(v, c), ''{}''::jsonb) from (select f%s::text v, count(distinct dk) c from m where f%s is not null group by 1 order by 2 desc limit %s) z)', fname, i, i, maxv);
    ELSIF fname LIKE 'attr\_%' OR fname = 'audience' THEN
      hasattrs := true;
      fsql := fsql || format(', %L, (select coalesce(jsonb_object_agg(v, c), ''{}''::jsonb) from (select v, count(distinct dk) c from m, jsonb_array_elements_text(m.attrs->%L) v group by 1 order by 2 desc limit %s) z)', fname, fname, maxv);
    END IF;
  END LOOP;
  IF hasattrs THEN fcols := fcols || ', s.attrs'; END IF;
  -- Extra counts over the same matches (price bands, discount thresholds): only price and discount may be referenced.
  IF jsonb_typeof(_req->'counts') = 'array' AND jsonb_array_length(_req->'counts') > 0 THEN
    FOR c IN SELECT * FROM jsonb_array_elements(_req->'counts') LIMIT 20 LOOP
      csql := csql || CASE WHEN csql = '' THEN '' ELSE ', ' END || 'count(distinct dk) filter (where ' || public.catalog_filter_sql(c) || ')';
    END LOOP;
    csql := ', ''counts'', (select jsonb_build_array(' || csql || ') from m s)';
  END IF;
  hitexpr := CASE WHEN pick IS NOT NULL
    THEN '(select coalesce(jsonb_object_agg(k, p.record->k), ''{}''::jsonb) from unnest($2) k where p.record ? k) || jsonb_build_object(''objectID'', p.object_id)'
    ELSE '(p.record - $3) || jsonb_build_object(''objectID'', p.object_id)' END;
  hits := CASE WHEN lim = 0 THEN '''[]''::jsonb' ELSE format(
    '(select coalesce(jsonb_agg(%s order by x.rn), ''[]''::jsonb) from (select d.object_id, row_number() over (order by %s) rn from (select distinct on (dk) object_id, price, popularity, b, tr from m order by dk, %s) d order by %s limit %s offset %s) x join public.partner_catalog p on p.object_id = x.object_id)',
    hitexpr, orderby, orderby, orderby, lim, pg * lim) END;
  FOR attempt IN 1..2 LOOP
    stmt := format('with m as materialized (select s.object_id, %s as dk, s.price, s.discount_percent, s.popularity, %s as b, %s as tr%s from public.catalog_search s%s where %s%s) select jsonb_build_object(''nbHits'', (select count(distinct dk) from m), ''hits'', %s, ''facets'', jsonb_build_object(''_'', null%s) - ''_''%s)',
      CASE WHEN dist THEN 'hashtextextended(s.dkey, 0)' ELSE 'hashtextextended(s.object_id, 0)' END, boost, tr, fcols, tjoin, w, tcond, hits, fsql, csql);
    EXECUTE stmt INTO result USING tsq, pick, strip;
    EXIT WHEN n = 0 OR NOT typo OR attempt = 2 OR (result->>'nbHits')::integer > 0;
    -- Nothing matched the exact words: accept close spellings of each word in the title.
    SELECT ' and ' || string_agg(format('(%L <%% t.title_norm)', x), ' and ') INTO tcond FROM unnest(words) x WHERE length(x) >= 4;
    EXIT WHEN tcond IS NULL;
    tr := '0::real';
  END LOOP;
  RETURN result || jsonb_build_object('page', pg, 'hitsPerPage', lim);
END $$;

DROP FUNCTION public.catalog_search_multi(jsonb);
CREATE OR REPLACE FUNCTION public.catalog_search_multi(_requests jsonb, _fresh boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE r jsonb; res jsonb; k text; out jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(_requests) <> 'array' OR jsonb_array_length(_requests) > 60 THEN RAISE EXCEPTION 'invalid requests'; END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(_requests) LOOP
    res := NULL;
    IF NOT _fresh THEN
      k := md5(r::text);
      SELECT result INTO res FROM public.catalog_search_cache WHERE key = k AND expires_at > now();
    END IF;
    IF res IS NULL THEN
      res := public.catalog_search(r);
      IF NOT _fresh THEN
        INSERT INTO public.catalog_search_cache (key, result, expires_at)
        VALUES (k, res, now() + CASE WHEN coalesce((r->>'limit')::integer, 20) = 0 THEN interval '5 minutes' ELSE interval '2 minutes' END)
        ON CONFLICT (key) DO UPDATE SET result = excluded.result, expires_at = excluded.expires_at;
      END IF;
    END IF;
    out := out || jsonb_build_array(res);
  END LOOP;
  IF NOT _fresh AND random() < 0.02 THEN DELETE FROM public.catalog_search_cache WHERE expires_at < now(); END IF;
  RETURN out;
END $$;
REVOKE ALL ON FUNCTION public.catalog_search_multi(jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_search_multi(jsonb, boolean) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.patch_catalog_records(_updates jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer; m integer;
BEGIN
  IF jsonb_typeof(_updates) <> 'array' OR jsonb_array_length(_updates) > 1000 THEN RAISE EXCEPTION 'Invalid batch'; END IF;
  -- Rows that already hold every value are left alone (no rewrite, no triggers).
  UPDATE public.partner_catalog p SET record = p.record || (u - 'objectID')
    FROM jsonb_array_elements(_updates) u
    WHERE p.object_id = u->>'objectID' AND NOT (u ? 'last_synced_at') AND NOT (p.record @> (u - 'objectID'));
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.partner_catalog p SET record = p.record || (u - 'objectID'), last_synced_at = (u->>'last_synced_at')::timestamptz
    FROM jsonb_array_elements(_updates) u
    WHERE p.object_id = u->>'objectID' AND u ? 'last_synced_at';
  GET DIAGNOSTICS m = ROW_COUNT;
  RETURN n + m;
END $$;