import { describe, expect, it } from "vitest";
import { OUTLETS } from "../src/data/staff";
import { faceScore, makeFix, verifyCheckIn } from "../src/lib/checkin";
import { checkLocation, distanceM, offsetPoint } from "../src/lib/geo";
import { at, MIN } from "../src/lib/time";

const start = at("2026-12-20", 13 * 60);

describe("geo", () => {
  it("haversine kira-kira benar", () => {
    const p = offsetPoint(-7.785, 110.375, 500, 90);
    expect(Math.round(distanceM(-7.785, 110.375, p.lat, p.lng))).toBe(500);
  });

  it("menolak lokasi palsu, sinyal lemah, dan di luar radius", () => {
    const o = OUTLETS.kotabaru;
    expect(checkLocation({ lat: o.lat, lng: o.lng, accuracy: 5, mock: true }, o).reason).toBe("mock");
    expect(checkLocation({ lat: o.lat, lng: o.lng, accuracy: 200, mock: false }, o).reason).toBe("accuracy");
    const far = offsetPoint(o.lat, o.lng, 400, 10);
    expect(checkLocation({ ...far, accuracy: 10, mock: false }, o).reason).toBe("radius");
    const near = offsetPoint(o.lat, o.lng, 60, 10);
    expect(checkLocation({ ...near, accuracy: 10, mock: false }, o).ok).toBe(true);
  });
});

describe("validasi absen", () => {
  const run = (loc: "outlet" | "home" | "mock", face: "me" | "buddy", nowMs = start - 5 * MIN) =>
    verifyCheckIn({ fix: makeFix(loc, "kotabaru", "t"), face: faceScore(face, "t"), outletId: "kotabaru", shiftStartMs: start, nowMs });

  it("lolos dari outlet dengan wajah sendiri", () => {
    const v = run("outlet", "me");
    expect(v.ok).toBe(true);
    expect(v.distance).toBeLessThanOrEqual(100);
    expect(v.lateMin).toBe(0);
  });

  it("titip absen ditolak lewat wajah", () => {
    const v = run("outlet", "buddy");
    expect(v.ok).toBe(false);
    expect(v.reason).toBe("face");
  });

  it("dari rumah dan fake GPS ditolak", () => {
    expect(run("home", "me").reason).toBe("radius");
    expect(run("mock", "me").reason).toBe("mock");
  });

  it("menghitung keterlambatan dan menolak absen terlalu awal", () => {
    expect(run("outlet", "me", start + 14 * MIN).lateMin).toBe(14);
    expect(run("outlet", "me", start - 90 * MIN).reason).toBe("early");
  });
});
