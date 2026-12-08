# Cadent

Cadent adalah aplikasi manajemen proyek ringan untuk tim kecil. Bantu tim merapikan pekerjaan dalam papan kanban, menugaskan anggota, mendiskusikan tugas, dan memantau tenggat — semua dalam satu tempat.

## Fitur

- Papan dengan kolom yang bisa diubah namanya (Todo, In Progress, Done, dan seterusnya)
- Tugas dengan deskripsi, jadwal, penanggung jawab, dan ketergantungan antar tugas
- Diskusi ala chat di setiap tugas
- Organisasi dan undangan anggota
- Notifikasi untuk penugasan, undangan, dan pengingat tenggat
- Autentikasi email dan password, pengaturan profil

## Stack

- Backend: Go dengan framework Laravel for Go (Inertia, ORM, migrasi, antrean, penjadwalan)
- Frontend: Inertia v3 + React + TypeScript + Tailwind CSS, dibangun dengan Vite Plus
- Basis data: PostgreSQL
- Sesi, cache, dan antrean: PostgreSQL (sesuai konfigurasi bawaan)

## Menjalankan secara lokal

Prasyarat: Go 1.27+, Node.js 22+, PostgreSQL.

```sh
cp .env.example .env
# isi DATABASE_URL dan APP_KEY (jalankan: go run . key:generate --show)

go mod download
npm install

# migrasi
go run . migrate

# jalankan server, worker antrean, dan Vite
npm run dev
```

Aplikasi tersedia di http://localhost:8000.

## Perintah berguna

```sh
go test ./...          # tes
go vet ./...           # vet
gofmt -w .             # format Go
npm run types:check    # typecheck frontend
npm run check          # lint frontend + cek class Tailwind kanonik
npm run check:fix      # auto-fix lint + rapikan class Tailwind
npm run tailwind:fix   # rapikan class Tailwind saja
npm run build          # build aset produksi
```

## Deploy (gratis)

Pilihan yang cocok untuk Laravel for Go + Postgres:

- **Laravel Cloud** (disarankan): runtime Go native, Postgres terkelola, antrean dan penjadwalan bawaan, scale-to-zero. Build command: `npm ci && npm run build` lalu `go build -o app .`. Deploy command: `./app migrate --force`. Atur env: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL`, `APP_KEY`, `DATABASE_URL` (Postgres Neon/Cloud).
- **Render** free tier: Go native + Postgres, tapi Postgres free kadaluarsa 30 hari dan service sleep.
- **Netlify**: hanya untuk static/serverless. Membungkus binary Go sebagai Netlify Function (Lambda) berat (cold start, batas request, tidak ada worker/penjadwalan), tidak disarankan untuk aplikasi ini.

## Lisensi

MIT. Lihat [LICENSE.md](LICENSE.md).
