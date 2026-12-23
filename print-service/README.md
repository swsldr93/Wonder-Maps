# Wonder Maps print service

A small Cloudflare Worker that turns a poster from Wonder Maps into a printed, posted print:

1. The extension uploads the poster (a 300 dpi JPEG) to `/upload` and gets an id.
2. It opens `/order/<id>?size=A3`, which sends the buyer to Stripe Checkout (card, address, phone).
3. When Stripe confirms payment, `/stripe-webhook` places the order with **Gelato**, who print it near the buyer and post it.

The Stripe and Gelato keys stay on Cloudflare as secrets; nothing secret is in the extension.

## Set up (about 30 minutes)

**Gelato** (dashboard.gelato.com)
1. Add a payment method (billing): Gelato charges you the product and postage for each order.
2. Developer → API keys: create a key and copy it.
3. Product catalog → Wall art → Posters: choose the paper you want, A3 and A2, **landscape (horizontal)**, and copy each product's UID (it looks like `flat_product_pf_..._hor`).

**Stripe** (the same account ExtensionPay uses is fine)
1. Developers → API keys: copy the **test** secret key (`sk_test_...`).
2. Developers → Webhooks → Add endpoint: `https://<your worker>/stripe-webhook`, event `checkout.session.completed`. Copy its signing secret (`whsec_...`).

**Cloudflare** (free plan is enough)
1. `npm install -g wrangler`, then `wrangler login`.
2. `wrangler r2 bucket create wondermaps-posters`. In the dashboard, add a lifecycle rule to delete objects after 60 days.
3. In `wrangler.toml`, fill in `UID_A3`, `UID_A2`, your prices (`PRICE_A3`, `PRICE_A2`, in cents) and `CURRENCY`.
4. Set the secrets:
   ```
   wrangler secret put STRIPE_SECRET_KEY
   wrangler secret put STRIPE_WEBHOOK_SECRET
   wrangler secret put GELATO_API_KEY
   ```
5. `wrangler deploy`. Note the address it prints (like `https://wondermaps-prints.<you>.workers.dev`).

**The extension**
Set `WM_PRINT_URL` in `shared.js` to that address (no trailing slash). The "Order a printed poster" button then appears under Posters & prints.

## Test, then go live
- `ORDER_TYPE` starts as `draft`: orders arrive in Gelato as drafts and nothing is printed or charged until you approve one. Order a print with Stripe's test card 4242 4242 4242 4242 and check the draft in Gelato (file, size, address).
- To go live: put your Stripe **live** secret key and a live webhook's secret into the secrets, set `ORDER_TYPE = "order"`, and `wrangler deploy` again.

## Pricing
Your margin is the price you set minus Gelato's product price and postage (which varies by country), minus Stripe's fee. Check Gelato's prices for your paper and the countries in `SHIP_TO` before setting prices.
