import type { L } from "../lib/i18n-types";

export type OutletId = "kotabaru" | "prawirotaman";
export type ShiftId = "pagi" | "middle" | "siang";
export type Ptkp = "TK/0" | "TK/1" | "K/0" | "K/1" | "K/2" | "K/3";

export type Outlet = {
  id: OutletId;
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** Radius absen yang diizinkan, dalam meter. */
  radius: number;
};

export type Shift = {
  id: ShiftId;
  label: L;
  /** Menit sejak tengah malam (WIB). */
  start: number;
  end: number;
  breakMin: number;
};

export type Face = {
  skin: string;
  hair: string;
  style: "short" | "long" | "bun" | "hijab" | "curly" | "buzz";
  glasses?: boolean;
  beard?: boolean;
};

export type Employee = {
  id: string;
  name: string;
  role: L;
  outlet: OutletId;
  /** Gaji pokok per bulan. */
  base: number;
  /** Tunjangan tetap (jabatan) per bulan, ikut dasar upah lembur dan BPJS. */
  allowance: number;
  ptkp: Ptkp;
  /** Hari libur mingguan (0 = Minggu). */
  offDays: [number, number];
  /** Shift tetap, atau urutan rotasi mingguan. */
  shifts: ShiftId[];
  rotOffset: number;
  face: Face;
  bank: string;
  account: string;
  joined: string;
  /** Karyawan "Anda" pada demo absen. */
  isYou?: boolean;
};

export const BUSINESS = {
  name: "Roti Lintang",
  tagline: { id: "Bakery & kopi, Yogyakarta", en: "Bakery & coffee, Yogyakarta" } as L,
  owner: "Bu Ratna",
  phone: "0812-5550-4190",
};

export const OUTLETS: Record<OutletId, Outlet> = {
  kotabaru: {
    id: "kotabaru",
    name: "Kotabaru",
    address: "Jl. Suroto, Kotabaru, Yogyakarta",
    lat: -7.78531,
    lng: 110.37522,
    radius: 100,
  },
  prawirotaman: {
    id: "prawirotaman",
    name: "Prawirotaman",
    address: "Jl. Prawirotaman, Mergangsan, Yogyakarta",
    lat: -7.81972,
    lng: 110.36993,
    radius: 100,
  },
};

export const OUTLET_IDS: OutletId[] = ["kotabaru", "prawirotaman"];

export const SHIFTS: Record<ShiftId, Shift> = {
  pagi: { id: "pagi", label: { id: "Pagi", en: "Morning" }, start: 5 * 60, end: 14 * 60, breakMin: 60 },
  middle: { id: "middle", label: { id: "Middle", en: "Middle" }, start: 9 * 60, end: 18 * 60, breakMin: 60 },
  siang: { id: "siang", label: { id: "Siang", en: "Evening" }, start: 13 * 60, end: 22 * 60, breakMin: 60 },
};

export const SHIFT_IDS: ShiftId[] = ["pagi", "middle", "siang"];

/** Hari libur nasional yang jatuh di periode demo. */
export const HOLIDAYS: Record<string, L> = {
  "2026-12-25": { id: "Hari Raya Natal", en: "Christmas Day" },
  "2027-01-01": { id: "Tahun Baru", en: "New Year's Day" },
};

const r = (id: string, en: string): L => ({ id, en });

export const EMPLOYEES: Employee[] = [
  // Outlet Kotabaru
  {
    id: "sari", name: "Sari Wulandari", role: r("Supervisor outlet", "Outlet supervisor"), outlet: "kotabaru",
    base: 5_200_000, allowance: 600_000, ptkp: "TK/0", offDays: [1, 2], shifts: ["middle"], rotOffset: 0,
    face: { skin: "#e0ac82", hair: "#2b1d16", style: "hijab" }, bank: "BCA", account: "•••• 2041", joined: "2022-03-01",
  },
  {
    id: "bagas", name: "Bagas Pratama", role: r("Head baker", "Head baker"), outlet: "kotabaru",
    base: 4_400_000, allowance: 400_000, ptkp: "K/1", offDays: [3, 4], shifts: ["pagi"], rotOffset: 0,
    face: { skin: "#c68a5e", hair: "#1c1410", style: "buzz", beard: true }, bank: "BRI", account: "•••• 7719", joined: "2021-08-16",
  },
  {
    id: "fajar", name: "Fajar Nugroho", role: r("Baker", "Baker"), outlet: "kotabaru",
    base: 3_350_000, allowance: 0, ptkp: "TK/0", offDays: [5, 6], shifts: ["pagi"], rotOffset: 0,
    face: { skin: "#b87d55", hair: "#16100c", style: "short" }, bank: "Mandiri", account: "•••• 5530", joined: "2023-05-02",
  },
  {
    id: "nadia", name: "Nadia Putri", role: r("Barista", "Barista"), outlet: "kotabaru",
    base: 3_200_000, allowance: 0, ptkp: "TK/0", offDays: [0, 3], shifts: ["pagi", "siang"], rotOffset: 0,
    face: { skin: "#e8b991", hair: "#3a2418", style: "long" }, bank: "BCA", account: "•••• 1187", joined: "2024-01-08",
  },
  {
    id: "rizky", name: "Rizky Ramadhan", role: r("Barista", "Barista"), outlet: "kotabaru",
    base: 3_150_000, allowance: 0, ptkp: "TK/0", offDays: [1, 4], shifts: ["siang", "pagi"], rotOffset: 0,
    face: { skin: "#c48a62", hair: "#1a120e", style: "curly" }, bank: "BNI", account: "•••• 6402", joined: "2024-06-17",
  },
  {
    id: "laras", name: "Laras Ayuningtyas", role: r("Kasir", "Cashier"), outlet: "kotabaru",
    base: 3_100_000, allowance: 0, ptkp: "TK/0", offDays: [5, 6], shifts: ["siang"], rotOffset: 0,
    face: { skin: "#eabf9c", hair: "#2e1c14", style: "bun", glasses: true }, bank: "BCA", account: "•••• 3365", joined: "2023-11-20",
  },
  {
    id: "dewi", name: "Dewi Anggraini", role: r("Pastry chef", "Pastry chef"), outlet: "kotabaru",
    base: 3_600_000, allowance: 200_000, ptkp: "K/2", offDays: [6, 0], shifts: ["pagi", "middle"], rotOffset: 1,
    face: { skin: "#d49b72", hair: "#22160f", style: "hijab" }, bank: "BSI", account: "•••• 9014", joined: "2022-09-12",
  },
  // Outlet Prawirotaman
  {
    id: "yoga", name: "Yoga Saputra", role: r("Supervisor outlet", "Outlet supervisor"), outlet: "prawirotaman",
    base: 5_000_000, allowance: 500_000, ptkp: "K/0", offDays: [2, 3], shifts: ["middle"], rotOffset: 0,
    face: { skin: "#c99068", hair: "#120d0a", style: "short", glasses: true }, bank: "Mandiri", account: "•••• 4428", joined: "2022-02-14",
  },
  {
    id: "andi", name: "Andi Setiawan", role: r("Baker", "Baker"), outlet: "prawirotaman",
    base: 3_400_000, allowance: 0, ptkp: "K/1", offDays: [4, 5], shifts: ["pagi"], rotOffset: 0,
    face: { skin: "#b47a52", hair: "#17110d", style: "buzz" }, bank: "BRI", account: "•••• 8853", joined: "2023-02-06",
  },
  {
    id: "citra", name: "Citra Lestari", role: r("Pastry chef", "Pastry chef"), outlet: "prawirotaman",
    base: 3_500_000, allowance: 150_000, ptkp: "TK/0", offDays: [0, 1], shifts: ["pagi"], rotOffset: 0,
    face: { skin: "#ecc4a2", hair: "#5a3824", style: "long" }, bank: "BCA", account: "•••• 2296", joined: "2023-07-24",
  },
  {
    id: "maya", name: "Maya Kusuma", role: r("Barista", "Barista"), outlet: "prawirotaman",
    base: 3_200_000, allowance: 0, ptkp: "TK/0", offDays: [0, 4], shifts: ["siang", "pagi"], rotOffset: 0,
    face: { skin: "#dca57c", hair: "#2a1a12", style: "bun" }, bank: "BNI", account: "•••• 7140", joined: "2024-03-11",
  },
  {
    id: "dimas", name: "Dimas Haryanto", role: r("Barista", "Barista"), outlet: "prawirotaman",
    base: 3_150_000, allowance: 0, ptkp: "TK/0", offDays: [1, 3], shifts: ["pagi", "siang"], rotOffset: 0,
    face: { skin: "#c08660", hair: "#1b130f", style: "curly", beard: true }, bank: "BCA", account: "•••• 6631", joined: "2025-01-13",
  },
  {
    id: "intan", name: "Intan Permata", role: r("Kasir", "Cashier"), outlet: "prawirotaman",
    base: 3_100_000, allowance: 0, ptkp: "TK/0", offDays: [5, 6], shifts: ["siang"], rotOffset: 0,
    face: { skin: "#e4b48c", hair: "#24170f", style: "hijab", glasses: true }, bank: "BSI", account: "•••• 5072", joined: "2024-09-02",
  },
  {
    id: "rendi", name: "Rendi Firmansyah", role: r("Kurir & gudang", "Courier & stockroom"), outlet: "prawirotaman",
    base: 3_000_000, allowance: 0, ptkp: "K/0", offDays: [0, 6], shifts: ["middle"], rotOffset: 0,
    face: { skin: "#a8714b", hair: "#110c09", style: "short" }, bank: "BRI", account: "•••• 1958", joined: "2025-04-21",
  },
];

/** Karyawan baru yang Anda perankan di demo absen. Shift-nya dibuat menyesuaikan jam saat demo dibuka. */
export const YOU: Employee = {
  id: "raka", name: "Raka Aditya", role: r("Barista (baru)", "Barista (new)"), outlet: "kotabaru",
  base: 3_000_000, allowance: 0, ptkp: "TK/0", offDays: [0, 6], shifts: ["middle"], rotOffset: 0,
  face: { skin: "#d29a70", hair: "#1d1410", style: "short" }, bank: "BCA", account: "•••• 0001", joined: "",
  isYou: true,
};

export const ALL_STAFF: Employee[] = [...EMPLOYEES, YOU];

export function employee(id: string): Employee {
  const e = ALL_STAFF.find((x) => x.id === id);
  if (!e) throw new Error(`Karyawan tidak dikenal: ${id}`);
  return e;
}

export function initials(name: string): string {
  const p = name.split(" ");
  return (p[0][0] + (p[1]?.[0] ?? "")).toUpperCase();
}
