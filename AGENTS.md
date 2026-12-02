<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- 3D studio preview stays locked (pointer-events off, touch-action pan-y) until the visitor taps "interact"; relocks on scroll-out/outside tap/Escape. Why: keeps page scrolling smooth on mobile and desktop.

- Customer booking/order pages require a per-record HttpOnly access cookie (src/server/access.ts) set at creation, or the owner session. Why: record ids alone must not grant access.
- Admin sessions carry a server-stored session id; logout deletes it. Why: copied cookies stop working after sign-out.
