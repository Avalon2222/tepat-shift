import { describe, expect, it } from "vitest";
import { EMPLOYEES, YOU } from "../src/data/staff";
import {
  buildPayslip,
  countableOt,
  holidayOtPay,
  hourlyRate,
  lateDeduction,
  periodFor,
  previousPeriod,
  terCategory,
  terRate,
  workdayOtPay,
  type DayInput,
} from "../src/lib/payroll";

const sari = EMPLOYEES.find((e) => e.id === "sari")!;
const day = (over: Partial<DayInput> = {}): DayInput => ({ day: "2026-12-01", present: true, absent: false, lateMin: 0, otApprovedMin: 0, holidayWorkMin: 0, ...over });

describe("upah lembur", () => {
  it("upah sejam = upah sebulan / 173", () => {
    expect(hourlyRate({ base: 3_460_000, allowance: 0 })).toBe(20_000);
  });

  it("hari kerja: jam pertama 1,5x, berikutnya 2x", () => {
    expect(workdayOtPay(60, 20_000)).toBe(30_000);
    expect(workdayOtPay(120, 20_000)).toBe(70_000);
    expect(workdayOtPay(150, 20_000)).toBe(90_000);
  });

  it("dibulatkan ke bawah per 30 menit dan maksimal 4 jam sehari", () => {
    expect(countableOt(29)).toBe(0);
    expect(countableOt(75)).toBe(60);
    expect(countableOt(400)).toBe(240);
    expect(workdayOtPay(29, 20_000)).toBe(0);
  });

  it("hari libur pola 5 hari: 8 jam 2x, jam ke-9 3x, jam ke-10 dst 4x", () => {
    expect(holidayOtPay(480, 20_000)).toBe(320_000);
    expect(holidayOtPay(540, 20_000)).toBe(380_000);
    expect(holidayOtPay(600, 20_000)).toBe(460_000);
  });
});

describe("potongan dan pajak", () => {
  it("telat 5 menit masih toleransi, lalu Rp1.000/menit, maksimal Rp50.000", () => {
    expect(lateDeduction(5)).toBe(0);
    expect(lateDeduction(6)).toBe(6_000);
    expect(lateDeduction(90)).toBe(50_000);
  });

  it("kategori TER sesuai status PTKP", () => {
    expect(terCategory("TK/0")).toBe("A");
    expect(terCategory("K/0")).toBe("A");
    expect(terCategory("K/1")).toBe("B");
    expect(terCategory("K/2")).toBe("B");
    expect(terCategory("K/3")).toBe("C");
  });

  it("tarif TER lapisan bawah", () => {
    expect(terRate("A", 5_400_000)).toBe(0);
    expect(terRate("A", 5_400_001)).toBe(0.0025);
    expect(terRate("A", 6_500_000)).toBe(0.01);
    expect(terRate("B", 6_200_000)).toBe(0);
    expect(terRate("C", 6_600_000)).toBe(0);
    expect(terRate("A", 50_000_000)).toBeNull();
  });
});

describe("slip gaji", () => {
  it("menjumlahkan pendapatan, BPJS, PPh 21, dan take-home dengan konsisten", () => {
    const days = [day(), day({ day: "2026-12-02", lateMin: 12 }), day({ day: "2026-12-03", otApprovedMin: 95 }), day({ day: "2026-12-04", present: false, absent: true })];
    const s = buildPayslip(sari, days);
    const wage = sari.base + sari.allowance;
    expect(s.present).toBe(3);
    expect(s.meal).toBe(75_000);
    expect(s.lateCut).toBe(12_000);
    expect(s.absentCut).toBe(Math.round(wage / 21));
    expect(s.overtime).toBe(workdayOtPay(90, wage / 173));
    expect(s.bpjsKes).toBe(58_000);
    expect(s.bpjsJht).toBe(116_000);
    expect(s.bpjsJp).toBe(58_000);
    expect(s.earnings).toBe(wage + s.meal + s.overtime - s.lateCut - s.absentCut);
    expect(s.taxGross).toBe(s.earnings + s.employer.jkk + s.employer.jkm + s.employer.kes);
    expect(s.pph21).toBe(Math.floor(s.taxGross * (terRate("A", s.taxGross) ?? 0)));
    expect(s.takeHome).toBe(s.earnings - s.bpjsKes - s.bpjsJht - s.bpjsJp - s.pph21);
    expect(s.cost).toBe(s.earnings + s.employer.total);
  });

  it("karyawan baru dihitung prorata per hari masuk", () => {
    const s = buildPayslip(YOU, [day({ otApprovedMin: 75 })], { prorate: true });
    expect(s.base).toBe(Math.round(YOU.base / 21));
    expect(s.overtime).toBe(workdayOtPay(60, hourlyRate(YOU)));
    expect(s.absentCut).toBe(0);
  });

  it("kerja di hari libur nasional masuk rincian lembur", () => {
    const s = buildPayslip(sari, [day({ day: "2026-12-25", holidayWorkMin: 480, otApprovedMin: 60 })]);
    expect(s.otLines).toHaveLength(1);
    expect(s.otLines[0].holiday).toBe(true);
    expect(s.otLines[0].pay).toBe(holidayOtPay(540, hourlyRate(sari)));
  });
});

describe("periode gaji", () => {
  it("tanggal 26 sampai 25, gajian tanggal 28", () => {
    expect(periodFor("2026-12-20")).toEqual({ id: "2026-12", start: "2026-11-26", end: "2026-12-25", payday: "2026-12-28" });
    expect(periodFor("2026-12-26").id).toBe("2027-01");
    expect(periodFor("2026-12-26").start).toBe("2026-12-26");
    expect(periodFor("2027-01-10").start).toBe("2026-12-26");
    expect(previousPeriod(periodFor("2026-12-20")).start).toBe("2026-10-26");
  });
});
