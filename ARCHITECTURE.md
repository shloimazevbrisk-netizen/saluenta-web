# Saluenta Native Storefront :  Architecture & Order Pipeline

Branch: `feat/native-storefront` (staging / preview). **Not merged to `main`**, so live saluenta.com is unchanged until the store is tested and payments are ready.

## 1. Stack

| Layer | Choice | Cost |
|---|---|---|
| Frontend | Native static HTML / CSS / JS in this repo, served on saluenta.com (GitHub Pages + CNAME) | $0 monthly storefront fee |
| Catalog | `data/products.json` (products, stock, guest / member / wholesale prices, `store_mode`) | $0 |
| Cart & preview accounts | Browser `localStorage` (Phase 1 preview only) | $0 |
| Backend (Phase 2) | Cloudflare Workers (free tier) + D1 (orders, accounts, inventory) + KV (sessions) | $0 on free tier at launch volume |
| Payments (Phase 2) | Stripe Checkout / PaymentIntents + Payment Element | Stripe per-transaction fee only |
| Email | Zoho Mail department inboxes, sent by Worker webhook / email routing | existing |

No third-party storefront. Saluenta owns the code, the catalog, and the customer data.

## 2. Pages

| Page | Purpose |
|---|---|
| `index.html` | Home with product grid, member account section, contact, email updates |
| `shop.html` | Catalog grid with search, category filter, Guest vs Member price, stock status, Add to Cart |
| `product.html?slug=...` | Shareable product page: bio, specs, pricing-by-quantity table, quantity selector with live subtotal, Copy Product Link, stock-aware Add to Cart |
| `cart.html` + slide-out drawer | Persistent cart, stock ceiling, guest vs member pricing, member savings nudge |
| `checkout.html` | 4 steps: Cart Review → Shipping & Buyer Info → Payment → Order Confirmation |
| `account.html` | Sign in / Create account (Personal / Retail or Pharmacy, Clinic or Care Facility), account dashboard |
| `track.html` | Order lookup with 5-stage tracker |
| `faq.html`, `policies.html` | Customer Support launch FAQ; Shipping, Returns & Refunds, Privacy, Terms (`#shipping`, `#returns`, `#privacy`, `#terms`) |

Every page footer shows the compliance line: *"Saluenta sells genuine OTC travel cooling & personal care accessories only, not prescription drugs, insulin, GLP-1 medications, or Rx-only devices, and is not an online pharmacy."* The same line appears on checkout Step 3.

## 3. Pricing rules

- **Guest** (not signed in): Guest price = member retail + $5.00, any quantity. Example: FRIO $33.95 guest / $28.95 member.
- **Member** (signed in, any account): standard retail price. FRIO $28.95, Skin Grip Libre 3 $24.99, Skin Grip G7/Stelo $25.99.
- **Pharmacy / Business account**: member retail for 1-9 units, Wholesale Tier 1 at 10-24, Wholesale Tier 2 at 25+. Personal retail members do not get wholesale tiers.
- Wholesale tier prices are hidden from signed-out visitors.
- All prices are **pre-launch catalog pricing** (`config.prelaunch_pricing: true`). Wholesale tier numbers are placeholders until supplier quotes and approved B2B terms are final.
- Business accounts are marked `wholesale_approved: false` at signup. On the preview branch (`store_mode: "preview"`) wholesale tiers are shown to business accounts so the flow can be tested. In `live` mode, wholesale turns on only after Sales approves the business account.

## 4. Stock & store modes

- `stock_qty: 0` = hard block: Add to Cart disabled, and any cart holding that item cannot check out.
- Quantity can never exceed `min(stock_qty, max_order_qty)`.
- Top-level `"store_mode"`: `"preview"` (now), `"waitlist"` (every product treated as stock 0), `"live"`.

**Day 1 :  Waitlist / Wholesale Inquiry mode** (until real supplier stock is received in FBA / 3PL, so we never oversell inventory we do not have):

```bash
python3 scripts/set_store_mode.py waitlist          # sets store_mode=waitlist and every stock_qty to 0 (saves a snapshot)
python3 scripts/set_store_mode.py live --restore    # after stock lands: restores snapshot; then set real counts
python3 scripts/set_store_mode.py status
```

## 5. Order pipeline & department ownership

| # | Step | Owner | Inbox |
|---|---|---|---|
| 1 | Visitor lands, browses, adds to cart | Creative & Growth Strategy (site) / CMO (traffic) | marketing@ |
| 2 | Account signup; business account review | Sales Manager | sales@ |
| 3 | Checkout: cart review, shipping info | Sales Manager (order intake) | sales@ |
| 4 | Payment: Stripe card, or Wholesale / PO invoice request | Head of Sourcing, Finance & Compliance | billing@ |
| 5 | Payment verified, inventory locked | Head of Sourcing, Finance & Compliance | billing@ |
| 6 | Sent to fulfillment (supplier / 3PL / Amazon MCF), restock | Head of Purchasing | purchasing@ |
| 7 | Shipped with carrier tracking; delivery issues, returns | Customer Support | support@ |
| 8 | Invoice, payout reconciliation, sales tax, profit split | Head of Accounting & Tax | accounting@ / billing@ |

Order tracker stages: Order Received → Payment Verified → Sent to Fulfillment → Shipped with Carrier Tracking → Delivered.

## 6. Phase 2 backend (Cloudflare Worker)

- `POST /api/auth/signup | signin | signout` :  D1 `accounts`, hashed passwords, secure session cookie. Replaces the preview `localStorage` accounts; the storefront already calls one `Saluenta.Auth` layer, so only that layer changes.
- `POST /api/checkout` :  server re-prices the cart from D1 (never trusts browser prices), checks and locks stock, creates a Stripe PaymentIntent (card) or an invoice request (PO).
- `POST /api/stripe/webhook` :  on `payment_intent.succeeded`, marks Payment Verified and notifies departments.
- Stripe keys live only as Worker secrets (`STRIPE_SECRET_KEY`, webhook secret). The publishable key goes in `config.payments.stripe_publishable_key` with `stripe_enabled: true`.
- Order emails route to sales@ (intake), billing@ (payment / invoice), purchasing@ (fulfillment), support@ (tracking), accounting@ (books).

## 7. Timeline to go live with Stripe

| When | Work |
|---|---|
| Now | Preview branch built and tested. Review on `feat/native-storefront`. |
| Day 0 (approval) | Merge to `main` in Waitlist / Wholesale Inquiry mode (`store_mode: waitlist`), so visitors can browse and inquire but cannot buy phantom stock. |
| Bank of America checking opens | Activate Stripe, finish Stripe underwriting (policies, disclaimer, support contact already on site). |
| +1-2 days | Build and deploy the Worker + D1 backend, connect Stripe Payment Element, real accounts, stock lock, department emails. |
| +1 day | End-to-end test order with Stripe test mode, then one live low-value order and refund. |
| Stock received in FBA / 3PL | Set real `stock_qty`, switch to `store_mode: live`, open card checkout. |

Total after the bank account and Stripe are active: about **2-3 working days**, plus waiting for real stock.
