#!/usr/bin/env python3
"""
Unggah situs ke cPanel lewat FTP/FTPS. Kredensial dibaca dari file .env.deploy (tidak ikut Git).

  python scripts/deploy_ftp.py --dry-run   # hanya daftar file yang akan diunggah
  python scripts/deploy_ftp.py --check     # tes koneksi + lihat isi folder tujuan (tanpa unggah)
  python scripts/deploy_ftp.py             # unggah

.env.deploy:
  FTP_SERVER=202.52.146.137      (atau imabamalang.com setelah propagasi)
  FTP_USERNAME=...
  FTP_PASSWORD=...
  FTP_DIR=public_html            (opsional; folder tujuan relatif ke home akun FTP)
  FTP_TLS=1                      (opsional; 1 = FTPS, 0 = FTP biasa. Default 1, otomatis turun ke FTP biasa jika gagal)
"""
import ftplib, io, os, ssl, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

def load_env(path='.env.deploy'):
    env = {}
    if not os.path.exists(path):
        sys.exit(f'File {path} belum ada. Salin dari .env.deploy.example lalu isi.')
    for line in open(path, encoding='utf-8'):
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, v = line.split('=', 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env

def site_files():
    files = glob.glob('*.html') + ['og.php', 'robots.txt', 'sitemap.xml', '.htaccess']
    for d in ('admin', 'css', 'js', 'img'):
        for base, _, names in os.walk(d):
            files += [os.path.join(base, n) for n in names]
    return sorted(f.replace('\\', '/') for f in files if os.path.isfile(f))

def connect(env):
    host, user, pwd = env.get('FTP_SERVER'), env.get('FTP_USERNAME'), env.get('FTP_PASSWORD')
    if not (host and user and pwd):
        sys.exit('FTP_SERVER, FTP_USERNAME, dan FTP_PASSWORD wajib diisi di .env.deploy')
    want_tls = env.get('FTP_TLS', '1') != '0'
    if want_tls:
        try:
            ctx = ssl.create_default_context()
            # Alamat IP / sertifikat bersama: nama sertifikat tidak cocok, jadi verifikasi dimatikan.
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            ftp = ftplib.FTP_TLS(context=ctx, timeout=30)
            ftp.connect(host, 21)
            ftp.login(user, pwd)
            ftp.prot_p()
            print('Terhubung (FTPS).')
            return ftp
        except Exception as e:
            print(f'FTPS gagal ({type(e).__name__}: {e}); mencoba FTP biasa...')
    ftp = ftplib.FTP(timeout=30)
    ftp.connect(host, 21)
    ftp.login(user, pwd)
    print('Terhubung (FTP biasa, tidak terenkripsi).')
    return ftp

def ensure_dir(ftp, path, cache):
    if path in ('', '.') or path in cache:
        return
    parent = os.path.dirname(path)
    ensure_dir(ftp, parent, cache)
    try:
        ftp.mkd(path)
    except ftplib.error_perm:
        pass  # sudah ada
    cache.add(path)

CP_END = '# END cPanel-generated php ini directives, do not edit'

def merged_htaccess(ftp):
    """Pertahankan blok pengaturan PHP buatan cPanel di .htaccess server, lalu tambahkan aturan situs."""
    local = open('.htaccess', 'rb').read().decode('utf-8')
    buf = io.BytesIO()
    try:
        ftp.retrbinary('RETR .htaccess', buf.write)
    except ftplib.error_perm:
        return local.encode('utf-8')
    remote = buf.getvalue().decode('utf-8', 'replace')
    if 'BEGIN cPanel-generated' in remote and CP_END in remote:
        block = remote[:remote.index(CP_END) + len(CP_END)]
        print('  (.htaccess: blok cPanel di server dipertahankan)')
        return (block + '\n\n' + local).encode('utf-8')
    return local.encode('utf-8')

def main():
    args = set(sys.argv[1:])
    files = site_files()
    if '--dry-run' in args:
        print(f'{len(files)} file akan diunggah:')
        for f in files: print(' ', f)
        return
    env = load_env()
    ftp = connect(env)
    target = env.get('FTP_DIR', 'public_html').strip('/')
    print('Folder awal akun:', ftp.pwd())
    if target:
        try:
            ftp.cwd(target)
        except ftplib.error_perm:
            print(f'Folder "{target}" tidak ditemukan. Isi folder awal:')
            for n in ftp.nlst(): print(' ', n)
            sys.exit('Atur FTP_DIR di .env.deploy (kosongkan jika akun FTP sudah langsung di folder situs).')
    print('Folder tujuan:', ftp.pwd())
    if '--check' in args:
        print('Isi folder tujuan:')
        for n in ftp.nlst(): print(' ', n)
        ftp.quit(); return
    made = set()
    ok = 0
    for f in files:
        ensure_dir(ftp, os.path.dirname(f), made)
        if f == '.htaccess':
            ftp.storbinary('STOR ' + f, io.BytesIO(merged_htaccess(ftp)))
        else:
            with open(f, 'rb') as fh:
                ftp.storbinary('STOR ' + f, fh)
        ok += 1
        print(f'[{ok}/{len(files)}] {f}')
    ftp.quit()
    print(f'Selesai: {ok} file terunggah.')

if __name__ == '__main__':
    main()
