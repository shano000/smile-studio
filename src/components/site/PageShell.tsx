import type { ReactNode } from "react";
import { SiteHeader } from "./Header";
import { SiteFooter } from "./Footer";

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="pt-16">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
}) {
  return (
    <section className="border-b border-border px-6 pt-24 pb-16">
      <div className="mx-auto max-w-[1600px]">
        <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
          {eyebrow}
        </p>
        <h1 className="mt-6 font-display text-[clamp(3.5rem,10vw,10rem)] leading-[0.85] tracking-tighter">
          {title}
        </h1>
        {intro ? (
          <p className="mt-8 max-w-2xl font-serif text-xl italic leading-snug text-neutral-300">
            {intro}
          </p>
        ) : null}
      </div>
    </section>
  );
}
