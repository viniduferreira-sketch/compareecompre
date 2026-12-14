CREATE TABLE public.blog_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_slug text NOT NULL REFERENCES public.posts(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  author_name text NOT NULL,
  author_email text,
  content text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_reply text,
  admin_replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  CONSTRAINT blog_comments_status_check CHECK (status IN ('pending','approved','rejected')),
  CONSTRAINT blog_comments_name_check CHECK (char_length(author_name) BETWEEN 2 AND 80 AND author_name !~ '<\s*/?\s*[a-zA-Z!]'),
  CONSTRAINT blog_comments_content_check CHECK (char_length(content) BETWEEN 5 AND 2000 AND content !~ '<\s*/?\s*[a-zA-Z!]'),
  CONSTRAINT blog_comments_email_check CHECK (author_email IS NULL OR (char_length(author_email) <= 255 AND author_email ~ '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$')),
  CONSTRAINT blog_comments_reply_check CHECK (admin_reply IS NULL OR char_length(admin_reply) BETWEEN 1 AND 4000)
);
CREATE INDEX blog_comments_post_idx ON public.blog_comments (post_slug, status, created_at);
CREATE INDEX blog_comments_status_idx ON public.blog_comments (status, created_at DESC);

-- Visitors: read every column except the e-mail, and send only the four form fields.
GRANT SELECT (id, post_slug, author_name, content, status, admin_reply, admin_replied_at, created_at, approved_at) ON public.blog_comments TO anon;
GRANT INSERT (post_slug, author_name, author_email, content) ON public.blog_comments TO anon;
GRANT SELECT, UPDATE, DELETE ON public.blog_comments TO authenticated;
GRANT ALL ON public.blog_comments TO service_role;

ALTER TABLE public.blog_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors read approved comments" ON public.blog_comments FOR SELECT TO anon USING (status = 'approved');
CREATE POLICY "Visitors send pending comments" ON public.blog_comments FOR INSERT TO anon WITH CHECK (status = 'pending' AND admin_reply IS NULL AND approved_at IS NULL);
CREATE POLICY "Admins read comments" ON public.blog_comments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));
CREATE POLICY "Admins update comments" ON public.blog_comments FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));
CREATE POLICY "Admins delete comments" ON public.blog_comments FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'admin'));

CREATE TABLE public.blog_comment_budget (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  minute timestamptz NOT NULL,
  used integer NOT NULL
);
GRANT ALL ON public.blog_comment_budget TO service_role;
ALTER TABLE public.blog_comment_budget ENABLE ROW LEVEL SECURITY;

-- Every new comment starts pending, whatever the caller sent, and passes the spam limits.
CREATE FUNCTION public.guard_blog_comment_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE allowed integer;
BEGIN
  NEW.id := gen_random_uuid();
  NEW.status := 'pending';
  NEW.admin_reply := NULL;
  NEW.admin_replied_at := NULL;
  NEW.approved_at := NULL;
  NEW.created_at := now();
  NEW.author_name := btrim(NEW.author_name);
  NEW.content := btrim(NEW.content);
  NEW.author_email := nullif(lower(btrim(NEW.author_email)), '');
  IF NOT EXISTS (SELECT 1 FROM public.posts WHERE slug = NEW.post_slug AND status IN ('publicado','agendado') AND publicado_em <= now()) THEN
    RAISE EXCEPTION 'comment_post_unavailable';
  END IF;
  IF EXISTS (SELECT 1 FROM public.blog_comments WHERE post_slug = NEW.post_slug AND content = NEW.content) THEN
    RAISE EXCEPTION 'comment_duplicate';
  END IF;
  IF (SELECT count(*) FROM public.blog_comments WHERE post_slug = NEW.post_slug AND status = 'pending') >= 30 THEN
    RAISE EXCEPTION 'comment_rate_limit';
  END IF;
  INSERT INTO public.blog_comment_budget(singleton, minute, used) VALUES (true, date_trunc('minute', now()), 1)
  ON CONFLICT (singleton) DO UPDATE SET minute = excluded.minute,
    used = CASE WHEN blog_comment_budget.minute = excluded.minute THEN blog_comment_budget.used + 1 ELSE 1 END
  WHERE blog_comment_budget.minute <> excluded.minute OR blog_comment_budget.used < 5
  RETURNING used INTO allowed;
  IF allowed IS NULL THEN
    RAISE EXCEPTION 'comment_rate_limit';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_blog_comment_insert() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER blog_comments_guard_insert BEFORE INSERT ON public.blog_comments
  FOR EACH ROW EXECUTE FUNCTION public.guard_blog_comment_insert();