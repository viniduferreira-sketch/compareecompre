CREATE OR REPLACE FUNCTION public.product_indexing_permission(_object_id text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE((SELECT s.permitir_index FROM public.product_indexing_settings s
    WHERE s.object_id = _object_id AND length(_object_id) BETWEEN 3 AND 130
      AND _object_id ~ '^[A-Za-z0-9_.-]+$'), false);
$function$;