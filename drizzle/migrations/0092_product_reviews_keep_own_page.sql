CREATE OR REPLACE FUNCTION public.product_reviews_public(_object_id text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH k AS (SELECT public.product_review_key(_object_id) AS key),
  approved AS (SELECT r.* FROM public.product_reviews r WHERE r.status = 'approved'
    AND (r.product_key = (SELECT key FROM k) OR r.object_id = _object_id))
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM approved),
    'average', (SELECT round(avg(rating), 1) FROM approved),
    'solved_yes', (SELECT count(*) FROM approved WHERE solved = 'yes'),
    'reviews', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'author_name', a.author_name, 'rating', a.rating, 'solved', a.solved, 'comment', a.comment, 'created_at', a.created_at) ORDER BY a.created_at DESC, a.id)
      FROM (SELECT * FROM approved ORDER BY created_at DESC, id LIMIT 200) a), '[]'::jsonb))
$$;

CREATE OR REPLACE FUNCTION public.product_review_stats(_ids text[]) RETURNS TABLE(object_id text, total integer, average numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, count(*)::integer, round(avg(r.rating), 1)
  FROM unnest(_ids[1:100]) AS i(id)
  JOIN public.product_reviews r ON r.status = 'approved' AND (r.product_key = public.product_review_key(i.id) OR r.object_id = i.id)
  WHERE EXISTS (SELECT 1 FROM public.product_reviews WHERE status = 'approved')
  GROUP BY i.id
$$;
CREATE INDEX product_reviews_object_idx ON public.product_reviews (object_id, status);