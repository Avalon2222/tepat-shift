import type { Lang } from "./i18n-types";

const fmt = {
  id: new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }),
  en: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
};

export function rp(n: number, lang: Lang = "id"): string {
  const sign = n < 0 ? "-" : "";
  return `${sign}Rp${lang === "id" ? " " : ""}${fmt[lang].format(Math.abs(Math.round(n)))}`;
}

export function num(n: number, lang: Lang = "id", digits = 0): string {
  return new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(n);
}

/** Rupiah ringkas untuk angka besar: Rp 4,2 jt / Rp4.2M. */
export function rpShort(n: number, lang: Lang = "id"): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) {
    const v = num(n / 1_000_000, lang, abs >= 10_000_000 ? 1 : 2);
    return lang === "id" ? `Rp ${v} jt` : `Rp${v}M`;
  }
  if (abs >= 10_000) {
    const v = num(n / 1000, lang, 0);
    return lang === "id" ? `Rp ${v} rb` : `Rp${v}K`;
  }
  return rp(n, lang);
}

export function pct(ratio: number, lang: Lang = "id", digits = 0): string {
  return `${num(ratio * 100, lang, digits)}%`;
}

/** Bulatkan ke rupiah penuh. */
export function round(n: number): number {
  return Math.round(n);
}
