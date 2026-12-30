CREATE TABLE public.telegram_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 auto_send boolean NOT NULL DEFAULT false,
 paused boolean NOT NULL DEFAULT false,
 min_drop_percent numeric NOT NULL DEFAULT 15 CHECK (min_drop_percent BETWEEN 5 AND 70),
 ml_min_cheaper_percent numeric NOT NULL DEFAULT 5 CHECK (ml_min_cheaper_percent BETWEEN 1 AND 70),
 max_per_day integer NOT NULL DEFAULT 10 CHECK (max_per_day BETWEEN 0 AND 100),
 min_interval_minutes integer NOT NULL DEFAULT 30 CHECK (min_interval_minutes BETWEEN 0 AND 1440),
 window_start_hour integer NOT NULL DEFAULT 8 CHECK (window_start_hour BETWEEN 0 AND 23),
 window_end_hour integer NOT NULL DEFAULT 22 CHECK (window_end_hour BETWEEN 1 AND 24),
 max_per_store integer NOT NULL DEFAULT 2 CHECK (max_per_store BETWEEN 0 AND 100),
 max_per_department integer NOT NULL DEFAULT 3 CHECK (max_per_department BETWEEN 0 AND 100),
 repeat_days integer NOT NULL DEFAULT 7 CHECK (repeat_days BETWEEN 0 AND 90),
 repeat_min_drop_percent numeric NOT NULL DEFAULT 10 CHECK (repeat_min_drop_percent BETWEEN 0 AND 90),
 cancel_on_price_change boolean NOT NULL DEFAULT true,
 blocked_stores text[] NOT NULL DEFAULT '{}',
 blog_since timestamptz NOT NULL DEFAULT now(),
 subscribers integer,
 subscribers_at timestamptz,
 drafts_generated_at timestamptz,
 send_lock_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid
);
GRANT SELECT, UPDATE ON public.telegram_settings TO authenticated;
GRANT ALL ON public.telegram_settings TO service_role;
ALTER TABLE public.telegram_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_settings_admin_read ON public.telegram_settings FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY telegram_settings_admin_update ON public.telegram_settings FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
INSERT INTO public.telegram_settings (singleton) VALUES (true);

CREATE TABLE public.telegram_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source text NOT NULL CHECK (source IN ('quedas','mercadolivre','blog')),
 status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','aprovado','enviado','rejeitado','falhou','cancelado')),
 status_reason text,
 dedupe_key text NOT NULL UNIQUE,
 object_id text,
 blog_post_id uuid,
 title text NOT NULL,
 store text,
 department text,
 image_url text,
 page_path text NOT NULL,
 price numeric,
 previous_price numeric,
 percent numeric,
 details jsonb NOT NULL DEFAULT '{}',
 caption text NOT NULL CHECK (char_length(caption) <= 900),
 caption_edited boolean NOT NULL DEFAULT false,
 price_seen_at timestamptz NOT NULL DEFAULT now(),
 scheduled_for timestamptz,
 approved_at timestamptz,
 approved_by uuid,
 auto_approved boolean NOT NULL DEFAULT false,
 sending_until timestamptz,
 attempts integer NOT NULL DEFAULT 0,
 sent_at timestamptz,
 sent_price numeric,
 message_id bigint,
 deleted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.telegram_posts TO authenticated;
GRANT ALL ON public.telegram_posts TO service_role;
ALTER TABLE public.telegram_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_posts_admin_read ON public.telegram_posts FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY telegram_posts_admin_update ON public.telegram_posts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX telegram_posts_status_idx ON public.telegram_posts (status, created_at DESC);
CREATE INDEX telegram_posts_sent_idx ON public.telegram_posts (sent_at DESC) WHERE sent_at IS NOT NULL;
CREATE INDEX telegram_posts_object_idx ON public.telegram_posts (object_id);

CREATE TABLE public.telegram_log (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT now(),
 level text NOT NULL CHECK (level IN ('info','warning','error')),
 post_id uuid,
 message text NOT NULL
);
GRANT SELECT ON public.telegram_log TO authenticated;
GRANT ALL ON public.telegram_log TO service_role;
ALTER TABLE public.telegram_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_log_admin_read ON public.telegram_log FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX telegram_log_created_idx ON public.telegram_log (created_at DESC);

CREATE TABLE public.telegram_post_visits (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT now(),
 post_id uuid NOT NULL,
 device text NOT NULL CHECK (device IN ('mobile','desktop'))
);
COMMENT ON TABLE public.telegram_post_visits IS 'Anonymous page visits arriving with utm_source=telegram; no visitor identifiers.';
GRANT SELECT ON public.telegram_post_visits TO authenticated;
GRANT ALL ON public.telegram_post_visits TO service_role;
ALTER TABLE public.telegram_post_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_post_visits_admin_read ON public.telegram_post_visits FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX telegram_post_visits_post_idx ON public.telegram_post_visits (post_id);

CREATE TABLE public.telegram_visit_budget (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), minute timestamptz NOT NULL, used integer NOT NULL);
GRANT ALL ON public.telegram_visit_budget TO service_role;
ALTER TABLE public.telegram_visit_budget ENABLE ROW LEVEL SECURITY;

-- Only visits to posts that were actually sent are kept; 300 per minute across the site.
CREATE OR REPLACE FUNCTION public.record_telegram_visit(_post_id uuid, _device text) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE allowed integer;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.telegram_posts WHERE id = _post_id AND sent_at IS NOT NULL) THEN RETURN false; END IF;
 INSERT INTO public.telegram_visit_budget(singleton,minute,used) VALUES(true,date_trunc('minute',now()),1)
 ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute, used=CASE WHEN telegram_visit_budget.minute=excluded.minute THEN telegram_visit_budget.used+1 ELSE 1 END
 WHERE telegram_visit_budget.minute<>excluded.minute OR telegram_visit_budget.used<300
 RETURNING used INTO allowed;
 IF allowed IS NULL THEN RETURN false; END IF;
 INSERT INTO public.telegram_post_visits(post_id, device) VALUES (_post_id, _device);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_telegram_visit(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_telegram_visit(uuid, text) TO service_role;

ALTER TABLE public.outbound_clicks ADD COLUMN IF NOT EXISTS utm_content text;
COMMENT ON COLUMN public.outbound_clicks.utm_content IS 'Campaign content token from the landing URL (e.g. Telegram post id); no visitor identifier.';
CREATE INDEX IF NOT EXISTS outbound_clicks_utm_content_idx ON public.outbound_clicks (utm_content) WHERE utm_content IS NOT NULL;
CREATE OR REPLACE FUNCTION public.record_outbound_click(payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE allowed integer;
BEGIN
 INSERT INTO public.outbound_click_budget(singleton,minute,used) VALUES(true,date_trunc('minute',now()),1)
 ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute, used=CASE WHEN outbound_click_budget.minute=excluded.minute THEN outbound_click_budget.used+1 ELSE 1 END
 WHERE outbound_click_budget.minute<>excluded.minute OR outbound_click_budget.used<300
 RETURNING used INTO allowed;
 IF allowed IS NULL THEN RETURN false; END IF;
 INSERT INTO public.outbound_clicks(offer_id,source,store_name,category,page_type,placement,referrer_host,utm_source,utm_medium,utm_campaign,utm_content,device,article_slug,seller_name)
 VALUES(payload->>'offer_id',payload->>'source',payload->>'store_name',payload->>'category',payload->>'page_type',payload->>'placement',payload->>'referrer_host',payload->>'utm_source',payload->>'utm_medium',payload->>'utm_campaign',payload->>'utm_content',payload->>'device',payload->>'article_slug',payload->>'seller_name');
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_outbound_click(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_outbound_click(jsonb) TO service_role;