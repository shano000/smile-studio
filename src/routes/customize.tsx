import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteHeader } from "@/components/site/Header";
import { SiteFooter } from "@/components/site/Footer";
import { GrillzPreview } from "@/components/customize/GrillzPreview";
import { ToothPicker } from "@/components/customize/ToothPicker";
import { ErrorNote, Field, Honeypot } from "@/components/shop/ui";
import { MATERIAL_META, useOrder, type Placement, type Impression } from "@/lib/order-store";
import { PRESETS } from "@/components/customize/dental/anatomy";
import { useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { checkoutCustom } from "@/lib/shop/api";
import { useCatalog } from "@/lib/shop/cart";
import { estimateCustom, money, type FinishKey, type MaterialKey } from "@/lib/shop/types";

export const Route = createFileRoute("/customize")({
  head: () => ({
    meta: [
      { title: "Design Your Grillz — WAYS Custom Studio" },
      { name: "description", content: "Design your custom grillz — pick placement, teeth, metal, finish and impressions. Real-time 3D preview." },
      { property: "og:title", content: "WAYS Custom Studio" },
      { property: "og:description", content: "Design your grillz in real time." },
    ],
  }),
  component: CustomizePage,
});

const STEPS: Key[] = [
  "custom.step.placement",
  "custom.step.teeth",
  "custom.step.material",
  "custom.step.finish",
  "custom.step.details",
  "custom.step.impression",
  "custom.step.contact",
  "custom.step.review",
];
const LAST = STEPS.length - 1;

function useEstimate() {
  const s = useOrder();
  const { pricing, settings } = useCatalog();
  return useMemo(
    () =>
      estimateCustom(
        pricing,
        { placement: s.placement, teeth: s.teeth, material: s.material, finish: s.finish, impression: s.impression, notes: s.customNotes },
        settings.payments.depositPercent,
      ),
    [pricing, settings.payments.depositPercent, s.placement, s.teeth, s.material, s.finish, s.impression, s.customNotes],
  );
}

function CustomizePage() {
  const { t } = useI18n();
  const step = useOrder((s) => s.step);
  const est = useEstimate();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="pt-16">
        <section className="border-b border-border px-6 pt-12 pb-8">
          <div className="mx-auto max-w-[1500px]">
            <p className="eyebrow">{t("custom.eyebrow")}</p>
            <h1 className="mt-4 font-display text-5xl leading-none tracking-tight md:text-7xl">{t("custom.title")}</h1>
            <StepIndicator />
          </div>
        </section>
        <section className="px-6 py-10">
          <div className="mx-auto grid max-w-[1500px] gap-8 lg:grid-cols-[1.1fr_1fr]">
            <div className="min-h-[420px] lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] lg:self-start">
              <GrillzPreview />
              <p className="mt-2 px-1 text-[10px] leading-relaxed text-neutral-500">{t("custom.previewNote")}</p>
              {est ? (
                <div className="surface mt-3 flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-neutral-400">{t("custom.estimate")}</span>
                  <span className="font-display text-3xl text-accent">{money(est.subtotal)}</span>
                </div>
              ) : null}
            </div>
            <div>
              <StepBody />
              {step < LAST ? <StepNav /> : null}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function StepIndicator() {
  const { t } = useI18n();
  const step = useOrder((s) => s.step);
  const goto = useOrder((s) => s.goto);
  return (
    <ol className="mt-8 flex flex-wrap gap-2">
      {STEPS.map((label, i) => {
        const active = i === step;
        const done = i < step;
        return (
          <li key={label}>
            <button
              type="button"
              onClick={() => (done ? goto(i) : null)}
              disabled={!done && !active}
              className={`chip ${active ? "border-accent bg-accent text-accent-foreground" : done ? "hover:border-accent hover:text-accent" : "text-neutral-600"}`}
            >
              {String(i + 1).padStart(2, "0")} · {t(label)}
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
    default:
      return <ReviewStep />;
  }
}

function StepHeader({ n, title, subtitle }: { n: number; title: string; subtitle?: string }) {
  return (
    <div className="mb-8">
      <p className="eyebrow">{String(n).padStart(2, "0")}</p>
      <h2 className="mt-3 font-display text-4xl leading-none tracking-tight md:text-5xl">{title}</h2>
      {subtitle ? <p className="mt-3 text-neutral-400">{subtitle}</p> : null}
    </div>
  );
}

function StepNav() {
  const { t } = useI18n();
  const step = useOrder((s) => s.step);
  const next = useOrder((s) => s.next);
  const prev = useOrder((s) => s.prev);
  return (
    <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
      <button type="button" disabled={step === 0} onClick={prev} className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-400 hover:text-foreground disabled:opacity-30">
        ← {t("common.back")}
      </button>
      <button type="button" onClick={next} className="btn-gold">
        {t("common.continue")} →
      </button>
    </div>
  );
}

const option = (active: boolean) =>
  `surface w-full p-5 text-left transition-colors ${active ? "!border-accent bg-accent/[0.06]" : "hover:!border-accent/50"}`;

const PLACEMENTS: { id: Placement; title: string; sub: string }[] = [
  { id: "single", title: "Single Tooth", sub: "One statement piece." },
  { id: "top", title: "Top Set", sub: "Upper arch, 6–8 teeth." },
  { id: "bottom", title: "Bottom Set", sub: "Lower arch, 6–8 teeth." },
  { id: "full", title: "Full Set", sub: "Top and bottom together." },
  { id: "custom", title: "Custom Request", sub: "Build with us from scratch." },
];

function PlacementStep() {
  const { t } = useI18n();
  const value = useOrder((s) => s.placement);
  const set = useOrder((s) => s.set);
  const choose = (id: Placement) => {
    const preset = { single: PRESETS.single, top: PRESETS.top6, bottom: PRESETS.bottom6, full: PRESETS.full6, custom: null }[id];
    set(preset ? { placement: id, teeth: [...preset] } : { placement: id });
  };
  return (
    <div>
      <StepHeader n={1} title={t("custom.step.placement")} />
      <div className="grid gap-3 sm:grid-cols-2">
        {PLACEMENTS.map((p) => (
          <button type="button" key={p.id} onClick={() => choose(p.id)} className={option(value === p.id)}>
            <p className="font-display text-2xl tracking-tight">{p.title}</p>
            <p className="mt-1 text-sm text-neutral-400">{p.sub}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function TeethStep() {
  const { t } = useI18n();
  const n = useOrder((s) => s.teeth.length);
  return (
    <div>
      <StepHeader n={2} title={t("custom.step.teeth")} subtitle={`${t("custom.tapTeeth")} ${t("custom.selected", { n })}`} />
      <ToothPicker />
    </div>
  );
}

function MaterialStep() {
  const { t } = useI18n();
  const { pricing } = useCatalog();
  const value = useOrder((s) => s.material);
  const set = useOrder((s) => s.set);
  const keys = (Object.keys(pricing.materials) as MaterialKey[]).filter((k) => pricing.materials[k].active);
  return (
    <div>
      <StepHeader n={3} title={t("custom.step.material")} />
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((k) => {
          const m = pricing.materials[k];
          return (
            <button key={k} type="button" onClick={() => set({ material: k })} className={`${option(value === k)} flex items-center gap-4`}>
              <span className="size-14 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: `radial-gradient(circle at 32% 28%, #fff 0%, ${MATERIAL_META[k]?.swatch ?? "#d4af37"} 48%, rgba(0,0,0,.3) 100%)` }} />
              <span>
                <span className="block font-display text-2xl tracking-tight">{m.name}</span>
                <span className="mt-1 block text-xs text-neutral-500">
                  {money(m.pricePerTooth)} / tooth · base {money(m.base)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FinishStep() {
  const { t } = useI18n();
  const { pricing } = useCatalog();
  const value = useOrder((s) => s.finish);
  const set = useOrder((s) => s.set);
  const keys = (Object.keys(pricing.finishes) as FinishKey[]).filter((k) => pricing.finishes[k].active);
  return (
    <div>
      <StepHeader n={4} title={t("custom.step.finish")} />
      <div className="grid gap-2 sm:grid-cols-2">
        {keys.map((k) => {
          const f = pricing.finishes[k];
          return (
            <button key={k} type="button" onClick={() => set({ finish: k })} className={`${option(value === k)} flex items-center justify-between !py-4`}>
              <span className="text-sm font-semibold uppercase tracking-[0.12em]">{f.name}</span>
              <span className="text-xs text-accent">{f.addon ? `+${money(f.addon)}` : "✓"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CustomStep() {
  const { t } = useI18n();
  const notes = useOrder((s) => s.customNotes);
  const set = useOrder((s) => s.set);
  return (
    <div>
      <StepHeader n={5} title={t("custom.step.details")} subtitle="Engraving, symbols, stones, references — the more you tell us, the better we build." />
      <textarea
        value={notes}
        maxLength={3000}
        onChange={(e) => set({ customNotes: e.target.value })}
        rows={8}
        placeholder="e.g. Two-tone rose + yellow, initials 'JS' engraved inside, 3 VVS stones center…"
        className="field"
      />
    </div>
  );
}

function ImpressionStep() {
  const { t } = useI18n();
  const { pricing } = useCatalog();
  const value = useOrder((s) => s.impression);
  const set = useOrder((s) => s.set);
  const options: { id: Impression; title: string; sub: string }[] = [
    { id: "kit", title: "Ship me a mold kit", sub: `Medical-grade putty and instructions. ${money(pricing.impressionKitFee)} shipped.` },
    { id: "appointment", title: "Book a professional impression", sub: "We'll coordinate with an approved dental professional." },
    { id: "have", title: "I already have approved impressions", sub: "Ship them to our studio after checkout." },
  ];
  return (
    <div>
      <StepHeader n={6} title={t("custom.step.impression")} />
      <div className="space-y-3">
        {options.map((i) => (
          <button key={i.id} type="button" onClick={() => set({ impression: i.id })} className={`${option(value === i.id)} flex items-start gap-4`}>
            <span className={`mt-1 size-4 shrink-0 rounded-full border ${value === i.id ? "border-accent bg-accent" : "border-border"}`} />
            <span>
              <span className="block font-display text-xl tracking-tight">{i.title}</span>
              <span className="mt-1 block text-sm text-neutral-400">{i.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ContactStep() {
  const { t } = useI18n();
  const contact = useOrder((s) => s.contact);
  const set = useOrder((s) => s.set);
  const update = (k: keyof typeof contact, v: string) => set({ contact: { ...contact, [k]: v } });
  return (
    <div>
      <StepHeader n={7} title={t("custom.step.contact")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("common.name")}>
          <input className="field" autoComplete="name" value={contact.name} onChange={(e) => update("name", e.target.value)} />
        </Field>
        <Field label={t("common.email")}>
          <input type="email" autoComplete="email" className="field" value={contact.email} onChange={(e) => update("email", e.target.value)} />
        </Field>
        <Field label={t("common.phone")}>
          <input className="field" autoComplete="tel" value={contact.phone} onChange={(e) => update("phone", e.target.value)} />
        </Field>
        <Field label={t("common.instagram")} hint={t("common.optional")}>
          <input className="field" placeholder="@handle" value={contact.instagram} onChange={(e) => update("instagram", e.target.value)} />
        </Field>
        <Field label={t("common.address")} full>
          <input className="field" autoComplete="street-address" value={contact.address} onChange={(e) => update("address", e.target.value)} />
        </Field>
        <Field label={t("common.notes")} hint={t("common.optional")} full>
          <textarea rows={3} className="field" value={contact.notes} onChange={(e) => update("notes", e.target.value)} />
        </Field>
      </div>
    </div>
  );
}

function ReviewStep() {
  const { t, lang } = useI18n();
  const s = useOrder();
  const { pricing, onlinePayments, settings, storageReady } = useCatalog();
  const est = useEstimate();
  const navigate = useNavigate();
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(storageReady ? null : "storage_unavailable");
  const mat = s.material ? pricing.materials[s.material] : null;
  const fin = s.finish ? pricing.finishes[s.finish] : null;
  const contactOk = s.contact.name.trim() && /\S+@\S+\.\S+/.test(s.contact.email);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await checkoutCustom({
        data: {
          design: {
            placement: s.placement,
            teeth: s.teeth,
            material: s.material,
            finish: s.finish,
            impression: s.impression,
            notes: [s.customNotes, s.finish === "lettering" && s.engraving.trim() ? `Lettering: ${s.engraving.trim()}` : ""].filter(Boolean).join("\n"),
          },
          contact: s.contact,
          lang,
          website: hp || undefined,
        },
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      s.reset();
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
      else await navigate({ to: "/order/$orderId", params: { orderId: res.orderId }, search: { placed: 1 } });
    } catch {
      setError("invalid");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <Honeypot value={hp} onChange={setHp} />
      <StepHeader n={8} title={t("custom.step.review")} subtitle="Estimate is provisional until we review your impressions." />
      <dl className="divide-y divide-border border-y border-border text-sm">
        <Row k={t("custom.step.placement")} v={s.placement ?? "—"} />
        <Row k={t("custom.step.teeth")} v={est?.teeth ? t("custom.selected", { n: est.teeth }) : "—"} />
        <Row k={t("custom.step.material")} v={mat?.name ?? "—"} />
        <Row k={t("custom.step.finish")} v={fin?.name ?? "—"} />
        <Row k={t("custom.step.impression")} v={s.impression ?? "—"} />
        <Row k={t("custom.step.contact")} v={s.contact.email || "—"} />
      </dl>
      {est ? (
        <div className="surface mt-8 !border-accent/50 p-6">
          <p className="eyebrow">{t("custom.estimate")}</p>
          <p className="mt-2 font-display text-5xl tracking-tight">{money(est.subtotal)}</p>
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-widest text-neutral-500">
                {t("common.dueToday")} ({settings.payments.depositPercent}%)
              </p>
              <p className="mt-1 text-lg">{money(est.deposit)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-neutral-500">{t("common.balanceLater")}</p>
              <p className="mt-1 text-lg">{money(est.remaining)}</p>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-8 text-sm text-neutral-500">{t("err.design_incomplete")}</p>
      )}
      <div className="mt-8 space-y-3">
        <ErrorNote code={error ?? (contactOk ? null : "invalid")} />
        <div className="flex items-center justify-between gap-4">
          <button type="button" onClick={s.prev} className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-400 hover:text-foreground">
            ← {t("common.back")}
          </button>
          <button type="button" onClick={submit} disabled={busy || !est || !contactOk || !storageReady} className="btn-gold">
            {busy ? t("checkout.processing") : est ? t("custom.reserve", { amount: money(est.deposit) }) : t("custom.submit")}
          </button>
        </div>
        <p className="text-xs text-neutral-500">{onlinePayments ? t("checkout.cardNote") : `${t("checkout.manualNote")} ${settings.payments.manualInstructions}`}</p>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}
