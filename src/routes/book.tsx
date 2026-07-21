import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { useState } from "react";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: "Book — WAYS" },
      { name: "description", content: "Book a consultation, impression appointment, or pickup with WAYS." },
      { property: "og:title", content: "Book with WAYS" },
      { property: "og:description", content: "Consultations, impressions, pickups." },
    ],
  }),
  component: BookPage,
});

const SERVICES = [
  "Design consultation",
  "Mold appointment",
  "Professional dental impression",
  "Grillz pickup",
  "Repolishing / refurbishing",
  "Virtual consultation",
];

const TIMES = ["10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"];

function BookPage() {
  const [sent, setSent] = useState(false);
  return (
    <PageShell>
      <PageHero
        eyebrow="Appointments"
        title="Book a fitting."
        intro="Consultations, impressions, pickups and virtual design sessions. We'll confirm within one business day."
      />
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          {sent ? (
            <div className="border border-border p-10 text-center">
              <p className="font-serif text-4xl italic text-accent">Booking request in.</p>
              <p className="mt-4 text-neutral-400">
                We'll confirm your slot by email within one business day.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-8 border border-border px-6 py-3 text-xs font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
              >
                Book another
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="grid gap-6 sm:grid-cols-2"
            >
              <Field label="Name">
                <input required className={inputCls} placeholder="Full name" />
              </Field>
              <Field label="Email">
                <input required type="email" className={inputCls} placeholder="you@example.com" />
              </Field>
              <Field label="Phone" full>
                <input className={inputCls} placeholder="+1 …" />
              </Field>
              <Field label="Service">
                <select required className={inputCls} defaultValue="">
                  <option value="" disabled>Select service</option>
                  {SERVICES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Mode">
                <select required className={inputCls} defaultValue="">
                  <option value="" disabled>Choose</option>
                  <option>In-person</option>
                  <option>Virtual</option>
                </select>
              </Field>
              <Field label="Preferred date">
                <input required type="date" className={inputCls} />
              </Field>
              <Field label="Preferred time">
                <select required className={inputCls} defaultValue="">
                  <option value="" disabled>Choose time</option>
                  {TIMES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Notes" full>
                <textarea rows={4} className={inputCls} placeholder="Style inspiration, questions, references…" />
              </Field>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full bg-accent px-6 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
                >
                  Request booking
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </PageShell>
  );
}

const inputCls =
  "w-full border border-border bg-background px-4 py-3 text-sm text-foreground outline-none placeholder:text-neutral-600 focus:border-accent";

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
        {label}
      </span>
      {children}
    </label>
  );
}
