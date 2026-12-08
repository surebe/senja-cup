# SENJA CUP — Sepak Bola 11v11

![SENJA CUP](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/surebe/senja-cup/rank.svg)
![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/surebe/senja-cup/reward.svg)

Bounty: [best-soccer-game-20261207-1600](https://make.fun/c/best-soccer-game-20261207-1600)

Sepak bola 11 lawan 11 di lapangan senja: **SENJA FC** (kuning amber) melawan
**ARUS FC** (teal). Pertandingan penuh 2 menit — kick-off, umpan, tembakan,
gol, sampai peluit akhir.

## Cara main

Buka `game/index.html` di Chrome desktop (atau sajikan `game/` lewat server
statis apa pun). Tidak butuh jaringan.

| Kontrol | Aksi |
|---|---|
| WASD / panah | Gerak (pemain aktif bercincin) |
| X atau klik mouse | Umpan ke rekan searah bidikan |
| Spasi (tahan, lepas) | Tembak — makin lama ditahan makin keras dan makin meninggi |
| Shift | Sprint (menguras stamina) |
| R | Main lagi sesudah peluit akhir |

## Isi game

- **Mekanik:** sepak bola 11 lawan 11 formasi 4-4-2 — umpan ber-lead,
  tembakan charge yang meninggi dan melengkung, stamina (sprint menguras,
  lemah = lari dan tembakan melemah), pressing lawan, kiper yang
  memposisikan diri dan menepis, AI berbasis peran yang menjaga bentuk
  formasi (bek menahan garis, gelandang mendukung/menekan, penyerang
  berlari membuka ruang), lemparan ke dalam dan tendangan gawang.
- **Pertandingan utuh:** jam mundur 02:00 → 00:00, gol → selebrasi 3 detik
  (banner GOOOL!, penonton melompat, confetti, sorakan), lalu kick-off
  ulang; 00:00 = peluit akhir + layar hasil (skor, pemenang, statistik).
- **Visual:** presentasi siaran ala Winning Eleven — kamera TV miring
  yang hanya menampilkan sebagian lapangan dan menggeser mengikuti bola,
  pemain sprite tegak hasil lukisan dengan bayangan tanah, scorebug TV
  ramping, dan radar minimap di bawah-tengah (22 titik pemain + titik
  bola + jendela kamera) supaya rekan di luar bingkai tetap terbaca.
- **Suara:** WebAudio sintetis (tendangan, peluit, sorakan) — tanpa file audio.

## Screenshot

Photo mode deterministik: `?shot=cover|play|goal|end&seed=1` menempatkan game
pada frame yang sama persis setiap render. Lihat `shots.json`.

## Struktur source

Satu berkas satu pekerjaan di `game/js/`: `main` (loop), `view`
(proyeksi siaran + kamera), `pitch` (lapangan), `teams` (tim + formasi),
`ball` (fisika bola), `players` (gerak + stamina), `ai` (rekan + lawan +
kiper), `actions` (umpan, tembak, tekel, restart), `match` (jam, skor,
gol, akhir), `crowd` (penonton + confetti), `hud` (papan skor, radar,
banner, layar akhir), `audio`, `input`, `photomode`.

## Serah

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `game/` + `screenshots/` dan menulis `dossier.json`
lewat `vendor/makefun-game.ts` (salinan kit yang tidak diubah).

## Lisensi

MIT — lihat `LICENSE`.
