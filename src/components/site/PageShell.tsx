import type { ReactNode } from "react";
import { SiteHeader } from "./Header";
import { SiteFooter } from "./Footer";
import { useRouterState } from "@tanstack/react-router";
import { useCatalog } from "@/lib/shop/cart";
import { MediaView } from "./Blocks";

/** Pages that can carry an owner-chosen banner image or video (Admin → Content → Page banners). */
export const BANNER_PAGES = ["shop", "about", "book", "process", "materials", "styles", "care", "faq", "support", "contact", "gallery"] as const;

export function PageShell({ children }: { children: ReactNode }) {
  const { settings } = useCatalog();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className={settings.announcement ? "pt-[5.75rem]" : "pt-16"}>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  const { content } = useCatalog();
  const page = useRouterState({ select: (s) => s.location.pathname.split("/")[1] ?? "" });
  const media = content.pages[page]?.heroMedia;
  return (
    <section className={`relative overflow-hidden border-b border-border px-6 pb-14 ${media ? "pt-40" : "pt-20"}`}>
      {media ? (
        <>
          <MediaView media={media} eager className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
        </>
      ) : null}
      <div className="relative mx-auto max-w-[1400px]">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-5 font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.88] tracking-tight">{title}</h1>
        {intro ? <p className="mt-6 max-w-2xl text-lg leading-relaxed text-neutral-400">{intro}</p> : null}
      </div>
    </section>
  );
}
