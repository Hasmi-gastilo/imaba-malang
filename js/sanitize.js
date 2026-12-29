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

  window.sanitizeHTML = function (html) {
    if (window.DOMPurify) {
      return window.DOMPurify.sanitize(String(html || ''), { ADD_ATTR: ['target'] });
    }
    // DOMPurify gagal dimuat: fallback aman = tampilkan sebagai teks.
    return window.esc(html);
  };
})();
