/* Coretax Calc — Interactive UI Controller */
(function () {
  'use strict';

  const E = window.CoretaxEngine;
  if (!E) return;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtRp = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
  const fmtDec = (n) => (Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function bindFileToTextarea(fileId, textareaId) {
    const fileEl = document.getElementById(fileId);
    if (!fileEl) return;
    fileEl.addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      document.getElementById(textareaId).value = await f.text();
      toast(`File "${f.name}" dimuat (${(f.size / 1024).toFixed(1)} KB).`);
    });
  }

  // ==================== TAB NAVIGATION ====================
  function activateTab(tabName, scrollToWorkbench) {
    document.querySelectorAll('#nav-tabs .tab-btn').forEach((b) => {
      const on = b.dataset.tab === tabName;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('section.panel').forEach((p) => {
      p.classList.toggle('active', p.id === 'tab-' + tabName);
    });
    if (scrollToWorkbench) {
      const wb = document.getElementById('workbench');
      if (wb) wb.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.querySelectorAll('#nav-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab, false));
  });

  document.getElementById('hero-cta-calc').addEventListener('click', (e) => {
    e.preventDefault();
    activateTab('kalkulator', true);
  });
  document.getElementById('hero-cta-kal').addEventListener('click', () => {
    activateTab('kalender', true);
  });

  // ==================== HERO LIVE DEADLINE FEED (Eldora AnimatedList) ====================
  function renderHeroFeed() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const todayUTC = E.utc(y, m, now.getDate());
    const periodEl = document.getElementById('hero-feed-period');
    const listEl = document.getElementById('hero-deadline-list');
    if (periodEl) periodEl.textContent = `${E.BULAN[m - 1]} ${y}`;
    if (!listEl) return;

    const events = E.calendarEvents(y, m);
    const upcoming = events.filter((ev) => ev.due >= todayUTC);
    const source = upcoming.length ? upcoming : events;
    // Group by (due, kind) for clean compact feed (max 5 rows)
    const grouped = new Map();
    source.forEach((ev) => {
      const key = `${ev.due}|${ev.kind}`;
      if (!grouped.has(key)) grouped.set(key, { due: ev.due, kind: ev.kind, titles: [], shifted: ev.shifted, raw: ev.raw });
      const g = grouped.get(key);
      const shortTitle = ev.title
        .replace(/^SPT Masa /, '')
        .replace(/Pengurangan Sanksi Administrasi \(PSA\)\s*/i, 'Sanksi Administrasi ');
      g.titles.push(shortTitle);
    });

    const items = [...grouped.values()].slice(0, 5);
    listEl.innerHTML = items.map((g, idx) => {
      const d = new Date(g.due);
      const cd = E.countdown(g.due, todayUTC);
      const cdCls = cd.d < 0 ? 'tag' : (cd.d <= 3 ? 'tag danger' : (cd.d <= 7 ? 'tag warn' : 'tag ok'));
      const verb = { bayar: 'Setor', upload: 'Upload', lapor: 'Lapor', psa: 'PSA' }[g.kind] || '';
      const sub = g.shifted
        ? `Geser dari ${E.fmtDate(g.raw)} (libur/akhir pekan)`
        : `${E.dayName(g.due)}, ${E.fmtDate(g.due)}`;
      return `<li class="deadline-item" style="animation-delay:${idx * 70}ms" data-jump-kal="1">
        <div class="deadline-date"><b>${E.p2(d.getUTCDate())}</b><span>${MON_SHORT[d.getUTCMonth()]}</span></div>
        <div class="deadline-body">
          <div class="deadline-name">${esc(verb + ' ' + g.titles.join(', '))}</div>
          <div class="deadline-sub">${esc(sub)}</div>
        </div>
        <span class="deadline-cd ${cdCls}">${esc(cd.text)}</span>
      </li>`;
    }).join('');

    listEl.querySelectorAll('[data-jump-kal]').forEach((li) => {
      li.addEventListener('click', () => activateTab('kalender', true));
    });
  }
  renderHeroFeed();

  // ==================== TAB 1: KALKULATOR CEPAT ====================
  function updateCalcPpn() {
    const res = E.calcPpnQuick({
      kode: document.getElementById('calc-ppn-kode').value,
      hargaJual: document.getElementById('calc-ppn-harga').value,
      potongan: document.getElementById('calc-ppn-pot').value,
      ppnbmRate: document.getElementById('calc-ppn-bm').value
    });
    document.getElementById('calc-ppn-out').innerHTML = `
      <div class="ledger-row"><span>DPP (Harga Jual − Potongan)</span><span class="val">Rp ${fmtDec(res.dpp)}</span></div>
      ${res.dppNilaiLain > 0 ? `<div class="ledger-row"><span>DPP Nilai Lain (11/12)</span><span class="val">Rp ${fmtDec(res.dppNilaiLain)}</span></div>` : ''}
      <div class="ledger-row"><span>Tarif PPN / Tarif Efektif</span><span class="val">${(res.tarif * 100).toFixed(1)}% / ${(res.effectiveRate * 100).toFixed(2)}%</span></div>
      <div class="ledger-row"><span>PPN Terutang</span><span class="val">Rp ${fmtRp(res.ppn)}</span></div>
      ${res.ppnbm > 0 ? `<div class="ledger-row"><span>PPnBM</span><span class="val">Rp ${fmtRp(res.ppnbm)}</span></div>` : ''}
      <div class="ledger-row"><span>Aturan Kredit Pajak Masukan</span><span class="val">${esc(res.creditRule)}</span></div>
      <hr class="ledger-divider" />
      <div class="ledger-total"><span>Total Tagihan Netto</span><span class="val">Rp ${fmtRp(res.netto)}</span></div>
      <div class="ledger-note">${esc(res.keterangan)}</div>
    `;
  }

  ['calc-ppn-kode', 'calc-ppn-harga', 'calc-ppn-pot', 'calc-ppn-bm'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateCalcPpn);
    document.getElementById(id).addEventListener('change', updateCalcPpn);
  });
  updateCalcPpn();

  function updateCalcPph() {
    const mode = document.getElementById('calc-pph-mode').value;
    document.getElementById('calc-pph-rate-wrap').style.display = mode === 'fromRate' ? 'flex' : 'none';
    document.getElementById('calc-pph-amt-wrap').style.display = mode === 'fromPph' ? 'flex' : 'none';
    const res = E.calcPphQuick({
      mode,
      dpp: document.getElementById('calc-pph-dpp').value,
      ratePct: document.getElementById('calc-pph-rate').value,
      pph: document.getElementById('calc-pph-amt').value
    });
    document.getElementById('calc-pph-out').innerHTML = `
      <div class="ledger-row"><span>Dasar Pengenaan Pajak (DPP)</span><span class="val">Rp ${fmtDec(res.dpp)}</span></div>
      <div class="ledger-row"><span>Tarif Efektif</span><span class="val">${(res.rate * 100).toFixed(2)}%</span></div>
      <div class="ledger-row"><span>PPh Dipotong</span><span class="val">Rp ${fmtRp(res.pph)}</span></div>
      <hr class="ledger-divider" />
      <div class="ledger-total"><span>Jumlah Diterima Bersih</span><span class="val">Rp ${fmtRp(res.netReceived)}</span></div>
      <div class="ledger-note">Gunakan mode hitung tarif efektif untuk mencocokkan baris BPPU Coretax yang kolom TaxRate-nya kosong.</div>
    `;
  }

  document.getElementById('calc-pph-preset').addEventListener('change', (e) => {
    if (!e.target.value) return;
    document.getElementById('calc-pph-mode').value = 'fromRate';
    document.getElementById('calc-pph-rate').value = e.target.value;
    updateCalcPph();
  });
  ['calc-pph-mode', 'calc-pph-dpp', 'calc-pph-rate', 'calc-pph-amt'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateCalcPph);
    document.getElementById(id).addEventListener('change', updateCalcPph);
  });
  updateCalcPph();

  // ==================== TAB 2: KALENDER PAJAK ====================
  const nowInit = new Date();
  const kalMonth = document.getElementById('kal-month');
  const kalYear = document.getElementById('kal-year');
  E.BULAN.forEach((b, i) => kalMonth.add(new Option(b, i + 1)));
  [2025, 2026, 2027, 2028].forEach((y) => kalYear.add(new Option(y, y)));
  kalMonth.value = nowInit.getMonth() + 1;
  kalYear.value = Math.min(2028, Math.max(2025, nowInit.getFullYear()));

  function renderKalender() {
    const y = Number(kalYear.value), m = Number(kalMonth.value);
    const td = new Date();
    const todayUTC = E.utc(td.getFullYear(), td.getMonth() + 1, td.getDate());
    const warnEl = document.getElementById('kal-warning');
    if (y > E.PARAMS.MAX_HOL_YEAR) {
      warnEl.textContent = `Data hari libur nasional SKB 3 Menteri tahun ${y} belum tersedia. Pergeseran tanggal hanya memperhitungkan hari Sabtu dan Minggu.`;
      warnEl.style.display = 'block';
    } else {
      warnEl.style.display = 'none';
    }
    const ev = E.calendarEvents(y, m);
    document.getElementById('kal-tbody').innerHTML = ev.map((e) => {
      const cd = E.countdown(e.due, todayUTC);
      const cdCls = cd.d < 0 ? 'tag' : (cd.d <= 3 ? 'tag danger' : (cd.d <= 7 ? 'tag warn' : 'tag ok'));
      const shiftNote = e.shifted ? `<br><span style="color:var(--ink-muted);font-size:12px">Asli ${E.fmtDate(e.raw)} (${E.dayName(e.raw)}) libur, bergeser ke hari kerja berikutnya</span>` : '';
      return `<tr>
        <td style="font-family:var(--font-mono);font-weight:700">${E.fmtDate(e.due)}</td>
        <td>${E.dayName(e.due)}</td>
        <td><span class="tag ${e.kind}">${e.kind.toUpperCase()}</span></td>
        <td><strong>${esc(e.title)}</strong></td>
        <td>${esc(e.sub)}${shiftNote}</td>
        <td><span class="${cdCls}">${esc(cd.text)}</span></td>
      </tr>`;
    }).join('');
  }
  kalMonth.addEventListener('change', renderKalender);
  kalYear.addEventListener('change', renderKalender);
  document.getElementById('kal-today-btn').addEventListener('click', () => {
    const d = new Date();
    kalMonth.value = d.getMonth() + 1;
    kalYear.value = Math.min(2028, Math.max(2025, d.getFullYear()));
    renderKalender();
  });
  renderKalender();

  // ==================== TAB 3: SPT MASA & DENDA ====================
  const sptYearSel = document.getElementById('spt-year');
  const sptCheckDate = document.getElementById('spt-check-date');
  for (let y = Math.max(2027, nowInit.getFullYear()); y >= E.PARAMS.MIN_SPT_YEAR; y--) sptYearSel.add(new Option(y, y));
  sptYearSel.value = Math.min(2027, Math.max(2025, nowInit.getFullYear()));
  sptCheckDate.value = `${nowInit.getFullYear()}-${E.p2(nowInit.getMonth() + 1)}-${E.p2(nowInit.getDate())}`;

  let lastSptResult = null;
  bindFileToTextarea('spt-file', 'spt-input');
  document.getElementById('spt-sample-btn').addEventListener('click', () => {
    const y = Number(sptYearSel.value);
    const sample = {
      Payload: {
        Data: [
          { RecordId: '1', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: `0101${y}`, ReturnSheetNumber: 'SPT-PPN-01/0', SubmitDate: `${y}-02-26` },
          { RecordId: '2', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: `0101${y}`, ReturnSheetNumber: 'SPT-PPN-01/1', SubmitDate: `${y}-05-12` },
          { RecordId: '3', TaxTypeCode: 'VAT_VAT', TaxPeriodCode: `0202${y}`, ReturnSheetNumber: 'SPT-PPN-02/0', SubmitDate: `${y}-04-04` },
          { RecordId: '4', TaxTypeCode: 'ICT_WIT', TaxPeriodCode: `0101${y}`, ReturnSheetNumber: 'SPT-PPH21-01/0', SubmitDate: `${y}-02-19` },
          { RecordId: '5', TaxTypeCode: 'ICT_WT', TaxPeriodCode: `0101${y}`, ReturnSheetNumber: 'SPT-UNI-01/0', SubmitDate: `${y}-02-23` }
        ]
      }
    };
    document.getElementById('spt-input').value = JSON.stringify(sample, null, 2);
    toast('Contoh data SPT Masa dimuat.');
  });

  function sptBadgeCls(status) {
    if (/tepat waktu/.test(status)) return 'ok';
    if (/belum jatuh tempo|tidak terbaca/.test(status)) return 'warn';
    return 'danger';
  }

  document.getElementById('spt-run-btn').addEventListener('click', () => {
    try {
      const items = E.readJsonInput(document.getElementById('spt-input').value);
      const year = Number(sptYearSel.value);
      const dParts = (sptCheckDate.value || '').split('-').map(Number);
      const checkDate = dParts.length === 3 && dParts[0] ? new Date(dParts[0], dParts[1] - 1, dParts[2]) : new Date();
      const res = E.analyzeSpt(items, year, checkDate);
      const monthly = E.analyzeMonthly(items, checkDate);
      lastSptResult = { res, year };

      const totalDenda = res.rows.reduce((s, r) => s + r.denda, 0);
      const nTepat = res.rows.filter((r) => /tepat waktu/.test(r.status)).length;
      const nTelat = res.rows.filter((r) => /telat/.test(r.status)).length;
      const nBelum = res.rows.filter((r) => /^Belum lapor/.test(r.status)).length;

      document.getElementById('spt-stats').innerHTML = `
        <div class="metric-box"><div class="metric-label">Masa Pajak Dicek</div><div class="metric-value">${res.rows.length}</div><div class="metric-sub">Januari–${res.lastMonth ? E.BULAN[res.lastMonth - 1] : '-'} ${year}</div></div>
        <div class="metric-box"><div class="metric-label">Tepat Waktu</div><div class="metric-value accent">${nTepat}</div><div class="metric-sub">Berdasarkan SPT Normal</div></div>
        <div class="metric-box"><div class="metric-label">Telat / Belum Lapor</div><div class="metric-value">${nTelat} / ${nBelum}</div><div class="metric-sub">Perlu ditindaklanjuti</div></div>
        <div class="metric-box"><div class="metric-label">Potensi Denda (Ps 7 KUP)</div><div class="metric-value danger">Rp ${fmtRp(totalDenda)}</div><div class="metric-sub">Estimasi indikatif</div></div>`;

      const warns = [];
      if (res.yearWarning) warns.push(`Data hari libur SKB tahun ${res.yearWarning} belum tersedia; hanya Sabtu dan Minggu yang digeser.`);
      if (res.typesWithoutData.length) warns.push(`Jenis SPT tanpa riwayat data sama sekali (tidak dimasukkan ke tabel tahunan): ${res.typesWithoutData.join(', ')}.`);
      const warnBox = document.getElementById('spt-warn-box');
      if (warns.length) { warnBox.textContent = warns.join(' '); warnBox.style.display = 'block'; }
      else warnBox.style.display = 'none';

      document.getElementById('spt-monthly-sub').textContent = `Masa pajak ${E.BULAN[monthly.masa.month - 1]} ${monthly.masa.year} · Dicek per ${E.fmtDate(monthly.todayUTC)}`;
      document.getElementById('spt-monthly-tbody').innerHTML = monthly.rows.map((r) => `<tr>
        <td><strong>${esc(r.type.label)}</strong></td>
        <td style="font-family:var(--font-mono)">${E.fmtDate(r.pay.due)}</td>
        <td style="font-family:var(--font-mono)">${E.fmtDate(r.rep.due)}</td>
        <td style="font-family:var(--font-mono)">${r.reportT ? E.fmtDate(r.reportT) : '-'}</td>
        <td><span class="tag ${sptBadgeCls(r.status)}">${esc(r.status)}</span></td>
        <td class="num">${r.lateDays > 0 ? r.lateDays : '-'}</td>
      </tr>`).join('');

      document.getElementById('spt-year-sub').textContent = res.fieldsUsed.length ? `Sumber tanggal lapor: ${res.fieldsUsed.join(', ')}` : 'Tidak ada field tanggal lapor yang terbaca.';
      document.getElementById('spt-year-tbody').innerHTML = res.rows.length ? res.rows.map((r, i) => `<tr>
        <td>${i + 1}</td>
        <td>${esc(r.type.label)}</td>
        <td>${E.BULAN[r.month - 1]} ${r.year}</td>
        <td style="font-family:var(--font-mono)">${E.fmtDate(r.deadline.due)}</td>
        <td style="font-family:var(--font-mono)">${r.reportT ? E.fmtDate(r.reportT) : '-'}</td>
        <td>${r.maxRev > 0 ? `Pembetulan ${r.maxRev}` : 'Normal'}</td>
        <td><span class="tag ${sptBadgeCls(r.status)}">${esc(r.status)}</span></td>
        <td class="num">${r.late > 0 ? r.late : '-'}</td>
        <td class="num">${r.denda ? fmtRp(r.denda) : '-'}</td>
      </tr>`).join('') : '<tr><td colspan="9" style="color:var(--ink-muted)">Tidak ada masa pajak yang sudah berakhir untuk tahun dan tanggal pengecekan tersebut.</td></tr>';

      document.getElementById('spt-out').style.display = 'block';
      document.getElementById('spt-xlsx-btn').disabled = !res.rows.length;
      toast(`Analisis SPT selesai (${res.rows.length} masa diperiksa).`);
    } catch (e) { toast(e.message); }
  });

  document.getElementById('spt-xlsx-btn').addEventListener('click', () => {
    if (!lastSptResult || typeof XLSX === 'undefined') return toast('Library XLSX belum siap.');
    const wb = E.buildSptWorkbook(XLSX, lastSptResult.res, lastSptResult.year);
    XLSX.writeFile(wb, `Laporan_SPT_Masa_${lastSptResult.year}.xlsx`);
    toast('File Excel SPT Masa diunduh.');
  });

  // ==================== TAB 4: FAKTUR PAJAK & PRO RATA ====================
  let lastFakProc = null;
  bindFileToTextarea('fak-file', 'fak-input');
  document.getElementById('fak-sample-btn').addEventListener('click', () => {
    const sample = [
      {
        TaxInvoiceNumber: '04002600123456789', TaxInvoiceDate: '2026-11-15', BuyerName: 'PT NUSANTARA MAJU', BuyerTIN: '0012345678901000',
        Reference: 'INV-2026-001', TaxInvoiceStatus: 'APPROVED', TaxInvoicePeriod: 'TD.00711', TaxInvoiceYear: '2026', IsReportedBySeller: 'YES', VAT: 1100000,
        FormDataObj: {
          TransactionDocumentData: { DownPayment: true, Reference: 'INV-2026-001' },
          TransactionDetailsData: {
            Rows: [
              { Code: '702090', Opt: 'B', Name: 'Jasa Review Kepatuhan Pajak', Unit: 'UM.0033', UnitPrice: 15000000, Quantity: 1, TotalPrice: 15000000, Discount: 0, TaxBase: 15000000, OtherTaxBase: 13750000, OtherTaxBaseCheck: true, VAT: 1650000, VATRate: 12 },
              { Code: '702090', Opt: 'B', Name: 'Pendampingan Rekonsiliasi SPT', Unit: 'UM.0033', UnitPrice: 5000000, Quantity: 1, TotalPrice: 5000000, Discount: 0, TaxBase: 5000000, OtherTaxBase: 4583333.33, OtherTaxBaseCheck: true, VAT: 550000, VATRate: 12 }
            ],
            FooterRow: { TaxBase: 10000000, OtherTaxBase: 9166666.67, VAT: 1100000 }
          }
        }
      },
      {
        TaxInvoiceNumber: '01002600987654321', TaxInvoiceDate: '2026-11-20', BuyerName: 'CV SINAR ABADI', BuyerTIN: '0098765432102000',
        Reference: 'INV-2026-001', TaxInvoiceStatus: 'APPROVED', TaxInvoicePeriod: 'TD.00711', TaxInvoiceYear: '2026', IsReportedBySeller: 'NO', TaxBase: 5000000, OtherTaxBase: 0, VAT: 600000
      }
    ];
    document.getElementById('fak-input').value = JSON.stringify(sample, null, 2);
    toast('Contoh data Faktur Pajak (termasuk Uang Muka pro rata) dimuat.');
  });

  document.getElementById('fak-run-btn').addEventListener('click', () => {
    try {
      const raw = E.readJsonInput(document.getElementById('fak-input').value);
      const proc = E.processFaktur(raw, {
        kind: document.getElementById('fak-kind').value,
        filterMode: document.getElementById('fak-filter').value,
        skipCancelled: document.getElementById('fak-skip-cancel').checked
      });
      lastFakProc = proc;

      const totDpp = proc.summary.reduce((s, g) => s + g.dppPokok, 0);
      const totLain = proc.summary.reduce((s, g) => s + g.dppLain, 0);
      const totPpn = proc.summary.reduce((s, g) => s + g.ppn, 0);

      document.getElementById('fak-stats').innerHTML = `
        <div class="metric-box"><div class="metric-label">Faktur Terproses</div><div class="metric-value">${proc.summary.length}</div><div class="metric-sub">${proc.itemRows.length} baris item · ${proc.barang.length} barang unik</div></div>
        <div class="metric-box"><div class="metric-label">Total DPP</div><div class="metric-value">Rp ${fmtRp(totDpp)}</div><div class="metric-sub">DPP Nilai Lain: Rp ${fmtRp(totLain)}</div></div>
        <div class="metric-box"><div class="metric-label">Total PPN</div><div class="metric-value accent">Rp ${fmtRp(totPpn)}</div><div class="metric-sub">Terekonsiliasi (±Rp1)</div></div>`;

      const metaParts = [`Total input: ${proc.totalInput} faktur`];
      if (proc.skippedBuyer) metaParts.push(`${proc.skippedBuyer} faktur Masukan berstatus AMENDED/CANCELED dilewati`);
      if (proc.sptField) metaParts.push(`Kolom lapor terdeteksi: ${proc.sptField}`);
      document.getElementById('fak-meta-info').textContent = metaParts.join(' · ');

      document.getElementById('fak-tbody').innerHTML = proc.summary.length ? proc.summary.map((g) => `<tr>
        <td>${g.noUrut}</td>
        <td><code>${esc(g.noFaktur)}</code></td>
        <td>${esc(g.kode)}</td>
        <td style="font-family:var(--font-mono)">${esc(g.tgl)}</td>
        <td>${esc(proc.isIn ? g.penjual : g.pembeli)}</td>
        <td>${esc(g.ref)}</td>
        <td>${g.jenis ? `<span class="tag bayar">${esc(g.jenis)}</span>` : '-'}</td>
        <td class="num">${fmtRp(g.dppPokok)}</td>
        <td class="num">${fmtRp(g.dppLain)}</td>
        <td class="num"><strong>${fmtRp(g.ppn)}</strong></td>
        <td class="num">${g.ppnbm ? fmtRp(g.ppnbm) : '-'}</td>
        <td>${esc(g.cat || g.status)}</td>
      </tr>`).join('') : '<tr><td colspan="12" style="color:var(--ink-muted)">Tidak ada faktur yang memenuhi kriteria filter.</td></tr>';

      document.getElementById('fak-out').style.display = 'block';
      document.getElementById('fak-xlsx-btn').disabled = !proc.summary.length;
      toast(`Selesai memproses ${proc.summary.length} faktur (${proc.itemRows.length} baris).`);
    } catch (e) { toast(e.message); }
  });

  document.getElementById('fak-xlsx-btn').addEventListener('click', () => {
    if (!lastFakProc || typeof XLSX === 'undefined') return toast('Library XLSX belum siap.');
    const wb = E.buildFakturWorkbook(XLSX, lastFakProc);
    XLSX.writeFile(wb, `Rincian_Faktur_${lastFakProc.isIn ? 'Masukan' : 'Keluaran'}.xlsx`);
    toast('File Excel Faktur Pajak (3 sheet) diunduh.');
  });

  // ==================== TAB 5: DOKUMEN LAIN MASUKAN ====================
  let lastDokProc = null;
  bindFileToTextarea('dok-file', 'dok-input');
  document.getElementById('dok-sample-btn').addEventListener('click', () => {
    const sample = {
      Payload: {
        Data: [
          { SellerTaxpayerName: 'PT TELEKOMUNIKASI INDONESIA', SellerTIN: '0100001310930000', TransactionType: 'DELIVERY', DocumentNumber: 'TAG-2026-1101', Description: '04 - Other Tax Base', DocumentDate: '2026-11-05', Period: 'TD.00711', Year: '2026', BuyerStatus: 'CREDITED', PeriodCredit: 'TD.00711', YearCredit: '2026', IsReported: true, OtherTaxBase: 9166667, TaxBase: 10000000, VAT: 1100000 },
          { SellerTaxpayerName: 'PT PLN PERSERO', SellerTIN: '0100162930930000', TransactionType: 'DELIVERY', DocumentNumber: 'TAG-2026-1102', Description: '01 - Normal', DocumentDate: '2026-11-10', Period: 'TD.00711', Year: '2026', BuyerStatus: 'APPROVED', PeriodCredit: 'TD.00711', YearCredit: '2026', IsReported: false, OtherTaxBase: 0, TaxBase: 5000000, VAT: 600000 }
        ]
      }
    };
    document.getElementById('dok-input').value = JSON.stringify(sample, null, 2);
    toast('Contoh Dokumen Lain Masukan dimuat.');
  });

  document.getElementById('dok-run-btn').addEventListener('click', () => {
    try {
      const raw = E.readJsonInput(document.getElementById('dok-input').value);
      const rate04 = (Number(document.getElementById('dok-rate04').value) || 11) / 100;
      const proc = E.processDocLain(raw, {
        filterMode: document.getElementById('dok-filter').value,
        skipCancelled: document.getElementById('dok-skip-cancel').checked,
        rate04
      });
      lastDokProc = proc;
      document.getElementById('dok-meta-info').textContent = `${proc.rows.length} dokumen ditampilkan dari ${proc.totalInput} input · Pembagi kode 04: ${(rate04 * 100).toFixed(2)}%`;
      document.getElementById('dok-tbody').innerHTML = proc.rows.length ? proc.rows.map((r) => `<tr>
        <td>${r.no}</td>
        <td>${esc(r.penjual)}</td>
        <td style="font-family:var(--font-mono)">${esc(r.npwp)}</td>
        <td><code>${esc(r.nomor)}</code></td>
        <td>${esc(r.kode)}</td>
        <td style="font-family:var(--font-mono)">${esc(r.tgl)}</td>
        <td>${esc(r.masa)} ${esc(r.tahun)}</td>
        <td class="num">${fmtRp(r.dpp)}</td>
        <td class="num">${fmtRp(r.dppLain)}</td>
        <td class="num">${(r.tarif * 100).toFixed(2)}%</td>
        <td class="num"><strong>${fmtRp(r.ppn)}</strong></td>
      </tr>`).join('') : '<tr><td colspan="11" style="color:var(--ink-muted)">Tidak ada dokumen yang cocok.</td></tr>';
      document.getElementById('dok-out').style.display = 'block';
      document.getElementById('dok-xlsx-btn').disabled = !proc.rows.length;
      toast(`Dokumen Lain diproses (${proc.rows.length} baris).`);
    } catch (e) { toast(e.message); }
  });

  document.getElementById('dok-xlsx-btn').addEventListener('click', () => {
    if (!lastDokProc || typeof XLSX === 'undefined') return toast('Library XLSX belum siap.');
    const wb = E.buildDocWorkbook(XLSX, lastDokProc);
    XLSX.writeFile(wb, 'Dokumen_Lain_Masukan.xlsx');
    toast('File Excel Dokumen Lain diunduh.');
  });

  // ==================== TAB 6: BUKTI POTONG (BPPU) ====================
  let lastBpProc = null;
  bindFileToTextarea('bp-file', 'bp-input');
  document.getElementById('bp-sample-btn').addEventListener('click', () => {
    const sample = {
      Payload: {
        Data: [
          { RecordId: 'bp1', TaxPeriodCode: '11112026', WithholdingSlipsNumber: '2611ABC01', WithholdingSlipsDate: '2026-11-20', WithholdingSlipsStatus: 'NORMAL', EmployerNik: '0011223344556000', EmployerName: 'PT KLIEN UTAMA', Name: 'PT PENERIMA JASA', TaxIdentificationNumber: '0099887766554000', TaxArticle: 'Pasal 23', TaxObjectCode: '24-104-57', IncomeTaxStatus: 'Tidak Final', TaxBase: 10000000, TaxRate: 2, IncomeTax: 200000, RevenueCode: '411124-104', DocumentType: 'TAXINVOICE', DocumentNumber: 'INV-2026-088', DocumentDate: '2026-11-18' },
          { RecordId: 'bp2', TaxPeriodCode: '08082026', WithholdingSlipsNumber: '2608ABC02', WithholdingSlipsDate: '2026-08-25', WithholdingSlipsStatus: 'NORMAL', EmployerNik: '0011223344556000', EmployerName: 'PT KLIEN UTAMA', Name: 'PT PROPERTI SEJAHTERA', TaxIdentificationNumber: '0055443322110000', TaxArticle: 'Pasal 4(2)', TaxObjectCode: '28-403-02', IncomeTaxStatus: 'Final', TaxBase: 25000000, TaxRate: 0, IncomeTax: 2500000, RevenueCode: '411128-403' }
        ]
      }
    };
    document.getElementById('bp-input').value = JSON.stringify(sample, null, 2);
    toast('Contoh Bukti Potong BPPU dimuat.');
  });

  document.getElementById('bp-run-btn').addEventListener('click', () => {
    try {
      const raw = E.readJsonInput(document.getElementById('bp-input').value);
      const proc = E.processBupot(raw, {
        issued: document.getElementById('bp-mode').value === 'issued',
        status: document.getElementById('bp-status').value,
        amendMode: document.getElementById('bp-amend').value
      });
      lastBpProc = proc;
      document.getElementById('bp-meta-info').textContent = `${proc.rows.length} bukti potong ditampilkan` + (proc.skippedAmend ? ` · ${proc.skippedAmend} baris pembetulan dilewati` : '');
      document.getElementById('bp-tbody').innerHTML = proc.rows.length ? proc.rows.map((r) => `<tr>
        <td>${r.no}</td>
        <td>${esc(r.masaLabel)}</td>
        <td><code>${esc(r.nomor)}</code></td>
        <td style="font-family:var(--font-mono)">${esc(r.tgl)}</td>
        <td>${esc(r.pihak)}</td>
        <td>${esc(r.pasal)}</td>
        <td><code>${esc(r.kode)}</code></td>
        <td>${esc(r.jenis)}</td>
        <td class="num">${fmtRp(r.dpp)}</td>
        <td class="num">${(r.tarif * 100).toFixed(2)}%</td>
        <td class="num"><strong>${fmtRp(r.pph)}</strong></td>
      </tr>`).join('') : '<tr><td colspan="11" style="color:var(--ink-muted)">Tidak ada bukti potong yang cocok.</td></tr>';
      document.getElementById('bp-out').style.display = 'block';
      document.getElementById('bp-xlsx-btn').disabled = !proc.rows.length;
      toast(`Bukti Potong diproses (${proc.rows.length} baris).`);
    } catch (e) { toast(e.message); }
  });

  document.getElementById('bp-xlsx-btn').addEventListener('click', () => {
    if (!lastBpProc || typeof XLSX === 'undefined') return toast('Library XLSX belum siap.');
    const wb = E.buildBupotWorkbook(XLSX, lastBpProc);
    XLSX.writeFile(wb, `Rincian_Bukti_Potong_BPPU${lastBpProc.issued ? '_Diterbitkan' : ''}.xlsx`);
    toast('File Excel Bukti Potong (4 sheet) diunduh.');
  });

  // ==================== TAB 7A: BPE CONVERTER ====================
  function parseBpeHtml(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    const rows = [];
    doc.querySelectorAll('tr').forEach((tr) => {
      const tds = Array.from(tr.children).filter((x) => x.tagName === 'TD');
      if (tds.length !== 2 || tds.some((td) => td.querySelector('table'))) return;
      const k = clean(tds[0].textContent), v = clean(tds[1].textContent).replace(/^:\s*/, '');
      if (k && v) rows.push({ k, v, bold: !!tds[1].querySelector('strong') });
    });
    const divs = Array.from(doc.querySelectorAll('div')).map((d) => clean(d.textContent)).filter(Boolean);
    const spanBpe = Array.from(doc.querySelectorAll('span')).map((d) => clean(d.textContent)).find((t) => /BUKTI PENERIMAAN/i.test(t));
    const note = Array.from(doc.querySelectorAll('td')).filter((td) => !td.querySelector('table')).map((td) => clean(td.textContent)).find((t) => /^Dokumen ini diterbitkan/i.test(t));
    const thanks = Array.from(doc.querySelectorAll('p')).map((p) => clean(p.textContent)).find(Boolean);
    return {
      org1: divs[0] || 'Kementerian Keuangan Republik Indonesia',
      org2: divs[1] || 'Direktorat Jenderal Pajak',
      org3: divs[2] || '',
      title: spanBpe || 'BUKTI PENERIMAAN ELEKTRONIK (BPE)',
      rows, note: note || '', thanks: thanks || ''
    };
  }

  async function renderBpePng(html) {
    const raw = String(html || '').trim();
    if (!raw) throw new Error('Tempel HTML BPE terlebih dahulu.');
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc.querySelectorAll('script, link, meta, title').forEach((n) => n.remove());
    // Keep inline data:image/*; strip external URLs to avoid tainted canvas
    doc.querySelectorAll('img').forEach((im) => {
      const src = im.getAttribute('src') || '';
      if (!/^data:image\//i.test(src)) im.remove();
    });
    const W = E.PARAMS.BPE.pngWidth, SC = E.PARAMS.BPE.pngScale;
    const wrap = doc.createElement('div');
    wrap.setAttribute('style', `width:${W}px;box-sizing:border-box;background:#f7f5f0;font-family:Arial,sans-serif;margin:0;padding:12px`);
    doc.querySelectorAll('style').forEach((st) => { if (!/mso/i.test(st.textContent)) wrap.appendChild(st.cloneNode(true)); });
    wrap.appendChild((doc.body.querySelector('center') || doc.body).cloneNode(true));
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden;pointer-events:none';
    document.documentElement.appendChild(host);
    let H = 0;
    try {
      const sr = host.attachShadow({ mode: 'open' });
      sr.appendChild(document.importNode(wrap, true));
      H = Math.ceil(sr.firstChild.getBoundingClientRect().height);
    } finally { host.remove(); }
    if (!H || H < 60) throw new Error('Tinggi HTML BPE tidak terukur.');
    const xhtml = new XMLSerializer().serializeToString(wrap);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xhtml}</foreignObject></svg>`;
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('Gagal merender SVG BPE.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const cv = document.createElement('canvas'); cv.width = W * SC; cv.height = H * SC;
    const cx = cv.getContext('2d'); cx.fillStyle = '#f7f5f0'; cx.fillRect(0, 0, cv.width, cv.height); cx.scale(SC, SC); cx.drawImage(img, 0, 0);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    if (!blob) throw new Error('Canvas PNG gagal diekspor.');
    return blob;
  }

  document.getElementById('bpe-sample-btn').addEventListener('click', () => {
    document.getElementById('bpe-input').value = `<style>table{width:100%;border-collapse:collapse;background:#fff;font-size:13px}td{padding:8px 10px;border-bottom:1px solid #e5e2d9}</style><div style="background:#0F223D;color:#fff;padding:14px 16px"><div style="font-size:11px;letter-spacing:.05em">KEMENTERIAN KEUANGAN REPUBLIK INDONESIA</div><div style="font-size:16px;font-weight:700">Direktorat Jenderal Pajak</div></div><div style="background:#f5f2e8;padding:10px;text-align:center"><span style="font-weight:700;color:#0F223D">BUKTI PENERIMAAN ELEKTRONIK (BPE)</span></div><table><tr><td>Nomor Tanda Terima</td><td>: <strong>S-01234567/PPN/2026</strong></td></tr><tr><td>Tanggal Penyampaian</td><td>: 19/12/2026</td></tr><tr><td>NPWP</td><td>: 0012345678901000</td></tr><tr><td>Nama Wajib Pajak</td><td>: PT CONTOH NUSANTARA</td></tr><tr><td>Jenis SPT</td><td>: SPT Masa PPN – November 2026 (Normal)</td></tr><tr><td colspan="2" style="font-size:11px;color:#555">Dokumen ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.</td></tr></table><p style="font-size:12px;color:#0F223D;padding:8px 10px">Terima kasih telah menyampaikan SPT tepat waktu.</p>`;
    toast('Contoh HTML BPE dimuat.');
  });
  document.getElementById('bpe-png-btn').addEventListener('click', async () => {
    try { saveBlob(await renderBpePng(document.getElementById('bpe-input').value), 'BPE.png'); toast('BPE.png (2×) diunduh.'); }
    catch (e) { toast('Gagal PNG: ' + e.message); }
  });
  document.getElementById('bpe-pdf-btn').addEventListener('click', () => {
    try {
      const bytes = E.buildBpePdfBytes(parseBpeHtml(document.getElementById('bpe-input').value));
      saveBlob(new Blob([bytes], { type: 'application/pdf' }), 'BPE.pdf');
      toast('BPE.pdf (PDF-1.4) diunduh.');
    } catch (e) { toast('Gagal PDF: ' + e.message); }
  });

  // ==================== TAB 7B: PENGATUR NAMA FILE ====================
  const NF_STORAGE = 'coretaxCalc.filenameCfg';
  let nfRows = [];

  function loadNfCfg(kind) {
    const K = E.FILENAME_KINDS[kind];
    let saved = null;
    try { saved = (JSON.parse(localStorage.getItem(NF_STORAGE) || '{}') || {})[kind]; } catch (e) {}
    const parts = saved && Array.isArray(saved.parts) ? saved.parts.filter((p) => K.fields[p]) : K.def.slice();
    const sep = saved && E.FILENAME_SEPS.some((s) => s[0] === saved.sep) ? saved.sep : '_';
    return { parts: parts.length ? parts : K.def.slice(), sep };
  }

  function saveNfCfg(kind, cfg) {
    try {
      const all = JSON.parse(localStorage.getItem(NF_STORAGE) || '{}') || {};
      all[kind] = cfg;
      localStorage.setItem(NF_STORAGE, JSON.stringify(all));
    } catch (e) {}
  }

  function initNf(forceDefault) {
    const kind = document.getElementById('nf-kind').value;
    const K = E.FILENAME_KINDS[kind];
    const cfg = forceDefault ? { parts: K.def.slice(), sep: '_' } : loadNfCfg(kind);
    document.getElementById('nf-sep').value = cfg.sep;
    nfRows = cfg.parts.map((id) => ({ id, on: true }))
      .concat(Object.keys(K.fields).filter((id) => !cfg.parts.includes(id)).map((id) => ({ id, on: false })));
    if (forceDefault) saveNfCfg(kind, cfg);
    drawNf();
  }

  function drawNf() {
    const kind = document.getElementById('nf-kind').value;
    const K = E.FILENAME_KINDS[kind];
    const sep = document.getElementById('nf-sep').value;
    const box = document.getElementById('nf-fields');
    box.innerHTML = '';
    nfRows.forEach((r, i) => {
      const div = document.createElement('div'); div.className = 'chip-item';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = r.on;
      cb.onchange = () => { r.on = cb.checked; persistAndDrawNf(); };
      const up = document.createElement('button'); up.type = 'button'; up.textContent = '‹'; up.title = 'Geser kiri'; up.disabled = i === 0;
      up.onclick = () => { [nfRows[i], nfRows[i - 1]] = [nfRows[i - 1], nfRows[i]]; persistAndDrawNf(); };
      const dn = document.createElement('button'); dn.type = 'button'; dn.textContent = '›'; dn.title = 'Geser kanan'; dn.disabled = i === nfRows.length - 1;
      dn.onclick = () => { [nfRows[i], nfRows[i + 1]] = [nfRows[i + 1], nfRows[i]]; persistAndDrawNf(); };
      div.append(cb, document.createTextNode(K.fields[r.id]), up, dn);
      box.appendChild(div);
    });
    const activeParts = nfRows.filter((r) => r.on).map((r) => r.id);
    const warnEl = document.getElementById('nf-warn');
    if (!activeParts.length) {
      warnEl.textContent = 'Pilih minimal satu komponen nama file.';
      warnEl.style.display = 'block';
      document.getElementById('nf-preview').textContent = '—';
    } else {
      if (!activeParts.includes('nomor')) {
        warnEl.textContent = `Tanpa ${K.fields.nomor}, nama file berisiko kembar saat ekspor massal.`;
        warnEl.style.display = 'block';
      } else {
        warnEl.style.display = 'none';
      }
      document.getElementById('nf-preview').textContent = E.buildFilename(kind, K.contoh, { parts: activeParts, sep }) + '.pdf';
    }
  }

  function persistAndDrawNf() {
    const kind = document.getElementById('nf-kind').value;
    const parts = nfRows.filter((r) => r.on).map((r) => r.id);
    if (parts.length) saveNfCfg(kind, { parts, sep: document.getElementById('nf-sep').value });
    drawNf();
  }

  document.getElementById('nf-kind').addEventListener('change', () => initNf(false));
  document.getElementById('nf-sep').addEventListener('change', persistAndDrawNf);
  document.getElementById('nf-reset-btn').addEventListener('click', () => { initNf(true); toast('Pola nama file dikembalikan ke default.'); });
  initNf(false);

  // ==================== TAB 7C: ZIP BUILDER ====================
  const zipInput = document.getElementById('zip-files');
  const zipList = document.getElementById('zip-file-list');
  zipInput.addEventListener('change', () => {
    const files = Array.from(zipInput.files || []);
    if (!files.length) { zipList.style.display = 'none'; return; }
    zipList.style.display = 'flex';
    zipList.innerHTML = files.map((f) => `<li><span>${esc(f.name)}</span><span>${(f.size / 1024).toFixed(1)} KB</span></li>`).join('');
  });

  document.getElementById('zip-build-btn').addEventListener('click', async () => {
    const files = Array.from(zipInput.files || []);
    if (!files.length) return toast('Pilih minimal 1 file untuk digabung ke ZIP.');
    const entries = [];
    for (const f of files) entries.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
    const bytes = E.buildZipBytes(entries);
    const name = (document.getElementById('zip-name').value || 'Arsip_Pajak.zip').replace(/\.zip$/i, '') + '.zip';
    saveBlob(new Blob([bytes], { type: 'application/zip' }), name);
    toast(`Arsip "${name}" (${files.length} file) berhasil dibuat.`);
  });
})();
