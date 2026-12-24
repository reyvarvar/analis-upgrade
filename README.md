# Analis Upgrade

Analisis pra-pertandingan untuk tujuh kompetisi. Jalankan di Node.js 22 dengan npm.

## Menjalankan aplikasi

1. Jalankan `npm ci`.
2. Salin `.env.example` ke `.env.local`. Isi `FOOTBALL_DATA_KEY` dengan key baru dari football-data.org. Biarkan `ODDS_API_KEY` kosong untuk mode statistik saja. Jangan gunakan key dari riwayat Git.
3. Jalankan `npm run dev` lalu buka http://localhost:3000.
4. Untuk pengujian, jalankan `npm run build` lalu `npm test`. Server uji memakai data simulasi dan key dummy.

Next.js membutuhkan runtime server untuk route API. Dashboard tidak memanggil AI berbayar. Jangan menaruh key di variabel NEXT_PUBLIC atau berkas frontend.

## Pemakaian API per proses server

- Semua liga memakai satu permintaan jadwal tujuh hari. Daftar dibatasi 30 laga terdekat yang memiliki kedua tim.
- Membuka liga atau menganalisis laga mengambil satu daftar pertandingan musim berjalan per kompetisi. Cache 30 menit dipakai bersama untuk jadwal liga, form dan H2H. Halaman detail langsung memakai satu permintaan terpisah per ID yang belum tersimpan.
- Football-Data dibatasi 10 panggilan per 60 detik. Request serentak untuk data yang sama berbagi satu panggilan. Respons gagal disimpan sementara. Saat menerima 429, server menunda panggilan ke penyedia itu.
- Jika dikonfigurasi, The Odds API dipanggil setelah syarat sampel terpenuhi. Satu wilayah UK, pasar h2h dan totals, cache satu jam per liga. Harga bisa berubah selama interval tersebut. Hanya pasangan tim dan waktu yang cocok dalam toleransi satu jam yang digunakan. Total harus tepat 2,5.
- Cache dan batas pemakaian berlaku di memori satu proses. Restart atau beberapa instance bisa menambah pemakaian. Untuk akses publik tambahkan autentikasi, kuota bersama dan pemantauan penggunaan.

## Batas analisis

POST /api/analyze dan /api/odds menerima `{"leagueCode":"PL","matchId":123}` dengan ID aktual dari daftar pertandingan. GET /api/h2h memerlukan league dan matchId.

Panel form menampilkan hingga 10 hasil reguler terbaru per tim di kompetisi musim berjalan. Lima hasil terakhir merupakan bagian dari sepuluh tersebut. Hanya pertandingan selesai dengan skor valid yang dipakai. Jika salah satu tim kurang dari lima laga, tidak ada prediksi. H2H hanya menampilkan pertemuan pada kompetisi dan musim yang sama.

Model lama (baseline) memakai hingga 10 laga dan smoothing setara 5 laga rata-rata. Model aktif memutar ulang musim dari awal. Rating Elo (K=24, bonus kandang 50) berkontribusi 35% pada penyesuaian log laju gol. Sisanya berasal dari rating serangan dan pertahanan kedua tim yang diperbarui berdasarkan selisih gol aktual dan ekspektasi, dibatasi ±2 gol per pembaruan. Rata-rata gol liga distabilkan dengan prior 10 laga (1,5 kandang dan 1,2 tandang). Model Poisson independen, tanpa data tembakan, cedera atau susunan pemain sebagai fitur numerik. Parameter dipilih menggunakan log loss 1X2 di Premier League 2023/24 dan 2024/25. Kompetisi lain belum divalidasi.

## Backtest tanpa API

Gunakan Node 22.18+ dan jalankan `npm run backtest -- musim1.json musim2.json`. Satu file per liga per musim, termasuk laga awal untuk riwayat. Format berupa array baris `[["2026-08-21","Tim A","Tim B",3,0]]` atau JSON musim dari [OpenFootball](https://github.com/openfootball/football.json). Pakai nama tim konsisten. Set TRACE_DATE ke tanggal YYYY-MM-DD untuk detail. Data dengan tanggal yang sama tidak saling digunakan. Skor lebih rendah lebih baik untuk log loss, Brier 1X2 dan Brier Over 2,5. Jika harga tidak tersedia, pengujian hanya mengukur prediksi skor dan hasil.

## Seleksi pasar eksperimental

Hanya 1X2 dan total 2,5 dari bookmaker yang cocok, maksimal 90 menit sejak pembaruan. Kedua model harus mencapai 55%, selisih model maksimal 10 poin persentase dan peluang terendah minimal 3 poin di atas 100/odds. Urutkan dengan EV (%) = peluang terendah (%) × odds − 100. Maksimal satu kandidat, jika tidak ada tampilkan Lewati. Dua model memakai data yang sama, sehingga kesepakatan bukan bukti independen. Ambang eksperimental ini tidak menjamin keuntungan.

## Ulasan lokal DeepSeek

Jalankan server di port 3000. Di terminal kedua, gunakan `npm run review -- PL 123 preview` dengan ID pertandingan asli dari /api/matches?league=PL. Preview tetap memanggil analisis olahraga biasa. Untuk AI, isi DEEPSEEK_API_KEY dan atur DEEPSEEK_REQUEST_LIMIT=5 di .env.local lalu jalankan `npm run review -- PL 123 deepseek`. Hasil muncul di terminal. Tidak ada endpoint AI publik. Jangan masukkan key ke Git.

Batas kumulatif lokal 0–500 percobaan dalam folder .local-analysis/usage/deepseek, termasuk percobaan gagal. Simpan folder tersebut. Input JSON maksimum 4800 byte dan output maksimum 350 token, tanpa thinking. Cadangan konservatif $0,006 per percobaan pada tarif Flash Desember 2026. Ini pembatas jumlah panggilan, bukan jaminan tagihan. Folder lain, reset, perubahan harga dan pemakaian orang lain tidak tercakup. Cache satu jam untuk input identik. Ringkasan AI tidak memengaruhi angka atau keputusan.

## Riset pemain opsional

Mode `npm run review -- PL 123 gemini` meminta Gemini 3.5 Flash-Lite mencari berita melalui Google Search. Mode `npm run review -- PL 123 dual` juga mengirim potongan teks berita ke DeepSeek bersama statistik. Tautan sumber ada di keluaran terminal. Jika Gemini tidak mengembalikan sumber, proses berhenti. Periksa tanggal dan isi sumber sendiri. Kutipan belum menjamin akurasi setiap klaim. Data tersebut hanya untuk ulasan dan tidak dipakai dalam backtest maupun penilaian otomatis.

Aktifkan hanya jika proyek Gemini API memiliki akses Search dan anggaran tersendiri. Isi GEMINI_API_KEY serta GEMINI_REQUEST_LIMIT=1 untuk percobaan pertama (maksimal 10 permintaan lokal). Satu permintaan dapat menjalankan beberapa pencarian. Mode ini tidak termasuk dalam batas DeepSeek. Biarkan nol bila ragu. Kedua API diuji dengan respons simulasi, tanpa kredensial aktif.

### Uji harga historis

Tambahkan kolom keenam opsional pada setiap baris JSON, misalnya `{"home":2.1,"draw":3.4,"away":3.5,"over25":1.9,"under25":1.9}`. Hanya gunakan harga desimal sebelum kickoff untuk pertandingan dan garis yang sesuai. Program menghitung jumlah pertandingan yang memiliki harga, yang dilewati, hit, serta perubahan unit dan ROI simulasi per pasar dengan bobot satu unit per kandidat. Harga penutupan tidak selalu tersedia pada waktu pengguna melakukan analisis.

## Pembanding pasar

Pasar menormalkan kebalikan harga desimal pada grup lengkap 1X2 atau total 2,5 secara terpisah. Gabungan adalah pembanding eksploratif (75% pasar, 25% model musim), tidak menentukan kandidat. Backtest menampilkan market dan blend untuk laga dengan kedua grup harga lengkap. Bandingkan ukuran sampel sebelum menarik kesimpulan. Bobot ini belum diuji prospektif.

### Kartu merah dan format CSV

Untuk arsip Football-Data.co.uk per musim, jalankan `python scripts/football_csv.py E0.csv musim.json` dengan nama keluaran baru, lalu `npm run backtest -- musim.json`. Konverter memakai kolom harga penutupan Bet365 dan kartu HR/AR berdasarkan nama, karena posisi kolom berubah antar musim. Format JSON mendukung objek ketujuh seperti `{"HR":0,"AR":1}`.

previousRed berarti minimal satu tim menerima kartu merah pada laga liga terakhirnya sebelum tanggal prediksi. noPreviousRed berarti keduanya nol. Jika data tidak tersedia, pertandingan tidak masuk kedua kelompok. Ini diagnostik observasional untuk model Elo + gol, bukan bukti pemain tertentu absen atau penyebab kekalahan. Data kartu laga yang diuji tidak digunakan untuk memprediksi laga itu sendiri.

## Catatan evaluasi 24 Desember 2026

Data uji dari [arsip CSV](https://github.com/Lonjedzeke/football-model/tree/main/data), e0_2425.csv, e0_2526.csv, e0_2627.csv hingga 21 Desember 2026. Pengujian per tanggal mengecualikan seluruh pertandingan hari yang sama. Pada aplikasi dengan waktu kickoff lengkap, pertandingan lebih awal yang telah selesai bisa ikut dihitung. Model memperbarui rata-rata liga setelah semua laga yang memiliki waktu sama diproses.

| Liga Inggris | Laga uji | 1X2 form | Elo + gol | Pasar | Gabungan | Kandidat benar/total | Unit simulasi |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2024/25 | 330 | 161 | 169 | 182 | 176 | 28/53 | −1,17 |
| 2025/26 | 330 | 160 | 157 | 163 | 161 | 24/57 | −11,29 |
| 2026/27 sebagian | 110 | 51 | 51 | 53 | 53 | 12/20 | +4,63 |

Hasil bersifat eksploratif. Musim 2024/25 termasuk data pemilihan model dan hasil 2026/27 sudah pernah diperiksa. Gabungan memakai harga penutupan yang mungkin berbeda dari harga saat analisis. Tidak ada pemakaian AI dalam evaluasi ini.
