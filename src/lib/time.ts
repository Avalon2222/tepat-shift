import type { Lang } from "./i18n-types";

/** Roti Lintang berada di Yogyakarta, jadi seluruh jam memakai WIB (UTC+7). */
const OFFSET = 7 * 3600_000;
export const MIN = 60_000;
export const HOUR = 3600_000;
export const DAY = 86400_000;

export type WibParts = { y: number; m: number; d: number; h: number; min: number; dow: number };

export function wib(ms: number): WibParts {
  const t = new Date(ms + OFFSET);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    h: t.getUTCHours(),
    min: t.getUTCMinutes(),
    dow: t.getUTCDay(),
  };
}

/** Waktu WIB pada tanggal (YYYY-MM-DD) dan menit sejak tengah malam, sebagai epoch ms. */
export function at(dayKey: string, minutes: number): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - OFFSET + minutes * MIN;
}

export function dayKey(ms: number): string {
  const p = wib(ms);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function addDays(key: string, n: number): string {
  return dayKey(at(key, 12 * 60) + n * DAY);
}

export function dowOf(key: string): number {
  return wib(at(key, 12 * 60)).dow;
}

/** Selisih hari antara dua tanggal (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((at(b, 720) - at(a, 720)) / DAY);
}

export function clock(ms: number, lang: Lang, withSeconds = false): string {
  const t = new Date(ms + OFFSET);
  const hh = String(t.getUTCHours()).padStart(2, "0");
  const mm = String(t.getUTCMinutes()).padStart(2, "0");
  const ss = String(t.getUTCSeconds()).padStart(2, "0");
  const sep = lang === "id" ? "." : ":";
  return withSeconds ? `${hh}${sep}${mm}${sep}${ss}` : `${hh}${sep}${mm}`;
}

/** Menit sejak tengah malam ke format jam (05.00 / 05:00). */
export function hm(minutes: number, lang: Lang): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const sep = lang === "id" ? "." : ":";
  return `${String(Math.floor(m / 60)).padStart(2, "0")}${sep}${String(m % 60).padStart(2, "0")}`;
}

export function formatDay(key: string, lang: Lang, style: "long" | "short" | "weekday" | "dayMonth" | "medium" = "long"): string {
  const d = new Date(at(key, 12 * 60));
  const loc = lang === "id" ? "id-ID" : "en-GB";
  const opts: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : style === "medium"
        ? { day: "numeric", month: "long", year: "numeric" }
        : style === "short"
          ? { day: "numeric", month: "short" }
          : style === "dayMonth"
            ? { weekday: "short", day: "numeric", month: "short" }
            : { weekday: "short" };
  return new Intl.DateTimeFormat(loc, { ...opts, timeZone: "Asia/Jakarta" }).format(d);
}

/** Lama waktu dalam menit menjadi "1j 20m" / "1h 20m". */
export function duration(minutes: number, lang: Lang): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  const hu = lang === "id" ? "j" : "h";
  if (h === 0) return `${r}m`;
  return r === 0 ? `${h}${hu}` : `${h}${hu} ${r}m`;
}

/** Menit sejak tengah malam (WIB) dari epoch ms. */
export function minuteOfDay(ms: number): number {
  const p = wib(ms);
  return p.h * 60 + p.min;
}
