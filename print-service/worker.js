// Wonder Maps print service (Cloudflare Worker): Stripe Checkout, then Gelato prints and posts
//
//   POST /upload?size=A3&title=...   the poster (JPEG) from the extension  -> { id }
//   GET  /order/:id?size=A3          sends the buyer to Stripe Checkout for that print
//   GET  /img/:id.jpg                the poster file, for Gelato to fetch
//   POST /stripe-webhook             on a completed payment, places the order with Gelato
//   GET  /thanks, /cancelled         where Stripe sends the buyer back
//
// Nothing secret lives in the extension: the Stripe and Gelato keys are Worker secrets.

const SIZES = { A3: "A3 (297 × 420 mm)", A2: "A2 (420 × 594 mm)" };
const MAX_BYTES = 60 * 1024 * 1024;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      if (req.method === "POST" && url.pathname === "/upload") return await upload(req, env, url, cors);
      let m;
      if (req.method === "GET" && (m = url.pathname.match(/^\/order\/([a-f0-9-]{36})$/))) return await order(env, url, m[1]);
      if (req.method === "GET" && (m = url.pathname.match(/^\/img\/([a-f0-9-]{36})\.jpg$/))) return await image(env, m[1]);
      if (req.method === "POST" && url.pathname === "/stripe-webhook") return await webhook(req, env);
      if (url.pathname === "/thanks") return page("Thank you", "Your poster is being printed. You'll get a receipt by email from Stripe, and it should arrive within one to two weeks.");
      if (url.pathname === "/cancelled") return page("No charge made", "You can order the print again from Wonder Maps whenever you like.");
      return new Response("Not found", { status: 404 });
    } catch (e) {
      return new Response("Error: " + (e && e.message || e), { status: 500, headers: cors });
    }
  }
};

async function upload(req, env, url, cors) {
  const size = url.searchParams.get("size");
  if (!SIZES[size]) return new Response("Unknown size", { status: 400, headers: cors });
  if (!/^image\/jpeg/.test(req.headers.get("Content-Type") || "")) return new Response("JPEG only", { status: 415, headers: cors });
  const len = +(req.headers.get("Content-Length") || 0);
  if (len > MAX_BYTES) return new Response("Too large", { status: 413, headers: cors });
  const body = await req.arrayBuffer();
  if (body.byteLength > MAX_BYTES || body.byteLength < 1000) return new Response("Bad size", { status: 400, headers: cors });
  const b = new Uint8Array(body, 0, 3);
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return new Response("Not a JPEG", { status: 415, headers: cors });
  const id = crypto.randomUUID();
  const title = (url.searchParams.get("title") || "").slice(0, 80);
  await env.POSTERS.put(id + ".jpg", body, { httpMetadata: { contentType: "image/jpeg" }, customMetadata: { size, title } });
  return Response.json({ id }, { headers: cors });
}

async function order(env, url, id) {
  const size = url.searchParams.get("size");
  if (!SIZES[size]) return new Response("Unknown size", { status: 400 });
  const head = await env.POSTERS.head(id + ".jpg");
  if (!head) return page("Poster not found", "Please make the poster again from Wonder Maps.", 404);
  const title = head.customMetadata && head.customMetadata.title || "Wonder Maps poster";
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", env.CURRENCY);
  p.set("line_items[0][price_data][unit_amount]", env["PRICE_" + size]);
  p.set("line_items[0][price_data][product_data][name]", "Wonder Maps print, " + SIZES[size]);
  p.set("line_items[0][price_data][product_data][description]", title);
  p.set("line_items[0][price_data][product_data][images][0]", url.origin + "/img/" + id + ".jpg");
  env.SHIP_TO.split(",").forEach((c, i) => p.set("shipping_address_collection[allowed_countries][" + i + "]", c.trim()));
  p.set("phone_number_collection[enabled]", "true");
  p.set("metadata[id]", id);
  p.set("metadata[size]", size);
  p.set("success_url", url.origin + "/thanks");
  p.set("cancel_url", url.origin + "/cancelled");
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST", body: p,
    headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }
  });
  const s = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (s.error && s.error.message));
  return Response.redirect(s.url, 303);
}

async function image(env, id) {
  const o = await env.POSTERS.get(id + ".jpg");
  if (!o) return new Response("Not found", { status: 404 });
  return new Response(o.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}

// Stripe signs each webhook: check it before trusting anything in it
async function verify(env, payload, header) {
  const parts = Object.fromEntries((header || "").split(",").map(x => x.split("=")));
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - +parts.t) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(parts.t + "." + payload));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== parts.v1.length) return false;
  let diff = 0; for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}

async function webhook(req, env) {
  const payload = await req.text();
  if (!(await verify(env, payload, req.headers.get("Stripe-Signature")))) return new Response("Bad signature", { status: 400 });
  const ev = JSON.parse(payload);
  if (ev.type !== "checkout.session.completed") return new Response("ignored");
  const s = ev.data.object;
  if (s.payment_status !== "paid") return new Response("not paid yet");
  const id = s.metadata && s.metadata.id, size = s.metadata && s.metadata.size;
  if (!id || !SIZES[size]) return new Response("no poster", { status: 200 });
  // Stripe retries webhooks: place each order once
  const mark = "orders/" + s.id;
  if (await env.POSTERS.head(mark)) return new Response("already ordered");
  const ship = (s.collected_information && s.collected_information.shipping_details) || s.shipping_details || {};
  const a = ship.address || (s.customer_details && s.customer_details.address) || {};
  const full = (ship.name || (s.customer_details && s.customer_details.name) || "Customer").trim().split(/\s+/);
  const email = s.customer_details && s.customer_details.email || "";
  const body = {
    orderType: env.ORDER_TYPE || "draft",   // "draft" while testing: nothing is printed until you approve it in Gelato
    orderReferenceId: s.id,
    customerReferenceId: email || s.id,
    currency: (env.GELATO_CURRENCY || "USD").toUpperCase(),
    items: [{ itemReferenceId: id, productUid: env["UID_" + size], quantity: 1, files: [{ type: "default", url: new URL(req.url).origin + "/img/" + id + ".jpg" }] }],
    shippingAddress: {
      firstName: full.length > 1 ? full.slice(0, -1).join(" ") : full[0], lastName: full.length > 1 ? full[full.length - 1] : "-",
      addressLine1: a.line1, addressLine2: a.line2 || "", city: a.city, postCode: a.postal_code, state: a.state || "", country: a.country,
      email: email, phone: s.customer_details && s.customer_details.phone || ""
    },
    metadata: [{ key: "stripeSession", value: s.id.slice(0, 100) }, { key: "size", value: size }]
  };
  if (env.SHIPMENT_METHOD) body.shipmentMethodUid = env.SHIPMENT_METHOD;
  const r = await fetch("https://order.gelatoapis.com/v4/orders", {
    method: "POST", body: JSON.stringify(body),
    headers: { "X-API-KEY": env.GELATO_API_KEY, "Content-Type": "application/json" }
  });
  const out = await r.text();
  if (!r.ok) return new Response("Gelato refused the order: " + out, { status: 502 });   // Stripe will retry
  await env.POSTERS.put(mark, out, { httpMetadata: { contentType: "application/json" } });
  return new Response("ordered");
}

function page(title, text, status) {
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Wonder Maps</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3ead4;font:17px/1.5 Georgia,serif;color:#3a2f25}
main{max-width:30em;padding:2.2em 2.4em;border:2px solid #2e3a2c;box-shadow:inset 0 0 0 5px #f3ead4,inset 0 0 0 6px #3f6b4c;text-align:center;background:#fbf4e2}
h1{font-weight:normal;color:#b2281f;letter-spacing:.12em;text-transform:uppercase;font-size:1.5em;margin:0 0 .5em}</style>
<main><h1>${title}</h1><p>${text}</p></main>`;
  return new Response(html, { status: status || 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
