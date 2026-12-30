CREATE TABLE public.catalog_item_attrs (
  object_id text PRIMARY KEY,
  attrs jsonb NOT NULL
);
GRANT ALL ON public.catalog_item_attrs TO service_role;
ALTER TABLE public.catalog_item_attrs ENABLE ROW LEVEL SECURITY;
INSERT INTO public.catalog_item_attrs SELECT object_id, attrs FROM public.catalog_search WHERE attrs <> '{}'::jsonb;
CREATE INDEX catalog_item_attrs_gin ON public.catalog_item_attrs USING gin (attrs jsonb_path_ops);

CREATE TABLE public.catalog_items (
  object_id text PRIMARY KEY,
  dk bigint NOT NULL,
  source text NOT NULL,
  store text, brand text, category_name text, product_type text, department text, site_type text,
  price numeric, discount_percent numeric,
  free_shipping boolean, status text, quality_status text, price_review_status text,
  site_hidden boolean, image_missing boolean, medicine boolean,
  last_synced_ts bigint NOT NULL,
  popularity real NOT NULL DEFAULT 0,
  taxonomy_version smallint, attributes_version smallint, attr_group_pending boolean
);
GRANT ALL ON public.catalog_items TO service_role;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
INSERT INTO public.catalog_items
SELECT object_id, hashtextextended(dkey, 0), source, store, brand, category_name, product_type, department, site_type, price, discount_percent,
  free_shipping, status, quality_status, price_review_status, site_hidden, image_missing, medicine, last_synced_ts, popularity::real,
  taxonomy_version::smallint, attributes_version::smallint, attr_group_pending
FROM public.catalog_search ORDER BY department, site_type, object_id;
CREATE INDEX catalog_items_department_idx ON public.catalog_items (department, site_type);
CREATE INDEX catalog_items_store_idx ON public.catalog_items (store);
CREATE INDEX catalog_items_category_idx ON public.catalog_items (category_name);
CREATE INDEX catalog_items_source_idx ON public.catalog_items (source);
CREATE INDEX catalog_items_group_pending_idx ON public.catalog_items (object_id) WHERE attr_group_pending;
CREATE INDEX catalog_items_no_listing_fields_idx ON public.catalog_items (object_id) WHERE image_missing IS NULL;
ANALYZE public.catalog_items;
ANALYZE public.catalog_item_attrs;