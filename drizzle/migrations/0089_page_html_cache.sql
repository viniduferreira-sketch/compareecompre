CREATE UNLOGGED TABLE public.page_html_cache (
  key text PRIMARY KEY,
  html text NOT NULL,
  stored_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX page_html_cache_stored_at_idx ON public.page_html_cache (stored_at);
ALTER TABLE public.page_html_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.page_html_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.page_html_cache TO service_role;
COMMENT ON TABLE public.page_html_cache IS 'Short-lived copies of public pages (same for every visitor), written and read only by the site server.';