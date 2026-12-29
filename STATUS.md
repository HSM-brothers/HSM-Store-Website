# Storefront

30/12/2026. Branch store-photo-paths. Live hsm-store-api still uses store-0000000001. Keep old
R2_PUBLIC_BASE links. For /photos/<sha256> use the CATALOG service binding to store-data, the
CATALOG_API_URL origin and a server-side read-only CATALOG_API_KEY. The initial URL-only proxy
returned HTTP 500 on published photos. The new version rejects redirects and checks active primary
listing, MIME and content digest. Preserve the binding on deploy. Verify real listed JPEGs and a
denied hash on the preview before promotion. Both tests and TypeScript passed. Checked 612 products,
23 categories and all 509 live photo digests. The existing GitHub Pages site loaded the images.

29/12/2026. Local branch `storefront-audit`. No deployment or live access.

The API calculates sellable stock for the Beirut business date, falling back to product stock only where no lots exist. The catalog loads through the final page. Checkout fetches current stock and prices without caching. Price changes require confirmation, and unavailable items must be removed. This check does not reserve stock.

Deploy the API before the frontend when authorized. Three local tests passed with synthetic data, including 511 products and an expiry boundary. Built the frontend and reviewed simulated price and stock changes in Chrome without sending a message.
