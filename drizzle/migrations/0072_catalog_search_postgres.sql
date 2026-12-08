CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

CREATE TABLE public.catalog_search (
  object_id text PRIMARY KEY REFERENCES public.partner_catalog(object_id) ON DELETE CASCADE,
  dkey text NOT NULL,
  source text NOT NULL,
  store text, brand text, category_name text, product_type text,
  department text, site_type text, department_type text,
  price numeric, discount_percent numeric,
  free_shipping boolean, status text, quality_status text, price_review_status text,
  site_hidden boolean, image_missing boolean, medicine boolean,
  last_synced_ts bigint NOT NULL,
  popularity numeric NOT NULL DEFAULT 0,
  group_key text, gtin text, model text,
  taxonomy_version integer, attributes_version integer, attr_group_pending boolean,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE public.catalog_search_text (
  object_id text PRIMARY KEY REFERENCES public.partner_catalog(object_id) ON DELETE CASCADE,
  title_norm text NOT NULL,
  fts tsvector NOT NULL
);
GRANT ALL ON public.catalog_search, public.catalog_search_text TO service_role;
ALTER TABLE public.catalog_search ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_search_text ENABLE ROW LEVEL SECURITY;

CREATE INDEX catalog_search_department_idx ON public.catalog_search (department, site_type);
CREATE INDEX catalog_search_department_type_idx ON public.catalog_search (department_type);
CREATE INDEX catalog_search_store_idx ON public.catalog_search (store);
CREATE INDEX catalog_search_brand_idx ON public.catalog_search (brand);
CREATE INDEX catalog_search_category_idx ON public.catalog_search (category_name);
CREATE INDEX catalog_search_source_idx ON public.catalog_search (source, status);
CREATE INDEX catalog_search_group_idx ON public.catalog_search (group_key);
CREATE INDEX catalog_search_gtin_idx ON public.catalog_search (gtin) WHERE gtin IS NOT NULL;
CREATE INDEX catalog_search_price_idx ON public.catalog_search (price);
CREATE INDEX catalog_search_discount_idx ON public.catalog_search (discount_percent) WHERE discount_percent IS NOT NULL;
CREATE INDEX catalog_search_free_shipping_idx ON public.catalog_search (store) WHERE free_shipping;
CREATE INDEX catalog_search_hidden_idx ON public.catalog_search (object_id) WHERE site_hidden;
CREATE INDEX catalog_search_review_idx ON public.catalog_search (price_review_status) WHERE price_review_status IS NOT NULL;
CREATE INDEX catalog_search_taxonomy_idx ON public.catalog_search (taxonomy_version);
CREATE INDEX catalog_search_attributes_version_idx ON public.catalog_search (attributes_version);
CREATE INDEX catalog_search_group_pending_idx ON public.catalog_search (object_id) WHERE attr_group_pending;
CREATE INDEX catalog_search_no_listing_fields_idx ON public.catalog_search (object_id) WHERE image_missing IS NULL;
CREATE INDEX catalog_search_attrs_idx ON public.catalog_search USING gin (attrs jsonb_path_ops);
CREATE INDEX catalog_search_text_fts_idx ON public.catalog_search_text USING gin (fts);
CREATE INDEX catalog_search_text_trgm_idx ON public.catalog_search_text USING gin (title_norm extensions.gin_trgm_ops);

CREATE OR REPLACE FUNCTION public.catalog_search_row(_id text, _source text, r jsonb, _lsa timestamptz)
RETURNS public.catalog_search LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT _id, coalesce(nullif(r->>'group_key',''), _id), _source,
    r->>'store', r->>'brand', r->>'categoryName', r->>'productType',
    r->>'department', r->>'site_type', r->>'department_type',
    CASE WHEN jsonb_typeof(r->'price') = 'number' THEN (r->>'price')::numeric END,
    CASE WHEN jsonb_typeof(r->'discountPercent') = 'number' THEN (r->>'discountPercent')::numeric END,
    CASE WHEN jsonb_typeof(r->'freeShipping') = 'boolean' THEN (r->>'freeShipping')::boolean END,
    r->>'status', r->>'quality_status', r->>'price_review_status',
    CASE WHEN jsonb_typeof(r->'site_hidden') = 'boolean' THEN (r->>'site_hidden')::boolean END,
    CASE WHEN jsonb_typeof(r->'image_missing') = 'boolean' THEN (r->>'image_missing')::boolean END,
    CASE WHEN jsonb_typeof(r->'medicine') = 'boolean' THEN (r->>'medicine')::boolean END,
    CASE WHEN coalesce(r->>'last_synced_at','') = '' THEN 9999999999 ELSE floor(extract(epoch FROM _lsa))::bigint END,
    CASE WHEN jsonb_typeof(r->'popularity_score') = 'number' THEN (r->>'popularity_score')::numeric ELSE 0 END,
    nullif(r->>'group_key',''), nullif(r->>'gtin',''), nullif(r->>'model',''),
    CASE WHEN jsonb_typeof(r->'taxonomy_version') = 'number' THEN (r->>'taxonomy_version')::numeric::integer END,
    CASE WHEN jsonb_typeof(r->'attributes_version') = 'number' THEN (r->>'attributes_version')::numeric::integer END,
    CASE WHEN jsonb_typeof(r->'attr_group_pending') = 'boolean' THEN (r->>'attr_group_pending')::boolean END,
    coalesce((SELECT jsonb_object_agg(e.key, CASE jsonb_typeof(e.value)
        WHEN 'array' THEN coalesce((SELECT jsonb_agg(x #>> '{}') FROM jsonb_array_elements(e.value) x WHERE jsonb_typeof(x) <> 'null'), '[]'::jsonb)
        ELSE jsonb_build_array(e.value #>> '{}') END)
      FROM jsonb_each(r) e
      WHERE (e.key LIKE 'attr\_%' OR e.key = 'audience') AND e.key <> 'attr_group_pending' AND jsonb_typeof(e.value) NOT IN ('null','object')), '{}'::jsonb)
$$;

CREATE OR REPLACE FUNCTION public.catalog_search_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.record = NEW.record AND OLD.last_synced_at = NEW.last_synced_at AND OLD.source = NEW.source THEN RETURN NULL; END IF;
  DELETE FROM public.catalog_search WHERE object_id = NEW.object_id;
  IF coalesce(NEW.record->>'title','') = '' THEN
    DELETE FROM public.catalog_search_text WHERE object_id = NEW.object_id;
    RETURN NULL;
  END IF;
  INSERT INTO public.catalog_search SELECT (public.catalog_search_row(NEW.object_id, NEW.source, NEW.record, NEW.last_synced_at)).*;
  IF TG_OP = 'INSERT' OR (OLD.record->'title', OLD.record->'brand', OLD.record->'categoryName') IS DISTINCT FROM (NEW.record->'title', NEW.record->'brand', NEW.record->'categoryName')
     OR NOT EXISTS (SELECT 1 FROM public.catalog_search_text t WHERE t.object_id = NEW.object_id) THEN
    INSERT INTO public.catalog_search_text (object_id, title_norm, fts)
    VALUES (NEW.object_id, lower(unaccent(NEW.record->>'title')),
      setweight(to_tsvector('simple', unaccent(NEW.record->>'title')), 'A')
      || setweight(to_tsvector('simple', unaccent(coalesce(NEW.record->>'brand',''))), 'B')
      || setweight(to_tsvector('simple', unaccent(coalesce(NEW.record->>'categoryName',''))), 'C'))
    ON CONFLICT (object_id) DO UPDATE SET title_norm = excluded.title_norm, fts = excluded.fts;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER partner_catalog_search_sync AFTER INSERT OR UPDATE ON public.partner_catalog
FOR EACH ROW EXECUTE FUNCTION public.catalog_search_sync();

-- Filter tree (built by the server from the site's own filter expressions) to SQL. Field names are whitelisted and values are always quoted.
CREATE OR REPLACE FUNCTION public.catalog_filter_sql(_n jsonb) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE parts text[] := '{}'; c jsonb; f text; op text; col text; kind text; val text; isand boolean;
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
    ('site_type','s.site_type','text'),('department_type','s.department_type','text'),('status','s.status','text'),
    ('quality_status','s.quality_status','text'),('price_review_status','s.price_review_status','text'),
    ('group_key','s.group_key','text'),('gtin','s.gtin','text'),('model','s.model','text'),
    ('price','s.price','num'),('discountPercent','s.discount_percent','num'),('last_synced_ts','s.last_synced_ts','num'),
    ('popularity_score','s.popularity','num'),('taxonomy_version','s.taxonomy_version','num'),('attributes_version','s.attributes_version','num'),
    ('freeShipping','s.free_shipping','bool'),('site_hidden','s.site_hidden','bool'),('image_missing','s.image_missing','bool'),
    ('medicine','s.medicine','bool'),('attr_group_pending','s.attr_group_pending','bool')
  ) m(f, col, kind) WHERE m.f = _n->>'f';
  IF kind IS NULL THEN
    IF f LIKE 'attr\_%' OR f = 'audience' THEN
      IF op <> '=' THEN RAISE EXCEPTION 'unsupported operator for %', f; END IF;
      RETURN format('(s.attrs @> %L::jsonb)', jsonb_build_object(f, jsonb_build_array(val))::text);
    END IF;
    IF op <> '=' THEN RAISE EXCEPTION 'unsupported operator for %', f; END IF;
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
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
  fcols text := ''; fsql text := ''; fname text; fcol text; fkind text; i integer := 0; hasattrs boolean := false;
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
    fcol := NULL; fkind := NULL;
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
  hitexpr := CASE WHEN pick IS NOT NULL
    THEN '(select coalesce(jsonb_object_agg(k, p.record->k), ''{}''::jsonb) from unnest($2) k where p.record ? k) || jsonb_build_object(''objectID'', p.object_id)'
    ELSE '(p.record - $3) || jsonb_build_object(''objectID'', p.object_id)' END;
  hits := CASE WHEN lim = 0 THEN '''[]''::jsonb' ELSE format(
    '(select coalesce(jsonb_agg(%s order by x.rn), ''[]''::jsonb) from (select d.object_id, row_number() over (order by %s) rn from (select distinct on (dk) object_id, price, popularity, b, tr from m order by dk, %s) d order by %s limit %s offset %s) x join public.partner_catalog p on p.object_id = x.object_id)',
    hitexpr, orderby, orderby, orderby, lim, pg * lim) END;
  FOR attempt IN 1..2 LOOP
    stmt := format('with m as materialized (select s.object_id, %s as dk, s.price, s.popularity, %s as b, %s as tr%s from public.catalog_search s%s where %s%s) select jsonb_build_object(''nbHits'', (select count(distinct dk) from m), ''hits'', %s, ''facets'', jsonb_build_object(''_'', null%s) - ''_'')',
      CASE WHEN dist THEN 's.dkey' ELSE 's.object_id' END, boost, tr, fcols, tjoin, w, tcond, hits, fsql);
    EXECUTE stmt INTO result USING tsq, pick, strip;
    EXIT WHEN n = 0 OR NOT typo OR attempt = 2 OR (result->>'nbHits')::integer > 0;
    -- Nothing matched the exact words: accept close spellings of each word in the title.
    SELECT ' and ' || string_agg(format('(%L <%% t.title_norm)', x), ' and ') INTO tcond FROM unnest(words) x WHERE length(x) >= 4;
    EXIT WHEN tcond IS NULL;
    tr := '0::real';
  END LOOP;
  RETURN result || jsonb_build_object('page', pg, 'hitsPerPage', lim);
END $$;

CREATE OR REPLACE FUNCTION public.catalog_search_multi(_requests jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE r jsonb; out jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(_requests) <> 'array' OR jsonb_array_length(_requests) > 60 THEN RAISE EXCEPTION 'invalid requests'; END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(_requests) LOOP out := out || jsonb_build_array(public.catalog_search(r)); END LOOP;
  RETURN out;
END $$;

-- System only: walk the catalogue in pages ordered by id.
CREATE OR REPLACE FUNCTION public.catalog_browse(_where jsonb, _after text, _limit integer, _attrs text[]) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE result jsonb; lim integer := least(greatest(coalesce(_limit, 1000), 1), 1000);
BEGIN
  EXECUTE format('select jsonb_build_object(''hits'', coalesce(jsonb_agg(%s order by x.object_id), ''[]''::jsonb), ''last'', max(x.object_id), ''count'', count(*)) from (select s.object_id from public.catalog_search s where %s and ($1 is null or s.object_id > $1) order by s.object_id limit %s) x join public.partner_catalog p on p.object_id = x.object_id',
    CASE WHEN _attrs IS NOT NULL AND cardinality(_attrs) > 0
      THEN '(select coalesce(jsonb_object_agg(k, p.record->k), ''{}''::jsonb) from unnest($2) k where p.record ? k) || jsonb_build_object(''objectID'', p.object_id)'
      ELSE 'p.record || jsonb_build_object(''objectID'', p.object_id)' END,
    public.catalog_filter_sql(_where), lim) INTO result USING _after, _attrs;
  RETURN result;
END $$;

-- System only: merge partial changes into stored product records.
CREATE OR REPLACE FUNCTION public.patch_catalog_records(_updates jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer; m integer;
BEGIN
  IF jsonb_typeof(_updates) <> 'array' OR jsonb_array_length(_updates) > 1000 THEN RAISE EXCEPTION 'Invalid batch'; END IF;
  UPDATE public.partner_catalog p SET record = p.record || (u - 'objectID')
    FROM jsonb_array_elements(_updates) u
    WHERE p.object_id = u->>'objectID' AND NOT (u ? 'last_synced_at');
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.partner_catalog p SET record = p.record || (u - 'objectID'), last_synced_at = (u->>'last_synced_at')::timestamptz
    FROM jsonb_array_elements(_updates) u
    WHERE p.object_id = u->>'objectID' AND u ? 'last_synced_at';
  GET DIAGNOSTICS m = ROW_COUNT;
  RETURN n + m;
END $$;

REVOKE ALL ON FUNCTION public.catalog_search_row(text, text, jsonb, timestamptz), public.catalog_search_sync(), public.catalog_filter_sql(jsonb), public.catalog_search(jsonb), public.catalog_search_multi(jsonb), public.catalog_browse(jsonb, text, integer, text[]), public.patch_catalog_records(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_search(jsonb), public.catalog_search_multi(jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.catalog_search_row(text, text, jsonb, timestamptz), public.catalog_filter_sql(jsonb), public.catalog_browse(jsonb, text, integer, text[]), public.patch_catalog_records(jsonb) TO service_role;