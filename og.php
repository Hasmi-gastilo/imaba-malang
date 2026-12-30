<?php
/**
 * Pratinjau link (WhatsApp, Facebook, Telegram, dll.) untuk halaman detail berita/artikel/cerpen dan agenda.
 * Halaman detail dibuat lewat JavaScript sehingga crawler media sosial tidak melihat isinya;
 * .htaccess mengarahkan crawler ke file ini, pengunjung biasa tetap memakai halaman statis.
 * Hanya memakai kunci publik (anon) dan hanya membaca berita yang sudah dipublish.
 */
const SB_URL = 'https://gwbmnpjtdhoqwjiiozmd.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3Ym1ucGp0ZGhvcXdqaWlvem1kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg2OTczMTksImV4cCI6MjEwNDI3MzMxOX0.RnTRYSzIkhqRpvXVRPy8R4HtVSWXVpJEe2tRgO_MEL8';
const SITE   = 'DPW IMABA Malang';

$type = ($_GET['type'] ?? '') === 'agenda' ? 'agenda' : 'berita';
$id   = $_GET['id'] ?? '';
$page = $type === 'agenda' ? 'agenda-detail.html' : 'berita-detail.html';

function fallback(string $page): void {      // data tak ditemukan: tampilkan halaman statis biasa
    header('Content-Type: text/html; charset=utf-8');
    readfile(__DIR__ . '/' . $page);
    exit;
}
if (!preg_match('/^[0-9a-fA-F-]{36}$/', $id)) fallback($page);

function sb_get(string $path): ?array {
    $cache = sys_get_temp_dir() . '/imaba_og_' . md5($path) . '.json';
    if (is_file($cache) && time() - filemtime($cache) < 300) return json_decode(file_get_contents($cache), true);
    $headers = ['apikey: ' . SB_KEY, 'Authorization: Bearer ' . SB_KEY];
    $url = SB_URL . '/rest/v1/' . $path;
    $body = false;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 5, CURLOPT_CONNECTTIMEOUT => 3]);
        $body = curl_exec($ch);
        curl_close($ch);
    } else {
        $ctx = stream_context_create(['http' => ['header' => implode("\r\n", $headers), 'timeout' => 5]]);
        $body = @file_get_contents($url, false, $ctx);
    }
    $data = $body ? json_decode($body, true) : null;
    if (is_array($data)) @file_put_contents($cache, json_encode($data));
    return is_array($data) ? $data : null;
}

function strip_md(string $s): string {
    return trim(preg_replace('/\*+/', '', preg_replace('/^#{1,3}\s+/m', '', $s)));
}
function cut(string $s, int $n): string {
    $s = trim(preg_replace('/\s+/u', ' ', $s));
    return mb_strlen($s) > $n ? rtrim(mb_substr($s, 0, $n - 1)) . '…' : $s;
}
// Sama dengan detectAuthor() di js/sanitize.js: nama penulis di awal isi cerpen/artikel lama
function detect_author(string $content, string $title): array {
    $paras = preg_split('/\n{2,}/', str_replace("\r", '', $content));
    $i = 0;
    while ($i < count($paras) && trim($paras[$i]) === '') $i++;
    if ($title !== '' && $i < count($paras) && mb_strtolower(strip_md($paras[$i])) === mb_strtolower(trim($title))) $i++;
    for ($k = $i; $k < min($i + 2, count($paras)); $k++) {
        $line = trim(preg_replace('/\s+/u', ' ', strip_md($paras[$k])));
        $len = mb_strlen($line);
        if ($len < 3 || $len > 120) continue;
        if (preg_match('/[.!?…,:;"”]$/u', $line) || preg_match('/^["“‘\']/u', $line)) continue;
        $by = '/^(oleh|penulis|karya|by)\b[:\s]+/iu';
        if (preg_match('/\([^)]{2,}\)\s*$/u', $line) || preg_match($by, $line)) {
            $rest = array_merge(array_slice($paras, 0, $i), array_slice($paras, $k + 1));
            return [trim(preg_replace($by, '', $line)), trim(implode("\n\n", $rest))];
        }
    }
    return ['', trim(implode("\n\n", array_slice($paras, $i)))];
}
function abs_url(?string $u, string $origin): string {
    if (!$u) return $origin . '/img/og-image.png';
    if (preg_match('#^https?://#i', $u)) return $u;
    return $origin . '/' . ltrim($u, '/');
}
function id_date(string $d): string {
    $m = ['', 'Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    $t = strtotime($d);
    return $t ? date('j', $t) . ' ' . $m[(int)date('n', $t)] . ' ' . date('Y', $t) : $d;
}

$host   = preg_replace('/[^a-zA-Z0-9.:-]/', '', $_SERVER['HTTP_HOST'] ?? 'imabamalang.com');
$origin = 'https://' . $host;
$url    = $origin . '/' . $page . '?id=' . $id;

if ($type === 'agenda') {
    $rows = sb_get('events?id=eq.' . $id . '&select=title,description,date,start_time,location,poster&limit=1');
    if (!$rows) fallback($page);
    $r = $rows[0];
    $title = trim($r['title'] ?? '');
    $info = array_filter([!empty($r['date']) ? id_date($r['date']) : '', $r['location'] ?? '']);
    $desc = 'Agenda' . ($info ? ': ' . implode(' • ', $info) : '') . '. ' . strip_md($r['description'] ?? '');
    $image = abs_url($r['poster'] ?? '', $origin);
} else {
    $rows = sb_get('news?id=eq.' . $id . '&is_published=eq.true&select=title,excerpt,thumbnail,category,author,content&limit=1');
    if (!$rows) fallback($page);
    $r = $rows[0];
    $title = trim($r['title'] ?? '');
    $cat = trim($r['category'] ?? 'Berita');
    $author = trim($r['author'] ?? '');
    $content = $r['content'] ?? '';
    if (in_array($cat, ['Cerpen', 'Artikel'], true)) {
        [$det, $content] = detect_author($content, $title);   // selalu buang judul/baris penulis dari isi
        if ($author === '') $author = $det;
    }
    // Ringkasan lama dari impor memuat judul/nama penulis: pakai isi tulisan yang sudah dibersihkan
    $exc = trim($r['excerpt'] ?? '');
    $bad = $exc === '' || ($title !== '' && mb_stripos($exc, $title) === 0) || ($author !== '' && mb_stripos($exc, $author) !== false);
    $body = $bad ? strip_md($content) : $exc;
    $desc = ($author !== '' ? "$cat oleh $author — " : '') . $body;
    $image = abs_url($r['thumbnail'] ?? '', $origin);
}
if ($title === '') fallback($page);
$desc = cut($desc, 200);

$h = fn(string $s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: public, max-age=300');
$t = $h($title); $d = $h($desc); $u = $h($url); $i = $h($image); $site = $h(SITE);
echo <<<HTML
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>{$t} - {$site}</title>
<meta name="description" content="{$d}">
<link rel="canonical" href="{$u}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="{$site}">
<meta property="og:locale" content="id_ID">
<meta property="og:url" content="{$u}">
<meta property="og:title" content="{$t}">
<meta property="og:description" content="{$d}">
<meta property="og:image" content="{$i}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{$t}">
<meta name="twitter:description" content="{$d}">
<meta name="twitter:image" content="{$i}">
</head>
<body>
<h1>{$t}</h1>
<p>{$d}</p>
<p><a href="{$u}">Buka halaman</a></p>
</body>
</html>
HTML;
