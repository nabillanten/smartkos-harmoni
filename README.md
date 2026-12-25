# SmartKost — React + Vite + Supabase

Sistem Informasi Manajemen Kos-Kosan (Studi Kasus: Kos Harmoni, 20 Kamar).

## Cara Menjalankan Proyek

### 1. Siapkan Database di Supabase
1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Buka menu **SQL Editor** di dashboard Supabase.
3. Salin seluruh isi file `supabase/schema.sql`, tempel ke SQL Editor, lalu klik **Run**.
4. Pastikan 8 tabel, fungsi `setujui_pengajuan_sewa`, dan data dummy 20 kamar Kos Harmoni berhasil dibuat.

### 2. Hubungkan Aplikasi React ke Supabase
1. Masuk ke menu **Project Settings → API** di Supabase, lalu salin **Project URL** dan **anon public key**.
2. Di folder proyek ini, salin file `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
3. Isi `.env` dengan kredensial Supabase Anda:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGci...
   ```

### 3. Jalankan Secara Lokal
```bash
npm install
npm run dev
```
Buka alamat yang muncul di terminal (biasanya `http://localhost:5173`).

## Akun Uji Coba
Kata sandi untuk seluruh akun demo: `password123`
- **Pemilik Kos:** `pemilik.harmoni`
- **Penyewa Aktif:** `andi.pratama`
- **Calon Penyewa:** `intan.sari`
