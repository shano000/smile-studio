# Sparkle + Concert Footer

## 1. Subtle diamond sparkle on black backgrounds

Add a global, low-intensity sparkle layer for dark surfaces. Two techniques stacked for depth, both muted so text stays readable.

**`src/styles.css`**
- Add a fixed, pointer-events-none background layer on `body::before` using two tiny radial-gradient "star" tiles (2–3 px dots at ~4% opacity) tiled at different sizes for parallax feel.
- Add `body::after` = a slow-drifting diagonal gradient shimmer at ~3% opacity for a subtle "dust" wash.
- New `@keyframes sparkle-twinkle` (opacity 0.25 → 0.5 → 0.25 over 6s) and `sparkle-drift` (translate 0→40px over 40s).
- Add a `.sparkle-layer` utility for opt-in denser sparkle on specific sections (hero, footer). Uses SVG data-URI with ~30 varied dots and a `mix-blend-mode: screen` mask with `animation: sparkle-twinkle 5s ease-in-out infinite`.
- Respect `prefers-reduced-motion` — freeze animations.

Ceiling: peak white pixel opacity ≤ 0.5, ambient ≤ 0.08 so nothing overwhelms the obsidian palette.

## 2. Concert crowd + flashlights in footer

Create `src/components/site/CrowdFlashlights.tsx`:
- Pure SVG/CSS scene (no image gen, no 3D) sitting above the existing footer content as a full-width band ~220px tall.
- **Backdrop**: soft radial gold haze at the horizon (very low opacity).
- **Crowd**: single SVG silhouette path — irregular bumpy top line drawn with 40+ head-and-shoulder bumps in solid `#000` at the bottom.
- **Flashlights**: ~24 absolutely-positioned dots. Each dot = small white circle (2–3 px) with:
  - A tall thin cone above it (CSS `linear-gradient(to top, rgba(255,255,240,0.35), transparent)` clipped to a triangle via `clip-path`), rotated slight random angles.
  - White glow via `filter: drop-shadow` and `box-shadow`.
- Each flashlight has staggered `animation-delay` on a gentle `flashlight-sway` keyframe (rotate ±3deg, 4–7s) and a `flashlight-flicker` (opacity 0.7↔1) so the field feels alive but calm.
- Colors kept warm-white/soft-gold — no rainbow, matching Vault Editorial tokens.

## 3. Footer integration

**`src/components/site/Footer.tsx`**
- Wrap footer contents. Insert `<CrowdFlashlights />` as the top band inside `<footer>`, before the current grid.
- Add `sparkle-layer` class to the footer for the denser sparkle overlay.
- Add subtle top border glow (thin gold gradient hairline) between the crowd band and the existing footer content.
- No copy or link changes.

## 4. Where sparkle appears
- Global body layer: everywhere (very faint).
- `.sparkle-layer` opt-in: home hero section (`src/routes/index.tsx` top hero wrapper) and footer only — no other route files touched.

## Technical notes
- No new deps. Pure CSS + one small SVG component.
- All animations gated behind `prefers-reduced-motion`.
- No changes to business logic, routing, order store, or 3D scene.

## Files
- Edit: `src/styles.css`, `src/components/site/Footer.tsx`, `src/routes/index.tsx` (add class on hero wrapper only)
- Create: `src/components/site/CrowdFlashlights.tsx`
