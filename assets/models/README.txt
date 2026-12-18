# ShidoChess 3D Models (.glb / .gltf)

Taruh model 3D berformat `.glb` (disarankan ekspor dari Tripo3D, Meshy, Rodin, atau Blender) ke folder ini dengan nama file persis berikut:

## Kubu Putih (Celestial Forest Guardians)
- `wK.glb` — Raja (Lion Cub)
- `wQ.glb` — Ratu (Bunny Sorceress)
- `wB.glb` — Gajah / Telajuk (Owl Wizard)
- `wN.glb` — Kuda (Winged Pegasus)
- `wR.glb` — Benteng (Treehouse Golem)
- `wP.glb` — Pion (Hedgehog Warrior)

## Kubu Hitam (Midnight Shadow Guardians)
- `bK.glb` — Raja (Shadow Dragon)
- `bQ.glb` — Ratu (Bat-Cat Sorceress)
- `bB.glb` — Gajah / Telajuk (Hooded Owl)
- `bN.glb` — Kuda (Gargoyle Steed)
- `bR.glb` — Benteng (Obsidian Fortress)
- `bP.glb` — Pion (Shadow Kitten)

## Rekomendasi Ekspor (Agar Ringan & Tajam)
- Jumlah poligon: sekitar 5.000 – 15.000 triangles per bidak.
- Resolusi tekstur: maks 1024px (Embedded di dalam `.glb`).
- Kompresi: aktifkan **Draco Compression** (sudah didukung otomatis oleh `DRACOLoader` 1.5.7).
- Skala & Posisi: Tidak perlu pusing soal ukuran/pivot; renderer Three.js otomatis melakukan *auto-scale* (`THREE.Box3`) sesuai kelas bidak (Raja tertinggi, Pion terpendek) dan *auto-grounding* agar alas kaki tepat menempel di papan (`y = 0`).
- Kalibrasi Arah Hadap: Bidak Putih otomatis menghadap Utara dan Hitam menghadap Selatan. Jika ada model hasil AI generator yang menghadap serong/samping, sesuaikan nilai `MODEL_YAW_OFFSET` di `js/board-3d.js`.

Catatan: Selama file `.glb` tertentu belum ditaruh di folder ini, ShidoChess otomatis memakai fallback 3D pedestal + figur HD (`assets/pieces/*.png`), atau bidak Staunton 3D penuh jika tema **Klasik** dipilih.
