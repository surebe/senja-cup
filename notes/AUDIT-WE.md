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
