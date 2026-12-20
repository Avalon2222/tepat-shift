import { useCallback, useEffect, useMemo, useState } from "react";
import { EMPLOYEES, YOU, type Employee } from "../data/staff";
import { seedRec, seedToday, type Attempt, type OtStatus, type Rec } from "./attendance";
import { faceScore, makeFix, verifyCheckIn, type FaceScenario, type LocScenario, type Verdict } from "./checkin";
import { buildPayslip, countableOt, periodFor, type DayInput, type Payslip, type Period } from "./payroll";
import { planKey, type Plan, type PlanOverrides } from "./schedule";
import { addDays, at, dayKey, MIN, minuteOfDay } from "./time";

const KEY = "tepat-shift:v1";

export type YouRec = {
  day: string;
  start: number;
  end: number;
  inMs?: number;
  outMs?: number;
  inDist?: number;
  face?: number;
  lateMin: number;
  otMin: number;
  otStatus: OtStatus;
  attempts: Attempt[];
};

export type WaKind = "in" | "reject" | "out" | "otRequest" | "otApproved" | "otRejected" | "slip";

export type WaMsg = { id: number; ms: number; kind: WaKind; reason?: string; value?: number; extra?: number };

export type State = {
  v: 1;
  you: YouRec;
  /** Selisih jam HP demo terhadap jam sungguhan (untuk "lompat ke jam pulang"). */
  skew: number;
  wa: WaMsg[];
  /** Keputusan lembur oleh supervisor: kunci emp|day. */
  ot: Record<string, "approved" | "rejected">;
  plans: PlanOverrides;
  /** Periode yang sudah ditutup untuk demo: id periode -> waktu tutup. */
  closed: Record<string, number>;
};

/** Shift Anda dibuat menyesuaikan jam demo dibuka: mulai 10 sampai 25 menit lagi, durasi 9 jam termasuk istirahat. */
export function youShift(now: number): { day: string; start: number; end: number } {
  const m = minuteOfDay(now);
  const start = Math.ceil((m + 10) / 15) * 15;
  return { day: dayKey(now), start, end: start + 9 * 60 };
}

export function freshYou(now: number): YouRec {
  return { ...youShift(now), lateMin: 0, otMin: 0, otStatus: "none", attempts: [] };
}

function freshState(now: number): State {
  return { v: 1, you: freshYou(now), skew: 0, wa: [], ot: {}, plans: {}, closed: {} };
}

function load(now: number): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.v === 1) {
        if (s.you.day !== dayKey(now)) return { ...s, you: freshYou(now), skew: 0, wa: [] };
        return s;
      }
    }
  } catch {
    /* abaikan */
  }
  return freshState(now);
}

/** Jam demo. `?t=2026-12-21T14:10` membekukan awal jam (WIB) untuk presentasi atau tangkapan layar. */
const T0 = Date.now();
const FROZEN = (() => {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search).get("t");
  if (!q) return null;
  const m = q.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/);
  return m ? at(m[1], Number(m[2]) * 60 + Number(m[3])) : null;
})();

export function realNow(): number {
  return FROZEN === null ? Date.now() : FROZEN + (Date.now() - T0);
}

export function youAsRec(y: YouRec): Rec {
  const status = y.inMs !== undefined ? "present" : "upcoming";
  return {
    emp: YOU.id,
    day: y.day,
    plan: "middle",
    holiday: false,
    start: y.start,
    end: y.end,
    status,
    inMs: y.inMs,
    outMs: y.outMs,
    inDist: y.inDist,
    face: y.face,
    lateMin: y.lateMin,
    otMin: y.otMin,
    otStatus: y.otStatus,
    attempts: y.attempts,
  };
}

function applyOt(rec: Rec, ot: State["ot"]): Rec {
  const d = ot[planKey(rec.emp, rec.day)];
  if (d && rec.otStatus === "pending") return { ...rec, otStatus: d };
  return rec;
}

/** Semua catatan satu hari (karyawan contoh + Anda bila hari ini). */
export function dayRecords(day: string, now: number, s: State): Rec[] {
  const today = dayKey(now);
  if (day === today) {
    const recs = seedToday(day, now, s.plans).map((r) => applyOt(r, s.ot));
    if (s.you.day === day) recs.push(youAsRec(s.you));
    return recs;
  }
  return EMPLOYEES.map((e) => seedRec(e, day, now, s.plans, today));
}

function toInput(rec: Rec): DayInput {
  const present = rec.inMs !== undefined;
  const holidayWork = rec.holiday && present && rec.outMs !== undefined && rec.start !== undefined && rec.end !== undefined;
  return {
    day: rec.day,
    present,
    absent: rec.status === "alpa",
    lateMin: rec.lateMin,
    otApprovedMin: rec.otStatus === "approved" ? rec.otMin : 0,
    holidayWorkMin: holidayWork ? rec.end! - rec.start! - 60 : 0,
  };
}

export type PeriodData = {
  period: Period;
  /** Hari terakhir yang ikut dihitung (hari ini untuk periode berjalan). */
  through: string;
  running: boolean;
  slips: Payslip[];
  records: Map<string, Rec[]>;
};

export function periodData(period: Period, now: number, s: State): PeriodData {
  const today = dayKey(now);
  const running = today <= period.end;
  const through = running ? today : period.end;
  const records = new Map<string, Rec[]>();
  for (let d = period.start; d <= through; d = addDays(d, 1)) {
    for (const r of dayRecords(d, now, s)) {
      const list = records.get(r.emp) ?? [];
      list.push(r);
      records.set(r.emp, list);
    }
  }
  const staff: Employee[] = [...EMPLOYEES];
  if (records.get(YOU.id)?.some((r) => r.inMs !== undefined)) staff.push(YOU);
  const slips = staff.map((e) =>
    buildPayslip(e, (records.get(e.id) ?? []).map(toInput), { prorate: e.isYou }),
  );
  return { period, through, running, slips, records };
}

function push(p: State, msg: Omit<WaMsg, "id">): WaMsg[] {
  return [...p.wa, { ...msg, id: (p.wa.at(-1)?.id ?? 0) + 1 }];
}

export function useTepat() {
  const [now, setNow] = useState(realNow);
  const [s, setS] = useState<State>(() => load(realNow()));

  useEffect(() => {
    const id = setInterval(() => setNow(realNow()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* abaikan */
    }
  }, [s]);

  // Pergantian hari saat demo dibiarkan terbuka.
  useEffect(() => {
    if (s.you.day !== dayKey(now)) setS((p) => ({ ...p, you: freshYou(now), skew: 0, wa: [] }));
  }, [now, s.you.day]);

  const youNow = now + s.skew;

  /** Hitung hasil validasi tanpa menyimpan (animasi di HP berjalan dulu). */
  const evaluate = useCallback(
    (loc: LocScenario, faceScn: FaceScenario, attemptNo: number): { v: Verdict; t: number } => {
      const t = realNow() + s.skew;
      const seed = `${s.you.day}|${attemptNo}`;
      const fix = makeFix(loc, YOU.outlet, seed);
      const face = faceScore(faceScn, seed);
      const v = verifyCheckIn({ fix, face, outletId: YOU.outlet, shiftStartMs: at(s.you.day, s.you.start), nowMs: t });
      return { v, t };
    },
    [s.skew, s.you.day, s.you.start],
  );

  const commitCheckIn = useCallback((v: Verdict, t: number) => {
    setS((p) => {
      if (p.you.inMs !== undefined) return p;
      if (!v.ok) {
        const reason = v.reason === "early" ? "radius" : (v.reason ?? "radius");
        return {
          ...p,
          you: { ...p.you, attempts: [...p.you.attempts, { ms: t, reason, distance: v.distance, face: v.face }] },
          wa: push(p, { ms: t, kind: "reject", reason: v.reason, value: v.reason === "face" ? v.face : v.distance }),
        };
      }
      return {
        ...p,
        you: { ...p.you, inMs: t, inDist: v.distance, face: v.face, lateMin: v.lateMin },
        wa: push(p, { ms: t, kind: "in", value: v.distance, extra: v.face }),
      };
    });
  }, []);

  const skipToEnd = useCallback((overMin = 75) => {
    setS((p) => {
      const target = at(p.you.day, p.you.end) + overMin * MIN;
      return { ...p, skew: Math.max(p.skew, target - realNow()) };
    });
  }, []);

  const checkOut = useCallback(() => {
    setS((p) => {
      if (p.you.inMs === undefined || p.you.outMs !== undefined) return p;
      const t = realNow() + p.skew;
      const over = Math.floor((t - at(p.you.day, p.you.end)) / MIN);
      const otMin = over >= 30 ? over : 0;
      let wa = push(p, { ms: t, kind: "out", value: Math.round((t - p.you.inMs) / MIN) });
      if (otMin) wa = [...wa, { id: wa.at(-1)!.id + 1, ms: t + 2000, kind: "otRequest", value: otMin, extra: countableOt(otMin) }];
      return { ...p, you: { ...p.you, outMs: t, otMin, otStatus: otMin ? "pending" : "none" }, wa };
    });
  }, []);

  const decideYouOt = useCallback((d: "approved" | "rejected") => {
    setS((p) => {
      if (p.you.otStatus !== "pending") return p;
      const t = realNow() + p.skew;
      const wa = push(p, { ms: t, kind: d === "approved" ? "otApproved" : "otRejected", value: p.you.otMin, extra: countableOt(p.you.otMin) });
      return { ...p, you: { ...p.you, otStatus: d }, wa: [...wa, { id: wa.at(-1)!.id + 1, ms: t + 3000, kind: "slip" }] };
    });
  }, []);

  const decideOt = useCallback((emp: string, day: string, d: "approved" | "rejected") => {
    if (emp === YOU.id) return decideYouOt(d);
    setS((p) => ({ ...p, ot: { ...p.ot, [planKey(emp, day)]: d } }));
  }, [decideYouOt]);

  const setPlan = useCallback((emp: string, day: string, plan: Plan | null) => {
    setS((p) => {
      const plans = { ...p.plans };
      if (plan === null) delete plans[planKey(emp, day)];
      else plans[planKey(emp, day)] = plan;
      return { ...p, plans };
    });
  }, []);

  const closePeriod = useCallback((id: string) => {
    setS((p) => ({ ...p, closed: { ...p.closed, [id]: realNow() } }));
  }, []);

  const resetYou = useCallback(() => {
    setS((p) => ({ ...p, you: freshYou(realNow()), skew: 0, wa: [] }));
  }, []);

  const resetAll = useCallback(() => setS(freshState(realNow())), []);

  const today = dayKey(now);
  const todayRecs = useMemo(() => dayRecords(today, now, s), [today, now, s]);

  return {
    now,
    youNow,
    today,
    s,
    todayRecs,
    period: periodFor(today),
    evaluate,
    commitCheckIn,
    checkOut,
    skipToEnd,
    decideOt,
    setPlan,
    closePeriod,
    resetYou,
    resetAll,
  };
}

export type Tepat = ReturnType<typeof useTepat>;
