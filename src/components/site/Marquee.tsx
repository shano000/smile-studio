export function Marquee({ items }: { items: string[] }) {
  const doubled = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-border bg-accent">
      <div className="marquee-track flex whitespace-nowrap py-4">
        {doubled.map((t, i) => (
          <span
            key={i}
            className="mx-8 flex shrink-0 items-center gap-8 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground"
          >
            {t}
            <span className="text-accent-foreground/40">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
