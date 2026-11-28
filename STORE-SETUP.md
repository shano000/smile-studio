# WAYS store — owner setup

The site now has a shop, a 3D custom studio, online booking, support messages and an
owner dashboard at **`/admin`**. All of it is controlled by a few settings (environment
variables). Copy `.env.example` to `.env` for local use; on your host, add the same names
in its "Environment variables" settings. Never commit `.env`.

## 1. Owner dashboard

| Variable | What it does |
| --- | --- |
| `WAYS_ADMIN_PASSWORD` | Password for `/admin` (12+ characters). Required. |
| `WAYS_SESSION_SECRET` | Optional extra secret for the sign-in cookie. |

In the dashboard you can:
- confirm, decline, reschedule and complete **bookings** (customers see your message on their booking link)
- manage **orders**: status, mark paid, tracking number, and a message to the customer
- add or edit **products** and **services**: prices, photos, 3D style, stock, hide/show, Spanish and Kreyòl names
- set **custom studio pricing**: metal base, price per tooth, finish add-ons, mold kit fee
- edit the **business details**: About us, contact, hours, booking times, deposit %, payment instructions, policies, FAQ, announcement bar
- answer **support messages** by email

Five wrong passwords lock sign-in for 10 minutes.

## 2. Saving data (needed before going live)

Without storage, the site refuses orders instead of losing them.

**Recommended: Supabase (free tier).**
1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_ways_store.sql`.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Project settings → API). The
   service-role key stays on the server only.

**Single server alternative:** set `WAYS_DATA_FILE` to a writable path (default
`./.data/ways-store.json`). This doesn't work on serverless hosts such as Cloudflare
Workers, because they have no disk.

## 3. Payments

- **Without Stripe:** checkout still works. Orders show your "payment instructions"
  (Business tab), and you mark them paid in the dashboard.
- **With Stripe:** set `STRIPE_SECRET_KEY`. Customers pay the deposit (made-to-order and
  custom pieces) or the full amount (fixed-price items) on Stripe's secure page.
  - Add a webhook in Stripe → Developers → Webhooks:
    `https://YOUR-DOMAIN/api/stripe-webhook`, events `checkout.session.completed` and
    `checkout.session.async_payment_succeeded`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
  - Test with `sk_test_…` keys first.
  - Turn on "Take card payments online" in Business → Payments.

## 4. Languages

English, Español and Kreyòl Ayisyen are switchable from the globe button in the header,
and the choice is remembered. Interface text lives in `src/lib/i18n/{en,es,ht}.ts`.
**The Kreyòl translation should be reviewed by a native speaker before launch.** The longer
editorial pages (the Learn/Collection articles) are still English only.

## 5. 3D models

`public/models/ways-configurator.glb` (32 selectable teeth) and
`public/models/ways-grillz-library.glb` (17 styles) come from the WAYS Blender master.
`public/draco/` holds the decoder. To update them, re-export from Blender with the same
object names (`TOOTH_U_01…`, `GRILLZ_OV_…`, `JEWL_GRZ_<Style>`).

## Before launch checklist
- [ ] `WAYS_ADMIN_PASSWORD` set on the host
- [ ] Supabase connected (dashboard shows "Saving data ✓")
- [ ] Real email, phone and address in Business → Contact
- [ ] Prices checked in Products, Services and Pricing
- [ ] Kreyòl reviewed
- [ ] Stripe test payment done (if using cards)
