import { createFileRoute } from "@tanstack/react-router";
import { PageShell, PageHero } from "@/components/site/PageShell";
import { useState } from "react";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — WAYS" },
      { name: "description", content: "Let's talk about your smile. Reach WAYS by DM, email or form." },
      { property: "og:title", content: "Contact WAYS" },
      { property: "og:description", content: "Let's talk about your smile." },
    ],
  }),
  component: ContactPage,
});

const CATS = [
  "New custom order",
  "Existing order",
  "Mold kit assistance",
  "Repolishing / refurbishing",
  "Appointment",
  "Partnership / collab",
  "Dental professional inquiry",
  "General question",
];

function ContactPage() {
  const [sent, setSent] = useState(false);
  return (
    <PageShell>
      <PageHero
        eyebrow="Contact"
        title="Let's talk about your smile."
        intro="DM us on Instagram for fastest response, or send a note — we get back within one business day."
      />
      <section className="grid gap-0 border-t border-border md:grid-cols-[1fr_1.4fr]">
        <aside className="space-y-10 border-border bg-secondary px-6 py-16 md:border-r md:px-12">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Instagram
            </p>
            <a
              href="https://instagram.com/WAYSXDADON"
              target="_blank"
              rel="noreferrer"
              className="mt-3 block font-display text-3xl uppercase tracking-tight text-foreground hover:text-accent"
            >
              @WAYSXDADON
            </a>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Email
            </p>
            <p className="mt-3 font-display text-2xl uppercase tracking-tight text-neutral-400">
              hello@ways.tld
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-widest text-neutral-600">
              Placeholder — replace with real address
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Hours
            </p>
            <p className="mt-3 text-sm text-neutral-300">Mon–Sat · 10am–7pm</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-accent">
              Ships worldwide
            </p>
            <p className="mt-3 text-sm text-neutral-300">
              Insured, tracked delivery from our studio.
            </p>
          </div>
        </aside>

        <div className="px-6 py-16 md:px-12">
          {sent ? (
            <div className="flex h-full flex-col items-start justify-center gap-6">
              <p className="font-serif text-4xl italic text-accent">
                Message received.
              </p>
              <p className="max-w-md text-neutral-400">
                We'll be in touch within one business day. In the meantime, slide into
                the DMs @WAYSXDADON.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="border border-border px-6 py-3 text-xs font-bold uppercase tracking-[0.25em] hover:border-accent hover:text-accent"
              >
                Send another
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-6"
            >
              <Field label="Name">
                <input required className={inputCls} placeholder="Your full name" />
              </Field>
              <Field label="Email">
                <input
                  required
                  type="email"
                  className={inputCls}
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="Category">
                <select required className={inputCls} defaultValue="">
                  <option value="" disabled>
                    Select a topic
                  </option>
                  {CATS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Message">
                <textarea
                  required
                  rows={5}
                  className={inputCls}
                  placeholder="Tell us what you're thinking."
                />
              </Field>
              <button
                type="submit"
                className="w-full bg-accent px-6 py-4 text-sm font-bold uppercase tracking-[0.25em] text-accent-foreground hover:bg-foreground"
              >
                Send message
              </button>
            </form>
          )}
        </div>
      </section>
    </PageShell>
  );
}

const inputCls =
  "w-full border border-border bg-background px-4 py-3 text-sm text-foreground outline-none placeholder:text-neutral-600 focus:border-accent";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.3em] text-accent">
        {label}
      </span>
      {children}
    </label>
  );
}
