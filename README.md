# Derbi Senja — 7v7 Turnamen Kampung

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/moonku-ai/derbi-senja-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/moonku-ai/derbi-senja-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sepak bola jalanan 7 lawan 7 di bawah lampu sorot senja. Pilih tim kampungmu, atur formasi,
menangkan semifinal, lalu angkat trofi di final — atau main satu laga cepat.

## Yang ada di dalam game

- **7v7** di lapangan penuh: 4 tim kampung (Garuda Senja, Elang Biru, Macan Putih, Naga Merah),
  masing-masing dengan rating dan 7 pemain bernama + atribut SPD / SHT / STA.
- **Mode Turnamen Senja**: semifinal → final, braket terlihat, semifinal 2 disimulasikan,
  juara dirayakan dengan confetti. Mode Laga Cepat untuk satu pertandingan.
- **4 formasi** (3-2-1, 2-3-1, 3-1-2, 1-3-2) dan **3 kesulitan** (Santai / Pro / Legenda).
- **Set piece lengkap**: kickoff, lemparan ke dalam, tendangan sudut, tendangan bebas
  (pelanggaran dari tekel), tendangan gawang, dan **adu penalti** bila seri di turnamen.
- **Pergantian pemain** saat turun minum (dua pemain paling lelah diganti pemain segar).
- **Statistik lengkap**: tembakan, tepat sasaran, operan, tekel, pelanggaran, tendangan sudut,
  penguasaan bola — plus log kejadian pertandingan dan komentator Bahasa Indonesia.
- **Skill moves**: operan terobosan (C), chip shot (V), slide tackle (Z), sprint (Shift),
  tembak ke arah kursor mouse.
- **Suasana**: langit senja, tribun penonton beranimasi, meter penonton yang naik saat gol,
  confetti + kembang api, SFX synth WebAudio (peluit, tendangan, sorakan) — tanpa file audio.
- **Deterministik**: satu seed = satu pertandingan yang sama (simulasi fixed-timestep 60 Hz).

## Kontrol

| Tombol | Fungsi |
|---|---|
| WASD / panah | Gerak |
| Shift | Sprint (pakai stamina) |
| Spasi / klik mouse | Tembak (ke arah kursor bila klik) |
| X | Oper |
| C | Umpan terobosan |
| V | Chip shot |
| Z | Slide tackle |
| Tab | Ganti pemain yang dikendalikan |
| P | Jeda |
| R | Mulai ulang |
| M | Bisu |
| Esc | Menu utama |

## Run it

```sh
node serve.ts
# buka http://localhost:8080
```

Game murni file statis di bawah `game/` (tanpa build step, tanpa network request,
tanpa library/CDN). Screenshot staging: `?shot=play|attack|goal|end&seed=N`.

## Struktur

- `game/index.html` — halaman game (Canvas 2D)
- `game/src/` — `config.js` (tim/formasi), `world.js` (simulasi murni, bisa diuji Node),
  `render.js` (gambar), `input.js`, `audio.js` (SFX synth), `shots.js` (staging screenshot),
  `main.js` (state machine + turnamen)
- `screenshots/` — 4 screenshot gameplay (cover: `1-aksi.jpg`)
- `main.ts` — program penyerahan (menyalin `game/` + `screenshots/` ke `/output`, menulis `dossier.json`)
- `test-balance.mjs` — sim headless AI-vs-AI (node) untuk cek keseimbangan skor

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
