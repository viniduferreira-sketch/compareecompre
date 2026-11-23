# Facebook manual publishing

The Marketing screen uses server-only plain project secrets explicitly requested by the owner:

- `FACEBOOK_PAGE_ID`: numeric Page identifier.
- `FACEBOOK_PAGE_ACCESS_TOKEN`: real Page access token with permission to publish (`pages_manage_posts`) and read Page posts (`pages_read_engagement`) for reconciliation. The token owner must have the necessary Page content tasks.

Neither value is created as a placeholder, committed, nor requested before the owner is ready. Missing credentials leave scheduled posts unchanged and disable immediate publication. Configure them through the secure project secret form when ready.

The managed `facebook-posts` schedule calls `/api/public/hooks/facebook` every five minutes (288 invocations per day). Its caller is verified by the generated cron helper. The new application version must be published before production can reach this new endpoint.

All posts are written manually. Uploads reuse the existing administrator-only blog image bucket and public immutable image endpoint. Photo posts include the optional link in their caption; text posts use the Graph feed link field.

Each post is atomically claimed before publication. A rejected request gets one retry after one second. An uncertain result is read back before retrying; if reconciliation itself fails, do not resend automatically. Check the Page before manually recreating failed posts. A post still marked `publicando` after an interrupted execution must also be checked manually before any resend.

Provider messages are retained in the private history with credential redaction. Nothing is automatically generated, and Telegram settings and posts are untouched.