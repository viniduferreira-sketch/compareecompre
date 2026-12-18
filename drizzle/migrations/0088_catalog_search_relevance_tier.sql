CREATE OR REPLACE FUNCTION public.catalog_search(_req jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
 SET work_mem TO '24MB'
 SET jit TO 'off'
AS $function$
DECLARE
  w text := public.catalog_filter_sql(_req->'where');
  boost text := CASE WHEN jsonb_typeof(_req->'boost') = 'object' THEN '((' || public.catalog_filter_sql(_req->'boost') || ') is true)' ELSE 'false' END;
  -- Relevance tier for typed searches: 2 = the product type the words name, 0 = parts and accessories, 1 = the rest.
  tier text := CASE WHEN jsonb_typeof(_req->'prefer') = 'object' OR jsonb_typeof(_req->'demote') = 'object' THEN
      'case' || CASE WHEN jsonb_typeof(_req->'prefer') = 'object' THEN ' when ((' || public.catalog_filter_sql(_req->'prefer') || ') is true) then 2' ELSE '' END
             || CASE WHEN jsonb_typeof(_req->'demote') = 'object' THEN ' when ((' || public.catalog_filter_sql(_req->'demote') || ') is true) then 0' ELSE '' END
             || ' else 1 end'
    ELSE '1' END;
  lim integer := least(greatest(coalesce((_req->>'limit')::integer, 20), 0), 1000);
  pg integer := least(greatest(coalesce((_req->>'page')::integer, 0), 0), 1000);
  dist boolean := coalesce((_req->>'distinct')::boolean, true);
  ord text := coalesce(_req->>'order', 'relevance');
  maxv integer := least(greatest(coalesce((_req->>'maxValues')::integer, 100), 1), 1000);
  typo boolean := coalesce((_req->>'typo')::boolean, true);
  per integer := least(greatest(coalesce((_req->>'per')::integer, 0), 0), 100);
  pick text[] := CASE WHEN jsonb_typeof(_req->'attrs') = 'array' AND jsonb_array_length(_req->'attrs') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(_req->'attrs')) END;
  strip text[] := ARRAY['description','qa','attributes','spec_attributes','images'];
  words text[]; tsq tsquery; n integer;
  tjoin text := ''; acte text := ''; tcond text := ''; tr text := '0::real';
  fcols text := ''; fsql text := ''; csql text := ''; fname text; fcol text; c jsonb; i integer := 0;
  orderby text; hitexpr text; hits text; picked text; stmt text; result jsonb; attempt integer;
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
    ELSE 'tier desc, round(tr::numeric, 1) desc, b desc, popularity desc, object_id' END;
  -- Facets are counted on the grouped rows (one per variant group), like the listing itself.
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
      fsql := fsql || format(', %L, (select coalesce(jsonb_object_agg(v, c), ''{}''::jsonb) from (select f%s::text v, count(*) c from u where f%s is not null group by 1 order by 2 desc limit %s) z)', fname, i, i, maxv);
    ELSIF fname LIKE 'attr\_%' OR fname = 'audience' THEN
      -- Attribute values are read only for the grouped rows, in one sorted index pass (row-by-row lookups took seconds on large types).
      acte := ', ua as materialized (select ia.attrs from public.catalog_item_attrs ia where ia.object_id = any (array(select object_id from u)))';
      fsql := fsql || format(', %L, (select coalesce(jsonb_object_agg(v, c), ''{}''::jsonb) from (select v, count(*) c from ua, jsonb_array_elements_text(ua.attrs->%L) v group by 1 order by 2 desc limit %s) z)', fname, fname, maxv);
    END IF;
  END LOOP;
  IF jsonb_typeof(_req->'counts') = 'array' AND jsonb_array_length(_req->'counts') > 0 THEN
    FOR c IN SELECT * FROM jsonb_array_elements(_req->'counts') LIMIT 20 LOOP
      csql := csql || CASE WHEN csql = '' THEN '' ELSE ', ' END || 'count(distinct dk) filter (where ' || public.catalog_filter_sql(c) || ')';
    END LOOP;
    csql := ', ''counts'', (select jsonb_build_array(' || csql || ') from m s)';
  END IF;
  hitexpr := CASE WHEN pick IS NOT NULL
    THEN '(select coalesce(jsonb_object_agg(k, p.record->k), ''{}''::jsonb) from unnest($2) k where p.record ? k) || jsonb_build_object(''objectID'', p.object_id)'
    ELSE '(p.record - $3) || jsonb_build_object(''objectID'', p.object_id)' END;
  picked := 'u';
  IF per > 0 THEN
    picked := format('(select * from (select g.*, row_number() over (partition by pstore order by %s) pr from u g) e where pr <= %s)', orderby, per);
  END IF;
  hits := CASE WHEN lim = 0 THEN '''[]''::jsonb' ELSE format(
    '(select coalesce(jsonb_agg(%s order by x.rn), ''[]''::jsonb) from (select d.object_id, row_number() over (order by %s) rn from %s d order by %s limit %s offset %s) x join public.partner_catalog p on p.object_id = x.object_id)',
    hitexpr, orderby, picked, orderby, lim, pg * lim) END;
  FOR attempt IN 1..2 LOOP
    stmt := format('with m as materialized (select s.object_id, %s as dk, s.price, s.discount_percent, s.popularity, s.store as pstore, %s as b, %s as tier, %s as tr%s from public.catalog_items s%s where %s%s), u as materialized (select distinct on (dk) * from m order by dk, %s)%s select jsonb_build_object(''nbHits'', (select count(*) from u), ''hits'', %s, ''facets'', jsonb_build_object(''_'', 0%s)%s)',
      CASE WHEN dist THEN 's.dk' ELSE 'hashtextextended(s.object_id, 0)' END, boost, tier, tr, fcols, tjoin, w, tcond, orderby, acte, hits, fsql, csql);
    EXECUTE stmt INTO result USING tsq, pick, strip;
    EXIT WHEN n = 0 OR NOT typo OR attempt = 2 OR (result->>'nbHits')::integer > 0;
    SELECT ' and ' || string_agg(format('(%L <%% t.title_norm)', x), ' and ') INTO tcond FROM unnest(words) x WHERE length(x) >= 4;
    EXIT WHEN tcond IS NULL;
    tr := '0::real';
  END LOOP;
  RETURN result || jsonb_build_object('page', pg, 'hitsPerPage', lim);
END $function$;
