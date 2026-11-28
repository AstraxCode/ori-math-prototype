# Dokumen Desain Proyek (PDD) — 2D Ori Math

## 1. Gambaran Umum & Visi
**2D Ori Math** (`ori.html`) adalah prototipe *action-platformer* 2D yang terinspirasi dari *Ori and the Will of the Wisps*, di mana pemain menyelesaikan rentetan soal probabilitas, permutasi, dan kombinasi berbatas waktu di **Math Shrine** untuk memperoleh **Coins** yang digunakan membeli peningkatan deterministik di **Shopkeeper** serta gacha di **White Tree** guna menaklukkan dua *stage* pertarungan. Seluruh visual 2D dan efek suara Web Audio API dibuat secara prosedural tanpa aset gambar atau audio eksternal.

---

## 2. Tech Stack & Arsitektur
| Komponen | Implementasi |
| :--- | :--- |
| **Entry Point** | `ori.html` → `src/ori-prototype/main.ts` |
| **Rendering** | HTML5 Canvas 2D (loop fisika & kolisi *fixed-timestep* 60 FPS) |
| **Audio** | Web Audio API (`src/ori-prototype/audio.ts`) |
| **Mesin Matematika** | `src/ori-prototype/mathShrine.ts`, `src/ori-prototype/shrineFlow.ts` |
| **Katalog & Ekonomi** | `src/ori-prototype/catalog.ts` |
| **Game Loop & Stage** | `src/ori-prototype/game.ts`, `src/ori-prototype/levels.ts` |
| **Pengujian (Test)** | `node --test src/ori-prototype/*.test.ts` |

---

## 3. Struktur Dunia & Loop Inti
*Istilah domain mengikuti [docs/ori/GLOSSARY.md](./docs/ori/GLOSSARY.md).*

1. **Hub (Zona Aman / Sanctuary)**:
   - **Math Shrine**: Dapatkan **Coins** melalui rentetan soal matematika berbatas waktu + penebusan *Quick Time Event* (QTE).
   - **Shopkeeper**: Belanjakan **Coins** untuk peningkatan stat dasar dan **Skill** secara deterministik.
   - **White Tree**: Belanjakan **Coins** untuk tarikan gacha acak guna membuka **Weapon** dan **Skill**.
   - **Stage Portals**: Masuk ke **Stage 1** kapan saja; **Stage 2** terbuka setelah menyelesaikan Stage 1.
2. **Stage 1 (Eksplorasi & Pertarungan)**: *Platformer side-scrolling* dengan musuh patroli, *wisp* penembak jarak jauh, rintangan duri, dan platform bergerak menuju gerbang keluar.
3. **Stage 2 (Arena Mini-Boss)**: Arena tertutup melawan Mini-Boss 2-fase *Corruption Guardian*. Mengalahkannya akan menyelesaikan permainan.

---

## 4. Sistem Math Shrine & QTE (`src/ori-prototype/mathShrine.ts`, `shrineFlow.ts`)
- **Topik Soal**: Probabilitas, Permutasi, dan Kombinasi dalam 3 tingkat (*tier*) bertahap.
- **Batas Waktu**: `30 detik` per soal.
- **Hadiah Tier**: Tier 1 (`15 Coins`) → Tier 2 (`25 Coins`) → Tier 3 (`40 Coins`).
- **Penebusan QTE**: Menyelesaikan 3 tier berturut-turut memicu QTE bilah waktu 3 langkah (`Space` atau Klik di zona hijau). Mengenai ketiga langkah memberikan 100% **Coins** tertunda; jika meleset hanya memberikan `65%` (`QTE_MISS_PAYOUT_RATIO = 0.65`).

---

## 5. Pergerakan & Loadout Pertarungan (`src/ori-prototype/catalog.ts`)
- **Pergerakan**: Lari, Lompat, *Double Jump*, *Wall-Slide*, *Wall-Jump*, dan *Dash* (dengan *invulnerability frames*).
- **1 Slot Weapon**:
  - *Spirit Edge* (awal): Tebasan jarak dekat 3-hit cepat (`18` *base dmg*, `0.24s` cd).
  - *Spirit Arc*: Busur cahaya jarak jauh dengan panah menembus (`16` *base dmg*, `0.34s` cd).
  - *Spirit Smash*: Hantaman tanah berat dengan gelombang kejut lebar (`34` *base dmg*, `0.56s` cd).
- **2 Slot Skill Aktif** (`Q` dan `R`):
  - *Light Burst* (awal): Ledakan AoE di sekitar pemain (`4.5s` cd).
  - *Regenerate*: Memulihkan HP (`7.0s` cd).
  - *Spirit Star*: Proyektil bumerang (`4.0s` cd).
  - *Dash Shockwave*: Gelombang kerusakan yang juga aktif saat *Dash* (`3.5s` cd).

---

## 6. Ekonomi: Shopkeeper vs. White Tree
- **Shopkeeper (Deterministik)**: Tingkatkan Max HP (`+20`), Attack Bonus (`+5`), Dash Cooldown (`-0.10s`, min `0.35s`), dan level **Skill** yang sudah terbuka.
- **White Tree (Gacha)**: `120 Coins` per tarikan dari seluruh pool **Weapon** & **Skill**; tarikan duplikat mengembalikan `20 Coins`.

---

## 7. Berkas Proyek Utama
- `package.json` — Skrip (`dev`, `dev:ori`, `build`, `preview`, `test`).
- `ori.html` — Kanvas game, HUD, dan antarmuka modal.
- `src/ori-prototype/*` — *Game loop* inti, level, Math Shrine, katalog, audio, dan *unit test*.
- `ORI_PROTOTYPE_PLAN.md` — Rencana desain prototipe awal.
