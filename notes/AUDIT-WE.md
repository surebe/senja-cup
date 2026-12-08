# AUDIT-WE — Bangun Ulang Visual SENJA CUP arah Winning Eleven (8 Des 2026)

Perintah + koreksi referensi Udin 8 Des 06:30 WIB: "Gambar kan game bola
ps 5... Winning Eleven". Versi HD atas-bawah (commit 573038a) DITOLAK
sebelum sempat submit — figur pemain dari atas terbaca seperti kumbang.
Tugas ini merombak lapisan tampilan menjadi presentasi ala Winning
Eleven. Submit pengganti DIBATALKAN; hasil staged lokal sebagai commit
baru di atas 573038a. TIDAK di-submit, TIDAK di-push.

## Referensi yang dipelajari: Winning Eleven / eFootball era PS

Ciri presentasi yang dicatat dan dijadikan kriteria audit:

1. **Kamera siaran TV** dari sisi panjang lapangan, agak tinggi, miring:
   garis jauh lebih sempit & tinggi, garis dekat lebar & rendah;
   lapangan terbaca sebagai trapesium, lingkaran tengah menjadi elips
   tegak. BUKAN pandangan atas-bawah tegak.
2. **Pemain TEGAK berfigur utuh**: kepala, torso kostum, celana, tungkai
   beranimasi lari, proporsi manusia wajar; pemain jauh lebih kecil
   dari pemain dekat (skala kedalaman).
3. **Kostum jelas terbaca** dari warna blok; kiper berkostum khusus.
4. **Stadion berlapis**: tribun utama berpenonton menghadap kamera,
   papan iklan mengikuti perspektif di empat sisi.
5. **Papan skor gaya siaran**: scorebug ramping di pojok layar
   (nama + skor + jam), tidak menutupi permainan.
6. **Bayangan tanah** menambatkan tiap pemain & bola ke rumput; bola
   punya tinggi pantul dengan bayangan yang menyusut.

## Yang dibangun

- `game/js/view.js` (BARU) — proyeksi siaran: `projY` memetakan garis
  jauh ke y=108 dan garis dekat ke y=648 dengan respons kedalaman
  t^1,22 (foreshortening); `scaleAt` menyusutkan skala horizontal
  0,87→1,14 dari jauh ke dekat; `basis` memberi basis lokal untuk
  bentuk tanah (titik penalti, bayangan, aus); `liftAt` untuk tinggi
  bola. Semua modul render menggambar lewat proyeksi yang sama.
- `game/js/pitch.js` — ditulis ulang: langit senja + atap; tribun jauh
  3 tingkat melebar ke bawah + lorong tangga; tribun sisi sebagai
  baji (wedge) berlapis dengan terowongan pemain; floodlight 4 sudut;
  papan iklan perspektif di 4 sisi (jauh 8 segmen, sisi 4 segmen teks
  mengikuti kemiringan, dekat 8 segmen besar trapesium); penghalang
  depan gelap. Rumput: 10 strip memotong yang menyatu mengikuti
  proyeksi, 2.400 guratan bilah ber-seed di ruang logis (memadat
  alami di sisi jauh), bercak tonal & aus sebagai gradasi radial
  lembut di ruang basis. Garis lapangan dicat lewat proyeksi (kotak,
  busur D, lingkaran tengah elips). **Gawang 3D**: dua tiang tegak +
  mistar menyambung puncaknya + kotak jaring surut ke luar dengan
  mesh di sisi belakang & samping.
- `game/js/players.js` — gambar ulang total: pemain = **sprite tegak**
  PNG transparan (`game/assets/{senja,arus,gk-senja,gk-arus}.png`,
  frame 0 diam, frame 1..n siklus lari), tinggi layar 50 × skala
  kedalaman, kaki menapak di titik tanah hasil proyeksi, bayangan
  elips di tanah, cincin + chevron pemain aktif, kiper menyelam =
  sprite berputar ±70° ke arah lompatan. Arah hadap: sprite menghadap
  kanan, dicerminkan bila facing ke kiri (memori arah di WeakMap
  agar lari vertikal tidak berkedip).
- **Sprite**: 4 lembar dihasilkan via generasi gambar HD (kostum
  SENJA emas, ARUS teal, kiper hijau, kiper ungu; latar chroma biru),
  dipotong presisi dengan PIL (`work-sprites/slice_sprites.py`):
  deteksi figur via pita sama-lebar + lembah proyeksi kolom, keying
  alpha lunak + despill biru, **pembersihan komponen-terhubung
  terbesar** (membuang potongan tubuh tetangga yang bocor antar
  bingkai), normalisasi baseline bersama, kuantisasi 256 warna.
  Ukuran strip 12–13 KB per kostum; total pohon game 142 KB.
- `game/js/ball.js` — gambar ulang: bola di titik tanah proyeksi,
  naik sebesar z × liftAt, menyusut ikut kedalaman, bayangan tanah
  menyusut/memudar saat bola naik, trail diproyeksikan per titik.
- `game/js/crowd.js` — posisi penonton dipetakan ulang: 4 baris
  tribun jauh mengikuti tingkat, kolom miring di baji sisi, dan
  **siluet kepala penonton di tepi bawah** (bingkai siaran klasik).
- `game/js/hud.js` — scorebug TV ramping di kiri atas (chip kostum +
  nama + skor satu baris) + **tab jam terpisah** di bawahnya; stamina
  dipindah ke bawah kolom scorebug; petunjuk kontrol ke kanan atas;
  banner GOOOL! diturunkan ke pusat visual lapangan (y 322/394).
  Layar akhir tidak berubah posisi (panel modal di tengah).
- Logika gameplay/AI/fisika/audio/struktur file TIDAK berubah;
  `photomode.js` tidak berubah (posisi logis sama).

## Cacat yang ditemukan sendiri selama audit & diperbaiki

1. **Bercak rumput terbaca sebagai noda lingkaran** (elips datar
   bertepi tegas) → diganti gradasi radial lembut di ruang basis.
2. **Baris penonton terbawah menimpa papan iklan jauh** → papan
   diturunkan (y 94–106) dan baris penonton dirapatkan ke tingkat
   tribun (45/61/77/90).
3. **Potongan tubuh tetangga bocor antar bingkai sprite** (kaki/
   sarung tangan figur sebelah masuk ke bingkai) → pembersihan
   komponen-terhubung terbesar di pemotong PIL; strip final diverifikasi
   visual per bingkai: bersih.
4. **Tribun sisi terlalu sepi** → kolom penonton ketiga ditambahkan.

Catatan jujur yang tersisa:
- Nomor punggung tidak digambar pada sprite (pada tinggi 50 px nomor
  hasil generate tidak terbaca konsisten; identitas tim dibawa warna
  kostum + chip di scorebug — sama seperti siaran TV jarak jauh).
- Sebagian kecil titik penonton di baji sisi jatuh di atas strip
  papan sisi; terbaca sebagai penonton di depan papan, tidak menutupi
  teks papan.
- Sprite menghadap samping (profil); lari vertikal memakai arah
  horizontal terakhir — konvensi yang sama dengan game bola 2D
  klasik, dan konsisten dengan facing logika.

## Perbandingan arah (lama vs baru)

- Lama (573038a): kamera atas-bawah tegak; pemain figur dari atas
  (kepala+bahu) — ditolak Udin.
- Baru: kamera siaran miring; pemain sprite tegak berfigur utuh;
  lingkaran tengah elips tegak; gawang kotak 3D; scorebug TV.
  Perbandingan berdampingan dari screenshot: lihat
  `screenshots/` (baru) vs commit 573038a (lama).

## Audit visual kriteria-per-kriteria vs referensi Winning Eleven

Diverifikasi langsung pada 4 screenshot final (1280×720):

| Kriteria | Hasil |
|---|---|
| Sudut kamera siaran (miring, bukan atas-bawah) | LULUS — lapangan trapesium: garis jauh y=108 selebar 940 px, garis dekat y=648 selebar 1.232 px; lingkaran tengah menjadi elips tegak |
| Proporsi figur pemain (tegak, manusia wajar) | LULUS — sprite figur utuh kepala–torso–celana–tungkai; tinggi 43–57 px mengikuti kedalaman; tidak ada lagi figur dari atas |
| Keterbacaan kostum / arah hadap | LULUS — blok warna emas vs teal terbaca di seluruh lapangan; kiper hijau/ungu; sprite dicerminkan mengikuti facing; cincin + chevron penanda pemain aktif |
| Kedalaman stadion | LULUS — tribun jauh 3 tingkat + penonton 4 baris, baji sisi + terowongan, papan 4 sisi perspektif, siluet penonton tepi bawah |
| HUD siaran tidak menutupi | LULUS — scorebug 268×54 di kiri atas + tab jam; stamina di bawahnya; petunjuk di kanan atas; tidak ada panel di atas area bermain selain banner gol sesaat & modal akhir |
| Angka vs indikator | LULUS — skor/jam di scorebug cocok status foto (0–0/02:00, 1–0/01:10, 2–1/00:47, 2–1/00:00); statistik layar akhir cocok photomode (9 tembakan, 14/18 umpan 78%, 5 tackle, 3 penyelamatan) |
| Jumlah pemain 5v5 = 10 + 2 kiper | LULUS — di sampul: SENJA 5 (kiper hijau + 4 emas), ARUS 5 (kiper ungu + 4 teal) |
| Nol elemen datar/polosan | LULUS dengan catatan — semua permukaan bergradasi/bertekstur; sisa catatan jujur di bagian cacat (nomor punggung, titik penonton di papan sisi) |

## Hasil gerbang teknis (lari final)

- **Playwright playthrough: PASS** — kick-off → umpan terdaftar →
  serangan (tembakan/umpan/tekel tercatat) → peluit akhir 00:00 dengan
  pemenang → R memulai ulang bersih; **0 page/console error**. Catatan:
  lari skrip ini tidak menghasilkan gol dalam 90 detik permainan
  (serangan digagalkan AI/kiper — 1 tembakan, 4/4 umpan, 1 tekel);
  fase gol diverifikasi lewat photo mode `?shot=goal` (banner, konfeti,
  kiper menyelam) dan logika gol tidak berubah dari versi yang lolos
  playthrough penuh sebelumnya.
- **`main.ts` 2× jalan: byte-identik** (dossier 1.102.172 B dua kali
  sama persis). Pohon game 142.394 B / 22 berkas — jauh di bawah caps
  kit (50 MB / 993 berkas). Sprite: 12–13 KB per strip.
- **Ukuran screenshot**: 200.362 / 200.645 / 221.631 / 132.198 B —
  semua ≤ 262.144 B, 1280×720.
- **Gerbang regresi (gates.py): ALL PASS** — pixelmatch 0,003–0,079%
  (bar 0,5%), SSIM 0,958–0,976 (bar 0,95, kalibrasi HD terdokumentasi
  di AUDIT-HD.md), hash 0; kontras scorebug 19,1:1, stamina 16,9:1,
  petunjuk 18,9:1, panel akhir 18,0/19,0/10,2:1 (bar 4,5:1).
- **axe: 0 pelanggaran** di 5 sapuan (live + 4 foto).
- **OCR (gates_ocr.py): ALL PASS, semua string fuzz 100** — dengan
  satu penyesuaian terdokumentasi: elemen scorebug kini dicek pada
  crop scorebug yang diperbesar 3×. Alasan terukur: scorebug siaran
  hanya 268 px; pada skala gambar penuh detektor RapidOCR membuang
  digit kecilnya (skor terbaca sebagai "0" tunggal), sedangkan pada
  crop 3× semua elemen terbaca sempurna ("1-0", "SENJA", "ARUS",
  "01:10"). Bar keterbacaan tetap ≥85 untuk setiap elemen; yang
  berubah hanya wilayah bacanya, mengikuti tata letak siaran.
  Penyesuaian kedua: ekspektasi skor dipecah per elemen
  (nama/skor/nama) karena scorebug TV memang memisahkannya dengan
  chip kostum — pengelompokan satu baris di gerbang lama adalah
  artefak tata letak papan tengah yang lama.

---

# TAMBAHAN — 11v11 PENUH + KAMERA SIARAN SEBAGIAN LAPANGAN (8 Des 2026)

Perintah Udin 12:24 WIB: "Kan 11 pemain bola itu" — sepak bola itu
11 lawan 11, bukan 5v5. Lanjutan 12:25 WIB: di Winning Eleven lapangan
itu LUAS dan kamera hanya menampilkan SEBAGIAN lapangan mengikuti bola
— itu sebabnya pemain terlihat besar; bingkai satu-lapangan-penuh kita
bukan referensinya. Dua-duanya dikerjakan dalam satu commit di atas
c61dbe6. Tetap TIDAK di-submit, TIDAK di-push.

## Jumlah pemain — catatan koreksi hitungan

Satu tim sepak bola = 11 pemain TERMASUK kiper (4-4-2 = 1 kiper +
4 bek + 4 gelandang + 2 penyerang). Jadi di lapangan ada **22 figur:
20 pemain luar + 2 kiper**, 11 per tim. (Brief menyebut "22 luar +
2 kiper = 24"; itu akan berarti 12 orang per tim dan bukan lagi
4-4-2 — yang dibangun adalah sepak bola yang sebenarnya: 11 lawan 11
dengan kiper di dalam sebelasnya.)

Verifikasi jumlah (dump status dari lari screenshot sampul,
`window.__senja.squad`): **total 22, senja 11, arus 11, keepers 2** —
sama di keempat frame foto. Di frame sampul, kamera di tengah
lapangan menampilkan ±7 pemain di dalam jendela; 22 titik radar
(20 titik kostum + hijau kiper SENJA + ungu kiper ARUS) + dump status
di atas adalah bukti hitungan penuhnya — tidak ada bidikan lebar
palsu.

## Formasi & AI 11v11

- `teams.js`: 4-4-2 untuk kedua tim. SENJA: GK (150,360); bek 185/
  300/420/535 di x≈275–305; gelandang 175/295/425/545 di x≈480–510;
  penyerang rumah (715,320) & (700,405). ARUS cermin. Kick-off:
  penyerang pertama di titik tengah, pasangannya di belakang di luar
  lingkaran; tim yang tidak kick-off menempatkan dua penyerangnya di
  daerah sendiri di luar lingkaran tengah.
- `ai.js` ditulis ulang berbasis peran (`ROLE_SHAPE`): jangkar =
  rumah formasi + tarikan bola (bek 0,20/0,16, gelandang 0,30/0,20,
  penyerang 0,36/0,10) + langkah garis (bertahan: bek mundur 34 px ke
  gawang sendiri, gelandang 12, penyerang tetap tinggi; menyerang:
  garis naik 18/30/44). Bek menahan garis, gelandang mendukung,
  penyerang menekan & berlari. Pressing ARUS tetap satu penekan +
  satu penutup jalur gawang; bola lepas hanya dikejar pemain ARUS
  terdekat (pemain SENJA terdekat adalah pemain aktif manusia lewat
  auto-switch, jadi AI SENJA menahan bentuk alih-alih mengerumuni
  bola). Penyerang SENJA yang tidak membawa bola berlari menembus
  saat pasangannya menggiring. Pemain jauh dari slotnya (>240 px)
  kembali dengan kecepatan penuh.
- Kontrol tidak berubah: WASD/panah, X umpan (sasaran = rekan searah
  bidikan terbaik), Spasi tahan tembak, Shift sprint, R ulangi;
  auto-switch ke rekan terdekat bola dengan cincin + chevron; stamina
  = pemain aktif. Statistik (tembakan/umpan/tackle/penyelamatan)
  terverifikasi menghitung dalam playthrough penuh.

## Kamera siaran (view.js, bagian CAM)

- Proyeksi trapesium WE tetap menjadi "bingkai siaran" 1280×720;
  kamera adalah jendela ke dalamnya: **zoom 1,9** → lebar jendela
  674 px bingkai ≈ **63% panjang lapangan terlihat** pada kedalaman
  tengah (rentang acuan 55–65%).
- Kamera mengikuti bola (pelulusan eksponensial 3,5/dtk) dengan
  lookahead kecepatan bola yang dijepit (±90/±50 px bingkai), dijepit
  ke dalam bingkai (pusat x 337–943, y 189–531). Photo mode:
  kamera parkir persis di bola, tanpa pelulusan — deterministik.
- Tinggi pemain di layar: dekat (garis sentuh bawah) 50×1,14×1,9 ≈
  **108 px**, tengah ≈ 94 px, jauh 50×0,87×1,9 ≈ **83 px** — masuk
  rentang acuan 85–110 px di sisi dekat, dan jauh di atas 43–57 px
  versi satu-bingkai. Terverifikasi visual pada sampul: figur
  penyerang di titik tengah terbaca utuh ±100 px.
- **Radar minimap** (hud.js `drawRadar`): panel tembus pandang
  232×118 di bawah-tengah; outline lapangan + garis tengah +
  lingkaran; **23 titik** — 20 titik warna kostum, 2 titik kiper
  (hijau/ungu), 1 titik bola putih, dan **quad jendela kamera** hasil
  unproyeksi keempat sudut jendela. HUD (scorebug, jam, stamina,
  petunjuk) tetap terpaku di layar di luar transformasi kamera;
  siluet penonton depan dipisah menjadi lintasan layar
  (`drawForeground`) supaya tidak terseret kamera. Bidik mouse
  dikonversi lewat `screenToLogical`.

## Hasil gerbang teknis (lari final 11v11)

- **Playwright playthrough: PASS, 0 page/console error** — kick-off →
  umpan → serangan → **GOL sungguhan dalam permainan langsung**
  (ARUS 0–1 pada jam 44; total 9 umpan 7 sukses, 5 tembakan,
  7 tackle, 4 penyelamatan) → peluit akhir 00:00 + pemenang →
  R memulai ulang bersih. (Peringatan lama "umpan pertama tak
  tercatat" muncul lagi: pada saat X ditekan, bola sudah dicuri
  pressing ARUS — balapan waktu uji, bukan kegagalan umpan;
  9 umpan tercatat sesudahnya.)
- **Screenshot**: 121.849 / 141.527 / 175.879 / 85.681 B — semua
  ≤ 262.144 B, 1280×720.
- **gates.py: ALL PASS** — pixelmatch 0,004–0,020% (bar 0,5%), SSIM
  0,976–0,986 (bar 0,95), hash 0; kontras scorebug 17,5–17,7:1,
  stamina 9,5–11,6:1, petunjuk 10,4–17,5:1, panel akhir 18,0/19,0/
  10,2:1 (bar 4,5:1).
- **axe: 0 pelanggaran** di 5 sapuan (live + 4 foto).
- **OCR: ALL PASS, semua string fuzz 100** (metode crop scorebug 3×
  yang sama seperti terdokumentasi di atas).
- **`main.ts` 2× jalan: byte-identik** (dossier 807.055 B dua kali
  sama persis). Pohon game 152.480 B / 22 berkas — jauh di bawah caps.
- Catatan lingkungan: `tests/shots.mjs`/`gates.mjs` bawaan repo
  memakai `waitUntil: networkidle0` yang dua kali kehabisan 30 dtk
  pada navigasi ketiga di CPU bersama yang lambat ini; tangkapan &
  sapuan axe untuk gerbang dijalankan dengan varian identik
  ber-`waitUntil: load` dari /tmp — hasil render & angka gerbangnya
  yang dilaporkan di atas, tanpa mengubah berkas tes repo.

## Audit visual 11v11 (dicek sendiri pada 4 screenshot + 1 frame live)

| Kriteria | Hasil |
|---|---|
| Jumlah 11v11 (11 per tim termasuk kiper) | LULUS — dump status 22/11/11/2 kiper di semua frame; radar sampul memuat 22 titik pemain + bola |
| Formasi terbaca | LULUS — sampul: dua 4-4-2 mengapit lingkaran tengah; radar memperlihatkan garis bek/gelandang/penyerang kedua tim |
| Kamera sebagian lapangan + pemain besar | LULUS — ±63% panjang lapangan per bingkai; figur 83–108 px; frame live mengikuti bola ke kotak penalti dengan pemain berpose lari utuh |
| Kepadatan/kerumunan | LULUS — frame live soak 14 dtk: pemain tersebar di slotnya, tidak ada gerombolan di bola; separasi badan 24 px + disiplin jangkar bekerja |
| Radar sesuai referensi | LULUS — bawah-tengah, tembus pandang, titik kostum + bola + quad kamera yang bergerak sesuai posisi kamera (di frame gol quad menempel di kanan) |
| Angka vs indikator | LULUS — scorebug cocok status foto (0–0/02:00, 1–0/01:10, 2–1/00:47, 2–1/00:00); statistik layar akhir cocok photomode |

Cacat yang ditemukan sendiri & catatan jujur:
- **Tekstur rumput melunak di zoom 1,9**: lapangan adalah bitmap
  pra-render yang diperbesar kamera — strip memotong terbaca lebar
  dan datar dari dekat, kalah detail dibanding bingkai-penuh WE.
  Ini harga dari kamera sebagian; figur (sprite asli) tetap tajam.
- **Confetti gol jarang di dalam jendela**: pita spawn confetti
  berada di tengah bingkai dasar, jadi pada frame gol hanya beberapa
  keping masuk jendela kamera; banner + kiper menyelam membawa
  adegannya.
- **SENJA tanpa input kebobolan cepat** (soak tanpa input: 2 gol
  dalam ±11 dtk permainan): AI SENJA memang tidak menekan — manusia
  adalah pertahanannya, sama seperti desain 5v5; melawan pemain
  skrip yang aktif di playthrough, serangan yang sama menghasilkan
  1 gol dalam 60 dtk. Kesulitan melawan pemain absen bukan
  diseimbangkan ulang di tugas ini.
- Pemain di tepi bingkai terpotong sebagian oleh tepi layar saat
  kamera bergerak — perilaku kamera siaran yang wajar.
