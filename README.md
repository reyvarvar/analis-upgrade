# Analis Upgrade

Analisis pra-pertandingan untuk tujuh kompetisi. Jalankan di Node.js 22.18 atau lebih baru dengan npm.

## Menjalankan aplikasi

1. Jalankan `npm ci`.
2. Salin `.env.example` ke `.env.local`. Isi `FOOTBALL_DATA_KEY` dengan key baru dari football-data.org. Biarkan `ODDS_API_KEY` kosong untuk mode statistik saja. Jangan gunakan key dari riwayat Git.
3. Jalankan `npm run dev` lalu buka http://localhost:3000.
4. Untuk pengujian, jalankan `npm run build` lalu `npm test`. Server uji memakai data simulasi dan key dummy.

Untuk pengaturan lewat browser, jalankan `npm run dev` lalu buka **Atur API** di localhost. Masukkan key atau impor file konfigurasi yang dibagikan tim secara pribadi. Impor hanya mengambil `FOOTBALL_DATA_KEY` dan `ODDS_API_KEY`. Key AI pribadi opsional. Di browser yang mendukungnya, klik **Simpan di folder proyek** dan pilih folder analis-upgrade. File yang sudah berisi data tidak ditimpa. Untuk unduhan manual, pastikan ada titik di depan nama file dan tidak ada akhiran .txt. Menu membuat file baru dengan batas DeepSeek pilihanmu tanpa mengirim key ke server. Simpan sebagai `.env.local` di sebelah `package.json` lalu restart server. Jika sudah punya file konfigurasi, gabungkan manual. Jangan unggah file berisi key.

Next.js membutuhkan runtime server untuk route API. Analisis gratis tidak memanggil AI berbayar. Tombol **Analisis DeepSeek** memakai saldo API. Jangan menaruh key di variabel NEXT_PUBLIC atau berkas frontend.

## Model aktif per 24 Desember 2026

Untuk PL, SA, BL1, PD dan FL1, analisis pertama per liga meminta satu musim sebelumnya. Hasil sukses disimpan 24 jam, tetap dalam batas bersama 10 panggilan per menit. Server membawa 70% rating lama jika tersedia minimal 95% laga reguler unik (361 dari 380 atau 291 dari 306 di Jerman dan Prancis). Setiap klub musim lalu harus punya minimal 90% jadwalnya, yaitu 35 dari 38 atau 31 dari 34 laga. Tim promosi mendapat prior yang lebih rendah. Jika akses ditolak atau data kurang, Elo mulai dari awal dan PL memakai bobot v2 bila tersedia. Peringatan **Rating cadangan** tampil langsung saat data musim lalu tidak memadai. CL dan PPL hanya memakai Elo musim berjalan.

Uji ulang memakai [CSV Football-Data](https://www.football-data.co.uk/data.php) sampai 21 Desember 2026. PL memakai 2022/23–2026/27, liga lain 2024/25–2026/27. Musim terakhir masih parsial. Laga yang sama digunakan untuk membandingkan setiap varian. Log loss lebih rendah lebih baik. Kolom tembakan hanya eksperimen offline.

| Liga | Laga | Log loss awal | Dengan rating lama | Eksperimen tembakan | Pasar penutupan | Benar awal → rating lama |
|---|---:|---:|---:|---:|---:|---:|
| Inggris | 1.429 | 0,99230 | 0,99052 | 0,98766 | 0,97016 | 740 → 743 |
| Jerman | 603 | 1,01877 | 1,01199 | 1,00333 | 0,97694 | 314 → 318 |
| Italia | 770 | 0,99537 | 0,97678 | 0,97736 | 0,95289 | 405 → 405 |
| Spanyol | 780 | 0,99520 | 0,97983 | 0,97642 | 0,94626 | 391 → 406 |
| Prancis | 603 | 1,01149 | 1,00284 | 0,99417 | 0,97385 | 314 → 307 |

Di Inggris, Brier 1X2 turun dari 0,5927 ke 0,59146. O/U 2,5 turun dari 827 ke 819 benar. Simulasi satu unit per pilihan berubah dari −3,30 unit (74/139 benar) menjadi −13,28 unit (87/172). Semua model masih kalah dari harga pasar pada log loss. Pengujian ini eksploratif karena periode yang sama pernah dipakai untuk memilih model.

### Reproduksi

Konversikan satu CSV per musim dengan `python scripts/football_csv.py E0.csv musim.json`. Untuk PL v3 gunakan seluruh musim 2014/15–2025/26, berurutan, dan batas pelatihan 2021. Hanya 2.271 laga hingga 2021/22 melatih bobot. Musim berikutnya mengisi tabel referensi. Di PowerShell, contoh dari folder berisi berkas JSON dengan nama tahun awal dan akhir berikut berlaku untuk PL.

```powershell
node scripts/train.mjs 2021 1415.json 1516.json 1617.json 1718.json 1819.json 1920.json 2021.json 2122.json 2223.json 2324.json 2425.json 2526.json
$env:LEAGUE="PL"
npm run backtest -- 2223.json 2324.json 2425.json 2526.json 2627.json
npm run backtest -- --previous 2122.json 2223.json 2324.json 2425.json 2526.json 2627.json
npm run backtest -- --shots --previous 2122.json 2223.json 2324.json 2425.json 2526.json 2627.json
Remove-Item Env:LEAGUE
```

Untuk liga selain Inggris, kosongkan LEAGUE dan mulai dari 2324.json sebagai musim referensi. Gunakan satu liga per perintah. Baca Aggregate, pooled untuk Inggris dan combined untuk lainnya. Opsi --shots memperbarui serangan dan pertahanan memakai 30% gol dan 70% HST/AST yang dikonversi memakai rasio gol per tembakan tepat sasaran musim sebelumnya. Hasil aktual tetap menentukan Elo. Data tembakan belum tersedia secara rutin di aplikasi.

## Prediksi awal dan jurnal

Klik **Analisis gratis** untuk menghitung satu laga. Regresi berjalan lokal pada server tanpa token AI. Untuk Premier League, jika data tersedia, laju gol aktif merupakan rata-rata 50/50 dari Elo dan regresi Poisson. Jika tidak tersedia atau kedua klub tidak ditemukan pada musim lalu, sistem memakai Elo. Kompetisi lain tetap memakai Elo. Kartu perbandingan memisahkan prediksi statistik dari probabilitas berdasarkan harga pasar.

**Jurnal prediksi** menyimpan prediksi pertama untuk tiap laga sebelum kickoff, termasuk waktu pencatatan dan versi model, hingga 500 laga di localStorage browser. Gunakan **Periksa hasil** untuk mencocokkan hasil reguler yang sudah final pada musim berjalan. Satu permintaan per liga jika cache kosong. Ekspor JSON sebelum menghapus penyimpanan situs. Impor menggabungkan hingga 500 entri, mempertahankan prediksi lokal saat ada duplikat. Skor model dan pasar memakai laga selesai yang sama dengan odds 1X2 lengkap. Sampel di bawah 100 ditandai. Bandingkan keyakinan rata-rata dengan proporsi hasil benar dan Brier 1X2. Jurnal tidak melatih ulang model.

DeepSeek mengulas satu pertandingan lewat tombol di aplikasi atau perintah terminal. Estimasi biaya Flash memakai jumlah token yang dilaporkan dan tarif 24 Desember 2026. Nilai nol untuk cache lokal berarti tidak ada panggilan DeepSeek baru. Cek tagihan aktual di penyedia.

## Pemakaian API per proses server

- Semua liga memakai satu permintaan jadwal tujuh hari. Daftar dibatasi 30 laga terdekat yang memiliki kedua tim.
- Membuka liga atau menganalisis laga mengambil satu daftar pertandingan musim berjalan per kompetisi. Cache 30 menit dipakai bersama untuk jadwal liga, form dan H2H. Halaman detail langsung memakai satu permintaan terpisah per ID yang belum tersimpan.
- Football-Data dibatasi 10 panggilan per 60 detik. Request serentak untuk data yang sama berbagi satu panggilan. Respons gagal disimpan sementara. Saat menerima 429, server menunda panggilan ke penyedia itu.
- Jika dikonfigurasi, The Odds API dipanggil setelah syarat sampel terpenuhi. Satu wilayah UK, pasar h2h dan totals, cache satu jam per liga. Harga bisa berubah selama interval tersebut. Hanya pasangan tim dan waktu yang cocok dalam toleransi satu jam yang digunakan. Total harus tepat 2,5.
- Cache dan batas pemakaian berlaku di memori satu proses. Restart atau beberapa instance bisa menambah pemakaian. Untuk akses publik tambahkan autentikasi, kuota bersama dan pemantauan penggunaan.

## Batas analisis

POST /api/analyze dan /api/odds menerima `{"leagueCode":"PL","matchId":123}` dengan ID aktual dari daftar pertandingan. GET /api/h2h memerlukan league dan matchId.

Panel form menampilkan hingga 10 hasil reguler terbaru per tim di kompetisi musim berjalan. Lima hasil terakhir merupakan bagian dari sepuluh tersebut. Hanya pertandingan selesai dengan skor valid yang dipakai. Jika salah satu tim kurang dari lima laga, tidak ada prediksi. H2H hanya menampilkan pertemuan pada kompetisi dan musim yang sama.

Model lama (baseline) memakai hingga 10 laga dan smoothing setara 5 laga rata-rata. Model Elo memutar ulang musim dari awal. Rating Elo (K=24, bonus kandang 50) berkontribusi 35% pada penyesuaian log laju gol. Sisanya berasal dari rating serangan dan pertahanan kedua tim yang diperbarui berdasarkan selisih gol aktual dan ekspektasi, dibatasi ±2 gol per pembaruan. Rata-rata gol liga distabilkan dengan prior 10 laga (1,5 kandang dan 1,2 tandang). Model Poisson independen, tanpa data tembakan, cedera atau susunan pemain sebagai fitur numerik. Parameter dipilih menggunakan log loss 1X2 di Premier League 2023/24 dan 2024/25. CL dan PPL belum diuji lintas musim.

## Backtest tanpa API

Gunakan Node 22.18+ dan jalankan `npm run backtest -- musim1.json musim2.json`. Satu file per liga per musim, termasuk laga awal untuk riwayat. Format berupa array baris `[["2026-08-21","Tim A","Tim B",3,0]]` atau JSON musim dari [OpenFootball](https://github.com/openfootball/football.json). Pakai nama tim konsisten. Set TRACE_DATE ke tanggal YYYY-MM-DD untuk detail. Data dengan tanggal yang sama tidak saling digunakan. Skor lebih rendah lebih baik untuk log loss, Brier 1X2 dan Brier Over 2,5. Jika harga tidak tersedia, pengujian hanya mengukur prediksi skor dan hasil.

## Seleksi pasar khusus backtest

Hanya 1X2 dan total 2,5 dari bookmaker yang cocok, maksimal 90 menit sejak pembaruan. Kedua model harus mencapai 55%, selisih model maksimal 10 poin persentase dan peluang terendah minimal 3 poin di atas 100/odds. Urutkan dengan EV (%) = peluang terendah (%) × odds − 100. Perhitungan kandidat hanya berjalan di backtest. Jurnal lama tetap bisa diimpor. Dua model memakai data yang sama, sehingga kesepakatan bukan bukti independen. Ambang eksperimental ini tidak menjamin keuntungan.

## Tombol Analisis DeepSeek

Isi `DEEPSEEK_API_KEY` dan `DEEPSEEK_REQUEST_LIMIT=5` di `.env.local`, lalu restart server dan buka lewat http://localhost:3000. Endpoint `/api/premium` hanya melayani localhost dan halaman yang sama. Jangan mengisi key DeepSeek di server publik karena pembatas ini bukan pengganti login. Pengunjung di luar localhost tidak melihat opsi DeepSeek. Batas tombol dihitung per bulan, termasuk percobaan gagal, dan terpisah dari perintah terminal. Hasil laga dengan input identik disimpan satu jam. Output maksimum 1000 token. AI menjelaskan angka dan tidak mengubahnya.

## Ulasan DeepSeek lewat terminal

Jalankan server di port 3000. Di terminal kedua, gunakan `npm run review -- PL 123 preview` dengan ID pertandingan asli dari /api/matches?league=PL. Preview tetap memanggil analisis olahraga biasa. Untuk AI, isi DEEPSEEK_API_KEY dan atur DEEPSEEK_REQUEST_LIMIT=5 di .env.local lalu jalankan `npm run review -- PL 123 deepseek`. Hasil muncul di terminal. Jangan masukkan key ke Git.

Batas kumulatif lokal 0–500 percobaan dalam folder .local-analysis/usage/deepseek, termasuk percobaan gagal. Simpan folder tersebut. Input JSON maksimum 4800 byte dan output maksimum 350 token, tanpa thinking. Cadangan konservatif $0,006 per percobaan pada tarif Flash Desember 2026. Ini pembatas jumlah panggilan, bukan jaminan tagihan. Folder lain, reset, perubahan harga dan pemakaian orang lain tidak tercakup. Cache satu jam untuk input identik. Ringkasan AI tidak memengaruhi angka atau keputusan.

## Riset pemain opsional

Mode `npm run review -- PL 123 gemini` meminta Gemini 3.5 Flash-Lite mencari berita melalui Google Search. Mode `npm run review -- PL 123 dual` juga mengirim potongan teks berita ke DeepSeek bersama statistik. Tautan sumber ada di keluaran terminal. Jika Gemini tidak mengembalikan sumber, proses berhenti. Periksa tanggal dan isi sumber sendiri. Kutipan belum menjamin akurasi setiap klaim. Data tersebut hanya untuk ulasan dan tidak dipakai dalam backtest maupun penilaian otomatis.

Aktifkan hanya jika proyek Gemini API memiliki akses Search dan anggaran tersendiri. Isi GEMINI_API_KEY serta GEMINI_REQUEST_LIMIT=1 untuk percobaan pertama (maksimal 10 permintaan lokal). Satu permintaan dapat menjalankan beberapa pencarian. Mode ini tidak termasuk dalam batas DeepSeek. Biarkan nol bila ragu. Kedua API diuji dengan respons simulasi, tanpa kredensial aktif.

### Uji harga historis

Tambahkan kolom keenam opsional pada setiap baris JSON, misalnya `{"home":2.1,"draw":3.4,"away":3.5,"over25":1.9,"under25":1.9}`. Hanya gunakan harga desimal sebelum kickoff untuk pertandingan dan garis yang sesuai. Program menghitung jumlah pertandingan yang memiliki harga, yang dilewati, hit, serta perubahan unit dan ROI simulasi per pasar dengan bobot satu unit per kandidat. Harga penutupan tidak selalu tersedia pada waktu pengguna melakukan analisis.

## Pembanding pasar

Pasar menormalkan kebalikan harga desimal pada grup lengkap 1X2 atau total 2,5 secara terpisah. Gabungan adalah pembanding eksploratif (75% pasar, 25% model aktif), tidak menentukan kandidat. Backtest menampilkan market dan blend untuk laga dengan kedua grup harga lengkap. Bandingkan ukuran sampel sebelum menarik kesimpulan. Bobot ini belum diuji prospektif.

### Kartu merah dan format CSV

Untuk arsip Football-Data.co.uk per musim, jalankan `python scripts/football_csv.py E0.csv musim.json` dengan nama keluaran baru, lalu `npm run backtest -- musim.json`. Konverter memakai kolom harga penutupan Bet365 dan kartu HR/AR berdasarkan nama, karena posisi kolom berubah antar musim. Format JSON mendukung objek ketujuh seperti `{"HR":0,"AR":1}`.

previousRed berarti minimal satu tim menerima kartu merah pada laga liga terakhirnya sebelum tanggal prediksi. noPreviousRed berarti keduanya nol. Jika data tidak tersedia, pertandingan tidak masuk kedua kelompok. Ini diagnostik observasional untuk model Elo + gol, bukan bukti pemain tertentu absen atau penyebab kekalahan. Data kartu laga yang diuji tidak digunakan untuk memprediksi laga itu sendiri.

## Arsip evaluasi Elo sebelum regresi lintas musim

Data uji dari [arsip CSV](https://github.com/Lonjedzeke/football-model/tree/main/data), e0_2425.csv, e0_2526.csv, e0_2627.csv hingga 21 Desember 2026. Pengujian per tanggal mengecualikan seluruh pertandingan hari yang sama. Aplikasi juga mengecualikan seluruh hari pertandingan dalam UTC. Model memperbarui rata-rata liga setelah semua laga yang memiliki waktu sama diproses.

| Liga Inggris | Laga uji | 1X2 form | Elo + gol | Pasar | Gabungan | Kandidat benar/total | Unit simulasi |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2024/25 | 330 | 161 | 169 | 182 | 176 | 28/53 | −1,17 |
| 2025/26 | 330 | 160 | 157 | 163 | 161 | 24/57 | −11,29 |
| 2026/27 sebagian | 110 | 51 | 51 | 53 | 53 | 12/20 | +4,63 |

Hasil bersifat eksploratif. Musim 2024/25 termasuk data pemilihan model dan hasil 2026/27 sudah pernah diperiksa. Gabungan memakai harga penutupan yang mungkin berbeda dari harga saat analisis. Tidak ada pemakaian AI dalam evaluasi ini.

## Arsip model PL v2 dan pengujian lintas musim

Bobot lama ada di `src/lib/math/plFallback.json`. Model dilatih dengan 2.271 laga yang memenuhi syarat pada 2015/16–2021/22, dengan 2014/15 sebagai musim acuan pertama. Data [OpenFootball](https://github.com/openfootball/football.json) sampai 2023/24 serta arsip Football-Data.co.uk untuk 2024/25 dan 2025/26. Statistik gol per tim dinyatakan relatif terhadap rata-rata musim itu. Untuk laga tahun awal Y hanya tabel Y−1 yang diakses, serta hasil yang sudah selesai pada musim berjalan. Musim setelah batas pelatihan hanya menambah tabel acuan untuk musim berikutnya. Pembaruan setelah musim 2026/27 memerlukan tabel baru.

Untuk melatih versi baru dengan rating sebelumnya, jalankan `node scripts/train.mjs 2021` diikuti daftar file JSON lengkap 2014/15 sampai 2025/26 secara berurutan, satu file per musim. Simpan stdout sebagai JSON UTF-8, cek hasil sebelum mengganti pl.json. Batas tahun 2021 menunjukkan tahun awal musim terakhir untuk melatih bobot. Regresi memakai penalti L2, memperhitungkan kandang, proyeksi Elo, gol dan kebobolan musim lalu, status pendatang baru dan proporsi musim yang sudah berlangsung. Naik turunnya rata-rata gol kompetisi diakomodasi dengan prior 60 laga.

Untuk mereproduksi evaluasi, konversi lima file [CSV liga Inggris](https://github.com/lemoniskartikeya/epl-match-outcome-prediction/tree/main/data) untuk 2022/23–2023/24 dan [arsip berikutnya](https://github.com/Lonjedzeke/football-model/tree/main/data) untuk 2024/25–2026/27 memakai skrip di atas. Batasi musim terakhir sampai 21 Desember 2026. Di PowerShell jalankan:

```powershell
$env:LEAGUE="PL"
npm run backtest -- 2223.json 2324.json 2425.json 2526.json 2627.json
Remove-Item Env:LEAGUE
```

Kolom combined adalah Elo sebelumnya, trained adalah regresi, pooled adalah model aktif dengan fallback Elo. Model tanpa harga dinilai pada 1.429 laga yang sama. Market adalah harga penutupan setelah normalisasi. Blend memakai 75% pasar dan 25% model aktif. Pengujian ini eksploratif karena beberapa varian sudah dibandingkan pada periode tersebut.

| Metrik | Elo awal | Model aktif | Pasar penutupan |
|---|---:|---:|---:|
| 1X2 benar | 738 | 740 | 779 |
| Log loss 1X2 | 0,9988 | 0,9923 | 0,9702 |
| Brier 1X2 | 0,5970 | 0,5927 | 0,5769 |
| O/U 2,5 benar | 834 | 827 | 835 |
| Brier Over 2,5 | 0,2439 | 0,2425 | 0,2393 |

Simulasi harga penutupan satu unit per kandidat, bukan prediksi penghasilan. Aturan lama menghasilkan −0,79 unit untuk 299 kandidat. Mengganti model tanpa mengubah ambang menghasilkan −3,30 unit untuk 139 kandidat (74 benar). Perbaikan kualitas probabilitas tidak membuktikan berkurangnya kerugian.
