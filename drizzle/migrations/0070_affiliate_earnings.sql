CREATE TABLE public.affiliate_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network text NOT NULL CHECK (network IN ('awin','lomadee','mercadolivre')),
  account text NOT NULL DEFAULT '',
  external_id text NOT NULL,
  store text NOT NULL DEFAULT '',
  transaction_date timestamptz NOT NULL,
  sale_amount numeric NOT NULL DEFAULT 0,
  commission numeric NOT NULL DEFAULT 0,
  status text NOT NULL CHECK (status IN ('pending','approved','declined')),
  origin text NOT NULL DEFAULT 'api' CHECK (origin IN ('api','csv','manual')),
  raw jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (network, account, external_id)
);
CREATE INDEX affiliate_transactions_date ON public.affiliate_transactions (transaction_date DESC);
CREATE TABLE public.affiliate_store_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network text NOT NULL CHECK (network IN ('awin','lomadee','mercadolivre')),
  account text NOT NULL DEFAULT '',
  store text NOT NULL,
  period_month date NOT NULL,
  clicks integer,
  sales integer NOT NULL DEFAULT 0,
  pending_commission numeric NOT NULL DEFAULT 0,
  approved_commission numeric NOT NULL DEFAULT 0,
  declined_commission numeric NOT NULL DEFAULT 0,
  origin text NOT NULL DEFAULT 'api' CHECK (origin IN ('api','manual')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (network, account, store, period_month)
);
CREATE TABLE public.affiliate_sources (
  key text PRIMARY KEY,
  label text NOT NULL,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text
);
CREATE TABLE public.affiliate_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  monthly_goal numeric NOT NULL DEFAULT 1621 CHECK (monthly_goal >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.affiliate_settings (singleton) VALUES (true);
INSERT INTO public.affiliate_sources (key,label) VALUES
 ('awin:3171077','Awin · 3171077 (CNPJ)'),('awin:3122101','Awin · 3122101 (PF)'),
 ('lomadee','Lomadee'),('mercadolivre:csv','Mercado Livre · CSV'),('mercadolivre:manual','Mercado Livre · lançamento mensal');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_transactions, public.affiliate_store_stats, public.affiliate_sources, public.affiliate_settings TO authenticated;
GRANT ALL ON public.affiliate_transactions, public.affiliate_store_stats, public.affiliate_sources, public.affiliate_settings TO service_role;
ALTER TABLE public.affiliate_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_store_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin all" ON public.affiliate_transactions FOR ALL TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());
CREATE POLICY "admin all" ON public.affiliate_store_stats FOR ALL TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());
CREATE POLICY "admin read" ON public.affiliate_sources FOR SELECT TO authenticated USING (public.caller_is_admin());
CREATE POLICY "admin update" ON public.affiliate_sources FOR UPDATE TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());
CREATE POLICY "admin read" ON public.affiliate_settings FOR SELECT TO authenticated USING (public.caller_is_admin());
CREATE POLICY "admin update" ON public.affiliate_settings FOR UPDATE TO authenticated USING (public.caller_is_admin()) WITH CHECK (public.caller_is_admin());