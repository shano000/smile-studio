import { Link } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/shop/cart";
import { imageSrc, mediaUrl } from "@/lib/shop/images";
import { lt, type ContentBlock, type MediaRef } from "@/lib/shop/types";
import { ProductCard } from "@/components/shop/ProductCard";

/** Renders an image or a muted looping video from a MediaRef. */
export function MediaView({ media, className = "", eager, controls }: { media: MediaRef | null | undefined; className?: string; eager?: boolean; controls?: boolean }) {
  if (!media) return null;
  if (media.kind === "video") {
    return (
      <video
        src={mediaUrl(media.src)}
        poster={media.poster ? imageSrc(media.poster) : undefined}
        className={className}
        autoPlay={!controls}
        muted
        loop
        playsInline
        controls={controls}
        preload={eager ? "auto" : "metadata"}
        aria-label={media.alt}
      />
    );
  }
  return <img src={imageSrc(media.src)} alt={media.alt ?? ""} loading={eager ? "eager" : "lazy"} className={className} />;
}

function SmartLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  if (!href) return null;
  if (href.startsWith("/")) {
    return (
      <Link to={href as never} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className} target={href.startsWith("https://") ? "_blank" : undefined} rel="noreferrer">
      {children}
    </a>
  );
}

/** Owner-built page sections (from Admin → Content). */
export function ContentBlockView({ block: b }: { block: ContentBlock }) {
  const { lang } = useI18n();
  const { products } = useCatalog();
  const L = (v: { en: string; es?: string; ht?: string }) => lt(lang, v, "");

  switch (b.type) {
    case "text":
      if (!L(b.title) && !L(b.body)) return null;
      return (
        <section className="px-6 py-20">
          <div className={`mx-auto max-w-[900px] ${b.align === "center" ? "text-center" : ""}`}>
            {L(b.eyebrow) ? <p className="eyebrow">{L(b.eyebrow)}</p> : null}
            {L(b.title) ? <h2 className="mt-4 font-display text-5xl leading-[0.95] tracking-tight md:text-6xl">{L(b.title)}</h2> : null}
            {L(b.body)
              ? L(b.body)
                  .split(/\n\s*\n/)
                  .map((p, i) => (
                    <p key={i} className="mt-5 whitespace-pre-line text-lg leading-relaxed text-neutral-300">
                      {p}
                    </p>
                  ))
              : null}
          </div>
        </section>
      );
    case "media":
      return (
        <section className={b.wide ? "" : "px-6 py-12"}>
          <figure className={b.wide ? "" : "mx-auto max-w-[1400px]"}>
            <MediaView media={b.media} className={`w-full object-cover ${b.wide ? "max-h-[85svh]" : "max-h-[80svh] rounded-3xl"}`} />
            {L(b.caption) ? <figcaption className="mt-3 px-6 text-center text-sm text-neutral-500">{L(b.caption)}</figcaption> : null}
          </figure>
        </section>
      );
    case "mediaText":
      if (!b.media && !L(b.title) && !L(b.body)) return null;
      return (
        <section className="border-t border-border">
          <div className="grid md:grid-cols-2">
            <div className={b.flip ? "md:order-2" : ""}>
              <MediaView media={b.media} className="aspect-square size-full object-cover md:aspect-auto md:h-full" />
            </div>
            <div className="flex flex-col justify-center px-6 py-20 md:px-16">
              {L(b.eyebrow) ? <p className="eyebrow">{L(b.eyebrow)}</p> : null}
              {L(b.title) ? <h2 className="mt-5 font-display text-5xl leading-[0.95] tracking-tight md:text-6xl">{L(b.title)}</h2> : null}
              {L(b.body) ? <p className="mt-6 max-w-lg whitespace-pre-line leading-relaxed text-neutral-300">{L(b.body)}</p> : null}
              {b.cta.href && L(b.cta.label) ? (
                <SmartLink href={b.cta.href} className="btn-gold mt-8 self-start">
                  {L(b.cta.label)} →
                </SmartLink>
              ) : null}
            </div>
          </div>
        </section>
      );
    case "gallery":
      return (
        <section className="px-6 py-20">
          <div className="mx-auto max-w-[1400px]">
            {L(b.title) ? <h2 className="font-display text-5xl tracking-tight md:text-6xl">{L(b.title)}</h2> : null}
            <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              {b.items.map((m, i) => (
                <MediaView key={i} media={m} className="aspect-square w-full rounded-2xl object-cover" />
              ))}
            </div>
          </div>
        </section>
      );
    case "products": {
      const list = products.filter((p) => !b.category || p.category === b.category).slice(0, b.limit);
      if (!list.length) return null;
      return (
        <section className="px-6 py-20">
          <div className="mx-auto max-w-[1400px]">
            {L(b.title) ? <h2 className="font-display text-5xl tracking-tight md:text-6xl">{L(b.title)}</h2> : null}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {list.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      );
    }
    case "banner": {
      if (!L(b.text)) return null;
      const inner = <p className="font-display text-3xl tracking-tight md:text-4xl">{L(b.text)} {b.href ? "→" : ""}</p>;
      return (
        <section className="bg-accent px-6 py-10 text-center text-accent-foreground">
          {b.href ? (
            <SmartLink href={b.href} className="block hover:opacity-90">
              {inner}
            </SmartLink>
          ) : (
            inner
          )}
        </section>
      );
    }
  }
}
