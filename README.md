# Saintek CMS — Strapi 5

Sistem manajemen konten (CMS) untuk website kampus Saintek, dibangun di atas **Strapi 5** dan dilengkapi dua plugin lokal:

- **SIAKAD** — Sistem Informasi Akademik (mahasiswa, dosen, mata kuliah, KRS, nilai, absensi, materi ajar, tugas, kuis, dan notifikasi).
- **AI Assistant** — Chatbot AI di Admin Panel yang dapat membaca/mengubah data Strapi melalui *tool calling* serta mengekspor laporan ke Excel.

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Teknologi](#teknologi)
- [Prasyarat](#prasyarat)
- [Instalasi](#instalasi)
- [Konfigurasi Environment](#konfigurasi-environment)
- [Menjalankan Aplikasi](#menjalankan-aplikasi)
- [Struktur Proyek](#struktur-proyek)
- [Content Type CMS](#content-type-cms)
- [Plugin SIAKAD](#plugin-siakad)
- [Plugin AI Assistant](#plugin-ai-assistant)
- [Kustomisasi Admin](#kustomisasi-admin)
- [Dokumentasi API & MCP](#dokumentasi-api--mcp)
- [Scripts Utilitas](#scripts-utilitas)
- [Deployment](#deployment)
- [Catatan Pengembangan](#catatan-pengembangan)

---

## Fitur Utama

- **CMS Website Kampus** — artikel/berita, pengumuman, agenda, prestasi, program studi, fakultas, fasilitas, beasiswa, mitra, testimoni, FAQ, dan halaman dinamis.
- **Homepage Builder** — halaman utama disusun dari *dynamic zone* berisi komponen section (hero, about, stats, programs, news, gallery, agenda, FAQ, contact, CTA, dll).
- **SIAKAD terintegrasi** — KRS (pengajuan/approval/bulk), nilai & perhitungan IPK/IPS/transkrip, absensi, jadwal, bimbingan akademik, materi ajar (progress, bookmark, komentar, rating, download log), tugas, kuis, dan notifikasi.
- **Custom Admin UI** — menu **SIAKAD** berisi dashboard dan manajemen KRS, panel perhitungan nilai real-time pada form Nilai, serta chatbot AI global.
- **AI Assistant** — chatbot berbasis model OpenAI-compatible yang dapat query, agregasi, membuat/mengubah data, dan mengekspor laporan Excel. Semua aksi perubahan data tercatat di **AI Audit Log**.
- **Upload media ke Cloudinary** dan **dokumentasi OpenAPI** (Swagger) untuk seluruh endpoint.

## Teknologi

| Komponen | Keterangan |
|---|---|
| Framework | Strapi `5.34.0` (TypeScript) |
| Runtime | Node.js `>=20 <=24`, npm `>=6` |
| Database | PostgreSQL (default), MySQL/MariaDB, atau SQLite |
| Media | Cloudinary (`@strapi/provider-upload-cloudinary`) |
| Editor | CKEditor 5 (`@_sh/strapi-plugin-ckeditor`) |
| SEO | `@strapi/plugin-seo` |
| AI | `openai` SDK (mendukung base URL OpenAI-compatible), `xlsx` untuk ekspor |
| Admin UI | React 18 + Strapi Design System |

## Prasyarat

- Node.js 20–24 dan npm.
- PostgreSQL (disarankan) atau database lain yang didukung Strapi.
- Akun Cloudinary (untuk unggah media).
- API key penyedia LLM yang kompatibel dengan OpenAI API (untuk AI Assistant).

## Instalasi

```bash
# 1. Clone repositori
git clone <url-repositori> strapi-cms-saintek
cd strapi-cms-saintek

# 2. Install dependency
npm install

# 3. Siapkan environment
cp .env.example .env
# lalu sesuaikan nilai pada .env (lihat bagian Konfigurasi Environment)

# 4. Jalankan mode development
npm run develop
```

Admin panel tersedia di `http://localhost:1337/admin`. Saat pertama kali dijalankan, buat akun administrator.

> **Penting:** nilai `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY`, dan `JWT_SECRET` pada `.env.example` hanya contoh. Selalu buat nilai baru dan jangan commit file `.env`.

## Konfigurasi Environment

Konfigurasi dibaca dari `.env` melalui `config/*.ts`.

### Server

| Variabel | Default | Deskripsi |
|---|---|---|
| `HOST` | `0.0.0.0` | Host server |
| `PORT` | `1337` | Port server |
| `NODE_ENV` | `development` | Mode aplikasi |

### Secret

| Variabel | Deskripsi |
|---|---|
| `APP_KEYS` | Daftar key aplikasi (dipisah koma) |
| `API_TOKEN_SALT` | Salt untuk API token |
| `ADMIN_JWT_SECRET` | Secret JWT admin panel |
| `TRANSFER_TOKEN_SALT` | Salt transfer token |
| `ENCRYPTION_KEY` | Kunci enkripsi data sensitif |
| `JWT_SECRET` | Secret JWT plugin users-permissions |

### Database

| Variabel | Default | Deskripsi |
|---|---|---|
| `DATABASE_CLIENT` | `sqlite` | `postgres`, `mysql`, atau `sqlite` |
| `DATABASE_HOST` | `localhost` | Host database |
| `DATABASE_PORT` | `5432` / `3306` | Port database |
| `DATABASE_NAME` | `strapi` | Nama database |
| `DATABASE_USERNAME` | `strapi` | User database |
| `DATABASE_PASSWORD` | `strapi` | Password database |
| `DATABASE_SSL` | `false` | Aktifkan SSL |
| `DATABASE_SSL_REJECT_UNAUTHORIZED` | `true` | Verifikasi sertifikat SSL |
| `DATABASE_SSL_CA` | – | CA certificate (opsional) |
| `DATABASE_SCHEMA` | `public` | Schema PostgreSQL |
| `DATABASE_POOL_MIN` / `DATABASE_POOL_MAX` | `2` / `10` | Ukuran connection pool |
| `DATABASE_CONNECTION_TIMEOUT` | `60000` | Timeout koneksi (ms) |
| `DATABASE_FILENAME` | `.tmp/data.db` | Lokasi file SQLite |

### Media & AI

| Variabel | Deskripsi |
|---|---|
| `CLOUDINARY_NAME` | Cloud name Cloudinary |
| `CLOUDINARY_KEY` | API key Cloudinary |
| `CLOUDINARY_SECRET` | API secret Cloudinary |
| `OPENAI_API_KEY` | API key penyedia LLM |
| `OPENAI_BASE_URL` | Base URL OpenAI-compatible (opsional) |
| `OPENAI_MODEL` | Nama model (default `gpt-4o-mini`) |
| `GEMINI_API_KEY` | Opsional; tidak dipakai oleh AI Assistant versi saat ini |
| `ENABLE_MCP` | Mengaktifkan plugin MCP (default aktif jika bukan produksi) |

## Menjalankan Aplikasi

| Perintah | Deskripsi |
|---|---|
| `npm run develop` | Menjalankan Strapi dengan auto-reload |
| `npm run start` | Menjalankan Strapi tanpa auto-reload |
| `npm run build` | Build admin panel |
| `npm run console` | Membuka REPL Strapi |
| `npm run deploy` | Deploy via Strapi CLI |
| `npm run upgrade` | Upgrade Strapi ke versi terbaru |

## Struktur Proyek

```text
.
├── config/                     # Konfigurasi Strapi (server, db, plugin, cron, middleware)
├── database/migrations/        # Migrasi database manual
├── public/                     # Aset publik & hasil upload
├── scripts/                    # Utilitas maintenance (check/repair/dump)
├── src/
│   ├── admin/                  # Kustomisasi admin panel
│   │   ├── app.tsx             # Menu SIAKAD, panel nilai realtime, mount chatbot
│   │   ├── extensions/         # Panel sidebar kustom
│   │   └── pages/siakad/       # Halaman dashboard & manajemen KRS
│   ├── api/                    # Content type CMS (api::*)
│   ├── components/             # Komponen section & element homepage
│   ├── extensions/             # Override plugin documentation
│   ├── plugins/
│   │   ├── ai-assistant/       # Plugin chatbot AI (server + admin)
│   │   └── siakad/             # Plugin SIAKAD (server)
│   └── index.ts                # Bootstrap aplikasi (sinkronisasi deskripsi field)
├── types/generated/            # Tipe hasil generate Strapi
└── dist/                       # Hasil build (dipakai resolve plugin)
```

## Content Type CMS

Dikelompokkan berdasarkan prefix tampilan di Admin Panel.

### CMS (konten website)

| Content Type | Nama Tampilan |
|---|---|
| `api::article.article` | CMS - Artikel |
| `api::announcement.announcement` | CMS - Pengumuman |
| `api::category.category` | CMS - Kategori |
| `api::comment.comment` | CMS - Komentar |
| `api::page.page` | CMS - Halaman |
| `api::site.site` | CMS - Pengaturan Situs |

### Kampus (profil institusi)

| Content Type | Nama Tampilan |
|---|---|
| `api::faculty.faculty` | Kampus - Fakultas |
| `api::program.program` | Kampus - Program Studi |
| `api::accreditation.accreditation` | Kampus - Akreditasi |
| `api::achievement.achievement` | Kampus - Prestasi |
| `api::agenda-item.agenda-item` | Kampus - Agenda Kegiatan |
| `api::facility.facility` | Kampus - Fasilitas |
| `api::scholarship.scholarship` | Kampus - Beasiswa |
| `api::partner.partner` | Kampus - Mitra |
| `api::testimonial.testimonial` | Kampus - Testimoni |
| `api::faq.faq` | Kampus - FAQ |
| `api::quick-link.quick-link` | Kampus - Link Cepat |

### Pengaturan

| Content Type | Nama Tampilan |
|---|---|
| `api::academic-info.academic-info` | Pengaturan - Informasi Akademik |

**Komponen homepage** (`src/components`):

- `sections.*`: `hero`, `features`, `pmb`, `welcome`, `about`, `stats`, `programs-list`, `news`, `blog`, `gallery`, `agenda`, `achievements`, `video`, `faq`, `contact`, `cta`, `testimonials`, `partners`.
- `elements.*`: `hero-badge`, `feature-item`, `faq-item`.

Komponen `sections.*` dirangkai melalui dynamic zone pada `api::site.site`.

## Plugin SIAKAD

Plugin lokal di `src/plugins/siakad`, didaftarkan di [plugins.ts](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/config/plugins.ts) dengan `resolve: './dist/src/plugins/siakad'`.

### Content Type

| Content Type | Fungsi |
|---|---|
| `mahasiswa` | Data induk mahasiswa (NIM, program studi, semester, IPK, status) |
| `dosen` | Data dosen & pembimbing akademik |
| `matakuliah` | Master mata kuliah |
| `jadwal` | Jadwal/kelas kuliah per semester |
| `krs` | Pengajuan & persetujuan rencana studi |
| `nilai` | Nilai mata kuliah, dasar perhitungan IPK/IPS/transkrip |
| `absensi` | Presensi mahasiswa per pertemuan |
| `bimbingan` | Bimbingan akademik mahasiswa–dosen wali |
| `konfigurasi-semester` | Pola tanggal semester & deadline pengisian nilai |
| `siakad-pengaturan` | Pengaturan umum SIAKAD |
| `siakad-krs-pengaturan` | Aturan batas SKS KRS |
| `materi-ajar` | Materi ajar & tugas/kuis per jadwal |
| `materi-ajar-progress` | Progres baca materi mahasiswa |
| `materi-ajar-bookmark` | Bookmark materi mahasiswa |
| `materi-ajar-comment` | Diskusi/komentar materi (dengan mention) |
| `materi-ajar-rating` | Rating materi |
| `materi-ajar-download` | Log unduhan materi |
| `tugas-submission` | Pengumpulan & penilaian tugas |
| `quiz-submission` | Pengumpulan kuis |
| `siakad-notification` | Notifikasi diskusi (balasan & mention) |

### Endpoint API

Semua route `content-api` plugin tersedia di bawah prefix **`/api/siakad`**. Ringkasan grup endpoint:

| Grup | Contoh Endpoint |
|---|---|
| Dashboard & konfigurasi | `GET /api/siakad/dashboard/stats`, `GET /api/siakad/config/tahun-akademik` |
| Mahasiswa | `GET /api/siakad/mahasiswa/statistik`, `GET /api/siakad/mahasiswa/me`, `POST /api/siakad/mahasiswa/generate-nim` |
| Auth | `POST /api/siakad/auth/change-password` |
| Nilai | `GET /api/siakad/nilai/ipk/:mahasiswaId`, `GET /api/siakad/nilai/transkrip/:mahasiswaId` |
| KRS | `POST /api/siakad/krs/ajukan`, `POST /api/siakad/krs/:id/approve`, `POST /api/siakad/krs/bulk-approve` |
| Mata kuliah | `GET /api/siakad/matakuliah`, `GET /api/siakad/matakuliah/by-codes` |
| Dosen | `GET /api/siakad/dosen/:dosenId/mahasiswa-wali`, `GET /api/siakad/dosen/:dosenId/statistik` |
| Bimbingan | `GET /api/siakad/bimbingan/dosen/:dosenId`, `POST /api/siakad/bimbingan` |
| Jadwal | `GET /api/siakad/jadwal/mahasiswa/:mahasiswaId`, `GET /api/siakad/jadwal/dosen/:dosenId` |
| Absensi | `GET /api/siakad/mahasiswa/:mahasiswaId/absensi`, `POST /api/siakad/dosen/:dosenId/absensi` |
| Materi ajar | `GET /api/siakad/mahasiswa/:mahasiswaId/materi-ajar`, `POST .../mark-read`, `POST .../bookmark`, `POST .../rating`, `POST .../comments` |
| Tugas & kuis | `POST /api/siakad/mahasiswa/:mahasiswaId/tugas/:materiAjarId/submit`, `POST /api/siakad/mahasiswa/:mahasiswaId/kuis/:materiAjarId/submit` |
| Notifikasi | `GET /api/siakad/mahasiswa/:mahasiswaId/notifications`, `PATCH .../read-all` |

> Dokumentasi lengkap (parameter, request body, contoh respons) tersedia di Swagger: `http://localhost:1337/documentation`.

### Autentikasi & Role

- Login memakai **users-permissions**; data `mahasiswa`/`dosen` terhubung ke user melalui relasi.
- Plugin menggunakan role **Mahasiswa** dan **Dosen** untuk memetakan akses data.
- Sebagian besar route saat ini diset `auth: false` (mis. untuk kebutuhan frontend SIAKAD); aktifkan `auth: true` pada [routes/index.ts](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/plugins/siakad/server/routes/index.ts) bila ingin mewajibkan token.

### Cron Job

Didefinisikan di [cron-tasks.ts](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/config/cron-tasks.ts) (timezone `Asia/Jakarta`, maksimal semester 14):

| Task | Jadwal | Aksi |
|---|---|---|
| `kenaikanSemesterGanjil` | `0 0 1 9 *` (1 September 00:00) | Menaikkan `semester` mahasiswa berstatus `aktif` |
| `kenaikanSemesterGenap` | `0 0 1 3 *` (1 Maret 00:00) | Menaikkan `semester` mahasiswa berstatus `aktif` |

## Plugin AI Assistant

Plugin lokal di `src/plugins/ai-assistant` dengan Chatbot yang di-mount ke seluruh Admin Panel.

**Cara kerja singkat:**

1. Chatbot mengirim pesan ke endpoint streaming `POST /ai-assistant/chat/stream` (admin).
2. Service membangun *system prompt* + daftar tool, lalu memanggil model OpenAI-compatible.
3. Model dapat memanggil tool berikut:
   - `strapi_query` — query satu tabel.
   - `strapi_relational_query` — query lintas relasi.
   - `strapi_aggregate_query` — agregasi (count/sum/avg, dsb).
   - `strapi_explore_schema` — melihat struktur field content type.
   - `strapi_create_entry` / `strapi_update_entry` / tool perubahan data lain — **hanya untuk super admin**.
4. Respons akhir dialirkan sebagai **SSE** (`text/event-stream`); bila diminta laporan, data dapat diekspor ke **Excel**.
5. Setiap aksi perubahan data dicatat ke content type `plugin::ai-assistant.auditlog` (**AI Audit Log**).

**Endpoint:**

| Metode | Path | Akses |
|---|---|---|
| `POST` | `/ai-assistant/chat/stream` | Admin (SSE) |
| `POST` | `/api/ai-assistant/chat` | Content API |

**Konfigurasi wajib:** `OPENAI_API_KEY`, opsional `OPENAI_BASE_URL` dan `OPENAI_MODEL`.

## Kustomisasi Admin

File utama: [src/admin/app.tsx](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/admin/app.tsx)

- **Menu SIAKAD** (`/siakad`) — halaman dashboard & manajemen KRS ([SiakadPage.tsx](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/admin/pages/siakad/SiakadPage.tsx)).
- **Panel Nilai Realtime** — panel sidebar pada form edit `plugin::siakad.nilai` ([nilai-realtime.tsx](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/admin/extensions/nilai-realtime.tsx)).
- **Chatbot AI global** — di-mount langsung ke `document.body` agar tampil di semua halaman admin.
- **CKEditor** — konfigurasi tinggi editor & jarak paragraf.
- **Auto-sync deskripsi field** — [src/index.ts](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/index.ts) menyinkronkan `description` dari `schema.json` ke UI Content Manager tanpa menimpa deskripsi yang sudah diubah admin.

## Dokumentasi API & MCP

- **Swagger/OpenAPI** via `@strapi/plugin-documentation`:
  - UI: `/documentation`
  - Spesifikasi: `/documentation/json` (atau sesuai konfigurasi)
  - Override dokumentasi SIAKAD ada di [register.ts](file:///Users/ahmadfadilah/Documents/Koding/mandiri/skripsi/strapi-cms-saintek/src/plugins/siakad/server/register.ts) dan `src/extensions/documentation`.
- **MCP** via `@sensinum/strapi-plugin-mcp` — aktif secara default di non-produksi; bisa dikontrol dengan `ENABLE_MCP`.

## Scripts Utilitas

Tersedia di folder `scripts/` (jalankan dengan `node scripts/<nama>.js`):

| Script | Fungsi |
|---|---|
| `check-data.js` | Mengecek data mahasiswa & relasi KRS/nilai berdasarkan NIM |
| `repair-relations.js` | Memperbaiki relasi KRS/nilai yang terputus akibat perbedaan ID dokumen |
| `dump-config.js` | Menampilkan konfigurasi Content Manager untuk `plugin::siakad.mahasiswa` |

> Script ini bersifat maintenance dan memakai NIM contoh yang di-hardcode; sesuaikan sebelum dijalankan.

## Deployment

```bash
# Build admin panel
npm run build

# Jalankan di produksi
NODE_ENV=production npm run start
```

Checklist produksi:

- Set `NODE_ENV=production`.
- Gunakan database produksi (PostgreSQL) dan kredensial Cloudinary yang valid.
- Ganti seluruh secret pada `.env` (jangan gunakan nilai contoh).
- Pastikan `APP_KEYS` diisi (minimal 4 key) dan tidak diubah setelah data terenkripsi dibuat.
- Dokumentasi API dan plugin MCP otomatis nonaktif di produksi (dapat diaktifkan lewat `ENABLE_MCP`).
- Jalankan di belakang reverse proxy (Nginx) dengan HTTPS.

## Catatan Pengembangan

- **Plugin di-resolve dari `dist/`** (`./dist/src/plugins/...`). Setelah mengubah kode plugin, jalankan `npm run build` jika perubahan tidak terdeteksi saat `npm run develop`.
- Tipe hasil generate ada di `types/generated`; Strapi akan meregenerasinya saat content type berubah.
- `.gitignore` saat ini hanya mengabaikan `node_modules`; tambahkan `.env`, `.tmp`, `dist`, dan `build` sebelum publikasi repositori.
- Beberapa route SIAKAD sengaja `auth: false` untuk kebutuhan frontend; tinjau kembali sebelum go-live.
- File `check-ct.js`, `check-plugins.js`, `test-rel.js`, dan `testFilter.js` di root adalah skrip debug sementara.

## Lisensi

MIT — lihat metadata pada `package.json` dan `src/plugins/*/package.json`.
