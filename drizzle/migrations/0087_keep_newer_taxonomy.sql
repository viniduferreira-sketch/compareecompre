CREATE OR REPLACE FUNCTION public.keep_newer_taxonomy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE old_v numeric; new_v numeric; kept jsonb; base jsonb;
BEGIN
  IF jsonb_typeof(OLD.record->'taxonomy_version') IS DISTINCT FROM 'number' THEN RETURN NEW; END IF;
  old_v := (OLD.record->>'taxonomy_version')::numeric;
  new_v := CASE WHEN jsonb_typeof(NEW.record->'taxonomy_version') = 'number' THEN (NEW.record->>'taxonomy_version')::numeric ELSE 0 END;
  IF new_v >= old_v THEN RETURN NEW; END IF;
  -- A writer running older classification rules: same answer keeps the newer stamp, a different one is not accepted.
  IF NEW.record->'department' IS NOT DISTINCT FROM OLD.record->'department'
     AND NEW.record->'site_type' IS NOT DISTINCT FROM OLD.record->'site_type' THEN
    NEW.record := NEW.record || jsonb_build_object('taxonomy_version', OLD.record->'taxonomy_version');
    RETURN NEW;
  END IF;
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) INTO kept FROM jsonb_each(OLD.record)
    WHERE key IN ('department', 'site_type', 'department_type', 'taxonomy_version', 'attributes_version') OR key LIKE 'attr\_%';
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) INTO base FROM jsonb_each(NEW.record)
    WHERE key NOT LIKE 'attr\_%';
  NEW.record := base || kept;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.keep_newer_taxonomy() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER partner_catalog_keep_newer_taxonomy
  BEFORE UPDATE OF record ON public.partner_catalog
  FOR EACH ROW EXECUTE FUNCTION public.keep_newer_taxonomy();