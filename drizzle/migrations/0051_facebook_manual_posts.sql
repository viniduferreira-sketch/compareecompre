CREATE TABLE public.facebook_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 text text NOT NULL CHECK (length(btrim(text)) BETWEEN 1 AND 63206),
 image_url text,
 link_url text,
 scheduled_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'agendado' CHECK (status IN ('agendado','publicando','publicado','falhou','cancelado')),
 published_at timestamptz,
 error_message text,
 facebook_post_id text,
 attempted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.facebook_posts TO authenticated;
GRANT ALL ON public.facebook_posts TO service_role;
ALTER TABLE public.facebook_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY facebook_posts_admin_select ON public.facebook_posts FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY facebook_posts_admin_insert ON public.facebook_posts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') AND status = 'agendado');
CREATE POLICY facebook_posts_admin_update ON public.facebook_posts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') AND status = 'agendado') WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') AND status IN ('agendado','cancelado'));
CREATE INDEX facebook_posts_due ON public.facebook_posts (scheduled_at) WHERE status = 'agendado';
CREATE OR REPLACE FUNCTION public.claim_facebook_post(_id uuid) RETURNS SETOF public.facebook_posts LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.facebook_posts SET status = 'publicando', attempted_at = now(), updated_at = now()
 WHERE id = _id AND status = 'agendado' AND scheduled_at <= now() RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_facebook_post(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_facebook_post(uuid) TO service_role;