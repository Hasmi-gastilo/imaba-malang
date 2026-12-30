/**
 * Ingat pilihan dark/light mode di semua halaman.
 * Dipasang tepat setelah checkbox #dark-mode-toggle supaya tidak ada kedipan terang.
 */
(function () {
  var KEY = 'imaba-theme';
  var cb = document.getElementById('dark-mode-toggle');
  if (!cb) return;
  try { cb.checked = localStorage.getItem(KEY) === 'dark'; } catch (e) {}
  cb.addEventListener('change', function () {
    try { localStorage.setItem(KEY, cb.checked ? 'dark' : 'light'); } catch (e) {}
  });
  // Tab lain mengubah tema -> ikut berubah
  window.addEventListener('storage', function (ev) {
    if (ev.key === KEY) cb.checked = ev.newValue === 'dark';
  });
  // Kembali lewat tombol Back (bfcache): samakan lagi dengan pilihan tersimpan
  window.addEventListener('pageshow', function () {
    try { cb.checked = localStorage.getItem(KEY) === 'dark'; } catch (e) {}
  });
})();
