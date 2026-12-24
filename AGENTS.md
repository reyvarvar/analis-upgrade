# Panduan kerja untuk agen coding

Aplikasi Next.js pribadi untuk menganalisis laga bola: model statistik gratis, ditambah penjelasan DeepSeek. Repo ini fork dari proyek Azzam. Targetnya enak dipakai sendiri di localhost dan jujur soal angkanya, bukan produk publik.

Baca file ini dan `README.md` sebelum mengubah kode.

## Aturan tetap

- Jangan mengubah rumus atau parameter model tanpa menjalankan backtest dan menampilkan angka sebelum dan sesudah.
- Jangan memakai data dari hari yang sama atau setelah laga untuk memprediksi laga itu.
- Jangan membaca, mencetak, atau meng-commit `.env.local`. Jangan memakai key dari riwayat Git.
- Jangan memanggil DeepSeek, Gemini, atau The Odds API sungguhan dalam tes. Pakai data simulasi.
- `/api/premium` harus tetap khusus localhost, satu origin, dan dibatasi `DEEPSEEK_REQUEST_LIMIT` per bulan. Pengunjung lain tidak boleh melihat opsi DeepSeek.
- AI hanya menjelaskan angka. AI tidak boleh mengubah peluang atau memilih taruhan.
- Jangan menulis klaim "pasti menang", "value bet", atau "akurat" tanpa bukti backtest.
- Teks aplikasi memakai bahasa Indonesia sederhana.
- Jangan membuat tombol yang belum berfungsi.
- Kerjakan satu tugas per commit. Jangan push tanpa diminta.

## Perintah

```bash
npm ci
npm run dev          # http://localhost:3000
npx tsc --noEmit
npm run build        # wajib sebelum npm test
npm test
npm run backtest -- musim1.json musim2.json
```

Setiap tugas selesai hanya jika `tsc`, `build`, dan `test` lolos. Untuk tugas UI, periksa juga lebar 390px dan 1280px.

## Peta kode

| Bagian | File |
| --- | --- |
| Analisis gratis | `src/app/api/analyze/route.ts` |
| Tombol dan API DeepSeek | `src/app/api/premium/route.ts`, `src/lib/premium.mjs` |
| Rating Elo dan gol | `src/lib/math/ratings.ts` |
| Regresi khusus Premier League | `src/lib/math/seasonModel.ts`, `src/lib/math/pl.json` |
| Aturan kandidat | `src/lib/math/valueFinder.ts` |
| Odds dan alias nama tim | `src/lib/api/oddsApi.ts` |
| Jadwal, cache, batas panggilan | `src/lib/api/footballData.ts`, `src/lib/api/provider.ts` |
| Jurnal prediksi | `src/lib/journal.ts`, `src/components/match/Journal.tsx` |
| Halaman dan kartu hasil | `src/app/page.tsx`, `src/components/match/` |

## Kondisi yang sudah terukur

Log loss 1X2, makin kecil makin baik. Model selalu kalah dari harga pasar penutupan.

| Liga | Laga | Model | Pasar |
| --- | ---: | ---: | ---: |
| Premier League | 1.429 | 0,992 | 0,970 |
| Bundesliga | 603 | 1,019 | 0,977 |
| Serie A | 770 | 0,995 | 0,953 |
| La Liga | 780 | 0,995 | 0,946 |
| Ligue 1 | 603 | 1,012 | 0,974 |

- Aturan kandidat: 660 pilihan, 335 benar, rugi 38,8 unit (-5,9%).
- Koreksi Dixon-Coles sudah diuji dan hampir tidak berpengaruh. Jangan dikerjakan lagi.
- Menambah porsi model ke harga pasar memperburuk hasil gabungan.

## Sudah selesai, jangan dibuat ulang

- Tombol Analisis DeepSeek, cache satu jam, batas panggilan, dan pesan galat.
- Alias nama untuk Brighton, Bayern, Inter, Atletico Madrid, dan Sporting.
- Halaman utama satu daftar dan satu kartu. `/scanner` dialihkan ke `/`.
- Pembatalan permintaan lama saat pindah liga.
- Fungsi `carryOver` dan `finalRatings` di `ratings.ts`. Fungsi ini belum dipakai aplikasi.

## Tugas, kerjakan berurutan

### 1. Bersihkan kode mati

- Hapus delapan komponen kosong: `Navbar`, `FormTrends`, `GoalsMarketCard`, `LikelyScores`, `MatchHeader`, `MatchResultCard`, `PlayerProps`, `TargetCard`.
- Hapus `ParlaySlip.tsx`, `parlayStore.ts`, `types/parlay.ts`, `apiFootball.ts`, `cache.ts`, dan `oddsConverter.ts` jika tetap tidak diimpor.
- Hapus tipe yang jadi tidak terpakai dan dependensi `zustand`. Hapus juga `API_FOOTBALL_KEY` dari pengaturan, contoh env, README, dan tesnya.
- Jalankan `git rm --cached tsconfig.tsbuildinfo`.

Selesai jika tidak ada file kosong di `src` dan semua tes lolos.

### 2. Siapkan ESLint dan CI

- Pasang ESLint dengan konfigurasi Next dan ganti skrip `lint` agar tidak interaktif.
- Buat GitHub Actions: `npm ci`, lint, `tsc --noEmit`, build, test. Tanpa key asli.

Selesai jika `npm run lint` berjalan tanpa pertanyaan dan tanpa galat.

### 3. Pakai rating musim lalu

- Buat `getPreviousSeason(code)` di `footballData.ts` memakai parameter `season`, dengan cache 24 jam. Hitung dalam batas 10 panggilan per menit.
- Di `/api/analyze`, hitung `finalRatings(history(...))` lalu kirim sebagai argumen `previous` ke `ratedGoals`.
- Pakai hanya untuk PD, SA, BL1, dan FL1. PL menunggu tugas 4. CL dan PPL belum diuji.
- Jika musim lalu tidak bisa diambil, tetap pakai rating sekarang dan tulis sumbernya di `dataSource`.
- Ubah `modelVersion` agar jurnal lama dan baru tidak tercampur.
- Tambahkan pilihan rating musim lalu ke skrip backtest. ID tim harus sama antar-musim.

Acuan log loss setelah perubahan: Bundesliga 1,013, Serie A 0,987, La Liga 0,984, Ligue 1 1,007.

### 4. Latih ulang model Premier League

- Pakai rating musim lalu di `train.mjs`, lalu latih ulang `pl.json` sampai musim 2021/22 saja.
- Uji pada 2022/23 dan sesudahnya dengan data yang sama.
- Ganti `pl.json` hanya jika log loss lebih kecil dari 0,9923.

### 5. Perkuat jurnal

- Simpan odds, peluang pasar, dan kandidat saat prediksi dibuat.
- Tampilkan log loss dan Brier model berdampingan dengan pasar, pada laga yang sama.
- Tampilkan peringatan jika sampel di bawah 100 laga.
- Tambahkan ekspor dan impor JSON dengan validasi. Entri versi lama harus tetap terbaca.

### 6. Tembakan tepat sasaran, eksperimen

- Baca `HST` dan `AST` dari CSV Football-Data.co.uk di `football_csv.py`.
- Perbarui rating dengan 30% gol dan 70% tembakan tepat sasaran yang dikonversi ke gol.
- Uji per liga. Pada uji awal, empat liga membaik dan Serie A sedikit memburuk.
- Jangan masukkan ke aplikasi sebelum ada sumber data rutin untuk musim berjalan.

### 7. Poles UI

- Di HP, tombol analisis harus terlihat tanpa menggulir jauh. Buat daftar laga menutup menjadi satu baris setelah laga dipilih, dengan tombol "Ganti laga".
- Samakan `H2HTab.tsx` dan `Journal.tsx` dengan warna, jarak, dan bahasa kartu utama.
- Bedakan galat dan data kosong di `H2HTab.tsx`.
- Tampilkan waktu odds terakhir diperbarui.
- Tandai laga yang sudah dianalisis di daftar jadwal.
- Pertahankan hasil analisis saat pengguna pindah laga lalu kembali, selama halaman terbuka.
- Beri fokus ke hasil setelah analisis selesai dan pastikan semua kontrol bisa dipakai dengan keyboard.
- Uji dengan nama tim panjang, logo gagal dimuat, dan odds kosong.

### 8. Perbarui dependensi

- `npm audit` melaporkan kerentanan PostCSS bawaan Next. Coba Next 16 di branch terpisah dan gabungkan hanya jika seluruh tes serta tampilan aman.

## Jika suatu saat dibuka untuk umum

Jangan deploy sebelum semua ini ada: izin dari Azzam, login, kuota per pengguna, cache bersama, pemeriksaan syarat penyedia data, dan pemeriksaan hukum setempat soal konten taruhan. Fitur DeepSeek tetap mati di server publik sampai login dan kuota bekerja.
