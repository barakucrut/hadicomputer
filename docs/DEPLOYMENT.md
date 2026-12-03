# Deploy rigspace.id ke Server

> Panduan memindahkan **kode + database + semua foto/banner** ke server produksi sehingga
> tampilan di server **persis sama** dengan lokal. Aturan pengembangan tetap di [`AGENTS.md`](../AGENTS.md).

**Direktori aplikasi produksi yang dikonfirmasi: `/var/www/rigspace`.** Jalankan perintah update, build, dan PM2 dari direktori ini. Lokasi `/srv/rigspace/shared` dalam contoh di bawah adalah usulan penyimpanan persisten/backup terpisah, belum dikonfirmasi sebagai lokasi aktual server; periksa symlink `public/uploads` sebelum mengubahnya.

---

## 1. Ukuran yang Dipindahkan (diukur 21 November 2026)

| Bagian | Isi | Ukuran | Cara kirim |
|---|---|---|---|
| Kode (git) | 392 file ter-track (src, prisma, docs, `public/images`, `public/platform`) | ±25 MB | `git push` / `git clone` |
| └ `public/images` | logo & foto bawaan prototype | 10 MB | ikut git |
| └ `public/platform` | gambar landing page rigspace.id | 272 KB | ikut git |
| └ `docs/` | dokumen, aset brand, screenshot | 11 MB | ikut git (tidak dipakai saat runtime) |
| **Foto upload** `public/uploads` | **521 file** | **23 MB** | **ikut git khusus deploy pertama**, lalu dikeluarkan (Bagian 2) |
| └ `products/` | 502 file (hampir semua WebP) | 22 MB | |
| └ `logos/` | 14 file | 1,1 MB | |
| └ `banners/` | 5 file | 152 KB | |
| Database `hadicomputer` | 21 tabel, ±3 MB (lihat rincian di bawah) | ±3 MB, dump SQL ±1–2 MB | `mysqldump` → import |
| `.upload-backups/` | foto asli sebelum dioptimasi / dibersihkan (untuk rollback) | 3,3 MB | opsional |
| `node_modules` / `.next` | dibuat ulang di server | 837 MB / 580 MB | **jangan dikirim** |

**Total yang benar-benar dikirim: ±50 MB** (repo ±48 MB termasuk foto + dump DB ±2 MB).

### Isi database saat ini

| Toko (slug) | Produk aktif | Banner |
|---|---|---|
| `plazabitcom` | 250 | 5 |
| `hadicomputer` | 22 | 3 |
| `ijencomputer` | 22 | 3 |
| `expocomp` | 22 | 3 |

Tabel terbesar: `products` 272 baris (1,8 MB), `product_images` 406, `product_specs` 655, `brands` 74,
`categories` 21, `banners` 14 (+ 12 hotspot), `platform_users` 4, `tenants` 4. Collation semua tabel
`utf8mb4_unicode_ci` (aman untuk MySQL 8+/9 maupun MariaDB 10.6+).

### Audit foto vs database

- Database merujuk **259 file** di `/uploads/...` (10,2 MB). **Semuanya ada di disk — 0 file hilang.**
- 262 file lain tidak dirujuk database (versi lama sebelum dirapikan, foto yang diganti). Tetap ikut
  dikirim agar rollback `scripts/clean-product-photos.ts --revert` masih bisa dipakai di server.
- Tidak ada URL `localhost`/IP lokal/tunnel di data produk, banner, atau pengaturan (hanya di
  `inquiry_logs` yang memang log kunjungan).

---

## 2. Foto: Ikut Git Sekali, Lalu Dikeluarkan

`public/uploads` adalah **data milik toko** (hasil upload CMS), bukan kode. Untuk deploy pertama foto
sengaja **ikut git** agar server cukup `git clone` dan hasilnya persis lokal. Setelah itu foto harus
keluar dari git, karena merchant mulai mengunggah langsung di server.

> ⚠️ **Bahaya utama:** commit yang mengeluarkan `public/uploads` dari git, bila di-`git pull` begitu saja di
> server, akan **menghapus semua foto dari disk server**. Wajib ikuti urutan di Bagian 6.1.

Alur lengkap:

1. Deploy pertama: commit seluruh `public/uploads` → push → clone di server (Bagian 5).
2. Di server: salin foto ke folder persisten `/srv/rigspace/shared/uploads`.
3. Di laptop: `git rm -r --cached public/uploads` + `public/uploads/` di `.gitignore` → commit → push.
4. Di server: `git pull`, lalu `public/uploads` diganti symlink ke folder persisten. Sejak itu foto aman
   dari deploy apa pun dan ikut backup harian bersama database.

Sebelum commit foto: pastikan pekerjaan merapikan foto (mis. Bitcom) sudah selesai, dan dump database
diambil **sesudah** commit foto, supaya isi database cocok dengan foto yang dikirim.

---

## 3. Kebutuhan Server

- Node.js **22 LTS atau 24** (lokal: 24.0.0). `npm` saja (bukan yarn/pnpm).
- MySQL 8+/9 atau MariaDB 10.6+ (lokal: MySQL 9.2).
- Linux x64/arm64. `sharp` memakai binary native → **wajib `npm ci` di server**, jangan menyalin
  `node_modules` dari Mac.
- Akses baca ke repo GitHub `barakucrut/hadicomputer` (private) lewat **deploy key** (Bagian 4.1).
- Reverse proxy (Nginx/Caddy) yang meneruskan header `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto`
  (resolver toko membaca host dari header ini).
- Batas upload proxy **≥ 16 MB** (`MAX_INPUT_BYTES` = 15 MB), contoh Nginx `client_max_body_size 20m;`.
- Proses manager: PM2 atau systemd (`npm start` = `next start --hostname 0.0.0.0`, port 3000).

### Google Analytics 4

Satu property GA4 platform (`NEXT_PUBLIC_PLATFORM_GA_ID`, format `G-XXXXXXXXXX`) melacak landing
`rigspace.id` **dan** semua etalase toko. Pembeda: parameter `tenant` (slug toko, atau `platform` untuk
landing). Sekali saja di GA4:

1. **Admin → Custom definitions → Create custom dimension**: nama `Toko`, scope *Event*, parameter `tenant`.
2. **Admin → Events** (muncul setelah ada data) → tandai `generate_lead` sebagai **Key event**.
3. Opsional: custom dimension event `location`, `plan`, `method`, `section` untuk laporan lebih rinci.

Event landing page:

| Event | Kapan | Parameter |
|---|---|---|
| `cta_click` | Klik "Minta Demo" (nav, hero, footer) | `location` |
| `select_plan` | Klik tombol paket di Harga | `plan` (starter/pro/enterprise), `location` |
| `generate_lead` | Form demo terkirim / klik WhatsApp sales | `method` (form/whatsapp), `plan`, `location` |
| `form_start` / `form_error` | Mulai isi form / form ditolak | `form`, `status` |
| `try_store_name` / `try_brand_color` | Coba hero interaktif | `color` |
| `faq_open` | Buka pertanyaan FAQ | `question` |
| `section_view` | Section terlihat (sekali per kunjungan) | `section` |
| `nav_click` / `login_click` | Klik menu / Masuk CMS | `target`, `location` |

Tidak ada data pribadi (nama toko, nomor WA, kota) yang dikirim ke GA.

### DNS & SSL (Cloudflare)

| Record | Nilai |
|---|---|
| `A rigspace.id` | IP server |
| `A *.rigspace.id` | IP server (wildcard → semua etalase `{slug}.rigspace.id`) |

Sertifikat wildcard `*.rigspace.id` butuh DNS challenge (Cloudflare proxy + SSL "Full (strict)" +
Origin Certificate, atau certbot `--dns-cloudflare`).

---

## 4. Environment Variable Produksi

Buat `.env` di server (tidak pernah di-commit). Daftar lengkap ada di [`.env.example`](../.env.example).

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ✅ | `mysql://user:pass@host:3306/hadicomputer` |
| `ADMIN_JWT_SECRET` | ✅ | acak ≥ 32 karakter (`openssl rand -base64 48`) |
| `GOD_MODE_JWT_SECRET` | ✅ | acak, **berbeda** dari `ADMIN_JWT_SECRET` |
| `DEMO_LINK_SECRET` | ✅ | acak; mengganti nilainya = semua link demo lama mati |
| `GOD_MODE_USER` / `GOD_MODE_PASSWORD` | ✅ | superadmin cadangan; password kuat (8–72 karakter) |
| `NEXT_PUBLIC_PLATFORM_ROOT_DOMAIN` | ✅ | `rigspace.id` (dibaca saat build) |
| `NEXT_PUBLIC_SITE_URL` | ✅ | `https://rigspace.id` |
| `NEXT_PUBLIC_PLATFORM_GA_ID` | – | GA4 platform; kosong = nonaktif |
| `PM2_HOME` | – | Lokasi daemon PM2 bila berbeda dari `~/.pm2`, untuk pembacaan daftar proses pada dashboard Superadmin. |

> ⚠️ Kode punya secret cadangan bawaan untuk development. **Di produksi ketiga secret wajib diisi**,
> kalau tidak siapa pun yang membaca repo bisa memalsukan sesi login.
> `NEXT_PUBLIC_*` ditanam saat `npm run build` — ubah nilainya = build ulang.

### 4.1 Deploy Key GitHub (akses clone dari server)

Deploy key = SSH key milik **server**, hanya untuk **satu repo**, **read-only**. Lebih aman daripada
memakai akun/token pribadi: bila server bermasalah, cukup hapus key-nya di GitHub.

```bash
# Di server (sebagai user yang menjalankan aplikasi)
ssh-keygen -t ed25519 -C "rigspace-server-deploy" -f ~/.ssh/rigspace_deploy -N ""
cat ~/.ssh/rigspace_deploy.pub        # salin isinya

cat >> ~/.ssh/config <<'CFG'
Host github-rigspace
  HostName github.com
  User git
  IdentityFile ~/.ssh/rigspace_deploy
  IdentitiesOnly yes
CFG

ssh -T github-rigspace                # balasan "successfully authenticated" = berhasil
```

Di GitHub: repo → **Settings → Deploy keys → Add deploy key** → tempel isi `.pub`, beri judul
"rigspace server", **jangan centang "Allow write access"**. Private key (`rigspace_deploy` tanpa `.pub`)
tidak pernah keluar dari server.

Clone pertama memakai alias host di atas: `git clone git@github-rigspace:barakucrut/hadicomputer.git /var/www/rigspace`. Jangan clone ulang bila aplikasi sudah ada.

---

## 5. Langkah Deploy Pertama (data persis seperti lokal)

### 5.1 Di laptop (sumber)

```bash
# a. Commit kode + seluruh foto, lalu push branch yang akan di-deploy
git add -A && git commit -m "chore(deploy): snapshot foto upload untuk deploy pertama"
git push -u origin <branch>

# b. Dump database lengkap (struktur + data) — diambil SESUDAH commit foto
mysqldump --single-transaction --routines --triggers --no-tablespaces \
  --default-character-set=utf8mb4 -u <user> -p hadicomputer > rigspace-db.sql

# c. Manifest checksum semua foto (untuk membuktikan foto di server identik)
find public/uploads -type f ! -name .DS_Store -print0 | sort -z | xargs -0 shasum -a 256 > uploads.sha256
wc -l uploads.sha256   # harus 521 (per 21 Nov 2026)
```

### 5.2 Kirim dump DB ke server

Dump database **tidak** masuk git (berisi data akun & hash password).

```bash
scp rigspace-db.sql uploads.sha256 user@server:/srv/rigspace/shared/
```

### 5.3 Di server

```bash
mkdir -p /srv/rigspace/shared /var/www
# Hanya untuk deploy pertama bila direktori aplikasi belum ada.
git clone git@github-rigspace:barakucrut/hadicomputer.git /var/www/rigspace
cd /var/www/rigspace
git checkout <branch>

# .env produksi (lihat Bagian 4)
nano .env

# Dependensi (sharp & Prisma butuh binary Linux)
npm ci

# Database: BACKUP dulu bila sudah ada isinya, lalu import
mysqldump -u <user> -p hadicomputer > /srv/rigspace/shared/backup-sebelum-deploy.sql   # bila DB sudah ada
mysql -u <user> -p -e "CREATE DATABASE IF NOT EXISTS hadicomputer CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql -u <user> -p hadicomputer < /srv/rigspace/shared/rigspace-db.sql

# Pastikan schema = kode (output harus kosong / "No difference")
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script

# Build & jalankan
npm run build
pm2 start npm --name rigspace -- start && pm2 save
```

### 5.4 Verifikasi "persis sama"

```bash
# Semua foto identik (setiap baris harus OK, tidak ada FAILED)
cd /var/www/rigspace && sha256sum -c /srv/rigspace/shared/uploads.sha256 | grep -v ': OK$' || echo "SEMUA FOTO IDENTIK"
find public/uploads/ -type f | wc -l     # 521
```

Lalu buka di browser:

- [ ] `https://rigspace.id` → landing page (hero, gambar template, form Minta Demo).
- [ ] `https://plazabitcom.rigspace.id` → 5 banner & foto produk sama dengan lokal.
- [ ] Toko lain (`hadicomputer`, `ijencomputer`, `expocomp`) → 3 banner masing-masing.
- [ ] `https://alamat-ngawur.rigspace.id` → "Toko tidak ditemukan".
- [ ] `/admin` & `/god-mode` bisa login; upload 1 foto uji → tampil → hapus lagi.
- [ ] Toko berstatus DEMO tampil "Segera hadir" untuk pengunjung anonim.

---

## 6. Deploy Berikutnya (server sudah berisi data nyata)

### 6.1 Sekali saja: mengeluarkan foto dari git (urutan wajib)

```bash
# 1) SERVER — amankan foto ke folder persisten SEBELUM pull apa pun
cd /var/www/rigspace
cp -a public/uploads /srv/rigspace/shared/uploads
find /srv/rigspace/shared/uploads -type f | wc -l     # >= 521

# 2) LAPTOP — keluarkan dari git (file di laptop TIDAK terhapus)
git rm -r --cached public/uploads
echo "public/uploads/" >> .gitignore
git commit -m "chore(deploy): keluarkan public/uploads dari git" && git push

# 3) SERVER — pull (foto di public/uploads ikut terhapus oleh git), lalu pasang symlink
git pull
rm -rf public/uploads && ln -s /srv/rigspace/shared/uploads public/uploads
pm2 restart rigspace
sha256sum -c /srv/rigspace/shared/uploads.sha256 | grep -v ': OK$' || echo "SEMUA FOTO IDENTIK"
```

Foto yang sempat diunggah merchant di antara langkah 1 dan 3 ikut tersalin bila langkah 1 diulang
tepat sebelum `git pull` (gunakan `rsync -a public/uploads/ /srv/rigspace/shared/uploads/`).

### 6.2 Deploy kode rutin

Setelah live, **jangan menimpa database & foto server dengan data lokal** — data merchant di server
lebih baru. Yang dikirim hanya kode + perubahan schema:

```bash
cd /var/www/rigspace
mysqldump -u <user> -p hadicomputer > /srv/rigspace/shared/backup-$(date +%F).sql
git pull
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script > /tmp/x.sql
cat /tmp/x.sql          # BACA dulu, pastikan tidak ada DROP yang tidak disengaja
npx prisma db execute --file /tmp/x.sql
npm ci && npm run build && pm2 restart rigspace
```

File SQL perubahan schema yang sudah pernah dibuat disimpan di [`docs/deploy/sql/`](deploy/sql/)
sebagai referensi (urut tanggal). Cara paling aman tetap `migrate diff` terhadap database server,
karena hasilnya selalu sesuai kondisi server saat itu.

## 7. Backup Rutin

- Harian: `mysqldump` + `rsync` folder `shared/uploads` ke penyimpanan lain (keduanya satu paket).
- Simpan minimal 7 hari terakhir; uji restore sesekali.

## 8. Dashboard Server & Audit Storage

Menu **God-Mode → Server & Storage** (`/god-mode/server`) tersedia hanya untuk Superadmin. Metrik berasal dari mesin dan proses Node.js yang melayani aplikasi. Di development, angka menunjukkan laptop lokal. Sesudah kode dideploy dan proses aplikasi direstart, angka menunjukkan lingkungan server tersebut.

- CPU mesin adalah rata-rata penggunaan core selama interval pengukuran. CPU proses 100% setara satu core. RAM proses menggunakan RSS, dengan heap JavaScript ditampilkan terpisah.
- RAM tersedia Linux memakai `/proc/meminfo` (`MemAvailable`). macOS memakai estimasi halaman free + inactive + speculative dari `vm_stat`; metode ditampilkan di kartu. Dalam container, metrik OS bisa mencerminkan host; dashboard ini tidak menggantikan metrik limit cgroup/container.
- Disk utama memakai `statfs()` pada filesystem direktori aplikasi. Daftar partisi berasal dari `df -kP`; partisi/APFS dapat berbagi kapasitas dan tidak dijumlahkan. Mount upload persisten yang terpisah dapat dilihat pada daftar partisi.
- Kolektor mulai melalui `src/instrumentation.ts`. Riwayat maksimal 1.440 sampel / 24 jam disimpan dalam RAM per proses dan direset saat restart. Pada cluster PM2, setiap worker memiliki riwayat sendiri; PID dan hostname ditampilkan. Dashboard memperbarui data setiap 30 detik saat tab terlihat; snapshot metrik dicache 10 detik.
- PM2 hanya dibaca bila socket daemon sudah ada di `${PM2_HOME:-~/.pm2}`. Aplikasi harus berjalan dengan akun OS yang dapat membaca daemon dan memiliki perintah `pm2` di PATH. Hanya nama, status, RAM, CPU, restart, serta uptime yang dikembalikan; environment PM2 tidak dikirim ke browser. Bila PM2 tidak tersedia, metrik proses Rigspace tetap tampil.
- Ukuran database berasal dari `information_schema.TABLES` untuk `DATABASE()` saat ini, mencakup data + indeks. Ini berbeda dari ukuran file fisik MySQL, binlog, dan backup. Jumlah baris adalah estimasi engine. Akun database perlu dapat membaca metadata tabel miliknya.
- Aktivitas aplikasi menampilkan jumlah merchant, produk, klik WhatsApp, pembukaan demo, dan permintaan demo dalam 30 hari berjalan. Kunjungan etalase / pengunjung unik tetap dilihat lewat GA4.

Audit storage dijalankan manual melalui tab **Audit Storage** atau CLI berikut. Output JSON dapat diunduh dari dashboard.

```bash
npm run audit:storage -- /tmp/rigspace-storage-audit.json
```

Audit membaca semua referensi gambar pada database, termasuk draft, arsip, soft delete, pengaturan SEO, merek, testimoni, serta portofolio. Aset Starter Pack dan referensi literal dalam `src`/`scripts` dilindungi. Manifest JSON di `.upload-backups` melindungi foto yang masih diperlukan untuk rollback. Salin manifest tersebut ke server bila rollback masih digunakan. Bila referensi kode/manifest gagal dibaca, laporan ditandai parsial dan file tanpa referensi dilindungi dari klasifikasi kandidat.

Kandidat tinjau berumur minimal 7 hari dan belum ditemukan referensinya oleh audit. Audit ini membaca data tanpa menghapus file atau merchant. Duplikat memakai SHA-256 untuk file berukuran sama; estimasi deduplikasi dapat bertumpang tindih dengan kategori lain. Ukuran folder adalah ukuran logis file reguler, dengan symlink di dalam folder dilewati. Symlink root `public/uploads` ke penyimpanan persisten didukung. File yang dirujuk beberapa merchant dihitung satu kali secara global; total referensi per merchant bisa tumpang tindih. Folder besar seperti `node_modules` dan `.next` dipindai hanya saat audit manual, bukan setiap refresh dashboard.

Audit memerlukan checkout sumber lengkap sesuai panduan deploy ini. Pembacaan filesystem dilakukan saat runtime dan dikecualikan dari tracing bundler agar upload, cache, serta dependencies tidak ikut disalin sebagai aset route. Cache laporan dan single-flight audit berlaku per proses; cache direset saat restart. Untuk menyimpan hasil lintas restart, unduh JSON atau simpan output CLI ke direktori laporan internal yang di-backup.

## 9. Sales Workspace fase 1–2 (Baileys)

Kode berada di `/var/www/rigspace`. Dashboard Next.js dan worker WhatsApp merupakan dua proses PM2 terpisah; worker tidak dijalankan dari `instrumentation.ts`. Paket `tsx` adalah dependensi runtime untuk worker ESM. Baileys dipin ke `7.0.0-rc13`, mengikuti versi lockfile engine `ai-chat-aminesapps` yang dijadikan referensi. Tidak ada sesi/kredensial aplikasi lama yang disalin.

**Sebelum menjalankan kode baru**, backup database dan upload, lalu baca dan terapkan SQL penambahan tabel:

```bash
cd /var/www/rigspace
# Setelah git pull --ff-only origin main dan backup sesuai Bagian 6:
cat docs/deploy/sql/2026-12-03-01-sales-foundation.sql
npx prisma db execute --file docs/deploy/sql/2026-12-03-01-sales-foundation.sql
npm ci
npm run build
```

SQL hanya dijalankan sekali pada database yang belum memiliki tabel `sales_*`. Jika tabel sudah ada, gunakan `migrate diff` terhadap database server sesuai Bagian 6; jangan menjalankan ulang seluruh CREATE TABLE. Jangan menjalankan seed atau mengimpor database lokal ke produksi.

Buat direktori sesi di luar web root, sebagai user OS yang menjalankan PM2 (mis. `jember`):

```bash
sudo install -d -m 700 -o "$(id -un)" -g "$(id -gn)" /var/lib/rigspace/sales-auth
```

Tambahkan ke `.env` produksi:

```dotenv
SALES_WORKER_ENABLED=1
SALES_AUTH_DIR=/var/lib/rigspace/sales-auth
```

| Variabel | Keterangan |
|---|---|
| `SALES_WORKER_ENABLED` | `1` mengizinkan proses worker mulai. Default selain `1` menolak startup; ini tidak membuka mode pengiriman live. |
| `SALES_AUTH_DIR` | Direktori privat persisten untuk sesi per profil, default development `.sales-auth`. Wajib terpisah dari sesi aplikasi lain dan di luar `public`. |

Jalankan satu instance worker saja:

```bash
cd /var/www/rigspace
pm2 restart rigspace --update-env
# Pertama kali:
pm2 start npm --name rigspace-sales -- run sales:worker
pm2 save
pm2 logs rigspace-sales --lines 50 --nostream
# Pada deploy berikutnya, gunakan pm2 restart rigspace-sales --update-env.
```

Lease database mencegah dua worker aktif, heartbeat kedaluwarsa setelah 30 detik. Jangan memakai PM2 cluster untuk worker. Worker mengambil permintaan koneksi dan pesan dari database; tidak membuka port HTTP tambahan. QR hanya tersedia kepada pemilik sesi atau Superadmin, memiliki masa berlaku, dan tidak disimpan di file publik. Sesi otomatis dipulihkan bila `desiredOnline` masih aktif. Putuskan menutup socket serta membatalkan antrean, tetapi mempertahankan sesi; untuk mencabut perangkat sepenuhnya, gunakan Perangkat tertaut di WhatsApp. Sesi logged-out dipindahkan ke direktori privat berakhiran `.logged-out-*` untuk mengizinkan pairing ulang; kelola retensi backup sesi tersebut secara manual.

Di `/god-mode/sales`:

1. Pilih WhatsApp & Pengaturan, simpan nama/gaya bahasa/panduan produk dan harga. Superadmin dapat membuat profil untuk akun tim aktif; CMO memantau profil tim tanpa mengendalikan nomornya.
2. Tambahkan nomor penguji yang memang bersedia menerima pengujian. Skenario penguji terpisah dari panduan marketing.
3. Tambah prospek dengan nomor yang sama, tandai Prospek pengujian, lalu hubungkan WhatsApp dan pindai QR dari ponsel marketing.
4. Buka inbox dan kirim teks manual. Semua pengiriman, termasuk dari Superadmin, diperiksa ulang oleh API dan worker: test-only, allowlist per profil, pemilik aktif, prospek uji, tidak ditolak/STOP, dan sesi terhubung. Tidak ada AI, blast, follow-up otomatis, atau pembuatan tenant otomatis pada fase ini.
5. Uji STOP, Hentikan Percakapan, jeda seluruh profil, pencabutan nomor uji, dan reconnect. UI memperbarui inbox/status setiap 4 detik saat tab terlihat.

Pesan antre lebih dari 2 menit gagal dan perlu ditinjau; tidak dikirim diam-diam setelah koneksi pulih lama. `SENDING` saat restart berubah menjadi `UNKNOWN`, tanpa pengiriman ulang otomatis. Timeout setelah diserahkan ke WhatsApp juga berstatus belum pasti: periksa WhatsApp sebelum membuat pesan baru. ID request yang sama bersifat idempoten. Tombol stop membatalkan pesan antre, tetapi tidak menarik pesan yang sudah diteruskan ke WhatsApp. `SENT` berarti diteruskan ke WhatsApp; `DELIVERED`/`READ` mengikuti receipt bila tersedia. Fase ini tidak menyediakan impor riwayat lama, unggahan media, atau pengiriman pesan suara; pesan nonteks ditandai agar dibuka di WhatsApp.

Backup **database + direktori sesi** diperlukan untuk pemulihan sales. Sesi berisi kredensial WhatsApp: batasi akses pemilik, jangan commit, jangan tampilkan dalam audit file publik, dan simpan backup secara privat. Retry payload pesan keluar tersimpan di database untuk mendukung permintaan dekripsi ulang maksimal 24 jam; transkrip dipertahankan, tidak ada penghapusan otomatis data sales.

Verifikasi pengembang: `npm test` untuk logika murni; `npm run test:sales-api` hanya terhadap API/database lokal dengan worker dihentikan. Tes integrasi membuat dan membersihkan fixture-nya sendiri, memakai transport palsu, dan tidak menghubungi WhatsApp. `SALES_WORKER_ENABLED=1 npm run sales:worker -- --once` menjalankan satu siklus worker; lakukan hanya saat tidak ada permintaan koneksi/pesan nyata yang menunggu.
