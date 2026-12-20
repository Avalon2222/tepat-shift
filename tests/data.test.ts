import { describe, expect, it } from "vitest";
import { EMPLOYEES } from "../src/data/staff";
import { seedRec, seedToday } from "../src/lib/attendance";
import { TEXT } from "../src/lib/i18n";
import { addDays, at, MIN } from "../src/lib/time";
import { mondayOf, planFor, restHours, rosterPlan, warnings } from "../src/lib/schedule";

function keys(o: unknown, prefix = ""): string[] {
  if (typeof o !== "object" || o === null || Array.isArray(o)) return [prefix];
  return Object.entries(o).flatMap(([k, v]) => keys(v, `${prefix}.${k}`));
}

describe("teks dua bahasa", () => {
  it("id dan en punya kunci yang sama", () => {
    expect(keys(TEXT.en).sort()).toEqual(keys(TEXT.id).sort());
  });
});

describe("jadwal", () => {
  it("pola jadwal selalu mengisi shift pagi dan siang di tiap outlet selama 8 minggu", () => {
    let d = mondayOf("2026-12-20");
    for (let i = 0; i < 56; i++, d = addDays(d, 1)) {
      for (const o of ["kotabaru", "prawirotaman"] as const) {
        const staff = EMPLOYEES.filter((e) => e.outlet === o).map((e) => rosterPlan(e, d));
        expect(staff.includes("pagi"), `${o} ${d} pagi`).toBe(true);
        expect(staff.includes("siang"), `${o} ${d} siang`).toBe(true);
      }
    }
  });

  it("jadwal dasar tidak memberi istirahat kurang dari 11 jam", () => {
    let d = mondayOf("2026-12-20");
    for (let w = 0; w < 8; w++, d = addDays(d, 7)) {
      const days = [...Array(7)].map((_, i) => addDays(d, i));
      expect(warnings(days).filter((x) => x.kind === "rest")).toEqual([]);
    }
  });

  it("siang ke pagi keesokan harinya hanya 7 jam istirahat", () => {
    expect(restHours("siang", "pagi")).toBe(7);
    expect(restHours("pagi", "siang")).toBe(23);
    expect(restHours("off", "pagi")).toBeNull();
  });

  it("perubahan jadwal menimpa jadwal dasar", () => {
    const e = EMPLOYEES[0];
    expect(planFor(e, "2026-12-21", { [`${e.id}|2026-12-21`]: "cuti" })).toBe("cuti");
  });
});

describe("data absensi contoh", () => {
  it("deterministik dan tidak bergeser saat jam berjalan", () => {
    const e = EMPLOYEES[3];
    const end = at("2026-12-10", 23 * 60);
    expect(seedRec(e, "2026-12-10", end)).toEqual(seedRec(e, "2026-12-10", end + 5 * 86400_000));
  });

  it("tidak ada data dari masa depan", () => {
    const now = at("2026-12-20", 10 * 60);
    for (const r of seedToday("2026-12-20", now)) {
      if (r.inMs !== undefined) expect(r.inMs).toBeLessThanOrEqual(now);
      if (r.outMs !== undefined) expect(r.outMs).toBeLessThanOrEqual(now);
      for (const a of r.attempts) expect(a.ms).toBeLessThanOrEqual(now);
    }
  });

  it("hari ini selalu ada cerita: ada yang belum absen saat shift berjalan", () => {
    const now = at("2026-12-21", 10 * 60);
    const recs = seedToday("2026-12-21", now);
    expect(recs.some((r) => r.status === "missing")).toBe(true);
    expect(recs.some((r) => r.lateMin > 5)).toBe(true);
    void MIN;
  });
});
