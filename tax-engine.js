/* Coretax Calc — Pure Tax Calculation, Compliance & Export Engine (UMD) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CoretaxEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const BULAN_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  // Single source of truth for all tax rules & parameters
  const PARAMS = {
    version: '2.4.0',
    updatedAt: '2026-12-19',
    regulations: [
      { id: 'PMK 81/2024', scope: 'Pasal 94 (batas setor), Pasal 171 & 173 (batas lapor SPT Masa & pergeseran hari libur)' },
      { id: 'PMK 131/2024', scope: 'Tarif PPN 12% dengan DPP Nilai Lain 11/12 untuk penyerahan umum (efektif 11%)' },
      { id: 'UU KUP Pasal 7', scope: 'Sanksi administrasi denda keterlambatan SPT Masa (PPN Rp500.000, lainnya Rp100.000)' },
      { id: 'PMK 71/2026 & KEP-239/PJ/2026', scope: 'Tahapan Pengurangan Sanksi Administrasi (PSA): 100%, 50%, dan 25%' },
      { id: 'SKB 3 Menteri 2025–2027', scope: 'SKB 1017/2024 (+18 Agu 2025), SKB 1497/2025 (2026), SKB 1205/3/2 Tahun 2026 (2027)' }
    ],
    HOLIDAYS: {
      2025: [
        '2025-01-01', '2025-01-27', '2025-01-28', '2025-01-29', '2025-03-28', '2025-03-29', '2025-03-31',
        '2025-04-01', '2025-04-02', '2025-04-03', '2025-04-04', '2025-04-07', '2025-04-18', '2025-04-20',
        '2025-05-01', '2025-05-12', '2025-05-13', '2025-05-29', '2025-05-30', '2025-06-01', '2025-06-06',
        '2025-06-09', '2025-06-27', '2025-08-17', '2025-08-18', '2025-09-05', '2025-12-25', '2025-12-26'
      ],
      2026: [
        '2026-01-01', '2026-01-16', '2026-02-16', '2026-02-17', '2026-03-18', '2026-03-19', '2026-03-20',
        '2026-03-21', '2026-03-22', '2026-03-23', '2026-03-24', '2026-04-03', '2026-04-05', '2026-05-01',
        '2026-05-14', '2026-05-15', '2026-05-27', '2026-05-28', '2026-05-31', '2026-06-01', '2026-06-16',
        '2026-08-17', '2026-08-25', '2026-12-24', '2026-12-25'
      ],
      2027: [
        '2027-01-01', '2027-01-05', '2027-02-05', '2027-02-06', '2027-03-08', '2027-03-09', '2027-03-10',
        '2027-03-11', '2027-03-12', '2027-03-15', '2027-03-25', '2027-03-26', '2027-03-28', '2027-05-01',
        '2027-05-06', '2027-05-17', '2027-05-18', '2027-05-19', '2027-05-20', '2027-06-01', '2027-06-06',
        '2027-08-15', '2027-08-17', '2027-12-24', '2027-12-25', '2027-12-26'
      ]
    },
    MIN_SPT_YEAR: 2025,
    MAX_HOL_YEAR: 2027,
    SPT_TYPES: [
      { code: 'VAT_VAT', label: 'SPT Masa PPN', short: 'PPN', kind: 'ppn', denda: 500000 },
      { code: 'ICT_WIT', label: 'SPT Masa PPh 21/26', short: 'PPh 21/26', kind: 'pph', denda: 100000 },
      { code: 'ICT_WT', label: 'SPT Masa PPh Unifikasi', short: 'PPh Unifikasi', kind: 'pph', denda: 100000 }
    ],
    PPN_RATE_DEFAULT: 0.12,
    PPN_RATE_05: 0.012,
    DPP_NILAI_LAIN_RATIO: 11 / 12,
    DOK_04_EFFECTIVE_RATE: 0.11,
    RECONCILE_TOLERANCE_RP: 1,
    KODE_HANYA_UNCREDIT: ['07', '08'],
    KODE_NAMA: {
      '01': 'Kepada Selain Pemungut PPN',
      '02': 'Kepada Pemungut Bendahara',
      '03': 'Kepada Pemungut Selain Bendahara',
      '04': 'DPP Nilai Lain',
      '05': 'Besaran tertentu',
      '06': 'Penyerahan Lainnya',
      '07': 'Penyerahan PPN Tidak Dipungut',
      '08': 'Penyerahan PPN Dibebaskan',
      '09': 'Penyerahan Aktiva (Pasal 16D)'
    },
    UNIT_MAP: { 'UM.0033': 'Lainnya' },
    DOKUMEN_DASAR_MAP: { TAXINVOICE: 'Faktur Pajak' },
    JENIS_DOK_LAIN: { DELIVERY: 'Penyerahan dengan Menggunakan Dokumen Tertentu' },
    FILENAME_LIMITS: { faktur: { nama: 60, ref: 40, nomor: 60 }, bupot: {}, total: 200 },
    ACC_FORMAT: '_-* #,##0_-;\\-* #,##0_-;_-* "-"??_-;_-@_-',
    BPE: { pngWidth: 640, pngScale: 2, pdfWidthPt: 595.28, pdfHeightPt: 841.89, boldFactor: 1.06 }
  };

  const HOLSET = new Set([].concat(...Object.values(PARAMS.HOLIDAYS)));

  // ==================== BASIC HELPERS ====================
  const p2 = (n) => String(n).padStart(2, '0');
  const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
  const r4 = (x) => Math.round((Number(x) || 0) * 10000) / 10000;
  const rnd0 = (x) => { const n = Number(x) || 0; return Math.sign(n) * Math.round(Math.abs(n)); };
  const numVal = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
  const numOrNull = (v) => (v != null && v !== '' && !isNaN(Number(v)) ? Number(v) : null);
  const utc = (y, m, d) => Date.UTC(y, m - 1, d);
  const isoOf = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
  const fmtDate = (t) => { const d = new Date(t); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
  const fmtTglIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || '-'); };
  const dayName = (t) => HARI[new Date(t).getUTCDay()];
  const daysBetween = (a, b) => Math.round((a - b) / 86400000);
  const normRef = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase();
  const emptyRef = (v) => !v || /^(-|n\/a|na|null|undefined)$/i.test(String(v).trim());
  const kodeLabel = (k) => (PARAMS.KODE_NAMA[k] ? `${k} - ${PARAMS.KODE_NAMA[k]}` : (k || '-'));

  function xlDate(s, withTime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?/.exec(String(s || ''));
    if (!m) return '';
    let v = Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 + 25569;
    if (withTime && m[4]) v += (+m[4] * 3600 + +m[5] * 60 + +m[6]) / 86400;
    return v;
  }

  function masaNo(v) {
    if (v == null) return 0;
    const t = String(v).trim().toLowerCase();
    if (!t) return 0;
    const mFull = /^(\d{2})\d{2}(\d{4})$/.exec(t);
    if (mFull) { const n = Number(mFull[1]); return n >= 1 && n <= 12 ? n : 0; }
    const m = /^td\.?007\s*(\d{1,2})$/.exec(t)
      || /^(\d{1,2})$/.exec(t)
      || /^\d{4}[-\/](\d{1,2})(?:[-\/]\d+)?/.exec(t)
      || /^(\d{1,2})[-\/]\d{4}$/.exec(t);
    if (m) { const n = Number(m[1]); return n >= 1 && n <= 12 ? n : 0; }
    const w = t.replace(/[^a-z]/g, '');
    if (w.length >= 3) {
      for (let i = 0; i < 12; i++) {
        const id = BULAN[i].toLowerCase(), en = BULAN_EN[i];
        if (w === id || w === en || (w.length === 3 && (id.startsWith(w) || en.startsWith(w)))
          || (id === 'agustus' && w === 'agu') || (en === 'december' && w === 'dec') || (id === 'desember' && w === 'des')) {
          return i + 1;
        }
      }
    }
    return 0;
  }
  const masaName = (code) => { const n = masaNo(code); return n ? BULAN[n - 1] : (code || ''); };

  function periodOf(it) {
    const m = /^(\d{2})\d{2}(\d{4})$/.exec(String((it && it.TaxPeriodCode) || ''));
    return m ? { month: Number(m[1]), year: Number(m[2]) } : null;
  }

  // Safe JSON input parser supporting arrays, Payload.Data, Payload.Result, single /view Payload, or raw object
  function readJsonInput(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) throw new Error('Kolom JSON masih kosong. Unggah file JSON atau klik "Muat Contoh Data" terlebih dahulu.');
    let parsed;
    try { parsed = JSON.parse(trimmed); }
    catch (e) { throw new Error('Format JSON tidak valid: ' + e.message); }
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') {
      if (parsed.Payload && Array.isArray(parsed.Payload.Data)) return parsed.Payload.Data;
      if (Array.isArray(parsed.Data)) return parsed.Data;
      if (parsed.Payload && Array.isArray(parsed.Payload)) return parsed.Payload;
      if (parsed.Payload && parsed.Payload.Result && typeof parsed.Payload.Result === 'object') return [parsed.Payload.Result];
      if (parsed.Payload && typeof parsed.Payload === 'object' && (parsed.Payload.FormDataObj || parsed.Payload.FormData || parsed.Payload.TaxInvoiceNumber || parsed.Payload.RecordId)) {
        return [parsed.Payload];
      }
      return [parsed];
    }
    throw new Error('JSON harus berupa objek atau array data.');
  }

  // ==================== 1. KALENDER & HARI LIBUR ====================
  function isOff(t, extraHolidays) {
    const d = new Date(t), w = d.getUTCDay();
    if (w === 0 || w === 6) return true;
    const iso = isoOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    return HOLSET.has(iso) || (extraHolidays instanceof Set && extraHolidays.has(iso));
  }

  function shiftOff(raw, extraHolidays) {
    let due = raw;
    while (isOff(due, extraHolidays)) due += 86400000;
    return { raw, due, shifted: due !== raw };
  }

  function targetMasa(today) {
    const m = today.getMonth() + 1, y = today.getFullYear();
    return m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 };
  }

  function payDeadline(kind, year, month) {
    const ny = month === 12 ? year + 1 : year, nm = month === 12 ? 1 : month + 1;
    return shiftOff(kind === 'ppn' ? Date.UTC(ny, nm, 0) : utc(ny, nm, 15));
  }

  function reportDeadline(kind, year, month) {
    const ny = month === 12 ? year + 1 : year, nm = month === 12 ? 1 : month + 1;
    return shiftOff(kind === 'ppn' ? Date.UTC(ny, nm, 0) : utc(ny, nm, 20));
  }

  function countdown(due, todayUTC) {
    const d = daysBetween(due, todayUTC);
    if (d > 0) return { d, text: `${d} hari lagi` };
    if (d === 0) return { d, text: 'HARI INI' };
    return { d, text: `Lewat ${-d} hari` };
  }

  function calendarEvents(year, month) {
    const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
    const prevTxt = `${BULAN[prev.m - 1]} ${prev.y}`;
    const ev = [];
    const add = (day, kind, title, sub, noShift) => {
      const raw = day === 'end' ? Date.UTC(year, month, 0) : utc(year, month, day);
      const sh = noShift ? { raw, due: raw, shifted: false } : shiftOff(raw);
      ev.push({ due: sh.due, raw: sh.raw, shifted: sh.shifted, kind, title, sub, noShift: !!noShift });
    };
    add(15, 'bayar', 'PPh Pasal 21/26', 'Setor masa ' + prevTxt);
    add(15, 'bayar', 'PPh Unifikasi', 'Setor masa ' + prevTxt + ' (Ps 4(2), 15, 22, 23/26)');
    add(15, 'bayar', 'PPh Pasal 25', 'Bayar angsuran bulanan');
    add(15, 'bayar', 'PPh Final PP 55 (UMKM)', 'Setor masa ' + prevTxt);
    add(20, 'upload', 'Faktur Pajak', 'Batas akhir upload faktur pajak masa ' + prevTxt, true);
    add(20, 'lapor', 'SPT Masa PPh 21/26', 'Lapor masa ' + prevTxt);
    add(20, 'lapor', 'SPT Masa PPh Unifikasi', 'Lapor masa ' + prevTxt);
    add('end', 'bayar', 'PPN', 'Setor masa ' + prevTxt + ' (sebelum SPT Masa PPN dilaporkan)');
    add('end', 'lapor', 'SPT Masa PPN', 'Lapor masa ' + prevTxt);
    if (month === 3) add(31, 'lapor', 'SPT Tahunan PPh Orang Pribadi', `Lapor tahun pajak ${year - 1} (PPh Pasal 29 dibayar sebelum lapor)`);
    if (month === 4) add(30, 'lapor', 'SPT Tahunan PPh Badan', `Lapor tahun pajak ${year - 1} (PPh Pasal 29 dibayar sebelum lapor)`);
    if (year === 2026 && month === 12) add(31, 'psa', 'Pengurangan Sanksi Administrasi (PSA) 100%', 'Batas akhir pengurangan sanksi 100% (mulai 8 Okt 2026)', true);
    if (year === 2027 && month === 3) add(31, 'psa', 'Pengurangan Sanksi Administrasi (PSA) 50%', 'Batas akhir pengurangan sanksi 50% (1 Jan–31 Mar 2027)', true);
    if (year === 2027 && month === 6) add(30, 'psa', 'Pengurangan Sanksi Administrasi (PSA) 25%', 'Batas akhir pengurangan sanksi 25% (1 Apr–30 Jun 2027)', true);
    const ord = { bayar: 0, upload: 1, lapor: 2, psa: 3 };
    return ev.sort((a, b) => a.due - b.due || ord[a.kind] - ord[b.kind]);
  }

  // ==================== 2. KALKULATOR PAJAK CEPAT ====================
  function calcPpnQuick(input) {
    const kode = String(input.kode || '04').padStart(2, '0');
    const hargaJual = Math.max(0, numVal(input.hargaJual));
    const potongan = Math.min(hargaJual, Math.max(0, numVal(input.potongan)));
    const ppnbmRate = Math.max(0, numVal(input.ppnbmRate));
    const dpp = r2(hargaJual - potongan);
    let dppNilaiLain = 0;
    let tarif = PARAMS.PPN_RATE_DEFAULT;
    let basisPpn = dpp;
    let keterangan = 'Tarif umum 12% atas DPP penuh.';

    if (kode === '04') {
      dppNilaiLain = r2(dpp * PARAMS.DPP_NILAI_LAIN_RATIO);
      tarif = PARAMS.PPN_RATE_DEFAULT;
      basisPpn = dppNilaiLain;
      keterangan = 'PMK 131/2024: DPP Nilai Lain = 11/12 × Harga Jual, dikali tarif 12% (efektif 11%).';
    } else if (kode === '05') {
      tarif = PARAMS.PPN_RATE_05;
      basisPpn = dpp;
      keterangan = 'Besaran tertentu (kode 05): tarif efektif 1,2%.';
    } else if (kode === '07' || kode === '08') {
      dppNilaiLain = input.useOtherBase ? r2(dpp * PARAMS.DPP_NILAI_LAIN_RATIO) : 0;
      basisPpn = dppNilaiLain || dpp;
      keterangan = kode === '07'
        ? 'PPN tidak dipungut / ditanggung pemerintah (faktur Masukan kode 07 hanya boleh uncredit).'
        : 'PPN dibebaskan (faktur Masukan kode 08 hanya boleh uncredit).';
    }
    const ppn = rnd0(basisPpn * tarif);
    const ppnbm = rnd0(dpp * (ppnbmRate / 100));
    const effectiveRate = dpp > 0 ? r4(ppn / dpp) : 0;
    const netto = (kode === '07' || kode === '08') ? r2(dpp + ppnbm) : r2(dpp + ppn + ppnbm);
    const creditRule = PARAMS.KODE_HANYA_UNCREDIT.includes(kode) ? 'Hanya Uncredit' : 'Dapat Dikreditkan';
    return { kode, kodeNama: kodeLabel(kode), hargaJual, potongan, dpp, dppNilaiLain, tarif, ppn, ppnbm, effectiveRate, netto, creditRule, keterangan };
  }

  function calcPphQuick(input) {
    const dpp = Math.max(0, numVal(input.dpp));
    const ratePct = Math.max(0, numVal(input.ratePct));
    const mode = input.mode || 'fromRate';
    if (mode === 'fromPph') {
      const pph = Math.max(0, numVal(input.pph));
      const effRate = dpp > 0 ? r4(pph / dpp) : 0;
      return { dpp, rate: effRate, ratePct: r2(effRate * 100), pph: rnd0(pph), netReceived: r2(dpp - pph) };
    }
    const rate = ratePct / 100;
    const pph = rnd0(dpp * rate);
    return { dpp, rate: r4(rate), ratePct, pph, netReceived: r2(dpp - pph) };
  }

  // ==================== 3. SPT MASA & DENDA ====================
  function revOf(it) {
    const m = /\/(\d+)\s*$/.exec(String((it && it.ReturnSheetNumber) || ''));
    if (m) return Number(m[1]);
    const a = /amend\w*\s*(\d+)/i.exec(String((it && it.ReturnSheetModel) || ''));
    return a ? Number(a[1]) : 0;
  }
  const isBadSpt = (it) => /reject|cancel|delete|batal|tolak/i.test(String((it && it.ReturnSheetStatusCode) || ''));
  const DATE_FIELDS = ['SubmitTimestamp', 'SubmitDate', 'SubmissionDate', 'SubmittedDate', 'ReportDate', 'LastUpdatedDate'];

  function toDay(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number' || /^\d{9,}$/.test(String(v))) {
      let n = Number(v); if (!(n > 0)) return null; if (n < 1e11) n *= 1000;
      const d = new Date(n); return utc(d.getFullYear(), d.getMonth() + 1, d.getDate());
    }
    const s = String(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) {
      if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
        const t = Date.parse(s);
        if (!isNaN(t)) { const d = new Date(t); return utc(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
      }
      return utc(+m[1], +m[2], +m[3]);
    }
    const m2 = /^(\d{2})[\/-](\d{2})[\/-](\d{4})/.exec(s);
    return m2 ? utc(+m2[3], +m2[2], +m2[1]) : null;
  }

  function reportDay(it) {
    for (const f of DATE_FIELDS) { const t = toDay(it[f]); if (t !== null) return { t, field: f }; }
    return { t: null, field: '' };
  }

  // Kerjaan Bulanan: ALWAYS evaluates all 3 SPT types for last month
  function analyzeMonthly(items, today) {
    const good = (items || []).filter((it) => it && !isBadSpt(it));
    const todayUTC = utc(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const masa = targetMasa(today);
    const dueYear = masa.month === 12 ? masa.year + 1 : masa.year;
    const rows = [], fieldsUsed = new Set();
    const order = ['ICT_WIT', 'VAT_VAT', 'ICT_WT'].map((c) => PARAMS.SPT_TYPES.find((t) => t.code === c));

    for (const T of order) {
      const ofType = good.filter((it) => it.TaxTypeCode === T.code);
      const cand = ofType.filter((it) => { const p = periodOf(it); return p && p.year === masa.year && p.month === masa.month; });
      const pay = payDeadline(T.kind, masa.year, masa.month);
      const rep = reportDeadline(T.kind, masa.year, masa.month);
      const row = {
        type: T, pay, rep, payCd: countdown(pay.due, todayUTC), repCd: countdown(rep.due, todayUTC),
        status: '', reportT: null, number: '', maxRev: 0, lateDays: 0, note: []
      };
      if (!ofType.length) row.note.push('Belum ada riwayat SPT jenis ini di data (mungkin bukan kewajiban Anda).');
      if (!cand.length) {
        const over = daysBetween(todayUTC, rep.due);
        row.status = over > 0 ? 'Belum lapor (lewat jatuh tempo)' : 'Belum lapor (belum jatuh tempo)';
        row.lateDays = over > 0 ? over : 0;
      } else {
        row.maxRev = Math.max(...cand.map(revOf));
        const normals = cand.filter((it) => revOf(it) === 0);
        const pool = normals.length ? normals : cand;
        if (!normals.length) row.note.push('SPT Normal tidak terbaca; dipakai versi paling awal.');
        const dated = pool.map((it) => ({ it, d: reportDay(it) })).filter((x) => x.d.t !== null).sort((a, b) => a.d.t - b.d.t);
        const pick = dated.length ? dated[0] : { it: pool[0], d: { t: null, field: '' } };
        row.number = String(pick.it.ReturnSheetNumber || '');
        if (pick.d.t === null) {
          row.status = 'Sudah lapor (tanggal lapor tidak terbaca)';
        } else {
          fieldsUsed.add(pick.d.field);
          row.reportT = pick.d.t;
          const late = daysBetween(pick.d.t, rep.due);
          if (late > 0) { row.status = 'Sudah lapor - telat'; row.lateDays = late; }
          else row.status = 'Sudah lapor - tepat waktu';
        }
      }
      if (rep.shifted) row.note.push(`Batas lapor asli ${fmtDate(rep.raw)} (${dayName(rep.raw)}) libur -> mundur ke ${dayName(rep.due)} ${fmtDate(rep.due)}.`);
      rows.push(row);
    }
    return { masa, rows, fieldsUsed: [...fieldsUsed], todayUTC, yearWarning: dueYear > PARAMS.MAX_HOL_YEAR ? dueYear : 0 };
  }

  function analyzeSpt(items, year, today, opts) {
    opts = opts || {};
    const yNum = Number(year);
    const good = (items || []).filter((it) => it && !isBadSpt(it));
    const todayUTC = utc(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const curY = today.getFullYear(), curM = today.getMonth() + 1;
    const lastMonth = yNum < curY ? 12 : (yNum === curY ? curM - 1 : 0);
    const rows = [], typesWithoutData = [], fieldsUsed = new Set();

    for (const T of PARAMS.SPT_TYPES) {
      const ofType = good.filter((it) => it.TaxTypeCode === T.code);
      if (!ofType.length && !opts.includeEmptyTypes) { typesWithoutData.push(T.label); continue; }
      for (let month = 1; month <= lastMonth; month++) {
        const cand = ofType.filter((it) => { const p = periodOf(it); return p && p.year === yNum && p.month === month; });
        const dl = reportDeadline(T.kind, yNum, month);
        const row = {
          type: T, month, year: yNum, deadline: dl, status: '', reportT: null,
          number: '', maxRev: 0, late: null, denda: 0, note: ''
        };
        if (dl.shifted) row.note = `Batas asli ${fmtDate(dl.raw)} libur -> mundur ke ${fmtDate(dl.due)}.`;
        if (!cand.length) {
          const over = daysBetween(todayUTC, dl.due);
          if (over > 0) { row.status = 'Belum lapor (lewat jatuh tempo)'; row.late = over; row.denda = T.denda; }
          else { row.status = 'Belum lapor (belum jatuh tempo)'; row.late = over; }
        } else {
          row.maxRev = Math.max(...cand.map(revOf));
          const normals = cand.filter((it) => revOf(it) === 0);
          const pool = normals.length ? normals : cand;
          if (!normals.length) row.note = (row.note ? row.note + ' ' : '') + 'SPT Normal tidak terbaca; dipakai versi paling awal.';
          const dated = pool.map((it) => ({ it, d: reportDay(it) })).filter((x) => x.d.t !== null).sort((a, b) => a.d.t - b.d.t);
          const pick = dated.length ? dated[0] : { it: pool[0], d: { t: null, field: '' } };
          row.number = String(pick.it.ReturnSheetNumber || '');
          if (pick.d.t === null) {
            row.status = 'Sudah lapor (tanggal lapor tidak terbaca)';
          } else {
            fieldsUsed.add(pick.d.field);
            row.reportT = pick.d.t;
            const late = daysBetween(pick.d.t, dl.due);
            if (late > 0) { row.status = 'Sudah lapor - telat'; row.late = late; row.denda = T.denda; }
            else { row.status = 'Sudah lapor - tepat waktu'; row.late = 0; }
          }
        }
        rows.push(row);
      }
    }
    const maxDueYear = lastMonth === 12 ? yNum + 1 : yNum;
    return { rows, typesWithoutData, fieldsUsed: [...fieldsUsed], lastMonth, todayUTC, yearWarning: maxDueYear > PARAMS.MAX_HOL_YEAR ? maxDueYear : 0 };
  }

  // ==================== 4. FAKTUR PAJAK & PRO RATA ====================
  function tarifPpn(it, noFaktur) {
    const v = Number(it.VATRate != null ? it.VATRate : (it.TaxRate != null ? it.TaxRate : it.PPNRate));
    if (v > 0) return v > 1 ? v / 100 : v;
    return String(noFaktur || '').substring(0, 2) === '05' ? PARAMS.PPN_RATE_05 : PARAMS.PPN_RATE_DEFAULT;
  }

  function allocate(target, weights) {
    const n = weights.length;
    if (!n) return [];
    const scale = Number.isInteger(target) ? 1 : 100;
    const T = Math.round(target * scale);
    let W = weights.reduce((a, x) => a + x, 0);
    const w = W > 0 ? weights : weights.map(() => 1);
    W = W > 0 ? W : n;
    const out = w.map((x) => Math.round((T * x) / W));
    const diff = T - out.reduce((a, x) => a + x, 0);
    if (diff) out[w.indexOf(Math.max(...w))] += diff;
    return out.map((x) => x / scale);
  }

  function prorata(rows, adj) {
    const wDpp = rows.map((d) => Math.max(0, d.dppPokok || 0));
    const pick = (key) => { const w = rows.map((d) => Math.max(0, d[key] || 0)); return w.some((x) => x > 0) ? w : wDpp; };
    const dpp = allocate(adj.dpp, wDpp);
    const lain = allocate(adj.lain, pick('dppLain'));
    const ppn = allocate(adj.ppn, pick('ppn'));
    if (adj.ppnbm != null && rows.some((d) => d.ppnbm)) {
      const bm = allocate(adj.ppnbm, rows.map((d) => Math.max(0, d.ppnbm || 0)));
      rows.forEach((d, i) => { d.ppnbm = bm[i]; });
    }
    rows.forEach((d, i) => {
      d.dppPokok = dpp[i];
      d.dppLain = lain[i];
      d.ppn = ppn[i];
      d.dpp = d.otherCheck ? lain[i] : dpp[i];
      d.netto = r2(dpp[i] + ppn[i]);
    });
  }

  function ppnRekap(sum, tabel) {
    const r = rnd0(sum);
    return tabel != null && Math.abs(r - rnd0(tabel)) <= PARAMS.RECONCILE_TOLERANCE_RP ? rnd0(tabel) : r;
  }

  const KEY_KODE = [['Code', 'ItemCode', 'GoodsCode', 'GoodsServicesCode', 'ProductCode'], /^(item|goods|product|goodsservices?)_?code$/i];
  const KEY_STLG = [['STLG', 'STLGAmount', 'PPnBM', 'LuxuryGoodsTax'], /^(stlg|ppnbm|luxury\w*tax)(amount|value)?$/i];
  const KEY_DOK = [['SupportingDocument', 'SupportingDocumentNumber', 'CustomDocument', 'CustomDocumentNumber', 'CustomDoc', 'AdditionalDocument'], /(supporting|custom|additional)_?doc(ument)?(number|no)?$|pendukung/i];
  const KEY_JENIS_ITEM = /^(opt|type|(item|goods_?(or_?)?services?|goods)_?(type|opt|option|category|kind))(code)?$/i;
  const findKey = (o, spec) => spec[0].find((k) => o && Object.prototype.hasOwnProperty.call(o, k)) || Object.keys(o || {}).find((k) => spec[1].test(k)) || null;
  const teksOf = (v) => (v == null || typeof v === 'boolean' ? '' : Array.isArray(v) ? v.map(teksOf).filter(Boolean).join(', ')
    : typeof v === 'object' ? teksOf(v.DocumentNumber || v.Number || v.Name || v.Value || v.Description) : String(v).trim());

  function barangJasa(it) {
    const baca = (v, kodeAB) => {
      const t = String(v && typeof v === 'object' ? (v.Code || v.Value || v.Name || '') : v == null ? '' : v).trim().toUpperCase();
      if (/^(GOODS?|BARANG)$/.test(t) || (kodeAB && /^(A|.*_GOODS?)$/.test(t))) return 'Barang';
      if (/^(SERVICES?|JASA)$/.test(t) || (kodeAB && /^(B|.*_SERVICES?)$/.test(t))) return 'Jasa';
      return '';
    };
    const keys = Object.keys(it || {});
    for (const k of keys) if (KEY_JENIS_ITEM.test(k)) { const r = baca(it[k], true); if (r) return r; }
    for (const k of keys) if (/^is_?services?$/i.test(k) && typeof it[k] === 'boolean') return it[k] ? 'Jasa' : 'Barang';
    for (const k of keys) if (!/name|nama|desc/i.test(k)) { const r = baca(it[k], false); if (r) return r; }
    return '';
  }

  const SPT_FIELD_FIRST = ['IsReported', 'Reported', 'ReportStatus', 'ReportedStatus', 'ReportingStatus', 'SPTStatus', 'ReturnSheetStatus', 'ReturnSheetNumber', 'ReturnSheetIdentifier', 'ReturnSheetRecordIdentifier', 'ReturnSheetId'];
  const STATUS_FIELDS = ['TaxInvoiceStatus', 'InvoiceStatus', 'InputInvoiceStatus', 'BuyerStatus', 'SDInvoiceStatus'];
  const ZERO_GUID = /^0{8}-0{4}-0{4}-0{4}-0{12}$/;

  function isReportedVal(v) {
    if (v == null) return false;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    const t = String(v).trim().toUpperCase();
    if (!t || /^(FALSE|0|N|NO|-|NULL|NONE|N\/A|NA|UNDEFINED)$/.test(t) || ZERO_GUID.test(t)) return false;
    if (/(NOT|UN|BELUM|TIDAK).?(REPORT|LAPOR|SUBMIT)/.test(t)) return false;
    return true;
  }

  function detectSptField(list, isIn) {
    const sample = (list || []).slice(0, 500), keys = new Set();
    sample.forEach((it) => Object.keys(it || {}).forEach((k) => keys.add(k)));
    const all = [...keys];
    const isYNv = (v) => typeof v === 'boolean' || /^(YES|NO|Y|N|TRUE|FALSE)$/i.test(String(v == null ? '' : v).trim());
    const stat = (k) => {
      let yes = 0, no = 0, yn = 0;
      for (const it of list) { if (isYNv(it[k])) yn++; if (isReportedVal(it[k])) yes++; else no++; }
      return { key: k, yes, no, yn: yn > 0 && yn >= list.length * 0.9 };
    };
    const nameHit = (k) => /report|lapor/i.test(k) && !/^(Period|Year)/i.test(k);
    const cands = all.filter((k) => nameHit(k) || SPT_FIELD_FIRST.includes(k) || stat(k).yn).map(stat);
    const score = (c) => {
      let n = 0;
      if (c.yn) n += 4;
      if (nameHit(c.key)) n += 5;
      if (isIn ? !/seller|buyer|penjual|pembeli/i.test(c.key) : /seller|penjual/i.test(c.key)) n += 3;
      if (c.yes && c.no) n += 1;
      return n;
    };
    cands.sort((x, y) => score(y) - score(x));
    if (cands.length) {
      const c = cands[0], k = c.key;
      return Object.assign({ test: (it) => isReportedVal(it[k]), cands }, c);
    }
    const rp = (v) => /report|lapor/i.test(String(v || '')) && !/(not|un|belum).?(report|lapor)/i.test(String(v || ''));
    for (const k of STATUS_FIELDS) {
      if (keys.has(k) && sample.some((it) => rp(it[k]))) {
        return { key: k, test: (it) => rp(it[k]), yn: true, yes: list.filter((it) => rp(it[k])).length, no: list.filter((it) => !rp(it[k])).length, cands: [] };
      }
    }
    return { keys: all, test: null };
  }

  function buildFakturRows(payload, listItem, noUrut) {
    const p = payload || {};
    let f = p.FormDataObj;
    if (!f && p.FormData) { try { f = JSON.parse(p.FormData); } catch (e) {} }
    f = f || {};
    const td = f.TransactionDocumentData || {}, by = f.BuyerInformationData || {};
    const det = f.TransactionDetailsData || {}, items = det.Rows || [], foot = det.FooterRow || {};
    const noFaktur = p.TaxInvoiceNumber || td.TaxInvoiceNumber || (listItem && listItem.TaxInvoiceNumber) || '-';
    const namaPembeli = by.BuyerTaxpayerNameInClear || (listItem && (listItem.BuyerTaxpayerNameClear || listItem.BuyerName)) || p.BuyerTaxpayerNameClear || p.BuyerName || '-';
    const useOther = items.some((i) => i.OtherTaxBaseCheck);
    const catat = [];
    if (p.InvoiceStatus && p.InvoiceStatus !== 'APPROVED') catat.push('Status: ' + p.InvoiceStatus);
    const sumField = (k) => r2(items.reduce((a, i) => a + (Number(i[k]) || 0), 0));
    if (items.length && foot.VATTotal != null && Math.abs(sumField('VAT') - foot.VATTotal) > PARAMS.RECONCILE_TOLERANCE_RP) {
      catat.push(`Total PPN item (${sumField('VAT')}) beda dari footer (${foot.VATTotal})`);
    }
    if (items.length && foot.TotalPrice != null && Math.abs(sumField('TotalPrice') - foot.TotalPrice) > PARAMS.RECONCILE_TOLERANCE_RP) {
      catat.push(`Total harga item (${sumField('TotalPrice')}) beda dari footer (${foot.TotalPrice})`);
    }
    const jenisDp = td.DownPayment === true ? 'Uang Muka' : td.RestOfPayment === true ? 'Pelunasan' : '';
    const adj = jenisDp && numOrNull(foot.TaxBase) != null && numOrNull(foot.VAT) != null
      ? { dpp: numOrNull(foot.TaxBase), lain: numOrNull(foot.OtherTaxBase) || 0, ppn: numOrNull(foot.VAT) } : null;
    if (adj) {
      const kBm = findKey(foot, KEY_STLG);
      if (kBm && numOrNull(foot[kBm]) != null) adj.ppnbm = numOrNull(foot[kBm]);
    }
    const dokSrc = [td, f, p, listItem || {}].map((o) => [o, findKey(o, KEY_DOK)]).filter((x) => x[1]);
    const dokumen = dokSrc.map(([o, k]) => teksOf(o[k])).find(Boolean) || '';
    const ppnList = numOrNull((listItem && listItem.VAT != null) ? listItem.VAT : p.VAT);

    const base = {
      noUrut, noFaktur, kodeTransaksi: String(noFaktur).substring(0, 2) || '-',
      tglFaktur: fmtTglIso(p.TaxInvoiceDate || td.InvoiceDate || (listItem && listItem.TaxInvoiceDate)),
      tglRaw: String(p.TaxInvoiceDate || td.InvoiceDate || (listItem && listItem.TaxInvoiceDate) || '').slice(0, 10),
      namaPenjual: p.SellerName || p.SellerTaxpayerName || (listItem && listItem.SellerTaxpayerName) || '-',
      npwpPenjual: p.SellerTIN || (listItem && listItem.SellerTIN) || '-',
      namaPembeli, npwpPembeli: by.BuyerTIN || p.BuyerTIN || (listItem && listItem.BuyerTIN) || '-',
      referensi: td.Reference || (listItem && listItem.Reference) || p.Reference || '-',
      status: (listItem && listItem.TaxInvoiceStatus) || p.TaxInvoiceStatus || p.BuyerStatus || p.InvoiceStatus || '-',
      statusBuyer: (listItem && (listItem.BuyerStatus || listItem.TaxInvoiceStatus)) || p.BuyerStatus || p.TaxInvoiceStatus || '-',
      masaPajak: masaName((listItem && listItem.TaxInvoicePeriod) || p.TaxInvoicePeriod || td.Period),
      tahun: (listItem && listItem.TaxInvoiceYear) || p.TaxInvoiceYear || td.Year || '',
      masaKredit: masaName((listItem && listItem.PeriodCredit) || p.PeriodCredit || td.PeriodCredit),
      tahunKredit: (listItem && listItem.YearCredit) || p.YearCredit || td.YearCredit || '',
      dokumen, jenis: jenisDp, adj, ppnList, catatan: catat.join('; '), _raw: listItem || p
    };

    if (!items.length) {
      const dppPokok = r2(p.TaxBase || 0);
      const dppLain = r2(p.OtherTaxBase || 0);
      const ppn = r2(p.VAT || 0);
      const sk = findKey(p, KEY_STLG);
      const ppnbm = sk ? numVal(p[sk]) : 0;
      return [Object.assign({}, base, {
        no: 1, namaBarang: '(Ringkasan Daftar)', kodeBarang: '', jenisItem: '',
        harga: dppPokok, qty: 1, satuan: '-', gross: dppPokok, potongan: 0,
        dppPokok, dppLain, dpp: useOther || dppLain ? dppLain : dppPokok, ppn, ppnbm,
        tarif: tarifPpn(p, noFaktur), netto: r2(dppPokok + ppn)
      })];
    }

    const outRows = items.map((it, idx) => {
      const potongan = numVal(it.Discount), gross = numVal(it.TotalPrice);
      const taxBase = it.TaxBase != null ? numVal(it.TaxBase) : gross - potongan;
      const dpp = r2(it.OtherTaxBaseCheck ? numVal(it.OtherTaxBase) : taxBase);
      const ppn = numVal(it.VAT);
      const kk = findKey(it, KEY_KODE), sk = findKey(it, KEY_STLG);
      return Object.assign({}, base, {
        no: idx + 1, namaBarang: it.Name || '-', jenisItem: barangJasa(it),
        kodeBarang: kk ? teksOf(it[kk]) : '', ppnbm: sk ? numVal(it[sk]) : 0,
        harga: numVal(it.UnitPrice), qty: numVal(it.Quantity), satuan: PARAMS.UNIT_MAP[it.Unit] || it.Unit || '-',
        gross, potongan, dpp, ppn, netto: r2(taxBase + ppn),
        dppPokok: r2(taxBase), dppLain: it.OtherTaxBase != null ? r2(it.OtherTaxBase) : 0,
        tarif: tarifPpn(it, noFaktur), otherCheck: !!it.OtherTaxBaseCheck
      });
    });

    if (adj) prorata(outRows, adj);

    // Cross-check detail VAT sum vs list VAT when not Uang Muka/Pelunasan
    if (!jenisDp && ppnList != null) {
      const vatSum = r2(outRows.reduce((a, x) => a + (x.ppn || 0), 0));
      if (Math.abs(vatSum - ppnList) > PARAMS.RECONCILE_TOLERANCE_RP) {
        const w = `PPN rincian (${vatSum}) beda dari daftar (${ppnList})`;
        outRows[0].catatan = [outRows[0].catatan, w].filter(Boolean).join('; ');
      }
    }
    return outRows;
  }

  function summarizeFaktur(rows) {
    const m = new Map();
    for (const d of rows) {
      if (!m.has(d.noUrut)) {
        m.set(d.noUrut, {
          noUrut: d.noUrut, noFaktur: d.noFaktur, kode: d.kodeTransaksi, tgl: d.tglFaktur, tglRaw: d.tglRaw,
          penjual: d.namaPenjual, npwpPenjual: d.npwpPenjual, pembeli: d.namaPembeli, npwp: d.npwpPembeli,
          item: 0, gross: 0, pot: 0, dpp: 0, dppPokok: 0, dppLain: 0, tarif: d.tarif, ppn: 0, netto: 0,
          ref: d.referensi, status: d.status, statusBuyer: d.statusBuyer, masa: d.masaPajak, tahun: d.tahun,
          masaKredit: d.masaKredit, tahunKredit: d.tahunKredit, cat: d.catatan, ppnList: d.ppnList,
          jenis: d.jenis || '', adj: d.adj || null, ppnbm: 0, dok: d.dokumen || '', _raw: d._raw
        });
      }
      const g = m.get(d.noUrut);
      g.item++; g.gross += d.gross; g.pot += d.potongan; g.dpp += d.dpp;
      g.dppPokok += (d.dppPokok || 0); g.dppLain += (d.dppLain || 0);
      g.ppn += d.ppn; g.netto += d.netto; g.ppnbm += d.ppnbm || 0;
    }
    return [...m.values()].map((g) => {
      const o = Object.assign(g, {
        gross: r2(g.gross), pot: r2(g.pot), dpp: r2(g.dpp), dppPokok: r2(g.dppPokok),
        dppLain: r2(g.dppLain), ppn: ppnRekap(g.ppn, g.ppnList), netto: r2(g.netto), ppnbm: r2(g.ppnbm)
      });
      if (g.adj) {
        o.dppPokok = r2(g.adj.dpp);
        o.dppLain = r2(g.adj.lain);
        o.ppn = rnd0(g.adj.ppn);
        if (g.adj.ppnbm != null) o.ppnbm = r2(g.adj.ppnbm);
      }
      return o;
    });
  }

  function barangRows(rows) {
    const m = new Map();
    for (const d of rows) {
      const nama = d.namaBarang == null ? '' : String(d.namaBarang);
      if (nama === 'Tidak ada item') continue;
      const k = nama.toLowerCase();
      if (!m.has(k)) m.set(k, { nama, kode: new Set(), tipe: new Set(), gross: 0, potongan: 0, dppPokok: 0, dppLain: 0, ppn: 0, ppnbm: 0 });
      const g = m.get(k);
      g.gross += numVal(d.gross); g.potongan += numVal(d.potongan); g.dppPokok += numVal(d.dppPokok);
      g.dppLain += numVal(d.dppLain); g.ppn += numVal(d.ppn); g.ppnbm += numVal(d.ppnbm);
      if (d.kodeBarang) g.kode.add(d.kodeBarang);
      if (d.jenisItem) g.tipe.add(d.jenisItem);
    }
    return [...m.values()].map((g) => Object.assign(g, {
      gross: r2(g.gross), potongan: r2(g.potongan), dppPokok: r2(g.dppPokok), dppLain: r2(g.dppLain),
      ppn: r2(g.ppn), ppnbm: r2(g.ppnbm), kode: [...g.kode].join(', '), tipe: [...g.tipe].join(', ')
    })).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
  }

  function processFaktur(rawItems, opts) {
    opts = opts || {};
    const kind = opts.kind === 'inputinvoice' ? 'inputinvoice' : 'outputinvoice';
    const isIn = kind === 'inputinvoice';
    const filterMode = opts.filterMode || 'all';
    const skipCancelled = opts.skipCancelled !== false;
    const skipInputAmendCancel = opts.skipInputAmendCancel !== false;

    const isCancelledInv = (it) => /cancel|batal|replace|diganti|reject|tolak/i.test(String(it.TaxInvoiceStatus || it.InvoiceStatus || ''));
    const buyerOut = (it) => /amend|cancel/i.test(String(it.BuyerStatus || it.TaxInvoiceStatus || ''));

    let list = (rawItems || []).slice();
    let skippedBuyer = 0;
    if (isIn && skipInputAmendCancel) {
      const keep = list.filter((it) => !buyerOut(it));
      skippedBuyer = list.length - keep.length;
      list = keep;
    }
    // Sort by date ascending then TaxInvoiceNumber
    list.sort((x, y) => String(x.TaxInvoiceDate || x.InvoiceDate || '').slice(0, 10).localeCompare(String(y.TaxInvoiceDate || y.InvoiceDate || '').slice(0, 10))
      || String(x.TaxInvoiceNumber || '').localeCompare(String(y.TaxInvoiceNumber || '')));

    const sptDet = detectSptField(list, isIn);
    let filteredList = list;
    if (filterMode === 'dup') {
      const pool = skipCancelled ? list.filter((it) => !isCancelledInv(it)) : list;
      const groups = new Map();
      for (const it of pool) {
        const ref = normRef(it.Reference || (it.FormDataObj && it.FormDataObj.TransactionDocumentData && it.FormDataObj.TransactionDocumentData.Reference));
        if (emptyRef(ref)) continue;
        if (!groups.has(ref)) groups.set(ref, []);
        groups.get(ref).push(it);
      }
      const hit = [...groups.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => (b[1].length - a[1].length) || a[0].localeCompare(b[0]));
      filteredList = hit.flatMap(([, arr]) => arr);
    } else if (filterMode === 'unreported') {
      const pool = skipCancelled ? list.filter((it) => !isCancelledInv(it)) : list;
      if (sptDet.test) filteredList = pool.filter((it) => !sptDet.test(it));
      else filteredList = pool.filter((it) => !isReportedVal(it.IsReported));
    }

    const itemRows = filteredList.flatMap((p, idx) => buildFakturRows(p, p, idx + 1));
    const summary = summarizeFaktur(itemRows);
    const barang = barangRows(itemRows);
    return { kind, isIn, itemRows, summary, barang, skippedBuyer, sptField: sptDet.key || null, totalInput: rawItems.length };
  }

  // ==================== 5. DOKUMEN LAIN PAJAK MASUKAN ====================
  const DOC_MAP = [
    ['Nama Penjual', ['SellerTaxpayerName', 'SellerTaxpayerNameClear'], /seller.*name/i, 'str'],
    ['NPWP Penjual', ['SellerTIN'], /seller.*(tin|npwp)/i, 'str'],
    ['Jenis Transaksi', ['TransactionType'], /transactiontype/i, 'jenis'],
    ['No Dokumen', ['DocumentNumber'], /document.*number/i, 'str'],
    ['Kode Dokumen', ['Description'], /^description$/i, 'ket'],
    ['Tanggal Dokumen', ['DocumentDate'], /document.*date/i, 'date'],
    ['Masa Pajak', ['Period'], /^period$/i, 'masa'],
    ['Tahun', ['Year'], /^year$/i, 'year'],
    ['Status Dokumen', ['BuyerStatus', 'SDInvoiceStatus'], /buyerstatus/i, 'str'],
    ['Masa Pajak Pengkreditkan', ['PeriodCredit'], /period.*credit/i, 'masa'],
    ['Tahun Pajak Pengkreditan', ['YearCredit'], /year.*credit/i, 'year'],
    ['DPP', [], null, 'calc'],
    ['DPP Nilai Lain', ['TaxBase'], /^taxbase$/i, 'dpp'],
    ['Tarif PPN', [], null, 'calc'],
    ['PPN', ['VAT'], /^vat$/i, 'num']
  ];

  function docResolveKeys(items) {
    const keys = new Set();
    for (const it of items) Object.keys(it || {}).forEach((k) => keys.add(k));
    const lower = new Map([...keys].map((k) => [k.toLowerCase(), k]));
    const used = new Set();
    return DOC_MAP.map(([, names, rx]) => {
      let key = null;
      for (const n of names) { const k = lower.get(n.toLowerCase()); if (k) { key = k; break; } }
      if (!key && rx) { const k = [...keys].find((x) => !used.has(x) && rx.test(x)); if (k) key = k; }
      if (key) used.add(key);
      return key;
    });
  }

  function docCell(kind, v, item) {
    if (kind === 'num') return v == null || v === '' ? 0 : (Number(v) || 0);
    if (kind === 'dpp') {
      const o = Number(item.OtherTaxBase), t = Number(item.TaxBase);
      return item.OtherTaxBase != null && !isNaN(o) && o !== 0 ? o : (isNaN(t) ? 0 : t);
    }
    if (v == null) return '';
    if (kind === 'jenis') return PARAMS.JENIS_DOK_LAIN[v] || String(v);
    if (kind === 'ket') return String(v).replace(/Other Tax Base/i, 'DPP Nilai Lain');
    if (kind === 'date') return String(v).replace(/(Z|[+-]\d\d:\d\d)$/, '');
    if (kind === 'masa') { const n = masaNo(v); return n ? BULAN[n - 1] : String(v); }
    return String(v);
  }

  function processDocLain(rawItems, opts) {
    opts = opts || {};
    const filterMode = opts.filterMode || 'all';
    const skipCancelled = opts.skipCancelled !== false;
    const rate04 = opts.rate04 > 0 ? opts.rate04 : PARAMS.DOK_04_EFFECTIVE_RATE;
    const statusOf = (it) => it.BuyerStatus || it.SDInvoiceStatus || it.TaxInvoiceStatus || '';
    const isCancelledDoc = (it) => /cancel|batal|replace|diganti|reject|tolak/i.test(String(statusOf(it)));

    let items = (rawItems || []).slice().sort((x, y) => (masaNo(x.Period) - masaNo(y.Period))
      || String(x.DocumentDate || '').localeCompare(String(y.DocumentDate || ''))
      || String(x.DocumentNumber || '').localeCompare(String(y.DocumentNumber || '')));

    const sptDet = detectSptField(items, true);
    if (filterMode === 'dup') {
      const pool = skipCancelled ? items.filter((it) => !isCancelledDoc(it)) : items;
      const groups = new Map();
      for (const it of pool) {
        const no = normRef(it.DocumentNumber);
        if (emptyRef(no)) continue;
        if (!groups.has(no)) groups.set(no, []);
        groups.get(no).push(it);
      }
      const hit = [...groups.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => (b[1].length - a[1].length) || a[0].localeCompare(b[0]));
      items = hit.flatMap(([, arr]) => arr);
    } else if (filterMode === 'unreported') {
      const pool = skipCancelled ? items.filter((it) => !isCancelledDoc(it)) : items;
      items = sptDet.test ? pool.filter((it) => !sptDet.test(it)) : pool.filter((it) => !isReportedVal(it.IsReported));
    }

    const keys = docResolveKeys(items);
    const colIdx = (h) => DOC_MAP.findIndex((m) => m[0] === h);
    const iKode = colIdx('Kode Dokumen'), iDpp = colIdx('DPP'), iLain = colIdx('DPP Nilai Lain'), iTarif = colIdx('Tarif PPN'), iPpn = colIdx('PPN');

    const rows = items.map((it, n) => {
      const arr = DOC_MAP.map((m, i) => {
        if (m[3] === 'calc') return null;
        if (m[0] === 'DPP Nilai Lain') return docCell('dpp', null, it);
        const key = keys[i];
        return docCell(m[3], key ? it[key] : null, it);
      });
      const kode = String(arr[iKode] || '').trim().toLowerCase();
      const ppn = Number(arr[iPpn]) || 0;
      const lain = Number(arr[iLain]) || 0;
      arr[iDpp] = kode === '04 - dpp nilai lain' ? r2(ppn / rate04) : lain;
      arr[iTarif] = lain ? r4(ppn / lain) : 0;
      return {
        no: n + 1,
        penjual: arr[0] || '-', npwp: arr[1] || '-', jenis: arr[2] || '-', nomor: arr[3] || '-',
        kode: arr[4] || '-', tglIso: arr[5] || '', tgl: fmtTglIso(arr[5]), masa: arr[6] || '',
        tahun: arr[7] || '', status: arr[8] || '-', masaKredit: arr[9] || '', tahunKredit: arr[10] || '',
        dpp: arr[iDpp], dppLain: lain, tarif: arr[iTarif], ppn,
        aoaRow: [n + 1].concat(arr)
      };
    });
    return { rows, sptField: sptDet.key || null, totalInput: rawItems.length };
  }

  // ==================== 6. BUKTI POTONG (BPPU) ====================
  const isAmendBupot = (it) => /amend|pembetulan/i.test(String((it && it.WithholdingSlipsStatus) || ''));
  const isSupersededBupot = (it) => /^\s*amended\s*$/i.test(String((it && it.WithholdingSlipsStatus) || ''));

  function statusOfBupot(it) {
    const s = String((it && it.IncomeTaxStatus) || '').trim();
    if (!s) return '';
    return /tidak|non/i.test(s) ? 'nonfinal' : (/final/i.test(s) ? 'final' : '');
  }

  function tarifOfBupot(it) {
    const t = numVal(it.TaxRate);
    if (t > 0) return t / 100;
    const b = numVal(it.TaxBase);
    return b > 0 ? r4(numVal(it.IncomeTax) / b) : 0;
  }

  function buildRefMap(payload) {
    const map = new Map();
    for (const x of (Array.isArray(payload) ? payload : [])) {
      try {
        let pd = {}; try { pd = JSON.parse(x.ParameterData || '{}') || {}; } catch (e) {}
        let loc = []; try { loc = JSON.parse(x.Localization || '[]') || []; } catch (e) {}
        const id = loc.find((l) => /^id/i.test(l.AppLanguageId || ''));
        const code = pd.TaxObjectCode || (id && id.CodeName) || (loc[0] && loc[0].CodeName);
        if (!code) continue;
        const prev = map.get(code) || {};
        const val = { nama: (id && id.CodeDescription) || prev.nama || x.CodeDescription || '', status: pd.IncomeTaxStatus || prev.status || '', kode: code };
        map.set(code, val);
        const lg = x.Code !== undefined && x.Code !== null ? String(x.Code).trim() : '';
        if (/^\d+$/.test(lg) && lg !== code) map.set(lg, val);
      } catch (e) {}
    }
    return map;
  }

  function processBupot(rawItems, opts) {
    opts = opts || {};
    const issued = !!opts.issued;
    const statusFilter = opts.status || 'all';
    const amendMode = opts.amendMode || 'skipAllAmend'; // 'skipAllAmend' (Rincian Excel) | 'skipSupersededOnly'
    const refMap = opts.refMap instanceof Map ? opts.refMap : new Map();

    let skippedAmend = 0;
    const mapped = [];
    for (const src of (rawItems || [])) {
      if (!src) continue;
      if (amendMode === 'skipAllAmend' && isAmendBupot(src)) { skippedAmend++; continue; }
      if (amendMode === 'skipSupersededOnly' && isSupersededBupot(src)) { skippedAmend++; continue; }
      const it = Object.assign({}, src);
      const ref = refMap.get(String(it.TaxObjectCode || ''));
      if (ref) {
        it._namaObjek = ref.nama;
        it.TaxObjectCode = ref.kode || it.TaxObjectCode;
        if (!statusOfBupot(it) && ref.status) it.IncomeTaxStatus = ref.status;
      }
      if (statusFilter !== 'all' && statusOfBupot(it) !== statusFilter) continue;
      mapped.push(it);
    }

    const pNik = (it) => (issued ? it.TaxIdentificationNumber : it.EmployerNik) || '';
    const pNama = (it) => (issued ? it.Name : it.EmployerName) || '';
    mapped.sort((a, b) => String(a.WithholdingSlipsDate || '').slice(0, 10).localeCompare(String(b.WithholdingSlipsDate || '').slice(0, 10))
      || String(a.WithholdingSlipsNumber || '').localeCompare(String(b.WithholdingSlipsNumber || ''))
      || String(pNama(a)).localeCompare(String(pNama(b))));

    const rows = mapped.map((it, i) => {
      const p = periodOf(it) || { month: 0, year: 0 };
      return {
        no: i + 1,
        masaBulan: p.month ? BULAN[p.month - 1] : '',
        tahun: p.year || '',
        masaKey: p.year * 100 + p.month,
        masaLabel: p.month ? `${BULAN[p.month - 1]} ${p.year}` : '-',
        nomor: it.WithholdingSlipsNumber || '-',
        tglIso: String(it.WithholdingSlipsDate || ''),
        tgl: fmtTglIso(it.WithholdingSlipsDate),
        status: it.WithholdingSlipsStatus || '-',
        npwp: pNik(it) || '-',
        pihak: pNama(it) || '-',
        pasal: it.TaxArticle || '-',
        kode: it.TaxObjectCode || '-',
        namaObjek: it._namaObjek || '',
        jenis: it.IncomeTaxStatus || '-',
        dpp: numVal(it.TaxBase),
        tarif: tarifOfBupot(it),
        pph: numVal(it.IncomeTax),
        kodeSetoran: it.RevenueCode || '',
        jenisDok: PARAMS.DOKUMEN_DASAR_MAP[it.DocumentType] || it.DocumentType || '',
        nomorDok: it.DocumentNumber || '',
        tglDokIso: String(it.DocumentDate || '')
      };
    });

    const recapGroup = (keyFn, sortFn) => {
      const m = new Map();
      for (const r of rows) {
        const k = keyFn(r), key = JSON.stringify(k);
        if (!m.has(key)) m.set(key, { k, s: sortFn ? sortFn(r) : k, n: 0, dpp: 0, pph: 0 });
        const g = m.get(key); g.n++; g.dpp += r.dpp; g.pph += r.pph;
      }
      return [...m.values()].sort((a, b) => {
        for (let i = 0; i < a.s.length; i++) { if (a.s[i] < b.s[i]) return -1; if (a.s[i] > b.s[i]) return 1; }
        return 0;
      });
    };

    const rekapMasa = recapGroup((r) => [r.masaLabel, r.jenis], (r) => [r.masaKey, r.jenis]);
    const rekapObjek = recapGroup((r) => [r.kode, r.namaObjek, r.jenis]);
    const rekapPihak = recapGroup((r) => [r.npwp, r.pihak, r.jenis]);

    return { rows, issued, skippedAmend, rekapMasa, rekapObjek, rekapPihak };
  }

  // ==================== 7. BPE CONVERTER (PDF-1.4 + HELPER) ====================
  const WID = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const SUB_WINANSI = { '\u2013': '-', '\u2014': '-', '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"', '\u2022': '*', '\u00A0': ' ' };
  const twPdf = (s, size, bold) => {
    let w = 0;
    for (const ch of String(s)) { const c = ch.charCodeAt(0); w += (c >= 32 && c <= 126) ? WID[c - 32] : 556; }
    return (w * size) / 1000 * (bold ? PARAMS.BPE.boldFactor : 1);
  };
  const wrapPdf = (s, size, maxW, bold) => {
    const out = []; let line = '';
    for (const word of String(s).split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + word : word;
      if (line && twPdf(t, size, bold) > maxW) { out.push(line); line = word; } else line = t;
    }
    if (line) out.push(line);
    return out;
  };
  const escPdf = (s) => Array.from(String(s)).map((ch) => SUB_WINANSI[ch] || (ch.charCodeAt(0) <= 255 ? ch : '?')).join('').replace(/([\\()])/g, '\\$1');

  function buildBpePdfBytes(model) {
    if (!model || !Array.isArray(model.rows) || !model.rows.length) {
      throw new Error('Isi tabel BPE tidak ditemukan.');
    }
    const PW = PARAMS.BPE.pdfWidthPt, PH = PARAMS.BPE.pdfHeightPt, X0 = 40, CW = PW - 80, PAD = 16;
    const ops = [];
    const navy = '0.059 0.133 0.239', ink = '0.13 0.13 0.13', grey = '0.33 0.33 0.33';
    const text = (s, x, y, size, font, color) => ops.push(`BT /${font} ${size} Tf ${color || ink} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${escPdf(s)}) Tj ET`);
    const rect = (x, y, w, h, fill, stroke) => ops.push(`${fill ? fill + ' rg ' : ''}${stroke ? stroke + ' RG 0.8 w ' : ''}${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fill && stroke ? 'B' : (fill ? 'f' : 'S')}`);

    let y = PH - 50;
    const cardTop = y;
    const hh = model.org3 ? 66 : 58;
    rect(X0, y - hh, CW, hh, navy);
    text((model.org1 || 'Kementerian Keuangan Republik Indonesia').toUpperCase(), X0 + PAD, y - 22, 8.5, 'F1', '1 1 1');
    text(model.org2 || 'Direktorat Jenderal Pajak', X0 + PAD, y - 38, 12, 'F2', '1 1 1');
    if (model.org3) text(model.org3, X0 + PAD, y - 53, 7, 'F1', '0.92 0.92 0.92');
    y -= hh;

    const th = 32;
    rect(X0, y - th, CW, th, '0.961 0.953 0.918');
    const title = model.title || 'BUKTI PENERIMAAN ELEKTRONIK (BPE)';
    text(title, X0 + (CW - twPdf(title, 11, true)) / 2, y - 20, 11, 'F2', navy);
    y -= th + 12;

    const LX = X0 + PAD, VX = X0 + PAD + 150, VW = CW - PAD * 2 - 150;
    model.rows.forEach((r, i) => {
      if (i === 2 && model.rows.length > 2) y -= 10;
      const lines = wrapPdf(': ' + r.v, 10, VW, r.bold);
      text(r.k, LX, y - 10, 10, 'F1', grey);
      lines.forEach((ln, li) => text(ln, VX, y - 10 - li * 13, 10, r.bold ? 'F2' : 'F1'));
      y -= Math.max(1, lines.length) * 13 + 5;
    });
    y -= 6;
    if (model.note) {
      const lines = wrapPdf(model.note, 8, CW - PAD * 2, false);
      const h = lines.length * 11 + 20;
      rect(X0, y - h, CW, h, '0.973 0.976 0.988');
      lines.forEach((ln, i) => text(ln, LX, y - 15 - i * 11, 8, 'F1', '0.4 0.4 0.4'));
      y -= h;
    }
    rect(X0, y, CW, cardTop - y, null, '0.84 0.85 0.88');
    if (model.thanks) {
      y -= 14;
      const lines = wrapPdf(model.thanks, 9, CW - 40, false);
      const h = lines.length * 12 + 20;
      rect(X0, y - h, CW, h, '0.92 0.96 0.95');
      rect(X0, y - h, 4, h, '0.051 0.478 0.42');
      lines.forEach((ln, i) => text(ln, X0 + 16, y - 16 - i * 12, 9, 'F3', navy));
    }
    const content = ops.join('\n');
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> /Contents 4 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>'
    ];
    let out = '%PDF-1.4\n';
    const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  // ==================== 8. FILENAME BUILDER ====================
  const FILENAME_KINDS = {
    faktur: {
      title: 'Nama File Faktur',
      def: ['nama', 'ref', 'nomor'],
      fields: { nama: 'Nama Pembeli / Penjual', ref: 'Referensi', nomor: 'Nomor Faktur', tanggal: 'Tanggal Faktur', masa: 'Masa Pajak', npwp: 'NPWP Pembeli / Penjual' },
      contoh: { nama: 'PT CONTOH JAYA', ref: 'INV-001', nomor: '04002600123456789', tanggal: '24-11-2026', masa: 'November 2026', npwp: '0012345678901000' }
    },
    bupot: {
      title: 'Nama File Bukti Potong',
      def: ['nama', 'dokumen', 'nomor'],
      fields: { nama: 'Nama Penerima / Pemotong', dokumen: 'Nomor Dokumen Dasar', nomor: 'Nomor Bukti Potong', tanggal: 'Tanggal Bukti Potong', masa: 'Masa Pajak', npwp: 'NPWP / NIK', pasal: 'Pasal', objek: 'Kode Objek Pajak', jenis: 'Jenis (Final / Tidak Final)' },
      contoh: { nama: 'PT CONTOH JAYA', dokumen: 'INV/XI/2026', nomor: '2608ABCDE', tanggal: '24-11-2026', masa: 'November 2026', npwp: '0012345678901000', pasal: 'Pasal 23', objek: '24-104-57', jenis: 'Tidak Final' }
    }
  };
  const FILENAME_SEPS = [['_', 'Garis bawah ( _ )'], [' - ', 'Spasi strip spasi ( - )'], ['-', 'Strip ( - )'], [' ', 'Spasi']];

  function buildFilename(kind, values, cfg, fallback) {
    const K = FILENAME_KINDS[kind];
    if (!K) return fallback || 'file';
    const parts = (cfg && Array.isArray(cfg.parts) && cfg.parts.length) ? cfg.parts : K.def;
    const sep = (cfg && FILENAME_SEPS.some((s) => s[0] === cfg.sep)) ? cfg.sep : '_';
    const maxMap = PARAMS.FILENAME_LIMITS[kind] || {};
    const out = parts.map((p) => {
      let t = String((values && values[p]) || '').trim();
      if (!t || t === '-' || t.toUpperCase() === 'N/A') return '';
      if (p === 'dokumen') t = t.replace(/[\\/]+/g, '-').replace(/\s*[,;\n]+\s*/g, ',').replace(/[. ,]+$/, '');
      t = t.replace(/[\\/:*?"<>|]/g, kind === 'faktur' ? '-' : '').replace(/\s+/g, ' ').trim();
      const max = maxMap[p];
      return max && t.length > max ? t.slice(0, max).trim() : t;
    }).filter(Boolean);
    return out.join(sep).slice(0, PARAMS.FILENAME_LIMITS.total).trim() || fallback || 'file';
  }

  // ==================== 9. ZIP BUILDER (STORE + CRC-32 + COLLISION FIX) ====================
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function dedupeZipName(rawName, usedSet) {
    const base = String(rawName || 'file').replace(/[\\/:*?"<>|]/g, '_');
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : '';
    let candidate = base, n = 2;
    while (usedSet.has(candidate.toLowerCase())) {
      candidate = `${stem}_${n++}${ext}`;
    }
    usedSet.add(candidate.toLowerCase());
    return candidate;
  }

  function buildZipBytes(entries, nowDate) {
    const enc = new TextEncoder();
    const parts = [], central = [], used = new Set();
    let offset = 0;
    const now = nowDate || new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

    for (const f of entries) {
      const name = dedupeZipName(f.name, used);
      const nameBytes = enc.encode(name);
      const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const crc = crc32(data);

      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true);
      lh.setUint16(12, dosDate, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, nameBytes.length, true);
      parts.push(new Uint8Array(lh.buffer), nameBytes, data);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(12, dosTime, true);
      ch.setUint16(14, dosDate, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, nameBytes.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nameBytes);

      offset += 30 + nameBytes.length + data.length;
    }

    let centralSize = 0;
    for (const c of central) centralSize += c.byteLength;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);

    const totalLen = offset + centralSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const chunk of parts) { out.set(chunk, pos); pos += chunk.byteLength; }
    for (const chunk of central) { out.set(chunk, pos); pos += chunk.byteLength; }
    out.set(new Uint8Array(end.buffer), pos);
    return out;
  }

  // ==================== 10. EXCEL WORKBOOK BUILDERS ====================
  function styleSheet(XLSX, ws, widths, accCols, pctCols, dateCols) {
    ws['!cols'] = widths.map((w) => ({ wch: w }));
    if (!ws['!ref']) return;
    const rg = XLSX.utils.decode_range(ws['!ref']);
    for (let r = 1; r <= rg.e.r; r++) {
      for (const c of (accCols || [])) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        if (cell && cell.t === 'n') cell.z = PARAMS.ACC_FORMAT;
      }
      for (const c of (pctCols || [])) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        if (cell && cell.t === 'n') cell.z = '0.00%';
      }
      for (const c of (dateCols || [])) {
        const cell = ws[XLSX.utils.encode_cell({ r, c })];
        if (cell && cell.t === 'n') cell.z = 'dd/mm/yyyy';
      }
    }
    ws['!autofilter'] = { ref: ws['!ref'] };
  }

  function buildSptWorkbook(XLSX, res, year) {
    const head = ['No', 'Jenis SPT', 'Masa Pajak', 'Batas Lapor', 'Tanggal Lapor (SPT Normal)', 'Status', 'Telat / Lewat (hari)', 'Potensi Denda (Rp)', 'Catatan'];
    const toArr = (r, i) => [
      i + 1, r.type.label, `${BULAN[r.month - 1]} ${r.year}`, fmtDate(r.deadline.due),
      r.reportT !== null ? fmtDate(r.reportT) : '', r.status,
      r.late !== null && r.late > 0 ? r.late : '', r.denda || '', r.note || ''
    ];
    const isProb = (r) => /^Belum lapor/.test(r.status) || /telat/.test(r.status);
    const prob = res.rows.filter(isProb);
    const mk = (rows) => {
      const ws = XLSX.utils.aoa_to_sheet([head, ...rows.map(toArr)]);
      styleSheet(XLSX, ws, [6, 24, 18, 14, 24, 30, 18, 18, 40], [7], [], []);
      return ws;
    };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, mk(prob), 'DATA');
    XLSX.utils.book_append_sheet(wb, mk(res.rows), 'SEMUA');
    const sum = [
      ['Ringkasan SPT Masa', `Tahun ${year}`],
      ['Dicek per tanggal', fmtDate(res.todayUTC)],
      [],
      ['Jenis SPT', 'Masa Dicek', 'Tepat Waktu', 'Telat Lapor', 'Belum Lapor (Lewat JT)', 'Belum Lapor (Belum JT)', 'Tgl Tak Terbaca', 'Potensi Denda (Rp)']
    ];
    for (const T of PARAMS.SPT_TYPES) {
      const rs = res.rows.filter((r) => r.type.code === T.code);
      if (!rs.length) continue;
      sum.push([
        T.label, rs.length,
        rs.filter((r) => r.status === 'Sudah lapor - tepat waktu').length,
        rs.filter((r) => /telat/.test(r.status)).length,
        rs.filter((r) => r.status === 'Belum lapor (lewat jatuh tempo)').length,
        rs.filter((r) => r.status === 'Belum lapor (belum jatuh tempo)').length,
        rs.filter((r) => /tidak terbaca/.test(r.status)).length,
        rs.reduce((s, r) => s + r.denda, 0)
      ]);
    }
    sum.push(['Total', '', '', '', '', '', '', res.rows.reduce((s, r) => s + r.denda, 0)]);
    if (res.typesWithoutData.length) sum.push([], ['Jenis SPT tanpa data', res.typesWithoutData.join(', ')]);
    sum.push([], ['Catatan Referensi'],
      ['1. Batas lapor mengacu PMK 81/2024 Pasal 171 & 173 (geser hari kerja berikutnya pada Sabtu/Minggu/SKB 3 Menteri 2025–2027).'],
      ['2. Potensi denda Pasal 7 UU KUP (PPN Rp500.000, lainnya Rp100.000) bersifat estimasi indikatif; yang berlaku adalah ketetapan DJP.']);
    const ws3 = XLSX.utils.aoa_to_sheet(sum);
    styleSheet(XLSX, ws3, [30, 14, 14, 14, 24, 24, 18, 20], [7], [], []);
    ws3['!autofilter'] = null;
    XLSX.utils.book_append_sheet(wb, ws3, 'Ringkasan');
    return wb;
  }

  function buildFakturWorkbook(XLSX, proc) {
    const isIn = proc.isIn;
    const wb = XLSX.utils.book_new();
    const h1 = isIn
      ? ['No', 'Nama Penjual', 'NPWP Penjual', 'No Faktur', 'Kode Faktur Pajak', 'Tanggal Faktur', 'Masa Pajak', 'Tahun', 'Status Faktur', 'Status Faktur Buyer', 'Masa Pajak Pengkreditan', 'Tahun Pajak Pengkreditan', 'No. Barang', 'Kode Barang', 'Barang/Jasa', 'Nama Barang', 'Harga', 'Qty', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'Tarif PPN', 'PPN', 'PPnBM', 'Referensi', 'Dokumen Pendukung', 'Jenis Faktur']
      : ['No', 'Nama Pembeli', 'NPWP Pembeli', 'No Faktur', 'Kode Faktur Pajak', 'Tanggal Faktur', 'Masa Pajak', 'Tahun', 'Status Faktur', 'No. Barang', 'Kode Barang', 'Barang/Jasa', 'Nama Barang', 'Harga', 'Qty', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'Tarif PPN', 'PPN', 'PPnBM', 'Referensi', 'Dokumen Pendukung', 'Jenis Faktur'];
    const r1 = proc.itemRows.map((d) => isIn
      ? [d.noUrut, d.namaPenjual, d.npwpPenjual, d.noFaktur, kodeLabel(d.kodeTransaksi), d.tglFaktur, d.masaPajak, d.tahun, d.status, d.statusBuyer, d.masaKredit, d.tahunKredit, d.no, d.kodeBarang, d.jenisItem, d.namaBarang, d.harga, d.qty, d.gross, d.potongan, d.dppPokok, d.dppLain, d.tarif, d.ppn, d.ppnbm, d.referensi, d.dokumen, d.jenis]
      : [d.noUrut, d.namaPembeli, d.npwpPembeli, d.noFaktur, kodeLabel(d.kodeTransaksi), d.tglFaktur, d.masaPajak, d.tahun, d.status, d.no, d.kodeBarang, d.jenisItem, d.namaBarang, d.harga, d.qty, d.gross, d.potongan, d.dppPokok, d.dppLain, d.tarif, d.ppn, d.ppnbm, d.referensi, d.dokumen, d.jenis]);
    const ACC_H = ['Harga', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'PPN', 'PPnBM'];
    const accIdx = (h) => h.map((x, i) => (ACC_H.includes(x) ? i : -1)).filter((i) => i >= 0);

    const ws1 = XLSX.utils.aoa_to_sheet([h1, ...r1]);
    styleSheet(XLSX, ws1, h1.map((x) => (x.includes('Nama') ? 32 : 16)), accIdx(h1), [h1.indexOf('Tarif PPN')], []);
    XLSX.utils.book_append_sheet(wb, ws1, 'Data Faktur Pajak');

    const h2 = isIn
      ? ['No', 'Nama Penjual', 'NPWP Penjual', 'No Faktur', 'Kode Faktur Pajak', 'Tanggal Faktur', 'Masa Pajak', 'Tahun', 'Status Faktur', 'Status Faktur Buyer', 'Masa Pajak Pengkreditan', 'Tahun Pajak Pengkreditan', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'Tarif PPN', 'PPN', 'PPnBM', 'Referensi', 'Dokumen Pendukung', 'Jenis Faktur', 'Catatan']
      : ['No', 'Nama Pembeli', 'NPWP Pembeli', 'No Faktur', 'Kode Faktur Pajak', 'Tanggal Faktur', 'Masa Pajak', 'Tahun', 'Status Faktur', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'Tarif PPN', 'PPN', 'PPnBM', 'Referensi', 'Dokumen Pendukung', 'Jenis Faktur', 'Catatan'];
    const r2Rows = proc.summary.map((g) => isIn
      ? [g.noUrut, g.penjual, g.npwpPenjual, g.noFaktur, kodeLabel(g.kode), g.tgl, g.masa, g.tahun, g.status, g.statusBuyer, g.masaKredit, g.tahunKredit, g.gross, g.pot, g.dppPokok, g.dppLain, g.tarif, g.ppn, g.ppnbm, g.ref, g.dok, g.jenis, g.cat]
      : [g.noUrut, g.pembeli, g.npwp, g.noFaktur, kodeLabel(g.kode), g.tgl, g.masa, g.tahun, g.status, g.gross, g.pot, g.dppPokok, g.dppLain, g.tarif, g.ppn, g.ppnbm, g.ref, g.dok, g.jenis, g.cat]);
    const ws2 = XLSX.utils.aoa_to_sheet([h2, ...r2Rows]);
    styleSheet(XLSX, ws2, h2.map((x) => (x.includes('Nama') ? 30 : 16)), accIdx(h2), [h2.indexOf('Tarif PPN')], []);
    XLSX.utils.book_append_sheet(wb, ws2, 'Rekap per Faktur');

    const h3 = ['No', 'Kode Barang', 'Barang/Jasa', 'Nama Barang', 'Total Harga', 'Potongan Harga', 'DPP', 'DPP Nilai Lain', 'PPN', 'PPnBM'];
    const ws3 = XLSX.utils.aoa_to_sheet([h3, ...proc.barang.map((b, i) => [i + 1, b.kode, b.tipe, b.nama, b.gross, b.potongan, b.dppPokok, b.dppLain, b.ppn, b.ppnbm])]);
    styleSheet(XLSX, ws3, [6, 14, 13, 38, 16, 16, 16, 16, 15, 14], [4, 5, 6, 7, 8, 9], [], []);
    XLSX.utils.book_append_sheet(wb, ws3, 'Rekap per Barang');
    return wb;
  }

  function buildDocWorkbook(XLSX, proc) {
    const head = ['No'].concat(DOC_MAP.map((m) => m[0]));
    const aoa = [head].concat(proc.rows.map((r) => {
      const row = r.aoaRow.slice();
      const serial = xlDate(r.tglIso, false);
      if (serial) row[6] = serial;
      return row;
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    styleSheet(XLSX, ws, [6, 32, 18, 42, 24, 22, 16, 12, 8, 14, 20, 20, 15, 15, 11, 15], [12, 13, 15], [14], [6]);
    XLSX.utils.book_append_sheet(wb, ws, 'data');
    return wb;
  }

  function buildBupotWorkbook(XLSX, proc) {
    const issued = proc.issued;
    const head = [
      'No', 'Masa Pajak', 'Tahun', 'Nomor Bukti Potong', 'Tanggal Bukti Potong', 'Status Bukti Potong',
      issued ? 'NPWP/NIK Penerima Penghasilan' : 'NPWP/NIK Pemotong',
      issued ? 'Nama Penerima Penghasilan' : 'Nama Pemotong',
      'Pasal', 'Kode Objek Pajak', 'Nama Objek Pajak', 'Jenis Penghasilan',
      'DPP', 'Tarif', 'PPh Dipotong', 'Kode Setoran', 'Jenis Dokumen Dasar', 'Nomor Dokumen Dasar', 'Tanggal Dokumen Dasar'
    ];
    const body = proc.rows.map((r) => [
      r.no, r.masaBulan, r.tahun, r.nomor, xlDate(r.tglIso, false) || r.tgl, r.status,
      r.npwp, r.pihak, r.pasal, r.kode, r.namaObjek, r.jenis,
      r.dpp, r.tarif, r.pph, r.kodeSetoran, r.jenisDok, r.nomorDok, xlDate(r.tglDokIso, false) || ''
    ]);
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([head, ...body]);
    styleSheet(XLSX, ws1, [6, 13, 8, 18, 16, 14, 22, 32, 12, 15, 34, 15, 16, 10, 16, 14, 18, 22, 16], [12, 14], [13], [4, 18]);
    XLSX.utils.book_append_sheet(wb, ws1, 'Rincian Bukti Potong');

    const addRecap = (name, cols, list, widths) => {
      const ws = XLSX.utils.aoa_to_sheet([cols.concat(['Jumlah Bukti Potong', 'Total DPP', 'Total PPh Dipotong']), ...list.map((g) => g.k.concat([g.n, g.dpp, g.pph]))]);
      const cLen = cols.length;
      styleSheet(XLSX, ws, widths.concat([16, 18, 18]), [cLen + 1, cLen + 2], [], []);
      XLSX.utils.book_append_sheet(wb, ws, name);
    };
    addRecap('Rekap per Masa', ['Masa Pajak', 'Jenis Penghasilan'], proc.rekapMasa, [18, 16]);
    addRecap('Rekap per Objek Pajak', ['Kode Objek Pajak', 'Nama Objek Pajak', 'Jenis Penghasilan'], proc.rekapObjek, [16, 36, 16]);
    addRecap(issued ? 'Rekap per Penerima' : 'Rekap per Pemotong',
      [issued ? 'NPWP/NIK Penerima' : 'NPWP/NIK Pemotong', issued ? 'Nama Penerima' : 'Nama Pemotong', 'Jenis Penghasilan'],
      proc.rekapPihak, [22, 34, 16]);
    return wb;
  }

  return {
    BULAN, HARI, PARAMS, FILENAME_KINDS, FILENAME_SEPS, DOC_MAP,
    p2, r2, r4, rnd0, utc, isoOf, fmtDate, fmtTglIso, dayName, daysBetween, xlDate, masaNo, masaName, periodOf, kodeLabel,
    readJsonInput, isOff, shiftOff, targetMasa, payDeadline, reportDeadline, countdown, calendarEvents,
    calcPpnQuick, calcPphQuick,
    revOf, isBadSpt, toDay, reportDay, analyzeMonthly, analyzeSpt,
    tarifPpn, allocate, prorata, ppnRekap, barangJasa, detectSptField, isReportedVal, buildFakturRows, summarizeFaktur, barangRows, processFaktur,
    docResolveKeys, processDocLain,
    isAmendBupot, isSupersededBupot, statusOfBupot, tarifOfBupot, buildRefMap, processBupot,
    escPdf, twPdf, wrapPdf, buildBpePdfBytes,
    buildFilename,
    crc32, dedupeZipName, buildZipBytes,
    buildSptWorkbook, buildFakturWorkbook, buildDocWorkbook, buildBupotWorkbook
  };
});
