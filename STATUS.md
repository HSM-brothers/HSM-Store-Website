# Storefront

29/12/2026. Local branch `storefront-audit`. No deployment or live access.

The API calculates sellable stock for the Beirut business date, falling back to product stock only where no lots exist. The catalog loads through the final page. Checkout fetches current stock and prices without caching. Price changes require confirmation, and unavailable items must be removed. This check does not reserve stock.

Deploy the API before the frontend when authorized. Three local tests passed with synthetic data, including 511 products and an expiry boundary. Built the frontend and reviewed simulated price and stock changes in Chrome without sending a message.
