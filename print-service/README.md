# Wonder Maps print service

A small Cloudflare Worker that turns a poster from Wonder Maps into a printed, posted print:

1. The extension uploads the poster (a 300 dpi JPEG) to `/upload` and gets an id.
2. It opens `/order/<id>?size=A3`, which sends the buyer to Stripe Checkout (card, address, phone).
3. When Stripe confirms payment, `/stripe-webhook` places the order with Prodigi, who print and post it.

The Stripe and Prodigi keys stay on Cloudflare as secrets; nothing secret is in the extension.

## Set up (about 30 minutes)

**Prodigi** (prodigi.com)
1. Make an account. Add a card under billing: Prodigi charges you the base price and postage for each order.
2. In the product catalogue, pick the paper for A3 and A2 posters (for example a fine art or enhanced matte art print) and copy each product's SKU.
3. Copy your **sandbox** API key (Settings → Integrations → API). Use the live key once you've tested.

**Stripe** (the same account ExtensionPay uses is fine)
1. Developers → API keys: copy the **test** secret key (`sk_test_...`).
2. Developers → Webhooks → Add endpoint: `https://<your worker>/stripe-webhook`, event `checkout.session.completed`. Copy its signing secret (`whsec_...`).

**Cloudflare** (free plan is enough)
1. `npm install -g wrangler`, then `wrangler login`.
2. `wrangler r2 bucket create wondermaps-posters`. In the dashboard, add a lifecycle rule to delete objects after 60 days.
3. In `wrangler.toml`, fill in `SKU_A3`, `SKU_A2`, your prices (`PRICE_A3`, `PRICE_A2`, in cents) and `CURRENCY`.
4. Set the secrets:
   ```
   wrangler secret put STRIPE_SECRET_KEY
   wrangler secret put STRIPE_WEBHOOK_SECRET
   wrangler secret put PRODIGI_API_KEY
   ```
5. `wrangler deploy`. Note the address it prints (like `https://wondermaps-prints.<you>.workers.dev`).

**The extension**
Set `WM_PRINT_URL` in `shared.js` to that address (no trailing slash). The "Order a printed poster" button then appears under Posters & prints.

## Test, then go live
- With the sandbox and test keys, order a print using Stripe's test card 4242 4242 4242 4242. The order should appear in Prodigi's sandbox dashboard.
- To go live: set `PRODIGI_BASE` to `https://api.prodigi.com`, put the live Prodigi key and Stripe live keys (and a live webhook secret) into the secrets, and `wrangler deploy` again.

## Pricing
Your margin is the price you set minus Prodigi's base price and postage, minus Stripe's fee. Check Prodigi's price list for your chosen paper and the countries in `SHIP_TO` before setting prices.
