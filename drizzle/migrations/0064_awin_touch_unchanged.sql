CREATE OR REPLACE FUNCTION public.touch_partner_catalog(_ids text[], _synced_at timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF coalesce(array_length(_ids, 1), 0) > 200 THEN RAISE EXCEPTION 'too many ids'; END IF;
  PERFORM set_config('app.touch_only', 'on', true);
  UPDATE public.partner_catalog
     SET last_synced_at = _synced_at,
         record = jsonb_set(record, '{last_synced_at}', to_jsonb(_synced_at))
   WHERE object_id = ANY(_ids);
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM set_config('app.touch_only', 'off', true);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.touch_partner_catalog(text[], timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.touch_partner_catalog(text[], timestamptz) TO service_role;

DROP TRIGGER capture_partner_real_price ON public.partner_catalog;
CREATE TRIGGER capture_partner_real_price AFTER INSERT OR UPDATE OF last_synced_at ON public.partner_catalog
  FOR EACH ROW WHEN (current_setting('app.touch_only', true) IS DISTINCT FROM 'on')
  EXECUTE FUNCTION capture_partner_real_price();
DROP TRIGGER partner_catalog_comparison ON public.partner_catalog;
CREATE TRIGGER partner_catalog_comparison AFTER INSERT OR UPDATE ON public.partner_catalog
  FOR EACH ROW WHEN (current_setting('app.touch_only', true) IS DISTINCT FROM 'on')
  EXECUTE FUNCTION capture_partner_comparison_trigger();