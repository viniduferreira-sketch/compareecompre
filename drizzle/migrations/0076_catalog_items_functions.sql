DROP TRIGGER partner_catalog_search_sync ON public.partner_catalog;
DROP FUNCTION public.catalog_search_backfill_step(integer);
COMMENT ON TABLE public.catalog_search IS 'DEPRECATED: replaced by catalog_items and catalog_item_attrs';
COMMENT ON TABLE public.catalog_search_backfill_state IS 'DEPRECATED: one-off backfill finished';

-- Rows that changed while the slim tables were being filled.
INSERT INTO public.catalog_items
SELECT cs.object_id, hashtextextended(cs.dkey, 0), cs.source, cs.store, cs.brand, cs.category_name, cs.product_type, cs.department, cs.site_type, cs.price, cs.discount_percent,
  cs.free_shipping, cs.status, cs.quality_status, cs.price_review_status, cs.site_hidden, cs.image_missing, cs.medicine, cs.last_synced_ts, cs.popularity::real,
  cs.taxonomy_version::smallint, cs.attributes_version::smallint, cs.attr_group_pending
FROM public.catalog_search cs
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items i WHERE i.object_id = cs.object_id AND i.last_synced_ts = cs.last_synced_ts AND i.price IS NOT DISTINCT FROM cs.price
  AND i.status IS NOT DISTINCT FROM cs.status AND i.site_hidden IS NOT DISTINCT FROM cs.site_hidden AND i.image_missing IS NOT DISTINCT FROM cs.image_missing)
ON CONFLICT (object_id) DO UPDATE SET dk = excluded.dk, source = excluded.source, store = excluded.store, brand = excluded.brand, category_name = excluded.category_name,
  product_type = excluded.product_type, department = excluded.department, site_type = excluded.site_type, price = excluded.price, discount_percent = excluded.discount_percent,
  free_shipping = excluded.free_shipping, status = excluded.status, quality_status = excluded.quality_status, price_review_status = excluded.price_review_status,
  site_hidden = excluded.site_hidden, image_missing = excluded.image_missing, medicine = excluded.medicine, last_synced_ts = excluded.last_synced_ts, popularity = excluded.popularity,
  taxonomy_version = excluded.taxonomy_version, attributes_version = excluded.attributes_version, attr_group_pending = excluded.attr_group_pending;

CREATE OR REPLACE FUNCTION public.catalog_search_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE r jsonb; a jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.catalog_items WHERE object_id = OLD.object_id;
    DELETE FROM public.catalog_item_attrs WHERE object_id = OLD.object_id;
    RETURN NULL;
  END IF;
  r := NEW.record;
  IF TG_OP = 'UPDATE' AND OLD.record = NEW.record AND OLD.last_synced_at = NEW.last_synced_at AND OLD.source = NEW.source THEN RETURN NULL; END IF;
  DELETE FROM public.catalog_items WHERE object_id = NEW.object_id;
  IF coalesce(r->>'title','') = '' THEN
    DELETE FROM public.catalog_search_text WHERE object_id = NEW.object_id;
    DELETE FROM public.catalog_item_attrs WHERE object_id = NEW.object_id;
    RETURN NULL;
  END IF;
  INSERT INTO public.catalog_items (object_id, dk, source, store, brand, category_name, product_type, department, site_type, price, discount_percent,
    free_shipping, status, quality_status, price_review_status, site_hidden, image_missing, medicine, last_synced_ts, popularity, taxonomy_version, attributes_version, attr_group_pending)
  VALUES (NEW.object_id, hashtextextended(coalesce(nullif(r->>'group_key',''), NEW.object_id), 0), NEW.source,
    r->>'store', r->>'brand', r->>'categoryName', r->>'productType', r->>'department', r->>'site_type',
    CASE WHEN jsonb_typeof(r->'price') = 'number' THEN (r->>'price')::numeric END,
    CASE WHEN jsonb_typeof(r->'discountPercent') = 'number' THEN (r->>'discountPercent')::numeric END,
    CASE WHEN jsonb_typeof(r->'freeShipping') = 'boolean' THEN (r->>'freeShipping')::boolean END,
    r->>'status', r->>'quality_status', r->>'price_review_status',
    CASE WHEN jsonb_typeof(r->'site_hidden') = 'boolean' THEN (r->>'site_hidden')::boolean END,
    CASE WHEN jsonb_typeof(r->'image_missing') = 'boolean' THEN (r->>'image_missing')::boolean END,
    CASE WHEN jsonb_typeof(r->'medicine') = 'boolean' THEN (r->>'medicine')::boolean END,
    CASE WHEN coalesce(r->>'last_synced_at','') = '' THEN 9999999999 ELSE floor(extract(epoch FROM NEW.last_synced_at))::bigint END,
    CASE WHEN jsonb_typeof(r->'popularity_score') = 'number' THEN (r->>'popularity_score')::real ELSE 0 END,
    CASE WHEN jsonb_typeof(r->'taxonomy_version') = 'number' THEN (r->>'taxonomy_version')::numeric::smallint END,
    CASE WHEN jsonb_typeof(r->'attributes_version') = 'number' THEN (r->>'attributes_version')::numeric::smallint END,
    CASE WHEN jsonb_typeof(r->'attr_group_pending') = 'boolean' THEN (r->>'attr_group_pending')::boolean END);
  SELECT jsonb_object_agg(e.key, CASE jsonb_typeof(e.value)
      WHEN 'array' THEN coalesce((SELECT jsonb_agg(x #>> '{}') FROM jsonb_array_elements(e.value) x WHERE jsonb_typeof(x) <> 'null'), '[]'::jsonb)
      ELSE jsonb_build_array(e.value #>> '{}') END) INTO a
    FROM jsonb_each(r) e
    WHERE (e.key LIKE 'attr\_%' OR e.key = 'audience') AND e.key <> 'attr_group_pending' AND jsonb_typeof(e.value) NOT IN ('null','object');
  IF a IS NULL THEN DELETE FROM public.catalog_item_attrs WHERE object_id = NEW.object_id;
  ELSE INSERT INTO public.catalog_item_attrs (object_id, attrs) VALUES (NEW.object_id, a) ON CONFLICT (object_id) DO UPDATE SET attrs = excluded.attrs WHERE public.catalog_item_attrs.attrs IS DISTINCT FROM excluded.attrs;
  END IF;
  IF TG_OP = 'INSERT' OR (OLD.record->'title', OLD.record->'brand', OLD.record->'categoryName') IS DISTINCT FROM (r->'title', r->'brand', r->'categoryName')
     OR NOT EXISTS (SELECT 1 FROM public.catalog_search_text t WHERE t.object_id = NEW.object_id) THEN
    INSERT INTO public.catalog_search_text (object_id, title_norm, fts)
    VALUES (NEW.object_id, lower(unaccent(r->>'title')),
      setweight(to_tsvector('simple', unaccent(r->>'title')), 'A')
      || setweight(to_tsvector('simple', unaccent(coalesce(r->>'brand',''))), 'B')
      || setweight(to_tsvector('simple', unaccent(coalesce(r->>'categoryName',''))), 'C'))
    ON CONFLICT (object_id) DO UPDATE SET title_norm = excluded.title_norm, fts = excluded.fts;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER partner_catalog_search_sync AFTER INSERT OR UPDATE OR DELETE ON public.partner_catalog
FOR EACH ROW EXECUTE FUNCTION public.catalog_search_sync();

CREATE OR REPLACE FUNCTION public.catalog_filter_sql(_n jsonb) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE parts text[] := '{}'; c jsonb; f text; op text; col text; kind text; val text; isand boolean; sep integer;
BEGIN
  IF _n IS NULL OR jsonb_typeof(_n) <> 'object' THEN RETURN 'true'; END IF;
  IF _n ? 'and' OR _n ? 'or' THEN
    isand := _n ? 'and';
    FOR c IN SELECT * FROM jsonb_array_elements(CASE WHEN isand THEN _n->'and' ELSE _n->'or' END) LOOP
      parts := parts || public.catalog_filter_sql(c);
    END LOOP;
    IF cardinality(parts) = 0 THEN RETURN CASE WHEN isand THEN 'true' ELSE 'false' END; END IF;
    RETURN '(' || array_to_string(parts, CASE WHEN isand THEN ' and ' ELSE ' or ' END) || ')';
  END IF;
  IF _n ? 'not' THEN RETURN '((' || public.catalog_filter_sql(_n->'not') || ') is not true)'; END IF;
  f := _n->>'f'; op := coalesce(_n->>'op', '='); val := _n->>'v';
  IF f IS NULL OR val IS NULL THEN RAISE EXCEPTION 'invalid filter'; END IF;
  SELECT m.col, m.kind INTO col, kind FROM (VALUES
    ('objectID','s.object_id','text'),('source','s.source','text'),('store','s.store','text'),('brand','s.brand','text'),
    ('categoryName','s.category_name','text'),('productType','s.product_type','text'),('department','s.department','text'),
    ('site_type','s.site_type','text'),('status','s.status','text'),
    ('quality_status','s.quality_status','text'),('price_review_status','s.price_review_status','text'),
    ('price','s.price','num'),('discountPercent','s.discount_percent','num'),('last_synced_ts','s.last_synced_ts','num'),
    ('popularity_score','s.popularity','num'),('taxonomy_version','s.taxonomy_version','num'),('attributes_version','s.attributes_version','num'),
    ('freeShipping','s.free_shipping','bool'),('site_hidden','s.site_hidden','bool'),('image_missing','s.image_missing','bool'),
    ('medicine','s.medicine','bool'),('attr_group_pending','s.attr_group_pending','bool')
  ) m(f, col, kind) WHERE m.f = _n->>'f';
  IF kind IS NULL THEN
    IF op <> '=' THEN RAISE EXCEPTION 'unsupported operator for %', f; END IF;
    IF f = 'department_type' THEN
      sep := position(' > ' in val);
      IF sep = 0 THEN RETURN 'false'; END IF;
      RETURN format('(s.department = %L and s.site_type = %L)', left(val, sep - 1), substr(val, sep + 3));
    END IF;
    IF f LIKE 'attr\_%' OR f = 'audience' THEN
      RETURN format('(exists (select 1 from public.catalog_item_attrs a where a.object_id = s.object_id and a.attrs @> %L::jsonb))', jsonb_build_object(f, jsonb_build_array(val))::text);
    END IF;
    IF f = 'group_key' THEN
      RETURN format('(s.object_id in (select p.object_id from public.partner_catalog p where (p.record ->> ''group_key'') = %L))', val);
    END IF;
    RETURN format('((select p.record->>%L from public.partner_catalog p where p.object_id = s.object_id) = %L)', f, val);
  END IF;
  IF op = '=' THEN
    IF kind = 'text' THEN RETURN format('(%s = %L)', col, val); END IF;
    IF kind = 'bool' THEN RETURN format('(%s = %s)', col, CASE WHEN val = 'true' THEN 'true' ELSE 'false' END); END IF;
    RETURN format('(%s = %s)', col, val::numeric);
  END IF;
  IF kind <> 'num' THEN RAISE EXCEPTION 'unsupported operator for %', f; END IF;
  IF op = 'range' THEN RETURN format('(%s between %s and %s)', col, val::numeric, (_n->>'w')::numeric); END IF;
  IF op NOT IN ('>', '>=', '<', '<=', '!=') THEN RAISE EXCEPTION 'unsupported operator'; END IF;
  RETURN format('(%s %s %s)', col, op, val::numeric);
END $$;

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
      ('department','s.department'),('site_type','s.site_type'),('department_type','s.department || '' > '' || s.site_type'),('status','s.status'),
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
  IF hasattrs THEN fcols := fcols || ', (select a.attrs from public.catalog_item_attrs a where a.object_id = s.object_id) as attrs'; END IF;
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
    stmt := format('with m as materialized (select s.object_id, %s as dk, s.price, s.discount_percent, s.popularity, %s as b, %s as tr%s from public.catalog_items s%s where %s%s) select jsonb_build_object(''nbHits'', (select count(distinct dk) from m), ''hits'', %s, ''facets'', jsonb_build_object(''_'', null%s) - ''_''%s)',
      CASE WHEN dist THEN 's.dk' ELSE 'hashtextextended(s.object_id, 0)' END, boost, tr, fcols, tjoin, w, tcond, hits, fsql, csql);
    EXECUTE stmt INTO result USING tsq, pick, strip;
    EXIT WHEN n = 0 OR NOT typo OR attempt = 2 OR (result->>'nbHits')::integer > 0;
    SELECT ' and ' || string_agg(format('(%L <%% t.title_norm)', x), ' and ') INTO tcond FROM unnest(words) x WHERE length(x) >= 4;
    EXIT WHEN tcond IS NULL;
    tr := '0::real';
  END LOOP;
  RETURN result || jsonb_build_object('page', pg, 'hitsPerPage', lim);
END $$;

CREATE OR REPLACE FUNCTION public.catalog_browse(_where jsonb, _after text, _limit integer, _attrs text[]) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE result jsonb; lim integer := least(greatest(coalesce(_limit, 1000), 1), 1000);
BEGIN
  EXECUTE format('select jsonb_build_object(''hits'', coalesce(jsonb_agg(%s order by x.object_id), ''[]''::jsonb), ''last'', max(x.object_id), ''count'', count(*)) from (select s.object_id from public.catalog_items s where %s and ($1 is null or s.object_id > $1) order by s.object_id limit %s) x join public.partner_catalog p on p.object_id = x.object_id',
    CASE WHEN _attrs IS NOT NULL AND cardinality(_attrs) > 0
      THEN '(select coalesce(jsonb_object_agg(k, p.record->k), ''{}''::jsonb) from unnest($2) k where p.record ? k) || jsonb_build_object(''objectID'', p.object_id)'
      ELSE 'p.record || jsonb_build_object(''objectID'', p.object_id)' END,
    public.catalog_filter_sql(_where), lim) INTO result USING _after, _attrs;
  RETURN result;
END $$;
DELETE FROM public.catalog_search_cache WHERE key IS NOT NULL;