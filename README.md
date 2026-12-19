# Coretax Calc

Aplikasi web sisi klien (*client-side*) untuk menghitung PPN 12% DPP Nilai Lain (PMK 131/2024), memantau kalender pajak (PMK 81/2024 & SKB 3 Menteri 2025–2027), menganalisis kepatuhan SPT Masa (Pasal 7 UU KUP), serta memproses JSON Faktur Pajak, Dokumen Lain, dan Bukti Potong (BPPU) ke Excel.

**Live:** https://arramuse-lab.github.io/Coretax-Calc/

## Struktur Berkas

- `index.html` — halaman web semantik dengan metadata SEO, JSON-LD (`WebApplication` & `FAQPage`), kalkulator cepat, dan meja kerja 7 modul.
- `styles.css` — gaya *Swiss editorial ledger* dengan primitif gerak terinspirasi Eldora UI (`BlurIn`, `FadeUp`, `AnimatedShinyButton`, `AnimatedList`) tanpa ketergantungan framework berat.
- `tax-engine.js` — mesin kalkulasi murni (UMD, berjalan di browser & Node.js) berisi seluruh konstanta regulasi, rumus pajak, pembangun Excel/PDF-1.4/ZIP.
- `app.js` — pengendali antarmuka & interaksi pengguna.
- `xlsx.full.min.js` — SheetJS lokal untuk ekspor Excel offline.
- `tests/tax-engine.test.js` — 20 pengujian otomatis Node.js untuk verifikasi rumus, pergeseran libur, pro rata, filter, PDF, nama file, dan ZIP.
- `robots.txt`, `sitemap.xml`, `favicon.svg`, `og-cover.jpg` — aset SEO & pratinjau sosial.

## Menjalankan Lokal & Pengujian

```bash
# Jalankan pengujian unit rumus & parameter
node tests/tax-engine.test.js

# Jalankan server statis lokal
python3 -m http.server 8080
```
