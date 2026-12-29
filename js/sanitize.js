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
})();
