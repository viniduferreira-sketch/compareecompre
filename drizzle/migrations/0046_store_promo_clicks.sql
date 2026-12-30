CREATE TABLE public.store_promo_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  placement text NOT NULL CHECK (placement IN ('loja_cupom','loja_quedas','loja_generico')),
  store_slug text NOT NULL CHECK (store_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(store_slug) <= 80),
  action text NOT NULL CHECK (action IN ('ir_para_loja','copiar_codigo','ver_cupons','ver_produto','ver_quedas','ver_cupons_outras')),
  device text NOT NULL CHECK (device IN ('mobile','desktop'))
);
COMMENT ON TABLE public.store_promo_clicks IS 'Anonymous clicks on the store-page promotional block; no visitor identifiers.';
CREATE INDEX store_promo_clicks_created_at_idx ON public.store_promo_clicks(created_at);
GRANT ALL ON public.store_promo_clicks TO service_role;
ALTER TABLE public.store_promo_clicks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.store_promo_click_budget (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), minute timestamptz NOT NULL, used integer NOT NULL);
GRANT ALL ON public.store_promo_click_budget TO service_role;
ALTER TABLE public.store_promo_click_budget ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.record_store_promo_click(payload jsonb) RETURNS boolean LANGUAGE plpgsql SET search_path=public AS $$
DECLARE allowed integer;
BEGIN
 INSERT INTO public.store_promo_click_budget(singleton,minute,used) VALUES(true,date_trunc('minute',now()),1)
 ON CONFLICT(singleton) DO UPDATE SET minute=excluded.minute, used=CASE WHEN store_promo_click_budget.minute=excluded.minute THEN store_promo_click_budget.used+1 ELSE 1 END
 WHERE store_promo_click_budget.minute<>excluded.minute OR store_promo_click_budget.used<300
 RETURNING used INTO allowed;
 IF allowed IS NULL THEN RETURN false; END IF;
 INSERT INTO public.store_promo_clicks(placement,store_slug,action,device) VALUES(payload->>'placement',payload->>'store_slug',payload->>'action',payload->>'device');
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_store_promo_click(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_store_promo_click(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.store_promo_click_report() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 WITH recent AS (SELECT * FROM public.store_promo_clicks WHERE created_at>=now()-interval '30 days'),
 placements AS (SELECT placement AS label,count(*) AS count FROM recent GROUP BY placement ORDER BY count DESC),
 actions AS (SELECT placement||' · '||action AS label,count(*) AS count FROM recent GROUP BY placement,action ORDER BY count DESC),
 stores AS (SELECT store_slug,
   count(*) FILTER (WHERE placement='loja_cupom') AS cupom,
   count(*) FILTER (WHERE placement='loja_quedas') AS quedas,
   count(*) FILTER (WHERE placement='loja_generico') AS generico,
   count(*) AS total
   FROM recent GROUP BY store_slug ORDER BY total DESC, store_slug LIMIT 100)
 SELECT jsonb_build_object(
  'today',(SELECT count(*) FROM recent WHERE created_at>=date_trunc('day',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'),
  'days7',(SELECT count(*) FROM recent WHERE created_at>=now()-interval '7 days'),
  'days30',(SELECT count(*) FROM recent),
  'placements',coalesce((SELECT jsonb_agg(placements) FROM placements),'[]'::jsonb),
  'actions',coalesce((SELECT jsonb_agg(actions) FROM actions),'[]'::jsonb),
  'stores',coalesce((SELECT jsonb_agg(stores) FROM stores),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.store_promo_click_report() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.store_promo_click_report() TO authenticated;

ALTER TABLE public.outbound_clicks DROP CONSTRAINT outbound_clicks_page_type_check;
ALTER TABLE public.outbound_clicks ADD CONSTRAINT outbound_clicks_page_type_check CHECK(page_type IN ('produto','home','cupom','busca','blog','loja'));