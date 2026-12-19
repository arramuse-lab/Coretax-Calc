# Coretax Tax Workbench

Aplikasi berbasis web (*100% client-side*, tanpa server eksternal) untuk membantu kalkulasi, analisis kepatuhan SPT Masa, rekap Faktur Pajak / Dokumen Lain / Bukti Potong (BPPU), serta konversi HTML BPE dan penggabungan ZIP.

## Fitur Utama

1. **Kalender Pajak (PMK 81/2024 & SKB 2025–2027)** — batas setor, upload faktur, lapor SPT Masa/Tahunan, serta jadwal PSA (PMK 71/2026) dengan pergeseran otomatis hari libur nasional & cuti bersama.
2. **Analisator SPT Masa & Potensi Denda (Pasal 7 UU KUP)** — cek status lapor bulan lalu (*Kerjaan Bulanan*) dan setahun penuh, hitung potensi denda (PPN Rp500.000, PPh Rp100.000), serta export Excel 3 sheet (`DATA`, `SEMUA`, `Ringkasan`).
3. **Rekap Faktur Pajak & Pro Rata Uang Muka/Pelunasan** — mendukung tarif 12% / 1,2% (kode `05`), alokasi pro rata footer Uang Muka/Pelunasan, rekonsiliasi PPN (±1 rupiah), filter *Referensi Sama* & *Belum Lapor SPT*, serta export Excel 3 sheet.
4. **Rekap Dokumen Lain Pajak Masukan** — perhitungan otomatis `DPP = round2(PPN / 0.11)` untuk kode `04 - DPP Nilai Lain`, `Tarif PPN`, filter *Nomor Dokumen Sama*, dan export Excel.
5. **Rekap Bukti Potong (BPPU)** — mode *Bukti Potong Saya* & *BPPU Diterbitkan*, filter Semua/Final/Tidak Final, lewati `AMENDMENT`/`AMENDED`, hitung tarif efektif, dan export Excel 4 sheet.
6. **Utilitas** — konverter HTML BPE → PNG (2×) / PDF-1.4 murni, pengatur pola nama file PDF, dan penggabung file lokal ke ZIP (metode `STORE` + CRC-32).

## Cara Menjalankan

Buka langsung `index.html` di browser modern, atau jalankan server statis lokal:

```bash
python3 -m http.server 8080
```

Seluruh pemrosesan dilakukan di browser pengguna (offline-ready menggunakan `xlsx.full.min.js` lokal).
