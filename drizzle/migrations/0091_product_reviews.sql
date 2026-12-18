CREATE TABLE public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_key text NOT NULL,
  object_id text NOT NULL,
  source text,
  product_title text NOT NULL DEFAULT '',
  rating smallint NOT NULL,
  solved text NOT NULL,
  comment text,
  author_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  CONSTRAINT product_reviews_rating_check CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT product_reviews_solved_check CHECK (solved IN ('yes','partly','no')),
  CONSTRAINT product_reviews_status_check CHECK (status IN ('pending','approved')),
  CONSTRAINT product_reviews_object_check CHECK (char_length(object_id) BETWEEN 1 AND 200),
  CONSTRAINT product_reviews_name_check CHECK (char_length(author_name) BETWEEN 2 AND 60 AND author_name !~ '<\s*/?\s*[a-zA-Z!]'),
  CONSTRAINT product_reviews_comment_check CHECK (comment IS NULL OR (char_length(comment) BETWEEN 10 AND 1000 AND comment !~ '<\s*/?\s*[a-zA-Z!]'))
);
CREATE INDEX product_reviews_key_idx ON public.product_reviews (product_key, status, created_at DESC);
CREATE INDEX product_reviews_status_idx ON public.product_reviews (status, created_at DESC);

REVOKE ALL ON public.product_reviews FROM PUBLIC, anon, authenticated;
-- Visitors only send the five form fields; they read approved reviews through the functions below.
GRANT INSERT (object_id, rating, solved, comment, author_name) ON public.product_reviews TO anon;
-- Administrators read everything, approve and delete; nobody can rewrite the text or the rating.
GRANT SELECT, DELETE ON public.product_reviews TO authenticated;
GRANT UPDATE (status, approved_at) ON public.product_reviews TO authenticated;
GRANT ALL ON public.product_reviews TO service_role;

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors send pending reviews" ON public.product_reviews FOR INSERT TO anon WITH CHECK (status = 'pending' AND approved_at IS NULL);
CREATE POLICY "Admins read reviews" ON public.product_reviews FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));
CREATE POLICY "Admins approve reviews" ON public.product_reviews FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));
CREATE POLICY "Admins delete reviews" ON public.product_reviews FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));

CREATE TABLE public.product_review_budget (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  minute timestamptz NOT NULL,
  used integer NOT NULL
);
REVOKE ALL ON public.product_review_budget FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.product_review_budget TO service_role;
ALTER TABLE public.product_review_budget ENABLE ROW LEVEL SECURITY;

-- Reviews belong to the EAN when the product has one, so every store's page of the same product shares them.
-- Kits and combos reuse the EAN of one of their items in partner feeds, so they keep their own page key.
CREATE FUNCTION public.product_review_key(_object_id text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN record->>'gtin' ~ '^[0-9]{8,14}$' AND record->>'gtin' !~ '^0+$'
      AND coalesce(record->>'title','') !~* '^\s*(combo|kit)\M' AND coalesce(record->>'title','') !~ '\s\+\s'
    THEN 'ean:' || (record->>'gtin')
    ELSE 'id:' || object_id END
  FROM public.partner_catalog WHERE object_id = _object_id
$$;
REVOKE EXECUTE ON FUNCTION public.product_review_key(text) FROM PUBLIC, anon, authenticated;

-- Every new review starts pending, whatever the caller sent, and passes the spam limits.
CREATE FUNCTION public.guard_product_review_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE allowed integer; product record;
BEGIN
  NEW.id := gen_random_uuid();
  NEW.status := 'pending';
  NEW.approved_at := NULL;
  NEW.created_at := now();
  NEW.author_name := btrim(NEW.author_name);
  NEW.comment := nullif(btrim(NEW.comment), '');
  SELECT p.source, left(coalesce(p.record->>'title',''), 300) AS title INTO product FROM public.partner_catalog p WHERE p.object_id = NEW.object_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'review_product_unavailable';
  END IF;
  NEW.source := product.source;
  NEW.product_title := product.title;
  NEW.product_key := public.product_review_key(NEW.object_id);
  IF EXISTS (SELECT 1 FROM public.product_reviews r WHERE r.product_key = NEW.product_key
      AND ((NEW.comment IS NOT NULL AND r.comment = NEW.comment)
        OR (NEW.comment IS NULL AND r.comment IS NULL AND r.status = 'pending' AND r.author_name = NEW.author_name AND r.rating = NEW.rating AND r.solved = NEW.solved))) THEN
    RAISE EXCEPTION 'review_duplicate';
  END IF;
  IF (SELECT count(*) FROM public.product_reviews r WHERE r.product_key = NEW.product_key AND r.status = 'pending') >= 30 THEN
    RAISE EXCEPTION 'review_rate_limit';
  END IF;
  INSERT INTO public.product_review_budget(singleton, minute, used) VALUES (true, date_trunc('minute', now()), 1)
  ON CONFLICT (singleton) DO UPDATE SET minute = excluded.minute,
    used = CASE WHEN product_review_budget.minute = excluded.minute THEN product_review_budget.used + 1 ELSE 1 END
  WHERE product_review_budget.minute <> excluded.minute OR product_review_budget.used < 5
  RETURNING used INTO allowed;
  IF allowed IS NULL THEN
    RAISE EXCEPTION 'review_rate_limit';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_product_review_insert() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER product_reviews_guard_insert BEFORE INSERT ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_product_review_insert();

-- What a product page shows: only approved reviews, newest first, with the totals.
CREATE FUNCTION public.product_reviews_public(_object_id text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH k AS (SELECT public.product_review_key(_object_id) AS key),
  approved AS (SELECT r.* FROM public.product_reviews r, k WHERE r.product_key = k.key AND r.status = 'approved')
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM approved),
    'average', (SELECT round(avg(rating), 1) FROM approved),
    'solved_yes', (SELECT count(*) FROM approved WHERE solved = 'yes'),
    'reviews', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'author_name', a.author_name, 'rating', a.rating, 'solved', a.solved, 'comment', a.comment, 'created_at', a.created_at) ORDER BY a.created_at DESC, a.id)
      FROM (SELECT * FROM approved ORDER BY created_at DESC, id LIMIT 200) a), '[]'::jsonb))
$$;
REVOKE EXECUTE ON FUNCTION public.product_reviews_public(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_reviews_public(text) TO anon, authenticated, service_role;

-- Stars for product cards: one row per listed product that has at least one approved review.
CREATE FUNCTION public.product_review_stats(_ids text[]) RETURNS TABLE(object_id text, total integer, average numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, count(*)::integer, round(avg(r.rating), 1)
  FROM unnest(_ids[1:100]) AS i(id)
  JOIN public.product_reviews r ON r.product_key = public.product_review_key(i.id) AND r.status = 'approved'
  WHERE EXISTS (SELECT 1 FROM public.product_reviews WHERE status = 'approved')
  GROUP BY i.id
$$;
REVOKE EXECUTE ON FUNCTION public.product_review_stats(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_review_stats(text[]) TO anon, authenticated, service_role;