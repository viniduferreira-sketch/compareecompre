CREATE TABLE public.product_price_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  product_id text NOT NULL,
  product_title text NOT NULL,
  store text NOT NULL DEFAULT '',
  reference_price numeric NOT NULL CHECK (reference_price > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  consent_at timestamptz NOT NULL,
  consent_text_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_checked_at timestamptz,
  last_notified_at timestamptz,
  last_notified_price numeric,
  notifications_sent integer NOT NULL DEFAULT 0,
  cancelled_at timestamptz,
  UNIQUE (email, product_id)
);
GRANT ALL ON public.product_price_alerts TO service_role;
REVOKE ALL ON public.product_price_alerts FROM anon, authenticated;
ALTER TABLE public.product_price_alerts ENABLE ROW LEVEL SECURITY;
CREATE INDEX product_price_alerts_active_idx ON public.product_price_alerts (product_id) WHERE status = 'active';
COMMENT ON TABLE public.product_price_alerts IS 'Private per-product price-drop alerts. Written only by validated server-side intake; read by admins through admin_product_price_alerts().';

CREATE OR REPLACE FUNCTION public.admin_product_price_alerts(_limit integer DEFAULT 200, _offset integer DEFAULT 0)
RETURNS TABLE(id uuid, email text, product_id text, product_title text, store text, reference_price numeric, status text, created_at timestamptz, last_notified_at timestamptz, last_notified_price numeric, notifications_sent integer, cancelled_at timestamptz, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN QUERY SELECT a.id, a.email, a.product_id, a.product_title, a.store, a.reference_price, a.status, a.created_at, a.last_notified_at, a.last_notified_price, a.notifications_sent, a.cancelled_at, count(*) OVER ()
    FROM public.product_price_alerts a ORDER BY a.created_at DESC LIMIT least(greatest(_limit, 1), 500) OFFSET greatest(_offset, 0);
END $$;
REVOKE ALL ON FUNCTION public.admin_product_price_alerts(integer, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_product_price_alerts(integer, integer) TO authenticated;