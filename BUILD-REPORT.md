# BUILD REPORT — Emberwood: Survive the Long Night

Bounty: **best-survival-game-20261130-2200** ($100, top 50 dibayar, tutup 2 Des 05:00 WIB).
Entry dir: `~/workspace/makefun/entry-survival-game/` — repo GitHub-ready, **belum di-submit**
(parent yang re-bundle + submit setelah sesi ini berakhir).

## Apa yang dibangun

Game survival top-down 2D orisinal (semua art digambar di kode, semua suara disintesis
WebAudio, tanpa library, tanpa network request). Kamu Wren, forager di hutan pinus:

- **Siang (100 dtk):** kumpul kayu (pohon), batu, beri, jamur. Regrow otomatis.
- **Malam (70 dtk):** ash-wolves datang dari tepi dunia, mengintai lalu menerjang.
  Api unggun (3 kayu + 2 batu, bahan bakar 120 dtk) menahan mereka di tepi cahaya;
  spike trap (2 kayu + 1 batu) melukai; obor (2 kayu, 45 dtk) untuk jalan di gelap.
- **Meter:** Health / Hunger / Warmth. Lapar menguras HP, dingin malam menguras HP
  (lebih cepat saat hujan), makan saat kenyang + hangat memulihkan HP perlahan.
- **Rantai gather → craft → danger:** serigala menjatuhkan raw meat → masak di api
  jadi roast (+45 hunger). Beri aman; jamur mentah mengenyangkan tapi −6 HP.
  Kayu diperebutkan: bahan api vs obor vs jebakan.
- **Menang:** bertahan 3 malam (fajar hari ke-4). Kalah: HP 0.
- **Lainnya:** hujan acak (api mengecil, warmth turun lebih cepat), kunang-kunang
  malam, kolam (berjalan melambat), skor + best score tersimpan, 5 layar
  (title / play / paused / game over / survived), musik siang/malam berbeda.

## Struktur source (9 file, satu tugas tiap file)

| File | Tugas |
|---|---|
| `game/index.html` | Halaman + canvas |
| `game/src/config.js` | Semua angka tunable |
| `game/src/random.js` | RNG seeded (mulberry32) |
| `game/src/world.js` | Aturan: resource, siang-malam, api, jebakan, serigala, meter |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/render.js` | Gambar dunia, cahaya api di kegelapan, HUD, layar |
| `game/src/audio.js` | Suara sintetis WebAudio |
| `game/src/shots.js` | 4 scene screenshot deterministik |
| `game/src/main.js` | Boot + loop + layar |
| `main.ts` / `serve.ts` / `vendor/makefun-game.ts` | Hand-in (vendor dari kit, tanpa diubah) |

## Cara play-test (semua dilakukan, bukan klaim)

1. **Screenshot staged** (`?shot=…&seed=7`, headless Chromium Playwright):
   `1-night.jpg` (cover — api + 2 serigala + obor + jebakan + HUD lengkap),
   `2-day.jpg` (gathering siang, inventory penuh), `3-title.jpg`, `4-end.jpg`
   (game over, "survived 1 night — score 70"). Dua kali ambil shot night →
   **byte-identik (sha256 sama)** — deterministik.
2. **Live play-test browser:** title → Space → jalan WASD → tahan E (kumpul
   +2 Wood ×3, skor 60) → tekan 1 → P pause. **Tidak ada page error**
   (satu-satunya 404 adalah favicon). Screenshot live tersimpan di /tmp.
3. **Simulasi balance di Node** (world.js tanpa browser, autopilot gather +
   bangun api + dodge): menang 2× dengan skor 7220 (skor 6180 tanpa dodge di
   run awal — pemain yang diam saja mati di malam ke-3; pemain yang dodge +
   pakai api menang dengan HP penuh). Win path (EVENT_WIN) dan lose path
   (EVENT_OVER) keduanya terpicu.
4. **`main.ts`:** `MAKEFUN_OUTPUT_DIR=out node main.ts` → dossier.json OK
   (452.765 byte; teks 77.405 / 163.840 byte; 4 gambar, masing-masing < 256 KiB;
   game/ 76.745 byte). Tidak ada `http(s)://`, `fetch`, `eval` di game/.

## Bug yang ketemu & diperbaiki saat build

- `world.js` tidak mengimpor `COST` → tekan `1` (bangun api) crash. Ketemu lewat
  simulasi Node, diperbaiki sebelum screenshot final.
- `render.js` baca `state.pond` padahal pond tidak ada di state → halaman hitam.
  Diperbaiki (pond dimasukkan ke state).
- Api unggun di shot night ketutup pohon → staging sekarang cari spot kosong.
- Judul game-over kepotong (font 92px) → panel sekarang auto-fit.
- Teks inventory tumpang tindih ("BERRYQ eat") → slot dilebarkan, hint rata kanan.
- Serigala lunges terlalu pendek (tidak pernah sampai ke pemain di dekat api) →
  durasi lunge 0,42 → 0,85 dtk + swing membatalkan lunge; api 90 → 120 dtk
  supaya tahan semalam penuh.

## Penilaian sendiri — 10 prompt Nemesis (target 100)

| # | Prompt | Skor | Alasan singkat |
|---|---|---|---|
| 1 | Agen otonom | 95 | Build → test → perbaiki → final tanpa tanya |
| 2 | Cegah halusinasi | 95 | Semua klaim di atas dibuktikan screenshot/simulasi/log |
| 3 | Sudut pandang profesional | 90 | Ikuti RULES + pola starter/turkey yang terbukti |
| 4 | Polesan maksimal | 80 | HUD rapi; art masih bentuk sederhana (lihat kekurangan) |
| 5 | Riset mendalam | 90 | RULES.txt + competition.yaml + kriteria judge dibaca penuh |
| 6 | Ide laris | 80 | Loop survival lengkap tapi tanpa twist yang sangat unik |
| 7 | Pangkas kerja sia-sia | 95 | Langsung build dari pola yang ada; tanpa browsing skill umum |
| 8 | Hitung mundur tujuan | 95 | Selesai ~06:20 WIB, jauh sebelum blind cutoff ~11:00 WIB |
| 9 | Antisipasi gagal | 90 | Bug COST + determinisme + balance diuji sebelum final |
| 10 | Mode Tim Ahli | 90 | Peneliti (RULES/judge) → perencana (jadwal) → pelaksana (build+test) |
| **Rata-rata** | | **~90** | |

**Pemetaan ke 5 kriteria judge:** (1) Kelengkapan — semua elemen ada di
screenshot (karakter, siang + malam, health/hunger, inventory, gather, built,
threat). (2) Fun/depth — rantai gather→craft→danger + trade-off nyata.
(3) Feel — input responsif (tes live), hit terbaca (HP bar serigala, knockback,
toast), kamera follow + cahaya menunjukkan bahaya. (4) Look/originalitas —
nama/art/musik sendiri, hujan + kunang-kunang + mood malam; art masih sederhana.
(5) Struktur — 9 file satu tugas, nama jelas.

## Kekurangan + saran perbaikan (untuk re-entry / QA)

1. **Art masih sederhana** — pohon segitiga, tanah blob, tidak ada animasi jalan
   yang kaya. Kalau ada waktu: variasi pohon (birch + oak), bayangan dinamis,
   animasi langkah pemain.
2. **Cover = shot malam (gelap).** Paling informatif (6 dari 7 elemen kriteria 1
   dalam satu frame), tapi di contact sheet kecil bisa terbaca gelap. Alternatif:
   jadikan shot siang sebagai cover bila QA menilai keterbacaan lebih penting.
3. **Shot "play" tidak menunjukkan api/threat** — tertutup oleh shot night;
   tidak masalah selama urutan cover tetap night → day → title → end.
4. **Win screen belum di-screenshot** (logika EVENT_WIN terverifikasi via
   simulasi Node, tampilannya memakai fungsi panel() yang sama dengan game-over
   yang sudah terverifikasi). Bila sempat, tambahkan `?shot=win` untuk bukti visual.
5. **Keseimbangan malam ke-3 ketat** — pemain yang tidak dodge mati; ini sengaja
   (api + dodge = menang HP penuh), tapi bila QA merasa terlalu sulit, turunkan
   jumlah spawn malam ke-3 dari 5 ke 4.
6. **Tidak ada minimap / indikator arah serigala di luar layar** — bahaya di luar
   cahaya hanya terdengar (growl) + terlihat saat masuk cahaya. Panah tepi layar
   akan membantu.

## Perintah yang sudah dijalankan + hasil

- `node serve.ts --port 8080` → game jalan di http://localhost:8080 (200).
- Screenshot Playwright headless Chromium (`~/.cache/ms-playwright/chromium-1148`)
  untuk 4 shot + live play-test → semua `__shotReady`, tanpa page error.
- `node /tmp/balance-test.mjs` (2 run) → WIN skor 7220, deterministik.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` → dossier.json OK (lihat di atas).
- **Belum dijalankan (tugas parent):** `makefun check` + bundle transkrip +
  submit. `makefun check` butuh repo + transcripts, bukan bagian build ini.

## Catatan untuk submit (parent)

- Entry dir lengkap; `out/` sudah dibersihkan (parent jalankan ulang `main.ts`).
- Sesi build ini dimulai 1 Des ~05:50 WIB, setelah bounty dibuka 05:00 WIB —
  memenuhi transcript gate (jangan pakai transkrip sesi lain).
- Jangan submit dari sesi ini; parent re-bundle + submit setelah sesi berakhir.
