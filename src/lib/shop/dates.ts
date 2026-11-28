import type { BusinessSettings } from "./types";

export function todayIn(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** First and last bookable dates, in the studio's timezone. */
export function bookingWindow(settings: BusinessSettings) {
  const today = todayIn(settings.booking.timezone);
  return { min: addDays(today, settings.booking.leadDays), max: addDays(today, settings.booking.maxDaysAhead) };
}
