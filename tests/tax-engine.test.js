'use strict';
const assert = require('assert');
const E = require('../tax-engine.js');
const XLSX = require('../xlsx.full.min.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log('Running Coretax Calc tax-engine unit tests...\n');

// 1. Holidays & Deadlines (SKB 2025-2027)
test('SKB 2025-2027 counts and unified holiday set', () => {
  assert.strictEqual(E.PARAMS.HOLIDAYS[2025].length, 28);
  assert.strictEqual(E.PARAMS.HOLIDAYS[2026].length, 25);
  assert.strictEqual(E.PARAMS.HOLIDAYS[2027].length, 26);
  assert.strictEqual(E.PARAMS.MAX_HOL_YEAR, 2027);
});

test('Holiday shift: Jan 1 2027 (Fri) + weekend -> Mon Jan 4 2027', () => {
  const s = E.shiftOff(E.utc(2027, 1, 1));
  assert.strictEqual(s.shifted, true);
  assert.strictEqual(E.fmtDate(s.due), '04/01/2027');
});

test('Holiday shift: Dec 2026 PPh masa Nov -> 20 Dec 2026 (Sun) shifts to Mon 21 Dec 2026', () => {
  const rep = E.reportDeadline('pph', 2026, 11);
  assert.strictEqual(rep.shifted, true);
  assert.strictEqual(E.fmtDate(rep.due), '21/12/2026');
});

test('Upload Faktur & PSA do NOT shift on weekends/holidays', () => {
  const dec2026 = E.calendarEvents(2026, 12);
  const upload = dec2026.find((e) => e.kind === 'upload');
  assert.strictEqual(E.fmtDate(upload.due), '20/12/2026'); // Sunday, noShift=true
  assert.strictEqual(upload.shifted, false);
  const psa = dec2026.find((e) => e.kind === 'psa');
  assert.strictEqual(E.fmtDate(psa.due), '31/12/2026');
  assert.strictEqual(psa.noShift, true);
});

test('Dec 2026 PPN deadline -> Jan 31 2027 (Sun) shifts to Mon 01/02/2027', () => {
  const rep = E.reportDeadline('ppn', 2026, 12);
  assert.strictEqual(E.fmtDate(rep.raw), '31/01/2027');
  assert.strictEqual(E.fmtDate(rep.due), '01/02/2027');
  assert.strictEqual(rep.shifted, true);
});

// 2. Quick Calculators (PMK 131/2024 & PPh)
test('Quick PPN kode 04 (PMK 131/2024): DPP Nilai Lain = 11/12, PPN = 12% * 11/12 = 11%', () => {
  const r = E.calcPpnQuick({ kode: '04', hargaJual: 12000000, potongan: 0 });
  assert.strictEqual(r.dpp, 12000000);
  assert.strictEqual(r.dppNilaiLain, 11000000);
  assert.strictEqual(r.ppn, 1320000);
  assert.strictEqual(r.effectiveRate, 0.11);
  assert.strictEqual(r.netto, 13320000);
  assert.strictEqual(r.creditRule, 'Dapat Dikreditkan');
});

test('Quick PPN kode 05 (Besaran Tertentu 1.2%) and kode 07/08 (Hanya Uncredit)', () => {
  const r05 = E.calcPpnQuick({ kode: '05', hargaJual: 10000000, potongan: 0 });
  assert.strictEqual(r05.tarif, 0.012);
  assert.strictEqual(r05.ppn, 120000);
  const r07 = E.calcPpnQuick({ kode: '07', hargaJual: 10000000, potongan: 0 });
  assert.strictEqual(r07.creditRule, 'Hanya Uncredit');
  assert.strictEqual(r07.netto, 10000000);
});

test('Quick PPh reverse mode calculates exact effective rate', () => {
  const r = E.calcPphQuick({ dpp: 25000000, pph: 2500000, mode: 'fromPph' });
  assert.strictEqual(r.rate, 0.1);
  assert.strictEqual(r.ratePct, 10);
  assert.strictEqual(r.netReceived, 22500000);
});

// 3. SPT Masa & Kerjaan Bulanan
test('analyzeMonthly ALWAYS returns all 3 SPT types even when data only has 1 type', () => {
  const today = new Date(2026, 11, 19); // 19 Dec 2026 -> checks Nov 2026
  const items = [
    { RecordId: '1', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: '11112026', ReturnSheetNumber: 'SPT/0', SubmitDate: '2026-12-18' }
  ];
  const m = E.analyzeMonthly(items, today);
  assert.strictEqual(m.masa.month, 11);
  assert.strictEqual(m.masa.year, 2026);
  assert.strictEqual(m.rows.length, 3);
  const ppn = m.rows.find((r) => r.type.code === 'VAT_VAT');
  const pph21 = m.rows.find((r) => r.type.code === 'ICT_WIT');
  assert.strictEqual(ppn.status, 'Sudah lapor - tepat waktu');
  assert.strictEqual(pph21.status, 'Belum lapor (belum jatuh tempo)'); // due 21 Dec 2026 > 19 Dec 2026
});

test('analyzeSpt uses SPT Normal (rev 0), ignores Pembetulan lateness & rejected rows, applies Pasal 7 UU KUP', () => {
  const today = new Date(2026, 11, 19);
  const items = [
    { RecordId: 'a', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: '01012026', ReturnSheetNumber: 'SPT/0', SubmitDate: '2026-02-27' }, // on time (due 02/03/2026 because 28 Feb is Sat)
    { RecordId: 'b', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: '01012026', ReturnSheetNumber: 'SPT/1', SubmitDate: '2026-06-15' }, // amendment late -> ignored for lateness
    { RecordId: 'c', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: '02022026', ReturnSheetNumber: 'SPT/0', SubmitDate: '2026-04-05' }, // late (due 31/03/2026) -> denda 500k
    { RecordId: 'd', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: '03032026', ReturnSheetNumber: 'SPT/0', SubmitDate: '2026-04-10', ReturnSheetStatusCode: 'REJECTED' } // rejected -> Belum lapor
  ];
  const res = E.analyzeSpt(items, 2026, today);
  const jan = res.rows.find((r) => r.month === 1);
  const feb = res.rows.find((r) => r.month === 2);
  const mar = res.rows.find((r) => r.month === 3);
  assert.strictEqual(jan.status, 'Sudah lapor - tepat waktu');
  assert.strictEqual(jan.maxRev, 1);
  assert.strictEqual(jan.denda, 0);
  assert.strictEqual(feb.status, 'Sudah lapor - telat');
  assert.strictEqual(feb.denda, 500000);
  assert.strictEqual(mar.status, 'Belum lapor (lewat jatuh tempo)');
  assert.strictEqual(mar.denda, 500000);
});

// 4. Faktur Pajak Pro Rata (including PPnBM), Filter Consistency & detectSptField
test('Pro rata Uang Muka splits DPP, DPP Nilai Lain, PPN, and PPnBM with exact sum & largest-weight remainder', () => {
  const payload = {
    TaxInvoiceNumber: '04002600123456789', TaxInvoiceDate: '2026-11-15', BuyerName: 'PT A', Reference: 'REF-1',
    TaxInvoiceStatus: 'APPROVED', TaxInvoicePeriod: 'TD.00711', TaxInvoiceYear: '2026', VAT: 1000001,
    FormDataObj: {
      TransactionDocumentData: { DownPayment: true, Reference: 'REF-1' },
      TransactionDetailsData: {
        Rows: [
          { Name: 'Item 1', UnitPrice: 100, Quantity: 1, TotalPrice: 100, Discount: 0, TaxBase: 100, OtherTaxBase: 91.67, OtherTaxBaseCheck: true, VAT: 11, STLG: 10 },
          { Name: 'Item 2', UnitPrice: 100, Quantity: 1, TotalPrice: 100, Discount: 0, TaxBase: 100, OtherTaxBase: 91.67, OtherTaxBaseCheck: true, VAT: 11, STLG: 10 },
          { Name: 'Item 3', UnitPrice: 100, Quantity: 1, TotalPrice: 100, Discount: 0, TaxBase: 100, OtherTaxBase: 91.67, OtherTaxBaseCheck: true, VAT: 11, STLG: 10 }
        ],
        FooterRow: { TaxBase: 100, OtherTaxBase: 91.67, VAT: 100, STLG: 10 }
      }
    }
  };
  const rows = E.buildFakturRows(payload, payload, 1);
  assert.strictEqual(E.r2(rows.reduce((s, r) => s + r.dppPokok, 0)), 100);
  assert.strictEqual(E.r2(rows.reduce((s, r) => s + r.dppLain, 0)), 91.67);
  assert.strictEqual(E.r2(rows.reduce((s, r) => s + r.ppn, 0)), 100);
  assert.strictEqual(E.r2(rows.reduce((s, r) => s + r.ppnbm, 0)), 10);
});

test('ppnRekap snaps within +/- 1 Rp to table VAT and keeps diff > 1 Rp', () => {
  assert.strictEqual(E.ppnRekap(1100000.4, 1100001), 1100001);
  assert.strictEqual(E.ppnRekap(1100000, 1100005), 1100000);
});

test('processFaktur keeps itemRows & summary consistent when filtering duplicates & skips Input AMENDED/CANCELED', () => {
  const raw = [
    { TaxInvoiceNumber: '04002600000000001', TaxInvoiceDate: '2026-11-01', Reference: 'INV-A', TaxBase: 1000, VAT: 110, BuyerStatus: 'APPROVED', IsReportedBySeller: 'YES' },
    { TaxInvoiceNumber: '04002600000000002', TaxInvoiceDate: '2026-11-02', Reference: 'INV-A', TaxBase: 2000, VAT: 220, BuyerStatus: 'APPROVED', IsReportedBySeller: 'NO' },
    { TaxInvoiceNumber: '04002600000000003', TaxInvoiceDate: '2026-11-03', Reference: 'INV-B', TaxBase: 3000, VAT: 330, BuyerStatus: 'AMENDED', IsReportedBySeller: 'NO' }
  ];
  const dup = E.processFaktur(raw, { kind: 'outputinvoice', filterMode: 'dup' });
  assert.strictEqual(dup.summary.length, 2);
  assert.strictEqual(dup.itemRows.length, 2); // Must match filtered summary!

  const unrep = E.processFaktur(raw, { kind: 'outputinvoice', filterMode: 'unreported' });
  assert.strictEqual(unrep.sptField, 'IsReportedBySeller');
  assert.strictEqual(unrep.summary.length, 2);

  const inp = E.processFaktur(raw, { kind: 'inputinvoice', filterMode: 'all' });
  assert.strictEqual(inp.skippedBuyer, 1);
  assert.strictEqual(inp.summary.length, 2);
});

// 5. Dokumen Lain Masukan
test('Dokumen Lain kode 04 computes DPP = round2(PPN / 0.11) and empty numbers do not falsely duplicate', () => {
  const raw = [
    { SellerTaxpayerName: 'PT Telkom', DocumentNumber: 'DOC-1', Description: '04 - Other Tax Base', DocumentDate: '2026-11-05', Period: 'TD.00711', Year: '2026', OtherTaxBase: 9166667, TaxBase: 10000000, VAT: 1100000 },
    { SellerTaxpayerName: 'PT A', DocumentNumber: '-', Description: '01 - Normal', DocumentDate: '2026-11-06', Period: 'TD.00711', Year: '2026', TaxBase: 1000000, VAT: 120000 },
    { SellerTaxpayerName: 'PT B', DocumentNumber: '', Description: '01 - Normal', DocumentDate: '2026-11-07', Period: 'TD.00711', Year: '2026', TaxBase: 1000000, VAT: 120000 }
  ];
  const all = E.processDocLain(raw, { filterMode: 'all' });
  assert.strictEqual(all.rows[0].kode, '04 - DPP Nilai Lain');
  assert.strictEqual(all.rows[0].dpp, 10000000);
  assert.strictEqual(all.rows[0].tarif, 0.12);
  const dup = E.processDocLain(raw, { filterMode: 'dup' });
  assert.strictEqual(dup.rows.length, 0); // '-' and '' must NOT match as duplicates!
});

// 6. Bukti Potong (BPPU)
test('BPPU sorts Rekap per Masa chronologically (Jan before Agu) & maps legacy numeric codes', () => {
  const refMap = E.buildRefMap([{ Code: '62', ParameterData: JSON.stringify({ TaxObjectCode: '24-104-57', IncomeTaxStatus: 'Tidak Final' }), Localization: JSON.stringify([{ AppLanguageId: 'id-ID', CodeName: '24-104-57', CodeDescription: 'Jasa Konsultan' }]) }]);
  const raw = [
    { TaxPeriodCode: '08082026', WithholdingSlipsNumber: 'BP-2', WithholdingSlipsDate: '2026-08-10', WithholdingSlipsStatus: 'NORMAL', EmployerName: 'PT X', TaxObjectCode: '62', TaxBase: 1000000, TaxRate: 0, IncomeTax: 20000 },
    { TaxPeriodCode: '01012026', WithholdingSlipsNumber: 'BP-1', WithholdingSlipsDate: '2026-01-10', WithholdingSlipsStatus: 'NORMAL', EmployerName: 'PT Y', TaxObjectCode: '24-104-57', TaxBase: 2000000, TaxRate: 2, IncomeTax: 40000 },
    { TaxPeriodCode: '01012026', WithholdingSlipsNumber: 'BP-1', WithholdingSlipsDate: '2026-01-12', WithholdingSlipsStatus: 'AMENDED', EmployerName: 'PT Y', TaxObjectCode: '24-104-57', TaxBase: 2000000, TaxRate: 2, IncomeTax: 40000 }
  ];
  const res = E.processBupot(raw, { refMap, amendMode: 'skipAllAmend' });
  assert.strictEqual(res.skippedAmend, 1);
  assert.strictEqual(res.rows.length, 2);
  assert.strictEqual(res.rows[0].masaBulan, 'Januari');
  assert.strictEqual(res.rows[1].kode, '24-104-57');
  assert.strictEqual(res.rows[1].namaObjek, 'Jasa Konsultan');
  assert.strictEqual(res.rows[1].tarif, 0.02);
  assert.strictEqual(res.rekapMasa[0].k[0], 'Januari 2026');
  assert.strictEqual(res.rekapMasa[1].k[0], 'Agustus 2026');
});

// 7. BPE PDF, Filename Limits, ZIP Collision Fix, & JSON Unwrapper
test('BPE PDF replaces Unicode dashes/quotes via WinAnsi SUB and outputs valid PDF-1.4', () => {
  const bytes = E.buildBpePdfBytes({
    org1: 'Kementerian Keuangan', org2: 'Direktorat Jenderal Pajak', org3: 'KPP Pratama',
    title: 'BUKTI PENERIMAAN ELEKTRONIK — BPE',
    rows: [{ k: 'Nomor', v: 'S-123/2026', bold: true }, { k: 'Catatan', v: '“Normal” – 2026', bold: false }],
    note: 'Dokumen ini diterbitkan secara elektronik.', thanks: 'Terima kasih.'
  });
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('(: "Normal" - 2026)'));
});

test('Filename builder enforces 60/40/60 limits, dokumen sanitization, and 200-char total cap', () => {
  const longName = 'PT ' + 'A'.repeat(90);
  const fName = E.buildFilename('faktur', { nama: longName, ref: 'R'.repeat(60), nomor: '04002600123456789' }, { parts: ['nama', 'ref', 'nomor'], sep: '_' });
  const parts = fName.split('_');
  assert.strictEqual(parts[0].length, 60);
  assert.strictEqual(parts[1].length, 40);
  const bName = E.buildFilename('bupot', { nama: 'PT:Test/A', dokumen: 'INV/XI/2026, INV/XII/2026.', nomor: '2608ABC' }, { parts: ['nama', 'dokumen', 'nomor'], sep: '_' });
  assert.strictEqual(bName, 'PTTestA_INV-XI-2026,INV-XII-2026_2608ABC');
});

test('ZIP dedupe prevents collision on [a.pdf, a.pdf, a_2.pdf] and produces valid PK archive', () => {
  const used = new Set();
  const names = ['a.pdf', 'a.pdf', 'a_2.pdf'].map((n) => E.dedupeZipName(n, used));
  assert.strictEqual(new Set(names.map((x) => x.toLowerCase())).size, 3);
  const zip = E.buildZipBytes(names.map((name) => ({ name, data: new TextEncoder().encode('hello-' + name) })));
  assert.strictEqual(zip[0], 0x50); // 'P'
  assert.strictEqual(zip[1], 0x4B); // 'K'
  assert.strictEqual(zip[2], 0x03);
  assert.strictEqual(zip[3], 0x04);
});

test('readJsonInput unwraps single /view Payload & rejects empty input cleanly', () => {
  const single = E.readJsonInput(JSON.stringify({ IsSuccessful: true, Payload: { TaxInvoiceNumber: '040026001', FormDataObj: {} } }));
  assert.strictEqual(single.length, 1);
  assert.strictEqual(single[0].TaxInvoiceNumber, '040026001');
  assert.throws(() => E.readJsonInput('   '), /masih kosong/);
});

test('Excel workbook builders format accounting, percentage, and date cells properly', () => {
  const procDoc = E.processDocLain([{ SellerTaxpayerName: 'PT X', DocumentNumber: 'D-1', Description: '04 - Other Tax Base', DocumentDate: '2026-11-05', Period: 'TD.00711', Year: '2026', OtherTaxBase: 9166667, TaxBase: 10000000, VAT: 1100000 }]);
  const wb = E.buildDocWorkbook(XLSX, procDoc);
  const ws = wb.Sheets['data'];
  assert.strictEqual(ws['G2'].z, 'dd/mm/yyyy');
  assert.strictEqual(ws['M2'].z, E.PARAMS.ACC_FORMAT);
  assert.strictEqual(ws['O2'].z, '0.00%');
});

console.log(`\nAll ${passed} tests passed!`);
