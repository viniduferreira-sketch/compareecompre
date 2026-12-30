CREATE TABLE public.product_page_images (
  object_id text PRIMARY KEY,
  store text NOT NULL,
  page_url text NOT NULL,
  status text NOT NULL CHECK (status IN ('ok', 'none', 'blocked', 'robots_disallowed', 'error', 'gone')),
  images jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(images) = 'array'),
  checked_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.product_page_images TO anon, authenticated;
GRANT ALL ON public.product_page_images TO service_role;

ALTER TABLE public.product_page_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public product page photos are readable"
ON public.product_page_images
FOR SELECT
TO anon, authenticated
USING (true);

CREATE INDEX product_page_images_store_idx ON public.product_page_images (store);