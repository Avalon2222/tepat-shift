import { OUTLETS, type OutletId } from "../data/staff";
import { checkLocation, offsetPoint, type GpsFix } from "./geo";
import { rng } from "./rng";
import { MIN } from "./time";

export type FaceScenario = "me" | "buddy";
export type LocScenario = "outlet" | "home" | "mock";

export const FACE_MIN = 80;
/** Absen masuk dibuka 60 menit sebelum shift. */
export const OPEN_BEFORE_MIN = 60;

export function makeFix(scn: LocScenario, outletId: OutletId, seed: string): GpsFix {
  const o = OUTLETS[outletId];
  const r = rng(`fix|${seed}|${scn}`);
  if (scn === "home") {
    const p = offsetPoint(o.lat, o.lng, r.int(2100, 2900), r.int(0, 359));
    return { ...p, accuracy: r.int(8, 18), mock: false };
  }
  if (scn === "mock") {
    // Aplikasi fake GPS menaruh titik tepat di outlet, tapi HP melaporkan mock location.
    const p = offsetPoint(o.lat, o.lng, r.int(1, 6), r.int(0, 359));
    return { ...p, accuracy: 1, mock: true };
  }
  const p = offsetPoint(o.lat, o.lng, r.int(12, 48), r.int(0, 359));
  return { ...p, accuracy: r.int(6, 14), mock: false };
}

export function faceScore(scn: FaceScenario, seed: string): number {
  const r = rng(`face|${seed}|${scn}`);
  return scn === "me" ? r.int(95, 99) : r.int(31, 46);
}

export type StepId = "face" | "liveness" | "location" | "mock" | "schedule" | "time";

export type Step = { id: StepId; ok: boolean; value?: number };

export type Verdict = {
  ok: boolean;
  steps: Step[];
  distance: number;
  face: number;
  lateMin: number;
  accuracy: number;
  mock: boolean;
  reason?: "face" | "radius" | "mock" | "accuracy" | "early";
};

/**
 * Validasi absen masuk berurutan seperti di aplikasi sungguhan:
 * wajah, liveness, lokasi, deteksi lokasi palsu, jadwal, lalu ketepatan waktu.
 */
export function verifyCheckIn(input: {
  fix: GpsFix;
  face: number;
  outletId: OutletId;
  shiftStartMs: number;
  nowMs: number;
}): Verdict {
  const o = OUTLETS[input.outletId];
  const geo = checkLocation(input.fix, o);
  const faceOk = input.face >= FACE_MIN;
  const early = input.nowMs < input.shiftStartMs - OPEN_BEFORE_MIN * MIN;
  const lateMin = Math.max(0, Math.floor((input.nowMs - input.shiftStartMs) / MIN));
  const steps: Step[] = [
    { id: "face", ok: faceOk, value: input.face },
    { id: "liveness", ok: faceOk },
    { id: "location", ok: geo.ok || geo.reason === "mock", value: geo.distance },
    { id: "mock", ok: !input.fix.mock },
    { id: "schedule", ok: !early },
    { id: "time", ok: lateMin <= 5, value: lateMin },
  ];
  let reason: Verdict["reason"];
  if (!faceOk) reason = "face";
  else if (geo.reason === "mock") reason = "mock";
  else if (!geo.ok) reason = geo.reason;
  else if (early) reason = "early";
  return {
    ok: !reason,
    steps,
    distance: geo.distance,
    face: input.face,
    lateMin: reason ? 0 : lateMin,
    accuracy: input.fix.accuracy,
    mock: input.fix.mock,
    reason,
  };
}
