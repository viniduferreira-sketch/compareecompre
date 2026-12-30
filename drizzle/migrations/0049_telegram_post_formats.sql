ALTER TABLE public.telegram_posts DROP CONSTRAINT IF EXISTS telegram_posts_source_check;
ALTER TABLE public.telegram_posts ADD CONSTRAINT telegram_posts_source_check CHECK (source IN ('quedas','mercadolivre','desconto_loja','blog'));
-- Captions are now Telegram HTML; the visible-text limit is enforced in the app, the raw markup may be longer.
ALTER TABLE public.telegram_posts DROP CONSTRAINT IF EXISTS telegram_posts_caption_check;
ALTER TABLE public.telegram_posts ADD CONSTRAINT telegram_posts_caption_check CHECK (char_length(caption) <= 3000);
ALTER TABLE public.telegram_posts ADD COLUMN IF NOT EXISTS short_code text;
ALTER TABLE public.telegram_posts ADD COLUMN IF NOT EXISTS brand text;
ALTER TABLE public.telegram_posts ADD COLUMN IF NOT EXISTS flags text[] NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS telegram_posts_short_code_idx ON public.telegram_posts (short_code) WHERE short_code IS NOT NULL;
COMMENT ON COLUMN public.telegram_posts.short_code IS 'Code of the compareecompre.com/o/<code> link used by the post button.';
COMMENT ON COLUMN public.telegram_posts.flags IS 'Draft markers shown in the admin, e.g. imagem_pequena, sugerido_ia.';

ALTER TABLE public.telegram_settings ADD COLUMN IF NOT EXISTS store_discount_min_percent numeric NOT NULL DEFAULT 30 CHECK (store_discount_min_percent BETWEEN 5 AND 90);

CREATE TABLE public.telegram_link_clicks (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 created_at timestamptz NOT NULL DEFAULT now(),
 post_id uuid NOT NULL,
 device text NOT NULL CHECK (device IN ('mobile','desktop'))
);
COMMENT ON TABLE public.telegram_link_clicks IS 'Anonymous clicks on the short link of a sent Telegram post; no visitor identifiers.';
GRANT SELECT ON public.telegram_link_clicks TO authenticated;
GRANT ALL ON public.telegram_link_clicks TO service_role;
ALTER TABLE public.telegram_link_clicks ENABLE ROW LEVEL SECURITY;
CREATE POLICY telegram_link_clicks_admin_read ON public.telegram_link_clicks FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE INDEX telegram_link_clicks_post_idx ON public.telegram_link_clicks (post_id);

CREATE TABLE public.telegram_link_budget (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), minute timestamptz NOT NULL, used integer NOT NULL);
GRANT ALL ON public.telegram_link_budget TO service_role;
ALTER TABLE public.telegram_link_budget ENABLE ROW LEVEL SECURITY;

-- Resolves a short code to its page; a click is counted only for posts that were sent, at most 300 per minute site-wide.
CREATE OR REPLACE FUNCTION public.resolve_telegram_link(_code text, _device text)
RETURNS TABLE (post_id uuid, page_path text, source text) LANGUAGE plpgsql SET search_path = public AS $$
DECLARE p record; allowed integer;
BEGIN
 SELECT t.id, t.page_path, t.source, t.sent_at INTO p FROM public.telegram_posts t WHERE t.short_code = _code;
 IF NOT FOUND THEN RETURN; END IF;
 IF p.sent_at IS NOT NULL AND _device IN ('mobile','desktop') THEN
  INSERT INTO public.telegram_link_budget(singleton,minute,used) VALUES(true,date_trunc('minute',now()),1)
  ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute, used=CASE WHEN telegram_link_budget.minute=excluded.minute THEN telegram_link_budget.used+1 ELSE 1 END
  WHERE telegram_link_budget.minute<>excluded.minute OR telegram_link_budget.used<300
  RETURNING used INTO allowed;
  IF allowed IS NOT NULL THEN INSERT INTO public.telegram_link_clicks(post_id, device) VALUES (p.id, _device); END IF;
 END IF;
 post_id := p.id; page_path := p.page_path; source := p.source;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.resolve_telegram_link(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_telegram_link(text, text) TO service_role;