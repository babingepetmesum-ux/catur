// =========================================================================
// MySatpam.com — IvanGuard Enterprise V7.0 · Theme (Dark/Light) & i18n (ID/EN)
// =========================================================================
const IVG_THEME_STORAGE_KEY = 'IVG_V6_PREF_THEME';
const IVG_LANG_STORAGE_KEY = 'IVG_V6_PREF_LANG';
const IVG_LEGACY_THEME_STORAGE_KEY = 'IVG_V5_PREF_THEME';
const IVG_LEGACY_LANG_STORAGE_KEY = 'IVG_V5_PREF_LANG';

const SHORT_MONTHS_BY_LANG = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
};

const FULL_MONTHS_BY_LANG = {
  id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
};

const CONTRACT_ERRORS_I18N = {
  id: {
    ReentrantCall: "Akses ganda (reentrancy) diblokir demi keamanan.",
    OnlyPlatformOwner: "Aksi ini hanya untuk Owner Platform.",
    OnlyCompanyAdmin: "Wallet Anda bukan Admin Perusahaan terdaftar.",
    CompanyNotRegistered: "Perusahaan tidak terdaftar di kontrak.",
    CompanyAlreadyRegistered: "Wallet ini sudah terikat dengan perusahaan lain.",
    GuardUnauthorized: "Akun sekuriti nonaktif atau belum terdaftar.",
    GuardWalletConflict: "Wallet sekuriti bentrok atau sudah dipakai akun lain.",
    GuardWalletMustBeEOA: "Wallet sekuriti harus berupa alamat EOA standar (bukan smart contract).",
    DirectTransferNotAllowed: "Transfer langsung ditolak. Gunakan menu Top-Up Tangki Gas.",
    UnknownFunction: "Fungsi kontrak tidak dikenali.",
    InvalidAddress: "Alamat wallet tujuan tidak valid.",
    InvalidFeeBps: "Komisi platform harus antara 0% hingga 10%.",
    InvalidShiftRule: "Pengaturan jam shift atau zona waktu tidak valid.",
    InvalidGasConfig: "Konfigurasi gas tidak valid (Float maks 5000 SHIDO).",
    InvalidSecurityConfig: "Konfigurasi keamanan tidak valid (Cooldown 0-24 jam, Offline 1-168 jam).",
    InvalidId: "ID tidak boleh kosong.",
    InvalidTextLength: "Panjang teks melebihi batas keamanan kontrak.",
    InsufficientBalance: "Saldo tidak mencukupi.",
    TransferFailed: "Transfer dana gagal, periksa alamat penerima.",
    NoPendingOwnership: "Tidak ada pengajuan transfer ownership yang tertunda.",
    NotPendingOwner: "Wallet Anda bukan calon Owner yang ditetapkan.",
    NoExcessFunds: "Tidak ada kelebihan saldo kontrak untuk ditarik.",
    ZoneInactive: "Wilayah induk tidak aktif atau sudah dihapus.",
    PostInactive: "Pos induk tidak aktif atau tidak cocok dengan wilayahnya.",
    NfcInactive: "Titik NFC tidak aktif atau sudah dihapus.",
    PhysicalTapForbidsReason: "Tap fisik NFC tidak menerima input alasan manual.",
    OfflineTimestampExpired: "Waktu tap offline melebihi batas usia maksimal perusahaan.",
    AntiBackdatingDetected: "Terdeteksi manipulasi mundur jam (Anti-Backdating).",
    CooldownActive: "Cooldown anti-double-tap on-chain masih aktif untuk titik NFC ini.",
    InvalidBatchSize: "Jumlah batch offline tidak valid (maksimal 50 item V6 / 100 item V7).",
    OutOfGuardScope: "Di luar Pos/Wilayah aktif Anda. Cukup tempelkan HP pada NFC Induk Pos atau NFC Posko/Patroli tujuan lalu konfirmasi perpindahan tugas.",
    InvalidDutyType: "Peran petugas tidak valid (0=Belum Mulai, 1=Statis, 2=Patroli).",
    InvalidTagType: "Jenis tag NFC tidak valid (0=Cabang, 1=Induk Pos, 2=Patroli / Posko).",
    InvalidTapIntent: "Mode tap tidak valid (0=Scan Biasa, 1=Ganti Tugas, 2=Berangkat Posko, 3=Pulang Posko).",
    PhysicalTapRequiredForRotation: "Pindah tugas wajib menggunakan tap fisik chip NFC Induk atau NFC Patroli.",
    MasterTagRequiredForCheckIn: "Wajib men-tap NFC Induk Pos atau NFC Posko/Patroli, bukan Titik Cabang.",
    PatrolMasterTagRequired: "Pencatatan Berangkat/Pulang hanya berlaku pada NFC Posko Utama Patroli.",
    PatrolMasterTagOnly: "Petugas Patroli hanya men-tap Titik Patroli Pos atau Posko Utama (bukan Titik Cabang Statis).",
    LeaderWalletConflict: "Wallet tersebut sudah terdaftar pada akun User Pimpinan lain.",
    AccountRoleConflict: "Username sudah aktif dipakai oleh peran akun lain (Satpam vs Pimpinan).",
    LegacyV6Disabled: "Jalur V6 Legacy telah dikunci ke mode V7. Silakan perbarui / muat ulang aplikasi.",
    V7ModeDisabled: "Jalur V7 Compact sedang dinonaktifkan oleh Owner Platform."
  },
  en: {
    ReentrantCall: "Concurrent call (reentrancy) blocked for security.",
    OnlyPlatformOwner: "This action is restricted to the Platform Owner.",
    OnlyCompanyAdmin: "Your wallet is not a registered Company Admin.",
    CompanyNotRegistered: "Company is not registered on the smart contract.",
    CompanyAlreadyRegistered: "This wallet is already bound to another company.",
    GuardUnauthorized: "Security guard account is inactive or not registered.",
    GuardWalletConflict: "Guard wallet conflicts or is already used by another account.",
    GuardWalletMustBeEOA: "Guard wallet must be a standard EOA address (not a smart contract).",
    DirectTransferNotAllowed: "Direct transfers are rejected. Use the Gas Tank Top-Up menu.",
    UnknownFunction: "Unrecognized smart contract function.",
    InvalidAddress: "Destination wallet address is invalid.",
    InvalidFeeBps: "Platform fee must be between 0% and 10%.",
    InvalidShiftRule: "Invalid shift schedule or timezone setting.",
    InvalidGasConfig: "Invalid gas configuration (Max initial float is 5,000 SHIDO).",
    InvalidSecurityConfig: "Invalid security config (Cooldown 0–24 hours, Offline limit 1–168 hours).",
    InvalidId: "ID cannot be empty.",
    InvalidTextLength: "Text length exceeds contract security limits.",
    InsufficientBalance: "Insufficient balance.",
    TransferFailed: "Funds transfer failed, please verify the recipient address.",
    NoPendingOwnership: "No pending ownership transfer proposal found.",
    NotPendingOwner: "Your wallet is not the designated pending Owner.",
    NoExcessFunds: "No excess contract funds available to withdraw.",
    ZoneInactive: "Parent zone is inactive or has been removed.",
    PostInactive: "Parent post is inactive or does not match its zone.",
    NfcInactive: "NFC checkpoint is inactive or has been removed.",
    PhysicalTapForbidsReason: "Physical NFC taps do not accept manual reason text.",
    OfflineTimestampExpired: "Offline tap timestamp exceeds the company's maximum offline age.",
    AntiBackdatingDetected: "Clock backdating manipulation detected (Anti-Backdating).",
    CooldownActive: "On-chain anti-double-tap cooldown is still active for this NFC checkpoint.",
    InvalidBatchSize: "Invalid offline batch size (max 50 items on V6 / 100 items on V7).",
    OutOfGuardScope: "Outside your active Post/Zone. Simply tap your phone on the target Post Master NFC or Command Post/Patrol NFC to switch duty.",
    InvalidDutyType: "Invalid officer duty role (0=Not Assigned, 1=Static, 2=Patrol).",
    InvalidTagType: "Invalid NFC tag type (0=Sub-Tag, 1=Post Master, 2=Patrol / Command).",
    InvalidTapIntent: "Invalid tap mode (0=Normal Scan, 1=Switch Duty, 2=Patrol Depart, 3=Patrol Return).",
    PhysicalTapRequiredForRotation: "Switching duty requires a physical tap on a Post Master NFC or Patrol NFC chip.",
    MasterTagRequiredForCheckIn: "Check-in requires tapping a Post Master NFC or Command/Patrol NFC, not a Sub-Tag.",
    PatrolMasterTagRequired: "Depart/Return logging only applies to the Main Patrol Command Post NFC.",
    PatrolMasterTagOnly: "Patrol officers can only tap Patrol Checkpoints or the Main Command Post (not Static Sub-Tags).",
    LeaderWalletConflict: "That wallet address is already registered to another Leadership account.",
    AccountRoleConflict: "Username is already active under the opposite account role (Guard vs Leadership).",
    LegacyV6Disabled: "Legacy V6 lane has been locked to V7 mode. Please reload the app.",
    V7ModeDisabled: "V7 Compact lane is currently disabled by the Platform Owner."
  }
};

const I18N_DICT = {
  id: {
    page_title_router: "MySatpam.com — IvanGuard Enterprise V7.0",
    page_desc_router: "Sistem Patroli NFC Multi-Perusahaan Tertutup Berbasis Shido Chain",
    page_title_login: "Login Petugas — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_login: "Portal Login Petugas Sekuriti & Akses Admin MySatpam.com IvanGuard Enterprise V7.0",
    page_title_satpam: "Panel Patroli Satpam — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_satpam: "Panel Patroli NFC Ringan & Cepat untuk Petugas Sekuriti MySatpam.com IvanGuard Enterprise V7.0",
    page_title_admin: "Panel Admin Perusahaan — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_admin: "Dashboard Laporan Patroli NFC, Hierarki Wilayah, & Manajemen Petugas IvanGuard Enterprise V7.0",
    page_title_register: "Daftar Perusahaan — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_register: "Pendaftaran Perusahaan Baru Berbasis Smart Contract Shido Chain MySatpam.com IvanGuard Enterprise V7.0",
    page_title_owner: "Panel Owner — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_owner: "Panel Super Admin & Manajemen Kontrak SaaS IvanGuard Enterprise V7.0",
    page_title_pimpinan: "Laporan Pimpinan — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_pimpinan: "Tampilan Laporan Patroli Read-Only untuk Pimpinan Perusahaan IvanGuard Enterprise V7.0",
    router_card_title: "MySatpam.com — IvanGuard V7.0",
    router_card_sub: "Mengarahkan ke halaman yang sesuai. Jika halaman tidak berpindah otomatis, pilih portal di bawah:",
    router_nav_login: "Portal Login Petugas",
    router_nav_satpam: "Panel Patroli Satpam",
    router_nav_pimpinan: "Laporan Pimpinan (Read-Only)",
    router_nav_admin: "Panel Admin Perusahaan",
    router_nav_register: "Daftar Perusahaan Baru",
    router_nav_owner: "Panel Owner Platform",
    pref_controls_aria: "Pengaturan tema tampilan dan bahasa",
    theme_label_dark: "Gelap",
    theme_label_light: "Terang",
    theme_title_to_light: "UI Gelap aktif — klik untuk beralih ke UI Terang",
    theme_title_to_dark: "UI Terang aktif — klik untuk beralih ke UI Gelap",
    theme_aria: "Ganti tema UI gelap atau terang",
    lang_code_id: "ID",
    lang_code_en: "EN",
    lang_title_to_en: "Bahasa Indonesia aktif — klik untuk beralih ke English (EN)",
    lang_title_to_id: "English active — click to switch to Bahasa Indonesia (ID)",
    lang_aria: "Pilih bahasa antarmuka",
    btn_owner_panel: "Panel Owner",
    btn_owner_panel_title: "Eksklusif Super Admin",
    wallet_net_title: "Status Jaringan Wallet",
    connect_wallet: "Connect Wallet",
    connect_wallet_title: "Connect Wallet (PC & HP)",
    disconnect_short: "Disconnect",
    disconnect_wallet_title: "Putuskan {wallet} ({addr})",
    wallet_disconnect_aria: "Putuskan Wallet",
    sync_onchain: "Sync On-Chain",
    log_tx: "Log Tx",
    pending_owner_banner_html: "<i class=\"fa-solid fa-crown text-amber-400 mr-1.5\"></i><strong>Undangan Transfer Ownership (2-Step):</strong> Wallet Anda ditetapkan sebagai calon Owner Platform IvanGuard V7.0.",
    accept_ownership_btn: "Terima Ownership Sekarang",
    tx_modal_title: "Riwayat Transaksi Blockchain",
    tx_modal_target: "Target Contract V7.0:",
    tx_empty: "Belum ada aktivitas transaksi pada sesi ini.",
    confirm_default_title: "Konfirmasi Aksi",
    confirm_close_aria: "Tutup konfirmasi",
    btn_cancel: "Batal",
    btn_confirm_continue: "Ya, Lanjutkan",
    close_notif_aria: "Tutup notifikasi",
    common_info: "Info",
    common_failed: "Gagal",
    common_no_changes: "Tidak Ada Perubahan",
    common_too_long: "Terlalu Panjang",
    common_invalid_value: "Nilai Tidak Valid",
    common_tx_cancelled: "Transaksi dibatalkan/gagal",
    common_company: "Perusahaan",
    common_new_company: "Perusahaan Baru",
    common_zone_default: "Wilayah",
    toast_paste_manual: "Tempel manual kode ke kotak input.",
    toast_clipboard_denied: "Izin clipboard ditolak browser. Tempel manual (Ctrl+V / tahan tempel) ke kotak input.",
    toast_wallet_copied: "Alamat Wallet Disalin",
    toast_portal_reset: "Portal Direset",
    toast_portal_reset_msg: "Perangkat kini berada di mode Portal Tertutup netral.",
    toast_no_admin_wallet: "Perusahaan aktif belum terhubung ke wallet Admin.",
    toast_bad_admin_wallet: "Alamat wallet Admin perusahaan belum valid.",
    toast_portal_link_copied: "Link Portal Khusus Disalin!",
    toast_portal_link_copied_msg: "Bagikan ke satpam {name}. HP satpam akan terkunci otomatis ke PT Anda (tertutup dari PT lain).",
    toast_no_changes_branding: "Nama & URL logo sudah sama dengan data di blockchain (0 gas).",
    toast_saved_onchain: "Tersimpan di Blockchain",
    toast_saved_onchain_msg: "Perubahan tersimpan permanen di Shido Chain.",
    toast_access_denied: "Akses Ditolak",
    toast_header_admin_only: "Hanya Wallet Admin Perusahaan terdaftar yang dapat mengubah Header.",
    toast_header_edit_on: "Mode Edit Header Aktif",
    toast_header_edit_on_msg: "Perubahan Header tetap memerlukan tanda tangan MetaMask Admin PT di Blockchain.",
    toast_header_locked: "Header Dikunci",
    toast_header_locked_msg: "Pengaturan Header Website (Navbar) kembali terkunci.",
    header_badge_unlocked: "Terbuka",
    header_badge_locked: "Terkunci",
    logo_url_hint_default: "Masukkan link langsung file gambar (PNG, JPG, WebP), path /logo.png, atau link Google Drive publik.",
    logo_url_loaded: "✓ Logo berhasil dimuat dari URL online.",
    logo_url_error: "URL gambar gagal dimuat — pastikan link mengarah langsung ke file gambar publik (JPG/PNG/WebP).",
    branding_err_name_len: "Nama maksimal 128 byte untuk penyimpanan blockchain.",
    branding_err_url_bad: "Format URL tidak valid. Gunakan https://, http://, Google Drive publik, atau /logo.png.",
    branding_err_url_len: "URL logo maksimal 512 byte untuk penyimpanan blockchain.",
    wallet_net_offline: "Offline — Tidak ada koneksi internet",
    wallet_net_wrong: "Jaringan Wallet Salah — Pindah ke Shido Chain",
    wallet_net_checking: "Memeriksa Jaringan Wallet...",
    wallet_net_connected: "{wallet} Terhubung • Shido Chain",
    wallet_net_syncing: "{wallet} Terhubung • Sinkronisasi Jaringan...",
    wallet_net_unknown: "Status jaringan wallet tidak terdeteksi",
    wc_modal_title: "Hubungkan Wallet",
    wc_modal_sub: "Pilih ekstensi browser PC atau aplikasi wallet di HP",
    wc_modal_close_aria: "Tutup jendela hubungkan wallet",
    wc_modal_footer: "Jaringan otomatis diarahkan ke Shido Network (Chain ID 9008).",
    wc_detected_title: "Wallet Terdeteksi ({count})",
    wc_ready_mobile: "Browser Wallet HP · Siap Terhubung",
    wc_ready_desktop: "Ekstensi Browser · Siap Terhubung",
    wc_none_mobile: "Tidak ada ekstensi wallet terdeteksi di browser ini. Pilih aplikasi wallet HP di bawah atau gunakan WalletConnect.",
    wc_none_desktop: "Tidak ada ekstensi wallet terdeteksi di browser ini. Pindai QR Code lewat WalletConnect dari HP Anda atau pasang ekstensi MetaMask PC.",
    wc_scan_qr_heading: "Scan QR dengan Wallet HP",
    wc_scan_qr_btn: "Scan QR WalletConnect",
    wc_scan_qr_sub: "300+ Wallet HP · MetaMask, Trust, OKX, Bitget",
    wc_open_app_heading: "Buka Langsung di Aplikasi Wallet HP",
    wc_no_qr_badge: "Tanpa scan QR",
    wc_copy_link_other: "Salin Link untuk Browser Wallet HP Lain",
    wc_qr_loading_title: "Menyiapkan QR Code...",
    wc_qr_loading_sub: "Menghubungkan sesi aman ke WalletConnect (Reown)",
    wc_back_to_wallets: "Kembali ke Pilihan Wallet",
    wc_qr_err_heading: "QR Code Belum Dapat Dimuat",
    wc_qr_err_default: "Gagal membuat sesi QR WalletConnect. Periksa koneksi internet lalu coba lagi.",
    wc_copy_domain: "Salin Domain",
    wc_detail_prefix: "Detail:",
    wc_btn_back: "Kembali",
    wc_btn_retry: "Coba Lagi",
    wc_qr_ready_fallback_html: "Kode pairing siap digunakan. Ketuk tombol <span class=\"font-semibold text-white\">Salin Kode QR</span> atau pilih aplikasi wallet HP di bawah.",
    wc_qr_ready_title: "Pindai QR dari Aplikasi Wallet di HP",
    wc_qr_ready_hint_html: "Buka MetaMask, Trust Wallet, OKX, Bitget, atau Coinbase di HP Anda lalu ketuk ikon <span class=\"text-slate-200 font-semibold\">Scan QR</span> dan setujui koneksi.",
    wc_btn_copy_qr: "Salin Kode QR",
    wc_mobile_label: "Wallet HP (WalletConnect)",
    wc_toast_disabled_title: "WalletConnect Belum Aktif",
    wc_toast_disabled_msg: "Gunakan ekstensi browser atau buka langsung dari aplikasi wallet HP.",
    wc_qr_err_relayer_domain: "Domain saat ini belum terdaftar di Allowlist Reown Project ID Anda. Tambahkan domain di cloud.reown.com atau buka langsung di mysatpam.com.",
    wc_qr_err_relayer_net: "Koneksi ke server relay WalletConnect terputus. Pastikan jaringan stabil lalu coba lagi.",
    wc_qr_err_timeout: "Server WalletConnect tidak merespons tepat waktu. Jika Anda mengakses dari domain preview/baru, pastikan domain terdaftar di Allowlist cloud.reown.com.",
    wc_qr_err_timeout_detail: "Timeout menunggu pairing URI dari relay.walletconnect.org",
    wc_qr_err_rejected: "Permintaan koneksi dibatalkan atau kedaluwarsa. Klik Coba Lagi untuk membuat QR baru.",
    wc_qr_err_domain_unallowed: "Domain saat ini belum diizinkan pada Reown Project ID Anda. Tambahkan domain di Allowlist cloud.reown.com atau buka langsung di mysatpam.com.",
    wc_qr_err_failed: "Koneksi WalletConnect gagal. Pastikan jaringan stabil (tidak diblokir firewall/adblock) lalu coba lagi, atau buka langsung dari aplikasi wallet HP.",
    wc_toast_domain_copied: "Domain Disalin",
    wc_toast_domain_copied_msg: "Tambahkan {host} ke Allowlist di cloud.reown.com lalu coba lagi.",
    wc_toast_manual_copy: "Salin Manual",
    wc_toast_domain_manual_msg: "Tambahkan domain ini di cloud.reown.com: {host}",
    wc_toast_qr_copied: "Kode QR Disalin",
    wc_toast_qr_copied_msg: "Tempel kode WalletConnect di aplikasi wallet HP Anda untuk menghubungkan.",
    wc_toast_copy_fail: "Salin Gagal",
    wc_toast_qr_copy_fail_msg: "Browser tidak mengizinkan salin otomatis. Silakan pindai QR Code secara langsung.",
    wc_toast_link_copied: "Link Disalin",
    wc_toast_link_copied_msg: "Tempel link ini di DApp Browser aplikasi wallet HP Anda (MetaMask, Trust, OKX, Bitget, SafePal, dll.).",
    wc_toast_url_manual_msg: "Buka alamat ini di browser wallet HP Anda: {url}",
    mm_toast_unavailable_title: "Wallet Tidak Tersedia",
    mm_toast_unavailable_msg: "Ekstensi wallet tidak ditemukan. Muat ulang halaman lalu coba lagi.",
    mm_toast_other_admin: "Wallet Anda tidak memiliki otorisasi untuk membuka Panel Admin perusahaan lain.",
    mm_toast_disconnected: "Wallet Terputus",
    mm_toast_disconnected_msg: "Koneksi wallet telah diputuskan & sesi perusahaan dibersihkan.",
    mm_toast_connecting: "Menghubungkan {label}",
    mm_toast_connecting_msg: "Silakan setujui permintaan koneksi di {label}...",
    mm_toast_cancelled: "Koneksi Dibatalkan",
    mm_toast_cancelled_msg: "Permintaan koneksi {label} ditolak.",
    mm_toast_connected: "Wallet Terhubung",
    mm_toast_owner_detected: "Owner Terdeteksi",
    mm_toast_owner_both: "Anda memiliki akses Panel Owner & Panel Admin.",
    mm_toast_owner_welcome: "Selamat datang di Panel Super Admin IvanGuard V7.0.",
    mm_toast_admin_verified: "Admin Terverifikasi",
    mm_toast_admin_welcome: "Selamat datang di Panel Admin {name} (Mode Tertutup).",
    mm_toast_register_hint: "Silakan daftarkan perusahaan baru Anda (100% terisolasi & mandiri).",
    mm_toast_contract_read_fail: "Gagal membaca status kontrak V7.0. Pastikan berada di Shido Network.",
    mm_toast_connect_fail: "Koneksi {label} Gagal",
    mm_toast_unlock_wallet: "Pastikan {label} terbuka dan tidak terkunci.",
    tx_stealth_empty_title: "Saldo Stealth Wallet Kosong (0 SHIDO)",
    tx_stealth_empty_msg: "Minta Admin klik Top-Up Saldo di Tab Petugas. Laporan disimpan di antrean HP.",
    tx_waiting_gas_label: "Menunggu Gas",
    tx_stealth_sending: "Mengirim On-Chain ({method})",
    tx_waiting_block: "Menunggu konfirmasi blok...",
    tx_mode_stealth: "Stealth Wallet On-Chain",
    tx_wallet_required_title: "Wallet Belum Terhubung",
    tx_wallet_required_msg: "Hubungkan wallet PC atau HP terlebih dahulu untuk menandatangani transaksi.",
    tx_wrong_net_title: "Jaringan Wallet Salah",
    tx_wrong_net_msg: "Pindahkan wallet ke jaringan Shido Chain (Chain ID 9008) terlebih dahulu.",
    tx_sent_title: "Transaksi Dikirim ke Shido Chain",
    tx_mode_wallet: "{wallet} On-Chain",
    tx_failed_title: "Transaksi Gagal ({method})",
    tx_reverted_err: "Transaksi direvert di blockchain",
    tx_fail_prefix: "GAGAL: {msg}",
    tx_fail_net: "Jaringan/RPC ({url})",
    tx_fail_contract: "Ditolak Kontrak",
    guard_deactivated_title: "Akun Dinonaktifkan",
    guard_deactivated_msg: "Akun sekuriti Anda telah dinonaktifkan oleh Admin perusahaan di Blockchain.",
    sync_done_title: "Sinkronisasi Selesai",
    sync_done_company: "Data perusahaan aktif disinkronkan (Mode Ultra-Low RPC V7.0).",
    sync_done_chain: "Terhubung ke Shido Chain (Mode Portal Tertutup).",
    sync_delayed_title: "Sinkronisasi Tertunda",
    sync_delayed_msg: "Gagal menjangkau RPC ({err}). Menampilkan data lokal tersimpan.",
    queue_clear_title: "Hapus Antrean Offline",
    queue_clear_msg: "Hapus {count} item dari antrean offline HP? Data yang dihapus tidak akan dikirim ke Blockchain.",
    queue_clear_ok: "Ya, Hapus Antrean",
    queue_cleared_title: "Antrean Dibersihkan",
    queue_cleared_msg: "Antrean offline berhasil dikosongkan.",
    queue_delayed_title: "Auto-Sync Tertunda",
    queue_delayed_msg: "{count} laporan tetap aman di antrean HP.",
    queue_ok_title: "🔄 [AUTO-SYNC BERHASIL]",
    queue_ok_msg: "{count} laporan offline terkonfirmasi di Blockchain!",
    queue_skipped_title: "⚠️ Item Antrean Dilewati",
    queue_skipped_msg: "{count} laporan offline ditolak aturan kontrak & dibersihkan agar antrean tidak tersumbat.",
    diag_testing_title: "Memeriksa Koneksi & Kontrak...",
    diag_testing_msg: "Menguji {count} node RPC Shido Chain secara paralel...",
    diag_rpc_all_fail: "Semua RPC Gagal Terhubung",
    diag_bad_session: "Sesi wallet satpam tidak valid. Silakan login ulang.",
    diag_stealth_bal: "💰 Saldo Stealth: {bal} SHIDO",
    diag_wallet_linked: "✅ Wallet Terdaftar di Kontrak",
    diag_wallet_unlinked: "❌ Wallet BELUM terdaftar di Kontrak!",
    diag_guard_active: "✅ Status Sekuriti: AKTIF",
    diag_guard_inactive: "❌ Status Sekuriti: NONAKTIF",
    diag_contract_err: "❌ Cek Kontrak: {err}",
    diag_result_title: "Hasil Diagnosa HP Sekuriti",
    reset_lock_title: "Ganti Perusahaan (Lepas Kunci Portal)",
    reset_lock_msg: "Lepas kunci portal perusahaan di perangkat ini? Anda dapat membuka Link Portal Khusus PT lain atau memasukkan Kode PT baru.",
    reset_lock_ok: "Ya, Lepas Kunci",
    sync_copy_no_comp: "Tidak ada perusahaan aktif.",
    sync_copy_ok: "Kode Berhasil Disalin!",
    sync_copy_ok_msg: "Kirim kode ini ke HP satpam (aman tanpa password).",
    sync_empty_title: "Kode Kosong",
    sync_empty_msg: "Tempel Kode Akses dari Admin terlebih dahulu.",
    sync_invalid_title: "Kode Tidak Valid",
    sync_invalid_msg: "Pastikan kode berawalan SHIDOGUARD_SYNC::",
    sync_fail_title: "Gagal Sinkronisasi",
    sync_fail_incomplete: "Format data perusahaan di dalam kode tidak lengkap.",
    sync_fail_corrupt: "Kode rusak atau tidak lengkap.",
    sync_loaded_title: "Portal Terkunci ke PT Anda!",
    sync_loaded_msg: "Data {name} berhasil dimuat secara tertutup. Silakan login.",
    reg_heading: "Pendaftaran Perusahaan Baru via Wallet",
    reg_desc_html: "Wallet Anda akan <strong>diikat secara permanen</strong> sebagai Admin PT di blockchain (tidak dapat dipindahtangankan oleh siapa pun).",
    reg_wallet_label: "Alamat Wallet Admin Pendaftar (Terikat Permanen)",
    reg_comp_id_label: "Kode PT (ID)",
    reg_comp_id_ph: "Contoh: PT_KPC",
    reg_comp_name_label: "Nama Perusahaan",
    reg_comp_name_ph: "PT Kaltim Prima Coal",
    reg_shift_mode_label: "Pola Shift Awal",
    reg_shift_2_opt: "2 Shift (06:00-17:00 Siang & 17:00-06:00 Malam)",
    reg_shift_3_opt: "3 Shift (06:00-14:00 Pagi, 14:00-22:00 Siang, 22:00-06:00 Malam)",
    reg_deposit_label: "Deposit Awal Tangki Gas Perusahaan ($SHIDO)",
    reg_submit_btn: "Daftarkan Perusahaan & Masuk ke Panel",
    reg_back_login: "Kembali ke Portal Login Petugas",
    reg_err_incomplete: "Data Belum Lengkap",
    reg_err_incomplete_msg: "Kode ID dan Nama Perusahaan wajib diisi!",
    reg_err_name_long: "Nama Terlalu Panjang",
    reg_err_name_long_msg: "Nama perusahaan maksimal 128 byte.",
    reg_err_wallet: "Wallet Wajib",
    reg_err_wallet_msg: "Hubungkan wallet PC atau HP untuk mendaftar.",
    reg_tx_summary: "Registrasi Permanen {name}",
    reg_success_title: "Terkunci Permanen",
    reg_success_msg: "Selamat! {name} terikat permanen dengan wallet Admin Anda (100% tertutup).",
    net_online: "Online",
    net_offline: "Offline",
    clock_verified: "Jam Terverifikasi",
    clock_syncing: "Menyinkronkan Jam...",
    clock_mismatch: "Jam HP Tidak Sesuai",
    clock_server_label: "Jam Server: {date} {time} ({tz})",
    clock_phone_match: "Jam HP · Sesuai",
    clock_phone_tz_diff: "Jam HP · Beda Zona",
    clock_phone_drift: "Jam HP · Selisih {dur}",
    unit_sec: "{n} dtk",
    unit_min: "{n} mnt",
    unit_hr_min: "{h}j {m}m",
    unit_hr_exact: "{h} jam",
    unit_day_hr: "{d}h {h}j",
    unit_day_exact: "{d} hari",
    dur_disabled: "Nonaktif",
    dur_hours: "{n} Jam",
    dur_minutes: "{n} Menit",
    btn_logout: "Keluar",
    lbl_posko_patrol: "Posko Patroli",
    btn_tap_depart: "Tap Berangkat",
    btn_tap_return: "Tap Pulang",
    txt_manual_forgot_default: "Lupa tap pulang",
    lbl_post: "Pos",
    lbl_nfc_point: "Titik NFC",
    guard_patrol_depart_note: "Berangkat patroli dari {name}",
    guard_patrol_return_note: "Tiba kembali di {name} — patroli selesai aman",
    owner_accept_tx: "Terima Ownership Platform V7.0 (Langkah 2/2)",
    owner_accept_ok_title: "Selamat, Anda Owner Baru!",
    owner_accept_ok_msg: "Kepemilikan Smart Contract resmi berpindah.",
    guard_posko_forgot_depart_note: "Pulang patroli di Posko — Lupa tap berangkat",
    hier_nfc_default_note_short: "Kondisi Aman",
    guard_gas_alert_tank_empty_title: "Tangki Gas PT Kosong ({tank} SHIDO)",
    guard_gas_no_refund_tx_msg: "Tap tercatat di blockchain tanpa refund dari Tangki Gas PT (kemungkinan saldo tangki kosong/kurang), sehingga biaya gas dipotong dari wallet Anda.",
    guard_gas_capped_refund_tx_title: "Refund Gas Terpotong Batas PT",
    guard_gas_capped_refund_tx_msg: "Biaya gas {paid} SHIDO hanya diganti {ref} SHIDO karena batas harga gas PT di smart contract terlalu rendah. Informasikan Admin untuk klik 'Perbaiki Refund Gas (1-Klik)' di Panel Admin.",
    tag_type_patrol_pt: "Titik Patroli",
    tag_type_posko: "Posko Patroli",
    tag_type_master: "Induk Pos",
    tag_type_sub: "Cabang Pos",
    duty_type_patrol: "Patroli",
    duty_type_static: "Statis",
    duty_type_none: "Belum Mulai",
    scope_cross_post: "Lintas Pos",
    scope_since: " • sejak {date}",
    scope_patrol_fmt: "Patroli ({zone}){since}",
    scope_static_fmt: "Statis • {post} ({zone}){since}",
    scope_none: "Belum Mulai Tugas — Tap Induk Pos / Posko Patroli",
    tap_target_summary_fmt: "Target Patroli: {target} titik/hari",
    shift_summary_2: "2 Shift (Siang {s1}–{s2} · Malam {s2}–{s1}) · {tz}",
    shift_summary_3: "3 Shift (Pagi {s1}–{s2} · Siang {s2}–{s3} · Malam {s3}–{s1}) · {tz}",
    shift_label_2_day: "Shift Siang ({s1}-{s2})",
    shift_label_2_night: "Shift Malam ({s2}-{s1})",
    shift_label_3_1: "Shift 1 Pagi ({s1}-{s2})",
    shift_label_3_2: "Shift 2 Siang ({s2}-{s3})",
    shift_label_3_3: "Shift 3 Malam ({s3}-{s1})",
    verified_onchain_label: "Terverifikasi On-Chain",
    untapped_onchain_note: "Laporan Kendala (lihat Log On-Chain)",
    wd_tx_mode: "Penarikan Wallet Akun"
  },
  en: {
    page_title_router: "MySatpam.com — IvanGuard Enterprise V7.0",
    page_desc_router: "Closed Multi-Tenant NFC Security Patrol System Powered by Shido Chain",
    page_title_login: "Officer Login — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_login: "Security Officer Login & Admin Portal — MySatpam.com IvanGuard Enterprise V7.0",
    page_title_satpam: "Guard Patrol Panel — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_satpam: "Fast & Lightweight NFC Patrol Panel for Security Officers — IvanGuard Enterprise V7.0",
    page_title_admin: "Company Admin Panel — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_admin: "NFC Patrol Reports, Zone Hierarchy & Officer Management Dashboard — IvanGuard Enterprise V7.0",
    page_title_register: "Register Company — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_register: "On-Chain Company Registration on Shido Chain — MySatpam.com IvanGuard Enterprise V7.0",
    page_title_owner: "Owner Panel — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_owner: "Platform Super Admin & SaaS Contract Management — IvanGuard Enterprise V7.0",
    page_title_pimpinan: "Executive Reports — MySatpam.com | IvanGuard Enterprise V7.0",
    page_desc_pimpinan: "Read-Only Patrol Reports Viewer for Company Leadership — IvanGuard Enterprise V7.0",
    router_card_title: "MySatpam.com — IvanGuard V7.0",
    router_card_sub: "Redirecting to your portal. If it does not redirect automatically, choose a portal below:",
    router_nav_login: "Officer Login Portal",
    router_nav_satpam: "Guard Patrol Panel",
    router_nav_pimpinan: "Executive Reports (Read-Only)",
    router_nav_admin: "Company Admin Panel",
    router_nav_register: "Register New Company",
    router_nav_owner: "Platform Owner Panel",
    pref_controls_aria: "Theme appearance and language settings",
    theme_label_dark: "Dark",
    theme_label_light: "Light",
    theme_title_to_light: "Dark UI active — click to switch to Light UI",
    theme_title_to_dark: "Light UI active — click to switch to Dark UI",
    theme_aria: "Toggle dark or light UI theme",
    lang_code_id: "ID",
    lang_code_en: "EN",
    lang_title_to_en: "Indonesian active — click to switch to English (EN)",
    lang_title_to_id: "English active — click to switch to Bahasa Indonesia (ID)",
    lang_aria: "Switch interface language",
    btn_owner_panel: "Owner Panel",
    btn_owner_panel_title: "Platform Super Admin Only",
    wallet_net_title: "Wallet Network Status",
    connect_wallet: "Connect Wallet",
    connect_wallet_title: "Connect Wallet (Desktop & Mobile)",
    disconnect_short: "Disconnect",
    disconnect_wallet_title: "Disconnect {wallet} ({addr})",
    wallet_disconnect_aria: "Disconnect Wallet",
    sync_onchain: "Sync On-Chain",
    log_tx: "Tx Log",
    pending_owner_banner_html: "<i class=\"fa-solid fa-crown text-amber-400 mr-1.5\"></i><strong>Ownership Transfer Invitation (2-Step):</strong> Your wallet is nominated as the pending IvanGuard V7.0 Platform Owner.",
    accept_ownership_btn: "Accept Ownership Now",
    tx_modal_title: "Blockchain Transaction History",
    tx_modal_target: "Target Contract V7.0:",
    tx_empty: "No transaction activity recorded in this session.",
    confirm_default_title: "Confirm Action",
    confirm_close_aria: "Close confirmation dialog",
    btn_cancel: "Cancel",
    btn_confirm_continue: "Yes, Continue",
    close_notif_aria: "Close notification",
    common_info: "Info",
    common_failed: "Failed",
    common_no_changes: "No Changes",
    common_too_long: "Too Long",
    common_invalid_value: "Invalid Value",
    common_tx_cancelled: "Transaction cancelled or failed",
    common_company: "Company",
    common_new_company: "New Company",
    common_zone_default: "Zone",
    toast_paste_manual: "Paste the code manually into the input box.",
    toast_clipboard_denied: "Browser denied clipboard permission. Paste manually (Ctrl+V / long-press paste).",
    toast_wallet_copied: "Wallet Address Copied",
    toast_portal_reset: "Portal Reset",
    toast_portal_reset_msg: "Device is now in neutral Closed Portal mode.",
    toast_no_admin_wallet: "Active company is not linked to an Admin wallet.",
    toast_bad_admin_wallet: "Company Admin wallet address is invalid.",
    toast_portal_link_copied: "Private Portal Link Copied!",
    toast_portal_link_copied_msg: "Share with {name} officers. Their phone locks exclusively to your company.",
    toast_no_changes_branding: "Name & logo URL already match blockchain data (0 gas).",
    toast_saved_onchain: "Saved On-Chain",
    toast_saved_onchain_msg: "Changes saved permanently to Shido Chain.",
    toast_access_denied: "Access Denied",
    toast_header_admin_only: "Only the registered Company Admin wallet can modify the Header.",
    toast_header_edit_on: "Header Edit Mode Unlocked",
    toast_header_edit_on_msg: "Saving Header changes still requires Company Admin wallet confirmation on-chain.",
    toast_header_locked: "Header Locked",
    toast_header_locked_msg: "Website Navbar Header settings are locked again.",
    header_badge_unlocked: "Unlocked",
    header_badge_locked: "Locked",
    logo_url_hint_default: "Enter a direct image URL (PNG, JPG, WebP), /logo.png path, or public Google Drive link.",
    logo_url_loaded: "✓ Logo loaded successfully from online URL.",
    logo_url_error: "Failed to load image URL — ensure the link points directly to a public JPG/PNG/WebP image.",
    branding_err_name_len: "Name must be at most 128 bytes for on-chain storage.",
    branding_err_url_bad: "Invalid URL format. Use https://, http://, public Google Drive, or /logo.png.",
    branding_err_url_len: "Logo URL must be at most 512 bytes for on-chain storage.",
    wallet_net_offline: "Offline — No internet connection",
    wallet_net_wrong: "Wrong Wallet Network — Switch to Shido Chain",
    wallet_net_checking: "Checking Wallet Network...",
    wallet_net_connected: "{wallet} Connected • Shido Chain",
    wallet_net_syncing: "{wallet} Connected • Syncing Network...",
    wallet_net_unknown: "Wallet network status unavailable",
    wc_modal_title: "Connect Wallet",
    wc_modal_sub: "Select a desktop browser extension or mobile wallet app",
    wc_modal_close_aria: "Close connect wallet modal",
    wc_modal_footer: "Network automatically routes to Shido Network (Chain ID 9008).",
    wc_detected_title: "Detected Wallets ({count})",
    wc_ready_mobile: "Mobile Wallet Browser · Ready to Connect",
    wc_ready_desktop: "Browser Extension · Ready to Connect",
    wc_none_mobile: "No browser wallet extension detected. Choose a mobile wallet app below or use WalletConnect.",
    wc_none_desktop: "No browser wallet extension detected. Scan the QR code via WalletConnect from your phone or install MetaMask.",
    wc_scan_qr_heading: "Scan QR with Mobile Wallet",
    wc_scan_qr_btn: "Scan WalletConnect QR",
    wc_scan_qr_sub: "300+ Mobile Wallets · MetaMask, Trust, OKX, Bitget",
    wc_open_app_heading: "Open Directly in Mobile Wallet App",
    wc_no_qr_badge: "No QR needed",
    wc_copy_link_other: "Copy Link for Another Mobile Wallet Browser",
    wc_qr_loading_title: "Preparing QR Code...",
    wc_qr_loading_sub: "Establishing secure WalletConnect (Reown) pairing session",
    wc_back_to_wallets: "Back to Wallet Options",
    wc_qr_err_heading: "Unable to Load QR Code",
    wc_qr_err_default: "Failed to create WalletConnect QR session. Check your internet connection and try again.",
    wc_copy_domain: "Copy Domain",
    wc_detail_prefix: "Detail:",
    wc_btn_back: "Back",
    wc_btn_retry: "Retry",
    wc_qr_ready_fallback_html: "Pairing code is ready. Tap <span class=\"font-semibold text-white\">Copy QR Code</span> or pick a mobile wallet app below.",
    wc_qr_ready_title: "Scan QR from Your Mobile Wallet App",
    wc_qr_ready_hint_html: "Open MetaMask, Trust Wallet, OKX, Bitget, or Coinbase on your phone, tap the <span class=\"text-slate-200 font-semibold\">Scan QR</span> icon, and approve the connection.",
    wc_btn_copy_qr: "Copy QR Code",
    wc_mobile_label: "Mobile Wallet (WalletConnect)",
    wc_toast_disabled_title: "WalletConnect Unavailable",
    wc_toast_disabled_msg: "Use a browser extension or open this page inside a mobile wallet app browser.",
    wc_qr_err_relayer_domain: "This domain is not yet on your Reown Project ID Allowlist. Add it on cloud.reown.com or open directly via mysatpam.com.",
    wc_qr_err_relayer_net: "WalletConnect relay connection dropped. Ensure your network is stable and try again.",
    wc_qr_err_timeout: "WalletConnect server did not respond in time. If using a preview domain, ensure it is added to the cloud.reown.com Allowlist.",
    wc_qr_err_timeout_detail: "Timed out waiting for pairing URI from relay.walletconnect.org",
    wc_qr_err_rejected: "Connection request was cancelled or expired. Click Retry to generate a new QR code.",
    wc_qr_err_domain_unallowed: "This domain is not authorized for your Reown Project ID. Add it to the Allowlist on cloud.reown.com or open via mysatpam.com.",
    wc_qr_err_failed: "WalletConnect failed. Ensure your connection is stable (not blocked by firewall/adblock) and retry, or open directly in a mobile wallet browser.",
    wc_toast_domain_copied: "Domain Copied",
    wc_toast_domain_copied_msg: "Add {host} to your Allowlist at cloud.reown.com and retry.",
    wc_toast_manual_copy: "Copy Manually",
    wc_toast_domain_manual_msg: "Add this domain at cloud.reown.com: {host}",
    wc_toast_qr_copied: "QR Code Copied",
    wc_toast_qr_copied_msg: "Paste the WalletConnect pairing code inside your mobile wallet app.",
    wc_toast_copy_fail: "Copy Failed",
    wc_toast_qr_copy_fail_msg: "Clipboard access was blocked by the browser. Please scan the QR Code directly.",
    wc_toast_link_copied: "Link Copied",
    wc_toast_link_copied_msg: "Open this link inside your mobile wallet DApp Browser (MetaMask, Trust, OKX, Bitget, SafePal, etc.).",
    wc_toast_url_manual_msg: "Open this address inside your mobile wallet browser: {url}",
    mm_toast_unavailable_title: "Wallet Unavailable",
    mm_toast_unavailable_msg: "Wallet extension was not found. Reload the page and try again.",
    mm_toast_other_admin: "Your wallet is not authorized to open another company's Admin Panel.",
    mm_toast_disconnected: "Wallet Disconnected",
    mm_toast_disconnected_msg: "Wallet disconnected & company admin session cleared.",
    mm_toast_connecting: "Connecting {label}",
    mm_toast_connecting_msg: "Please approve the connection request in {label}...",
    mm_toast_cancelled: "Connection Cancelled",
    mm_toast_cancelled_msg: "{label} connection request was rejected.",
    mm_toast_connected: "Wallet Connected",
    mm_toast_owner_detected: "Owner Detected",
    mm_toast_owner_both: "You have access to both the Owner Panel and Admin Panel.",
    mm_toast_owner_welcome: "Welcome to the IvanGuard V7.0 Super Admin Panel.",
    mm_toast_admin_verified: "Admin Verified",
    mm_toast_admin_welcome: "Welcome to {name} Admin Panel (Closed Mode).",
    mm_toast_register_hint: "Please register your new company (100% isolated & self-managed).",
    mm_toast_contract_read_fail: "Failed to read V7.0 contract status. Ensure you are on Shido Network.",
    mm_toast_connect_fail: "{label} Connection Failed",
    mm_toast_unlock_wallet: "Make sure {label} is unlocked and ready.",
    tx_stealth_empty_title: "Stealth Wallet Empty (0 SHIDO)",
    tx_stealth_empty_msg: "Ask your Admin to Top-Up Float in the Officers tab. Report saved to offline queue.",
    tx_waiting_gas_label: "Awaiting Gas",
    tx_stealth_sending: "Sending On-Chain ({method})",
    tx_waiting_block: "Waiting for block confirmation...",
    tx_mode_stealth: "Stealth Wallet On-Chain",
    tx_wallet_required_title: "Wallet Not Connected",
    tx_wallet_required_msg: "Connect your desktop or mobile wallet first to sign transactions.",
    tx_wrong_net_title: "Wrong Wallet Network",
    tx_wrong_net_msg: "Please switch your wallet to Shido Chain (Chain ID 9008) first.",
    tx_sent_title: "Transaction Sent to Shido Chain",
    tx_mode_wallet: "{wallet} On-Chain",
    tx_failed_title: "Transaction Failed ({method})",
    tx_reverted_err: "Transaction reverted on the blockchain",
    tx_fail_prefix: "FAILED: {msg}",
    tx_fail_net: "Network/RPC ({url})",
    tx_fail_contract: "Contract Reverted",
    guard_deactivated_title: "Account Deactivated",
    guard_deactivated_msg: "Your security officer account has been deactivated on-chain by your Admin.",
    sync_done_title: "Sync Complete",
    sync_done_company: "Active company data synced (Ultra-Low RPC V7.0 mode).",
    sync_done_chain: "Connected to Shido Chain (Closed Portal Mode).",
    sync_delayed_title: "Sync Delayed",
    sync_delayed_msg: "Unable to reach RPC ({err}). Showing cached local data.",
    queue_clear_title: "Clear Offline Queue",
    queue_clear_msg: "Remove {count} item(s) from the device offline queue? Removed items will not be submitted on-chain.",
    queue_clear_ok: "Yes, Clear Queue",
    queue_cleared_title: "Queue Cleared",
    queue_cleared_msg: "Offline queue has been cleared.",
    queue_delayed_title: "Auto-Sync Paused",
    queue_delayed_msg: "{count} report(s) remain safely queued on this device.",
    queue_ok_title: "🔄 [AUTO-SYNC SUCCEEDED]",
    queue_ok_msg: "{count} offline report(s) confirmed on-chain!",
    queue_skipped_title: "⚠️ Queued Item(s) Skipped",
    queue_skipped_msg: "{count} offline report(s) were rejected by contract rules and removed to keep queue flowing.",
    diag_testing_title: "Checking Connection & Contract...",
    diag_testing_msg: "Probing {count} Shido Chain RPC nodes in parallel...",
    diag_rpc_all_fail: "All RPC Nodes Unreachable",
    diag_bad_session: "Invalid guard wallet session. Please log in again.",
    diag_stealth_bal: "💰 Stealth Balance: {bal} SHIDO",
    diag_wallet_linked: "✅ Wallet Registered on Contract",
    diag_wallet_unlinked: "❌ Wallet NOT registered on Contract!",
    diag_guard_active: "✅ Officer Status: ACTIVE",
    diag_guard_inactive: "❌ Officer Status: INACTIVE",
    diag_contract_err: "❌ Contract Check: {err}",
    diag_result_title: "Officer Device Diagnostics",
    reset_lock_title: "Switch Company (Unlock Portal)",
    reset_lock_msg: "Release the company portal lock on this device? You can then open another company's Private Portal Link or enter a new Company Code.",
    reset_lock_ok: "Yes, Unlock Portal",
    sync_copy_no_comp: "No active company selected.",
    sync_copy_ok: "Access Code Copied!",
    sync_copy_ok_msg: "Send this code to the security officer's phone (password-free & safe).",
    sync_empty_title: "Empty Code",
    sync_empty_msg: "Paste the Admin Access Code first.",
    sync_invalid_title: "Invalid Code",
    sync_invalid_msg: "Ensure the code starts with SHIDOGUARD_SYNC::",
    sync_fail_title: "Sync Failed",
    sync_fail_incomplete: "Company data inside the access code is incomplete.",
    sync_fail_corrupt: "Code is corrupted or incomplete.",
    sync_loaded_title: "Portal Locked to Your Company!",
    sync_loaded_msg: "{name} loaded in closed isolation mode. Please sign in.",
    reg_heading: "Register New Company via Wallet",
    reg_desc_html: "Your wallet will be <strong>permanently bound</strong> as the Company Admin on-chain (non-transferable by anyone).",
    reg_wallet_label: "Registering Admin Wallet Address (Permanently Bound)",
    reg_comp_id_label: "Company Code (ID)",
    reg_comp_id_ph: "Example: PT_KPC",
    reg_comp_name_label: "Company Name",
    reg_comp_name_ph: "PT Kaltim Prima Coal",
    reg_shift_mode_label: "Initial Shift Pattern",
    reg_shift_2_opt: "2 Shifts (06:00-17:00 Day & 17:00-06:00 Night)",
    reg_shift_3_opt: "3 Shifts (06:00-14:00 Morning, 14:00-22:00 Afternoon, 22:00-06:00 Night)",
    reg_deposit_label: "Initial Company Gas Tank Deposit ($SHIDO)",
    reg_submit_btn: "Register Company & Open Admin Panel",
    reg_back_login: "Back to Officer Login Portal",
    reg_err_incomplete: "Incomplete Details",
    reg_err_incomplete_msg: "Company ID Code and Company Name are required!",
    reg_err_name_long: "Name Too Long",
    reg_err_name_long_msg: "Company name must be at most 128 bytes.",
    reg_err_wallet: "Wallet Required",
    reg_err_wallet_msg: "Connect your desktop or mobile wallet to register.",
    reg_tx_summary: "Permanent Registration {name}",
    reg_success_title: "Permanently Locked",
    reg_success_msg: "Congratulations! {name} is permanently bound to your Admin wallet (100% isolated).",
    net_online: "Online",
    net_offline: "Offline",
    clock_verified: "Clock Verified",
    clock_syncing: "Syncing Clock...",
    clock_mismatch: "Phone Clock Mismatch",
    clock_server_label: "Server Clock: {date} {time} ({tz})",
    clock_phone_match: "Phone Clock · In Sync",
    clock_phone_tz_diff: "Phone Clock · Diff TZ",
    clock_phone_drift: "Phone Clock · Off by {dur}",
    unit_sec: "{n}s",
    unit_min: "{n}m",
    unit_hr_min: "{h}h {m}m",
    unit_hr_exact: "{h}h",
    unit_day_hr: "{d}d {h}h",
    unit_day_exact: "{d}d",
    dur_disabled: "Disabled",
    dur_hours: "{n} Hours",
    dur_minutes: "{n} Minutes",
    btn_logout: "Log Out",
    lbl_posko_patrol: "Patrol Command Post",
    btn_tap_depart: "Tap Depart",
    btn_tap_return: "Tap Return",
    txt_manual_forgot_default: "Forgot return tap",
    lbl_post: "Post",
    lbl_nfc_point: "NFC Point",
    guard_patrol_depart_note: "Departed patrol from {name}",
    guard_patrol_return_note: "Returned to {name} — patrol completed safely",
    owner_accept_tx: "Accept Platform Ownership V7.0 (Step 2/2)",
    owner_accept_ok_title: "Welcome, New Platform Owner!",
    owner_accept_ok_msg: "Smart contract ownership officially transferred.",
    guard_posko_forgot_depart_note: "Returned to Command Post — Forgot departure tap",
    hier_nfc_default_note_short: "All Clear",
    guard_gas_alert_tank_empty_title: "Company Gas Tank Empty ({tank} SHIDO)",
    guard_gas_no_refund_tx_msg: "Tap was recorded on-chain with 0 refund from Company Gas Tank (likely empty/insufficient tank), so gas cost was deducted from your wallet.",
    guard_gas_capped_refund_tx_title: "Gas Refund Clipped by Company Cap",
    guard_gas_capped_refund_tx_msg: "Gas fee {paid} SHIDO was only refunded {ref} SHIDO because the company on-chain gas price cap is too low. Ask your Admin to click 'Fix Gas Refund (1-Click)' in Admin Panel.",
    tag_type_patrol_pt: "Patrol Point",
    tag_type_posko: "Command Post",
    tag_type_master: "Post Master",
    tag_type_sub: "Post Sub-Tag",
    duty_type_patrol: "Patrol",
    duty_type_static: "Static",
    duty_type_none: "Not Started",
    scope_cross_post: "Cross-Post",
    scope_since: " • since {date}",
    scope_patrol_fmt: "Patrol ({zone}){since}",
    scope_static_fmt: "Static • {post} ({zone}){since}",
    scope_none: "Duty Not Started — Tap Post Master / Patrol Command NFC",
    tap_target_summary_fmt: "Patrol Target: {target} pts/day",
    shift_summary_2: "2 Shifts (Day {s1}–{s2} · Night {s2}–{s1}) · {tz}",
    shift_summary_3: "3 Shifts (Morning {s1}–{s2} · Afternoon {s2}–{s3} · Night {s3}–{s1}) · {tz}",
    shift_label_2_day: "Day Shift ({s1}-{s2})",
    shift_label_2_night: "Night Shift ({s2}-{s1})",
    shift_label_3_1: "Shift 1 Morning ({s1}-{s2})",
    shift_label_3_2: "Shift 2 Afternoon ({s2}-{s3})",
    shift_label_3_3: "Shift 3 Night ({s3}-{s1})",
    verified_onchain_label: "Verified On-Chain",
    untapped_onchain_note: "Issue Report (see On-Chain Log)",
    wd_tx_mode: "Account Wallet Sweep"
  }
};

function registerI18nKeys(patch) {
  if (!patch || typeof patch !== "object") return;
  if (patch.id && typeof patch.id === "object") Object.assign(I18N_DICT.id, patch.id);
  if (patch.en && typeof patch.en === "object") Object.assign(I18N_DICT.en, patch.en);
}

let _cachedAppLang = null;

function getAppTheme() {
  const fromDom = typeof document !== 'undefined' ? document.documentElement?.dataset?.ivgTheme : '';
  if (fromDom === 'light' || fromDom === 'dark') return fromDom;
  try {
    const saved = localStorage.getItem(IVG_THEME_STORAGE_KEY) || localStorage.getItem(IVG_LEGACY_THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (_) {}
  return 'dark';
}

function getAppLang() {
  if (_cachedAppLang) return _cachedAppLang;
  const fromDom = typeof document !== 'undefined' ? document.documentElement?.lang : '';
  if (fromDom === 'en' || fromDom === 'id') return (_cachedAppLang = fromDom);
  try {
    const saved = localStorage.getItem(IVG_LANG_STORAGE_KEY) || localStorage.getItem(IVG_LEGACY_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return (_cachedAppLang = saved);
  } catch (_) {}
  return (_cachedAppLang = 'id');
}

function getAppLocale() {
  return getAppLang() === 'en' ? 'en-US' : 'id-ID';
}

function getShortMonths() {
  return SHORT_MONTHS_BY_LANG[getAppLang()] || SHORT_MONTHS_BY_LANG.id;
}

function getFullMonths() {
  return FULL_MONTHS_BY_LANG[getAppLang()] || FULL_MONTHS_BY_LANG.id;
}

function t(key, vars = null) {
  const lang = getAppLang();
  const dict = I18N_DICT[lang] || I18N_DICT.id;
  let str = dict[key];
  if (str === undefined && lang !== 'id') str = I18N_DICT.id[key];
  if (str === undefined) return String(key);
  if (vars && typeof vars === 'object') {
    return str.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) =>
      Object.prototype.hasOwnProperty.call(vars, k) ? (vars[k] ?? '') : m
    );
  }
  return str;
}

function getContractErrorMessage(errorName) {
  const lang = getAppLang();
  const map = CONTRACT_ERRORS_I18N[lang] || CONTRACT_ERRORS_I18N.id;
  return map[errorName] || (lang !== 'id' ? CONTRACT_ERRORS_I18N.id[errorName] : null) || null;
}

function applyAppTheme(theme) {
  const safe = theme === 'light' ? 'light' : 'dark';
  const root = document.documentElement;
  if (root) {
    root.dataset.ivgTheme = safe;
    root.style.backgroundColor = safe === 'light' ? '#eef2f6' : '#0b1329';
    root.style.color = safe === 'light' ? '#0f172a' : '#f1f5f9';
  }
  syncThemeToggleUI();
}

function syncThemeToggleUI() {
  const isLight = getAppTheme() === 'light';
  const btn = document.getElementById('btnToggleTheme');
  const icon = document.getElementById('iconThemeToggle');
  const lbl = document.getElementById('lblThemeToggle');
  if (icon) {
    icon.className = isLight
      ? 'fa-solid fa-sun text-amber-500'
      : 'fa-solid fa-moon text-amber-300';
  }
  if (lbl) {
    lbl.textContent = t(isLight ? 'theme_label_light' : 'theme_label_dark');
  }
  if (btn) {
    btn.title = t(isLight ? 'theme_title_to_dark' : 'theme_title_to_light');
    btn.setAttribute('aria-label', t('theme_aria'));
    btn.setAttribute('aria-pressed', isLight ? 'true' : 'false');
  }
}

function syncLangToggleUI() {
  const lang = getAppLang();
  const btn = document.getElementById('btnToggleLang');
  const lbl = document.getElementById('lblLangToggle');
  if (lbl) lbl.textContent = lang === 'en' ? t('lang_code_en') : t('lang_code_id');
  if (btn) {
    btn.title = t(lang === 'en' ? 'lang_title_to_id' : 'lang_title_to_en');
    btn.setAttribute('aria-label', t('lang_aria'));
  }
}

function applyStaticI18n(syncPrefs = true) {
  const lang = getAppLang();
  const root = document.documentElement;
  if (root && root.lang !== lang) root.lang = lang;

  const page = root?.dataset?.ivgPage || '';
  if (page && I18N_DICT[lang]?.[`page_title_${page}`]) {
    const titleVal = t(`page_title_${page}`);
    const descVal = t(`page_desc_${page}`);
    document.title = titleVal;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', descVal);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', titleVal);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', descVal);
  }

  document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-placeholder],[data-i18n-title],[data-i18n-aria]').forEach(el => {
    const kText = el.getAttribute('data-i18n');
    if (kText) el.textContent = t(kText);
    const kHtml = el.getAttribute('data-i18n-html');
    if (kHtml) el.innerHTML = t(kHtml);
    const kPh = el.getAttribute('data-i18n-placeholder');
    if (kPh) el.placeholder = t(kPh);
    const kTitle = el.getAttribute('data-i18n-title');
    if (kTitle) el.title = t(kTitle);
    const kAria = el.getAttribute('data-i18n-aria');
    if (kAria) el.setAttribute('aria-label', t(kAria));
  });

  const manualPoskoInput = document.getElementById('txtPoskoManualNote');
  if (manualPoskoInput) {
    const val = manualPoskoInput.value.trim();
    if (val === I18N_DICT.id.txt_manual_forgot_default || val === I18N_DICT.en.txt_manual_forgot_default) {
      manualPoskoInput.value = t('txt_manual_forgot_default');
    }
  }

  if (syncPrefs) syncThemeToggleUI();
  syncLangToggleUI();
}

function refreshAppTranslations() {
  applyStaticI18n(true);
  let ranPanelRefresh = false;
  if (typeof setMetaMaskHeaderUI === 'function') {
    setMetaMaskHeaderUI(typeof connectedMetaMaskAddress !== 'undefined' ? connectedMetaMaskAddress : null);
  }
  if (typeof updateNetworkUI === 'function') updateNetworkUI();
  if (typeof updatePendingOwnerBanner === 'function') updatePendingOwnerBanner();
  if (typeof updateClockUI === 'function') updateClockUI();
  if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
  if (typeof activeGuardSession !== 'undefined' && activeGuardSession && activeGuardSession.role !== 'pimpinan') {
    if (typeof updateManualSelectionPreview === 'function') updateManualSelectionPreview();
    if (typeof refreshGuardView === 'function') { refreshGuardView(); ranPanelRefresh = true; }
  }
  if (typeof isViewVisible === 'function' && isViewVisible('viewAdmin') && typeof initAdminPanel === 'function') {
    initAdminPanel(); ranPanelRefresh = true;
  }
  if (typeof isViewVisible === 'function' && isViewVisible('viewPimpinan') && typeof initPimpinanPanel === 'function') {
    initPimpinanPanel(); ranPanelRefresh = true;
  }
  if (typeof isViewVisible === 'function' && isViewVisible('viewOwner') && typeof renderOwnerPanel === 'function') {
    renderOwnerPanel();
  }
  if (!ranPanelRefresh && typeof applyBujpBrandingUI === 'function') applyBujpBrandingUI();
  const walletModal = document.getElementById('modalConnectWallet');
  if (walletModal && !walletModal.classList.contains('hidden') && !document.getElementById('walletQrPanel')) {
    if (typeof renderWalletModalContent === 'function') renderWalletModalContent();
  }
  const txModal = document.getElementById('modalTxHistory');
  if (txModal && !txModal.classList.contains('hidden') && typeof openTxHistoryModal === 'function') {
    openTxHistoryModal();
  }
}

function setAppTheme(theme) {
  const safe = theme === 'light' ? 'light' : 'dark';
  try {
    localStorage.setItem(IVG_THEME_STORAGE_KEY, safe);
    localStorage.removeItem(IVG_LEGACY_THEME_STORAGE_KEY);
  } catch (_) {}
  applyAppTheme(safe);
}

function toggleAppTheme() {
  setAppTheme(getAppTheme() === 'light' ? 'dark' : 'light');
}

function setAppLang(lang) {
  const safe = lang === 'en' ? 'en' : 'id';
  _cachedAppLang = safe;
  try {
    localStorage.setItem(IVG_LANG_STORAGE_KEY, safe);
    localStorage.removeItem(IVG_LEGACY_LANG_STORAGE_KEY);
  } catch (_) {}
  if (document.documentElement) document.documentElement.lang = safe;
  refreshAppTranslations();
}

function toggleAppLanguage() {
  setAppLang(getAppLang() === 'en' ? 'id' : 'en');
}

function initThemeAndI18nUI() {
  applyAppTheme(getAppTheme());
  applyStaticI18n(false);
}
