# Tap-to-activate 3D studio

Goal: the teeth model in the Custom Studio no longer grabs scroll/drag gestures until the visitor deliberately activates it, so the page scrolls smoothly past it on mobile and desktop.

## Behaviour
- On load the 3D model shows (still slowly auto-rotating) under a soft dark veil with a centered gold glass button: "Tap to interact" (mobile) / "Click to interact" (desktop), plus a small hint line.
- While inactive: touches, drags and mouse-wheel over the model pass through to the page, so scrolling never gets stuck. The model's toolbars (views, open slider, rotate/paint, save, fullscreen) stay hidden or dimmed.
- Tap/click the button (or press Enter/Space) to activate: veil fades out, controls appear, rotate/zoom/paint work as today.
- Deactivates automatically when: the studio scrolls out of view, the visitor taps outside it, or presses Escape. A small "Done" (lock) button in the toolbar also returns it to the inactive state.
- Entering fullscreen activates it automatically.

## Technical details
- `GrillzPreview.tsx`: add `active` state; render overlay button when inactive; wrap the canvas in a div with `pointer-events-none` + `touch-action: pan-y` while inactive; hide toolbar overlay while inactive. IntersectionObserver (threshold ~0.25) and document pointerdown-outside listener reset `active`; Escape key handler.
- Add "Done" IconButton to the existing toolbar.
- New i18n keys (`studio.activate.tap`, `studio.activate.click`, `studio.activate.hint`, `studio.done`) in the existing language files.
- No change to order logic or pricing.
