import type { Employee, Ptkp } from "../data/staff";

/** Aturan penggajian Roti Lintang. Angka kebijakan (uang makan, potongan telat) bisa diatur per bisnis. */
export const RULES = {
  /** Pembagi upah sejam menurut PP 35/2021: 1/173 x upah sebulan. */
  hourlyDivisor: 173,
  mealPerDay: 25_000,
  lateGraceMin: 5,
  latePerMin: 1_000,
  lateCapPerDay: 50_000,
  /** Mangkir (tanpa keterangan) dipotong 1/21 upah sebulan per hari. */
  absentDivisor: 21,
  /** Lembur dihitung per 30 menit penuh. */
  otStepMin: 30,
  /** Batas lembur per hari menurut PP 35/2021. */
  otMaxPerDayMin: 4 * 60,
  bpjs: {
    kesEmployee: 0.01,
    kesEmployer: 0.04,
    kesCap: 12_000_000,
    jhtEmployee: 0.02,
    jhtEmployer: 0.037,
    jpEmployee: 0.01,
    jpEmployer: 0.02,
    /** Batas upah iuran Jaminan Pensiun (diperbarui BPJS tiap tahun). */
    jpCap: 10_547_400,
    /** JKK kelompok risiko sangat rendah. */
    jkk: 0.0024,
    jkm: 0.003,
  },
} as const;

export function monthlyWage(e: Pick<Employee, "base" | "allowance">): number {
  return e.base + e.allowance;
}

export function hourlyRate(e: Pick<Employee, "base" | "allowance">): number {
  return monthlyWage(e) / RULES.hourlyDivisor;
}

/** Bulatkan menit lembur ke bawah per 30 menit, maksimal 4 jam sehari. */
export function countableOt(minutes: number): number {
  const capped = Math.min(Math.max(0, minutes), RULES.otMaxPerDayMin);
  return Math.floor(capped / RULES.otStepMin) * RULES.otStepMin;
}

/**
 * Upah lembur hari kerja (PP 35/2021 pasal 31): jam pertama 1,5x upah sejam,
 * jam berikutnya 2x. Menit yang dihitung sudah dibulatkan per 30 menit.
 */
export function workdayOtPay(minutes: number, hourly: number): number {
  const m = countableOt(minutes);
  const first = Math.min(m, 60);
  const rest = m - first;
  return Math.round((first / 60) * 1.5 * hourly + (rest / 60) * 2 * hourly);
}

/**
 * Upah kerja di hari libur resmi untuk pola 5 hari kerja (40 jam/minggu):
 * 8 jam pertama 2x, jam ke-9 3x, jam ke-10 sampai ke-12 4x.
 */
export function holidayOtPay(minutes: number, hourly: number): number {
  const m = Math.max(0, Math.floor(minutes / RULES.otStepMin) * RULES.otStepMin);
  const a = Math.min(m, 480);
  const b = Math.min(Math.max(m - 480, 0), 60);
  const c = Math.min(Math.max(m - 540, 0), 180);
  return Math.round((a / 60) * 2 * hourly + (b / 60) * 3 * hourly + (c / 60) * 4 * hourly);
}

export function lateDeduction(lateMin: number): number {
  if (lateMin <= RULES.lateGraceMin) return 0;
  return Math.min(lateMin * RULES.latePerMin, RULES.lateCapPerDay);
}

export type TerCategory = "A" | "B" | "C";

export function terCategory(ptkp: Ptkp | "TK/2" | "TK/3"): TerCategory {
  if (ptkp === "TK/0" || ptkp === "TK/1" || ptkp === "K/0") return "A";
  if (ptkp === "K/3") return "C";
  return "B";
}

/**
 * Tarif efektif bulanan PPh 21 (PP 58/2023), lapisan bawah yang dipakai demo.
 * Setiap baris: [batas atas bruto sebulan, tarif].
 */
export const TER: Record<TerCategory, [number, number][]> = {
  A: [
    [5_400_000, 0],
    [5_650_000, 0.0025],
    [5_950_000, 0.005],
    [6_300_000, 0.0075],
    [6_750_000, 0.01],
    [7_500_000, 0.0125],
    [8_550_000, 0.015],
    [9_650_000, 0.02],
  ],
  B: [
    [6_200_000, 0],
    [6_500_000, 0.0025],
    [6_850_000, 0.005],
    [7_300_000, 0.0075],
    [9_200_000, 0.01],
  ],
  C: [
    [6_600_000, 0],
    [6_950_000, 0.0025],
    [7_350_000, 0.005],
    [7_800_000, 0.0075],
    [8_850_000, 0.01],
  ],
};

/** Tarif TER untuk bruto sebulan; null bila di atas lapisan yang tersedia di demo. */
export function terRate(cat: TerCategory, gross: number): number | null {
  for (const [upTo, rate] of TER[cat]) if (gross <= upTo) return rate;
  return null;
}

export type DayInput = {
  day: string;
  /** Hadir (termasuk terlambat). */
  present: boolean;
  /** Mangkir tanpa keterangan. */
  absent: boolean;
  lateMin: number;
  /** Lembur yang sudah disetujui, menit mentah. */
  otApprovedMin: number;
  /** Menit kerja bila hari itu libur resmi dan karyawan tetap masuk. */
  holidayWorkMin: number;
};

export type OtLine = { day: string; minutes: number; holiday: boolean; pay: number };

export type Payslip = {
  emp: Employee;
  days: number;
  present: number;
  absent: number;
  lateCount: number;
  lateMin: number;
  hourly: number;
  base: number;
  allowance: number;
  meal: number;
  overtime: number;
  otMinutes: number;
  otLines: OtLine[];
  lateCut: number;
  absentCut: number;
  /** Pendapatan setelah potongan kehadiran (sebelum BPJS dan pajak). */
  earnings: number;
  bpjsKes: number;
  bpjsJht: number;
  bpjsJp: number;
  employer: { kes: number; jht: number; jp: number; jkk: number; jkm: number; total: number };
  taxGross: number;
  terCat: TerCategory;
  terRate: number | null;
  pph21: number;
  deductions: number;
  takeHome: number;
  /** Total biaya perusahaan untuk karyawan ini. */
  cost: number;
};

export type PayslipOptions = {
  /** Karyawan baru di tengah periode: gaji pokok dan tunjangan dihitung per hari masuk (1/21). */
  prorate?: boolean;
};

export function buildPayslip(emp: Employee, days: DayInput[], opts: PayslipOptions = {}): Payslip {
  const hourly = hourlyRate(emp);
  const present = days.filter((d) => d.present).length;
  const factor = opts.prorate ? Math.min(1, present / RULES.absentDivisor) : 1;
  const base = Math.round(emp.base * factor);
  const allowance = Math.round(emp.allowance * factor);
  const wage = base + allowance;
  const absent = days.filter((d) => d.absent).length;
  const late = days.filter((d) => d.present && d.lateMin > RULES.lateGraceMin);
  const otLines: OtLine[] = [];
  for (const d of days) {
    if (d.holidayWorkMin > 0) {
      const minutes = d.holidayWorkMin + countableOt(d.otApprovedMin);
      otLines.push({ day: d.day, minutes, holiday: true, pay: holidayOtPay(minutes, hourly) });
    } else if (d.otApprovedMin > 0) {
      const minutes = countableOt(d.otApprovedMin);
      if (minutes > 0) otLines.push({ day: d.day, minutes, holiday: false, pay: workdayOtPay(minutes, hourly) });
    }
  }
  const overtime = otLines.reduce((s, l) => s + l.pay, 0);
  const otMinutes = otLines.reduce((s, l) => s + l.minutes, 0);
  const meal = present * RULES.mealPerDay;
  const lateCut = late.reduce((s, d) => s + lateDeduction(d.lateMin), 0);
  const absentCut = Math.round((absent * monthlyWage(emp)) / RULES.absentDivisor);
  const absentCutFinal = opts.prorate ? 0 : absentCut;
  const earnings = base + allowance + meal + overtime - lateCut - absentCutFinal;

  const b = RULES.bpjs;
  const kesBase = Math.min(wage, b.kesCap);
  const jpBase = Math.min(wage, b.jpCap);
  const bpjsKes = Math.round(kesBase * b.kesEmployee);
  const bpjsJht = Math.round(wage * b.jhtEmployee);
  const bpjsJp = Math.round(jpBase * b.jpEmployee);
  const employer = {
    kes: Math.round(kesBase * b.kesEmployer),
    jht: Math.round(wage * b.jhtEmployer),
    jp: Math.round(jpBase * b.jpEmployer),
    jkk: Math.round(wage * b.jkk),
    jkm: Math.round(wage * b.jkm),
    total: 0,
  };
  employer.total = employer.kes + employer.jht + employer.jp + employer.jkk + employer.jkm;

  // Premi JKK, JKM, dan BPJS Kesehatan yang dibayar pemberi kerja termasuk penghasilan bruto PPh 21.
  const taxGross = earnings + employer.jkk + employer.jkm + employer.kes;
  const terCat = terCategory(emp.ptkp);
  const rate = terRate(terCat, taxGross);
  const pph21 = rate === null ? 0 : Math.floor(taxGross * rate);

  const deductions = bpjsKes + bpjsJht + bpjsJp + pph21;
  const takeHome = earnings - deductions;
  return {
    emp,
    days: days.length,
    present,
    absent,
    lateCount: late.length,
    lateMin: late.reduce((s, d) => s + d.lateMin, 0),
    hourly,
    base,
    allowance,
    meal,
    overtime,
    otMinutes,
    otLines,
    lateCut,
    absentCut: absentCutFinal,
    earnings,
    bpjsKes,
    bpjsJht,
    bpjsJp,
    employer,
    taxGross,
    terCat,
    terRate: rate,
    pph21,
    deductions,
    takeHome,
    cost: earnings + employer.total,
  };
}

/** Periode gaji: tanggal 26 bulan lalu sampai 25 bulan ini, dibayar tanggal 28. */
export type Period = { id: string; start: string; end: string; payday: string };

export function periodFor(day: string): Period {
  const [y, m, d] = day.split("-").map(Number);
  // Tanggal 26 ke atas sudah masuk periode bulan berikutnya.
  let py = y;
  let pm = m;
  if (d >= 26) {
    pm += 1;
    if (pm > 12) {
      pm = 1;
      py += 1;
    }
  }
  const prevY = pm === 1 ? py - 1 : py;
  const prevM = pm === 1 ? 12 : pm - 1;
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    id: `${py}-${two(pm)}`,
    start: `${prevY}-${two(prevM)}-26`,
    end: `${py}-${two(pm)}-25`,
    payday: `${py}-${two(pm)}-28`,
  };
}

export function previousPeriod(p: Period): Period {
  const [y, m] = p.start.split("-").map(Number);
  return periodFor(`${y}-${String(m).padStart(2, "0")}-25`);
}
