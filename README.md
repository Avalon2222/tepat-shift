# Tepat

**Clock in with a selfie. Payroll sorts itself out.**

Absensi karyawan shift dengan selfie dan lokasi, deteksi titip absen dan fake GPS, lembur sesuai PP 35/2021, BPJS, PPh 21 (TER), dan slip gaji yang terkirim sendiri ke WhatsApp. Dibuat untuk bisnis yang hidup dari shift: kafe, resto, bakery, klinik, retail, gudang.

**Live demo:** https://tepat.adfastones.com &nbsp;·&nbsp; `?lang=en` untuk bahasa Inggris

![Tepat: HP karyawan, mesin validasi, dan WhatsApp owner](public/og.png)

> Concept project oleh [ADFA STONES](https://adfastones.com). Roti Lintang (bakery & kopi, Yogyakarta) adalah bisnis fiktif. Semua karyawan, selfie, lokasi, dan angka gaji adalah simulasi. Tidak ada kamera atau GPS sungguhan yang dipakai.

## 🇬🇧 In English

Tepat is a shift attendance and payroll demo. Staff clock in from their phone with a selfie and GPS; the system checks face match, liveness, outlet radius, spoofed location, roster, and punctuality. Overtime is logged when someone clocks out late, the owner approves it on WhatsApp, and on the 25th the period closes: BPJS, income tax (PPh 21 TER), PDF payslips, and a bulk bank transfer file are ready in seconds. Everything runs in the browser with fictional data; press **Play the scenario** for a 40-second tour.

## Yang bisa dicoba

| Halaman | Isi |
| --- | --- |
| **Demo** | HP karyawan, "mesin validasi" yang menyala langkah demi langkah, dan WhatsApp owner. Coba absen dari rumah, pakai fake GPS, atau dititipkan teman. Tombol **Putar skenario** menjalankan alur lengkap: ditolak, lolos, pulang lewat jam shift, lembur disetujui, slip gaji terbit. |
| **Hari ini** | KPI kehadiran, timeline shift per outlet (jadwal, kerja, telat, lembur), daftar yang perlu perhatian dengan tombol setujui lembur, log otomasi hari ini, dan titik absen di radius outlet. |
| **Jadwal** | Jadwal mingguan 2 outlet. Klik kotak untuk ganti shift; peringatan muncul bila istirahat kurang dari 11 jam, kerja 7 hari beruntun, atau shift kosong. Bisa dikirim ke grup WhatsApp. |
| **Gaji** | Payroll periode 26 sampai 25 (gajian tanggal 28): hadir, telat, lembur, potongan, gaji bersih. Slip gaji per orang (cetak/PDF, kirim WhatsApp), "Tutup periode" otomatis, dan file transfer bank (CSV). |

## Aturan hitung

- **Upah sejam** = (gaji pokok + tunjangan tetap) / 173.
- **Lembur hari kerja**: jam pertama 1,5x, jam berikutnya 2x. Dihitung per 30 menit penuh, maksimal 4 jam sehari, hanya bila disetujui.
- **Hari libur nasional** (pola 5 hari kerja): 8 jam pertama 2x, jam ke-9 3x, jam ke-10 sampai 12 4x.
- **Telat**: toleransi 5 menit, lalu Rp1.000 per menit, maksimal Rp50.000 per hari. Mangkir dipotong 1/21 upah sebulan.
- **Uang makan** Rp25.000 per hari hadir.
- **BPJS** karyawan: Kesehatan 1%, JHT 2%, JP 1%. Perusahaan: Kesehatan 4%, JHT 3,7%, JP 2%, JKK 0,24%, JKM 0,3%.
- **PPh 21** memakai tarif efektif rata-rata (TER) PP 58/2023 atas bruto sebulan, termasuk premi JKK, JKM, dan BPJS Kesehatan dari perusahaan. Demo hanya memuat lapisan bawah tabel TER.

Angka kebijakan (uang makan, potongan telat) ada di `RULES` pada `src/lib/payroll.ts` dan bisa diganti per bisnis. Aturan sudah disederhanakan untuk demo, jadi cocokkan dengan kebijakan perusahaan dan peraturan terbaru sebelum dipakai sungguhan.

## Teknologi

- Vite + React 19 + TypeScript, CSS biasa, font self-hosted (Bricolage Grotesque, Inter).
- Tanpa backend: data absensi dibuat di browser dengan generator berbenih per tanggal (`src/lib/attendance.ts`), jadi "hari ini" selalu tanggal sungguhan (WIB) dan angkanya tidak bergeser saat halaman dibuka ulang. Aksi Anda disimpan di `localStorage`.
- Validasi absen (`src/lib/checkin.ts`, `src/lib/geo.ts`): haversine, radius outlet, akurasi GPS, mock location, jadwal, keterlambatan.
- Jadwal (`src/lib/schedule.ts`): rotasi mingguan, libur, cuti, cek istirahat 11 jam dan shift kosong.
- Payroll (`src/lib/payroll.ts`): lembur, potongan, BPJS, TER, prorata karyawan baru.
- `?t=2026-12-21T14:10` membekukan jam awal demo (WIB) untuk presentasi.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest
npm run build
```

## Versi produksi

Untuk klien sungguhan, bagian simulasi diganti dengan: kamera HP + face matching (misalnya model on-device atau layanan face API), Geolocation API dengan deteksi mock location di aplikasi Android, database (Postgres/Supabase) dengan akun per karyawan, WhatsApp Business API untuk notifikasi, dan ekspor ke format transfer massal bank yang dipakai klien.

## Lisensi

Hak cipta dilindungi, bukan open source. Lihat [LICENSE](LICENSE).
