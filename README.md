# Customer Profile Mediation Web

Aplikasi Customer Profile Mediation Web menggunakan arsitektur frontend yang
modular, mudah dirawat dan aman secara tipe. Kode yang berubah bersama
ditempatkan dalam domain fitur.

## Arsitektur dan stack

React 19+ dengan Vite; TanStack Router untuk routing berbasis file dan tipe;
TanStack Query v5 untuk server state; Zustand untuk state UI; Tailwind CSS v4 dan
registry shadcn Tritronik UI (TUI), `@tritronik-ui`, di [ui.tritronik.com](https://ui.tritronik.com);
react-hook-form/Zod untuk form/validation.
Baca docs/Frontend Architecture.md untuk alasan/pola, AGENTS.md untuk instruksi
agent, dan katalog .agents untuk skill/guides/rules/templates/workflows.
Template HLD adalah referensi teknis tambahan sesuai kebutuhan, bukan pengganti
issue/IMPL atau izin coding.

## Kontribusi dan command lokal

Prasyarat sumber: Node.js 24.x dan pnpm 12.9.1. Hanya pnpm, bukan npm/yarn.
Jalankan `pnpm install` (file `.env` dibuat otomatis jika belum ada). Jika token
Gitea Private Registry belum diatur, jalankan `pnpm auth` untuk konfigurasi
interaktif, atau isi `GITEA_TOKEN` langsung di file `.env`. Jalankan `pnpm dev`
untuk development; `pnpm build` memeriksa tipe dan build produksi; `pnpm lint`
ESLint; `pnpm test` Vitest; `pnpm test:coverage` menghasilkan coverage.

### Troubleshooting environment lokal

| Gejala                                                                                            | Penyebab umum                                                        | Pemulihan                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run lint/test/type-check` gagal `Cannot find module …node_modules\…` (`MODULE_NOT_FOUND`)   | Link `node_modules` rusak atau menunjuk ke direktori lain            | Hapus folder `node_modules`, lalu jalankan `pnpm install`                                                                                                                 |
| Link di `node_modules` menunjuk ke `/tmp/…` atau folder pembanding                                | Pembanding baseline memakai junction/symlink ke `node_modules` utama | Seperti di atas; jalankan pembanding berikutnya di `git worktree` dengan install sendiri ([quality-gates](.agents/rules/quality-gates.md#9-bukti-freshness-dan-temuan))   |
| `ERR_PNPM_…` `401 Unauthorized` dari `gitops.tritronik.com/api/packages/ui/npm/`                  | Token Gitea Private Registry belum diatur atau kedaluwarsa           | Jalankan `pnpm auth` (atau isi `GITEA_TOKEN` di `.env`), lalu `pnpm install`                                                                                              |
| Skill proyek tidak muncul di Claude Code, atau isi `.claude/skills` berbeda dari `.agents/skills` | Mirror belum dibangun atau basi setelah sumber skill diedit          | Jalankan `pnpm run skills:sync`; periksa dengan `pnpm run skills:sync -- --check`. Di Windows mirror berupa salinan, sehingga checkout commit lama tidak menyentuh sumber |

pnpm 12 menjalankan pemeriksaan dependency sebelum setiap `pnpm run`. Jika
install gagal, script tetap dijalankan dengan `node_modules` lama, sehingga
error di atas dapat muncul walaupun lockfile tidak berubah.

## Konfigurasi environment frontend

Development membaca dotenv Vite. Salin `.env.example` menjadi `.env` lokal dan
isi `VITE_API_URL`; `VITE_AUTH_STRATEGY` menerima `cookie` atau `jwt` dan default
ke `cookie`. Nilai dengan prefix `VITE_` dapat dibaca browser; jangan masukkan
credential atau konfigurasi server-only.

Bundle preview/container membaca `/runtime-env.js` sebelum bootstrap dan
memvalidasi `window._env_` melalui schema Zod yang sama. Container mengisi
allowlist `VITE_API_URL` dan `VITE_AUTH_STRATEGY` saat startup. Deployment
memasok kedua nilai sebagai runtime environment container melalui Portainer,
Rancher, atau platform setara; Jenkins tidak menyuntik URL API saat build.
Platform deployment spesifik belum ditetapkan pada starter kit. Untuk preview,
sediakan fixture runtime lokal pada `dist/runtime-env.js` sebelum menjalankan
`pnpm run preview`; jangan commit file berisi nilai deployment.

Untuk mock HTTP sintetis saat development dan test, gunakan baseline MSW yang
default-nya nonaktif. Cara mengaktifkan dan menambah handler ada di
[panduan MSW](docs/development/msw.md).

## Memulai proyek dari template

Minta agent mengikuti [pemeriksaan adopsi template](docs/TEMPLATE-ADOPTION.md)
dan mencatat hasil untuk proyek baru. Panduan mencakup identitas aplikasi,
repository/release dan instruksi agent; bagian yang belum digunakan boleh
ditunda sesuai kondisi yang dijelaskan di sana.

Sesudah menyalin template, tampilkan rencana pembersihan:

```sh
pnpm template:clean
pnpm template:clean --help
```

Default sama dengan `--dry-run`: hanya menampilkan path, tanpa perubahan.
Untuk menerapkan, jalankan pada salinan proyek dengan working tree Git bersih:

```sh
pnpm template:clean --apply
```

CLI mereset `ISSUES.md` dan `WORKING_MEMORY.md` menjadi header awal, menghapus
`docs/implementation/IMPL_{ISSUE|FE}-NNN.md` dan
`docs/review/REVIEW_{ISSUE|FE}-NNN.md` (nomor minimal tiga digit), serta output
`dist/`, `coverage/`, `node_modules/.vite/`, `scripts/__pycache__/` bila ada.
File lain di kedua folder dokumen tetap dipertahankan. Source/demo aplikasi,
ADR/PRD, `.agents`, `.claude`, konfigurasi, `.git` dan identitas proyek tetap utuh.
Penggantian nama proyek dilakukan terpisah.

`--apply` menolak perubahan tracked/staged/untracked, root Git induk, serta
symlink pada target/ancestor/isi cache. Tidak ada opsi bypass. CLI bekerja pada
root tempat script berada, bukan directory shell saat ini. Seluruh target
diperiksa sebelum mutasi; jangan jalankan bersama proses yang mengubah file.
Operasi bukan transaksi: bila I/O gagal di tengah, tindakan `OK` sudah diterapkan.
Tinjau `git diff`; perubahan file tracked dapat dipulihkan melalui Git, sedangkan
cache/output yang diabaikan Git perlu dibuat ulang. Setelah hasil diterima dan
disimpan ke Git, pengulangan menghasilkan keadaan awal yang sama.

Uji CLI tanpa membersihkan proyek aktif: `pnpm test:template-clean`.

## Mengembangkan fitur

Ikuti lifecycle planning → IMPL → approval manusia → implement (preflight/verify)
→ review terpisah. Dalam implementasi, letakkan fitur di src/features/user-profile/:

1. Letakkan tipe kontrak di `types/api.type.ts` dan ikuti [aturan ownership type](.agents/rules/data-flow.md#ownership-type) untuk model domain dan view.
2. Buat logic domain/adapter murni dan unit test colocated.
3. Raw API mengembalikan DTO; query hook mentransformasi lewat select. Jika
   perlu mock HTTP, masukkan [strategi MSW](.agents/guides/api-integration.md#strategi-mock-http-dengan-msw)
   ke rencana implementasi.
4. Simpan state UI di dalam fitur dan locale jika i18n aktif; komponen menerima model bersih.
5. Susun components/profile-card.tsx dan pages/profile-page.tsx, lalu thin route
   dengan Zod validateSearch.
6. Public API hanya melalui index.ts; hindari deep import lintas fitur.
   Contoh lengkap functional-separation-example ditautkan di bawah.

## Docker dan smoke test

Nginx melayani HTTP pada port internal `8080`; Dockerfile mendeklarasikan
`EXPOSE 8080`. Build image memakai `dist/` hasil `pnpm run build`, seperti pada
pipeline Jenkins. Header keamanan, CSP, cache aset dan fallback SPA tetap berlaku.
Base image `nginx:alpine` dapat mewariskan metadata `80/tcp`; metadata tersebut
tidak membuat listener atau memublikasikan port host.

```sh
pnpm run build
docker build --pull=false --network=default -t frontend-local .
docker run --rm -p 127.0.0.1:8080:8080 \
    -e VITE_API_URL=https://api.example.invalid/api \
    -e VITE_AUTH_STRATEGY=cookie \
    frontend-local
```

Image memasang `jq` dari repo paket Alpine saat build untuk serialisasi JSON
runtime yang aman. Pastikan base image `nginx:alpine` tersedia lokal; build
memerlukan akses jaringan ke repo paket Alpine, tetapi tidak menarik base image.
Konfigurasi browser bersifat publik dan file runtime dikirim tanpa cache.

Akses `http://127.0.0.1:8080`. Untuk port host berbeda, ubah sisi kiri mapping,
misalnya `127.0.0.1:9090:8080`. Binding loopback membatasi akses dari mesin lokal.

Jalankan smoke setelah `dist/` tersedia dan sudah dipindai sesuai protokol repo:

```sh
sh scripts/smoke-docker.sh
```

Prasyarat: Docker daemon, base image `nginx:alpine` lokal, akses jaringan saat
build ke repo paket Alpine, Node.js, `curl`, dan shell POSIX. Script tidak menarik
base image; build memakai `--pull=false --network=default`. Smoke memakai port
host acak di loopback, memeriksa validasi dan allowlist runtime, JSON/cache,
`nginx -t`, HTTP root, fallback SPA, aset JavaScript, header keamanan, dan
ketiadaan listener port 80. Container, image sementara, dan file sementara
miliknya dibersihkan saat keluar.
Smoke menguji artefak `dist/` yang tersedia; jalankan build kembali bila source berubah.

## CI

Gitea menjadi platform PR ke `main`; Jenkins menjalankan lint, type-check,
test/coverage, build dan SonarQube Quality Gate untuk change request ke `main`.
Quality Gate menunggu hasil server dan kegagalan menghentikan pipeline sebelum
release atau push image. Jenkins Branch Source harus mengekspos metadata change
request, dan status check wajib pada Gitea harus dikonfigurasi di sisi server;
konfigurasi repo ini belum membuktikan webhook atau branch protection aktif.
Pemeriksaan konfigurasi server tersebut berada di luar scope ISSUE-014. GitLab
hanya dipakai untuk VA test dan tidak menerbitkan release.

## Release

semantic-release mengelola versi dan publikasi ketika pipeline yang diotorisasi
dipicu: analisis Conventional Commits, catatan release, CHANGELOG/package version,
kemudian release Gitea. CI runner menjalankan pnpm run release; keberadaan script
bukan izin agent untuk memicu release.
Variabel CI script publisher: `GITEA_TOKEN` wajib untuk create release;
`GITEA_URL` harus `https://gitops.tritronik.com` dan `GITEA_REPO` harus
`tritronik-cakra/customer-profile-mediation-web`. Target yang hilang atau berbeda
menghentikan publisher.
Simpan credential melalui secret CI, bukan repo/log. Pipeline memvalidasi target,
image, Sonar project dan toolchain sebelum menjalankan release atau push image.

## Contoh dan kontrak teknis

Contoh mempertahankan identifier, API, command dan nilai kontrak sumber.
Isi naratif hasil agent menggunakan Bahasa Indonesia sesuai AGENTS.md.

```text
src/
├── app/                        # Global configs (providers, routing, i18n)
├── assets/                     # Static assets (images, fonts)
├── components/                 # Global UI components (Design System)
├── features/                   # Business feature modules (e.g., auth, user-profile)
├── hooks/                      # Global hooks
├── lib/                        # Third-party library integrations
├── types/                      # Global TS types
└── utils/                      # Common utilities
```

```groovy
stage('Release') {
    environment {
        GITEA_TOKEN = credentials('gitea-release-token')
    }
    steps {
        sh 'pnpm run release'
    }
}
```

## Rujukan terkait

- [Rujukan 1](./docs/Frontend%20Architecture.md)
- [Rujukan 2](./.agents/AGENTS.md)
- [Rujukan 3](./.agents/templates/feature-hld-template.md)
- [Rujukan 4](./.agents/guides/functional-separation-example.md)
- [Rujukan 5](https://github.com/semantic-release/semantic-release)
- [Rujukan 6](https://gitops.tritronik.com`)
