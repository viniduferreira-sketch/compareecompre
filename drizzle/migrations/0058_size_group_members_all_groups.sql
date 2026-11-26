CREATE OR REPLACE FUNCTION public.catalog_size_group_members(_keys text[])
 RETURNS TABLE(object_id text, source text, group_key text, title text, size text, status text, grouped_title text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT c.object_id, c.source, c.record->>'group_key', c.record->>'title', c.record->>'size', c.record->>'status', c.record->>'grouped_title'
  FROM public.partner_catalog c
  WHERE c.record->>'group_key' = ANY(_keys)
    AND c.record->>'group_key' NOT LIKE 'single:%'
$function$;