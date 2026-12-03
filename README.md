# WAYS — Custom Grillz Storefront, Booking & Owner Dashboard

Full-stack e-commerce and booking site for a custom grillz studio: a shop with product
options and inventory, a **3D custom-design studio**, online appointment booking with
deposits, support messaging, and an owner dashboard that runs the business end to end.
Content is available in English, Spanish and Haitian Kreyòl.

## Features

**Customer site**
- Shop with per-option pricing, stock and SKUs (sizes, metals, packs), sale prices and galleries
- 3D custom studio (React Three Fiber) — pick metal, finish and teeth; price updates live
- Booking flow with service durations, deposit %, and a shareable booking-status link
- Checkout via Stripe (deposit or full amount), or manual payment instructions when Stripe is off
- Order tracking page, support form, FAQ, care and process pages

**Owner dashboard (`/admin`)**
- Customizable overview: revenue chart, period-over-period numbers, upcoming bookings, low stock
- Bookings (confirm / decline / reschedule), orders (status, paid, tracking), customer CRM with notes and CSV export
- Product, inventory, page-content and media management (drag-and-drop uploads, auto-resize, video posters)
- Activity log of every customer and owner action

## Tech stack

| Layer | Choice |
|---|---|
| Framework | TanStack Start (React, file-based routing, server functions), Vite |
| UI | Tailwind CSS, Radix UI / shadcn components |
| 3D | three.js, @react-three/fiber, @react-three/drei |
| Data | Supabase Postgres + Storage (SQL migrations in `supabase/migrations`), or a JSON file store for a single server |
| Payments | Stripe Checkout + signed webhook (`src/routes/api/stripe-webhook.ts`) |
| Validation | zod |

## Security notes

- Server-only secrets (Supabase service-role key, Stripe keys) never reach the client; `.env` is git-ignored and `.env.example` documents every variable.
- Admin sign-in requires a 12+ character password, uses a signed session cookie, and locks for 10 minutes after five failed attempts.
- Uploads are type-checked from file contents (not extensions), size-limited, and SVG is refused.
- Without configured storage the site refuses orders rather than silently losing them.

## Project layout

```
src/routes/        pages and API routes (shop, customize, book, checkout, admin, api/*)
src/server/        server logic: auth, access control, payments, storage, media, activity log
src/components/    site, shop, customize (3D), admin and shared UI components
src/lib/           shop domain logic and i18n
supabase/          database and storage migrations
```

## Running locally

```bash
cp .env.example .env    # fill in the values; see STORE-SETUP.md
npm install
npm run dev
```

`STORE-SETUP.md` covers storage, payments and the owner dashboard in detail.

## Credits

Scaffolded with [Lovable](https://lovable.dev); product design, server logic, data model and
integrations by Francis Gibson.
