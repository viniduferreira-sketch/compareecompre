REVOKE ALL ON public.blog_comments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.blog_comment_budget FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, post_slug, author_name, content, status, admin_reply, admin_replied_at, created_at, approved_at) ON public.blog_comments TO anon;
GRANT INSERT (post_slug, author_name, author_email, content) ON public.blog_comments TO anon;
GRANT SELECT, UPDATE, DELETE ON public.blog_comments TO authenticated;