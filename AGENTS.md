<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep category names, search terms, image descriptions, blob token roles, shape variants and uploaded image paths in the typed category configuration; shortcut cards and header navigation consume it to avoid diverging categories.
- Normalize public merchant identity, logo and affiliate aliases through storefront-record; use one shared official-logo registry for cards, detail pages and store discovery to prevent inconsistent attribution.
- Discover active storefront merchants with availability-filtered Algolia facets; request candidates per merchant and interleave them so catalog size cannot dominate homepage rails.
- Resolve category artwork from category-named PNG/WebP files in public/categorias or assets/CDN pointers under src/assets/categorias, with neutral missing/broken-image placeholders; style-reference uploads are not embedded as product cutouts.
- Render category shortcuts as design-system links to the existing query-string search, with a reusable decorative SVG blob and tokenized colors; this preserves current search behavior without adding duplicate category routes.
- Measure the sticky header with ResizeObserver for anchor offsets; its height changes when search and navigation wrap on smaller screens.
- Homepage price-alert intake uses a validated public server function to write only to a private subscriber table; require explicit consent and generate its timestamp/version server-side to prevent forged evidence. Success follows persistence, duplicates are idempotent, and no subscriber data is exposed to visitors.
- Use a native required checkbox for waiting-list consent to preserve browser validation without introducing the Radix checkbox dependency into the homepage runtime.
- Server-side Algolia access (sync, product Q&A, sitemap) goes through getAlgoliaIndexingConfig in src/lib/algolia-indexing.server.ts with the fixed index name; the connection key is gateway-only and fails as a direct Algolia key.
- Run Awin streaming ingestion in GitHub Actions, posting bounded batches to OIDC-verified server routes; persist before indexing and qualify Awin IDs to avoid collisions with other partners.
- Lomadee was removed as a partner (2026-12-10): no importer, schedule, admin control or stored rows remain; do not reintroduce it without an explicit request.
- Coupons live separately from product search and retain partner source, official merchant identity, exact code, validity and provider-issued tracked links; only currently valid, authorized coupons are publicly readable.
- Use the shared BrandLogo home link for all visual brand placements, with a separate contrast asset for dark surfaces; browser icons are global root-head links to actual public files.
- Compare via cached public database projection by GTIN or complete structured brand/model variant evidence, never titles; sync persists comparison_key separately from store group_key. Ratings stay real.
- Outbound partner anchors use a nonblocking beacon to a validated same-origin public intake; an atomic database-wide 300/minute budget stores no visitor identifiers, and reports aggregate in PostgreSQL under admin-only RLS to avoid truncated client-side counts.
- Normalize partner GTIN/model through product-identifiers; partner_catalog JSON and Algolia store the same fields. Identifier facets merge with existing settings, and admin inventory uses one cursor page per server invocation to avoid long-running scans.
- Popularity uses shared scoring and private click aggregates. Grouping reads partner_stores.group_variants; keys scope network+store ID+product+colour (or title minus one in-range size when colour is absent), else singleton. Admin toggles patch keys in resumable pages.
- Persist discard reason counts on each idempotent import batch and aggregate for admin reports; NULL denotes unrecorded historical reasons, and duplicate rows are reported separately without changing acceptance or skipped semantics.
- Apply the shared adult-content policy before writing or generating affiliate links in every partner importer; Awin batches must also pass the admin-managed merchant allowlist, with an empty or unreadable list failing closed rather than importing everyone.
- Awin per-store rules (src/lib/awin-rules.ts) run after allowlist, adult content and BRL: persisted admin-editable exclusions precede inclusions and match merchant_category only in both simulation and import; per-import store limits use a database counter keyed by import/batch/store so retries never double-count. The workflow pre-sorts rows by GTIN/stock/image so the limit keeps the best rows. Allowlist hides use reversible quality_status marks, never deletion.
- Admin pages nest under the authenticated admin layout; its loader checks the existing admin-protected history function before rendering children, and action handlers retain their own role checks. Shared confirmation controls gate UI writes without replacing existing operations.
- partner_stores controls import_enabled/display_enabled independently; bounded cursor writes only site_hidden, preserved on import and filtered publicly. Public identity returns name/logo/description; admin aggregates verify user_roles and use five-minute Query caching.

- Awin feed rules: see scripts/AGENTS.md.
- Awin expiry accepts only explicit valid ISO calendar dates; numeric feed counters must never mark stocked offers unavailable. Repairs require fresh feed evidence for exact IDs, preserving other visibility controls.

- Public blog navigation uses server-filtered URL search and a shared card; heading IDs and table wrappers are derived at render time so editorial content remains unchanged.
- Blog pagination handles only PostgREST PGRST103 as an empty out-of-range page and recovers the filtered count with a one-row query; other errors remain visible rather than being masked.
- Institutional store discovery combines the existing display-enabled public identity projection with one public-key Algolia facet query cached by Query for five minutes; store links reuse OfferResults and store filters on the directory route without changing homepage search.
- Product recommendations use public-key Algolia queries and the display-enabled public store projection, share OfferCard and pure selection rules; the category rail waits for proximity and excludes the alternative selection without recording internal navigation as outbound partner clicks.
- Homepage showcases use one public-key Algolia multi-query with per-store/OR-term candidates in the SSR Query loader; first rail renders in HTML, others mount near viewport. Reuse ProductRail, cap stores at three except configured quotas, deduplicate images/near-identical titles and remove broken photos. Configuration writes verify user_roles and UI confirmation.
- Cookie consent is centralized and versioned with a twelve-month expiry; GA uses basic Consent Mode, production-host and fail-closed authenticated role gates, manual page views and the existing outbound intake hook so optional tracking never blocks navigation or changes editorial content.
- Store SSR uses public-key Query: 24 hits per page, zero-hit facets/counts and cached guides, never full catalogs. Filter/sort before pagination; resolve only display-enabled store identities and preserve same-store distinct grouping.
- Merged departments stay out of DEPARTMENTS and redirect permanently through RETIRED_DEPARTMENT_SLUGS (department and type URLs), so old links keep working after a merge.
- Every partner importer calls recordAttributeLoss (src/lib/attribute-audit.server.ts) before overwriting index records; counts per source/batch go to the admin-only import_attribute_checks table and the panel warns above ATTRIBUTE_LOSS_ALERT, so silent attribute loss from stale writers is visible.
- Kits (isKit in product-attributes.ts) keep non-measure attributes but get null for every MEASURE_KEYS field, so a bundle never enters a size/capacity/BTU option by its first item; Mercado Livre technical sheets are stored separately as spec_attributes and only feed attribute extraction.
- Public theme tokens live on :root; .admin-workspace re-declares its own canvas/border and public support sections opt into bg-cream, so admin never shifts with public theme edits.
- Product detail enrichment is read-time only: product-presentation-specs preserves structured values and product-insights labels rule-derived summaries/questions; unknown features never become negative claims, and no importer, SEO policy or stored history is rewritten.
- Product breadcrumbs use Portuguese taxonomy labels and audited feed aliases only; blog recommendations query the editorial category before generic guides so partner text never leaks into navigation.
- Category, subcategory and store pages are indexable and in the sitemap only when page_editorials holds a text with EDITORIAL_MIN_WORDS words (src/lib/page-editorial.ts); editorial-pages.server.ts builds the shared page list for sitemap and admin, so both apply the same rule.
- Image-blocked stores (partner_stores.images_enabled=false) are exempted from the photo rule only via photoFilter/listedFilter's store list (image-blocked-stores.ts, 5-min cache) and ranked last with optionalFilters PHOTO_FIRST; rails, banners, drops and blog keep the plain photo filter.

- Product search runs on PostgreSQL by default (src/lib/search-provider.ts; only SEARCH_PROVIDER/VITE_SEARCH_PROVIDER="algolia" reactivates Algolia). partner_catalog is the source of truth for every partner, Mercado Livre included; catalog_search tables follow it by trigger and are read through the catalog_search RPCs. This supersedes earlier rules sending search or indexing to Algolia; details in src/lib/AGENTS.md.

- The admin overview reads the admin-only catalog snapshot, refreshed hourly in SQL; opening or refreshing the dashboard must never invoke catalog search or enumerate product rows.

- Partner networks never reach the browser (2026-12-30): product addresses are /produto/<name>-<code> and "Ir à loja" goes to /ir/<code> (coupons /ir/cupom/<code>), resolved on the server (src/lib/product-code.ts, routes ir.$code.ts / ir.cupom.$code.ts; /ir/ is disallowed in robots.txt). Every public catalogue answer passes publicCatalogResults (src/lib/public-catalog.ts), which swaps IDs/links and drops source, aw_*, merchant IDs and the source facet; getProductDetail, getComparedOffers, store promos and coupons return the same public shape. Server code that receives an ID from a page calls toObjectId first; old /produto/awin-…/MLB… addresses 301 to the new form. Keep product-code.ts out of client bundles (import it only from server functions, .server files and routes' server handlers).
