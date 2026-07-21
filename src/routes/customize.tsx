import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/Header";
import { SiteFooter } from "@/components/site/Footer";
import { GrillzPreview } from "@/components/customize/GrillzPreview";
import { ToothPicker } from "@/components/customize/ToothPicker";
import {
  useOrder,
  MATERIAL_META,
  FINISH_META,
  estimateOrder,
  type Placement,
  type Material,
  type Finish,
  type Impression,
} from "@/lib/order-store";
import { useMemo } from "react";

export const Route = createFileRoute("/customize")({
  head: () => ({
    meta: [
      { title: "Design Your Grillz — WAYS Custom Studio" },
      {
        name: "description",
        content: "Design your custom grillz — pick placement, teeth, metal, finish, and impressions. Real-time 3D preview.",
      },
      { property: "og:title", content: "WAYS Custom Studio" },
      { property: "og:description", content: "Design your grillz in real time." },
    ],
  }),
  component: CustomizePage,
});

const STEPS = [
  "Placement",
  "Teeth",
  "Material",
  "Finish",
  "Custom details",
  "Impressions",
  "Your details",
  "Review",
  "Confirmation",
];

function CustomizePage() {
  const step = useOrder((s) => s.step);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="pt-16">
        <section className="border-b border-border px-6 pt-12 pb-8">
          <div className="mx-auto max-w-[1600px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              The Custom Studio
            </p>
            <h1 className="mt-4 font-display text-5xl uppercase leading-none tracking-tighter md:text-7xl">
              Design your grillz.
            </h1>
            <StepIndicator />
          </div>
        </section>

        <section className="px-6 py-12">
          <div className="mx-auto grid max-w-[1600px] gap-8 lg:grid-cols-[1.1fr_1fr]">
            <div className="min-h-[420px] lg:sticky lg:top-24 lg:self-start lg:h-[calc(100vh-8rem)]">
              <GrillzPreview />
            </div>
            <div>
              <StepBody />
              {step < 8 ? <StepNav /> : null}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function StepIndicator() {
  const step = useOrder((s) => s.step);
  const goto = useOrder((s) => s.goto);
  return (
    <ol className="mt-8 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-[0.2em]">
      {STEPS.map((label, i) => {
        const active = i === step;
        const done = i < step;
        return (
          <li key={label}>
            <button
              type="button"
              onClick={() => (done ? goto(i) : null)}
              disabled={!done && !active}
              className={`border px-3 py-2 transition-colors ${
                active
                  ? "border-accent bg-accent text-accent-foreground"
                  : done
                    ? "border-border text-foreground hover:border-accent hover:text-accent"
                    : "border-border text-neutral-600"
              }`}
            >
              {String(i + 1).padStart(2, "0")} · {label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepBody() {
  const step = useOrder((s) => s.step);
  switch (step) {
    case 0:
      return <PlacementStep />;
    case 1:
      return <TeethStep />;
    case 2:
      return <MaterialStep />;
    case 3:
      return <FinishStep />;
    case 4:
      return <CustomStep />;
    case 5:
      return <ImpressionStep />;
    case 6:
      return <ContactStep />;
    case 7:
      return <ReviewStep />;
    case 8:
      return <Confirmation />;
    default:
      return null;
  }
}

function StepHeader({ n, title, subtitle }: { n: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
        Step {n}
      </p>
      <h2 className="mt-3 font-display text-4xl uppercase leading-none tracking-tight md:text-5xl">
        {title}
      </h2>
      {subtitle ? <p className="mt-3 text-neutral-400">{subtitle}</p> : null}
    </div>
  );
}

function StepNav() {
  const step = useOrder((s) => s.step);
  const next = useOrder((s) => s.next);
  const prev = useOrder((s) => s.prev);
  return (
    <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
      <button
        type="button"
        disabled={step === 0}
        onClick={prev}
        className="text-xs font-bold uppercase tracking-[0.25em] text-neutral-400 disabled:opacity-30 hover:text-foreground"
      >
        ← Back
      </button>
      <button
        type="button"
        onClick={next}
        className="bg-accent px-8 py-4 text-xs font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
      >
        {step === 7 ? "Submit order →" : "Continue →"}
      </button>
    </div>
  );
}

/* ---------- Steps ---------- */

const PLACEMENTS: { id: Placement; title: string; sub: string }[] = [
  { id: "single", title: "Single Tooth", sub: "One statement piece." },
  { id: "top", title: "Top Set", sub: "Upper arch, 6–8 teeth." },
  { id: "bottom", title: "Bottom Set", sub: "Lower arch, 6–8 teeth." },
  { id: "full", title: "Full Set", sub: "Top and bottom together." },
  { id: "custom", title: "Custom Request", sub: "Build with us from scratch." },
];

function PlacementStep() {
  const value = useOrder((s) => s.placement);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader n="01" title="Pick your placement." subtitle="Where should the shine live?" />
      <div className="grid gap-3 sm:grid-cols-2">
        {PLACEMENTS.map((p) => {
          const active = value === p.id;
          return (
            <button
              type="button"
              key={p.id}
              onClick={() => set({ placement: p.id })}
              className={`border p-6 text-left transition-colors ${
                active ? "border-accent bg-accent/10" : "border-border hover:border-accent"
              }`}
            >
              <p className="font-display text-2xl uppercase tracking-tight">{p.title}</p>
              <p className="mt-2 text-sm text-neutral-400">{p.sub}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TeethStep() {
  return (
    <div>
      <StepHeader n="02" title="Select your teeth." subtitle="Tap to select each tooth you want capped." />
      <ToothPicker />
    </div>
  );
}

function MaterialStep() {
  const value = useOrder((s) => s.material);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader n="03" title="Choose your metal." subtitle="Every set is solid — never plated." />
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(MATERIAL_META) as Material[]).map((k) => {
          const m = MATERIAL_META[k];
          const active = value === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => set({ material: k })}
              className={`flex items-center gap-4 border p-4 text-left transition-colors ${
                active ? "border-accent bg-accent/10" : "border-border hover:border-accent"
              }`}
            >
              <span
                className="size-14 rounded-full ring-1 ring-white/20"
                style={{ background: `radial-gradient(circle at 30% 30%, #fff, ${m.color})` }}
              />
              <div>
                <p className="font-display text-2xl uppercase tracking-tight">{m.name}</p>
                <p className="mt-1 text-xs text-neutral-500">${m.pricePerTooth}/tooth · base ${m.base}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FinishStep() {
  const value = useOrder((s) => s.finish);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader n="04" title="Pick a finish." subtitle="Start with the surface. Layer custom details next." />
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(FINISH_META) as Finish[]).map((k) => {
          const f = FINISH_META[k];
          const active = value === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => set({ finish: k })}
              className={`flex items-center justify-between border px-4 py-3 text-left transition-colors ${
                active ? "border-accent bg-accent/10" : "border-border hover:border-accent"
              }`}
            >
              <span className="text-sm font-bold uppercase tracking-[0.15em]">{f.name}</span>
              <span className="text-xs text-accent">{f.addon ? `+$${f.addon}` : "included"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CustomStep() {
  const notes = useOrder((s) => s.customNotes);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader
        n="05"
        title="Add custom details."
        subtitle="Engraving, symbols, stones, references — the more you tell us, the better we build."
      />
      <textarea
        value={notes}
        onChange={(e) => set({ customNotes: e.target.value })}
        rows={8}
        placeholder="e.g. Two-tone rose + yellow, initials 'JS' engraved inside, 3 VVS stones center…"
        className="w-full border border-border bg-background p-4 text-sm outline-none focus:border-accent"
      />
    </div>
  );
}

const IMPRESSIONS: { id: Impression; title: string; sub: string }[] = [
  { id: "kit", title: "Ship me a mold kit", sub: "Medical-grade putty and instructions. $45 shipped." },
  { id: "appointment", title: "Book a professional impression", sub: "We'll coordinate with an approved dental professional." },
  { id: "have", title: "I already have approved impressions", sub: "Ship them to our studio after checkout." },
];

function ImpressionStep() {
  const value = useOrder((s) => s.impression);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader n="06" title="Choose your impression method." />
      <div className="space-y-3">
        {IMPRESSIONS.map((i) => {
          const active = value === i.id;
          return (
            <button
              key={i.id}
              type="button"
              onClick={() => set({ impression: i.id })}
              className={`flex w-full items-start gap-4 border p-5 text-left transition-colors ${
                active ? "border-accent bg-accent/10" : "border-border hover:border-accent"
              }`}
            >
              <span
                className={`mt-1 size-4 shrink-0 rounded-full border ${
                  active ? "border-accent bg-accent" : "border-border"
                }`}
              />
              <div>
                <p className="font-display text-xl uppercase tracking-tight">{i.title}</p>
                <p className="mt-1 text-sm text-neutral-400">{i.sub}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ContactStep() {
  const contact = useOrder((s) => s.contact);
  const set = useOrder((s) => s.set);
  const update = (k: keyof typeof contact, v: string) =>
    set({ contact: { ...contact, [k]: v } });
  return (
    <div>
      <StepHeader n="07" title="Your details." subtitle="For updates, shipping, and confirmation." />
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Name">
          <input className={ic} value={contact.name} onChange={(e) => update("name", e.target.value)} />
        </F>
        <F label="Email">
          <input type="email" className={ic} value={contact.email} onChange={(e) => update("email", e.target.value)} />
        </F>
        <F label="Phone">
          <input className={ic} value={contact.phone} onChange={(e) => update("phone", e.target.value)} />
        </F>
        <F label="Instagram">
          <input className={ic} placeholder="@handle" value={contact.instagram} onChange={(e) => update("instagram", e.target.value)} />
        </F>
        <F label="Shipping address" full>
          <input className={ic} value={contact.address} onChange={(e) => update("address", e.target.value)} />
        </F>
        <F label="Notes" full>
          <textarea rows={3} className={ic} value={contact.notes} onChange={(e) => update("notes", e.target.value)} />
        </F>
      </div>
    </div>
  );
}

const ic =
  "w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-accent";

function F({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
        {label}
      </span>
      {children}
    </label>
  );
}

function ReviewStep() {
  const s = useOrder();
  const estimate = useMemo(() => estimateOrder(s), [s]);
  const mat = s.material ? MATERIAL_META[s.material] : null;
  const finish = s.finish ? FINISH_META[s.finish] : null;
  return (
    <div>
      <StepHeader n="08" title="Review your order." subtitle="Confirm the details. Estimate is provisional until we review your impressions." />
      <dl className="divide-y divide-border border-y border-border text-sm">
        <Row k="Placement" v={s.placement ?? "—"} />
        <Row k="Teeth" v={estimate?.teeth ? `${estimate.teeth} selected` : "—"} />
        <Row k="Material" v={mat?.name ?? "—"} />
        <Row k="Finish" v={finish?.name ?? "—"} />
        <Row k="Impression" v={s.impression ?? "—"} />
        <Row k="Notes" v={s.customNotes || "—"} />
      </dl>
      {estimate ? (
        <div className="mt-8 border border-accent p-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
            Estimated total
          </p>
          <p className="mt-2 font-display text-5xl tracking-tighter">
            ${estimate.subtotal.toLocaleString()}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4 text-xs text-neutral-400">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-neutral-500">Deposit (50%)</p>
              <p className="mt-1 text-lg text-foreground">${estimate.deposit.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-neutral-500">Balance</p>
              <p className="mt-1 text-lg text-foreground">${estimate.remaining.toLocaleString()}</p>
            </div>
          </div>
          <p className="mt-6 text-[10px] uppercase tracking-widest text-neutral-500">
            Final pricing depends on tooth count, material weight, complexity, stones and impressions.
          </p>
        </div>
      ) : (
        <p className="mt-8 text-sm text-neutral-500">Select a material to see an estimate.</p>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="flex justify-between py-3">
      <dt className="text-[10px] font-bold uppercase tracking-[0.25em] text-neutral-500">{k}</dt>
      <dd className="text-right text-foreground">{v}</dd>
    </div>
  );
}

function Confirmation() {
  const reset = useOrder((s) => s.reset);
  const orderNumber = useMemo(
    () => "WAYS-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    [],
  );
  return (
    <div className="border border-accent p-10">
      <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
        Order received
      </p>
      <h2 className="mt-4 font-display text-5xl uppercase leading-none tracking-tight">
        You're in.
      </h2>
      <p className="mt-4 font-serif text-2xl italic text-neutral-300">
        Reference #{orderNumber}
      </p>
      <ul className="mt-8 space-y-3 text-sm text-neutral-400">
        <li>· We'll email you within 24 hours with next steps.</li>
        <li>· If you chose a mold kit, it ships in 2 business days.</li>
        <li>· Payment link for deposit / balance follows email confirmation.</li>
      </ul>
      <button
        type="button"
        onClick={reset}
        className="mt-10 border border-border px-6 py-3 text-xs font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
      >
        Start another order
      </button>
    </div>
  );
}
