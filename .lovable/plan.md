## What I'm building

A cinematic dark-luxury marketing site for WAYS with a multi-step custom-order builder and a placeholder React Three Fiber scene. No auth, no database, no payments — order submissions log to console + a success screen. Everything is structured so backend/Stripe drop in cleanly later.

## Design system (locked from Vault Editorial direction)

- Palette: obsidian `#080808` background, `#f2f2f2` foreground, `#D4AF37` gold accent, chrome greys, hairline white borders.
- Fonts (loaded via `<link>` in `__root.tsx`): Bebas Neue (display), Playfair Display italic (serif/editorial), Inter (sans/body).
- Tokens registered in `src/styles.css` under `@theme` (background, foreground, accent, chrome, border) plus `--font-display/serif/sans`. Shadcn tokens updated for dark-only base.
- Reusable: `.animate-sweep` gold-shine keyframe, marquee, mix-blend nav, hairline dividers.

## Pages (routes)

1. `/` — Home (matches selected direction 1:1: nav, hero, styles rail, dental/materials band, blueprint how-it-works, "Seize the Light" CTA, footer)
2. `/styles` — Grillz styles catalog (grid of style cards)
3. `/materials` — Silver / Dental gold / 10K / 14K comparison
4. `/process` — Full how-it-works timeline
5. `/care` — "Protect the Smile Beneath the Shine" oral-care page with disclaimer
6. `/about` — Founder-led brand story
7. `/gallery` — Editorial lookbook (masonry, lightbox)
8. `/faq` — Accordion FAQ
9. `/contact` — Contact form + @WAYSXDADON, category selector
10. `/book` — Appointment request form (service, date, time, notes)
11. `/customize` — Custom-order builder (multi-step, includes 3D preview)

Each route defines its own `head()` with unique title/description/og. Root sets sitewide defaults + font links.

## Custom-order builder (`/customize`)

Multi-step flow with progress rail. State held in React (Zustand or `useReducer` in a context). Steps:

1. Placement (single / top / bottom / full set / custom request)
2. Teeth selection — interactive SVG dental diagram (top + bottom arch), click to toggle
3. Material (silver, dental gold, 10K, 14K) — swatch cards with animated preview
4. Style / finish (polish, matte, diamond cut, two-tone, open face, fangs, drip, honeycomb, lettering, gem-set)
5. Customization (engraving, symbols, stones, reference-image upload — stored in memory)
6. Impression method (mail kit / book appointment / already have)
7. Contact & shipping details
8. Review estimate — live price computed from selections
9. Confirmation screen with placeholder order number, next steps, and "estimate only" disclaimer

**3D preview panel** (sticky right side on desktop): React Three Fiber scene with placeholder dental arch primitives (grouped tori/boxes representing teeth), rotate + zoom via `OrbitControls`, material color/roughness driven by the current selection, lazy-loaded behind `<ClientOnly>` so SSR doesn't crash. Reset-view button, mobile fullscreen. Clear "Digital previews for visualization only" note.

## Global components

- `SiteHeader` — fixed nav (mix-blend-difference), links: Styles, Process, Materials, Care, About, Book. Sticky "Design Your Grillz" CTA.
- `SiteFooter` — matches direction (studio, social, @WAYSXDADON, EST 2018, © line, dental disclaimer).
- `MarqueeStrip`, `SectionHeading`, `StyleCard`, `MaterialCard`, `ProcessStep`, `GoldButton`, `GhostButton`, `ToothPicker` (SVG), `StepIndicator`, `ImageDropzone`.

## Assets

Generate 5–7 cinematic image files with the agent image tool into `src/assets/`, saved as `.jpg`:
- Hero macro gold grillz (vault lighting)
- 3 style cards (bottom set, single fang, custom bridge)
- Materials still life
- Lookbook editorial shot
- About-page portrait/craftsmanship shot

Placeholder divs from the prototype get replaced with real generated `<img>` imports.

## Tech notes (for the technical reader)

- Framework: TanStack Start (already set up). File-based routes under `src/routes/`.
- 3D: `@react-three/fiber` + `@react-three/drei`, dynamically imported inside a `<ClientOnly>` wrapper so it never runs during SSR (Leaflet/Mapbox-style rule).
- Forms: `react-hook-form` + `zod` for the custom-order and booking flows.
- Animation: Framer Motion for scroll reveals, marquee, magnetic hover; keep motion restrained per direction (no fade-in on every element).
- State: order builder state via Zustand (already permits persistence swap later); no backend calls — `onSubmit` just navigates to a confirmation screen.
- SEO: per-route `head()`; `og:image` only on leaf routes once hero images exist.
- Accessibility: keyboard-navigable tooth picker, reduced-motion respect on marquee/animations.

## Deferred (not in this build, called out in code TODOs)

- Auth, customer dashboard, admin dashboard
- Stripe deposits/payments, order persistence
- Real GLB/GLTF grillz models (placeholder scene is structured so a loader swap-in replaces the primitives)
- Order tracking, cart/checkout, email sending
- Instagram feed integration
- Legal page copy (routes exist as stubs with placeholder text where absolutely needed)

Order of implementation: tokens + shell (styles.css, `__root.tsx`, header/footer) → home page (replaces placeholder index) → image generation → other marketing routes → custom-order builder + 3D scene → polish pass (motion, mobile, a11y).