/**
 * Helper keamanan untuk mencegah XSS.
 * Dimuat (setelah DOMPurify) di <head> semua halaman.
 *
 *  esc(v)           -> escape teks biasa sebelum disisipkan ke template innerHTML / atribut
 *  safeUrl(u)       -> hanya izinkan http(s)/mailto/tel/path relatif; selain itu '#'
 *  sanitizeHTML(h)  -> bersihkan HTML kaya (isi berita, profil, sejarah) dengan DOMPurify
 */
(function () {
  var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

  window.esc = function (v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"'`]/g, function (c) { return MAP[c]; });
  };

  window.safeUrl = function (u) {
    var s = String(u || '').trim();
    if (!s) return '#';
    if (/^(https?:|mailto:|tel:|\/|\.\/|\.\.\/|#)/i.test(s) || !/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
    return '#';
  };

  // Ikon SVG kecil (pengganti emoji)
  function ico(p) {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px">' + p + '</svg>';
  }
  window.ICONS = {
    pin: ico('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
    clock: ico('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>')
  };

  window.sanitizeHTML = function (html) {
    if (window.DOMPurify) {
      return window.DOMPurify.sanitize(String(html || ''), { ADD_ATTR: ['target'] });
    }
    // DOMPurify gagal dimuat: fallback aman = tampilkan sebagai teks.
    return window.esc(html);
  };
  // Teks biasa berpenanda -> HTML aman. Baris kosong = paragraf, "## " = judul,
  // **tebal**, *miring*, "- " / "1. " = daftar. Semua teks di-escape lebih dulu.
  window.formatPlainText = function (raw) {
    const inl = (t) => window.esc(t)
      .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
    return String(raw || '').replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
      const h = b.match(/^#{1,3}\s+([^\n]+)$/);
      if (h) return '<h3>' + inl(h[1]) + '</h3>';
      const lines = b.split('\n');
      if (lines.every(l => /^[-•]\s+/.test(l))) return '<ul>' + lines.map(l => '<li>' + inl(l.replace(/^[-•]\s+/, '')) + '</li>').join('') + '</ul>';
      if (lines.every(l => /^\d+[.)]\s+/.test(l))) return '<ol>' + lines.map(l => '<li>' + inl(l.replace(/^\d+[.)]\s+/, '')) + '</li>').join('') + '</ol>';
      return '<p>' + inl(b) + '</p>';
    }).join('');
  };
  // Cari nama penulis di awal isi (baris pendek seperti "Nama (Universitas)" atau "Oleh: Nama").
  // Mengembalikan { author, content } dengan baris judul-ulang & baris penulis sudah dibuang.
  window.detectAuthor = function (content, title) {
    const raw = String(content || '');
    const strip = (t) => String(t || '').replace(/^#{1,3}\s+/, '').replace(/\*+/g, '').trim();
    const paras = raw.replace(/\r/g, '').split(/\n{2,}/);
    let i = 0;
    while (i < paras.length && !paras[i].trim()) i++;
    // judul yang diulang di awal isi
    if (title && i < paras.length && strip(paras[i]).toLowerCase() === String(title).trim().toLowerCase()) i++;
    for (let k = i; k < Math.min(i + 2, paras.length); k++) {
      const line = strip(paras[k]).replace(/\s+/g, ' ');
      if (!line || line.length < 3 || line.length > 120) continue;
      if (/[.!?…,:;"”]$/.test(line) || /^["“‘']/.test(line)) continue;
      const byPrefix = /^(oleh|penulis|karya|by)\b[:\s]+/i;
      if (/\([^)]{2,}\)\s*$/.test(line) || byPrefix.test(line)) {
        const author = line.replace(byPrefix, '').trim();
        const rest = paras.slice(0, i).concat(paras.slice(k + 1)).join('\n\n').trim();
        return { author, content: rest };
      }
    }
    return { author: '', content: paras.slice(i).join('\n\n').trim() };
  };
})();
