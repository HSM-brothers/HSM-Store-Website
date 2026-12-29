# Storefront

30/12/2026. Branch store-photo-paths. Local Worker change only. The active site already uses
store-0000000001. Keep historic R2_PUBLIC_BASE links. For catalog filenames, use /photos/<sha256>
on the API origin with CATALOG_API_URL and a server-side, read-only marketplace CATALOG_API_KEY.
The route verifies an active primary photo, MIME and digest. Configure and check this route before
switching HSM filenames. npm run typecheck and both node --experimental-strip-types --test test/photos.mjs
tests passed in workers/api. No deployment.

29/12/2026. Local branch `storefront-audit`. No deployment or live access.

The API calculates sellable stock for the Beirut business date, falling back to product stock only where no lots exist. The catalog loads through the final page. Checkout fetches current stock and prices without caching. Price changes require confirmation, and unavailable items must be removed. This check does not reserve stock.

Deploy the API before the frontend when authorized. Three local tests passed with synthetic data, including 511 products and an expiry boundary. Built the frontend and reviewed simulated price and stock changes in Chrome without sending a message.
