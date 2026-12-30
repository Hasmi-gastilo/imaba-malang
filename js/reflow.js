/**
 * Merapikan teks hasil impor/tempel dari PDF/Word yang barisnya terpotong keras
 * (tiap baris jadi paragraf sendiri). Baris yang terputus di tengah kalimat disambung,
 * batas paragraf asli dipertahankan. Teks yang sudah rapi dibiarkan apa adanya.
 */
(function () {
  const TERMINAL = /[.!?…:;]["'”’)\]]*$|["”’]$/;
  const OPEN_QUOTE = /^["“‘'—–-]/;

  function reflowText(input, title) {
    let text = String(input || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n');
    let lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';

    // Buang judul yang diulang di awal isi
    if (title && lines.length > 1 && lines[0].toLowerCase() === String(title).trim().toLowerCase()) lines.shift();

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
      const lastLineOfPara = shortPrev || (endsSentence && prev.length < p90 * 0.88) ||
                             (endsSentence && OPEN_QUOTE.test(next));
      if (lastLineOfPara) { paras.push(cur); cur = next; }
      else cur += ' ' + next;
    }
    paras.push(cur);
    return paras.join('\n\n');
  }

  window.reflowText = reflowText;
})();
