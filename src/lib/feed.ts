import { ALL_STAFF, SHIFTS, SHIFT_IDS, type ShiftId } from "../data/staff";
import type { Rec } from "./attendance";
import { at, MIN } from "./time";

export type FeedItem =
  | { kind: "remind"; ms: number; shift: ShiftId; count: number }
  | { kind: "late"; ms: number; emp: string }
  | { kind: "missing"; ms: number; emp: string }
  | { kind: "block"; ms: number; emp: string }
  | { kind: "recap"; ms: number };

export const RECAP_MIN = 22 * 60 + 15;

/** Semua aksi otomatis untuk satu hari, termasuk yang masih terjadwal. */
export function feedFor(day: string, recs: Rec[]): FeedItem[] {
  const out: FeedItem[] = [];
  for (const s of SHIFT_IDS) {
    const count = recs.filter((r) => r.plan === s && r.emp !== "raka").length;
    if (count) out.push({ kind: "remind", ms: at(day, SHIFTS[s].start - 30), shift: s, count });
  }
  for (const r of recs) {
    if (r.inMs !== undefined && r.lateMin > 5) out.push({ kind: "late", ms: r.inMs + MIN, emp: r.emp });
    if (r.nudged) out.push({ kind: "missing", ms: r.nudged, emp: r.emp });
    for (const a of r.attempts) out.push({ kind: "block", ms: a.ms, emp: r.emp });
  }
  out.push({ kind: "recap", ms: at(day, RECAP_MIN) });
  return out.sort((a, b) => a.ms - b.ms);
}

export function firstName(id: string): string {
  return (ALL_STAFF.find((e) => e.id === id)?.name ?? id).split(" ")[0];
}
