import { EMPLOYEES, OUTLETS, SHIFTS, type Employee, type ShiftId } from "../data/staff";
import { hashSeed, rng } from "./rng";
import { isHoliday, planFor, type Plan, type PlanOverrides } from "./schedule";
import { at, MIN } from "./time";

export type AttemptReason = "radius" | "mock" | "face" | "accuracy";

export type Attempt = { ms: number; reason: AttemptReason; distance?: number; face?: number };

export type OtStatus = "none" | "pending" | "approved" | "rejected";

export type Status =
  | "off"
  | "cuti"
  | "sakit"
  | "izin"
  | "alpa"
  /** Jadwal belum mulai. */
  | "upcoming"
  /** Shift sudah mulai tapi belum absen. */
  | "missing"
  | "present";

export type Rec = {
  emp: string;
  day: string;
  plan: Plan;
  holiday: boolean;
  /** Jam shift (menit sejak tengah malam). */
  start?: number;
  end?: number;
  status: Status;
  inMs?: number;
  outMs?: number;
  inDist?: number;
  face?: number;
  lateMin: number;
  /** Lembur yang diajukan, menit. */
  otMin: number;
  otStatus: OtStatus;
  attempts: Attempt[];
  /** Pengingat otomatis yang terkirim ke karyawan ini hari itu. */
  nudged?: number;
};

export type ShiftWindow = { start: number; end: number; breakMin: number };

export function shiftWindow(plan: Plan): ShiftWindow | null {
  if (!(plan in SHIFTS)) return null;
  const s = SHIFTS[plan as ShiftId];
  return { start: s.start, end: s.end, breakMin: s.breakMin };
}

/**
 * Data absensi contoh untuk satu karyawan pada satu hari. Semua angka acak selalu diambil
 * dalam urutan yang sama, jadi hasilnya tidak bergeser saat jam berjalan.
 */
export function seedRec(e: Employee, day: string, now: number, overrides: PlanOverrides = {}, today?: string): Rec {
  const plan = planFor(e, day, overrides);
  const holiday = isHoliday(day);
  const r = rng(`att|${e.id}|${day}`);
  const sick = r.next();
  const izin = r.next();
  const alpa = r.next();
  const lateRoll = r.next();
  const lateAmt = r.int(6, 24);
  const early = r.int(2, 22);
  const otRoll = r.next();
  const otAmt = r.int(35, 150);
  const otReject = r.next();
  const outExtra = r.int(2, 14);
  const dist = r.int(6, 72);
  const face = r.int(93, 99);
  const attemptRoll = r.next();
  const attemptKind = r.next();
  const attemptDist = r.int(350, 2400);
  const attemptFace = r.int(28, 49);
  const attemptLead = r.int(2, 6);

  const base: Rec = { emp: e.id, day, plan, holiday, status: "off", lateMin: 0, otMin: 0, otStatus: "none", attempts: [] };
  const w = shiftWindow(plan);
  if (!w) return { ...base, status: plan === "cuti" ? "cuti" : "off" };
  base.start = w.start;
  base.end = w.end;
  const isToday = day === today;
  const shiftStart = at(day, w.start);

  if (sick < 0.02) return { ...base, status: "sakit" };
  if (izin < 0.012) return { ...base, status: "izin" };
  // Mangkir hanya untuk hari yang sudah lewat; hari ini tetap tampil "belum absen".
  if (alpa < 0.006 && !isToday) return { ...base, status: "alpa" };

  const lateMin = lateRoll < 0.09 ? lateAmt : 0;
  const inMs = lateMin > 0 ? shiftStart + lateMin * MIN : shiftStart - early * MIN;
  const otMin = otRoll < 0.22 ? otAmt : 0;
  const outMs = at(day, w.end) + (otMin > 0 ? otMin : outExtra) * MIN;
  const rec: Rec = {
    ...base,
    status: "present",
    inMs,
    outMs,
    inDist: dist,
    face,
    lateMin,
    otMin,
    otStatus: otMin > 0 ? (isToday ? "pending" : otReject < 0.12 ? "rejected" : "approved") : "none",
  };
  if (attemptRoll < 0.03) {
    const kind: AttemptReason = attemptKind < 0.5 ? "radius" : attemptKind < 0.8 ? "mock" : "face";
    rec.attempts.push({
      ms: inMs - attemptLead * MIN,
      reason: kind,
      distance: kind === "radius" ? attemptDist : kind === "mock" ? 0 : dist,
      face: kind === "face" ? attemptFace : undefined,
    });
  }
  return clip(rec, now);
}

/** Potong data yang belum terjadi pada jam `now`. */
function clip(rec: Rec, now: number): Rec {
  if (rec.inMs === undefined || rec.start === undefined) return rec;
  const attempts = rec.attempts.filter((a) => a.ms <= now);
  if (rec.inMs > now) {
    const started = at(rec.day, rec.start) <= now;
    return { ...rec, status: started ? "missing" : "upcoming", inMs: undefined, outMs: undefined, lateMin: 0, otMin: 0, otStatus: "none", attempts };
  }
  if (rec.outMs !== undefined && rec.outMs > now) {
    return { ...rec, outMs: undefined, otMin: 0, otStatus: "none", attempts };
  }
  return { ...rec, attempts };
}

/**
 * Hari ini dibuat sedikit "berdrama" agar dashboard selalu punya cerita:
 * satu orang terlambat, satu belum absen, dan satu sempat mencoba lokasi palsu.
 */
export function seedToday(day: string, now: number, overrides: PlanOverrides = {}): Rec[] {
  const recs = EMPLOYEES.map((e) => seedRec(e, day, now, overrides, day));
  const running = recs
    .filter((x) => x.start !== undefined && x.end !== undefined && (x.status === "present" || x.status === "missing" || x.status === "upcoming"))
    .filter((x) => at(day, x.start!) <= now - 20 * MIN && at(day, x.end!) > now)
    .sort((a, b) => hashSeed(`drama|${day}|${a.emp}`) - hashSeed(`drama|${day}|${b.emp}`));
  const [late, missing, faker] = running;
  if (late) {
    const r = rng(`late|${day}|${late.emp}`);
    const lateMin = r.int(11, 19);
    Object.assign(late, { status: "present", inMs: at(day, late.start!) + lateMin * MIN, lateMin, inDist: r.int(8, 40), face: r.int(94, 99) });
  }
  if (missing) {
    Object.assign(missing, { status: "missing", inMs: undefined, outMs: undefined, lateMin: 0, otMin: 0, otStatus: "none", attempts: [] });
    missing.nudged = at(day, missing.start!) + 10 * MIN;
  }
  if (faker && faker.status === "present" && faker.inMs !== undefined) {
    faker.attempts = [{ ms: faker.inMs - 4 * MIN, reason: "mock", distance: 0 }];
  } else if (faker && faker.inMs === undefined) {
    // Masih belum absen: jangan memaksa data masuk.
  }
  return recs;
}

export function outletOf(rec: Rec) {
  return OUTLETS[EMPLOYEES.find((e) => e.id === rec.emp)?.outlet ?? "kotabaru"];
}

/** Menit kerja bersih (tanpa istirahat) dari jam masuk/pulang. */
export function workedMin(rec: Rec): number {
  if (rec.inMs === undefined || rec.outMs === undefined) return 0;
  const w = shiftWindow(rec.plan);
  return Math.max(0, Math.round((rec.outMs - rec.inMs) / MIN) - (w?.breakMin ?? 60));
}
