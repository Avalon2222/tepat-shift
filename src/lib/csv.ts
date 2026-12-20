import type { Payslip } from "./payroll";

function cell(v: string | number): string {
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** File transfer massal: satu baris per karyawan, siap diunggah ke internet banking bisnis. */
export function bankCsv(slips: Payslip[], periodId: string): string {
  const head = ["no", "nama", "bank", "rekening", "nominal", "berita"];
  const rows = slips.map((s, i) => [i + 1, s.emp.name, s.emp.bank, s.emp.account.replace("•••• ", "DEMO-"), s.takeHome, `Gaji ${periodId} Roti Lintang`]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}
