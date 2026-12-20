import { EMPLOYEES, HOLIDAYS, SHIFTS, type Employee, type ShiftId } from "../data/staff";
import { rng } from "./rng";
import { addDays, daysBetween, dowOf } from "./time";

export type Plan = ShiftId | "off" | "cuti";

/** Senin acuan untuk rotasi mingguan. */
const WEEK0 = "2026-01-05";

export function weekIndex(day: string): number {
  return Math.floor(daysBetween(WEEK0, day) / 7);
}

/** Senin dari minggu yang memuat `day`. */
export function mondayOf(day: string): string {
  const dow = dowOf(day);
  return addDays(day, dow === 0 ? -6 : 1 - dow);
}

export function isHoliday(day: string): boolean {
  return day in HOLIDAYS;
}

/** Jadwal dasar: libur mingguan, cuti acak yang sudah disetujui, lalu rotasi shift per minggu. */
export function basePlan(e: Employee, day: string): Plan {
  const p = rosterPlan(e, day);
  if (p === "off") return p;
  return rng(`cuti|${e.id}|${day}`).chance(0.012) ? "cuti" : p;
}

/** Pola jadwal tanpa cuti: libur mingguan lalu rotasi shift per minggu. */
export function rosterPlan(e: Employee, day: string): Plan {
  if (e.offDays.includes(dowOf(day))) return "off";
  const w = weekIndex(day);
  const n = e.shifts.length;
  return e.shifts[(((w + e.rotOffset) % n) + n) % n];
}

export type PlanOverrides = Record<string, Plan>;

export const planKey = (emp: string, day: string) => `${emp}|${day}`;

export function planFor(e: Employee, day: string, overrides: PlanOverrides = {}): Plan {
  return overrides[planKey(e.id, day)] ?? basePlan(e, day);
}

export type Coverage = Record<ShiftId, number>;

export function coverage(outlet: Employee["outlet"], day: string, overrides: PlanOverrides = {}): Coverage {
  const c: Coverage = { pagi: 0, middle: 0, siang: 0 };
  for (const e of EMPLOYEES) {
    if (e.outlet !== outlet) continue;
    const p = planFor(e, day, overrides);
    if (p in SHIFTS) c[p as ShiftId]++;
  }
  return c;
}

export type ScheduleWarning =
  | { kind: "rest"; emp: string; day: string; hours: number }
  | { kind: "streak"; emp: string; day: string; days: number }
  | { kind: "thin"; outlet: Employee["outlet"]; day: string; shift: ShiftId };

/** Jarak istirahat antar-shift (jam) antara hari `day` dan hari sebelumnya. */
export function restHours(prev: Plan, next: Plan): number | null {
  if (!(prev in SHIFTS) || !(next in SHIFTS)) return null;
  const a = SHIFTS[prev as ShiftId];
  const b = SHIFTS[next as ShiftId];
  return (b.start + 1440 - a.end) / 60;
}

/** Peringatan jadwal: istirahat kurang dari 11 jam, kerja lebih dari 6 hari berturut-turut, shift kosong. */
export function warnings(days: string[], overrides: PlanOverrides = {}): ScheduleWarning[] {
  const out: ScheduleWarning[] = [];
  for (const e of EMPLOYEES) {
    let streak = 0;
    // Hitung beruntun dari 6 hari sebelum minggu ini agar batas minggu ikut terbaca.
    for (let i = -6; i < days.length; i++) {
      const day = addDays(days[0], i);
      const p = planFor(e, day, overrides);
      streak = p in SHIFTS ? streak + 1 : 0;
      if (i < 0) continue;
      const rest = restHours(planFor(e, addDays(day, -1), overrides), p);
      if (rest !== null && rest < 11) out.push({ kind: "rest", emp: e.id, day, hours: rest });
      if (streak === 7) out.push({ kind: "streak", emp: e.id, day, days: streak });
    }
  }
  for (const day of days) {
    for (const outlet of ["kotabaru", "prawirotaman"] as const) {
      const c = coverage(outlet, day, overrides);
      for (const s of ["pagi", "siang"] as const) if (c[s] === 0) out.push({ kind: "thin", outlet, day, shift: s });
    }
  }
  return out;
}

export const PLAN_CYCLE: Plan[] = ["pagi", "middle", "siang", "off", "cuti"];

export function nextPlan(p: Plan): Plan {
  return PLAN_CYCLE[(PLAN_CYCLE.indexOf(p) + 1) % PLAN_CYCLE.length];
}
