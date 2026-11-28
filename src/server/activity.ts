// Activity log — every customer and owner action worth knowing about, newest first in /admin.
// Logging never blocks or breaks the action it records.

import type { Activity } from "@/lib/shop/types";
import { getStore, newId } from "./storage";

const KEEP = 3000;

export async function log(entry: Omit<Activity, "id" | "at">) {
  try {
    const store = await getStore();
    if (!store.ready) return;
    const at = new Date().toISOString();
    // Sortable id: time first, then randomness.
    const id = `${Date.now().toString(36).padStart(9, "0")}-${newId(4)}`;
    await store.put<Activity>("activity", id, { id, at, ...entry, email: entry.email?.toLowerCase() });
  } catch (e) {
    console.error("[ways] activity log failed", e);
  }
}

/** Newest first. Also trims the log so it never grows without bound. */
export async function recent(limit = 400) {
  const store = await getStore();
  const all = (await store.list<Activity>("activity")).sort((a, b) => b.id.localeCompare(a.id));
  if (all.length > KEEP) {
    for (const old of all.slice(KEEP)) await store.del("activity", old.id);
  }
  return all.slice(0, limit);
}
