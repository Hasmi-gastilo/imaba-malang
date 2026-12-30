/**
 * Merapikan teks hasil impor/tempel dari PDF/Word yang barisnya terpotong keras
 * (tiap baris jadi paragraf sendiri). Baris yang terputus di tengah kalimat disambung,
 * batas paragraf asli dipertahankan. Teks yang sudah rapi dibiarkan apa adanya.
 */
(function () {
  const TERMINAL = /[.!?…:;]["'”’)\]]*$|["”’]$/;
  const OPEN_QUOTE = /^["“‘'—–-]/;

  // Buang penanda format (**tebal**, *miring*, ## judul) -> teks polos
  function stripMarkup(s) {
    return String(s || '').replace(/^#{1,3}\s+/gm, '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
  }

  function reflowText(input, title) {
    let text = String(input || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n');
    let lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';

    // Buang judul yang diulang di awal isi
    if (title && lines.length > 1 && stripMarkup(lines[0]).toLowerCase() === String(title).trim().toLowerCase()) lines.shift();

    const lens = lines.map(l => l.length).sort((a, b) => a - b);
    const p90 = lens[Math.floor(lens.length * 0.9)] || 0;
    const nearFull = lines.filter(l => l.length >= p90 * 0.82).length / lines.length;
    // Deteksi "baris dipotong keras": baris panjangnya seragam dan tidak terlalu panjang
    const hardWrapped = lines.length >= 6 && p90 <= 150 && nearFull >= 0.4;
    if (!hardWrapped) return lines.join('\n\n');

    const paras = [];
    let cur = lines[0];
    for (let i = 1; i < lines.length; i++) {
      const prev = lines[i - 1], next = lines[i];
      const shortPrev = prev.length < p90 * 0.7;
      const endsSentence = TERMINAL.test(prev);
      const isHead = /^#{1,3}\s/.test(prev) || /^#{1,3}\s/.test(next);
      const lastLineOfPara = isHead || shortPrev || (endsSentence && prev.length < p90 * 0.88) ||
                             (endsSentence && OPEN_QUOTE.test(next));
      if (lastLineOfPara) { paras.push(cur); cur = next; }
      else cur += ' ' + next;
    }
    paras.push(cur);
    return paras.join('\n\n');
  }

  window.reflowText = reflowText;

  // HTML hasil mammoth (Word) -> teks berpenanda: **tebal**, *miring*, "## " untuk judul
  function htmlToMarkup(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const wrap = (inner, mark) => {
      const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
      return m[2] ? m[1] + mark + m[2] + mark + m[3] : inner;
    };
    const inline = (n) => {
      if (n.nodeType === 3) return n.textContent;
      if (n.nodeType !== 1) return '';
      const inner = Array.from(n.childNodes).map(inline).join('');
      const t = n.nodeName;
      if (t === 'STRONG' || t === 'B') return wrap(inner, '**');
      if (t === 'EM' || t === 'I') return wrap(inner, '*');
      if (t === 'BR') return '\n';
      return inner;
    };
    return Array.from(doc.body.children).map(el => {
      if (/^H[1-6]$/.test(el.nodeName)) { const t = stripMarkup(inline(el)); return t ? '## ' + t : ''; }
      if (el.nodeName === 'UL' || el.nodeName === 'OL') {
        return Array.from(el.children).map((li, i) => (el.nodeName === 'OL' ? (i + 1) + '. ' : '- ') + inline(li).trim()).join('\n');
      }
      return inline(el).trim();
    }).filter(Boolean).join('\n\n');
  }

  // PDF (pdf.js) -> teks; baris berukuran huruf lebih besar dianggap judul ("## ")
  async function extractPdfMarkup(buf) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const rows = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      let line = '', lastY = null, lastH = 0, lineH = 0;
      const flush = () => { rows.push({ t: line.trim(), h: lineH }); line = ''; lineH = 0; };
      for (const it of content.items) {
        const y = it.transform[5], h = Math.abs(it.transform[3]) || 12;
        if (lastY !== null && Math.abs(y - lastY) > h * 0.5) {
          flush();
          if (Math.abs(y - lastY) > Math.max(h, lastH) * 1.7) rows.push({ t: '', h: 0 });
        }
        line += it.str + (it.hasEOL ? ' ' : '');
        if (it.str.trim()) lineH = Math.max(lineH, h);
        lastY = y; lastH = h;
      }
      flush(); rows.push({ t: '', h: 0 });
    }
    // tinggi huruf isi = yang paling banyak dipakai (dihitung per karakter)
    const hist = {};
    rows.forEach(r => { if (r.t) { const k = Math.round(r.h); hist[k] = (hist[k] || 0) + r.t.length; } });
    const body = +Object.keys(hist).sort((a, b) => hist[b] - hist[a])[0] || 12;
    const out = [];
    rows.forEach(r => {
      if (r.t && r.h >= body * 1.15 && r.t.length <= 150) out.push('', '## ' + r.t, '');
      else out.push(r.t);
    });
    return out.join('\n').split(/\n{2,}/)
      .map(par => par.split('\n').join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
  }

  // Toolbar format: bungkus teks terpilih / awali baris dengan penanda
  function formatSelection(id, before, after) {
    const el = document.getElementById(id);
    const a = el.selectionStart, b = el.selectionEnd, v = el.value;
    const sel = v.slice(a, b) || 'teks';
    el.value = v.slice(0, a) + before + sel + after + v.slice(b);
    el.focus();
    el.setSelectionRange(a + before.length, a + before.length + sel.length);
  }
  function formatHeading(id) {
    const el = document.getElementById(id);
    const a = el.selectionStart, v = el.value;
    const start = v.lastIndexOf('\n', a - 1) + 1;
    if (v.slice(start, start + 3) === '## ') { el.value = v.slice(0, start) + v.slice(start + 3); }
    else { el.value = v.slice(0, start) + '## ' + v.slice(start); }
    el.focus();
  }

  window.stripMarkup = stripMarkup;
  window.htmlToMarkup = htmlToMarkup;
  window.extractPdfMarkup = extractPdfMarkup;
  window.formatSelection = formatSelection;
  window.formatHeading = formatHeading;
})();
