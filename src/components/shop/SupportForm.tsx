import { useState } from "react";
import { ErrorNote, Field, Honeypot } from "@/components/shop/ui";
import { useI18n } from "@/lib/i18n";
import type { Key } from "@/lib/i18n/en";
import { submitTicket } from "@/lib/shop/api";
import { useCatalog } from "@/lib/shop/cart";

const TOPICS = ["order", "custom", "kit", "booking", "repair", "payment", "collab", "other"] as const;

export function SupportForm() {
  const { t } = useI18n();
  const { storageReady } = useCatalog();
  const [f, setF] = useState({ name: "", email: "", topic: "", orderRef: "", message: "" });
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(storageReady ? null : "storage_unavailable");
  const [sentRef, setSentRef] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const topicLabel = f.topic ? t(`support.topics.${f.topic}` as Key) : t("support.topics.other");
      const res = await submitTicket({ data: { ...f, topic: topicLabel, website: hp || undefined } });
      if (res.ok) setSentRef(res.ref);
      else setError(res.error);
    } catch {
      setError("invalid");
    } finally {
      setBusy(false);
    }
  }

  if (sentRef) {
    return (
      <div className="surface p-8 text-center">
        <p className="font-serif text-3xl italic text-accent">{t("support.sent", { ref: sentRef })}</p>
        <button type="button" onClick={() => { setSentRef(null); setF({ name: "", email: "", topic: "", orderRef: "", message: "" }); }} className="btn-ghost mt-6">
          {t("support.formTitle")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="surface relative grid gap-5 p-6 sm:grid-cols-2 md:p-8">
      <Honeypot value={hp} onChange={setHp} />
      <p className="eyebrow sm:col-span-2">{t("support.formTitle")}</p>
      <Field label={t("common.name")}>
        <input required autoComplete="name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label={t("common.email")}>
        <input required type="email" autoComplete="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </Field>
      <Field label={t("support.topic")}>
        <select required className="field" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
          <option value="" disabled>
            —
          </option>
          {TOPICS.map((k) => (
            <option key={k} value={k}>
              {t(`support.topics.${k}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t("support.orderRef")} hint={t("common.optional")}>
        <input className="field" placeholder="WAYS-… / BK-…" value={f.orderRef} onChange={(e) => setF({ ...f, orderRef: e.target.value })} />
      </Field>
      <Field label={t("support.message")} full>
        <textarea required rows={5} className="field" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        <ErrorNote code={error} />
        <button type="submit" disabled={busy || !storageReady} className="btn-gold w-full sm:w-auto">
          {busy ? t("checkout.processing") : t("support.send")}
        </button>
      </div>
    </form>
  );
}
