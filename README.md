# ShidoChess — HTML & JS Chess Arena

Game catur berbasis **HTML, CSS, dan JavaScript murni** (tanpa framework & tanpa backend server) dengan 3 mode utama:

1. **vs Komputer (AI)** *(Tanpa Shido)* — AI Alpha-Beta Pruning + Piece-Square Tables + Quiescence Search (3 tingkat kesulitan).
2. **vs Manusia (Kasual)** *(Tanpa Shido)*:
   - **Lokal (Pass & Play):** Main berdua di 1 perangkat, opsi *Auto-Flip Board* & jam catur lokal.
   - **Online P2P (Invite Link):** Menggunakan **Trystero (WebRTC serverless via Nostr relays)** — buat room, salin link, kirim ke teman, langsung main tanpa daftar akun/server.
3. **Pertandingan / Kejuaraan (Shido Network)** *(Dengan Shido Chain)*:
   - Koneksi wallet Web3 (`ethers.js` v6) & auto-switch ke **Shido Mainnet (`9008`)** atau **Shido Testnet (`9007`)**.
   - Kontrak `contracts/ShidoChessTournament.sol` untuk escrow `SHIDO`, pendaftaran peserta, penyelesaian hasil **EIP-712 Dual-Signature** (termasuk pembagian remis 50/50), jalur sengketa/Arbiter, **Audit Window**, dan klaim hadiah (*Pull Pattern*).
4. **Sistem Anti-Cheat Terintegrasi**:
   - Validasi langkah independen (`chess.js`), jam berbasis timestamp server/event, pencatatan waktu berpikir per langkah (`moveTimeMs`), deteksi perpindahan tab (`visibilitychange` / `blur`), penguncian tombol salin PGN/FEN saat kejuaraan berlangsung, serta panel **Audit PGN & Skor Kecurigaan**.

## Cara Menjalankan

### Cara Paling Praktis (Direkomendasikan — Wajib untuk MetaMask & WebRTC)
Klik dua kali file **`jalankan-server.bat`** (menggunakan PowerShell bawaan Windows, tanpa perlu Node.js/Python), lalu browser akan otomatis membuka:
`http://localhost:8787/index.html`

> Catatan: Membuka `index.html` langsung via `file://` tetap bisa dipakai untuk mode *vs Komputer* dan *vs Manusia Lokal*, tetapi browser memblokir injeksi `window.ethereum` (MetaMask) pada protokol `file://`. Gunakan `jalankan-server.bat` atau Live Server / GitHub Pages / Vercel untuk fitur online & Shido.

## Smart Contract Ter-Deploy (Shido Mainnet)
- **Contract:** `ShidoChessTournament`
- **Network:** Shido Mainnet (Chain ID `9008`)
- **Address:** `0x9Adb57EFb164c769Ff7Fa0f48AC9d88d225263A4`
- **Explorer:** `https://shidoscan.com/address/0x9Adb57EFb164c769Ff7Fa0f48AC9d88d225263A4`
- **Sudah otomatis terpasang** sebagai default di `js/shido-web3.js`.

## Cara Deploy Ulang Smart Contract ke Shido Network
1. Tambahkan jaringan **Shido Mainnet (`9008`)** atau **Shido Testnet (`9007`)** di MetaMask/Shido Wallet:
   - Mainnet RPC: `https://evm.shidoscan.net` • Chain ID: `9008` • Explorer: `https://shidoscan.com`
   - Testnet RPC: `https://rpc-testnet-nodes.shidoscan.com` • Chain ID: `9007` • Explorer: `https://testnet.shidoscan.com`
2. Buka [Remix IDE](https://remix.ethereum.org), buat file `ShidoChessTournament.sol`, salin isi dari `contracts/ShidoChessTournament.sol`.
3. Pada tab *Solidity Compiler*, gunakan **Compiler `0.8.19`**, **EVM Version: `paris`** (karena Shido EVM tidak mendukung opcode `PUSH0` / `MCOPY`), dan **Optimizer: Enabled (`200` runs)**.
4. Pada tab *Deploy & Run Transactions*, pilih Environment **Injected Provider - MetaMask** di jaringan Shido pilihan Anda, VALUE `0`, lalu klik **Deploy**.
5. Salin alamat kontrak hasil deploy, tempelkan ke kolom **Alamat Smart Contract** pada tab **Kejuaraan Shido**, lalu klik **Simpan**.
