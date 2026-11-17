# Awin feed processing

- Awin feed credentials stay in service-role-only tables; authenticated RPCs verify user_roles before privileged access and return only masked URLs. Both workflow and partial tests share the Web-stream reader, while workflow batches retain global numbering and source-qualified product IDs to preserve retry safety across feeds.
- The shared feed reader uses manual redirects, follows at most three HTTPS destinations validated by the exact feed-host allowlist, and retains one timeout across the chain; redirect errors never expose Location credentials.
- When a feed's own image URLs answer without an image (404/410), the workflow reads each merchant_deep_link page slowly (rate limits) and stores its og:image as page_image_url, which replaces feed images. Pages answering 404/410, redirecting home or showing only a shop-wide og:image set page_unavailable, which the normalizer turns into status unavailable; rate limits and errors stay unknown and never mark anything.
