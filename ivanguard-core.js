// =========================================================================
// MySatpam.com — IvanGuard Enterprise V7.0 · Core Engine
// =========================================================================
// =========================================================================
// 1. KONFIGURASI UTAMA & HUMAN-READABLE ABI V7.0
//    >> ALAMAT KONTRAK AKTIF DI SHIDO MAINNET (IvanGuardEnterpriseV7.sol Deployed) <<
// =========================================================================
const SHIDOGUARD_CONTRACT_ADDRESS = "0x085629D724Dd4e00a50a2Ca5bCEceA46453C8951";
// URL Cloudflare Worker Indexer Platform (berlaku otomatis untuk seluruh perusahaan — dapat diubah di Panel Owner)
const DEFAULT_CLOUDFLARE_INDEXER_URL = "https://myivan.mithaembem12.workers.dev/logs";
const LEGACY_CLOUDFLARE_INDEXER_HOST = "ivanguard-indexer.babi-ngepet-mesum.workers.dev";
// Project ID Reown / WalletConnect Cloud untuk scan QR wallet HP (mysatpam.com)
const DEFAULT_WALLETCONNECT_PROJECT_ID = "aceca16543647ca0710838601b7771ed";
const SHIDO_CHAIN_ID_NUM = 9008;
const SHIDO_CHAIN_ID_HEX = "0x2330";
const SHIDO_EXPLORER_URL = "https://shidoscan.com";
const SHIDO_EXPLORER_API_URLS = [
  "https://shidoscan.net/api",
  "https://shidoscan.com/api"
];
const SHIDO_RPC_URLS = [
  "https://evm.shidoscan.net",
  "https://lb.routeme.sh/rpc/evm/9008",
  "https://rpc-nodes.shidoscan.com"
];
const RPC_HEALTH_TTL_MS = 300000;        // 5 menit (hemat RPC health check)
const GAS_PRICE_CACHE_TTL_MS = 60000;    // 60 detik cache eth_gasPrice
const SHIDO_FALLBACK_GAS_PRICE_GWEI = 183000; // Baseline baseFeePerGas Shido Mainnet (~182.86k Gwei dengan tip 0)
const SHIDO_FALLBACK_GAS_PRICE_WEI = 183000000000000n;
const RECOMMENDED_MAX_GAS_PRICE_GWEI = 10000000; // Plafon aman 10.000.000 Gwei agar refund 1:1 tidak pernah terpotong
const PLATFORM_META_CACHE_TTL_MS = 300000; // 5 menit cache platformOwner/feeBps
const CHAIN_TIME_CACHE_TTL_MS = 180000;  // 3 menit cache block timestamp (monotonic clock jalan lokal)
const GUARD_BAL_CACHE_TTL_MS = 45000;    // 45 detik cache saldo shadow wallet per satpam
const STORAGE_KEY = "IVANGUARD_V7_0_" + SHIDOGUARD_CONTRACT_ADDRESS.slice(2, 10).toUpperCase();
const GUARD_SESSION_KEY = STORAGE_KEY + "_GUARD_SESSION";
const TENANT_LOCK_KEY = STORAGE_KEY + "_TENANT_LOCK";
const LAST_VIEW_KEY = STORAGE_KEY + "_LAST_VIEW";
const WALLET_LAST_ID_KEY = STORAGE_KEY + "_LAST_WALLET_ID";
const CUSTOM_RPC_KEY = STORAGE_KEY + "_CUSTOM_RPC";

const SHIDOGUARD_ABI = [
  // Custom Errors V7.0 (42 Errors — 40 V6 Legacy + 2 V7 Mode Controls)
  "error AccountRoleConflict()",
  "error AntiBackdatingDetected()",
  "error CompanyAlreadyRegistered()",
  "error CompanyNotRegistered()",
  "error CooldownActive()",
  "error DirectTransferNotAllowed()",
  "error GuardUnauthorized()",
  "error GuardWalletConflict()",
  "error GuardWalletMustBeEOA()",
  "error InsufficientBalance()",
  "error InvalidAddress()",
  "error InvalidBatchSize()",
  "error InvalidDutyType()",
  "error InvalidFeeBps()",
  "error InvalidGasConfig()",
  "error InvalidId()",
  "error InvalidSecurityConfig()",
  "error InvalidShiftRule()",
  "error InvalidTagType()",
  "error InvalidTapIntent()",
  "error InvalidTextLength()",
  "error LeaderWalletConflict()",
  "error LegacyV6Disabled()",
  "error MasterTagRequiredForCheckIn()",
  "error NfcInactive()",
  "error NoExcessFunds()",
  "error NoPendingOwnership()",
  "error NotPendingOwner()",
  "error OfflineTimestampExpired()",
  "error OnlyCompanyAdmin()",
  "error OnlyPlatformOwner()",
  "error OutOfGuardScope()",
  "error PatrolMasterTagOnly()",
  "error PatrolMasterTagRequired()",
  "error PhysicalTapForbidsReason()",
  "error PhysicalTapRequiredForRotation()",
  "error PostInactive()",
  "error ReentrantCall()",
  "error TransferFailed()",
  "error UnknownFunction()",
  "error V7ModeDisabled()",
  "error ZoneInactive()",
  // Events V7.0 (28 Events — 27 V6 Legacy/Shared + ProtocolModeUpdated)
  "event CompanyBrandingUpdated(address indexed adminWallet, uint8 target, string name, string logoUrl)",
  "event CompanyRegistered(address indexed adminWallet, uint256 netGas, uint256 fee)",
  "event ExcessFundsRescued(address indexed to, uint256 amount)",
  "event GasConfigUpdated(address indexed adminWallet, uint256 maxGasPriceRefund, uint256 initialGuardFloat)",
  "event GasTankDeposited(address indexed adminWallet, uint256 netAdded, uint256 fee, uint256 totalBalance)",
  "event GasTankWithdrawn(address indexed adminWallet, uint256 amount)",
  "event GuardDutyRotated(address indexed adminWallet, bytes32 indexed usernameHash, uint8 oldDutyType, uint8 newDutyType, bytes32 indexed postId, bytes32 zoneId, bytes32 masterNfcHash, uint256 rotatedAt)",
  "event GuardDutyTypeUpdated(address indexed adminWallet, bytes32 indexed usernameHash, uint8 dutyType)",
  "event GuardFloatToppedUp(address indexed adminWallet, bytes32 indexed usernameHash, address indexed guardWallet, uint256 amount)",
  "event GuardSaved(address indexed adminWallet, bytes32 indexed usernameHash, address activeWallet, uint8 dutyType, bool isActive)",
  "event LeaderSaved(address indexed adminWallet, bytes32 indexed usernameHash, address activeWallet, bool isActive)",
  "event NFCPointSaved(address indexed adminWallet, bytes32 indexed postId, bytes32 indexed nfcHash, uint8 tagType, string defaultNote, bool isActive)",
  "event NFCTagTypeUpdated(address indexed adminWallet, bytes32 indexed postId, bytes32 indexed nfcHash, uint8 tagType)",
  "event PatrolGasRefunded(address indexed adminWallet, address indexed guardWallet, uint256 gasRefunded)",
  "event PatrolRecorded(address indexed adminWallet, uint256 indexed logId, uint256 indexed dayIndex, bytes32 usernameHash, bytes32 zoneId, bytes32 postId, bytes32 recordedNfcHash, bool isPhysicallyTapped, bool isOfflineSynced, uint8 shiftIndex, uint8 tapIntent, uint256 actualTapTime, string note)",
  "event PlatformFeeUpdated(uint256 oldBps, uint256 newBps)",
  "event PlatformFeeWithdrawn(address indexed owner, uint256 amount)",
  "event PlatformOwnerTransferred(address indexed oldOwner, address indexed newOwner)",
  "event PlatformOwnershipCancelled(address indexed currentOwner, address indexed cancelledPendingOwner)",
  "event PlatformOwnershipProposed(address indexed currentOwner, address indexed pendingOwner)",
  "event PostRenamed(address indexed adminWallet, bytes32 indexed zoneId, bytes32 indexed postId, string newName)",
  "event PostSaved(address indexed adminWallet, bytes32 indexed zoneId, bytes32 indexed postId, bool isActive)",
  "event ProtocolModeUpdated(uint8 oldMode, uint8 newMode)",
  "event RefundTailGasUpdated(uint256 onlineTailGas, uint256 batchTailGas)",
  "event SecurityConfigUpdated(address indexed adminWallet, uint32 nfcTapCooldownSec, uint32 maxOfflineAgeSec)",
  "event ShiftRuleUpdated(address indexed adminWallet, uint8 shiftMode, uint16 s1, uint16 s2, uint16 s3, int8 tz)",
  "event ZoneRenamed(address indexed adminWallet, bytes32 indexed zoneId, string newName)",
  "event ZoneSaved(address indexed adminWallet, bytes32 indexed zoneId, bool isActive)",
  // Platform Views V7.0
  "function CONTRACT_VERSION() view returns (uint8)",
  "function protocolMode() view returns (uint8)",
  "function platformOwner() view returns (address)",
  "function pendingPlatformOwner() view returns (address)",
  "function platformFeeBps() view returns (uint256)",
  "function platformFeeBalance() view returns (uint256)",
  "function totalPlatformFeeEarned() view returns (uint256)",
  "function totalGasTanksEscrowed() view returns (uint256)",
  "function onlineRefundTailGas() view returns (uint256)",
  "function batchRefundTailGas() view returns (uint256)",
  "function getRegisteredCompanies() view returns (address[])",
  "function getRegisteredCompaniesPage(uint256 _offset, uint256 _limit) view returns (address[] page, uint256 total)",
  // Company & Snapshot Views V7.0
  "function companies(address) view returns (address adminWallet, uint32 nfcTapCooldownSec, uint32 maxOfflineAgeSec, bool isRegistered, uint48 totalGuards, uint48 totalLogs, uint112 maxGasPriceRefund, uint128 gasTankBalance, uint128 initialGuardFloat, tuple(uint8 shiftMode, uint16 shift1Start, uint16 shift2Start, uint16 shift3Start, int8 timezoneOffset) shiftRule, string name)",
  "function companyGuards(address, bytes32) view returns (address activeWallet, uint8 dutyType, uint40 dutyUpdatedAt, uint40 lastVerifiedTapTime, bool isActive, bytes32 currentZoneId, bytes32 currentPostId, string profile)",
  "function walletToUsernameHash(address, address) view returns (bytes32)",
  "function companyLeaders(address, bytes32) view returns (address activeWallet, uint40 createdAt, bool isActive, string profile)",
  "function leaderWalletToHash(address, address) view returns (bytes32)",
  "function getCompanySnapshot(address _adminWallet) view returns (tuple(tuple(address adminWallet, uint32 nfcTapCooldownSec, uint32 maxOfflineAgeSec, bool isRegistered, uint48 totalGuards, uint48 totalLogs, uint112 maxGasPriceRefund, uint128 gasTankBalance, uint128 initialGuardFloat, tuple(uint8 shiftMode, uint16 shift1Start, uint16 shift2Start, uint16 shift3Start, int8 timezoneOffset) shiftRule, string name) company, tuple(string name, string logoUrl, bool customized) headerBranding, tuple(string name, string logoUrl, bool customized) heroBranding, tuple(bytes32 zoneId, string zoneName, bool isActive)[] zones, tuple(bytes32 postId, bytes32 zoneId, string postName, bool isActive)[] posts, tuple(bytes32 nfcHash, bytes32 zoneId, bytes32 postId, uint8 tagType, bool isActive, string nfcName, string defaultTapNote)[] nfcs, bytes32[] guardHashes, tuple(address activeWallet, uint8 dutyType, uint40 dutyUpdatedAt, uint40 lastVerifiedTapTime, bool isActive, bytes32 currentZoneId, bytes32 currentPostId, string profile)[] guards, bytes32[] leaderHashes, tuple(address activeWallet, uint40 createdAt, bool isActive, string profile)[] leaders) snap)",
  "function getCompanyTodayTaps(address _adminWallet) view returns (tuple(bytes32 nfcHash, uint32 lastDayIndex, uint48 lastTapTime, uint8 shiftIndex, bool isPhysicallyTapped, bytes20 lastGuardTag)[] taps)",
  "function getCurrentDayIndex(address _adminWallet, uint256 _timestamp) view returns (uint256)",
  // Owner Actions V7.0
  "function setProtocolMode(uint8 _newMode)",
  "function setPlatformFeeBps(uint256 _newFeeBps)",
  "function setRefundTailGas(uint256 _onlineTail, uint256 _batchTail)",
  "function withdrawPlatformFees(uint256 _amount)",
  "function rescueExcessFunds(address _to)",
  "function transferPlatformOwnership(address _newOwner)",
  "function acceptPlatformOwnership()",
  "function cancelPendingOwnership()",
  // Company Admin Actions V7.0
  "function registerCompanyWithWallet(string _name, uint8 _shiftMode, uint16 _shift1Start, uint16 _shift2Start, uint16 _shift3Start, int8 _timezoneOffset) payable",
  "function depositGasTank() payable",
  "function withdrawGasTank(uint256 _amount)",
  "function updateGasConfig(uint256 _maxGasPriceRefund, uint256 _initialGuardFloat)",
  "function updateSecurityConfig(uint32 _nfcTapCooldownSec, uint32 _maxOfflineAgeSec)",
  "function updateShiftRule(uint8 _mode, uint16 _s1, uint16 _s2, uint16 _s3, int8 _tz)",
  "function updateCompanyBranding(uint8 _target, string _name, string _logoUrl)",
  "function saveZone(bytes32 _zoneId, string _name, bool _isActive)",
  "function editZoneName(bytes32 _zoneId, string _newName)",
  "function savePost(bytes32 _zoneId, bytes32 _postId, string _name, bool _isActive)",
  "function editPostName(bytes32 _postId, string _newName)",
  "function saveNFCPoint(bytes32 _zoneId, bytes32 _postId, bytes32 _nfcHash, string _nfcName, string _defaultTapNote, uint8 _tagType, bool _isActive)",
  "function setNfcTagType(bytes32 _nfcHash, uint8 _tagType)",
  "function editNfcDefaultNote(bytes32 _nfcHash, string _newDefaultTapNote)",
  "function saveGuard(bytes32 _usernameHash, address _guardWallet, string _profile, uint8 _dutyType, bool _isActive)",
  "function saveLeader(bytes32 _usernameHash, address _leaderWallet, string _profile, bool _isActive)",
  "function setGuardDutyType(bytes32 _usernameHash, uint8 _dutyType)",
  "function topUpGuardFloat(bytes32 _usernameHash)",
  // Guard Patrol & Rotation Actions (V6 Legacy + V7 Compact)
  "function submitPatrolOnline(address _adminWallet, bytes32 _hwNfcHash, bytes32 _manNfcHash, bool _isPhysicallyTapped, string _reason, uint8 _tapIntent)",
  "function submitOfflineBatchPatrol(address _adminWallet, tuple(bytes32 hwNfcHash, bytes32 manNfcHash, bool isPhysicallyTapped, string reason, uint256 tapTime, uint8 tapIntent)[] _items)",
  "function submitPatrolPhysicalV7(address _adminWallet, bytes32 _hwNfcHash, uint8 _tapIntent)",
  "function submitPatrolBatchV7(address _adminWallet, tuple(bytes32 hwNfcHash, bytes32 manNfcHash, bool isPhysicallyTapped, string reason, uint256 tapTime, uint8 tapIntent)[] _items)"
];

let platformMetaCachedAt = 0;
const guardBalanceCache = new Map();

function getCurrentNetworkGasPriceGwei() {
  if (cachedGasPrice && cachedGasPrice > 0n) {
    const gwei = Number(cachedGasPrice) / 1e9;
    if (Number.isFinite(gwei) && gwei > 0) return gwei;
  }
  return SHIDO_FALLBACK_GAS_PRICE_GWEI;
}

function classifyCompanyGasCapHealth(comp) {
  const maxGp = Number(comp?.maxGasPriceGwei || 0);
  const netGp = getCurrentNetworkGasPriceGwei();
  const targetGp = Math.max(RECOMMENDED_MAX_GAS_PRICE_GWEI, Math.ceil(netGp * 10));
  if (!comp?.adminWallet || maxGp <= 0) {
    return { status: 'ok', severity: 0, maxGp, netGp, targetGp };
  }
  if (maxGp <= netGp) {
    return { status: 'capped', severity: 2, maxGp, netGp, targetGp };
  }
  if (maxGp < netGp * 1.5) {
    return { status: 'tight', severity: 1, maxGp, netGp, targetGp };
  }
  return { status: 'ok', severity: 0, maxGp, netGp, targetGp };
}

function classifyGuardBalanceHealth(comp, shido) {
  const val = Number(shido || 0);
  const targetFloat = Number(comp?.initialGuardFloat ?? 150);
  const netGp = getCurrentNetworkGasPriceGwei();
  const oneTapShido = (135000 * netGp) / 1e9;
  const rotTapShido = (225000 * netGp) / 1e9;
  const baseLow = targetFloat > 0 ? Math.max(2, Math.min(targetFloat * 0.5, 75)) : 5;
  const baseCrit = targetFloat > 0 ? Math.max(1, Math.min(targetFloat * 0.15, baseLow * 0.5)) : 1;
  const critAt = Math.max(baseCrit, Math.round(oneTapShido * 1.1));
  const lowAt = Math.max(baseLow, Math.round(Math.max(critAt + 10, rotTapShido * 1.15)));
  if (val <= 0.0001) return { level: 'empty', severity: 3, lowAt, critAt };
  if (val < critAt) return { level: 'critical', severity: 2, lowAt, critAt };
  if (val < lowAt) return { level: 'low', severity: 1, lowAt, critAt };
  return { level: 'ok', severity: 0, lowAt, critAt };
}

function classifyCompanyGasTankHealth(comp) {
  const tank = Number(comp?.gasTank || 0);
  const oneTapShido = (135000 * getCurrentNetworkGasPriceGwei()) / 1e9;
  if (tank <= 0.005 || tank < oneTapShido * 0.95) return 'empty';
  if (tank < Math.max(2, oneTapShido * 4)) return 'low';
  return 'ok';
}
const _utf8Encoder = new TextEncoder();
const _utf8Decoder = new TextDecoder();
const _contractCache = new WeakMap();
const utf8ByteLength = str => _utf8Encoder.encode(String(str ?? "")).length;

function getContract(runner) {
  if (!runner) return null;
  let cached = _contractCache.get(runner);
  if (!cached) {
    cached = new ethers.Contract(SHIDOGUARD_CONTRACT_ADDRESS, abiInterface, runner);
    _contractCache.set(runner, cached);
  }
  return cached;
}

function truncateUtf8Bytes(str, maxBytes) {
  const s = String(str ?? "");
  if (utf8ByteLength(s) <= maxBytes) return s;
  let out = "", bytes = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    const chBytes = cp <= 0x7f ? 1 : (cp <= 0x7ff ? 2 : (cp <= 0xffff ? 3 : 4));
    if (bytes + chBytes > maxBytes) break;
    out += ch;
    bytes += chBytes;
  }
  return out;
}

async function fetchCompanySnapshotV6(runner, adminAddr) {
  if (!runner || !adminAddr || adminAddr === ethers.ZeroAddress) return null;
  try {
    return await withTimeout(getContract(runner).getCompanySnapshot(adminAddr), 12000);
  } catch (_) {
    return null;
  }
}

/** Loads all registered company admin wallets via V7 paginated view with V6 fallback. */
async function fetchRegisteredCompaniesCompat(readContract, pageSize = 200) {
  if (!readContract) return [];
  if (typeof readContract.getRegisteredCompaniesPage === "function") {
    try {
      const first = await withTimeout(readContract.getRegisteredCompaniesPage(0, pageSize), 8000);
      const page0 = Array.from(first?.page ?? first?.[0] ?? []);
      const total = Number(first?.total ?? first?.[1] ?? page0.length);
      if (total <= page0.length) return page0;
      const out = page0.slice();
      for (let off = page0.length; off < total; off += pageSize) {
        const res = await withTimeout(readContract.getRegisteredCompaniesPage(off, pageSize), 8000);
        const items = Array.from(res?.page ?? res?.[0] ?? []);
        if (!items.length) break;
        out.push(...items);
      }
      return out;
    } catch (_) {}
  }
  return await withTimeout(readContract.getRegisteredCompanies(), 8000).catch(() => []);
}

const useV7PatrolLane = () => Number(db?.protocolMode) === 2;
const getPatrolBatchLimit = () => (useV7PatrolLane() ? 100 : 50);

const _snapshotFallbackInFlight = new Map();

function sortChainEventsAsc(list) {
  return [...(list || [])].sort(
    (a, b) => (Number(a?.blockNumber || 0) - Number(b?.blockNumber || 0)) || (Number(a?.logIndex ?? a?.index ?? 0) - Number(b?.logIndex ?? b?.index ?? 0))
  );
}

async function resolveTxCalldataArgs(txProvider, txHashes) {
  const unique = Array.from(new Set((txHashes || []).map(h => String(h || "").trim()).filter(Boolean)));
  const out = new Map();
  if (!txProvider || typeof txProvider.getTransaction !== "function" || unique.length === 0) return out;
  await runBatched(unique, 6, async h => {
    try {
      const tx = await withTimeout(txProvider.getTransaction(h), 6000, "Tx Timeout");
      if (!tx?.data) return;
      const parsed = abiInterface.parseTransaction({ data: tx.data });
      if (parsed) out.set(h.toLowerCase(), { name: parsed.name, args: parsed.args });
    } catch (_) {}
  });
  return out;
}

/** Reconstructs company snapshot off-chain from events, calldata, and O(1) public mappings when getCompanySnapshot fails. */
async function reconstructCompanySnapshotFallback(runner, adminAddr, preFetchedCompany = null, existingComp = null) {
  if (!runner || !adminAddr || adminAddr === ethers.ZeroAddress) return null;
  const addrKey = String(adminAddr).toLowerCase();
  if (_snapshotFallbackInFlight.has(addrKey)) return _snapshotFallbackInFlight.get(addrKey);

  const job = (async () => {
    const readC = getContract(runner);
    if (!readC) return null;
    const txProvider = typeof runner.getTransaction === "function" ? runner : (runner.provider || await ensureWorkingRpcProvider(false));
    const cData = preFetchedCompany || await withTimeout(readC.companies(adminAddr), 10000).catch(() => null);
    if (!cData?.isRegistered) return null;

    const refComp = existingComp || Object.values(db?.companies || {}).find(c => String(c?.adminWallet || "").toLowerCase() === addrKey) || null;
    const curBlock = timeEngine.lastBlockNumber ?? await txProvider.getBlockNumber().catch(() => null);
    const baseOpts = { fromBlock: 0, customIndexerUrl: getEffectiveIndexerUrl(refComp) };

    const specs = [
      { key: "branding", filter: readC.filters.CompanyBrandingUpdated(adminAddr) },
      { key: "zoneSaved", filter: readC.filters.ZoneSaved(adminAddr) },
      { key: "zoneRenamed", filter: readC.filters.ZoneRenamed(adminAddr) },
      { key: "postSaved", filter: readC.filters.PostSaved(adminAddr) },
      { key: "postRenamed", filter: readC.filters.PostRenamed(adminAddr) },
      { key: "nfcSaved", filter: readC.filters.NFCPointSaved(adminAddr) },
      { key: "nfcType", filter: readC.filters.NFCTagTypeUpdated(adminAddr) },
      { key: "guardSaved", filter: readC.filters.GuardSaved(adminAddr) },
      { key: "leaderSaved", filter: readC.filters.LeaderSaved(adminAddr) }
    ];

    const evByKey = {};
    const okByKey = {};
    await runBatched(specs, 4, async sp => {
      const metaOut = {};
      try {
        evByKey[sp.key] = await queryPatrolEventsSafe(readC, sp.filter, curBlock, { ...baseOpts, metaOut });
        okByKey[sp.key] = Boolean(metaOut.explorerOk);
      } catch (_) {
        evByKey[sp.key] = [];
        okByKey[sp.key] = false;
      }
    });

    const seedZoneNames = new Map((refComp?.zones || []).map(z => [toBytes32(z.id), z.name]));
    const seedPostNames = new Map((refComp?.posts || []).map(p => [toBytes32(p.id), p.name]));
    const seedNfcByHash = new Map((refComp?.nfcs || []).map(n => [toBytes32(n.hash), n]));

    const headerBranding = { name: "", logoUrl: "", customized: false };
    const heroBranding = { name: "", logoUrl: "", customized: false };
    for (const ev of sortChainEventsAsc(evByKey.branding)) {
      const target = Number(ev.args?.target || 0);
      const slot = target === 1 ? headerBranding : (target === 2 ? heroBranding : null);
      if (slot) {
        slot.name = String(ev.args?.name || "");
        slot.logoUrl = String(ev.args?.logoUrl || "");
        slot.customized = true;
      }
    }

    const zoneState = new Map();
    const zoneEvents = sortChainEventsAsc([
      ...(evByKey.zoneSaved || []).map(e => ({ ...e, _kind: "save" })),
      ...(evByKey.zoneRenamed || []).map(e => ({ ...e, _kind: "rename" }))
    ]);
    for (const ev of zoneEvents) {
      const zId = String(ev.args?.zoneId || "").toLowerCase();
      if (!zId) continue;
      let cur = zoneState.get(zId);
      if (!cur) {
        cur = { zoneId: zId, zoneName: seedZoneNames.get(zId) || "", isActive: false, saveTxHash: "", needNameTx: false };
        zoneState.set(zId, cur);
      }
      if (ev._kind === "save") {
        cur.isActive = Boolean(ev.args?.isActive);
        if (cur.isActive && ev.transactionHash) {
          cur.saveTxHash = ev.transactionHash;
          cur.needNameTx = true;
        }
      } else {
        cur.zoneName = String(ev.args?.newName || cur.zoneName || "");
        cur.needNameTx = false;
      }
    }

    const postState = new Map();
    const postEvents = sortChainEventsAsc([
      ...(evByKey.postSaved || []).map(e => ({ ...e, _kind: "save" })),
      ...(evByKey.postRenamed || []).map(e => ({ ...e, _kind: "rename" }))
    ]);
    for (const ev of postEvents) {
      const pId = String(ev.args?.postId || "").toLowerCase();
      const zId = String(ev.args?.zoneId || "").toLowerCase();
      if (!pId) continue;
      let cur = postState.get(pId);
      if (!cur) {
        cur = { postId: pId, zoneId: zId, postName: seedPostNames.get(pId) || "", isActive: false, saveTxHash: "", needNameTx: false };
        postState.set(pId, cur);
      }
      if (zId) cur.zoneId = zId;
      if (ev._kind === "save") {
        cur.isActive = Boolean(ev.args?.isActive);
        if (cur.isActive && ev.transactionHash) {
          cur.saveTxHash = ev.transactionHash;
          cur.needNameTx = true;
        }
      } else {
        cur.postName = String(ev.args?.newName || cur.postName || "");
        cur.needNameTx = false;
      }
    }

    const nfcState = new Map();
    const nfcEvents = sortChainEventsAsc([
      ...(evByKey.nfcSaved || []).map(e => ({ ...e, _kind: "save" })),
      ...(evByKey.nfcType || []).map(e => ({ ...e, _kind: "type" }))
    ]);
    for (const ev of nfcEvents) {
      const nHash = String(ev.args?.nfcHash || "").toLowerCase();
      const pId = String(ev.args?.postId || "").toLowerCase();
      if (!nHash) continue;
      let cur = nfcState.get(nHash);
      if (!cur) {
        const cachedN = seedNfcByHash.get(nHash);
        const cachedName = cachedN
          ? JSON.stringify(Number(cachedN.tagType) === 2 ? { name: cachedN.name, isPosko: cachedN.isPosko !== false } : { name: cachedN.name })
          : "";
        cur = {
          nfcHash: nHash,
          zoneId: cachedN ? toBytes32(cachedN.zoneId) : "",
          postId: pId,
          tagType: Number(ev.args?.tagType ?? cachedN?.tagType ?? 1),
          isActive: false,
          nfcName: cachedName,
          defaultTapNote: "",
          fullSaveTxHashes: []
        };
        nfcState.set(nHash, cur);
      }
      if (pId) cur.postId = pId;
      if (ev._kind === "save") {
        cur.tagType = Number(ev.args?.tagType ?? cur.tagType ?? 1);
        cur.defaultTapNote = String(ev.args?.defaultNote ?? cur.defaultTapNote ?? "");
        cur.isActive = Boolean(ev.args?.isActive);
        if (cur.isActive && ev.transactionHash) {
          cur.fullSaveTxHashes.push(ev.transactionHash);
        }
      } else {
        cur.tagType = Number(ev.args?.tagType ?? cur.tagType ?? 1);
      }
    }

    const txHashesToDecode = [];
    for (const z of zoneState.values()) {
      if (z.isActive && z.needNameTx && z.saveTxHash) txHashesToDecode.push(z.saveTxHash);
    }
    for (const p of postState.values()) {
      if (p.isActive && p.needNameTx && p.saveTxHash) txHashesToDecode.push(p.saveTxHash);
    }
    for (const n of nfcState.values()) {
      if (n.isActive && n.fullSaveTxHashes.length > 0) {
        for (let i = n.fullSaveTxHashes.length - 1; i >= Math.max(0, n.fullSaveTxHashes.length - 3); i--) {
          txHashesToDecode.push(n.fullSaveTxHashes[i]);
        }
      }
    }
    const decodedTxMap = await resolveTxCalldataArgs(txProvider, txHashesToDecode);

    const zones = [];
    const inactiveZoneIds = [];
    for (const z of zoneState.values()) {
      if (!z.isActive) { inactiveZoneIds.push(z.zoneId); continue; }
      const txDec = z.needNameTx && z.saveTxHash ? decodedTxMap.get(z.saveTxHash.toLowerCase()) : null;
      if (txDec?.name === "saveZone" && txDec.args?.[1]) z.zoneName = String(txDec.args[1]);
      zones.push({ zoneId: z.zoneId, zoneName: z.zoneName || `Wilayah ${z.zoneId.slice(2, 6)}`, isActive: true });
    }

    const posts = [];
    const inactivePostIds = [];
    for (const p of postState.values()) {
      if (!p.isActive) { inactivePostIds.push(p.postId); continue; }
      const txDec = p.needNameTx && p.saveTxHash ? decodedTxMap.get(p.saveTxHash.toLowerCase()) : null;
      if (txDec?.name === "savePost" && txDec.args?.[2]) p.postName = String(txDec.args[2]);
      posts.push({ postId: p.postId, zoneId: p.zoneId, postName: p.postName || `Pos ${p.postId.slice(2, 6)}`, isActive: true });
    }

    const nfcs = [];
    for (const n of nfcState.values()) {
      if (!n.isActive) continue;
      for (let i = n.fullSaveTxHashes.length - 1; i >= 0; i--) {
        const txDec = decodedTxMap.get(n.fullSaveTxHashes[i].toLowerCase());
        if (txDec?.name === "saveNFCPoint") {
          if (txDec.args?.[0]) n.zoneId = String(txDec.args[0]).toLowerCase();
          if (txDec.args?.[3]) n.nfcName = String(txDec.args[3]);
          break;
        }
      }
      if (!n.zoneId && n.postId && postState.get(n.postId)?.zoneId) {
        n.zoneId = postState.get(n.postId).zoneId;
      }
      nfcs.push({
        nfcHash: n.nfcHash,
        zoneId: n.zoneId,
        postId: n.postId,
        tagType: n.tagType,
        isActive: true,
        nfcName: n.nfcName || `NFC ${n.nfcHash.slice(2, 6)}`,
        defaultTapNote: n.defaultTapNote || t('hier_nfc_default_note_short')
      });
    }

    const guardActiveMap = new Map();
    for (const ev of sortChainEventsAsc(evByKey.guardSaved)) {
      const uH = String(ev.args?.usernameHash || "").toLowerCase();
      if (uH) guardActiveMap.set(uH, Boolean(ev.args?.isActive));
    }
    if (!okByKey.guardSaved && refComp?.guards?.length) {
      for (const g of refComp.guards) {
        if (g?.username) guardActiveMap.set(toBytes32(g.username), true);
      }
    }

    const leaderActiveMap = new Map();
    for (const ev of sortChainEventsAsc(evByKey.leaderSaved)) {
      const uH = String(ev.args?.usernameHash || "").toLowerCase();
      if (uH) leaderActiveMap.set(uH, Boolean(ev.args?.isActive));
    }
    if (!okByKey.leaderSaved && refComp?.leaders?.length) {
      for (const l of refComp.leaders) {
        if (l?.username) leaderActiveMap.set(toBytes32(l.username), true);
      }
    }

    const guardHashes = [];
    const guards = [];
    const candGuardHashes = Array.from(guardActiveMap.entries()).filter(([, act]) => act).map(([h]) => h);
    await runBatched(candGuardHashes, 6, async uH => {
      const rec = await withTimeout(readC.companyGuards(adminAddr, uH), 8000).catch(() => null);
      if (rec?.isActive) {
        guardHashes.push(uH);
        guards.push(rec);
      }
    });

    const leaderHashes = [];
    const leaders = [];
    const candLeaderHashes = Array.from(leaderActiveMap.entries()).filter(([, act]) => act).map(([h]) => h);
    await runBatched(candLeaderHashes, 6, async uH => {
      const rec = await withTimeout(readC.companyLeaders(adminAddr, uH), 8000).catch(() => null);
      if (rec?.isActive) {
        leaderHashes.push(uH);
        leaders.push(rec);
      }
    });

    const historyComplete = Boolean(
      okByKey.zoneSaved && okByKey.postSaved && okByKey.nfcSaved && okByKey.guardSaved && okByKey.leaderSaved
    );

    return {
      company: cData,
      headerBranding,
      heroBranding,
      zones,
      posts,
      nfcs,
      guardHashes,
      guards,
      leaderHashes,
      leaders,
      _reconstructedFromEvents: true,
      _historyComplete: historyComplete,
      _brandingComplete: Boolean(okByKey.branding),
      _zonesComplete: Boolean(okByKey.zoneSaved),
      _postsComplete: Boolean(okByKey.postSaved),
      _nfcsComplete: Boolean(okByKey.nfcSaved),
      _guardsComplete: Boolean(okByKey.guardSaved),
      _leadersComplete: Boolean(okByKey.leaderSaved),
      _inactiveSlots: { zones: inactiveZoneIds, posts: inactivePostIds }
    };
  })();

  _snapshotFallbackInFlight.set(addrKey, job);
  try {
    return await job;
  } finally {
    _snapshotFallbackInFlight.delete(addrKey);
  }
}

async function fetchCompanyHeaderCompat(runner, adminAddr, options = {}) {
  if (!runner || !adminAddr || adminAddr === ethers.ZeroAddress) return { cData: null, snap: null };
  const snap = await fetchCompanySnapshotV6(runner, adminAddr);
  if (snap) return { cData: snap.company, snap };
  const cData = await withTimeout(getContract(runner).companies(adminAddr), 10000).catch(() => null);
  if (!cData?.isRegistered) return { cData, snap: null };
  if (options?.reconstructFallback !== false) {
    const recSnap = await reconstructCompanySnapshotFallback(runner, adminAddr, cData, options?.existingComp || null);
    if (recSnap) return { cData, snap: recSnap };
  }
  return { cData, snap: null };
}

/** Reads only the company's gasTankBalance without serializing full snapshot arrays. */
async function fetchCompanyGasTank(runner, adminAddr) {
  if (!runner || !adminAddr || adminAddr === ethers.ZeroAddress) return null;
  const cData = await withTimeout(getContract(runner).companies(adminAddr), 8000).catch(() => null);
  return cData?.isRegistered ? Number(ethers.formatEther(cData.gasTankBalance)) : null;
}

function normalizeOnChainGuardRecord(raw) {
  if (!raw) return null;
  const meta = parseJsonSafe(raw.profile, null);
  return {
    activeWallet: raw.activeWallet || ethers.ZeroAddress,
    profile: String(raw.profile || ""),
    name: String(meta?.name || raw.profile || "").trim(),
    username: String(meta?.username || "").trim().toLowerCase(),
    role: meta?.role === 'pimpinan' ? 'pimpinan' : 'guard',
    dutyType: Number(raw.dutyType || 0),
    currentZoneId: raw.currentZoneId || ethers.ZeroHash,
    currentPostId: raw.currentPostId || ethers.ZeroHash,
    dutyUpdatedAt: Number(raw.dutyUpdatedAt || 0),
    lastVerifiedTapTime: Number(raw.lastVerifiedTapTime || 0),
    isActive: Boolean(raw.isActive)
  };
}

function normalizeOnChainLeaderRecord(raw) {
  if (!raw) return null;
  const meta = parseJsonSafe(raw.profile, null);
  return {
    activeWallet: raw.activeWallet || ethers.ZeroAddress,
    profile: String(raw.profile || ""),
    name: String(meta?.name || raw.profile || "").trim(),
    username: String(meta?.username || "").trim().toLowerCase(),
    role: 'pimpinan',
    dutyType: 0,
    currentZoneId: ethers.ZeroHash,
    currentPostId: ethers.ZeroHash,
    dutyUpdatedAt: Number(raw.createdAt || 0),
    lastVerifiedTapTime: 0,
    isActive: Boolean(raw.isActive)
  };
}

async function fetchGuardRecordCompat(runner, adminAddr, userHash) {
  if (!runner || !adminAddr || !userHash) return null;
  try {
    const c = getContract(runner);
    const gRaw = await withTimeout(c.companyGuards(adminAddr, userHash), 10000);
    const normG = normalizeOnChainGuardRecord(gRaw);
    if (normG?.isActive) return normG;
    const lRaw = await withTimeout(c.companyLeaders(adminAddr, userHash), 10000).catch(() => null);
    const normL = normalizeOnChainLeaderRecord(lRaw);
    return normL?.isActive ? normL : normG;
  } catch (_) {
    return null;
  }
}

const abiInterface = new ethers.Interface(SHIDOGUARD_ABI);

function parseContractErrorName(err) {
  const data = err?.data || err?.info?.error?.data || err?.error?.data;
  if (typeof data === 'string' && data.startsWith('0x') && data.length >= 10) {
    try {
      const parsed = abiInterface.parseError(data);
      if (parsed?.name) return parsed.name;
    } catch (_) {}
  }
  return err?.errorName || null;
}

function formatContractError(err) {
  const resolveByName = name => {
    if (!name || typeof getContractErrorMessage !== 'function') return null;
    return getContractErrorMessage(name) || null;
  };
  const errName = parseContractErrorName(err);
  const resolved = resolveByName(errName);
  if (resolved) return resolved;
  return err?.reason || err?.shortMessage || err?.message || t('common_tx_cancelled');
}

// =========================================================================
// 2. RUNTIME STATE & HELPER RINGKAS
// =========================================================================
const $ = id => document.getElementById(id);
const isViewVisible = id => {
  const el = $(id);
  return Boolean(el && !el.classList.contains('hidden'));
};
function normalizeRpcEndpointUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s || !/^https?:\/\/.+/i.test(s)) return "";
  try {
    const u = new URL(s);
    const isLocalHost = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(isLocalHost && u.protocol === "http:")) return "";
    u.hash = "";
    return u.toString();
  } catch (_) {
    return "";
  }
}
function getCustomRpcUrl() {
  try {
    const stored = typeof localStorage !== "undefined" ? normalizeRpcEndpointUrl(localStorage.getItem(CUSTOM_RPC_KEY)) : "";
    if (stored) return stored;
  } catch (_) {}
  try {
    return normalizeRpcEndpointUrl(db?.platformRpcUrl) || "";
  } catch (_) {
    return "";
  }
}
function getEffectiveShidoRpcUrls() {
  const custom = getCustomRpcUrl();
  if (!custom) return SHIDO_RPC_URLS.slice();
  return [custom, ...SHIDO_RPC_URLS.filter(u => u !== custom)];
}
function pickInitialRpcIndex(urls) {
  if (!Array.isArray(urls) || urls.length === 0) return 0;
  if (getCustomRpcUrl()) return 0;
  return Math.floor(Math.random() * urls.length);
}
const _bootRpcUrls = getEffectiveShidoRpcUrls();
let activeRpcIndex = pickInitialRpcIndex(_bootRpcUrls);
let SHIDO_RPC_URL = _bootRpcUrls[activeRpcIndex] || _bootRpcUrls[0] || SHIDO_RPC_URLS[0];
let lastRpcHealthyAt = 0;
let rpcReadProvider = null;
function resetRpcProviderSelection() {
  const urls = getEffectiveShidoRpcUrls();
  activeRpcIndex = pickInitialRpcIndex(urls);
  SHIDO_RPC_URL = urls[activeRpcIndex] || urls[0] || SHIDO_RPC_URLS[0];
  rpcReadProvider = null;
  lastRpcHealthyAt = 0;
}
let rpcProbePromise = null;
let browserProvider = null;
let browserSigner = null;
let connectedMetaMaskAddress = null;
let activeEthereumProvider = null;
let activeWalletLabel = "Wallet";
let activeWalletType = "";
let boundProviderRef = null;
let boundAccountsHandler = null;
let boundChainHandler = null;
let boundDisconnectHandler = null;
let walletConnectProviderInstance = null;
let walletConnectModulePromise = null;
let qrCodeModulePromise = null;
let activeWalletConnectUri = "";
let walletConnectAttemptSeq = 0;
const discoveredEip6963Wallets = new Map();
let lockedTenant = null;
let editingZoneTargetId = null;
let editingPostTargetId = null;
let editingNfcTargetHash = null;
let activeGuardSession = null;
let activeGuardTapIntent = 0; // 0=NORMAL, 1=SWITCH_DUTY, 2=PATROL_DEPART, 3=PATROL_RETURN
let pendingSmartSwitch = null;
let activeNdefReader = null;
let activeNdefAbortCtrl = null;
let nfcAudioCtx = null;
let activeAdminTab = 'report';
let guardPatrolListFilter = 'UNCOVERED';
let guardSearchDebounceId = null;
let activeSyncPromise = null;
let activeSyncTargetId = null;
let cachedGasPrice = null;
let cachedGasPriceAt = 0;
let gasPricePromise = null;
let isProcessingQueue = false;
let clockTickerId = null;
let appConfirmResolver = null;
let pendingStorageSaveTimer = null;
const MAX_TX_LOG_HISTORY = 200;
const TX_SEND_TIMEOUT_MS = 25000;
const TX_WAIT_TIMEOUT_MS = 45000;
const inFlightNfcSet = new Set();
const txLogHistory = [];
const _bytes32Cache = new Map();

const _NETWORK_ERR_RE = /failed to fetch|network|timeout|cors|missing response|econnrefused|offline|could not coalesce|server error|50[234]/i;
function isNetworkErrorMessage(errMsg) {
  return _NETWORK_ERR_RE.test(String(errMsg || ""));
}
function isNetworkChainError(err) {
  const hasRevertData = Boolean(err?.data || err?.info?.error?.data || err?.error?.data || err?.errorName || err?.code === 'CALL_EXCEPTION');
  return !hasRevertData && isNetworkErrorMessage(err?.shortMessage || err?.message || "");
}

const BYTES32_HEX_RE = /^0x[0-9a-fA-F]{64}$/i;
const toBytes32 = t => {
  const s = String(t || "").trim();
  const cached = _bytes32Cache.get(s);
  if (cached !== undefined) return cached;
  const val = BYTES32_HEX_RE.test(s) ? s.toLowerCase() : ethers.id(s).toLowerCase();
  if (_bytes32Cache.size >= 4000) _bytes32Cache.clear();
  _bytes32Cache.set(s, val);
  return val;
};
const normalizeNfcUid = u => {
  const s = String(u || "").trim();
  if (BYTES32_HEX_RE.test(s)) return s.toLowerCase();
  return s.toUpperCase().replace(/:/g, "");
};
const formatNfcIdentifierLabel = hash => {
  const s = String(hash || "").trim();
  if (!s) return "Chip NFC";
  if (BYTES32_HEX_RE.test(s)) return "ID NFC Terenkripsi";
  return `UID: ${s}`;
};
const sameEntityId = (a, b) => {
  const sa = String(a ?? "").trim();
  const sb = String(b ?? "").trim();
  if (!sa || !sb) return false;
  if (sa === sb || sa.toLowerCase() === sb.toLowerCase()) return true;
  try { return toBytes32(sa) === toBytes32(sb); } catch (_) { return false; }
};
const _HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const _JS_ATTR_ESC = {
  '\\': '\\x5c', "'": '\\x27', '"': '\\x22', '&': '\\x26', '<': '\\x3c', '>': '\\x3e',
  '`': '\\x60', '\r': '\\r', '\n': '\\n', '\u2028': '\\u2028', '\u2029': '\\u2029'
};
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => _HTML_ESC[c]);
const escapeAttr = escapeHtml;
const escapeJsAttr = s => String(s ?? "").replace(/[\\'"&<>`\r\n\u2028\u2029]/g, c => _JS_ATTR_ESC[c]);
const escapeCsvCell = v => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
const getLocalTzOffsetInt8 = () => Math.max(-12, Math.min(14, Math.round(-(new Date().getTimezoneOffset() / 60))));
const minutesToTimeStr = m => {
  const n = Math.max(0, Math.min(1439, Number(m) || 0));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};
const timeStrToMinutes = s => {
  const [h, m] = (s || "00:00").split(":").map(Number);
  return Math.max(0, Math.min(1439, ((h || 0) * 60) + (m || 0)));
};
const getCompCooldownMs = comp => Math.max(0, Number(comp?.nfcTapCooldownSec ?? 600)) * 1000;
const formatDurationLabel = sec => {
  const m = Math.round(sec / 60);
  if (m <= 0) return t('dur_disabled');
  return (m >= 60 && m % 60 === 0) ? t('dur_hours', { n: m / 60 }) : t('dur_minutes', { n: m });
};

function debouncedRefreshGuardView() {
  if (guardSearchDebounceId) clearTimeout(guardSearchDebounceId);
  guardSearchDebounceId = setTimeout(() => {
    guardSearchDebounceId = null;
    if (typeof refreshGuardView === 'function') refreshGuardView();
  }, 120);
}

function ensureInjectedDOM(id, html) {
  let el = $(id);
  if (el || typeof document === 'undefined' || !document.body) return el;
  document.body.insertAdjacentHTML('beforeend', html);
  return $(id);
}

function ensureAppConfirmModalDOM() {
  return ensureInjectedDOM(
    'modalAppConfirm',
    `<div id="modalAppConfirm" class="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden" role="dialog" aria-modal="true" aria-labelledby="lblAppConfirmTitle"><div class="bg-shido-card border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"><div class="flex justify-between items-center border-b border-slate-800 pb-2.5"><h3 id="lblAppConfirmTitle" class="text-sm font-bold text-white" data-i18n="confirm_default_title">${escapeHtml(t('confirm_default_title'))}</h3><button type="button" onclick="resolveAppConfirm(false)" data-i18n-aria="confirm_close_aria" aria-label="${escapeAttr(t('confirm_close_aria'))}" class="text-slate-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button></div><p id="lblAppConfirmMessage" class="text-xs text-slate-300 leading-relaxed">-</p><div class="flex justify-end gap-2 pt-1"><button type="button" onclick="resolveAppConfirm(false)" data-i18n="btn_cancel" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition">${escapeHtml(t('btn_cancel'))}</button><button type="button" id="btnAppConfirmOk" onclick="resolveAppConfirm(true)" data-i18n="btn_confirm_continue" class="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold shadow transition">${escapeHtml(t('btn_confirm_continue'))}</button></div></div></div>`
  );
}

function ensureToastContainerDOM() {
  return ensureInjectedDOM(
    'toastBoxContainer',
    '<div id="toastBoxContainer" class="fixed bottom-4 right-4 z-50 max-w-sm w-full space-y-2 pointer-events-none px-4 sm:px-0"></div>'
  );
}

function ensureTxHistoryModalDOM() {
  const el = ensureInjectedDOM(
    'modalTxHistory',
    `<div id="modalTxHistory" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 hidden"><div class="bg-shido-card border border-slate-700 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"><div class="flex justify-between items-center border-b border-slate-800 pb-2.5"><div><h3 class="text-sm font-bold text-white"><i class="fa-solid fa-cube text-sky-400 mr-1.5"></i><span data-i18n="tx_modal_title">${escapeHtml(t('tx_modal_title'))}</span></h3><p class="text-[11px] text-slate-400 font-mono"><span data-i18n="tx_modal_target">${escapeHtml(t('tx_modal_target'))}</span> <span id="lblModalContractAddr">-</span></p></div><button onclick="closeTxHistoryModal()" class="text-slate-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button></div><div id="txHistoryListContainer" class="space-y-2 overflow-y-auto flex-1 text-xs pr-1"></div></div></div>`
  );
  if ($('lblModalContractAddr')) $('lblModalContractAddr').innerText = SHIDOGUARD_CONTRACT_ADDRESS;
  return el;
}

function openAppConfirm(title, message, okLabel = "") {
  ensureAppConfirmModalDOM();
  return new Promise(resolve => {
    if (appConfirmResolver) appConfirmResolver(false);
    appConfirmResolver = resolve;
    if ($('lblAppConfirmTitle')) $('lblAppConfirmTitle').innerText = title || t('confirm_default_title');
    if ($('lblAppConfirmMessage')) $('lblAppConfirmMessage').innerText = message || "";
    if ($('btnAppConfirmOk')) $('btnAppConfirmOk').innerText = okLabel || t('btn_confirm_continue');
    $('modalAppConfirm')?.classList.remove('hidden');
  });
}

function resolveAppConfirm(accepted) {
  $('modalAppConfirm')?.classList.add('hidden');
  const fn = appConfirmResolver;
  appConfirmResolver = null;
  if (typeof fn === 'function') fn(Boolean(accepted));
}

function closeImportSyncModal() {
  $('modalImportSyncCode')?.classList.add('hidden');
  if ($('inputImportSyncCode')) $('inputImportSyncCode').value = '';
}

async function pasteSyncCodeFromClipboard() {
  try {
    if (!navigator.clipboard?.readText) return showToast(t('common_info'), t('toast_paste_manual'), "info");
    const txt = await navigator.clipboard.readText();
    if (txt && $('inputImportSyncCode')) $('inputImportSyncCode').value = txt.trim();
  } catch (_) {
    showToast(t('common_info'), t('toast_clipboard_denied'), "info");
  }
}

async function runBatched(items, batchSize, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    results.push(...await Promise.all(items.slice(i, i + batchSize).map(fn)));
  }
  return results;
}

function deriveStealthWallet(companyId, username, password) {
  const seed = `SHIDOGUARD_STEALTH_V1:${String(companyId).trim().toUpperCase()}:${String(username).trim().toLowerCase()}:${String(password).trim()}`;
  return new ethers.Wallet(ethers.keccak256(ethers.toUtf8Bytes(seed)));
}

function utf8ToBase64(str) {
  const bytes = _utf8Encoder.encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function base64ToUtf8(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return _utf8Decoder.decode(bytes);
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = Boolean(document.execCommand('copy')); } catch (_) {}
  document.body.removeChild(ta);
  return ok;
}
async function copyTextWithResult(text) {
  if (!text) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  return fallbackCopy(text);
}
function copyToClipboard(text) {
  copyTextWithResult(text);
}
function copyStealthAddr(addr) {
  if (!addr || !addr.startsWith("0x")) return;
  copyToClipboard(addr);
  showToast(t('toast_wallet_copied'), addr, "success");
}

function showToast(title, message, type = "success", txHash = null) {
  const box = ensureToastContainerDOM();
  if (!box) return;
  while (box.children.length >= 4) box.firstElementChild?.remove();
  const styles = {
    success: "border-emerald-500 bg-slate-900/95 text-emerald-300",
    warning: "border-amber-500 bg-slate-900/95 text-amber-300",
    error: "border-rose-500 bg-slate-900/95 text-rose-300",
    info: "border-sky-500 bg-slate-900/95 text-sky-300"
  };
  const el = document.createElement('div');
  el.className = `pointer-events-auto border-l-4 ${styles[type] || styles.info} p-3.5 rounded-2xl shadow-2xl border border-slate-800 text-xs space-y-1 transition-all`;
  const safeTx = txHash && /^0x[0-9a-fA-F]{64}$/.test(txHash) ? txHash : null;
  const txLink = safeTx
    ? `<div class="pt-1 mt-1 border-t border-slate-800 flex justify-between items-center text-[10px] font-mono"><span class="text-slate-400">ShidoScan:</span><a href="${SHIDO_EXPLORER_URL}/tx/${safeTx}" target="_blank" rel="noopener noreferrer" class="text-emerald-400 underline font-bold">${safeTx.slice(0, 12)}... ↗</a></div>`
    : '';
  el.innerHTML = `<div class="flex justify-between items-start gap-2"><strong class="text-white font-bold">${escapeHtml(title)}</strong><button type="button" onclick="this.parentElement.parentElement.remove()" aria-label="${escapeAttr(t('close_notif_aria'))}" class="text-slate-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button></div><p class="text-slate-300 leading-relaxed whitespace-pre-line">${escapeHtml(message)}</p>${txLink}`;
  box.appendChild(el);
  setTimeout(() => el?.remove(), 6500);
}

function recordTxHistory(method, detail, txHash, modeLabel) {
  txLogHistory.unshift({
    time: getTrueActualDate().toLocaleTimeString(typeof getAppLocale === 'function' ? getAppLocale() : 'id-ID'),
    method, detail,
    txHash: txHash || `0xlocal_${Date.now().toString(16)}`,
    mode: modeLabel
  });
  if (txLogHistory.length > MAX_TX_LOG_HISTORY) txLogHistory.length = MAX_TX_LOG_HISTORY;
  if ($('lblTxCount')) $('lblTxCount').innerText = txLogHistory.length;
}

// =========================================================================
// 3. MULTI-RPC PROVIDER & PARALLEL FAILOVER
// =========================================================================
const SHIDO_NETWORK = new ethers.Network("shido", 9008);
function createStaticRpcProvider(url) {
  return new ethers.JsonRpcProvider(url, SHIDO_NETWORK, { staticNetwork: SHIDO_NETWORK, batchMaxCount: 1 });
}
function withTimeout(promise, timeoutMs, label = "RPC Timeout") {
  let timerId = null;
  return Promise.race([
    promise,
    new Promise((_, rej) => { timerId = setTimeout(() => rej(new Error(label)), timeoutMs); })
  ]).finally(() => { if (timerId) clearTimeout(timerId); });
}
async function probeRpcUrl(url, timeoutMs = 4000) {
  const prov = createStaticRpcProvider(url);
  const blockNumber = await withTimeout(prov.getBlockNumber(), timeoutMs);
  return { prov, blockNumber };
}
async function ensureWorkingRpcProvider(forceNext = false) {
  if (!forceNext && rpcReadProvider && (Date.now() - lastRpcHealthyAt) < RPC_HEALTH_TTL_MS) return rpcReadProvider;
  if (rpcProbePromise && !forceNext) return rpcProbePromise;
  const job = (async () => {
    let primaryAlreadyFailed = false;
    if (!forceNext && rpcReadProvider) {
      try {
        await withTimeout(rpcReadProvider.getBlockNumber(), 3000);
        lastRpcHealthyAt = Date.now();
        return rpcReadProvider;
      } catch (_) {
        primaryAlreadyFailed = true;
      }
    }
    const rpcPool = getEffectiveShidoRpcUrls();
    const total = rpcPool.length;
    const skipPrimary = forceNext || primaryAlreadyFailed;
    const curIdx = activeRpcIndex % total;
    const startIdx = skipPrimary ? (curIdx + 1) % total : curIdx;
    const candidates = [];
    for (let i = 0; i < total; i++) {
      const idx = (startIdx + i) % total;
      candidates.push({ idx, url: rpcPool[idx] });
    }
    // Fast-path: coba node utama dulu (2.5s), jika lambat/gagal langsung race semua node sisa secara paralel
    const primary = candidates[0];
    try {
      const { prov } = await probeRpcUrl(primary.url, 2500);
      activeRpcIndex = primary.idx; SHIDO_RPC_URL = primary.url; rpcReadProvider = prov; lastRpcHealthyAt = Date.now();
      if (connectedMetaMaskAddress) refreshConnectedWalletNetworkStatus();
      return prov;
    } catch (_) {}
    const rest = candidates.slice(1);
    if (rest.length > 0) {
      try {
        const winner = await Promise.any(rest.map(async c => {
          const { prov } = await probeRpcUrl(c.url, 4000);
          return { ...c, prov };
        }));
        activeRpcIndex = winner.idx; SHIDO_RPC_URL = winner.url; rpcReadProvider = winner.prov; lastRpcHealthyAt = Date.now();
        if (connectedMetaMaskAddress) refreshConnectedWalletNetworkStatus();
        return winner.prov;
      } catch (_) {}
    }
    return rpcReadProvider || (rpcReadProvider = createStaticRpcProvider(SHIDO_RPC_URL));
  })();
  if (!forceNext) rpcProbePromise = job;
  try { return await job; } finally { if (rpcProbePromise === job) rpcProbePromise = null; }
}

function initContractBannerUI() {
  if ($('lblModalContractAddr')) $('lblModalContractAddr').innerText = SHIDOGUARD_CONTRACT_ADDRESS;
}

// =========================================================================
// 4. JAM MONOTONIC & DETEKSI SHIFT
// =========================================================================
const timeEngine = { serverAnchorMs: Date.now(), perfAnchorMs: performance.now(), isChainAnchored: false, lastBlockNumber: null, anchoredAt: 0 };

async function syncChainTimeAnchor(prov, force = false) {
  if (!force && timeEngine.isChainAnchored && (Date.now() - timeEngine.anchoredAt) < CHAIN_TIME_CACHE_TTL_MS) return;
  try {
    const block = await prov?.getBlock('latest');
    if (block?.timestamp) {
      timeEngine.serverAnchorMs = Number(block.timestamp) * 1000;
      timeEngine.perfAnchorMs = performance.now();
      timeEngine.isChainAnchored = true;
      timeEngine.anchoredAt = Date.now();
      if (typeof block.number === 'number') timeEngine.lastBlockNumber = block.number;
    }
  } catch (_) {}
}

const getTrueActualDate = () => new Date(timeEngine.serverAnchorMs + (performance.now() - timeEngine.perfAnchorMs));

function getCompanyLocalParts(comp, dateObj = getTrueActualDate()) {
  const tz = Number.isFinite(Number(comp?.shiftRule?.timezoneOffset)) ? Number(comp.shiftRule.timezoneOffset) : getLocalTzOffsetInt8();
  const shifted = new Date(dateObj.getTime() + tz * 3600000);
  return {
    dateKey: `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`,
    timeStr: `${String(shifted.getUTCHours()).padStart(2, '0')}.${String(shifted.getUTCMinutes()).padStart(2, '0')}.${String(shifted.getUTCSeconds()).padStart(2, '0')}`,
    minOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes()
  };
}

let guardClockDetailManualOpen = false;
let _lastClockUiStateKey = "";

function formatCompactDateTimeFromParts(parts) {
  const months = getShortMonths();
  const dk = String(parts?.dateKey || '');
  const dayLabel = dk.length === 10 && dk[4] === '-' && dk[7] === '-'
    ? `${dk.slice(8, 10)} ${months[Math.max(0, Math.min(11, Number(dk.slice(5, 7)) - 1))]}`
    : (dk || '-- ---');
  return `${dayLabel} · ${parts?.timeStr || '--.--.--'}`;
}

function formatDeviceCompactDateTime(dateObj) {
  const months = getShortMonths();
  const d = String(dateObj.getDate()).padStart(2, '0');
  const mon = months[dateObj.getMonth()] || '';
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  const ss = String(dateObj.getSeconds()).padStart(2, '0');
  return `${d} ${mon} · ${hh}.${mm}.${ss}`;
}

function formatClockDriftDuration(diffSec) {
  const s = Math.max(0, Math.round(Number(diffSec) || 0));
  if (s < 60) return t('unit_sec', { n: s });
  const totalMin = Math.floor(s / 60);
  if (totalMin < 60) return t('unit_min', { n: totalMin });
  const totalHr = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  if (totalHr < 24) return remMin ? t('unit_hr_min', { h: totalHr, m: remMin }) : t('unit_hr_exact', { h: totalHr });
  const days = Math.floor(totalHr / 24);
  const remHr = totalHr % 24;
  return remHr ? t('unit_day_hr', { d: days, h: remHr }) : t('unit_day_exact', { d: days });
}

function formatTimezoneShortLabel(offsetHours) {
  const tz = Math.round(Number(offsetHours) || 0);
  if (tz === 7) return 'WIB';
  if (tz === 8) return 'WITA';
  if (tz === 9) return 'WIT';
  return tz === 0 ? 'UTC' : `UTC${tz > 0 ? '+' : ''}${tz}`;
}

function toggleGuardClockDetail() {
  guardClockDetailManualOpen = !guardClockDetailManualOpen;
  updateClockUI();
}

function updateClockUI() {
  const elTrue = $('lblTrueActualClock');
  const elPhone = $('lblPhoneSystemClock');
  if (!elTrue && !elPhone) return;

  const trueDate = getTrueActualDate();
  const phoneDate = new Date();
  const comp = activeGuardSession ? db.companies[activeGuardSession.compId] : null;
  const compTz = Number.isFinite(Number(comp?.shiftRule?.timezoneOffset)) ? Number(comp.shiftRule.timezoneOffset) : getLocalTzOffsetInt8();
  const deviceTz = Math.round(-phoneDate.getTimezoneOffset() / 60);
  const tzDiffers = deviceTz !== compTz;

  const parts = getCompanyLocalParts(comp, trueDate);
  const officialCompact = formatCompactDateTimeFromParts(parts);
  const deviceCompact = formatDeviceCompactDateTime(phoneDate);
  const officialDetail = tzDiffers ? `${officialCompact} ${formatTimezoneShortLabel(compTz)}` : officialCompact;
  const deviceDetail = tzDiffers ? `${deviceCompact} ${formatTimezoneShortLabel(deviceTz)}` : deviceCompact;

  const diffSec = Math.abs(Math.round((phoneDate - trueDate) / 1000));
  const hasDrift = diffSec > 90;
  const showDetail = hasDrift || guardClockDetailManualOpen;

  if (elTrue) {
    elTrue.innerText = officialCompact;
    elTrue.title = t('clock_server_label', { date: parts.dateKey, time: parts.timeStr, tz: formatTimezoneShortLabel(compTz) });
  }
  const elOfficialDetail = $('lblOfficialClockDetail');
  if (elOfficialDetail) elOfficialDetail.innerText = officialDetail;
  if (elPhone) elPhone.innerText = deviceDetail;

  const elPhoneLabel = $('lblPhoneClockLabel');
  if (elPhoneLabel && hasDrift) {
    elPhoneLabel.innerText = t('clock_phone_drift', { dur: formatClockDriftDuration(diffSec) });
  }

  const stateKey = `${hasDrift ? 1 : 0}|${showDetail ? 1 : 0}|${tzDiffers ? 1 : 0}|${timeEngine.isChainAnchored ? 1 : 0}|${getAppLang()}`;
  if (stateKey === _lastClockUiStateKey) return;
  _lastClockUiStateKey = stateKey;

  if (elPhone) {
    elPhone.className = hasDrift
      ? "font-mono text-amber-300/90 line-through tabular-nums tracking-tight whitespace-nowrap"
      : "font-mono text-slate-300 tabular-nums tracking-tight whitespace-nowrap";
  }
  if (elPhoneLabel && !hasDrift) {
    elPhoneLabel.innerText = tzDiffers ? t('clock_phone_tz_diff') : t('clock_phone_match');
  }
  if (elPhoneLabel) {
    elPhoneLabel.className = hasDrift ? "text-amber-300 font-semibold" : "text-slate-400";
  }
  const elBox = $('boxGuardTimeStatus');
  if (elBox) {
    elBox.className = hasDrift
      ? "bg-amber-500/10 px-4 py-3 rounded-2xl border border-amber-500/40 space-y-2.5 text-xs transition-colors"
      : "bg-slate-950/90 px-4 py-3 rounded-2xl border border-slate-800 space-y-2.5 text-xs transition-colors";
  }
  const elDriftRow = $('rowPhoneClockDrift');
  if (elDriftRow) elDriftRow.classList.toggle('hidden', !showDetail);
  const elBtn = $('btnToggleClockDetail');
  if (elBtn) {
    elBtn.setAttribute('aria-expanded', showDetail ? 'true' : 'false');
    elBtn.disabled = hasDrift;
    elBtn.classList.toggle('cursor-default', hasDrift);
  }
  const elIcon = $('iconClockDetail');
  if (elIcon) {
    elIcon.classList.toggle('hidden', hasDrift);
    elIcon.style.transform = showDetail ? 'rotate(180deg)' : 'rotate(0deg)';
  }
  const elTamper = $('lblClockTamperStatus');
  if (elTamper) {
    elTamper.className = hasDrift ? "text-[11px] text-amber-300 font-semibold mt-0.5 whitespace-nowrap" : "text-[11px] text-slate-400 mt-0.5 whitespace-nowrap";
    elTamper.innerText = hasDrift
      ? t('clock_mismatch')
      : (timeEngine.isChainAnchored ? t('clock_verified') : t('clock_syncing'));
  }
}

function startClockTicker() { updateClockUI(); if (!clockTickerId) clockTickerId = setInterval(updateClockUI, 1000); }
function stopClockTicker() { if (clockTickerId) { clearInterval(clockTickerId); clockTickerId = null; } }

const DEFAULT_SHIFT_RULE = { mode: 3, shift1Start: "06:00", shift2Start: "14:00", shift3Start: "22:00" };
function normalizeShiftRule(raw) {
  const r = (raw && typeof raw === 'object') ? raw : {};
  const mode = Number(r.mode) === 2 ? 2 : 3;
  const tzNum = Number(r.timezoneOffset);
  return {
    mode,
    shift1Start: typeof r.shift1Start === 'string' && r.shift1Start.includes(':') ? r.shift1Start : DEFAULT_SHIFT_RULE.shift1Start,
    shift2Start: typeof r.shift2Start === 'string' && r.shift2Start.includes(':') ? r.shift2Start : (mode === 2 ? "17:00" : DEFAULT_SHIFT_RULE.shift2Start),
    shift3Start: typeof r.shift3Start === 'string' && r.shift3Start.includes(':') ? r.shift3Start : DEFAULT_SHIFT_RULE.shift3Start,
    timezoneOffset: Number.isFinite(tzNum) ? Math.max(-12, Math.min(14, Math.round(tzNum))) : getLocalTzOffsetInt8()
  };
}
const isInMinuteRange = (m, s, e) => (s < e) ? (m >= s && m < e) : (m >= s || m < e);
function formatShiftLabel(comp, shiftIndex) {
  const sr = normalizeShiftRule(comp?.shiftRule);
  const idx = Number(shiftIndex);
  if (Number(sr.mode) === 2) {
    return idx === 1
      ? t('shift_label_2_day', { s1: sr.shift1Start, s2: sr.shift2Start })
      : t('shift_label_2_night', { s1: sr.shift1Start, s2: sr.shift2Start });
  }
  if (idx === 1) return t('shift_label_3_1', { s1: sr.shift1Start, s2: sr.shift2Start });
  if (idx === 2) return t('shift_label_3_2', { s2: sr.shift2Start, s3: sr.shift3Start });
  return t('shift_label_3_3', { s3: sr.shift3Start, s1: sr.shift1Start });
}
function detectCompanyShiftIndex(comp, dateObj = getTrueActualDate()) {
  const sr = normalizeShiftRule(comp?.shiftRule);
  const { minOfDay } = getCompanyLocalParts(comp, dateObj);
  const [s1, s2, s3] = [sr.shift1Start, sr.shift2Start, sr.shift3Start].map(timeStrToMinutes);
  if (Number(sr.mode) === 2) return isInMinuteRange(minOfDay, s1, s2) ? 1 : 2;
  if (isInMinuteRange(minOfDay, s1, s2)) return 1;
  if (isInMinuteRange(minOfDay, s2, s3)) return 2;
  return 3;
}
function detectCompanyShift(comp, dateObj = getTrueActualDate()) {
  return formatShiftLabel(comp, detectCompanyShiftIndex(comp, dateObj));
}
const DEFAULT_TAP_TARGETS = { patrolDailyTarget: 50 };
function normalizeTapTargets(raw) {
  const n = Math.round(Number(raw?.patrolDailyTarget));
  return {
    patrolDailyTarget: Number.isFinite(n) && n >= 1 && n <= 5000 ? n : DEFAULT_TAP_TARGETS.patrolDailyTarget
  };
}
function formatShortTime(timeStr) {
  const raw = String(timeStr || "").trim().replace(/\./g, ":");
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : (raw || "-");
}
function normalizeLogoUrl(url) {
  if (typeof url !== 'string') return "";
  let trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048 || /\s/.test(trimmed)) return "";
  const gdriveFile = trimmed.match(/^https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (gdriveFile) trimmed = `https://lh3.googleusercontent.com/d/${gdriveFile[1]}`;
  const gdriveOpen = trimmed.match(/^https?:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*[?&]?id=([a-zA-Z0-9_-]+)/i);
  if (gdriveOpen) trimmed = `https://lh3.googleusercontent.com/d/${gdriveOpen[1]}`;
  return isSafeLogoUrl(trimmed) ? trimmed : "";
}
function isSafeLogoUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048 || /\s/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}
function setLogoImgWithFallback(imgEl, fallbackEl, rawUrl, statusEl = null) {
  if (!imgEl) return;
  const safe = normalizeLogoUrl(rawUrl);
  if (!safe) {
    imgEl.onload = null;
    imgEl.onerror = null;
    imgEl.removeAttribute('src');
    imgEl.classList.add('hidden');
    if (fallbackEl) fallbackEl.classList.remove('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10px] text-slate-400';
      statusEl.innerText = t('logo_url_hint_default');
    }
    return;
  }
  imgEl.onload = () => {
    imgEl.classList.remove('hidden');
    if (fallbackEl) fallbackEl.classList.add('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10px] text-emerald-400';
      statusEl.innerText = t('logo_url_loaded');
    }
  };
  imgEl.onerror = () => {
    imgEl.classList.add('hidden');
    if (fallbackEl) fallbackEl.classList.remove('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10px] text-amber-400';
      statusEl.innerText = t('logo_url_error');
    }
  };
  imgEl.src = safe;
  if (imgEl.complete && imgEl.naturalWidth > 0) {
    imgEl.classList.remove('hidden');
    if (fallbackEl) fallbackEl.classList.add('hidden');
    if (statusEl) {
      statusEl.className = 'text-[10px] text-emerald-400';
      statusEl.innerText = t('logo_url_loaded');
    }
  }
}
const EVM_ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
function normalizeEvmAddress(addr) {
  const s = String(addr || '').trim();
  if (!EVM_ADDR_RE.test(s)) return '';
  try {
    return typeof ethers !== 'undefined' && ethers.getAddress ? ethers.getAddress(s.toLowerCase()) : s.toLowerCase();
  } catch (_) {
    return s.toLowerCase();
  }
}
function encodeUtf8Base64Url(str) {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function decodeUtf8Base64Url(b64u) {
  const padded = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (String(b64u || '').length % 4)) % 4);
  return base64ToUtf8(padded);
}
function buildPrivatePortalUrl(baseUrl, comp) {
  const id = String(comp?.id || '').trim().toUpperCase();
  const w = normalizeEvmAddress(comp?.adminWallet);
  if (!id || !w) return '';
  try {
    const url = new URL(baseUrl);
    url.search = '';
    url.hash = '';
    url.searchParams.set('pt', id);
    url.searchParams.set('w', w);
    const branding = {};
    if (String(comp.name || '').trim()) branding.n = String(comp.name).trim().slice(0, 100);
    if (String(comp.headerBujpName || '').trim()) branding.hn = String(comp.headerBujpName).trim().slice(0, 100);
    const hl = normalizeLogoUrl(comp.headerBujpLogoUrl);
    if (hl) branding.hl = hl;
    if (String(comp.heroCompanyName || '').trim()) branding.rn = String(comp.heroCompanyName).trim().slice(0, 100);
    const rl = normalizeLogoUrl(comp.heroCompanyLogoUrl);
    if (rl) branding.rl = rl;
    if (Object.keys(branding).length > 0) {
      url.searchParams.set('b', encodeUtf8Base64Url(JSON.stringify(branding)));
    }
    return url.toString();
  } catch (_) {
    return '';
  }
}
function parsePrivatePortalParams(searchStr) {
  try {
    const params = new URLSearchParams(searchStr || '');
    const id = String(params.get('pt') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const w = normalizeEvmAddress(params.get('w'));
    if (!id || !w) return null;
    const out = { id, adminWallet: w };
    const bRaw = params.get('b');
    if (bRaw) {
      try {
        const parsed = JSON.parse(decodeUtf8Base64Url(bRaw));
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.n === 'string' && parsed.n.trim()) out.name = parsed.n.trim().slice(0, 100);
          if (typeof parsed.hn === 'string' && parsed.hn.trim()) out.headerBujpName = parsed.hn.trim().slice(0, 100);
          const hl = normalizeLogoUrl(parsed.hl);
          if (hl) out.headerBujpLogoUrl = hl;
          if (typeof parsed.rn === 'string' && parsed.rn.trim()) out.heroCompanyName = parsed.rn.trim().slice(0, 100);
          const rl = normalizeLogoUrl(parsed.rl);
          if (rl) out.heroCompanyLogoUrl = rl;
        }
      } catch (_) {}
    }
    const idxRaw = String(params.get('idx') || '').trim();
    if (idxRaw) {
      if (/^(default|reset|off|clear)$/i.test(idxRaw)) out.resetIndexer = true;
      else {
        const idxUrl = normalizeIndexerLogsUrl(idxRaw);
        if (idxUrl) out.customIndexerUrl = idxUrl;
      }
    }
    return out;
  } catch (_) {
    return null;
  }
}
function isConnectedPlatformOwner() {
  return Boolean(
    connectedMetaMaskAddress &&
    db?.ownerWallet &&
    EVM_ADDR_RE.test(db.ownerWallet) &&
    connectedMetaMaskAddress.toLowerCase() === db.ownerWallet.toLowerCase()
  );
}
function canAccessCompanyPanel(targetAdminWallet, connectedWallet = connectedMetaMaskAddress, platformOwnerWallet = db?.ownerWallet) {
  const conn = String(connectedWallet || '').trim().toLowerCase();
  const target = String(targetAdminWallet || '').trim().toLowerCase();
  const owner = String(platformOwnerWallet || '').trim().toLowerCase();
  if (!conn || !EVM_ADDR_RE.test(conn)) return false;
  if (owner && EVM_ADDR_RE.test(owner) && conn === owner) return true;
  return Boolean(target && EVM_ADDR_RE.test(target) && conn === target);
}
function pruneForeignCompanies(companies, allowedIds) {
  const allow = new Set((allowedIds || []).map(x => String(x || '').trim()).filter(Boolean));
  const next = {};
  for (const [k, v] of Object.entries(companies || {})) {
    if (allow.has(k) || (v?.id && allow.has(v.id))) next[k] = v;
  }
  return next;
}
function saveLockedTenant(tenant) {
  const normW = normalizeEvmAddress(tenant?.adminWallet);
  lockedTenant = tenant && tenant.id && normW ? {
    id: String(tenant.id).trim().toUpperCase(),
    adminWallet: normW,
    name: String(tenant.name || '').trim(),
    headerBujpName: String(tenant.headerBujpName || '').trim(),
    headerBujpLogoUrl: normalizeLogoUrl(tenant.headerBujpLogoUrl),
    heroCompanyName: String(tenant.heroCompanyName || '').trim(),
    heroCompanyLogoUrl: normalizeLogoUrl(tenant.heroCompanyLogoUrl)
  } : null;
  try {
    lockedTenant ? localStorage.setItem(TENANT_LOCK_KEY, JSON.stringify(lockedTenant)) : localStorage.removeItem(TENANT_LOCK_KEY);
  } catch (_) {}
}
function loadLockedTenant() {
  try {
    const raw = JSON.parse(localStorage.getItem(TENANT_LOCK_KEY) || "null");
    const normW = normalizeEvmAddress(raw?.adminWallet);
    if (raw?.id && normW) return { ...raw, adminWallet: normW };
  } catch (_) {}
  return null;
}
/** Migrates a company's canonical ID across db, active session, tenant lock, and offline queue. */
function migrateCompanyIdInState(comp, newId, syncTenantLock = false) {
  const oldId = comp.id;
  if (!oldId || oldId === newId) return;
  comp.id = newId;
  db.companies[newId] = comp;
  delete db.companies[oldId];
  if (db.activeAdminCompanyId === oldId) db.activeAdminCompanyId = newId;
  if (activeGuardSession?.compId === oldId) saveGuardSession({ ...activeGuardSession, compId: newId });
  if (syncTenantLock && lockedTenant?.id === oldId) saveLockedTenant({ ...lockedTenant, id: newId });
  if (Array.isArray(db.offlineQueue)) {
    for (const q of db.offlineQueue) {
      if (q.compId === oldId) q.compId = newId;
    }
  }
}
function ensureLockedTenantCompanyInDb(tenant) {
  const normW = normalizeEvmAddress(tenant?.adminWallet);
  if (!tenant?.id || !normW) return null;
  let comp = db.companies[tenant.id] || Object.values(db.companies).find(c => c.adminWallet?.toLowerCase() === normW.toLowerCase());
  if (!comp) {
    comp = createEmptyCompany(tenant.id, tenant.name || tenant.id, normW);
    db.companies[tenant.id] = comp;
  } else if (comp.id !== tenant.id) {
    migrateCompanyIdInState(comp, tenant.id, false);
  }
  comp.adminWallet = normW;
  if (tenant.name && (!comp.name || comp.name === comp.id || comp.name.startsWith('Perusahaan '))) comp.name = tenant.name;
  if (tenant.headerBujpName && !comp.headerBujpName) comp.headerBujpName = tenant.headerBujpName;
  if (tenant.headerBujpLogoUrl && !comp.headerBujpLogoUrl) comp.headerBujpLogoUrl = tenant.headerBujpLogoUrl;
  if (tenant.heroCompanyName && !comp.heroCompanyName) comp.heroCompanyName = tenant.heroCompanyName;
  if (tenant.heroCompanyLogoUrl && !comp.heroCompanyLogoUrl) comp.heroCompanyLogoUrl = tenant.heroCompanyLogoUrl;
  if (tenant.resetIndexer) {
    delete comp.customIndexerUrl;
    delete comp.lastSyncedTotalLogs;
  } else if (tenant.customIndexerUrl && comp.customIndexerUrl !== tenant.customIndexerUrl) {
    comp.customIndexerUrl = tenant.customIndexerUrl;
    delete comp.lastSyncedTotalLogs;
  }
  return comp;
}
function enforcePrivateDeviceIsolation() {
  if (isConnectedPlatformOwner()) return false;
  const keepIds = [];
  if (activeGuardSession?.compId) keepIds.push(activeGuardSession.compId);
  if (lockedTenant?.id) keepIds.push(lockedTenant.id);
  if (connectedMetaMaskAddress && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) {
    const admComp = db.companies[db.activeAdminCompanyId];
    if (canAccessCompanyPanel(admComp.adminWallet, connectedMetaMaskAddress, db.ownerWallet)) {
      keepIds.push(admComp.id);
    }
  }
  const beforeCount = Object.keys(db.companies || {}).length;
  db.companies = pruneForeignCompanies(db.companies, keepIds);
  let mutated = Object.keys(db.companies).length !== beforeCount;
  if (db.activeAdminCompanyId && !db.companies[db.activeAdminCompanyId]) {
    db.activeAdminCompanyId = null;
    mutated = true;
  }
  return mutated;
}
async function resetPrivatePortalLock() {
  const ok = await openAppConfirm(
    t('reset_lock_title'),
    t('reset_lock_msg'),
    t('reset_lock_ok')
  );
  if (!ok) return;
  saveLockedTenant(null);
  saveGuardSession(null);
  if (!isConnectedPlatformOwner()) {
    db.companies = {};
    db.activeAdminCompanyId = null;
  }
  saveStateToStorage();
  try {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState({}, document.title, cleanUrl);
  } catch (_) {}
  if ($('guardLoginCompInput')) $('guardLoginCompInput').value = '';
  headerBrandingUnlocked = false;
  syncHeaderBrandingLockUI();
  if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
  applyBujpBrandingUI(null);
  showToast(t('toast_portal_reset'), t('toast_portal_reset_msg'), "info");
}
function getGuardPortalBaseUrl() {
  const dirPath = window.location.pathname.replace(/[^/]*$/, '');
  return `${window.location.origin}${dirPath}login.html`;
}
function copyCompanyPrivatePortalLink() {
  const comp = db.companies[db.activeAdminCompanyId];
  if (!comp?.adminWallet) return showToast(t('common_failed'), t('toast_no_admin_wallet'), "error");
  const baseUrl = getGuardPortalBaseUrl();
  const link = buildPrivatePortalUrl(baseUrl, comp);
  if (!link) return showToast(t('common_failed'), t('toast_bad_admin_wallet'), "error");
  copyToClipboard(link);
  showToast(t('toast_portal_link_copied'), t('toast_portal_link_copied_msg', { name: getCompanyDisplayName(comp) }), "success");
}
function getHeaderDisplayName(comp) {
  if (!comp) return "mysatpam.com";
  if (comp.headerCustomized) return String(comp.headerBujpName || "").trim() || "mysatpam.com";
  return String(comp.headerBujpName || comp.name || comp.id || "mysatpam.com").trim();
}
function getHeaderLogoUrl(comp) {
  return comp ? normalizeLogoUrl(comp.headerBujpLogoUrl) : "";
}
function getHeroDisplayName(comp) {
  if (!comp) return t('common_company');
  if (comp.heroCustomized) return String(comp.heroCompanyName || "").trim() || comp.id || t('common_company');
  return String(comp.heroCompanyName || comp.name || comp.id || t('common_company')).trim();
}
function getHeroLogoUrl(comp) {
  return comp ? normalizeLogoUrl(comp.heroCompanyLogoUrl) : "";
}
function applyCompanyBrandingFromChain(comp, bData) {
  if (!comp || !bData) return;
  if (bData.headerCustomized) {
    comp.headerCustomized = true;
    comp.headerBujpName = String(bData.headerName || "").trim();
    comp.headerBujpLogoUrl = normalizeLogoUrl(bData.headerLogoUrl || "");
  }
  if (bData.heroCustomized) {
    comp.heroCustomized = true;
    comp.heroCompanyName = String(bData.heroName || "").trim();
    comp.heroCompanyLogoUrl = normalizeLogoUrl(bData.heroLogoUrl || "");
    comp.name = comp.heroCompanyName;
  }
}
function validateOnChainBrandingPayload(rawName, rawLogoUrl) {
  const name = String(rawName || "").trim();
  const rawUrl = String(rawLogoUrl || "").trim();
  if (utf8ByteLength(name) > 128) return { ok: false, error: t('branding_err_name_len') };
  const logoUrl = rawUrl ? normalizeLogoUrl(rawUrl) : "";
  if (rawUrl && !logoUrl) return { ok: false, error: t('branding_err_url_bad') };
  if (utf8ByteLength(logoUrl) > 512) return { ok: false, error: t('branding_err_url_len') };
  return { ok: true, name, logoUrl };
}
async function commitBrandingChange(comp, target, name, logoUrl, actionSummary, { toastTitle, onChainMsg } = {}) {
  const isHeader = target === 'header';
  const curName = isHeader ? String(comp.headerBujpName || "").trim() : String(comp.heroCompanyName || "").trim();
  const curLogo = isHeader ? String(comp.headerBujpLogoUrl || "").trim() : String(comp.heroCompanyLogoUrl || "").trim();
  const alreadyCustom = isHeader ? Boolean(comp.headerCustomized) : Boolean(comp.heroCustomized);
  if (alreadyCustom && curName === name && curLogo === logoUrl) {
    showToast(t('common_no_changes'), t('toast_no_changes_branding'), "info");
    return false;
  }
  const txHash = await trySendOnChainTx("updateCompanyBranding", [isHeader ? 1 : 2, name, logoUrl], "0", actionSummary);
  if (!txHash) return false;
  if (isHeader) {
    comp.headerCustomized = true;
    comp.headerBujpName = name;
    comp.headerBujpLogoUrl = logoUrl;
    if ($('admHeaderLogoUrl')) $('admHeaderLogoUrl').value = logoUrl;
    if ($('admHeaderName')) $('admHeaderName').value = name;
    if (typeof updateAdminHeaderLogoPreview === 'function') updateAdminHeaderLogoPreview(logoUrl);
  } else {
    comp.heroCustomized = true;
    comp.heroCompanyName = name;
    comp.heroCompanyLogoUrl = logoUrl;
    comp.name = name;
    if ($('admHeroLogoUrl')) $('admHeroLogoUrl').value = logoUrl;
    if ($('admHeroName')) $('admHeroName').value = name;
    if (typeof updateAdminHeroLogoPreview === 'function') updateAdminHeroLogoPreview(logoUrl);
  }
  scheduleSaveState();
  applyBujpBrandingUI(comp);
  if (isViewVisible('viewAdmin') && typeof updateAdminBrandingSummary === 'function') {
    updateAdminBrandingSummary(comp);
  }
  showToast(toastTitle || t('toast_saved_onchain'), onChainMsg || t('toast_saved_onchain_msg'), "success", txHash);
  return true;
}
function getCompanyDisplayName(comp) {
  return getHeroDisplayName(comp);
}
function resolveBrandingCompany() {
  if (isViewVisible('viewAdmin') && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) {
    return db.companies[db.activeAdminCompanyId];
  }
  if (activeGuardSession && db.companies[activeGuardSession.compId]) {
    return db.companies[activeGuardSession.compId];
  }
  if (lockedTenant?.id && db.companies[lockedTenant.id]) {
    return db.companies[lockedTenant.id];
  }
  if (connectedMetaMaskAddress && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) {
    const c = db.companies[db.activeAdminCompanyId];
    if (canAccessCompanyPanel(c.adminWallet, connectedMetaMaskAddress, db.ownerWallet)) return c;
  }
  return null;
}
function applyBujpBrandingUI(explicitComp = null) {
  const comp = explicitComp !== null ? explicitComp : resolveBrandingCompany();
  // 1. HEADER WEBSITE / TOP NAVIGATION BAR (NAVBAR) — URL & Nama Independen (Tersolasi Per PT)
  const headerName = getHeaderDisplayName(comp);
  const headerLogo = getHeaderLogoUrl(comp);

  if ($('headerBujpName')) $('headerBujpName').innerText = headerName;
  setLogoImgWithFallback($('headerBujpLogoImg'), $('headerBujpLogoFallback'), headerLogo);

  // 2. HERO SECTION / COMPANY SUMMARY CARD (KARTU RINGKASAN UTAMA) — URL & Nama Independen
  const admComp = (db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) || comp;
  if ($('adminBannerName') && admComp) {
    $('adminBannerName').innerText = getHeroDisplayName(admComp);
  }
  if ($('adminBannerLogoImg')) {
    setLogoImgWithFallback($('adminBannerLogoImg'), null, getHeroLogoUrl(admComp));
  }

  // 3. PORTAL HP SEKURITI — Prioritaskan Logo Hero/Site, fallback ke Logo Header Navbar
  if ($('guardPhoneLogoImg')) {
    const guardComp = activeGuardSession ? db.companies[activeGuardSession.compId] : (lockedTenant?.id ? db.companies[lockedTenant.id] : comp);
    const gLogo = getHeroLogoUrl(guardComp) || getHeaderLogoUrl(guardComp);
    setLogoImgWithFallback($('guardPhoneLogoImg'), null, gLogo);
  }
}
let headerBrandingUnlocked = false;
function syncHeaderBrandingLockUI() {
  const unlocked = Boolean(headerBrandingUnlocked);
  if ($('headerBrandingLockedBox')) $('headerBrandingLockedBox').classList.toggle('hidden', unlocked);
  if ($('headerBrandingFieldsBox')) $('headerBrandingFieldsBox').classList.toggle('hidden', !unlocked);
  if ($('btnLockHeaderBranding')) $('btnLockHeaderBranding').classList.toggle('hidden', !unlocked);
  if ($('badgeHeaderLockState')) {
    $('badgeHeaderLockState').className = unlocked
      ? 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
      : 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35';
    $('badgeHeaderLockState').innerHTML = unlocked
      ? `<i class="fa-solid fa-lock-open mr-1"></i>${escapeHtml(t('header_badge_unlocked'))}`
      : `<i class="fa-solid fa-lock mr-1"></i>${escapeHtml(t('header_badge_locked'))}`;
  }
}
function unlockHeaderBranding() {
  const comp = db.companies[db.activeAdminCompanyId];
  if (!comp || (connectedMetaMaskAddress && !canAccessCompanyPanel(comp.adminWallet, connectedMetaMaskAddress, db.ownerWallet))) {
    showToast(t('toast_access_denied'), t('toast_header_admin_only'), "error");
    return;
  }
  headerBrandingUnlocked = true;
  syncHeaderBrandingLockUI();
  showToast(t('toast_header_edit_on'), t('toast_header_edit_on_msg'), "success");
  setTimeout(() => $('admHeaderLogoUrl')?.focus(), 50);
}
function lockHeaderBranding() {
  headerBrandingUnlocked = false;
  syncHeaderBrandingLockUI();
  showToast(t('toast_header_locked'), t('toast_header_locked_msg'), "info");
}
function getTapTargetsSummaryText(comp) {
  const targets = normalizeTapTargets(comp?.tapTargets);
  return t('tap_target_summary_fmt', { target: targets.patrolDailyTarget });
}
function getShiftSummaryText(comp) {
  const sr = normalizeShiftRule(comp?.shiftRule);
  const tz = Number.isFinite(Number(sr.timezoneOffset)) ? Number(sr.timezoneOffset) : getLocalTzOffsetInt8();
  const tzTag = formatTimezoneShortLabel(tz);
  return Number(sr.mode) === 2
    ? t('shift_summary_2', { s1: sr.shift1Start, s2: sr.shift2Start, tz: tzTag })
    : t('shift_summary_3', { s1: sr.shift1Start, s2: sr.shift2Start, s3: sr.shift3Start, tz: tzTag });
}
function setGuardPatrolFilter(mode) {
  guardPatrolListFilter = ['UNCOVERED', 'MINE', 'ALL'].includes(mode) ? mode : 'UNCOVERED';
  if (typeof refreshGuardView === 'function') refreshGuardView();
}

// =========================================================================
// 5. STATE TUNGGAL & STORAGE
// =========================================================================
function createEmptyCompany(id, name, adminWallet) {
  return {
    id, name, adminWallet,
    headerBujpName: "", headerBujpLogoUrl: "",
    heroCompanyName: "", heroCompanyLogoUrl: "",
    gasTank: 0, maxGasPriceGwei: RECOMMENDED_MAX_GAS_PRICE_GWEI, initialGuardFloat: 150,
    nfcTapCooldownSec: 600, maxOfflineAgeSec: 172800, totalLogs: 0,
    shiftRule: { mode: 2, shift1Start: "06:00", shift2Start: "17:00", shift3Start: "22:00", timezoneOffset: getLocalTzOffsetInt8() },
    tapTargets: normalizeTapTargets(null),
    recyclableSlots: { zones: [], posts: [], nfcs: [] },
    zones: [], posts: [], nfcs: [], guards: [], leaders: [], allHistoryLogs: [], guardDailyRecords: {}
  };
}

function normalizeRecyclableSlots(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const clean = arr => Array.isArray(arr)
    ? Array.from(new Set(arr.map(x => String(x || "").trim()).filter(Boolean))).slice(0, 250)
    : [];
  return { zones: clean(src.zones), posts: clean(src.posts), nfcs: clean(src.nfcs) };
}

function isSyntheticNfcId(comp, nfcId) {
  const s = String(nfcId || "").trim();
  const prefix = `${String(comp?.id || "").trim()}_NFC_`;
  return Boolean(prefix !== "_NFC_" && s.startsWith(prefix));
}

function hasEntityTapHistory(comp, kind, entityId) {
  if (!comp || !entityId) return true;
  if (Number(comp.totalLogs || 0) > 0 && !comp._archiveHydrated && (comp.allHistoryLogs || []).length === 0) {
    return true;
  }
  const logs = comp.allHistoryLogs || [];
  if (kind === 'zones') {
    if (logs.some(h => h?.zoneId && sameEntityId(h.zoneId, entityId))) return true;
  } else if (kind === 'posts') {
    if (logs.some(h => h?.postId && sameEntityId(h.postId, entityId))) return true;
  } else if (kind === 'nfcs') {
    if (logs.some(h => h?.nfcHash && sameEntityId(h.nfcHash, entityId))) return true;
    const nKey = normalizeNfcUid(entityId);
    for (const k of Object.keys(comp.guardDailyRecords || {})) {
      if (k.includes(`:${nKey}:`)) return true;
    }
    if ((db?.offlineQueue || []).some(q => sameEntityId(q?.nfcHash, entityId) || sameEntityId(q?.hwNfcHash, entityId))) return true;
  }
  return false;
}

function recordRecyclableSlot(comp, kind, entityId) {
  if (!comp || !entityId) return;
  if (kind === 'nfcs' && !isSyntheticNfcId(comp, entityId)) return;
  comp.recyclableSlots = normalizeRecyclableSlots(comp.recyclableSlots);
  const activeArr = comp[kind] || [];
  const idMatch = kind === 'nfcs'
    ? activeArr.some(x => sameEntityId(x?.hash, entityId))
    : activeArr.some(x => sameEntityId(x?.id, entityId));
  if (idMatch || hasEntityTapHistory(comp, kind, entityId)) return;
  const list = comp.recyclableSlots[kind];
  if (!list.some(x => sameEntityId(x, entityId))) {
    list.push(String(entityId).trim());
    if (list.length > 250) list.shift();
  }
}

function peekRecyclableSlot(comp, kind) {
  if (!comp?.recyclableSlots) return null;
  comp.recyclableSlots = normalizeRecyclableSlots(comp.recyclableSlots);
  const list = comp.recyclableSlots[kind] || [];
  const activeArr = comp[kind] || [];
  for (let i = 0; i < list.length; i++) {
    const cand = list[i];
    if (kind === 'nfcs' && !isSyntheticNfcId(comp, cand)) continue;
    const isActive = kind === 'nfcs'
      ? activeArr.some(x => sameEntityId(x?.hash, cand))
      : activeArr.some(x => sameEntityId(x?.id, cand));
    if (!isActive && !hasEntityTapHistory(comp, kind, cand)) return cand;
  }
  return null;
}

function consumeRecyclableSlot(comp, kind, entityId) {
  if (!comp?.recyclableSlots?.[kind] || !entityId) return;
  comp.recyclableSlots[kind] = comp.recyclableSlots[kind].filter(x => !sameEntityId(x, entityId));
}

function pruneStaleDailyRecords(comp, todayKey) {
  for (const nfc of comp.nfcs) {
    if (!nfc.dailyRecords || typeof nfc.dailyRecords !== 'object') { nfc.dailyRecords = {}; continue; }
    for (const k of Object.keys(nfc.dailyRecords)) { if (k !== todayKey) delete nfc.dailyRecords[k]; }
  }
  if (!comp.guardDailyRecords || typeof comp.guardDailyRecords !== 'object') {
    comp.guardDailyRecords = {};
  } else {
    const suffix = `:${todayKey}`;
    for (const k of Object.keys(comp.guardDailyRecords)) {
      if (!k.endsWith(suffix)) delete comp.guardDailyRecords[k];
    }
  }
}

/** Shared company object normalizer used on storage hydration and sync-code import. */
function normalizeCompanyState(c, fallbackId) {
  c.id = String(c.id || fallbackId || "").trim();
  const legacyBujpName = typeof c.bujpName === 'string' ? c.bujpName.trim() : "";
  const legacyBujpLogo = normalizeLogoUrl(c.bujpLogoUrl);
  c.headerBujpName = typeof c.headerBujpName === 'string' && c.headerBujpName.trim() ? c.headerBujpName.trim() : legacyBujpName;
  c.headerBujpLogoUrl = normalizeLogoUrl(c.headerBujpLogoUrl) || legacyBujpLogo;
  c.heroCompanyName = typeof c.heroCompanyName === 'string' ? c.heroCompanyName.trim() : "";
  c.heroCompanyLogoUrl = normalizeLogoUrl(c.heroCompanyLogoUrl);
  delete c.bujpName;
  delete c.bujpLogoUrl;
  delete c.bujpLogoDataUrl;
  c.zones = Array.isArray(c.zones) ? c.zones : [];
  c.posts = Array.isArray(c.posts) ? c.posts : [];
  c.nfcs = (c.nfcs || []).map(n => {
    const tt = Number.isFinite(Number(n.tagType)) ? Number(n.tagType) : (n.isMasterTag ? 1 : 0);
    return { ...n, tagType: tt, isPosko: tt === 2 ? n.isPosko !== false : false, dailyRecords: n.dailyRecords || {} };
  });
  c.guards = (c.guards || []).map(g => ({
    username: String(g.username || "").trim().toLowerCase(),
    name: String(g.name || "").trim(),
    role: "guard",
    dutyType: Number(g.dutyType || 0),
    currentZoneId: g.currentZoneId || "",
    currentPostId: g.currentPostId || "",
    dutyUpdatedAt: Number(g.dutyUpdatedAt || 0),
    stealthAddress: g.stealthAddress || ""
  }));
  c.leaders = (c.leaders || []).map(l => ({
    username: String(l.username || "").trim().toLowerCase(),
    name: String(l.name || "").trim(),
    role: "pimpinan",
    dutyUpdatedAt: Number(l.dutyUpdatedAt || 0),
    stealthAddress: l.stealthAddress || ""
  }));
  c.allHistoryLogs = Array.isArray(c.allHistoryLogs) ? c.allHistoryLogs : [];
  c.guardDailyRecords = (c.guardDailyRecords && typeof c.guardDailyRecords === 'object') ? c.guardDailyRecords : {};
  c.maxGasPriceGwei = Number(c.maxGasPriceGwei) || RECOMMENDED_MAX_GAS_PRICE_GWEI;
  c.initialGuardFloat = Number(c.initialGuardFloat ?? 150);
  c.nfcTapCooldownSec = Number(c.nfcTapCooldownSec ?? 600);
  c.maxOfflineAgeSec = Number(c.maxOfflineAgeSec ?? 172800);
  c.shiftRule = normalizeShiftRule(c.shiftRule);
  c.tapTargets = normalizeTapTargets(c.tapTargets);
  c.recyclableSlots = normalizeRecyclableSlots(c.recyclableSlots);
  c.totalLogs = Number(c.totalLogs || 0);
  c.lastSyncedTotalLogs = Number.isFinite(Number(c.lastSyncedTotalLogs)) ? Number(c.lastSyncedTotalLogs) : -1;
  c.archiveHasMore = Boolean(c.archiveHasMore);
  return c;
}
function loadStateFromStorage() {
  const fallback = {
    ownerWallet: "", pendingOwnerWallet: "", platformFeeBps: 200, protocolMode: 0, contractVersion: 7,
    platformFeeBalance: 0, totalPlatformRevenue: 0, totalGasTanksEscrowed: 0,
    platformRpcUrl: "",
    isOnline: navigator.onLine, offlineQueue: [], nfcCooldowns: {}, adminGasAlertDismissals: {},
    activeAdminCompanyId: null, activeAdminSelectedZoneId: null, activeAdminSelectedPostId: null,
    companies: {}
  };
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!parsed || typeof parsed.companies !== 'object') return fallback;
    for (const [k, v] of Object.entries(parsed.companies)) {
      normalizeCompanyState(v, k);
      pruneStaleDailyRecords(v, getCompanyLocalParts(v).dateKey);
    }
    return {
      ...fallback, ...parsed,
      isOnline: navigator.onLine,
      offlineQueue: Array.isArray(parsed.offlineQueue) ? parsed.offlineQueue : [],
      nfcCooldowns: (parsed.nfcCooldowns && typeof parsed.nfcCooldowns === 'object') ? parsed.nfcCooldowns : {},
      activeAdminCompanyId: parsed.activeAdminCompanyId && parsed.companies[parsed.activeAdminCompanyId] ? parsed.activeAdminCompanyId : null
    };
  } catch (_) { return fallback; }
}

const MAX_CACHED_HISTORY_LOGS = 250;
const db = loadStateFromStorage();
if (db?.platformRpcUrl) resetRpcProviderSelection();
function buildStorageSnapshot(maxLogsPerCompany) {
  const companies = {};
  for (const [k, c] of Object.entries(db.companies || {})) {
    const logs = Array.isArray(c.allHistoryLogs) ? c.allHistoryLogs : [];
    companies[k] = maxLogsPerCompany > 0
      ? { ...c, allHistoryLogs: logs.slice(0, maxLogsPerCompany) }
      : { ...c, allHistoryLogs: [] };
  }
  return { ...db, companies };
}
const writeStateToStorage = () => {
  if (pendingStorageSaveTimer) {
    clearTimeout(pendingStorageSaveTimer);
    pendingStorageSaveTimer = null;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(buildStorageSnapshot(MAX_CACHED_HISTORY_LOGS)));
  } catch (_) {
    // Jika kuota localStorage penuh, kosongkan cache riwayat lama agar data PT, NFC, Satpam & antrean offline tetap tersimpan!
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(buildStorageSnapshot(0)));
    } catch (__) {}
  }
};
const flushPendingStateSave = () => {
  if (!pendingStorageSaveTimer) return;
  writeStateToStorage();
};
const saveStateToStorage = () => writeStateToStorage();

// =========================================================================
// 4B. ARSIP LOKAL 10 TAHUN (INDEXEDDB) + BACKUP/RESTORE PORTABEL (0 GAS FEE)
// =========================================================================
const IVG_ARCHIVE_DB_NAME = "IvanGuardArchiveV7";
const IVG_ARCHIVE_STORE = "companyArchives";
let ivgArchiveDbPromise = null;

function getCompanyArchiveKey(comp) {
  const wallet = normalizeEvmAddress(comp?.adminWallet);
  if (wallet) return wallet.toLowerCase();
  return String(comp?.id || "default").trim().toLowerCase();
}

function makeHistoryLogDedupKey(e) {
  return `${e?.dateKey || ""}|${e?.time || ""}|${normalizeNfcUid(e?.nfcHash || e?.location || "")}|${e?.guard || ""}|${Number(e?.tapIntent || 0)}`;
}

const compareHistoryLogsDesc = (a, b) => (
  a.dateKey !== b.dateKey ? (b.dateKey > a.dateKey ? 1 : -1)
    : (a.time !== b.time ? (b.time > a.time ? 1 : -1) : 0)
);

function dedupAndSortHistoryLogs(existingLogs, incomingLogs) {
  const merged = new Map();
  for (const item of (existingLogs || [])) {
    if (!item || !item.dateKey) continue;
    merged.set(makeHistoryLogDedupKey(item), item);
  }
  for (const item of (incomingLogs || [])) {
    if (!item || !item.dateKey) continue;
    merged.set(makeHistoryLogDedupKey(item), item);
  }
  return Array.from(merged.values()).sort(compareHistoryLogsDesc);
}

function normalizeIndexerLogsUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s || !/^https?:\/\/.+/i.test(s) || s.includes(LEGACY_CLOUDFLARE_INDEXER_HOST)) return "";
  try {
    const u = new URL(s);
    const isLocalHost = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(isLocalHost && u.protocol === "http:")) return "";
    if (!u.pathname || u.pathname === "/") u.pathname = "/logs";
    return u.toString();
  } catch (_) {
    return "";
  }
}

function toIndexerHealthUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s || !/^https?:\/\/.+/i.test(s)) return "";
  try {
    const u = new URL(s);
    u.search = "";
    u.hash = "";
    u.pathname = u.pathname.replace(/\/logs\/?$/i, "") + "/health";
    u.pathname = u.pathname.replace(/\/{2,}/g, "/");
    return u.toString();
  } catch (_) {
    return s.replace(/\/logs(\?.*)?$/i, "/health");
  }
}

function getEffectiveIndexerUrl(comp) {
  const localUrl = normalizeIndexerLogsUrl(comp?.customIndexerUrl);
  const defUrl = normalizeIndexerLogsUrl(DEFAULT_CLOUDFLARE_INDEXER_URL);
  if (localUrl && localUrl !== defUrl) return localUrl;
  const ownerUrl = typeof db !== "undefined" ? normalizeIndexerLogsUrl(db?.platformIndexerUrl) : "";
  if (ownerUrl) return ownerUrl;
  if (localUrl) return localUrl;
  return String(DEFAULT_CLOUDFLARE_INDEXER_URL || "").trim();
}

const _DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const _archiveStatsCache = new WeakMap();
function getCompanyArchiveStats(comp) {
  const logs = Array.isArray(comp?.allHistoryLogs) ? comp.allHistoryLogs : [];
  const lastBlk = Number(comp?.archiveLastBlock || 0);
  const idxUrl = getEffectiveIndexerUrl(comp);
  const hasMore = Boolean(comp?.archiveHasMore);
  const firstItem = logs[0] || null;
  const lastItem = logs.length ? logs[logs.length - 1] : null;
  if (comp && _archiveStatsCache.has(comp)) {
    const c = _archiveStatsCache.get(comp);
    if (c.len === logs.length && c.firstRef === firstItem && c.lastRef === lastItem && c.lastBlk === lastBlk && c.idxUrl === idxUrl && c.hasMore === hasMore) {
      return c.val;
    }
  }
  let minDate = "";
  let maxDate = "";
  for (const l of logs) {
    const dk = String(l?.dateKey || "");
    if (!_DATE_KEY_RE.test(dk)) continue;
    if (!minDate || dk < minDate) minDate = dk;
    if (!maxDate || dk > maxDate) maxDate = dk;
  }
  const val = {
    count: logs.length,
    minDate,
    maxDate,
    minYear: minDate ? minDate.slice(0, 4) : "",
    maxYear: maxDate ? maxDate.slice(0, 4) : "",
    lastBlock: lastBlk,
    hasMore,
    customIndexerUrl: idxUrl
  };
  if (comp) _archiveStatsCache.set(comp, { len: logs.length, firstRef: firstItem, lastRef: lastItem, lastBlk, idxUrl, hasMore, val });
  return val;
}

function openArchiveDB() {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (ivgArchiveDbPromise) return ivgArchiveDbPromise;
  ivgArchiveDbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(IVG_ARCHIVE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(IVG_ARCHIVE_STORE)) {
          dbInst.createObjectStore(IVG_ARCHIVE_STORE, { keyPath: "companyKey" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
  return ivgArchiveDbPromise;
}

async function loadCompanyArchiveFromIDB(comp) {
  if (!comp) return { count: 0, lastBlock: 0 };
  const idb = await openArchiveDB();
  if (!idb) {
    comp._archiveHydrated = true;
    return { count: (comp.allHistoryLogs || []).length, lastBlock: Number(comp.archiveLastBlock || 0) };
  }
  const key = getCompanyArchiveKey(comp);
  return new Promise(resolve => {
    try {
      const tx = idb.transaction(IVG_ARCHIVE_STORE, "readonly");
      const req = tx.objectStore(IVG_ARCHIVE_STORE).get(key);
      req.onsuccess = () => {
        const rec = req.result;
        if (rec) {
          if (Array.isArray(rec.logs) && rec.logs.length > 0) {
            comp.allHistoryLogs = dedupAndSortHistoryLogs(rec.logs, comp.allHistoryLogs || []);
          }
          if (Number(rec.lastSyncedBlock || 0) > Number(comp.archiveLastBlock || 0)) {
            comp.archiveLastBlock = Number(rec.lastSyncedBlock || 0);
            if (Number.isFinite(Number(rec.lastSyncedTotalLogs))) {
              comp.lastSyncedTotalLogs = Number(rec.lastSyncedTotalLogs);
            }
            comp.archiveHasMore = Boolean(rec.archiveHasMore);
          } else if (Number(rec.lastSyncedBlock || 0) === Number(comp.archiveLastBlock || 0)) {
            if (comp.lastSyncedTotalLogs < 0 && Number.isFinite(Number(rec.lastSyncedTotalLogs))) {
              comp.lastSyncedTotalLogs = Number(rec.lastSyncedTotalLogs);
            }
            if (rec.archiveHasMore !== undefined && !comp.archiveHasMore) {
              comp.archiveHasMore = Boolean(rec.archiveHasMore);
            }
          }
          const normCustomUrl = typeof rec.customIndexerUrl === "string" ? normalizeIndexerLogsUrl(rec.customIndexerUrl) : "";
          if (normCustomUrl && !comp.customIndexerUrl) {
            comp.customIndexerUrl = normCustomUrl;
          }
        }
        comp._archiveHydrated = true;
        resolve({ count: (comp.allHistoryLogs || []).length, lastBlock: Number(comp.archiveLastBlock || 0) });
      };
      req.onerror = () => {
        comp._archiveHydrated = true;
        resolve({ count: (comp.allHistoryLogs || []).length, lastBlock: Number(comp.archiveLastBlock || 0) });
      };
    } catch (_) {
      comp._archiveHydrated = true;
      resolve({ count: (comp.allHistoryLogs || []).length, lastBlock: Number(comp.archiveLastBlock || 0) });
    }
  });
}

async function saveCompanyArchiveToIDB(comp) {
  if (!comp) return false;
  const idb = await openArchiveDB();
  if (!idb) return false;
  const key = getCompanyArchiveKey(comp);
  const record = {
    companyKey: key,
    companyId: comp.id,
    adminWallet: comp.adminWallet || "",
    lastSyncedBlock: Number(comp.archiveLastBlock || 0),
    lastSyncedTotalLogs: Number.isFinite(Number(comp.lastSyncedTotalLogs)) ? Number(comp.lastSyncedTotalLogs) : -1,
    archiveHasMore: Boolean(comp.archiveHasMore),
    customIndexerUrl: String(comp.customIndexerUrl || "").trim(),
    updatedAt: Date.now(),
    logs: Array.isArray(comp.allHistoryLogs) ? comp.allHistoryLogs : []
  };
  return new Promise(resolve => {
    try {
      const tx = idb.transaction(IVG_ARCHIVE_STORE, "readwrite");
      tx.objectStore(IVG_ARCHIVE_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

const scheduleSaveState = () => {
  if (pendingStorageSaveTimer) return;
  pendingStorageSaveTimer = setTimeout(() => {
    pendingStorageSaveTimer = null;
    writeStateToStorage();
  }, 120);
};
const saveGuardSession = s => {
  const role = s?.role === "pimpinan" ? "pimpinan" : "guard";
  const normalized = s ? {
    compId: String(s.compId || "").trim(),
    authCompId: String(s.authCompId || s.compId || "").trim(),
    adminWallet: normalizeEvmAddress(s.adminWallet) || "",
    username: String(s.username || "").trim().toLowerCase(),
    guardName: String(s.guardName || s.username || "").trim(),
    role,
    stealthAddress: normalizeEvmAddress(s.stealthAddress) || "",
    stealthKey: role === "pimpinan" ? "" : (typeof s.stealthKey === "string" && /^0x[0-9a-fA-F]{64}$/.test(s.stealthKey) ? s.stealthKey : "")
  } : null;
  activeGuardSession = normalized;
  const serialized = normalized ? JSON.stringify(normalized) : null;
  try { serialized ? localStorage.setItem(GUARD_SESSION_KEY, serialized) : localStorage.removeItem(GUARD_SESSION_KEY); } catch (_) {}
  try { serialized ? sessionStorage.setItem(GUARD_SESSION_KEY, serialized) : sessionStorage.removeItem(GUARD_SESSION_KEY); } catch (_) {}
};
const loadGuardSession = () => {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(GUARD_SESSION_KEY) || "null"); } catch (_) {}
  if (!raw) {
    try { raw = JSON.parse(sessionStorage.getItem(GUARD_SESSION_KEY) || "null"); } catch (_) {}
  }
  if (!raw || !raw.compId || !raw.username) return null;
  const role = raw.role === "pimpinan" ? "pimpinan" : "guard";
  // Migrasi otomatis sesi lama yang masih menyimpan `pass` menjadi `stealthKey` tanpa menyimpan password mentah
  if (raw.pass && !raw.stealthKey && role !== "pimpinan" && typeof ethers !== "undefined") {
    try {
      const w = deriveStealthWallet(raw.authCompId || raw.compId, raw.username, raw.pass);
      raw = {
        compId: String(raw.compId).trim(),
        authCompId: String(raw.authCompId || raw.compId).trim(),
        adminWallet: normalizeEvmAddress(raw.adminWallet) || "",
        username: String(raw.username).trim().toLowerCase(),
        guardName: String(raw.guardName || raw.username).trim(),
        role,
        stealthAddress: normalizeEvmAddress(raw.stealthAddress) || w.address,
        stealthKey: w.privateKey
      };
      const migrated = JSON.stringify(raw);
      try { localStorage.setItem(GUARD_SESSION_KEY, migrated); } catch (_) {}
      try { sessionStorage.setItem(GUARD_SESSION_KEY, migrated); } catch (_) {}
    } catch (_) {}
  }
  return {
    ...raw,
    compId: String(raw.compId || "").trim(),
    authCompId: String(raw.authCompId || raw.compId || "").trim(),
    adminWallet: normalizeEvmAddress(raw.adminWallet) || "",
    username: String(raw.username || "").trim().toLowerCase(),
    guardName: String(raw.guardName || raw.username || "").trim(),
    role,
    stealthAddress: normalizeEvmAddress(raw.stealthAddress) || "",
    stealthKey: role === "pimpinan" ? "" : (raw.stealthKey || "")
  };
};
function getGuardSignerFromSession(session = activeGuardSession) {
  if (!session || session.role === "pimpinan") return null;
  if (session.stealthKey && /^0x[0-9a-fA-F]{64}$/.test(session.stealthKey)) {
    return new ethers.Wallet(session.stealthKey);
  }
  return null;
}
function findActiveAccount(comp, session = activeGuardSession, guardsOnly = false) {
  if (!comp || !session) return null;
  const targetAddr = String(session.stealthAddress || "").trim().toLowerCase();
  const targetUser = String(session.username || "").trim().toLowerCase();
  const matches = g => (
    (targetAddr && String(g.stealthAddress || "").trim().toLowerCase() === targetAddr) ||
    (targetUser && String(g.username || "").trim().toLowerCase() === targetUser)
  );
  if (guardsOnly || session.role !== "pimpinan") {
    const foundGuard = (comp.guards || []).find(matches);
    if (foundGuard || guardsOnly) return foundGuard || null;
  }
  return (comp.leaders || []).find(matches) || null;
}
function findActiveGuard(comp, session = activeGuardSession) {
  if (!session || session.role === "pimpinan") return null;
  return findActiveAccount(comp, session, true);
}
function parseJsonSafe(raw, fallback) {
  const s = String(raw || "").trim();
  if (s.startsWith("{")) { try { return JSON.parse(s); } catch (_) {} }
  return fallback;
}

// =========================================================================
// 6. ENGINE TRANSAKSI ON-CHAIN & SYNC PARALEL
// =========================================================================
async function getCachedGasPrice(prov) {
  if (cachedGasPrice && cachedGasPrice > 0n && (Date.now() - cachedGasPriceAt) < GAS_PRICE_CACHE_TTL_MS) return cachedGasPrice;
  if (gasPricePromise) return gasPricePromise;
  gasPricePromise = (async () => {
    try {
      const hexGp = await withTimeout(prov.send("eth_gasPrice", []), 5000, "GasPrice Timeout");
      if (hexGp) {
        const parsed = BigInt(hexGp);
        if (parsed > 0n) {
          cachedGasPrice = parsed;
          cachedGasPriceAt = Date.now();
          return cachedGasPrice;
        }
      }
    } catch (_) {}
    return cachedGasPrice || SHIDO_FALLBACK_GAS_PRICE_WEI;
  })();
  try { return await gasPricePromise; } finally { gasPricePromise = null; }
}

/** Executes a stealth wallet transaction action with automatic multi-RPC failover on network errors. */
async function withStealthRpcFailover(stealthSigner, runFn) {
  const rpcCount = Math.max(1, getEffectiveShidoRpcUrls().length);
  let activeProv = await ensureWorkingRpcProvider(false);
  for (let attempt = 0; attempt < rpcCount; attempt++) {
    try {
      return await runFn(activeProv, stealthSigner.connect(activeProv));
    } catch (e) {
      const isNet = isNetworkChainError(e);
      if (isNet) cachedGasPrice = null;
      if (isNet && attempt + 1 < rpcCount) {
        activeProv = await ensureWorkingRpcProvider(true);
        continue;
      }
      throw e;
    }
  }
  return null;
}

function parseChainIdNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === 'bigint') return Number(raw);
  const s = String(raw || '').trim();
  if (!s) return NaN;
  const tail = s.includes(':') ? s.split(':').pop().trim() : s;
  if (/^0x[0-9a-f]+$/i.test(tail)) return parseInt(tail, 16);
  if (/^\d+$/.test(tail)) return parseInt(tail, 10);
  return NaN;
}

const isShidoChainId = raw => parseChainIdNumber(raw) === SHIDO_CHAIN_ID_NUM;

async function readProviderChainId(provider) {
  if (provider?.request) {
    try {
      const cid = await provider.request({ method: 'eth_chainId' });
      if (cid !== undefined && cid !== null && cid !== '') return cid;
    } catch (_) {}
  }
  return provider?.chainId ?? '';
}

async function ensureProviderOnShidoChain(provider) {
  if (!provider?.request) return true;
  const curCid = await readProviderChainId(provider);
  if (curCid !== '' && isShidoChainId(curCid)) return true;
  try {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: SHIDO_CHAIN_ID_HEX }] });
  } catch (swErr) {
    if (swErr?.code === 4902 || /unrecognized chain|not approved|4902/i.test(String(swErr?.message || ""))) {
      try {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: SHIDO_CHAIN_ID_HEX,
            chainName: 'Shido Network',
            nativeCurrency: { name: 'Shido', symbol: 'SHIDO', decimals: 18 },
            rpcUrls: [getEffectiveShidoRpcUrls()[0]],
            blockExplorerUrls: [SHIDO_EXPLORER_URL]
          }]
        });
        await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: SHIDO_CHAIN_ID_HEX }] }).catch(() => {});
      } catch (_) {
        return false;
      }
    } else {
      return false;
    }
  }
  const afterCid = await readProviderChainId(provider);
  return afterCid === '' || isShidoChainId(afterCid);
}

/** Ensures a connected wallet signer on Shido Chain (chainId 9008), prompting or alerting if missing or on wrong network. */
async function ensureConnectedShidoSigner({ openModal = false, missingTitleKey = 'tx_wallet_required_title', missingMsgKey = 'tx_wallet_required_msg', missingType = 'warning' } = {}) {
  const activeProv = getActiveEthereumProvider();
  if (!browserSigner && activeProv) await connectWithProvider(activeProv, { silent: true });
  if (!browserSigner || !connectedMetaMaskAddress) {
    if (openModal) openConnectWalletModal();
    showToast(t(missingTitleKey), t(missingMsgKey), missingType);
    return null;
  }
  if (activeProv?.request) {
    const cid = await readProviderChainId(activeProv);
    if (cid !== '' && !isShidoChainId(cid)) {
      const switched = await ensureProviderOnShidoChain(activeProv);
      if (!switched) {
        updateWalletNetworkDot('red', t('wallet_net_wrong'));
        showToast(t('tx_wrong_net_title'), t('tx_wrong_net_msg'), "error");
        return null;
      }
      browserProvider = new ethers.BrowserProvider(activeProv);
      browserSigner = await browserProvider.getSigner();
      updateWalletNetworkDot('green', t('wallet_net_connected', { wallet: activeWalletLabel }));
    }
  }
  return browserSigner;
}
/** Sends a stealth transaction using EIP-1559 0-tip (paying exact block.baseFeePerGas, ~11.1% cheaper on Shido) with legacy type-0 fallback. */
async function sendStealthContractCallMinFee(contract, methodName, args, gasPrice) {
  try {
    return await withTimeout(
      contract[methodName](...args, { type: 2, maxPriorityFeePerGas: 0n, maxFeePerGas: gasPrice }),
      TX_SEND_TIMEOUT_MS,
      "Send Timeout"
    );
  } catch (err) {
    const msg = String(err?.info?.error?.message || err?.shortMessage || err?.message || "");
    if (/eip-?1559|type\s*2|maxFeePerGas|unsupported transaction type/i.test(msg)) {
      return await withTimeout(contract[methodName](...args, { type: 0, gasPrice }), TX_SEND_TIMEOUT_MS, "Send Timeout");
    }
    throw err;
  }
}

function reportFailedOnChainTx(methodName, err, isNet = false) {
  const msg = formatContractError(err);
  recordTxHistory(methodName, t('tx_fail_prefix', { msg: msg.slice(0, 140) }), null, isNet ? t('tx_fail_net', { url: SHIDO_RPC_URL }) : t('tx_fail_contract'));
  showToast(t('tx_failed_title', { method: methodName }), msg, "error");
}

async function sendOnChainTxDetailed(methodName, args = [], valueInShido = "0", summary = "", stealthSigner = null, silentError = false) {
  try {
    if (stealthSigner) {
      const res = await withStealthRpcFailover(stealthSigner, async (activeProv, signer) => {
        const addrLow = signer.address.toLowerCase();
        const cachedBal = guardBalanceCache.get(addrLow);
        const skipBalRpc = Boolean(cachedBal && (Date.now() - cachedBal.at) < GUARD_BAL_CACHE_TTL_MS && cachedBal.shido > 0.1);
        const [bal, gasPrice] = await Promise.all([
          skipBalRpc ? Promise.resolve(1n) : withTimeout(activeProv.getBalance(signer.address), 6000, "Balance Timeout"),
          getCachedGasPrice(activeProv)
        ]);
        if (!skipBalRpc) {
          guardBalanceCache.set(addrLow, { shido: Number(ethers.formatEther(bal)), at: Date.now() });
        }
        if (bal === 0n) {
          showToast(t('tx_stealth_empty_title'), t('tx_stealth_empty_msg'), "warning");
          recordTxHistory(methodName, `${summary} (0 SHIDO)`, null, t('tx_waiting_gas_label'));
          return { txHash: null, isNetworkError: true };
        }
        const contract = getContract(signer);
        const tx = await sendStealthContractCallMinFee(contract, methodName, args, gasPrice);
        showToast(t('tx_stealth_sending', { method: methodName }), `${summary}\n${t('tx_waiting_block')}`, "info", tx.hash);
        const rec = await withTimeout(tx.wait(1), TX_WAIT_TIMEOUT_MS, "Confirmation Timeout");
        if (!rec || rec.status === 0) throw new Error(t('tx_reverted_err'));
        guardBalanceCache.delete(addrLow);
        let refundSummarySuffix = "";
        if (
          methodName === 'submitPatrolOnline' ||
          methodName === 'submitOfflineBatchPatrol' ||
          methodName === 'submitPatrolPhysicalV7' ||
          methodName === 'submitPatrolBatchV7'
        ) {
          try {
            const paidWei = BigInt(rec.gasUsed || 0) * BigInt(rec.gasPrice || rec.effectiveGasPrice || gasPrice || 0);
            let refundedWei = 0n;
            const contractLow = SHIDOGUARD_CONTRACT_ADDRESS.toLowerCase();
            for (const log of (rec.logs || [])) {
              if (String(log.address || '').toLowerCase() !== contractLow) continue;
              try {
                const parsed = abiInterface.parseLog(log);
                if (parsed?.name === 'PatrolGasRefunded') {
                  refundedWei += BigInt(parsed.args?.gasRefunded ?? parsed.args?.[2] ?? 0n);
                }
              } catch (_) {}
            }
            if (paidWei > 0n) {
              const paidStr = Number(ethers.formatEther(paidWei)).toFixed(5);
              const refStr = Number(ethers.formatEther(refundedWei)).toFixed(5);
              const diffWei = refundedWei - paidWei;
              const diffSign = diffWei >= 0n ? '+' : '';
              const diffStr = `${diffSign}${Number(ethers.formatEther(diffWei)).toFixed(5)}`;
              refundSummarySuffix = ` · Gas: ${paidStr} | Refund: ${refStr} (${diffStr} SHIDO)`;
              if (refundedWei === 0n) {
                showToast(t('guard_gas_alert_tank_empty_title', { tank: '0' }), t('guard_gas_no_refund_tx_msg'), "warning");
              } else if (refundedWei * 100n < paidWei * 85n) {
                showToast(t('guard_gas_capped_refund_tx_title'), t('guard_gas_capped_refund_tx_msg', { paid: paidStr, ref: refStr }), "warning");
              }
            }
          } catch (_) {}
        }
        recordTxHistory(methodName, `${summary}${refundSummarySuffix}`, rec.hash, t('tx_mode_stealth'));
        return { txHash: rec.hash, isNetworkError: false };
      });
      return res || { txHash: null, isNetworkError: true };
    }

    const signer = await ensureConnectedShidoSigner();
    if (!signer) return { txHash: null, isNetworkError: false };
    const contract = getContract(signer);
    const numVal = parseFloat(valueInShido) || 0;
    const tx = numVal > 0
      ? await contract[methodName](...args, { value: ethers.parseEther(String(numVal)) })
      : await contract[methodName](...args);
    showToast(t('tx_sent_title'), `${summary}\n${t('tx_waiting_block')}`, "info", tx.hash);
    const rec = await withTimeout(tx.wait(1), TX_WAIT_TIMEOUT_MS, "Confirmation Timeout");
    if (!rec || rec.status === 0) throw new Error(t('tx_reverted_err'));
    recordTxHistory(methodName, summary, rec.hash, t('tx_mode_wallet', { wallet: activeWalletLabel || "Wallet" }));
    return { txHash: rec.hash, isNetworkError: false };
  } catch (err) {
    const isNet = isNetworkChainError(err);
    const errorName = parseContractErrorName(err);
    if (!silentError) reportFailedOnChainTx(methodName, err, isNet);
    return { txHash: null, isNetworkError: isNet, errorName, errObj: err, methodUsed: methodName };
  }
}

async function trySendOnChainTx(methodName, args = [], valueInShido = "0", summary = "", stealthSigner = null) {
  const res = await sendOnChainTxDetailed(methodName, args, valueInShido, summary, stealthSigner);
  return res.txHash;
}

async function acceptPlatformOwnershipTx() {
  const txHash = await trySendOnChainTx("acceptPlatformOwnership", [], "0", t('owner_accept_tx'));
  if (txHash) {
    db.ownerWallet = connectedMetaMaskAddress;
    db.pendingOwnerWallet = "";
    scheduleSaveState();
    updatePendingOwnerBanner();
    setShortcutVisibility(true);
    switchMode('owner');
    showToast(t('owner_accept_ok_title'), t('owner_accept_ok_msg'), "success", txHash);
  }
}

const _adminVaultKeyCache = new Map();
function getAdminVaultStorageKey(adminWallet) {
  const w = normalizeEvmAddress(adminWallet);
  return w ? `${STORAGE_KEY}_ADMIN_VAULT_${w.toLowerCase()}` : null;
}
function loadAdminVaultMap(adminWallet) {
  const key = getAdminVaultStorageKey(adminWallet);
  if (!key) return {};
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (_) { return {}; }
}
function hasSavedAdminVaultEntry(adminWallet, username) {
  const map = loadAdminVaultMap(adminWallet);
  return Boolean(map[String(username || "").trim().toLowerCase()]);
}
async function getOrCreateAdminVaultAesKey(adminWallet) {
  const norm = normalizeEvmAddress(adminWallet);
  if (!norm || !browserSigner || !window.crypto?.subtle) return null;
  const cached = _adminVaultKeyCache.get(norm.toLowerCase());
  if (cached) return cached;
  const msg = `IvanGuard V7 Admin Withdraw Key Vault (${SHIDOGUARD_CONTRACT_ADDRESS}): ${norm.toLowerCase()}`;
  const sig = await browserSigner.signMessage(msg);
  const hashBuf = await window.crypto.subtle.digest("SHA-256", _utf8Encoder.encode(sig));
  const aesKey = await window.crypto.subtle.importKey("raw", hashBuf, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  _adminVaultKeyCache.set(norm.toLowerCase(), aesKey);
  return aesKey;
}
async function saveGuardKeyToAdminVault(adminWallet, username, privateKeyHex) {
  const storageKey = getAdminVaultStorageKey(adminWallet);
  if (!storageKey || !privateKeyHex) return false;
  const aesKey = await getOrCreateAdminVaultAesKey(adminWallet);
  if (!aesKey) return false;
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encBuf = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, _utf8Encoder.encode(privateKeyHex));
  const toB64 = u8 => btoa(String.fromCharCode(...u8));
  const map = loadAdminVaultMap(adminWallet);
  map[String(username || "").trim().toLowerCase()] = {
    iv: toB64(iv),
    ct: toB64(new Uint8Array(encBuf))
  };
  localStorage.setItem(storageKey, JSON.stringify(map));
  return true;
}
async function unlockGuardKeyFromAdminVault(adminWallet, username, expectedAddr = "") {
  const map = loadAdminVaultMap(adminWallet);
  const entry = map[String(username || "").trim().toLowerCase()];
  if (!entry?.iv || !entry?.ct) return null;
  const aesKey = await getOrCreateAdminVaultAesKey(adminWallet);
  if (!aesKey) return null;
  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const decBuf = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(entry.iv) }, aesKey, fromB64(entry.ct));
  const pk = _utf8Decoder.decode(decBuf);
  const wallet = new ethers.Wallet(pk);
  if (expectedAddr && wallet.address.toLowerCase() !== String(expectedAddr).trim().toLowerCase()) return null;
  return wallet;
}
function deriveStealthWalletForAccount(comp, username, password, expectedAddress = "") {
  const user = String(username || "").trim().toLowerCase();
  const pass = String(password || "").trim();
  if (!user || !pass) return null;
  const exp = String(expectedAddress || "").trim().toLowerCase();
  const candidates = [];
  if (comp?.id) candidates.push(comp.id);
  if (comp?.authCompId && !candidates.includes(comp.authCompId)) candidates.push(comp.authCompId);
  if (comp?.adminWallet && EVM_ADDR_RE.test(comp.adminWallet)) {
    const fb = `PT_${comp.adminWallet.slice(2, 8).toUpperCase()}`;
    if (!candidates.includes(fb)) candidates.push(fb);
  }
  for (const cid of candidates) {
    try {
      const w = deriveStealthWallet(cid, user, pass);
      if (!exp || w.address.toLowerCase() === exp) return w;
    } catch (_) {}
  }
  return null;
}
async function sendStealthNativeWithdrawal({ stealthWallet, toAddress, amountWei = null, sweepMax = false, summary = "" }) {
  if (!stealthWallet) throw new Error("Missing stealth wallet");
  if (!ethers.isAddress(toAddress)) throw new Error("Invalid destination address");
  const res = await withStealthRpcFailover(stealthWallet, async (activeProv, signer) => {
    const [balWei, rawGasPrice] = await Promise.all([
      withTimeout(activeProv.getBalance(signer.address), 6000, "Balance Timeout"),
      getCachedGasPrice(activeProv)
    ]);
    const gasPrice = rawGasPrice > 0n ? rawGasPrice : SHIDO_FALLBACK_GAS_PRICE_WEI;
    const gasLimit = 21000n;
    const feeWei = gasLimit * gasPrice;
    const maxWei = balWei > feeWei ? (balWei - feeWei) : 0n;
    if (maxWei <= 0n) {
      return { txHash: null, errorCode: "LOW_BALANCE", balWei, maxWei: 0n };
    }
    const sendWei = sweepMax ? maxWei : BigInt(amountWei || 0n);
    if (sendWei <= 0n || sendWei > maxWei) {
      return { txHash: null, errorCode: "INVALID_AMOUNT", balWei, maxWei };
    }
    let tx;
    try {
      tx = await withTimeout(
        signer.sendTransaction({ to: toAddress, value: sendWei, gasLimit, type: 2, maxPriorityFeePerGas: 0n, maxFeePerGas: gasPrice }),
        TX_SEND_TIMEOUT_MS,
        "Send Timeout"
      );
    } catch (e1559) {
      const em = String(e1559?.info?.error?.message || e1559?.shortMessage || e1559?.message || "");
      if (!/eip-?1559|type\s*2|maxFeePerGas|unsupported transaction type/i.test(em)) throw e1559;
      tx = await withTimeout(
        signer.sendTransaction({ to: toAddress, value: sendWei, gasLimit, type: 0, gasPrice }),
        TX_SEND_TIMEOUT_MS,
        "Send Timeout"
      );
    }
    const rec = await withTimeout(tx.wait(1), TX_WAIT_TIMEOUT_MS, "Confirmation Timeout");
    if (!rec || rec.status === 0) throw new Error(t('tx_reverted_err'));
    recordTxHistory("withdrawGuardBalance", summary || `${signer.address} -> ${toAddress}`, rec.hash, t('wd_tx_mode'));
    return { txHash: rec.hash, sentWei: sendWei, errorCode: null };
  });
  return res || { txHash: null, errorCode: "NETWORK_ERROR" };
}

function applyCompanyHeaderFromChain(comp, cData) {
  if (cData.name) comp.name = cData.name;
  comp.gasTank = Number(ethers.formatEther(cData.gasTankBalance));
  comp.maxGasPriceGwei = Number(ethers.formatUnits(cData.maxGasPriceRefund, "gwei"));
  comp.initialGuardFloat = Number(ethers.formatEther(cData.initialGuardFloat));
  comp.nfcTapCooldownSec = Number(cData.nfcTapCooldownSec ?? 600);
  comp.maxOfflineAgeSec = Number(cData.maxOfflineAgeSec ?? 172800);
  if (cData.totalLogs !== undefined && cData.totalLogs !== null) {
    comp.totalLogs = Number(cData.totalLogs);
  }
  if (Number(cData.shiftRule?.shiftMode) >= 2) {
    comp.shiftRule = {
      mode: Number(cData.shiftRule.shiftMode),
      shift1Start: minutesToTimeStr(cData.shiftRule.shift1Start),
      shift2Start: minutesToTimeStr(cData.shiftRule.shift2Start),
      shift3Start: minutesToTimeStr(cData.shiftRule.shift3Start),
      timezoneOffset: Number(cData.shiftRule.timezoneOffset)
    };
  }
}

function applyCompanySnapshotV6(comp, snap) {
  if (!comp || !snap?.company?.isRegistered) return false;
  if (comp._appliedSnapRef === snap) return true;
  Object.defineProperty(comp, '_appliedSnapRef', { value: snap, writable: true, configurable: true, enumerable: false });
  applyCompanyHeaderFromChain(comp, snap.company);
  const isEventFallback = Boolean(snap._reconstructedFromEvents);
  if (!isEventFallback || snap._brandingComplete || snap.headerBranding?.customized || snap.heroBranding?.customized) {
    applyCompanyBrandingFromChain(comp, {
      headerName: String(snap.headerBranding?.name || ""),
      headerLogoUrl: String(snap.headerBranding?.logoUrl || ""),
      headerCustomized: Boolean(snap.headerBranding?.customized),
      heroName: String(snap.heroBranding?.name || ""),
      heroLogoUrl: String(snap.heroBranding?.logoUrl || ""),
      heroCustomized: Boolean(snap.heroBranding?.customized)
    });
  }

  const oldZoneMap = new Map((comp.zones || []).map(z => [toBytes32(z.id), z]));
  const nextZones = [];
  const zoneByHash = new Map();
  for (const z of (snap.zones || [])) {
    if (!z?.isActive) continue;
    const key = String(z.zoneId).toLowerCase();
    const ex = oldZoneMap.get(key);
    const item = ex ? { ...ex, name: (isEventFallback && z.zoneName.startsWith("Wilayah 0x") && ex.name) ? ex.name : (z.zoneName || ex.name) } : { id: z.zoneId, name: z.zoneName || "Wilayah" };
    zoneByHash.set(key, item);
    nextZones.push(item);
  }
  if (!isEventFallback || snap._zonesComplete || nextZones.length > 0 || (comp.zones || []).length === 0) {
    comp.zones = nextZones;
  } else {
    for (const z of comp.zones) zoneByHash.set(toBytes32(z.id), z);
  }

  const oldPostMap = new Map((comp.posts || []).map(p => [toBytes32(p.id), p]));
  const nextPosts = [];
  const postByHash = new Map();
  for (const p of (snap.posts || [])) {
    if (!p?.isActive) continue;
    const key = String(p.postId).toLowerCase();
    const z = zoneByHash.get(String(p.zoneId).toLowerCase());
    if (!z) continue;
    const ex = oldPostMap.get(key);
    const item = ex ? { ...ex, zoneId: z.id, name: (isEventFallback && p.postName.startsWith("Pos 0x") && ex.name) ? ex.name : (p.postName || ex.name) } : { id: p.postId, zoneId: z.id, name: p.postName || "Pos" };
    postByHash.set(key, item);
    nextPosts.push(item);
  }
  if (!isEventFallback || snap._postsComplete || nextPosts.length > 0 || (comp.posts || []).length === 0) {
    comp.posts = nextPosts;
  } else {
    for (const p of comp.posts) postByHash.set(toBytes32(p.id), p);
  }

  const oldNfcMap = new Map((comp.nfcs || []).map(n => [toBytes32(n.hash), n]));
  const nextNfcs = [];
  for (const n of (snap.nfcs || [])) {
    if (!n?.isActive) continue;
    const key = String(n.nfcHash).toLowerCase();
    const z = zoneByHash.get(String(n.zoneId).toLowerCase());
    const p = postByHash.get(String(n.postId).toLowerCase());
    if (!z || !p) continue;
    const meta = parseJsonSafe(n.nfcName, null);
    const uid = normalizeNfcUid(meta?.uid || n.nfcHash);
    const parsedName = String(meta?.name || n.nfcName || `NFC ${key.slice(0, 6)}`).trim();
    const ex = oldNfcMap.get(key);
    const name = (isEventFallback && parsedName.startsWith("NFC 0x") && ex?.name) ? ex.name : parsedName;
    const tagType = Number(n.tagType ?? 1);
    const isPosko = tagType === 2 ? meta?.isPosko !== false : false;
    const healedExHash = ex ? normalizeNfcUid(ex.hash) : uid;
    nextNfcs.push(ex
      ? { ...ex, hash: healedExHash, zoneId: z.id, postId: p.id, name, tagType, isPosko, defaultTapNote: n.defaultTapNote || ex.defaultTapNote }
      : { hash: uid, zoneId: z.id, postId: p.id, name, defaultTapNote: n.defaultTapNote || t('hier_nfc_default_note_short'), tagType, isPosko, dailyRecords: {} }
    );
  }
  if (!isEventFallback || snap._nfcsComplete || nextNfcs.length > 0 || (comp.nfcs || []).length === 0) {
    comp.nfcs = nextNfcs;
  }

  const nextGuards = [];
  const nextLeaders = [];
  const gHashes = snap.guardHashes || [];
  const gList = snap.guards || [];
  for (let i = 0; i < gList.length; i++) {
    const g = gList[i];
    if (!g?.isActive) continue;
    const key = String(gHashes[i] || "").toLowerCase();
    const meta = parseJsonSafe(g.profile, null);
    const username = String(meta?.username || `u_${key.slice(2, 8)}`).trim().toLowerCase();
    const name = String(meta?.name || g.profile || "Sekuriti").trim();
    const role = meta?.role === "pimpinan" ? "pimpinan" : "guard";
    const normalizedMetaCompId = meta?.compId ? String(meta.compId).trim().toUpperCase() : "";
    if (normalizedMetaCompId && String(comp.id).startsWith("PT_") && normalizedMetaCompId !== comp.id && !db.companies[normalizedMetaCompId]) {
      migrateCompanyIdInState(comp, normalizedMetaCompId, true);
    }
    if (role === "pimpinan") {
      nextLeaders.push({
        username,
        name,
        role: "pimpinan",
        dutyUpdatedAt: Number(g.dutyUpdatedAt || 0),
        stealthAddress: g.activeWallet
      });
    } else {
      nextGuards.push({
        username,
        name,
        role: "guard",
        dutyType: Number(g.dutyType || 0),
        currentZoneId: zoneByHash.get(String(g.currentZoneId).toLowerCase())?.id || "",
        currentPostId: postByHash.get(String(g.currentPostId).toLowerCase())?.id || "",
        dutyUpdatedAt: Number(g.dutyUpdatedAt || 0),
        stealthAddress: g.activeWallet
      });
    }
  }
  const seenLeaderUsers = new Set(nextLeaders.map(l => l.username));
  const lHashes = snap.leaderHashes || [];
  const lList = snap.leaders || [];
  for (let i = 0; i < lList.length; i++) {
    const l = lList[i];
    if (!l?.isActive) continue;
    const key = String(lHashes[i] || "").toLowerCase();
    const meta = parseJsonSafe(l.profile, null);
    const username = String(meta?.username || `p_${key.slice(2, 8)}`).trim().toLowerCase();
    const name = String(meta?.name || l.profile || "Pimpinan").trim();
    if (seenLeaderUsers.has(username)) continue;
    seenLeaderUsers.add(username);
    nextLeaders.push({
      username,
      name,
      role: "pimpinan",
      dutyUpdatedAt: Number(l.createdAt || 0),
      stealthAddress: l.activeWallet
    });
  }
  if (!isEventFallback || snap._guardsComplete || nextGuards.length > 0 || (comp.guards || []).length === 0) {
    comp.guards = nextGuards;
  }
  if (!isEventFallback || snap._leadersComplete || nextLeaders.length > 0 || (comp.leaders || []).length === 0) {
    comp.leaders = nextLeaders;
  }
  const canVerifyDeactivation = !isEventFallback || (Boolean(snap._guardsComplete) && Boolean(snap._leadersComplete));
  if (activeGuardSession && (activeGuardSession.compId === comp.id || (comp.adminWallet && activeGuardSession.adminWallet?.toLowerCase() === comp.adminWallet.toLowerCase()))) {
    const matched = findActiveAccount(comp, activeGuardSession);
    if (matched) {
      const matchedRole = matched.role === "pimpinan" ? "pimpinan" : "guard";
      const needsUpdate =
        activeGuardSession.compId !== comp.id ||
        activeGuardSession.username !== matched.username ||
        activeGuardSession.guardName !== matched.name ||
        activeGuardSession.role !== matchedRole ||
        !activeGuardSession.adminWallet;
      if (needsUpdate) {
        saveGuardSession({
          ...activeGuardSession,
          compId: comp.id,
          adminWallet: comp.adminWallet || activeGuardSession.adminWallet,
          username: matched.username,
          guardName: matched.name || activeGuardSession.guardName,
          role: matchedRole,
          stealthAddress: matched.stealthAddress || activeGuardSession.stealthAddress
        });
      }
    } else if (canVerifyDeactivation && (gList.length > 0 || lList.length > 0 || Number(snap.company.totalGuards || 0) === 0)) {
      // Akun benar-benar dinonaktifkan oleh Admin di Blockchain
      if (typeof guardLogout === 'function') guardLogout();
      else logoutPimpinanAccount();
      showToast(t('guard_deactivated_title'), t('guard_deactivated_msg'), "warning");
    }
  }
  return true;
}

function applyTodayTapsV6(comp, taps, todayKey) {
  if (!comp || !Array.isArray(taps)) return 0;
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  const nfcByHash = new Map((comp.nfcs || []).map(n => [toBytes32(n.hash), n]));
  const guardByTag20 = new Map((comp.guards || []).map(g => [toBytes32(g.username).slice(0, 42).toLowerCase(), g]));
  const exactNoteMap = new Map();
  const latestNoteMap = new Map();
  for (const h of (comp.allHistoryLogs || [])) {
    if (h?.dateKey !== todayKey || !h?.nfcHash || !h?.note) continue;
    const hBytes = toBytes32(h.nfcHash);
    const stKey = `${hBytes}|${h.status || ""}`;
    const exKey = `${stKey}|${h.time || ""}`;
    if (!exactNoteMap.has(exKey)) exactNoteMap.set(exKey, h.note);
    if (!latestNoteMap.has(stKey)) latestNoteMap.set(stKey, h.note);
  }
  const tappedTodaySet = new Set();
  let count = 0;
  for (const st of taps) {
    const nH = String(st.nfcHash || "").toLowerCase();
    const nfc = nfcByHash.get(nH);
    if (!nfc || !Number(st.lastTapTime)) continue;
    tappedTodaySet.add(nH);
    const tapParts = getCompanyLocalParts(comp, new Date(Number(st.lastTapTime) * 1000));
    const mg = guardByTag20.get(String(st.lastGuardTag || "").toLowerCase());
    const status = st.isPhysicallyTapped ? "TAPPED" : "UNTAPPED";
    const stKey = `${nH}|${status}`;
    const logNote = exactNoteMap.get(`${stKey}|${tapParts.timeStr}`) || latestNoteMap.get(stKey) || "";
    const resolvedNote = logNote || (st.isPhysicallyTapped ? (nfc.defaultTapNote || "-") : t('untapped_onchain_note'));
    const rec = {
      status,
      guardName: mg ? `${mg.name} (${mg.username})` : t('verified_onchain_label'),
      time: tapParts.timeStr,
      dateKey: todayKey,
      shift: formatShiftLabel(comp, st.shiftIndex),
      note: resolvedNote
    };
    nfc.dailyRecords[todayKey] = rec;
    if (mg) comp.guardDailyRecords[guardDailyKey(mg.username, nfc.hash, todayKey)] = rec;
    count++;
  }
  for (const nfc of (comp.nfcs || [])) {
    if (!tappedTodaySet.has(toBytes32(nfc.hash))) delete nfc.dailyRecords[todayKey];
  }
  return count;
}

/** Fallback: rebuilds today's NFC & guard daily records from PatrolRecorded history logs when getCompanyTodayTaps fails. */
function reconstructTodayTapsFromHistory(comp, todayKey) {
  if (!comp || !todayKey) return 0;
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  const nfcByHash = new Map((comp.nfcs || []).map(n => [toBytes32(n.hash), n]));
  const seenNfcs = new Set();
  const seenGuardNfcs = new Set();
  let count = 0;

  for (const h of (comp.allHistoryLogs || [])) {
    if (!h || h.dateKey !== todayKey || !h.nfcHash) continue;
    const nH = toBytes32(h.nfcHash);
    const nfc = nfcByHash.get(nH);
    if (!nfc) continue;
    const status = h.status === "TAPPED" ? "TAPPED" : "UNTAPPED";
    const rec = {
      status,
      guardName: h.guard || t('verified_onchain_label'),
      time: h.time || "-",
      dateKey: todayKey,
      shift: h.shift || "-",
      note: h.note || (status === "TAPPED" ? (nfc.defaultTapNote || "-") : t('untapped_onchain_note'))
    };
    if (!seenNfcs.has(nH)) {
      seenNfcs.add(nH);
      nfc.dailyRecords[todayKey] = rec;
      count++;
    }
    const gMatch = String(h.guard || "").match(/\(([^)]+)\)/);
    const gUser = (gMatch ? gMatch[1] : "").trim().toLowerCase();
    if (gUser && !gUser.startsWith("0x")) {
      const gKey = guardDailyKey(gUser, nfc.hash, todayKey);
      if (!seenGuardNfcs.has(gKey)) {
        seenGuardNfcs.add(gKey);
        comp.guardDailyRecords[gKey] = rec;
      }
    }
  }
  for (const nfc of (comp.nfcs || [])) {
    if (!seenNfcs.has(toBytes32(nfc.hash))) delete nfc.dailyRecords[todayKey];
  }
  return count;
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    return await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchExplorerContractLogs(readContract, topic0, topic1, options = {}) {
  if (!topic0) return null;
  const addr = SHIDOGUARD_CONTRACT_ADDRESS;
  const startFromBlock = Math.max(0, Number(options?.fromBlock || 0));
  const maxWindows = Math.max(1, Number(options?.maxWindows || 1));
  const customIndexer = String(options?.customIndexerUrl || "").trim();
  const parseNumField = v => {
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    const s = String(v || "").trim();
    if (!s) return 0;
    return /^0x/i.test(s) ? parseInt(s, 16) : Number(s);
  };
  const parseLogRow = raw => {
    if (raw.address && String(raw.address).toLowerCase() !== addr.toLowerCase()) return null;
    const cleanTopics = (raw.topics || []).filter(Boolean);
    const parsed = readContract.interface.parseLog({ topics: cleanTopics, data: raw.data || "0x" });
    if (!parsed) return null;
    return {
      args: parsed.args,
      blockNumber: parseNumField(raw.blockNumber),
      transactionHash: raw.transactionHash || "",
      logIndex: parseNumField(raw.logIndex)
    };
  };

  // Jalur Prioritas 0 (Indexer Platform: Cloudflare Worker + D1 untuk seluruh perusahaan)
  const effectiveIndexer = normalizeIndexerLogsUrl(customIndexer) || getEffectiveIndexerUrl(null);
  if (effectiveIndexer && /^https?:\/\//i.test(effectiveIndexer)) {
    try {
      const parsedIdx = [];
      const IDX_LIMIT = 2000;
      const IDX_MAX_PAGES = Math.max(1, Number(options?.maxPages || 250)); // Kapasitas hingga 500.000 baris log per tarikan via keyset cursor
      let cursor = "";
      let pageOk = false;
      let hitLimitTruncated = false;
      let maxExplorerBlock = 0;

      for (let pg = 0; pg < IDX_MAX_PAGES; pg++) {
        const idxParams = new URLSearchParams({
          address: addr,
          fromBlock: String(startFromBlock),
          toBlock: "latest",
          topic0: String(topic0),
          limit: String(IDX_LIMIT)
        });
        if (topic1) idxParams.set("topic1", String(topic1));
        if (cursor) idxParams.set("cursor", cursor);

        const sep = effectiveIndexer.includes("?") ? "&" : "?";
        const resp = await fetchJsonWithTimeout(`${effectiveIndexer}${sep}${idxParams.toString()}`, 12000);
        if (!resp.ok) {
          pageOk = false;
          break;
        }
        const json = await resp.json();
        const rows = Array.isArray(json?.result) ? json.result : (Array.isArray(json?.logs) ? json.logs : null);
        if (!Array.isArray(rows)) {
          pageOk = false;
          break;
        }
        pageOk = true;
        for (const raw of rows) {
          try {
            const ev = parseLogRow(raw);
            if (ev) {
              if (ev.blockNumber > maxExplorerBlock) maxExplorerBlock = ev.blockNumber;
              parsedIdx.push(ev);
            }
          } catch (_) {}
        }
        if (json?.hasMore && typeof json?.nextCursor === "string" && json.nextCursor && json.nextCursor !== cursor) {
          if (pg + 1 >= IDX_MAX_PAGES) {
            hitLimitTruncated = true;
            break;
          }
          cursor = json.nextCursor;
        } else {
          break;
        }
      }
      if (pageOk) {
        if (options?.metaOut && typeof options.metaOut === "object") {
          options.metaOut.truncated = hitLimitTruncated;
          options.metaOut.lastIndexedBlock = maxExplorerBlock;
        }
        return parsedIdx;
      }
    } catch (_) {}
  }

  for (const baseUrl of SHIDO_EXPLORER_API_URLS) {
    try {
      const allParsed = [];
      const PAGE_SIZE = 1000;
      const MAX_PAGES = 10;
      let windowFromBlock = startFromBlock;
      let explorerTruncated = false;
      let explorerMaxBlock = 0;

      for (let win = 0; win < maxWindows; win++) {
        let winRowsTotal = 0;
        let maxBlockInWindow = windowFromBlock;
        let hitLastPageShort = false;

        for (let page = 1; page <= MAX_PAGES; page++) {
          const params = new URLSearchParams({
            module: "logs",
            action: "getLogs",
            address: addr,
            fromBlock: String(windowFromBlock),
            toBlock: "latest",
            topic0: String(topic0),
            page: String(page),
            offset: String(PAGE_SIZE)
          });
          if (topic1) {
            params.set("topic0_1_opr", "and");
            params.set("topic1", String(topic1));
          }
          const resp = await fetchJsonWithTimeout(`${baseUrl}?${params.toString()}`, 7000);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const json = await resp.json();
          if (!Array.isArray(json?.result)) {
            const apiMsg = String(json?.message || json?.result || "Invalid Explorer response");
            if (json?.status === "0" && /no records found|no logs found/i.test(apiMsg)) {
              hitLastPageShort = true;
              break;
            }
            throw new Error(apiMsg);
          }
          const rows = json.result;
          if (rows.length === 0) {
            hitLastPageShort = true;
            break;
          }
          winRowsTotal += rows.length;
          for (const raw of rows) {
            try {
              const ev = parseLogRow(raw);
              if (!ev) continue;
              if (ev.blockNumber > maxBlockInWindow) maxBlockInWindow = ev.blockNumber;
              if (ev.blockNumber > explorerMaxBlock) explorerMaxBlock = ev.blockNumber;
              allParsed.push(ev);
            } catch (_) {}
          }
          if (rows.length < PAGE_SIZE) {
            hitLastPageShort = true;
            break;
          }
        }
        // Jika jendela tidak penuh atau tidak ada kemajuan blok, selesai!
        if (hitLastPageShort || winRowsTotal < PAGE_SIZE * MAX_PAGES || maxBlockInWindow <= windowFromBlock) {
          break;
        }
        if (win + 1 >= maxWindows) {
          explorerTruncated = true;
          break;
        }
        windowFromBlock = maxBlockInWindow + 1;
      }
      if (options?.metaOut && typeof options.metaOut === "object") {
        options.metaOut.truncated = explorerTruncated;
        options.metaOut.lastIndexedBlock = explorerMaxBlock;
      }
      return allParsed;
    } catch (_) {}
  }
  return null;
}

function mergeChainEventLists(explorerEvents, rpcEvents) {
  const merged = new Map();
  const keyOf = e => {
    const tx = String(e?.transactionHash || "").toLowerCase();
    const idx = Number(e?.logIndex ?? e?.index ?? 0);
    if (tx) return `${tx}:${idx}`;
    const logId = e?.args?.logId;
    if (logId !== undefined && logId !== null) return `id:${String(logId)}`;
    return `blk:${Number(e?.blockNumber || 0)}:${idx}`;
  };
  for (const e of (explorerEvents || [])) merged.set(keyOf(e), e);
  for (const e of (rpcEvents || [])) merged.set(keyOf(e), e);
  return Array.from(merged.values()).sort(
    (a, b) => (Number(a.blockNumber || 0) - Number(b.blockNumber || 0)) || (Number(a.logIndex ?? a.index ?? 0) - Number(b.logIndex ?? b.index ?? 0))
  );
}

async function queryPatrolEventsSafe(readContract, filter, curBlock, options = {}) {
  // Shido EVM RPC membatasi eth_getLogs maks 2.000 blok per permintaan.
  // Optimasi Hemat RPC:
  // 1) Jika arsip lokal punya kursor `fromBlock` dan selisih <= 1.900 blok, cukup 1 panggilan RPC delta!
  // 2) Jika selisih lebih besar atau tarik arsip 10 tahun, pakai Indexer/Explorer mulai dari `fromBlock` (bukan 0!) + delta RPC terbaru.
  const fromBlockCursor = Math.max(0, Number(options?.fromBlock || 0));
  const customIndexerUrl = String(options?.customIndexerUrl || "").trim();

  if (fromBlockCursor > 0 && typeof curBlock === "number") {
    if (curBlock < fromBlockCursor) {
      if (options?.metaOut && typeof options.metaOut === "object") options.metaOut.usedRpcDelta = true;
      return [];
    }
    if ((curBlock - fromBlockCursor) <= 1900) {
      try {
        const res = await readContract.queryFilter(filter, fromBlockCursor, "latest");
        if (options?.metaOut && typeof options.metaOut === "object") options.metaOut.usedRpcDelta = true;
        return res;
      } catch (_) {}
    }
  }

  let topic0 = "", topic1 = "";
  try {
    const tf = typeof filter?.getTopicFilter === "function" ? await filter.getTopicFilter() : [];
    topic0 = Array.isArray(tf[0]) ? (tf[0][0] || "") : (tf[0] || "");
    topic1 = Array.isArray(tf[1]) ? (tf[1][0] || "") : (tf[1] || "");
  } catch (_) {}

  let rpcRecentOk = false;
  let rpcRecentFromBlock = fromBlockCursor;
  const rpcRecentPromise = (async () => {
    const windows = typeof curBlock === "number" ? [1950, 500] : [0];
    for (const span of windows) {
      try {
        const fromBlock = span > 0 ? Math.max(fromBlockCursor, curBlock - span) : fromBlockCursor;
        const rows = await readContract.queryFilter(filter, fromBlock, "latest");
        rpcRecentOk = true;
        rpcRecentFromBlock = fromBlock;
        return rows;
      } catch (_) {}
    }
    return [];
  })();

  const idxMeta = {};
  const [explorerEvents, rpcRecentEvents] = await Promise.all([
    fetchExplorerContractLogs(readContract, topic0, topic1, {
      fromBlock: fromBlockCursor,
      maxWindows: 5,
      maxPages: options?.maxPages,
      customIndexerUrl,
      metaOut: idxMeta
    }).catch(() => null),
    rpcRecentPromise
  ]);

  if (options?.metaOut && typeof options.metaOut === "object") {
    options.metaOut.explorerOk = Array.isArray(explorerEvents);
    options.metaOut.truncated = Boolean(idxMeta.truncated);
    options.metaOut.lastIndexedBlock = Number(idxMeta.lastIndexedBlock || 0);
  }

  if (Array.isArray(explorerEvents)) {
    return mergeChainEventLists(explorerEvents, rpcRecentEvents);
  }

  // Fallback jika Explorer API tidak terjangkau: paginasi mundur dalam potongan aman 1.950 blok
  if (typeof curBlock === "number" && curBlock > 1950) {
    const CHUNK = 1950;
    const ranges = [];
    for (let i = 1; i <= 12; i++) {
      const toB = Math.max(0, curBlock - i * CHUNK - 1);
      if (toB < fromBlockCursor || toB <= 0) break;
      const fromB = Math.max(fromBlockCursor, toB - CHUNK + 1);
      ranges.push([fromB, toB]);
      if (fromB <= fromBlockCursor) break;
    }
    if (ranges.length > 0) {
      let olderFailed = false;
      const olderBatches = await runBatched(ranges, 4, ([fromB, toB]) =>
        readContract.queryFilter(filter, fromB, toB).catch(() => { olderFailed = true; return []; })
      );
      const oldestFetched = ranges[ranges.length - 1][0];
      if (options?.metaOut && typeof options.metaOut === "object") {
        options.metaOut.incompleteFallback = Boolean(!rpcRecentOk || olderFailed || oldestFetched > fromBlockCursor);
      }
      return mergeChainEventLists(olderBatches.flat(), rpcRecentEvents);
    }
  }
  if (options?.metaOut && typeof options.metaOut === "object") {
    options.metaOut.incompleteFallback = Boolean(!rpcRecentOk || rpcRecentFromBlock > fromBlockCursor);
  }
  return rpcRecentEvents;
}

function mergeCompanyPatrolEventsIntoState(comp, events, rotEvents, todayKey) {
  if (!comp || !Array.isArray(events) || events.length === 0) return 0;
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};
  const zoneByHash = new Map((comp.zones || []).map(z => [toBytes32(z.id), z]));
  const postByHash = new Map((comp.posts || []).map(p => [toBytes32(p.id), p]));
  const nfcByHash = new Map((comp.nfcs || []).map(n => [toBytes32(n.hash), n]));
  const guardByHash = new Map((comp.guards || []).map(g => [toBytes32(g.username), g]));
  const shiftLabels = {
    1: formatShiftLabel(comp, 1),
    2: formatShiftLabel(comp, 2),
    3: formatShiftLabel(comp, 3)
  };

  const rotByGuard = new Map();
  for (const re of (rotEvents || [])) {
    const uH = String(re.args.usernameHash).toLowerCase();
    let arr = rotByGuard.get(uH);
    if (!arr) { arr = []; rotByGuard.set(uH, arr); }
    arr.push({
      ts: Number(re.args.rotatedAt || 0),
      block: Number(re.blockNumber || 0),
      newDutyType: Number(re.args.newDutyType || 0)
    });
  }
  rotByGuard.forEach(arr => arr.sort((a, b) => (a.block - b.block) || (a.ts - b.ts)));

  const incomingEntries = [];
  for (const evt of events) {
    const a = evt.args;
    const tapUnix = Number(a.actualTapTime);
    const eParts = getCompanyLocalParts(comp, new Date(tapUnix * 1000));
    const zH = String(a.zoneId).toLowerCase(), pH = String(a.postId).toLowerCase(), nH = String(a.recordedNfcHash).toLowerCase(), uH = String(a.usernameHash).toLowerCase();
    const isTap = Boolean(a.isPhysicallyTapped);
    const mZ = zoneByHash.get(zH), mP = postByHash.get(pH), mN = nfcByHash.get(nH), mG = guardByHash.get(uH);
    const tapIntent = Number(a.tapIntent || 0);
    const tagType = Number(mN?.tagType ?? 1);
    const isPosko = tagType === 2 ? (mN?.isPosko !== false) : false;

    let resolvedDuty;
    if (tapIntent === 2 || tapIntent === 3 || tagType === 2) resolvedDuty = 2;
    else if (tagType === 0 || tapIntent === 1) resolvedDuty = 1;
    else {
      resolvedDuty = Number(mG?.dutyType || 1);
      const rots = rotByGuard.get(uH);
      if (rots?.length) {
        const evtBlk = Number(evt.blockNumber || 0);
        for (const r of rots) {
          if (r.block <= evtBlk || r.ts <= tapUnix) resolvedDuty = r.newDutyType;
        }
      }
    }

    const entry = {
      dateKey: eParts.dateKey, time: eParts.timeStr,
      shift: shiftLabels[Number(a.shiftIndex)] || formatShiftLabel(comp, a.shiftIndex),
      guard: mG ? `${mG.name} (${mG.username})` : `Sekuriti (${uH.slice(0, 8)})`,
      dutyType: resolvedDuty,
      zoneId: mZ ? mZ.id : zH,
      postId: mP ? mP.id : pH,
      nfcHash: mN ? mN.hash : nH,
      tagType, isPosko,
      tapIntent,
      isRotation: tapIntent === 1,
      location: `${mZ ? mZ.name : 'Wilayah'} • ${mP ? mP.name : 'Pos'} • ${mN ? mN.name : 'Titik NFC Arsip'}`,
      status: isTap ? "TAPPED" : "UNTAPPED",
      note: resolvePatrolLogNote(a.note, isTap, tapIntent, mN)
    };
    incomingEntries.push(entry);

    if (eParts.dateKey === todayKey && mG && mN) {
      comp.guardDailyRecords[guardDailyKey(mG.username, mN.hash, todayKey)] = {
        status: entry.status,
        guardName: entry.guard,
        time: entry.time,
        dateKey: todayKey,
        shift: entry.shift,
        note: entry.note
      };
    }
  }
  comp.allHistoryLogs = dedupAndSortHistoryLogs(comp.allHistoryLogs, incomingEntries);
  return incomingEntries.length;
}

const GUARD_RECENT_LOOKBACK_BLOCKS = 120000;

function getGuardDeviceMinKeepDateKey(todayKey) {
  const parts = String(todayKey || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function pruneGuardRecentHistoryLogs(comp, todayKey) {
  if (!comp || !Array.isArray(comp.allHistoryLogs) || !comp.allHistoryLogs.length) return 0;
  const minDateKey = getGuardDeviceMinKeepDateKey(todayKey) || todayKey;
  if (!minDateKey) return 0;
  const before = comp.allHistoryLogs.length;
  comp.allHistoryLogs = comp.allHistoryLogs.filter(h => !h?.dateKey || h.dateKey >= minDateKey);
  return before - comp.allHistoryLogs.length;
}

async function syncSingleCompanyDeep(comp, readContract, curBlock, preloadedSnap = null, options = {}) {
  const adminAddr = comp.adminWallet;
  if (!adminAddr || adminAddr === ethers.ZeroAddress) return;
  const runner = readContract.runner || browserProvider || await ensureWorkingRpcProvider(false);
  const isGuardPhoneSync = IVG_PAGE === 'satpam';

  if (!isGuardPhoneSync && !comp._archiveHydrated) {
    await loadCompanyArchiveFromIDB(comp);
  }

  // Jalur Ultra-Low RPC V6.0: Cukup 2 panggilan RPC (Snapshot + TodayTaps)
  const validPreload = Boolean(
    preloadedSnap?.company?.isRegistered &&
    String(preloadedSnap.company.adminWallet || "").toLowerCase() === String(adminAddr).toLowerCase()
  );
  let snapV6 = validPreload ? preloadedSnap : await fetchCompanySnapshotV6(runner, adminAddr);
  if (!snapV6) {
    const cHeader = await withTimeout(readContract.companies(adminAddr), 10000).catch(() => null);
    if (!cHeader?.isRegistered) return;
    snapV6 = await reconstructCompanySnapshotFallback(runner, adminAddr, cHeader, comp);
    if (snapV6?.company?.isRegistered) {
      applyCompanySnapshotV6(comp, snapV6);
    } else {
      applyCompanyHeaderFromChain(comp, cHeader);
    }
  } else {
    if (!snapV6?.company?.isRegistered) return;
    applyCompanySnapshotV6(comp, snapV6);
  }
  const todayKey = getCompanyLocalParts(comp).dateKey;
  pruneStaleDailyRecords(comp, todayKey);
  if (!comp.guardDailyRecords) comp.guardDailyRecords = {};

  const wasHasMore = Boolean(comp.archiveHasMore);
  const prevCursor = Number(comp.archiveLastBlock || 0);
  const prevTotalLogs = Number.isFinite(Number(comp.lastSyncedTotalLogs)) ? Number(comp.lastSyncedTotalLogs) : -1;
  const onChainTotalLogs = Number(comp.totalLogs || 0);
  const forceDelta = Boolean(options?.forceDelta);
  const hasLocalArchive = isGuardPhoneSync || (Array.isArray(comp.allHistoryLogs) && comp.allHistoryLogs.length > 0) || onChainTotalLogs === 0;
  // Jika totalLogs on-chain identik dengan sync lengkap sebelumnya, lewati panggilan Cloudflare D1 & eth_getLogs (0 kuota D1)
  const skipEventFetch = Boolean(
    !forceDelta &&
    prevCursor > 0 &&
    !wasHasMore &&
    prevTotalLogs >= 0 &&
    onChainTotalLogs === prevTotalLogs &&
    hasLocalArchive
  );

  const initialFromBlock = isGuardPhoneSync && typeof curBlock === "number"
    ? Math.max(0, curBlock - GUARD_RECENT_LOOKBACK_BLOCKS)
    : 0;
  const patrolMeta = {};
  const rotMeta = {};
  const baseEvtOpts = {
    fromBlock: prevCursor > 0 ? Math.max(0, prevCursor - 5) : initialFromBlock,
    customIndexerUrl: getEffectiveIndexerUrl(comp),
    maxPages: options?.maxPages
  };

  const isV7Only = useV7PatrolLane();
  const filter = readContract.filters.PatrolRecorded(adminAddr);
  const rotFilter = readContract.filters.GuardDutyRotated(adminAddr);
  const [todayTaps, events, rotEvents] = await Promise.all([
    isV7Only ? Promise.resolve(null) : readContract.getCompanyTodayTaps(adminAddr).catch(() => null),
    skipEventFetch ? Promise.resolve([]) : queryPatrolEventsSafe(readContract, filter, curBlock, { ...baseEvtOpts, metaOut: patrolMeta }),
    skipEventFetch ? Promise.resolve([]) : queryPatrolEventsSafe(readContract, rotFilter, curBlock, { ...baseEvtOpts, metaOut: rotMeta }).catch(() => [])
  ]);

  if (events.length > 0) {
    mergeCompanyPatrolEventsIntoState(comp, events, rotEvents, todayKey);
  }
  if (isGuardPhoneSync) {
    pruneGuardRecentHistoryLogs(comp, todayKey);
  }

  const truncBlocks = [];
  if (!skipEventFetch && !isGuardPhoneSync) {
    if (patrolMeta.truncated && patrolMeta.lastIndexedBlock > 0) truncBlocks.push(patrolMeta.lastIndexedBlock);
    if (rotMeta.truncated && rotMeta.lastIndexedBlock > 0) truncBlocks.push(rotMeta.lastIndexedBlock);
  }
  const archiveTruncated = Boolean(!skipEventFetch && !isGuardPhoneSync && (patrolMeta.truncated || rotMeta.truncated));
  let maxSeenBlock = prevCursor;
  if (archiveTruncated) {
    // Jika melebihi batas 500.000 baris/halaman, hentikan kursor tepat di blok terindeks agar sisa log lama tidak terlompati
    const safeCapBlock = truncBlocks.length > 0 ? Math.min(...truncBlocks) : prevCursor;
    if (safeCapBlock > maxSeenBlock) {
      maxSeenBlock = safeCapBlock;
    }
    comp.archiveHasMore = true;
  } else {
    comp.archiveHasMore = false;
    if (typeof curBlock === "number" && curBlock > maxSeenBlock) maxSeenBlock = curBlock;
    for (const evt of (events || [])) {
      const blk = Number(evt?.blockNumber || 0);
      if (blk > maxSeenBlock) maxSeenBlock = blk;
    }
  }
  if (maxSeenBlock > 0) comp.archiveLastBlock = maxSeenBlock;
  if (!skipEventFetch && !archiveTruncated && (patrolMeta.usedRpcDelta || patrolMeta.explorerOk || !patrolMeta.incompleteFallback)) {
    comp.lastSyncedTotalLogs = onChainTotalLogs;
  }

  // Terapkan TodayTaps SETELAH event log digabung agar catatan UNTAPPED/Posko langsung cocok; di V7 gunakan rekonstruksi log event
  const hasTodayLogs = Array.isArray(comp.allHistoryLogs) && comp.allHistoryLogs.some(h => h?.dateKey === todayKey);
  if (!isV7Only && Array.isArray(todayTaps) && (todayTaps.length > 0 || !hasTodayLogs)) {
    applyTodayTapsV6(comp, todayTaps, todayKey);
  } else if (isV7Only || hasTodayLogs || Array.isArray(events) || todayTaps === null) {
    reconstructTodayTapsFromHistory(comp, todayKey);
  }

  if (snapV6?._inactiveSlots) {
    for (const zId of (snapV6._inactiveSlots.zones || [])) recordRecyclableSlot(comp, 'zones', zId);
    for (const pId of (snapV6._inactiveSlots.posts || [])) recordRecyclableSlot(comp, 'posts', pId);
  }

  // Simpan arsip ke IndexedDB hanya untuk Admin/Pimpinan agar HP Android satpam tidak menyimpan blob multi-bulan
  if (!isGuardPhoneSync && (events.length > 0 || maxSeenBlock !== prevCursor || wasHasMore !== Boolean(comp.archiveHasMore) || (!skipEventFetch && comp.lastSyncedTotalLogs === onChainTotalLogs))) {
    await saveCompanyArchiveToIDB(comp);
  }
  if (typeof updateAdminArchiveStatusUI === 'function') updateAdminArchiveStatusUI(comp);
}

async function initShidoRpcReader() {
  try {
    await ensureWorkingRpcProvider(false);
    await syncFromSmartContract(false);
    if (connectedMetaMaskAddress) refreshConnectedWalletNetworkStatus();
  } catch (_) {
    if (connectedMetaMaskAddress) updateWalletNetworkDot('red', t('wallet_net_offline'));
  }
}

function updatePendingOwnerBanner() {
  const banner = $('pendingOwnerBanner');
  if (!banner) return;
  const isPending = Boolean(
    connectedMetaMaskAddress &&
    db.pendingOwnerWallet &&
    db.pendingOwnerWallet !== ethers.ZeroAddress &&
    connectedMetaMaskAddress.toLowerCase() === db.pendingOwnerWallet.toLowerCase()
  );
  banner.classList.toggle('hidden', !isPending);
}

async function syncFromSmartContract(notify = false, syncAll = false, preloadedTargetSnap = null, forceDelta = false) {
  const adminVisible = isViewVisible('viewAdmin');
  const desiredTargetId =
    activeGuardSession?.compId ||
    (adminVisible ? db.activeAdminCompanyId : null) ||
    lockedTenant?.id ||
    null;
  const desiredDeep = Boolean(
    (activeGuardSession && activeGuardSession.compId === desiredTargetId) ||
    (adminVisible && db.activeAdminCompanyId === desiredTargetId)
  );
  const desiredSyncKey = desiredTargetId ? `${desiredTargetId}:${desiredDeep ? 'deep' : 'header'}` : null;
  if (activeSyncPromise) {
    if (!desiredSyncKey || activeSyncTargetId === desiredSyncKey) return activeSyncPromise;
    try { await activeSyncPromise; } catch (_) {}
  }

  activeSyncTargetId = desiredSyncKey;
  activeSyncPromise = (async () => {
    const prov = await ensureWorkingRpcProvider(false).catch(() => browserProvider);
    await syncChainTimeAnchor(prov);
    const readContract = getContract(prov);

    try {
      const isOwnerView = isViewVisible('viewOwner');
      const isOwnerConnected = isConnectedPlatformOwner();
      const allowGlobalDirectory = Boolean(isOwnerConnected && (syncAll || isOwnerView));

      // Cache metadata platform 5 menit agar tidak membuang 3 RPC setiap kali sync
      try {
        const metaFresh = !notify && !allowGlobalDirectory && (Date.now() - platformMetaCachedAt) < PLATFORM_META_CACHE_TTL_MS && Boolean(db.ownerWallet);
        if (!metaFresh) {
          const [ownerAddr, pendingAddr, feeBps, protoMode, cVer] = await Promise.all([
            readContract.platformOwner(),
            readContract.pendingPlatformOwner().catch(() => ethers.ZeroAddress),
            readContract.platformFeeBps(),
            readContract.protocolMode().catch(() => 0),
            readContract.CONTRACT_VERSION().catch(() => 7)
          ]);
          if (ownerAddr && ownerAddr !== ethers.ZeroAddress) db.ownerWallet = ownerAddr;
          db.pendingOwnerWallet = pendingAddr && pendingAddr !== ethers.ZeroAddress ? pendingAddr : "";
          db.platformFeeBps = Number(feeBps);
          db.protocolMode = Number(protoMode);
          db.contractVersion = Number(cVer || 7);
          platformMetaCachedAt = Date.now();
        }

        if (allowGlobalDirectory) {
          const [feeBal, totalFee, totalEscrow, regList, onTail, btTail] = await Promise.all([
            readContract.platformFeeBalance().catch(() => 0n),
            readContract.totalPlatformFeeEarned().catch(() => 0n),
            readContract.totalGasTanksEscrowed().catch(() => 0n),
            fetchRegisteredCompaniesCompat(readContract),
            readContract.onlineRefundTailGas().catch(() => null),
            readContract.batchRefundTailGas().catch(() => null)
          ]);
          db.platformFeeBalance = Number(ethers.formatEther(feeBal));
          db.totalPlatformRevenue = Number(ethers.formatEther(totalFee));
          db.totalGasTanksEscrowed = Number(ethers.formatEther(totalEscrow));
          if (onTail !== null) db.onlineRefundTailGas = Number(onTail);
          if (btTail !== null) db.batchRefundTailGas = Number(btTail);

          const existingByWallet = new Set(Object.values(db.companies).map(c => c.adminWallet?.toLowerCase()));
          for (const addr of regList) {
            if (!existingByWallet.has(addr.toLowerCase())) {
              const key = `PT_${addr.slice(2, 8).toUpperCase()}`;
              db.companies[key] = createEmptyCompany(key, `Perusahaan ${addr.slice(0, 6)}`, addr);
              existingByWallet.add(addr.toLowerCase());
            }
          }
        }
      } catch (_) {}

      const [curBlock] = await Promise.all([
        timeEngine.lastBlockNumber ?? prov.getBlockNumber().catch(() => null),
        getCachedGasPrice(prov).catch(() => null)
      ]);
      const targetId = desiredTargetId;
      const isAuthedDeepTarget = desiredDeep;
      activeSyncTargetId = targetId ? `${targetId}:${isAuthedDeepTarget ? 'deep' : 'header'}` : null;

      if (allowGlobalDirectory) {
        const allComps = Object.values(db.companies).filter(c => c.adminWallet && c.adminWallet !== ethers.ZeroAddress);
        const loadedSnaps = new Map();
        await runBatched(allComps, 5, async comp => {
          const { cData, snap } = await fetchCompanyHeaderCompat(prov, comp.adminWallet, { reconstructFallback: false });
          if (snap?.company?.isRegistered) {
            applyCompanySnapshotV6(comp, snap);
            loadedSnaps.set(comp.id, snap);
          } else if (cData?.isRegistered) {
            applyCompanyHeaderFromChain(comp, cData);
          }
        });
        if (targetId && db.companies[targetId]) {
          await syncSingleCompanyDeep(db.companies[targetId], readContract, curBlock, loadedSnaps.get(targetId) || preloadedTargetSnap || null, { forceDelta });
        }
      } else if (targetId && db.companies[targetId]) {
        const targetComp = db.companies[targetId];
        if (isAuthedDeepTarget) {
          await syncSingleCompanyDeep(targetComp, readContract, curBlock, preloadedTargetSnap || null, { forceDelta });
        } else if (targetComp.adminWallet && targetComp.adminWallet !== ethers.ZeroAddress) {
          const { cData, snap } = preloadedTargetSnap
            ? { cData: preloadedTargetSnap.company, snap: preloadedTargetSnap }
            : await fetchCompanyHeaderCompat(prov, targetComp.adminWallet);
          if (snap?.company?.isRegistered) applyCompanySnapshotV6(targetComp, snap);
          else if (cData?.isRegistered) applyCompanyHeaderFromChain(targetComp, cData);
        }
        if (lockedTenant && (lockedTenant.id === targetId || lockedTenant.id === targetComp.id)) {
          const syncedComp = db.companies[lockedTenant.id] || targetComp;
          if (syncedComp) {
            saveLockedTenant({
              ...lockedTenant,
              id: syncedComp.id || lockedTenant.id,
              name: syncedComp.name || lockedTenant.name,
              headerBujpName: syncedComp.headerBujpName || lockedTenant.headerBujpName,
              headerBujpLogoUrl: syncedComp.headerBujpLogoUrl || lockedTenant.headerBujpLogoUrl,
              heroCompanyName: syncedComp.heroCompanyName || lockedTenant.heroCompanyName,
              heroCompanyLogoUrl: syncedComp.heroCompanyLogoUrl || lockedTenant.heroCompanyLogoUrl
            });
          }
        }
      }

      enforcePrivateDeviceIsolation();
      scheduleSaveState();
      if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
      updatePendingOwnerBanner();
      applyBujpBrandingUI();
      if (notify) showToast(t('sync_done_title'), targetId ? t('sync_done_company') : t('sync_done_chain'), "info");
      if (adminVisible && typeof initAdminPanel === 'function') initAdminPanel();
      if (IVG_PAGE === 'pimpinan' && typeof initPimpinanPanel === 'function') initPimpinanPanel();
      if (isOwnerView && typeof renderOwnerPanel === 'function') renderOwnerPanel();
      if (activeGuardSession && activeGuardSession.role !== 'pimpinan' && typeof refreshGuardView === 'function') {
        if (typeof initGuardSelectors === 'function') initGuardSelectors();
        refreshGuardView();
      }
    } catch (err) {
      if (notify) showToast(t('sync_delayed_title'), t('sync_delayed_msg', { err: formatContractError(err).slice(0, 80) }), "warning");
    }
  })();

  try { return await activeSyncPromise; } finally { activeSyncPromise = null; activeSyncTargetId = null; }
}

// =========================================================================
// 7. ANTREAN OFFLINE & DIAGNOSTIK HP
// =========================================================================
window.addEventListener('online', () => {
  db.isOnline = true;
  processOfflineQueue();
  if (connectedMetaMaskAddress) refreshConnectedWalletNetworkStatus();
});
window.addEventListener('offline', () => {
  db.isOnline = false;
  updateNetworkUI();
  if (connectedMetaMaskAddress) updateWalletNetworkDot('red', t('wallet_net_offline'));
});
window.addEventListener('pagehide', flushPendingStateSave);
window.addEventListener('beforeunload', flushPendingStateSave);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const modalClosers = [
    ['modalAppConfirm', () => resolveAppConfirm(false)],
    ['modalImportSyncCode', () => closeImportSyncModal()],
    ['modalSmartSwitchDuty', () => typeof cancelSmartSwitchDuty === 'function' && cancelSmartSwitchDuty()],
    ['modalEditZone', () => typeof closeEditZoneModal === 'function' && closeEditZoneModal()],
    ['modalEditPost', () => typeof closeEditPostModal === 'function' && closeEditPostModal()],
    ['modalEditNfcNote', () => typeof closeEditNfcModal === 'function' && closeEditNfcModal()],
    ['modalEditGuardPass', () => typeof closeEditGuardPassModal === 'function' && closeEditGuardPassModal()],
    ['modalTopUpGuard', () => typeof closeTopUpGuardModal === 'function' && closeTopUpGuardModal()],
    ['modalWithdrawGuard', () => typeof closeWithdrawGuardModal === 'function' && closeWithdrawGuardModal()],
    ['modalConnectWallet', () => closeConnectWalletModal()],
    ['modalTxHistory', () => closeTxHistoryModal()]
  ];
  for (const [id, closeFn] of modalClosers) {
    const el = $(id);
    if (el && !el.classList.contains('hidden')) { closeFn(); return; }
  }
});

function updateNetworkUI() {
  const badge = $('badgeNetStatus'), banner = $('offlineQueueBanner');
  if (!badge || !banner) return;
  badge.className = db.isOnline
    ? "inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap"
    : "inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap";
  badge.innerHTML = db.isOnline
    ? `<i class="fa-solid fa-signal"></i>${escapeHtml(t('net_online'))}`
    : `<i class="fa-solid fa-plane-slash"></i>${escapeHtml(t('net_offline'))}`;
  banner.classList.toggle('hidden', db.isOnline && db.offlineQueue.length === 0);
  if ($('lblOfflineCount')) $('lblOfflineCount').innerText = db.offlineQueue.length;
}

async function clearOfflineQueue() {
  if (!db.offlineQueue.length) return;
  const ok = await openAppConfirm(
    t('queue_clear_title'),
    t('queue_clear_msg', { count: db.offlineQueue.length }),
    t('queue_clear_ok')
  );
  if (!ok) return;
  db.offlineQueue = []; saveStateToStorage(); updateNetworkUI();
  showToast(t('queue_cleared_title'), t('queue_cleared_msg'), "info");
}

function buildSafeOfflineTapTimes(batch, minAllowedUnix = 0, nowUnix = 0, maxAgeSec = 172800) {
  let forcedNow = false;
  let prevTime = Math.max(0, Number(minAllowedUnix) || 0);
  const safeNow = Math.max(0, Number(nowUnix) || 0);
  const safeMaxAge = Math.max(0, Number(maxAgeSec) || 0);
  const effectiveMaxAge = safeMaxAge > 120 ? safeMaxAge - 60 : safeMaxAge;
  return (batch || []).map(item => {
    if (forcedNow) return 0;
    const t = Number(item?.unixTime) || 0;
    const expired = t > 0 && safeNow > t && (safeNow - t) > effectiveMaxAge;
    const future = t > 0 && safeNow > 0 && t > safeNow;
    if (t <= 0 || t < prevTime || expired || future) {
      forcedNow = true;
      return 0;
    }
    prevTime = t;
    return t;
  });
}

function buildOfflinePatrolPayloadItem(item, tapTime) {
  const isTapped = Boolean(item?.isTapped);
  return {
    hwNfcHash: isTapped ? toBytes32(item.nfcHash) : ethers.ZeroHash,
    manNfcHash: isTapped ? ethers.ZeroHash : toBytes32(item.manualHash || item.nfcHash),
    isPhysicallyTapped: isTapped,
    reason: item?.onChainReason !== undefined ? item.onChainReason : (isTapped ? "" : (item?.record?.note || "")),
    tapTime: Number(tapTime || 0),
    tapIntent: Number(item?.tapIntent || 0)
  };
}

/** Dispatches a single patrol item on-chain respecting active protocolMode (V6 vs V7) with zero-downtime mode fallback. */
async function dispatchPatrolSingleTx(comp, pItem, summary, stealth) {
  const sendV7 = () => (pItem.isPhysicallyTapped && !pItem.reason)
    ? sendOnChainTxDetailed("submitPatrolPhysicalV7", [comp.adminWallet, pItem.hwNfcHash, pItem.tapIntent], "0", summary, stealth, true)
    : sendOnChainTxDetailed("submitPatrolBatchV7", [comp.adminWallet, [pItem]], "0", summary, stealth, true);
  const sendV6 = () => Number(pItem.tapTime || 0) === 0
    ? sendOnChainTxDetailed("submitPatrolOnline", [comp.adminWallet, pItem.hwNfcHash, pItem.manNfcHash, pItem.isPhysicallyTapped, pItem.reason, pItem.tapIntent], "0", summary, stealth, true)
    : sendOnChainTxDetailed("submitOfflineBatchPatrol", [comp.adminWallet, [pItem]], "0", summary, stealth, true);

  const v7First = useV7PatrolLane();
  let res = await (v7First ? sendV7() : sendV6());
  if (!res.txHash && ((v7First && res.errorName === "V7ModeDisabled") || (!v7First && res.errorName === "LegacyV6Disabled"))) {
    db.protocolMode = res.errorName === "LegacyV6Disabled" ? 2 : 1;
    scheduleSaveState();
    res = await (v7First ? sendV6() : sendV7());
  }
  if (!res.txHash && res.errObj) reportFailedOnChainTx(res.methodUsed, res.errObj, res.isNetworkError);
  return res;
}

/** Dispatches a batch patrol tx respecting active protocolMode (V6 max 50 / V7 max 100) with auto mode fallback. */
async function dispatchPatrolBatchTx(comp, batchItems, summary, stealth) {
  const sendV7 = items => sendOnChainTxDetailed("submitPatrolBatchV7", [comp.adminWallet, items], "0", summary, stealth, true);
  const sendV6 = items => sendOnChainTxDetailed("submitOfflineBatchPatrol", [comp.adminWallet, items], "0", summary, stealth, true);
  const v7First = useV7PatrolLane();
  let res = await (v7First ? sendV7(batchItems) : sendV6(batchItems));
  if (!res.txHash && !v7First && res.errorName === "LegacyV6Disabled") {
    db.protocolMode = 2;
    scheduleSaveState();
    res = await sendV7(batchItems);
  } else if (!res.txHash && v7First && res.errorName === "V7ModeDisabled" && batchItems.length <= 50) {
    db.protocolMode = 1;
    scheduleSaveState();
    res = await sendV6(batchItems);
  }
  if (!res.txHash && res.errObj) reportFailedOnChainTx(res.methodUsed, res.errObj, res.isNetworkError);
  return res;
}

async function sendSingleQueuedPatrolTx(comp, pItem, summary, stealth) {
  return dispatchPatrolSingleTx(comp, pItem, summary, stealth);
}

async function processOfflineQueue() {
  updateNetworkUI();
  if (isProcessingQueue || !db.isOnline || !db.offlineQueue.length || !activeGuardSession) return;
  isProcessingQueue = true;
  try {
    const comp = db.companies[activeGuardSession.compId];
    if (!comp?.adminWallet) return;
    const stealth = getGuardSignerFromSession(activeGuardSession);
    if (!stealth) return;

    let minAllowedUnix = 0;
    const nowUnix = Math.floor(getTrueActualDate().getTime() / 1000);
    const maxAgeSec = Number(comp.maxOfflineAgeSec || 172800);
    try {
      const prov = await ensureWorkingRpcProvider(false);
      const gOnChain = await fetchGuardRecordCompat(prov, comp.adminWallet, toBytes32(activeGuardSession.username));
      if (gOnChain?.lastVerifiedTapTime) minAllowedUnix = Number(gOnChain.lastVerifiedTapTime);
    } catch (_) {}

    const items = db.offlineQueue
      .filter(i => i.compId === activeGuardSession.compId && String(i.guardUser || "").toLowerCase() === activeGuardSession.username)
      .sort((a, b) => (a.unixTime || 0) - (b.unixTime || 0));

    let totalSynced = 0;
    let totalSkipped = 0;
    const nfcByHash = new Map(comp.nfcs.map(n => [n.hash, n]));
    const commitQueueChanges = (syncedList, skippedIds) => {
      if (!syncedList.length && !skippedIds.length) return;
      const removeIds = new Set(skippedIds);
      if (syncedList.length) {
        const entries = [];
        for (const item of syncedList) {
          removeIds.add(item.queueId);
          const nfc = nfcByHash.get(item.nfcHash);
          if (nfc) nfc.dailyRecords[item.record.dateKey] = item.record;
          entries.push(item.historyEntry);
        }
        comp.allHistoryLogs.unshift(...entries.reverse());
        totalSynced += syncedList.length;
      }
      if (removeIds.size) db.offlineQueue = db.offlineQueue.filter(q => !removeIds.has(q.queueId));
      saveStateToStorage();
      updateNetworkUI();
      if (syncedList.length && typeof refreshGuardView === 'function') refreshGuardView();
    };

    const maxBatch = getPatrolBatchLimit();
    for (let s = 0; s < items.length; s += maxBatch) {
      const batch = items.slice(s, s + maxBatch);
      const safeTapTimes = buildSafeOfflineTapTimes(batch, minAllowedUnix, nowUnix, maxAgeSec);
      const batchItems = batch.map((i, idx) => buildOfflinePatrolPayloadItem(i, safeTapTimes[idx]));
      // Single item with reset timestamp ("now") dispatches single-tap endpoint to save calldata/loop gas
      const batchRes = batch.length === 1 && safeTapTimes[0] === 0
        ? await sendSingleQueuedPatrolTx(
            comp, batchItems[0],
            `Sync offline: ${batch[0].historyEntry?.location || formatNfcIdentifierLabel(batch[0].nfcHash)}`,
            stealth
          )
        : await dispatchPatrolBatchTx(
            comp, batchItems,
            `Batch Sync ${batch.length} laporan patroli offline`, stealth
          );
      if (batchRes.txHash) {
        const lastUsed = safeTapTimes[safeTapTimes.length - 1];
        minAllowedUnix = lastUsed === 0 ? Math.floor(getTrueActualDate().getTime() / 1000) : Math.max(minAllowedUnix, lastUsed);
        commitQueueChanges(batch, []);
        continue;
      }
      if (batchRes.isNetworkError) {
        showToast(t('queue_delayed_title'), t('queue_delayed_msg', { count: db.offlineQueue.length }), "warning");
        break;
      }
      if (batch.length === 1) {
        totalSkipped++;
        commitQueueChanges([], [batch[0].queueId]);
        continue;
      }
      // Jika batch ditolak oleh aturan Smart Contract, kirim satu per satu lalu commit sekali per batch
      let stoppedByNet = false;
      const syncedSingle = [], skippedSingle = [];
      for (const singleItem of batch) {
        const curNow = Math.floor(getTrueActualDate().getTime() / 1000);
        const [singleTapTime] = buildSafeOfflineTapTimes([singleItem], minAllowedUnix, curNow, maxAgeSec);
        const pItem = buildOfflinePatrolPayloadItem(singleItem, singleTapTime);
        const singleSum = `Sync offline: ${singleItem.historyEntry?.location || formatNfcIdentifierLabel(singleItem.nfcHash)}`;
        const singleRes = await sendSingleQueuedPatrolTx(comp, pItem, singleSum, stealth);
        if (singleRes.txHash) {
          minAllowedUnix = singleTapTime === 0 ? Math.floor(getTrueActualDate().getTime() / 1000) : Math.max(minAllowedUnix, singleTapTime);
          syncedSingle.push(singleItem);
        } else if (singleRes.isNetworkError) {
          stoppedByNet = true;
          commitQueueChanges(syncedSingle, skippedSingle);
          showToast(t('queue_delayed_title'), t('queue_delayed_msg', { count: db.offlineQueue.length }), "warning");
          break;
        } else {
          skippedSingle.push(singleItem.queueId);
          totalSkipped++;
        }
      }
      if (!stoppedByNet) commitQueueChanges(syncedSingle, skippedSingle);
      else break;
    }
    if (totalSynced > 0) {
      showToast(t('queue_ok_title'), t('queue_ok_msg', { count: totalSynced }), "success");
      if (typeof refreshGuardOwnBalance === 'function' && typeof findActiveGuard === 'function') {
        refreshGuardOwnBalance(comp, findActiveGuard(comp, activeGuardSession), true);
      }
    }
    if (totalSkipped > 0) showToast(t('queue_skipped_title'), t('queue_skipped_msg', { count: totalSkipped }), "warning");
  } finally { isProcessingQueue = false; updateNetworkUI(); }
}

async function runGuardDiagnostics() {
  if (!activeGuardSession) return;
  const comp = db.companies[activeGuardSession.compId];
  const guard = findActiveGuard(comp, activeGuardSession);
  if (!comp || !guard) return;
  const rpcPool = getEffectiveShidoRpcUrls();
  showToast(t('diag_testing_title'), t('diag_testing_msg', { count: rpcPool.length }), "info");

  const results = await Promise.all(rpcPool.map(async (u, idx) => {
    const host = new URL(u).hostname;
    try {
      const { prov, blockNumber } = await probeRpcUrl(u, 4000);
      return { ok: true, idx, u, prov, line: `✅ ${host} (#${blockNumber})` };
    } catch (e) {
      return { ok: false, idx, u, prov: null, line: `❌ ${host}: ${(e.message || "Error").slice(0, 35)}` };
    }
  }));

  const report = results.map(r => r.line);
  const firstOk = results.find(r => r.ok);
  if (!firstOk) return showToast(t('diag_rpc_all_fail'), report.join("\n"), "error");

  activeRpcIndex = firstOk.idx; SHIDO_RPC_URL = firstOk.u; rpcReadProvider = firstOk.prov; lastRpcHealthyAt = Date.now();
  try {
    const stealth = getGuardSignerFromSession(activeGuardSession);
    if (!stealth) throw new Error(t('diag_bad_session'));
    const c = getContract(firstOk.prov);
    const [bal, uHash] = await Promise.all([firstOk.prov.getBalance(stealth.address), c.walletToUsernameHash(comp.adminWallet, stealth.address)]);
    report.push(t('diag_stealth_bal', { bal: Number(ethers.formatEther(bal)).toFixed(4) }));
    const linked = Boolean(uHash && uHash !== ethers.ZeroHash);
    report.push(linked ? t('diag_wallet_linked') : t('diag_wallet_unlinked'));
    if (linked) {
      const gData = await fetchGuardRecordCompat(firstOk.prov, comp.adminWallet, uHash);
      report.push(gData?.isActive ? t('diag_guard_active') : t('diag_guard_inactive'));
    }
  } catch (e) { report.push(t('diag_contract_err', { err: formatContractError(e).slice(0, 70) })); }
  showToast(t('diag_result_title'), report.join("\n"), "info");
}

// =========================================================================
// 8. NAVIGASI & METAMASK
// =========================================================================
const IVG_PAGE = (typeof document !== 'undefined' && document.documentElement?.dataset?.ivgPage) || '';
const IVG_PAGE_ROUTES = {
  login: 'login.html',
  satpam: 'satpam.html',
  pimpinan: 'pimpinan.html',
  guard: 'login.html',
  register: 'register.html',
  admin: 'admin.html',
  owner: 'owner.html'
};

function logoutPimpinanAccount() {
  saveGuardSession(null);
  if (typeof stopClockTicker === 'function') stopClockTicker();
  if (!connectedMetaMaskAddress) db.activeAdminCompanyId = null;
  scheduleSaveState();
  navigateIvgPage('login');
}

function navigateIvgPage(pageKey, searchStr = '') {
  const target = IVG_PAGE_ROUTES[pageKey] || 'login.html';
  const curFile = (window.location.pathname.split('/').pop() || '').toLowerCase();
  if (curFile === target.toLowerCase() && (!searchStr || window.location.search === searchStr)) return false;
  flushPendingStateSave();
  window.location.replace(target + (searchStr || ''));
  return true;
}

function resolvePatrolLogNote(rawNote, isTap, tapIntent, nfc) {
  const clean = String(rawNote || "").trim();
  if (clean) {
    if (clean === "Lupa tap berangkat" || clean === "Pulang patroli di Posko — Lupa tap berangkat") {
      return t('guard_posko_forgot_depart_note');
    }
    return clean;
  }
  if (!isTap) return "-";
  const intent = Number(tapIntent || 0);
  if (intent === 2) return t('guard_patrol_depart_note', { name: nfc?.name || "Posko" });
  if (intent === 3) return t('guard_patrol_return_note', { name: nfc?.name || "Posko" });
  return nfc?.defaultTapNote || t('hier_nfc_default_note_short');
}

function switchMode(mode) {
  try {
    if ((mode === 'admin' || mode === 'owner') && connectedMetaMaskAddress) {
      localStorage.setItem(LAST_VIEW_KEY, mode);
    } else if (mode === 'guard' || mode === 'register') {
      localStorage.removeItem(LAST_VIEW_KEY);
    }
  } catch (_) {}

  const dest = mode === 'guard'
    ? (activeGuardSession ? (activeGuardSession.role === 'pimpinan' ? 'pimpinan' : 'satpam') : 'login')
    : mode;
  if (dest !== IVG_PAGE) {
    navigateIvgPage(dest);
    return;
  }

  if (mode === 'guard') {
    if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
    if (activeGuardSession) startClockTicker();
  }
  if (mode === 'admin' && typeof initAdminPanel === 'function') initAdminPanel();
  if (mode === 'owner' && typeof renderOwnerPanel === 'function') renderOwnerPanel();
  applyBujpBrandingUI();
}

function setShortcutVisibility(isOwner) {
  const panel = $('navShortcutPanel');
  if (!panel) return;
  const show = Boolean(isOwner);
  panel.classList.toggle('hidden', !show);
  panel.classList.toggle('flex', show);
  if ($('btnShortcutOwner')) $('btnShortcutOwner').classList.toggle('hidden', !show);
}

function updateWalletNetworkDot(state = 'green', tooltip = '') {
  const wrap = $('walletNetworkIndicator');
  const dot = $('walletNetworkDot');
  const ping = $('walletNetworkPing');
  if (!wrap || !dot || !ping) return;
  if (!connectedMetaMaskAddress) {
    wrap.classList.add('hidden');
    wrap.classList.remove('inline-flex');
    return;
  }
  wrap.classList.remove('hidden');
  wrap.classList.add('inline-flex');
  if (state === 'red') {
    dot.className = 'relative inline-flex rounded-full h-3 w-3 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)]';
    ping.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75';
    wrap.title = tooltip || t('wallet_net_wrong');
  } else if (state === 'yellow') {
    dot.className = 'relative inline-flex rounded-full h-3 w-3 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]';
    ping.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75';
    wrap.title = tooltip || t('wallet_net_checking');
  } else {
    dot.className = 'relative inline-flex rounded-full h-3 w-3 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]';
    ping.className = 'animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75';
    wrap.title = tooltip || t('wallet_net_connected', { wallet: activeWalletLabel || 'Wallet' });
  }
  wrap.setAttribute('aria-label', wrap.title);
}

function isValidWalletConnectProjectId(pid) {
  return /^[a-f0-9]{32}$/i.test(String(pid || "").trim());
}

function getEffectiveWalletConnectProjectId() {
  const fromDefault = String(DEFAULT_WALLETCONNECT_PROJECT_ID || "").trim();
  return isValidWalletConnectProjectId(fromDefault) ? fromDefault : "";
}

function isMobileWalletDevice(ua) {
  const str = typeof ua === "string" ? ua : (typeof navigator !== "undefined" ? navigator.userAgent || "" : "");
  return /Android|iPhone|iPad|iPod|Mobile/i.test(str);
}

function detectInjectedWalletName(prov) {
  if (!prov || typeof prov !== "object") return "Browser Wallet";
  if (prov.isRabby) return "Rabby Wallet";
  if (prov.isOKExWallet || prov.isOkxWallet) return "OKX Wallet";
  if (prov.isBitKeep || prov.isBitget || prov.isBitgetWallet) return "Bitget Wallet";
  if (prov.isTrust || prov.isTrustWallet) return "Trust Wallet";
  if (prov.isCoinbaseWallet || prov.isWalletLink) return "Coinbase Wallet";
  if (prov.isSafePal) return "SafePal Wallet";
  if (prov.isTokenPocket) return "TokenPocket";
  if (prov.isBraveWallet) return "Brave Wallet";
  if (prov.isPhantom) return "Phantom";
  if (prov.isMetaMask) return "MetaMask";
  return "Browser Wallet";
}

function getAvailableInjectedWallets() {
  const list = [];
  const seenProviders = new Set();
  for (const item of discoveredEip6963Wallets.values()) {
    if (!item?.provider || seenProviders.has(item.provider)) continue;
    seenProviders.add(item.provider);
    list.push({
      id: item.id,
      name: item.name,
      rdns: item.rdns || "",
      icon: item.icon || "",
      provider: item.provider
    });
  }
  const winEth = typeof window !== "undefined" ? window.ethereum : null;
  if (winEth) {
    const candidates = Array.isArray(winEth.providers) && winEth.providers.length > 0 ? winEth.providers : [winEth];
    candidates.forEach((p, idx) => {
      if (!p || typeof p.request !== "function" || seenProviders.has(p)) return;
      seenProviders.add(p);
      const name = detectInjectedWalletName(p);
      list.push({
        id: `injected_${idx}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        name,
        rdns: "",
        icon: "",
        provider: p
      });
    });
  }
  return list;
}

function getActiveEthereumProvider() {
  if (activeEthereumProvider && typeof activeEthereumProvider.request === "function") return activeEthereumProvider;
  if (typeof window !== "undefined" && window.ethereum && typeof window.ethereum.request === "function") return window.ethereum;
  return discoveredEip6963Wallets.values().next().value?.provider || null;
}

function buildMobileWalletDeepLinks(rawUrl) {
  const fallbackUrl = typeof window !== "undefined" && window.location?.href ? window.location.href : "https://mysatpam.com";
  const fullUrl = String(rawUrl || fallbackUrl).trim();
  const stripped = fullUrl.replace(/^https?:\/\//i, "");
  const encodedFull = encodeURIComponent(fullUrl);
  const okxDeep = encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodedFull}`);
  return [
    { id: "metamask_mobile", name: "MetaMask HP", badge: "MM", href: `https://metamask.app.link/dapp/${stripped}` },
    { id: "trust_wallet", name: "Trust Wallet", badge: "TW", href: `https://link.trustwallet.com/open_url?coin_id=60&url=${encodedFull}` },
    { id: "okx_wallet", name: "OKX Wallet", badge: "OKX", href: `https://www.okx.com/download?deeplink=${okxDeep}` },
    { id: "bitget_wallet", name: "Bitget Wallet", badge: "BG", href: `https://bkcode.vip?action=dapp&url=${encodedFull}` },
    { id: "coinbase_wallet", name: "Coinbase Wallet", badge: "CB", href: `https://go.cb-w.com/dapp?cb_url=${encodedFull}` }
  ];
}

function initEip6963Discovery() {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
  window.addEventListener("eip6963:announceProvider", event => {
    const detail = event?.detail;
    if (!detail?.provider || typeof detail.provider.request !== "function") return;
    const info = detail.info || {};
    const key = String(info.rdns || info.uuid || info.name || `eip6963_${discoveredEip6963Wallets.size}`).trim();
    discoveredEip6963Wallets.set(key, {
      id: key,
      name: String(info.name || detectInjectedWalletName(detail.provider)).trim(),
      rdns: String(info.rdns || "").trim(),
      icon: typeof info.icon === "string" && /^data:image\/(png|svg\+xml|webp|jpeg);base64,/i.test(info.icon) ? info.icon : "",
      provider: detail.provider
    });
    if ($('modalConnectWallet') && !$('modalConnectWallet').classList.contains('hidden')) {
      renderWalletModalContent();
    }
  });
  try {
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  } catch (_) {}
}
initEip6963Discovery();

function bindActiveProviderEvents(prov) {
  if (boundProviderRef && boundProviderRef !== prov && typeof boundProviderRef.removeListener === "function") {
    try {
      if (boundAccountsHandler) boundProviderRef.removeListener('accountsChanged', boundAccountsHandler);
      if (boundChainHandler) boundProviderRef.removeListener('chainChanged', boundChainHandler);
      if (boundDisconnectHandler) boundProviderRef.removeListener('disconnect', boundDisconnectHandler);
    } catch (_) {}
  }
  boundProviderRef = prov || null;
  if (!prov || typeof prov.on !== "function") return;

  boundAccountsHandler = accs => {
    if (!Array.isArray(accs) || !accs.length) {
      if (connectedMetaMaskAddress) disconnectMetaMask();
    } else if (
      localStorage.getItem(STORAGE_KEY + "_MM_DISCONNECTED") !== "1" &&
      String(accs[0]).toLowerCase() !== connectedMetaMaskAddress?.toLowerCase()
    ) {
      connectWithProvider(prov, { silent: false, isAutoRestore: true, label: activeWalletLabel, type: activeWalletType });
    }
  };
  boundChainHandler = cid => {
    if (!connectedMetaMaskAddress) return;
    const ok = isShidoChainId(cid);
    updateWalletNetworkDot(ok ? 'green' : 'red', ok ? t('wallet_net_connected', { wallet: activeWalletLabel }) : t('wallet_net_wrong'));
    if (ok && activeEthereumProvider) {
      browserProvider = new ethers.BrowserProvider(activeEthereumProvider);
      browserProvider.getSigner().then(s => { browserSigner = s; }).catch(() => {});
    }
  };
  boundDisconnectHandler = () => {
    if (connectedMetaMaskAddress && activeWalletType === "walletconnect") {
      disconnectMetaMask();
    }
  };
  try {
    prov.on('accountsChanged', boundAccountsHandler);
    prov.on('chainChanged', boundChainHandler);
    prov.on('disconnect', boundDisconnectHandler);
  } catch (_) {}
}

async function refreshConnectedWalletNetworkStatus() {
  if (!connectedMetaMaskAddress) {
    updateWalletNetworkDot('green');
    return;
  }
  if (!navigator.onLine) {
    updateWalletNetworkDot('red', t('wallet_net_offline'));
    return;
  }
  try {
    const activeProv = getActiveEthereumProvider();
    if (activeProv?.request) {
      const cid = await readProviderChainId(activeProv);
      if (cid !== '' && !isShidoChainId(cid)) {
        updateWalletNetworkDot('red', t('wallet_net_wrong'));
        return;
      }
    }
    if (lastRpcHealthyAt > 0 && (Date.now() - lastRpcHealthyAt) < RPC_HEALTH_TTL_MS * 3) {
      updateWalletNetworkDot('green', t('wallet_net_connected', { wallet: activeWalletLabel }));
    } else {
      updateWalletNetworkDot('yellow', t('wallet_net_syncing', { wallet: activeWalletLabel }));
    }
  } catch (_) {
    updateWalletNetworkDot('yellow', t('wallet_net_unknown'));
  }
}

function setMetaMaskHeaderUI(addr) {
  const btn = $('btnRealMetaMask');
  const icon = $('iconMetaMask');
  const lbl = $('lblMetaMaskShort');
  if (!btn) return;
  if (addr) {
    btn.className = 'px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer';
    btn.title = t('disconnect_wallet_title', { wallet: activeWalletLabel, addr });
    btn.setAttribute('aria-label', t('wallet_disconnect_aria'));
    if (icon) icon.className = 'fa-solid fa-power-off';
    if (lbl) {
      lbl.className = 'hidden sm:inline';
      lbl.innerText = `${t('disconnect_short')} (${addr.slice(0, 6)}...${addr.slice(-4)})`;
    }
    updateWalletNetworkDot('yellow', t('wallet_net_checking'));
  } else {
    btn.className = 'px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer';
    btn.title = t('connect_wallet_title');
    btn.setAttribute('aria-label', t('connect_wallet'));
    if (icon) icon.className = 'fa-solid fa-wallet';
    if (lbl) {
      lbl.className = 'hidden sm:inline';
      lbl.innerText = t('connect_wallet');
    }
    updateWalletNetworkDot('green');
  }
}

function ensureWalletModalDOM() {
  let modal = $('modalConnectWallet');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'modalConnectWallet';
  modal.className = 'fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'lblConnectWalletTitle');
  modal.addEventListener('click', e => {
    if (e.target === modal) closeConnectWalletModal();
  });
  modal.innerHTML = `
    <div class="bg-shido-card border-t sm:border border-slate-700 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
      <div class="w-10 h-1 bg-slate-700 rounded-full mx-auto sm:hidden" aria-hidden="true"></div>
      <div class="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div class="min-w-0">
          <h3 id="lblConnectWalletTitle" class="text-base font-bold text-white leading-tight" data-i18n="wc_modal_title">${escapeHtml(t('wc_modal_title'))}</h3>
          <p class="text-xs text-slate-400 mt-1" data-i18n="wc_modal_sub">${escapeHtml(t('wc_modal_sub'))}</p>
        </div>
        <button type="button" onclick="closeConnectWalletModal()" data-i18n-aria="wc_modal_close_aria" aria-label="${escapeAttr(t('wc_modal_close_aria'))}" class="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer">
          <i class="fa-solid fa-xmark text-base"></i>
        </button>
      </div>
      <div id="walletModalBody" class="space-y-5"></div>
      <p class="text-[11px] text-slate-500 pt-2 border-t border-slate-800/80" data-i18n="wc_modal_footer">${escapeHtml(t('wc_modal_footer'))}</p>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function buildWalletConnectQrLinks(wcUri) {
  const uri = String(wcUri || "").trim();
  if (!uri) return [];
  const encoded = encodeURIComponent(uri);
  return [
    { id: "wc_metamask", name: "MetaMask HP", badge: "MM", href: `https://metamask.app.link/wc?uri=${encoded}` },
    { id: "wc_trust", name: "Trust Wallet", badge: "TW", href: `https://link.trustwallet.com/wc?uri=${encoded}` }
  ];
}

function renderWalletModalContent() {
  const body = $('walletModalBody');
  if (!body) return;
  const injected = getAvailableInjectedWallets();
  const isMobile = isMobileWalletDevice();
  const wcPid = getEffectiveWalletConnectProjectId();
  const deepLinks = buildMobileWalletDeepLinks(typeof window !== "undefined" ? window.location.href : "");

  const detectedSection = injected.length > 0
    ? `<div class="space-y-2">
        <p class="text-xs font-semibold text-slate-300">${escapeHtml(t('wc_detected_title', { count: injected.length }))}</p>
        <div class="space-y-2">
          ${injected.map(w => {
            const avatar = w.icon
              ? `<img src="${escapeAttr(w.icon)}" alt="" class="w-8 h-8 rounded-lg object-contain bg-slate-900 p-1 shrink-0" referrerpolicy="no-referrer">`
              : `<span class="w-8 h-8 rounded-lg bg-slate-800 text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">${escapeHtml(w.name.slice(0, 2).toUpperCase())}</span>`;
            return `<button type="button" data-wallet-id="${escapeAttr(w.id)}" onclick="connectDiscoveredWallet('${escapeJsAttr(w.id)}')" class="w-full min-h-[52px] px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-400/50 rounded-xl flex items-center justify-between gap-3 text-left transition cursor-pointer">
              <div class="flex items-center gap-3 min-w-0">
                ${avatar}
                <div class="min-w-0">
                  <span class="block text-sm font-semibold text-white truncate">${escapeHtml(w.name)}</span>
                  <span class="block text-[11px] text-emerald-400 truncate">${escapeHtml(t(isMobile ? 'wc_ready_mobile' : 'wc_ready_desktop'))}</span>
                </div>
              </div>
              <i class="fa-solid fa-chevron-right text-xs text-slate-500 shrink-0"></i>
            </button>`;
          }).join('')}
        </div>
      </div>`
    : `<div class="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 leading-relaxed">
        ${escapeHtml(t(isMobile ? 'wc_none_mobile' : 'wc_none_desktop'))}
      </div>`;

  const wcSection = wcPid
    ? `<div class="space-y-2">
        <p class="text-xs font-semibold text-slate-300">${escapeHtml(t('wc_scan_qr_heading'))}</p>
        <button type="button" id="btnWalletConnectTrigger" onclick="connectWithWalletConnect()" class="w-full min-h-[56px] px-3.5 py-3 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 rounded-xl flex items-center justify-between gap-3 text-left transition cursor-pointer">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-9 h-9 rounded-lg bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0"><i class="fa-solid fa-qrcode text-base"></i></span>
            <div class="min-w-0">
              <span class="block text-sm font-bold text-white truncate">${escapeHtml(t('wc_scan_qr_btn'))}</span>
              <span class="block text-[11px] text-sky-300 truncate">${escapeHtml(t('wc_scan_qr_sub'))}</span>
            </div>
          </div>
          <i class="fa-solid fa-chevron-right text-xs text-sky-300 shrink-0"></i>
        </button>
      </div>`
    : "";

  const mobileLinksSection = `
    <div class="space-y-2.5">
      <div class="flex items-baseline justify-between gap-2">
        <p class="text-xs font-semibold text-slate-300">${escapeHtml(t('wc_open_app_heading'))}</p>
        <span class="text-[11px] text-slate-500">${escapeHtml(t('wc_no_qr_badge'))}</span>
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${deepLinks.map(item => `
          <a href="${escapeAttr(item.href)}" target="_top" rel="noopener noreferrer" data-mobile-wallet="${escapeAttr(item.id)}" class="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-slate-100 transition">
            <span class="w-7 h-7 rounded-lg bg-slate-800 text-amber-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">${escapeHtml(item.badge)}</span>
            <span class="truncate">${escapeHtml(item.name)}</span>
          </a>
        `).join('')}
      </div>
      <button type="button" id="btnCopyMobileWalletUrl" onclick="copyCurrentPageUrlForMobileWallet()" class="w-full min-h-[44px] px-3.5 py-2 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center gap-2 transition cursor-pointer">
        <i class="fa-regular fa-copy"></i>
        <span>${escapeHtml(t('wc_copy_link_other'))}</span>
      </button>
    </div>`;

  body.innerHTML = isMobile
    ? `${detectedSection}${mobileLinksSection}${wcSection}`
    : `${wcSection}${detectedSection}${mobileLinksSection}`;
}

function renderWalletQrView(state, opts = {}) {
  const body = $('walletModalBody');
  if (!body) return;
  if (state === 'loading') {
    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-col items-center justify-center py-8 px-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-300">
            <i class="fa-solid fa-circle-notch fa-spin text-xl"></i>
          </div>
          <div>
            <p class="text-sm font-bold text-white">${escapeHtml(t('wc_qr_loading_title'))}</p>
            <p class="text-xs text-slate-400 mt-1">${escapeHtml(t('wc_qr_loading_sub'))}</p>
          </div>
        </div>
        <button type="button" onclick="cancelWalletConnectFlow()" class="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer">
          <i class="fa-solid fa-arrow-left mr-1.5"></i>${escapeHtml(t('wc_back_to_wallets'))}
        </button>
      </div>`;
    return;
  }

  if (state === 'error') {
    const errText = String(opts.message || t('wc_qr_err_default'));
    const detailText = String(opts.detail || "").trim();
    const host = typeof window !== "undefined" && window.location?.hostname ? window.location.hostname : "";
    const showDomainHint = Boolean(opts.domainHint && host);
    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-4 rounded-2xl bg-rose-950/35 border border-rose-500/35 text-xs text-rose-200 leading-relaxed space-y-2">
          <p class="font-bold text-rose-300">${escapeHtml(t('wc_qr_err_heading'))}</p>
          <p>${escapeHtml(errText)}</p>
          ${showDomainHint ? `<div class="pt-1 flex items-center justify-between gap-2 bg-slate-950/60 border border-rose-500/25 rounded-lg px-2.5 py-2">
            <span class="font-mono text-[11px] text-amber-300 truncate">${escapeHtml(host)}</span>
            <button type="button" onclick="copyCurrentHostnameForReown()" class="shrink-0 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-md text-[11px] font-semibold transition cursor-pointer">${escapeHtml(t('wc_copy_domain'))}</button>
          </div>` : ""}
          ${detailText ? `<p class="font-mono text-[10px] text-rose-300/80 break-all pt-0.5">${escapeHtml(t('wc_detail_prefix'))} ${escapeHtml(detailText.slice(0, 180))}</p>` : ""}
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <button type="button" onclick="cancelWalletConnectFlow()" class="min-h-[44px] px-3 py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer">
            <i class="fa-solid fa-arrow-left mr-1"></i>${escapeHtml(t('wc_btn_back'))}
          </button>
          <button type="button" onclick="connectWithWalletConnect()" class="min-h-[44px] px-3 py-2.5 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 rounded-xl text-xs font-bold text-sky-200 transition cursor-pointer">
            <i class="fa-solid fa-rotate-right mr-1"></i>${escapeHtml(t('wc_btn_retry'))}
          </button>
        </div>
      </div>`;
    return;
  }

  const dataUrl = String(opts.dataUrl || "");
  const uri = String(opts.uri || "");
  const wcQuickLinks = buildWalletConnectQrLinks(uri);

  body.innerHTML = `
    <div id="walletQrPanel" class="space-y-4">
      <div class="flex flex-col items-center text-center space-y-3">
        ${dataUrl
          ? `<div class="p-3.5 bg-white rounded-2xl shadow-lg border border-slate-200 inline-flex items-center justify-center">
              <img id="walletQrImage" src="${escapeAttr(dataUrl)}" alt="WalletConnect QR Code" class="w-56 h-56 sm:w-60 sm:h-60 block select-none">
            </div>`
          : `<div class="p-4 rounded-2xl bg-slate-900 border border-slate-700 text-xs text-slate-300 max-w-xs">
              ${t('wc_qr_ready_fallback_html')}
            </div>`}
        <div class="space-y-1 max-w-xs">
          <p class="text-sm font-bold text-white">${escapeHtml(t('wc_qr_ready_title'))}</p>
          <p class="text-xs text-slate-400 leading-relaxed">${t('wc_qr_ready_hint_html')}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${wcQuickLinks.map(item => `
          <a href="${escapeAttr(item.href)}" target="_top" rel="noopener noreferrer" class="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-100 transition">
            <span class="w-6 h-6 rounded-md bg-slate-800 text-amber-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">${escapeHtml(item.badge)}</span>
            <span class="truncate">${escapeHtml(item.name)}</span>
          </a>
        `).join('')}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btnCopyWcUri" onclick="copyWalletConnectUri()" class="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer">
          <i class="fa-regular fa-copy"></i><span>${escapeHtml(t('wc_btn_copy_qr'))}</span>
        </button>
        <button type="button" onclick="cancelWalletConnectFlow()" class="min-h-[44px] px-3 py-2 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-semibold text-slate-400 hover:text-white flex items-center justify-center gap-1.5 transition cursor-pointer">
          <i class="fa-solid fa-arrow-left"></i><span>${escapeHtml(t('wc_btn_back'))}</span>
        </button>
      </div>
    </div>`;
}

function openConnectWalletModal() {
  try { window.dispatchEvent(new Event("eip6963:requestProvider")); } catch (_) {}
  const modal = ensureWalletModalDOM();
  renderWalletModalContent();
  modal.classList.remove('hidden');
}

function closeConnectWalletModal() {
  walletConnectAttemptSeq++;
  activeWalletConnectUri = "";
  const modal = $('modalConnectWallet');
  if (modal) modal.classList.add('hidden');
}

function cancelWalletConnectFlow() {
  walletConnectAttemptSeq++;
  activeWalletConnectUri = "";
  renderWalletModalContent();
}

async function copyCurrentHostnameForReown() {
  const host = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  if (!host) return;
  if (await copyTextWithResult(host)) {
    return showToast(t('wc_toast_domain_copied'), t('wc_toast_domain_copied_msg', { host }), "success");
  }
  showToast(t('wc_toast_manual_copy'), t('wc_toast_domain_manual_msg', { host }), "info");
}
async function copyWalletConnectUri() {
  if (!activeWalletConnectUri) return;
  if (await copyTextWithResult(activeWalletConnectUri)) {
    return showToast(t('wc_toast_qr_copied'), t('wc_toast_qr_copied_msg'), "success");
  }
  showToast(t('wc_toast_copy_fail'), t('wc_toast_qr_copy_fail_msg'), "warning");
}
async function copyCurrentPageUrlForMobileWallet() {
  const url = typeof window !== "undefined" ? window.location.href : "";
  if (!url) return;
  if (await copyTextWithResult(url)) {
    return showToast(t('wc_toast_link_copied'), t('wc_toast_link_copied_msg'), "success");
  }
  showToast(t('wc_toast_manual_copy'), t('wc_toast_url_manual_msg', { url }), "info");
}

function createSafeWalletConnectStorage() {
  const PREFIX = "IVG_WC2_";
  const mem = new Map();
  let useLs = false;
  try {
    const probeKey = PREFIX + "__probe__";
    localStorage.setItem(probeKey, "1");
    localStorage.removeItem(probeKey);
    useLs = typeof localStorage.key === "function";
  } catch (_) {
    useLs = false;
  }
  const parseStored = raw => {
    if (raw === null || raw === undefined) return undefined;
    try { return JSON.parse(raw); } catch (_) { return raw; }
  };
  return {
    async getKeys() {
      if (!useLs) return Array.from(mem.keys());
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
        }
        return keys;
      } catch (_) {
        useLs = false;
        return Array.from(mem.keys());
      }
    },
    async getEntries() {
      const keys = await this.getKeys();
      const out = [];
      for (const k of keys) {
        const v = await this.getItem(k);
        if (v !== undefined) out.push([k, v]);
      }
      return out;
    },
    async getItem(key) {
      const k = String(key);
      if (!useLs) return mem.has(k) ? parseStored(mem.get(k)) : undefined;
      try {
        return parseStored(localStorage.getItem(PREFIX + k));
      } catch (_) {
        useLs = false;
        return mem.has(k) ? parseStored(mem.get(k)) : undefined;
      }
    },
    async setItem(key, value) {
      const k = String(key);
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      mem.set(k, serialized);
      if (!useLs) return;
      try {
        localStorage.setItem(PREFIX + k, serialized);
      } catch (_) {
        useLs = false;
      }
    },
    async removeItem(key) {
      const k = String(key);
      mem.delete(k);
      if (!useLs) return;
      try {
        localStorage.removeItem(PREFIX + k);
      } catch (_) {
        useLs = false;
      }
    }
  };
}

const IVG_CORE_SCRIPT_BASE_URL = (() => {
  try {
    const cur = (typeof document !== "undefined" && document.currentScript?.src)
      || (typeof document !== "undefined" && Array.from(document.scripts || []).find(s => /ivanguard-core\.js/i.test(s.src || ""))?.src)
      || "";
    if (cur) return new URL("./", cur).href;
  } catch (_) {}
  return "./";
})();

const _inFlightScripts = new Map();
function loadExternalScript(url) {
  if (_inFlightScripts.has(url)) return _inFlightScripts.get(url);
  const existing = document.querySelector(`script[src="${url}"]`);
  if (existing && existing.dataset.loaded === "1") return Promise.resolve();
  const p = new Promise((resolve, reject) => {
    if (existing) existing.remove();
    const s = document.createElement("script");
    s.src = url;
    s.async = true;
    try {
      const targetOrigin = new URL(url, window.location.href).origin;
      if (targetOrigin !== window.location.origin) s.crossOrigin = "anonymous";
    } catch (_) {}
    s.onload = () => { s.dataset.loaded = "1"; resolve(); };
    s.onerror = () => { s.remove(); _inFlightScripts.delete(url); reject(new Error(`Gagal memuat ${url}`)); };
    document.head.appendChild(s);
  });
  _inFlightScripts.set(url, p);
  return p;
}

async function loadScriptFromCandidates(urls, extractGlobal, missingErrMsg) {
  let lastErr = null;
  for (const url of urls) {
    try {
      await loadExternalScript(url);
      const mod = extractGlobal();
      if (mod) return mod;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(missingErrMsg);
}

async function loadWalletConnectProviderClass() {
  const pickGlobal = () => {
    const localBundle = typeof window !== "undefined" ? window.__IVG_WC_BUNDLE__ : null;
    const localCls = localBundle?.EthereumProvider || localBundle?.default?.EthereumProvider || localBundle?.default;
    if (localCls && typeof localCls.init === "function") return localCls;
    const ns = typeof window !== "undefined" ? window["@walletconnect/ethereum-provider"] : null;
    const cls = ns?.EthereumProvider || ns?.default?.EthereumProvider || ns?.default;
    return cls && typeof cls.init === "function" ? cls : null;
  };
  const already = pickGlobal();
  if (already) return already;
  if (typeof window !== "undefined") {
    try { if (typeof window.global === "undefined") window.global = window; } catch (_) {}
    try {
      if (!window.process || typeof window.process !== "object") window.process = { env: { NODE_ENV: "production" } };
      else if (!window.process.env || typeof window.process.env !== "object") window.process.env = { NODE_ENV: "production" };
    } catch (_) {}
  }
  if (!walletConnectModulePromise) {
    walletConnectModulePromise = loadScriptFromCandidates([
      `${IVG_CORE_SCRIPT_BASE_URL}ivanguard-wc.js?v=6.0`,
      "https://cdn.jsdelivr.net/npm/@walletconnect/ethereum-provider@2.17.3/dist/index.umd.js",
      "https://unpkg.com/@walletconnect/ethereum-provider@2.17.3/dist/index.umd.js"
    ], pickGlobal, "Modul WalletConnect tidak tersedia").catch(err => {
      walletConnectModulePromise = null;
      throw err;
    });
  }
  return walletConnectModulePromise;
}

async function loadQrCodeGenerator() {
  const wrapGlobal = () => {
    const localGen = typeof window !== "undefined" ? window.__IVG_WC_BUNDLE__?.generateQrSvgDataUrl : null;
    if (typeof localGen === "function") {
      return { async toDataURL(text) { return localGen(String(text || "")); } };
    }
    const fn = typeof window !== "undefined" ? window.qrcode : null;
    if (typeof fn !== "function") return null;
    return {
      async toDataURL(text) {
        const qr = fn(0, "M");
        qr.addData(String(text || ""));
        qr.make();
        const svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      }
    };
  };
  const already = wrapGlobal();
  if (already) return already;
  if (!qrCodeModulePromise) {
    qrCodeModulePromise = loadScriptFromCandidates([
      `${IVG_CORE_SCRIPT_BASE_URL}ivanguard-wc.js?v=6.0`,
      "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js",
      "https://unpkg.com/qrcode-generator@1.4.4/qrcode.min.js"
    ], wrapGlobal, "Generator QR Code tidak tersedia").catch(err => {
      qrCodeModulePromise = null;
      throw err;
    });
  }
  return qrCodeModulePromise;
}

async function initWalletConnectInstance(projectId) {
  if (walletConnectProviderInstance) return walletConnectProviderInstance;
  const EthereumProvider = await loadWalletConnectProviderClass();
  const rawOrigin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  const originUrl = /^https?:\/\//i.test(rawOrigin) ? rawOrigin : "https://mysatpam.com";
  walletConnectProviderInstance = await EthereumProvider.init({
    projectId,
    chains: [SHIDO_CHAIN_ID_NUM],
    optionalChains: [SHIDO_CHAIN_ID_NUM],
    rpcMap: { [SHIDO_CHAIN_ID_NUM]: getEffectiveShidoRpcUrls()[0] },
    showQrModal: false,
    storage: createSafeWalletConnectStorage(),
    metadata: {
      name: "MySatpam — IvanGuard Enterprise V7.0",
      description: "Sistem Patroli NFC Blockchain di Shido Network",
      url: originUrl,
      icons: []
    }
  });
  return walletConnectProviderInstance;
}

async function connectWithWalletConnect() {
  const projectId = getEffectiveWalletConnectProjectId();
  if (!projectId) {
    showToast(t('wc_toast_disabled_title'), t('wc_toast_disabled_msg'), "warning");
    return;
  }
  const attemptId = ++walletConnectAttemptSeq;
  activeWalletConnectUri = "";
  renderWalletQrView('loading');

  let uriTimeoutId = null;
  let relayerRef = null;
  let onRelayerError = null;
  const clearQrWatchers = () => {
    if (uriTimeoutId) { clearTimeout(uriTimeoutId); uriTimeoutId = null; }
    if (relayerRef && onRelayerError && typeof relayerRef.removeListener === "function") {
      try { relayerRef.removeListener('relayer_error', onRelayerError); } catch (_) {}
    }
    relayerRef = null;
    onRelayerError = null;
  };

  try {
    const wcProv = await initWalletConnectInstance(projectId);
    const qrLib = await loadQrCodeGenerator().catch(() => null);
    if (attemptId !== walletConnectAttemptSeq) return;

    let uriDisplayed = false;
    const onDisplayUri = async uri => {
      if (attemptId !== walletConnectAttemptSeq || !uri) return;
      uriDisplayed = true;
      clearQrWatchers();
      activeWalletConnectUri = String(uri);
      let dataUrl = "";
      if (qrLib && typeof qrLib.toDataURL === "function") {
        try {
          dataUrl = await qrLib.toDataURL(activeWalletConnectUri);
        } catch (_) {
          dataUrl = "";
        }
      }
      if (attemptId !== walletConnectAttemptSeq) return;
      renderWalletQrView('ready', { uri: activeWalletConnectUri, dataUrl });
    };

    if (typeof wcProv.on === "function") {
      wcProv.on('display_uri', onDisplayUri);
    }

    relayerRef = wcProv?.signer?.client?.core?.relayer || null;
    if (relayerRef && typeof relayerRef.on === "function") {
      onRelayerError = err => {
        if (attemptId !== walletConnectAttemptSeq || uriDisplayed) return;
        clearQrWatchers();
        const detail = String(err?.message || err || "Relayer error");
        const isDomain = /origin|unauthorized|domain|allowlist|403|3000/i.test(detail);
        renderWalletQrView('error', {
          message: isDomain ? t('wc_qr_err_relayer_domain') : t('wc_qr_err_relayer_net'),
          detail,
          domainHint: isDomain
        });
      };
      relayerRef.on('relayer_error', onRelayerError);
    }

    uriTimeoutId = setTimeout(() => {
      if (attemptId !== walletConnectAttemptSeq || uriDisplayed) return;
      clearQrWatchers();
      renderWalletQrView('error', {
        message: t('wc_qr_err_timeout'),
        detail: t('wc_qr_err_timeout_detail'),
        domainHint: true
      });
    }, 15000);

    try {
      if (wcProv.session && Array.isArray(wcProv.accounts) && wcProv.accounts.length > 0) {
        uriDisplayed = true;
        clearQrWatchers();
      } else if (typeof wcProv.connect === "function") {
        await wcProv.connect();
      } else {
        await wcProv.enable();
      }
    } finally {
      clearQrWatchers();
      if (typeof wcProv.removeListener === "function") {
        try { wcProv.removeListener('display_uri', onDisplayUri); } catch (_) {}
      }
    }

    if (attemptId !== walletConnectAttemptSeq) return;
    closeConnectWalletModal();
    await connectWithProvider(wcProv, {
      silent: false,
      isAutoRestore: false,
      label: t('wc_mobile_label'),
      type: "walletconnect",
      walletId: "walletconnect"
    });
  } catch (err) {
    clearQrWatchers();
    if (attemptId !== walletConnectAttemptSeq) return;
    const detail = String(err?.message || err?.reason || (typeof err === "string" ? err : "") || "Unknown error");
    if (/user rejected|modal closed|cancelled|canceled|proposal expired/i.test(detail)) {
      renderWalletQrView('error', { message: t('wc_qr_err_rejected'), detail });
    } else if (/origin|unauthorized|domain|allowlist|403|3000|invalid project/i.test(detail)) {
      renderWalletQrView('error', {
        message: t('wc_qr_err_domain_unallowed'),
        detail,
        domainHint: true
      });
    } else {
      renderWalletQrView('error', {
        message: t('wc_qr_err_failed'),
        detail,
        domainHint: /socket|relay|ws|network|connect/i.test(detail)
      });
    }
  }
}

async function connectDiscoveredWallet(walletId) {
  const target = getAvailableInjectedWallets().find(w => w.id === walletId);
  if (!target?.provider) {
    showToast(t('mm_toast_unavailable_title'), t('mm_toast_unavailable_msg'), "warning");
    return;
  }
  closeConnectWalletModal();
  await connectWithProvider(target.provider, {
    silent: false,
    isAutoRestore: false,
    label: target.name,
    type: "injected",
    walletId: target.id
  });
}

function openCompanyAdminPanel(compId, skipSync = false) {
  const comp = db.companies[compId];
  if (!comp) return;
  if (connectedMetaMaskAddress && !canAccessCompanyPanel(comp.adminWallet, connectedMetaMaskAddress, db.ownerWallet)) {
    return showToast(t('toast_access_denied'), t('mm_toast_other_admin'), "error");
  }
  db.activeAdminCompanyId = comp.id;
  db.activeAdminSelectedZoneId = comp.zones[0]?.id || null;
  db.activeAdminSelectedPostId = comp.posts.find(p => p.zoneId === db.activeAdminSelectedZoneId)?.id || null;
  saveStateToStorage();
  switchMode('admin');
  if (!skipSync && comp.adminWallet && IVG_PAGE === 'admin') syncFromSmartContract(false);
}

function toggleMetaMask() { connectedMetaMaskAddress ? disconnectMetaMask() : openConnectWalletModal(); }

async function disconnectMetaMask() {
  try { localStorage.setItem(STORAGE_KEY + "_MM_DISCONNECTED", "1"); } catch (_) {}
  try { localStorage.removeItem(LAST_VIEW_KEY); } catch (_) {}
  try { localStorage.removeItem(WALLET_LAST_ID_KEY); } catch (_) {}
  const prevProv = activeEthereumProvider;
  const prevType = activeWalletType;
  connectedMetaMaskAddress = browserProvider = browserSigner = null;
  activeEthereumProvider = null;
  activeWalletLabel = "Wallet";
  activeWalletType = "";
  bindActiveProviderEvents(null);
  headerBrandingUnlocked = false;
  syncHeaderBrandingLockUI();
  db.activeAdminCompanyId = null;
  enforcePrivateDeviceIsolation();
  saveStateToStorage();
  setMetaMaskHeaderUI(null);
  setShortcutVisibility(false);
  updatePendingOwnerBanner();
  if ($('selfRegWallet')) $('selfRegWallet').value = "";
  try {
    if (prevType === "walletconnect" && typeof prevProv?.disconnect === "function") {
      await prevProv.disconnect();
      walletConnectProviderInstance = null;
    } else if (prevProv?.request) {
      await prevProv.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] });
    }
  } catch (_) {}
  showToast(t('mm_toast_disconnected'), t('mm_toast_disconnected_msg'), "info");
  switchMode('guard');
}

async function connectWithProvider(provider, opts = {}) {
  const silent = Boolean(opts.silent);
  const isAutoRestore = Boolean(opts.isAutoRestore);
  const label = String(opts.label || detectInjectedWalletName(provider) || "Wallet");
  const type = String(opts.type || "injected");
  const walletId = String(opts.walletId || "");
  if (!provider || typeof provider.request !== "function") {
    if (!silent) openConnectWalletModal();
    return;
  }
  try {
    if (!silent && !isAutoRestore && type !== "walletconnect") {
      showToast(t('mm_toast_connecting', { label }), t('mm_toast_connecting_msg', { label }), "info");
    }
    browserProvider = new ethers.BrowserProvider(provider);
    let accounts = [];
    if (isAutoRestore) {
      accounts = await browserProvider.send('eth_accounts', []);
    } else if (type === "walletconnect") {
      accounts = Array.isArray(provider.accounts) && provider.accounts.length
        ? provider.accounts
        : await browserProvider.send('eth_accounts', []);
    } else {
      if (!silent && localStorage.getItem(STORAGE_KEY + "_MM_DISCONNECTED") === "1") {
        const prev = await browserProvider.send('eth_accounts', []).catch(() => []);
        if (prev?.length) {
          await provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] }).catch(() => {});
        }
      }
      accounts = await browserProvider.send('eth_requestAccounts', []);
    }
    if (!accounts?.length) {
      if (!silent) showToast(t('mm_toast_cancelled'), t('mm_toast_cancelled_msg', { label }), "warning");
      return;
    }
    if (!isAutoRestore) {
      try { localStorage.removeItem(STORAGE_KEY + "_MM_DISCONNECTED"); } catch (_) {}
    }
    activeEthereumProvider = provider;
    activeWalletLabel = label;
    activeWalletType = type;
    if (walletId) {
      try { localStorage.setItem(WALLET_LAST_ID_KEY, walletId); } catch (_) {}
    }
    bindActiveProviderEvents(provider);

    let switchedOk = true;
    const beforeSwitchCid = await readProviderChainId(provider);
    if (beforeSwitchCid !== '' && !isShidoChainId(beforeSwitchCid)) {
      switchedOk = await ensureProviderOnShidoChain(provider);
      if (switchedOk) {
        browserProvider = new ethers.BrowserProvider(provider);
      }
    }

    browserSigner = await browserProvider.getSigner();
    connectedMetaMaskAddress = await browserSigner.getAddress();
    setMetaMaskHeaderUI(connectedMetaMaskAddress);
    updateWalletNetworkDot(switchedOk ? 'green' : 'red', switchedOk ? t('wallet_net_connected', { wallet: label }) : t('wallet_net_wrong'));
    if ($('selfRegWallet')) $('selfRegWallet').value = connectedMetaMaskAddress;
    if (silent) return;

    try {
      const readProv = await ensureWorkingRpcProvider(false);
      const readContract = getContract(readProv);
      const [ownerAddr, pendingAddr, hdr] = await Promise.all([
        withTimeout(readContract.platformOwner(), 10000),
        withTimeout(readContract.pendingPlatformOwner(), 8000).catch(() => ethers.ZeroAddress),
        fetchCompanyHeaderCompat(readProv, connectedMetaMaskAddress)
      ]);
      const cData = hdr.cData;
      const isOwner = Boolean(ownerAddr && ownerAddr.toLowerCase() === connectedMetaMaskAddress.toLowerCase());
      if (ownerAddr && ownerAddr !== ethers.ZeroAddress) db.ownerWallet = ownerAddr;
      db.pendingOwnerWallet = pendingAddr && pendingAddr !== ethers.ZeroAddress ? pendingAddr : "";
      platformMetaCachedAt = Date.now();
      updatePendingOwnerBanner();

      const preserveOwnerAdminTarget = Boolean(
        isOwner && IVG_PAGE === 'admin' && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]
      );
      let matchedComp = null;
      if (cData?.isRegistered) {
        matchedComp = Object.values(db.companies).find(c => c.adminWallet?.toLowerCase() === connectedMetaMaskAddress.toLowerCase());
        if (!matchedComp) {
          const key = `PT_${connectedMetaMaskAddress.slice(2, 8).toUpperCase()}`;
          matchedComp = db.companies[key] = createEmptyCompany(key, cData.name || t('common_new_company'), connectedMetaMaskAddress);
        }
        matchedComp.adminWallet = connectedMetaMaskAddress;
        if (hdr.snap) applyCompanySnapshotV6(matchedComp, hdr.snap);
        else applyCompanyHeaderFromChain(matchedComp, cData);
        if (!preserveOwnerAdminTarget) db.activeAdminCompanyId = matchedComp.id;
      } else if (!preserveOwnerAdminTarget) {
        db.activeAdminCompanyId = null;
      }
      if (!isOwner) enforcePrivateDeviceIsolation();
      scheduleSaveState();
      setShortcutVisibility(isOwner);

      const preloadForActiveTarget = (
        hdr?.snap?.company?.isRegistered &&
        db.activeAdminCompanyId &&
        String(db.companies[db.activeAdminCompanyId]?.adminWallet || "").toLowerCase() === String(hdr.snap.company.adminWallet || "").toLowerCase()
      ) ? hdr.snap : null;

      if (isOwner) {
        if (IVG_PAGE === 'admin' && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) {
          await syncFromSmartContract(false, false, preloadForActiveTarget);
        } else {
          if (matchedComp) db.activeAdminCompanyId = matchedComp.id;
          switchMode('owner');
          if (IVG_PAGE === 'owner') {
            await syncFromSmartContract(false, true, preloadForActiveTarget);
            if (!isAutoRestore) showToast(t('mm_toast_owner_detected'), matchedComp ? t('mm_toast_owner_both') : t('mm_toast_owner_welcome'), "success");
          }
        }
      } else if (matchedComp) {
        if (IVG_PAGE === 'admin') {
          db.activeAdminCompanyId = matchedComp.id;
          db.activeAdminSelectedZoneId = matchedComp.zones[0]?.id || null;
          db.activeAdminSelectedPostId = matchedComp.posts.find(p => p.zoneId === db.activeAdminSelectedZoneId)?.id || null;
          try { localStorage.setItem(LAST_VIEW_KEY, 'admin'); } catch (_) {}
          if (!isAutoRestore) showToast(t('mm_toast_admin_verified'), t('mm_toast_admin_welcome', { name: matchedComp.name }), "success");
          await syncFromSmartContract(false, false, preloadForActiveTarget);
        } else {
          openCompanyAdminPanel(matchedComp.id, true);
        }
      } else {
        switchMode('register');
        if (IVG_PAGE === 'register') {
          if (!isAutoRestore) showToast(t('mm_toast_connected'), t('mm_toast_register_hint'), "info");
        }
      }
    } catch (_) {
      const cachedIsOwner = Boolean(db.ownerWallet && connectedMetaMaskAddress && db.ownerWallet.toLowerCase() === connectedMetaMaskAddress.toLowerCase());
      const cachedComp = Object.values(db.companies).find(c => c.adminWallet?.toLowerCase() === connectedMetaMaskAddress.toLowerCase());
      setShortcutVisibility(cachedIsOwner);
      if (IVG_PAGE === 'owner' && cachedIsOwner) {
        if (typeof renderOwnerPanel === 'function') renderOwnerPanel();
      } else if (IVG_PAGE === 'admin' && (cachedComp || (cachedIsOwner && db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]))) {
        openCompanyAdminPanel((cachedComp && !cachedIsOwner) ? cachedComp.id : (db.activeAdminCompanyId || cachedComp.id), true);
      } else {
        switchMode('register');
      }
      showToast(t('mm_toast_connected'), t('mm_toast_contract_read_fail'), "warning");
    }
  } catch (_) {
    if (!silent) showToast(t('mm_toast_connect_fail', { label }), t('mm_toast_unlock_wallet', { label }), "warning");
  }
}

async function submitSelfServiceCompany() {
  const rawId = $('selfRegId').value.trim().toUpperCase().replace(/\s+/g, '_');
  const name = $('selfRegName').value.trim();
  const shiftMode = Number($('selfRegShiftMode').value);
  const dep = Math.max(0, parseFloat($('selfRegDeposit').value) || 0);
  const tzOffset = getLocalTzOffsetInt8();
  if (!rawId || !name) return showToast(t('reg_err_incomplete'), t('reg_err_incomplete_msg'), "warning");
  if (utf8ByteLength(name) > 128) return showToast(t('reg_err_name_long'), t('reg_err_name_long_msg'), "warning");

  const signer = await ensureConnectedShidoSigner({
    openModal: true,
    missingTitleKey: 'reg_err_wallet',
    missingMsgKey: 'reg_err_wallet_msg',
    missingType: 'error'
  });
  if (!signer) return;

  const regReadProv = await ensureWorkingRpcProvider(false).catch(() => browserProvider || signer);
  const { cData: existing, snap: existingSnap } = await fetchCompanyHeaderCompat(regReadProv, connectedMetaMaskAddress);
  const alreadyOnChain = Boolean(existing?.isRegistered);

  if (!alreadyOnChain) {
    const txHash = await trySendOnChainTx(
      "registerCompanyWithWallet",
      [name, shiftMode, 360, shiftMode === 2 ? 1020 : 840, 1320, tzOffset],
      String(dep), t('reg_tx_summary', { name })
    );
    if (!txHash) return;
  }

  const comp = createEmptyCompany(rawId, name, connectedMetaMaskAddress);
  if (alreadyOnChain) {
    if (existingSnap?.company?.isRegistered) applyCompanySnapshotV6(comp, existingSnap);
    else applyCompanyHeaderFromChain(comp, existing);
  } else {
    const fee = dep * (db.platformFeeBps / 10000);
    comp.gasTank = Math.max(0, dep - fee);
    comp.shiftRule = { mode: shiftMode, shift1Start: "06:00", shift2Start: shiftMode === 2 ? "17:00" : "14:00", shift3Start: "22:00", timezoneOffset: tzOffset };
  }
  db.companies[rawId] = comp;
  db.activeAdminCompanyId = rawId;
  enforcePrivateDeviceIsolation();
  saveStateToStorage();

  setShortcutVisibility(isConnectedPlatformOwner());
  openCompanyAdminPanel(rawId, true);
  showToast(t('reg_success_title'), t('reg_success_msg', { name: comp.name }), "success");
}


// Shared NFC Role & Guard Scope Helpers
function guardDailyKey(username, nfcHash, dateKey) {
  return `${String(username || "").trim().toLowerCase()}:${normalizeNfcUid(nfcHash)}:${dateKey}`;
}

const isPoskoTag = nfc => Boolean(nfc) && Number(nfc.tagType) === 2 && nfc.isPosko !== false;
function getNfcRole(nfc) {
  const t = Number(nfc?.tagType ?? 1);
  if (t === 0) return 'SUB';
  if (t === 2) return nfc?.isPosko === false ? 'PATROL_POINT' : 'PATROL_POSKO';
  return 'POST_MASTER';
}
function formatTagTypeLabel(tagType, isPosko = true) {
  const tt = Number(tagType ?? 1);
  if (tt === 2) return t(isPosko === false ? 'tag_type_patrol_pt' : 'tag_type_posko');
  return t(tt === 1 ? 'tag_type_master' : 'tag_type_sub');
}
const formatNfcRoleLabel = nfc => formatTagTypeLabel(nfc?.tagType, nfc?.isPosko);
const formatDutyTypeLabel = dutyType => t(Number(dutyType) === 2 ? 'duty_type_patrol' : (Number(dutyType) === 1 ? 'duty_type_static' : 'duty_type_none'));

function getGuardScopeSummary(comp, guard) {
  const dutyType = Number(guard.dutyType || 0);
  const since = guard.dutyUpdatedAt ? t('scope_since', { date: getCompanyLocalParts(comp, new Date(Number(guard.dutyUpdatedAt) * 1000)).dateKey }) : "";
  if (dutyType === 2) {
    const zName = comp.zones.find(z => z.id === guard.currentZoneId)?.name || t('scope_cross_post');
    return t('scope_patrol_fmt', { zone: zName, since });
  }
  if (dutyType === 1 && guard.currentPostId) {
    const pName = comp.posts.find(p => p.id === guard.currentPostId)?.name || "-";
    const zName = comp.zones.find(z => z.id === guard.currentZoneId)?.name || "-";
    return t('scope_static_fmt', { post: pName, zone: zName, since });
  }
  return t('scope_none');
}

// Shared Tx History & Company Sync Code Modals
function openTxHistoryModal() {
  ensureTxHistoryModalDOM();
  $('txHistoryListContainer').innerHTML = txLogHistory.length === 0
    ? `<div class="p-4 text-center text-slate-400">${escapeHtml(t('tx_empty'))}</div>`
    : txLogHistory.map(item => {
      const hashHtml = /^0x[0-9a-fA-F]{64}$/.test(item.txHash)
        ? `<a href="${SHIDO_EXPLORER_URL}/tx/${item.txHash}" target="_blank" rel="noopener noreferrer" class="font-mono text-[10px] text-emerald-400 underline">${item.txHash.slice(0, 12)}... ↗</a>`
        : `<span class="font-mono text-[10px] text-sky-400">${escapeHtml(String(item.txHash).slice(0, 12))}...</span>`;
      return `<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center gap-2"><div><span class="font-mono font-bold text-emerald-400">${escapeHtml(item.method)}()</span><p class="text-slate-200">${escapeHtml(item.detail)}</p><span class="text-[10px] text-slate-400 font-mono">${escapeHtml(item.time)} • ${escapeHtml(item.mode)}</span></div>${hashHtml}</div>`;
    }).join('');
  $('modalTxHistory').classList.remove('hidden');
}
function closeTxHistoryModal() { $('modalTxHistory')?.classList.add('hidden'); }

function exportCompanySyncCode() {
  const comp = db.companies[db.activeAdminCompanyId];
  if (!comp) return showToast(t('common_failed'), t('sync_copy_no_comp'), "error");
  const payload = {
    ...comp, allHistoryLogs: [], guardDailyRecords: {},
    nfcs: comp.nfcs.map(n => ({ ...n, dailyRecords: {} })),
    guards: comp.guards.map(({ username, name, dutyType, currentZoneId, currentPostId, dutyUpdatedAt, stealthAddress }) => ({ username, name, dutyType: Number(dutyType || 0), currentZoneId: currentZoneId || "", currentPostId: currentPostId || "", dutyUpdatedAt: Number(dutyUpdatedAt || 0), stealthAddress: stealthAddress || "" })),
    leaders: (comp.leaders || []).map(({ username, name, dutyUpdatedAt, stealthAddress }) => ({ username, name, role: "pimpinan", dutyUpdatedAt: Number(dutyUpdatedAt || 0), stealthAddress: stealthAddress || "" }))
  };
  copyToClipboard(`SHIDOGUARD_SYNC::${utf8ToBase64(JSON.stringify(payload))}`);
  showToast(t('sync_copy_ok'), t('sync_copy_ok_msg'), "success");
}

function importCompanySyncCode() {
  const inp = $('inputImportSyncCode');
  if (inp) inp.value = '';
  $('modalImportSyncCode')?.classList.remove('hidden');
  setTimeout(() => inp?.focus(), 40);
}

function submitImportSyncModal() {
  const code = String($('inputImportSyncCode')?.value || '').trim();
  if (!code) return showToast(t('sync_empty_title'), t('sync_empty_msg'), "warning");
  if (applyImportedCompanySyncCode(code)) closeImportSyncModal();
}

function applyImportedCompanySyncCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code.startsWith("SHIDOGUARD_SYNC::")) {
    showToast(t('sync_invalid_title'), t('sync_invalid_msg'), "error");
    return false;
  }
  try {
    const comp = JSON.parse(base64ToUtf8(code.replace("SHIDOGUARD_SYNC::", "").trim()));
    if (!comp?.id) {
      showToast(t('sync_fail_title'), t('sync_fail_incomplete'), "error");
      return false;
    }
    normalizeCompanyState(comp, comp.id);
    db.companies[comp.id] = comp;
    if (comp.adminWallet && EVM_ADDR_RE.test(comp.adminWallet)) {
      saveLockedTenant({
        id: comp.id,
        adminWallet: comp.adminWallet,
        name: comp.name,
        headerBujpName: comp.headerBujpName,
        headerBujpLogoUrl: comp.headerBujpLogoUrl,
        heroCompanyName: comp.heroCompanyName,
        heroCompanyLogoUrl: comp.heroCompanyLogoUrl
      });
    }
    enforcePrivateDeviceIsolation();
    saveStateToStorage();
    if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
    applyBujpBrandingUI(comp);
    if ($('guardLoginCompInput')) $('guardLoginCompInput').value = comp.id;
    showToast(t('sync_loaded_title'), t('sync_loaded_msg', { name: getCompanyDisplayName(comp) }), "success");
    return true;
  } catch (_) {
    showToast(t('sync_fail_title'), t('sync_fail_corrupt'), "error");
    return false;
  }
}


// =========================================================================
// 12. BOOTSTRAP & SESSION RESTORE
// =========================================================================
async function restoreMetaMaskSessionOnLoad() {
  if (localStorage.getItem(STORAGE_KEY + "_MM_DISCONNECTED") === "1") return false;
  const lastWalletId = (() => {
    try { return String(localStorage.getItem(WALLET_LAST_ID_KEY) || "").trim(); } catch (_) { return ""; }
  })();

  if (lastWalletId === "walletconnect") {
    const wcPid = getEffectiveWalletConnectProjectId();
    if (wcPid) {
      try {
        const wcProv = await initWalletConnectInstance(wcPid);
        if (Array.isArray(wcProv.accounts) && wcProv.accounts.length > 0) {
          await connectWithProvider(wcProv, {
            silent: false,
            isAutoRestore: true,
            label: "Wallet HP (WalletConnect)",
            type: "walletconnect",
            walletId: "walletconnect"
          });
          return true;
        }
      } catch (_) {}
    }
  }

  const wallets = getAvailableInjectedWallets();
  const preferred = (lastWalletId && wallets.find(w => w.id === lastWalletId)) || wallets[0];
  const prov = preferred?.provider || (typeof window !== "undefined" ? window.ethereum : null);
  if (!prov || typeof prov.request !== "function") return false;
  try {
    const accs = await prov.request({ method: 'eth_accounts' });
    if (accs?.length) {
      await connectWithProvider(prov, {
        silent: false,
        isAutoRestore: true,
        label: preferred?.name || detectInjectedWalletName(prov),
        type: "injected",
        walletId: preferred?.id || lastWalletId
      });
      return true;
    }
  } catch (_) {}
  return false;
}

function restoreGuardSessionOnLoad() {
  const saved = loadGuardSession();
  if (!saved) return null;
  const savedAdmin = String(saved.adminWallet || "").trim().toLowerCase();
  let comp =
    db.companies[saved.compId] ||
    (savedAdmin ? Object.values(db.companies).find(c => String(c.adminWallet || "").trim().toLowerCase() === savedAdmin) : null) ||
    (lockedTenant?.id ? db.companies[lockedTenant.id] : null);

  // Jika cache localStorage kosong/terpotong tapi sesi satpam masih valid, buat kerangka PT sementara agar tidak auto-logout sebelum sync on-chain selesai
  if (!comp && (saved.compId || lockedTenant?.id)) {
    const compId = lockedTenant?.id || saved.compId;
    const adminW = saved.adminWallet || lockedTenant?.adminWallet || "";
    comp = createEmptyCompany(compId, lockedTenant?.name || compId, adminW);
    db.companies[compId] = comp;
  }
  if (!comp) return null;

  // Pastikan compId di sesi selalu sinkron dengan ID perusahaan kanonik (termasuk setelah ?pt=... atau rename saat sync)
  const syncedSession = {
    ...saved,
    compId: comp.id,
    adminWallet: comp.adminWallet || saved.adminWallet
  };
  if (!findActiveAccount(comp, syncedSession)) {
    if (syncedSession.role === "pimpinan") {
      if (!Array.isArray(comp.leaders)) comp.leaders = [];
      comp.leaders.push({
        username: syncedSession.username,
        name: syncedSession.guardName || syncedSession.username,
        role: "pimpinan",
        dutyUpdatedAt: 0,
        stealthAddress: syncedSession.stealthAddress || ""
      });
    } else {
      comp.guards.push({
        username: syncedSession.username,
        name: syncedSession.guardName || syncedSession.username,
        role: "guard",
        dutyType: 0,
        currentZoneId: "",
        currentPostId: "",
        dutyUpdatedAt: 0,
        stealthAddress: syncedSession.stealthAddress || ""
      });
    }
  }
  if (syncedSession.compId !== saved.compId || syncedSession.adminWallet !== saved.adminWallet) {
    saveGuardSession(syncedSession);
  }
  return syncedSession;
}

function applyUrlInfraOverrides(searchStr) {
  try {
    const params = new URLSearchParams(searchStr || '');
    const rawRpc = String(params.get('rpc') || '').trim();
    if (rawRpc) {
      if (/^(default|reset|off|clear)$/i.test(rawRpc)) {
        try { localStorage.removeItem(CUSTOM_RPC_KEY); } catch (_) {}
      } else {
        const normRpc = normalizeRpcEndpointUrl(rawRpc);
        if (normRpc) {
          try { localStorage.setItem(CUSTOM_RPC_KEY, normRpc); } catch (_) {}
        }
      }
      resetRpcProviderSelection();
    }
    const rawIdx = String(params.get('idx') || '').trim();
    if (rawIdx) {
      const targetId = activeGuardSession?.compId || lockedTenant?.id || db.activeAdminCompanyId || '';
      const comp = targetId ? db.companies[targetId] : null;
      if (comp) {
        if (/^(default|reset|off|clear)$/i.test(rawIdx)) {
          delete comp.customIndexerUrl;
          delete comp.lastSyncedTotalLogs;
        } else {
          const normIdx = normalizeIndexerLogsUrl(rawIdx);
          if (normIdx && comp.customIndexerUrl !== normIdx) {
            comp.customIndexerUrl = normIdx;
            delete comp.lastSyncedTotalLogs;
          }
        }
        scheduleSaveState();
      }
    }
  } catch (_) {}
}

async function bootIvanGuardApp() {
  if (typeof initThemeAndI18nUI === 'function') initThemeAndI18nUI();
  // 1. Muat sesi satpam lebih dulu agar pemindahan ID tenant ikut memigrasikan sesi aktif
  activeGuardSession = loadGuardSession();

  // 2. Cek Link Portal Khusus Perusahaan (?pt=KODE&w=0x...) atau kunci portal tersimpan (abaikan jika sesi aktif PT berbeda)
  const rawUrlTenant = parsePrivatePortalParams(window.location.search);
  const urlTenantAllowed = Boolean(
    rawUrlTenant &&
    (!activeGuardSession?.adminWallet || String(activeGuardSession.adminWallet).toLowerCase() === rawUrlTenant.adminWallet.toLowerCase())
  );
  const urlTenant = urlTenantAllowed ? rawUrlTenant : null;
  if (urlTenant) {
    saveLockedTenant(urlTenant);
  } else {
    lockedTenant = loadLockedTenant();
  }
  if (lockedTenant) {
    ensureLockedTenantCompanyInDb(lockedTenant);
  }
  applyUrlInfraOverrides(window.location.search);

  // 3. Pulihkan sesi satpam secara tangguh (tahan refresh, cache penuh, perubahan comp.id & case username)
  activeGuardSession = restoreGuardSessionOnLoad();

  // === MULTI-PAGE MODE (login.html / satpam.html / register.html / admin.html / owner.html) ===
  const bootDirty = Boolean(urlTenant);
  if (IVG_PAGE === 'pimpinan') {
    if (!activeGuardSession || activeGuardSession.role !== 'pimpinan') {
      navigateIvgPage(activeGuardSession ? 'satpam' : 'login', window.location.search);
      return;
    }
    const prevAdmId = db.activeAdminCompanyId;
    db.activeAdminCompanyId = activeGuardSession.compId;
    if (enforcePrivateDeviceIsolation() || bootDirty || prevAdmId !== db.activeAdminCompanyId) scheduleSaveState();
    initContractBannerUI();
    updateNetworkUI();
    const pComp = db.companies[activeGuardSession.compId];
    if (pComp) {
      await loadCompanyArchiveFromIDB(pComp);
      if (typeof initPimpinanPanel === 'function') initPimpinanPanel();
    }
    applyBujpBrandingUI();
    initShidoRpcReader();
    return;
  }

  if (IVG_PAGE === 'satpam') {
    if (!activeGuardSession) {
      navigateIvgPage('login', window.location.search);
      return;
    }
    if (activeGuardSession.role === 'pimpinan') {
      navigateIvgPage('pimpinan', window.location.search);
      return;
    }
    if (enforcePrivateDeviceIsolation() || bootDirty) scheduleSaveState();
    initContractBannerUI();
    updateNetworkUI();
    applyBujpBrandingUI();
    startClockTicker();
    if (typeof initGuardSelectors === 'function') initGuardSelectors();
    if (typeof refreshGuardView === 'function') refreshGuardView();
    initShidoRpcReader();
    return;
  }

  if (IVG_PAGE === 'login') {
    if (activeGuardSession) {
      navigateIvgPage(activeGuardSession.role === 'pimpinan' ? 'pimpinan' : 'satpam', window.location.search);
      return;
    }
    if (enforcePrivateDeviceIsolation() || bootDirty) scheduleSaveState();
    initContractBannerUI();
    if (typeof renderGuardLoginTenantUI === 'function') renderGuardLoginTenantUI();
    updateNetworkUI();
    applyBujpBrandingUI();
    const restoredMM = await restoreMetaMaskSessionOnLoad();
    if (!restoredMM) initShidoRpcReader();
    return;
  }

  if (IVG_PAGE === 'admin') {
    initContractBannerUI();
    updateNetworkUI();
    if (db.activeAdminCompanyId && db.companies[db.activeAdminCompanyId]) {
      await loadCompanyArchiveFromIDB(db.companies[db.activeAdminCompanyId]);
      if (typeof initAdminPanel === 'function') initAdminPanel();
    }
    applyBujpBrandingUI();
    const restoredMM = await restoreMetaMaskSessionOnLoad();
    if (!restoredMM) {
      try { localStorage.removeItem(LAST_VIEW_KEY); } catch (_) {}
      if (enforcePrivateDeviceIsolation()) saveStateToStorage();
      navigateIvgPage('login');
    }
    return;
  }

  if (IVG_PAGE === 'owner') {
    initContractBannerUI();
    updateNetworkUI();
    if (typeof renderOwnerPanel === 'function') renderOwnerPanel();
    applyBujpBrandingUI();
    const restoredMM = await restoreMetaMaskSessionOnLoad();
    if (!restoredMM) {
      try { localStorage.removeItem(LAST_VIEW_KEY); } catch (_) {}
      if (enforcePrivateDeviceIsolation()) saveStateToStorage();
      navigateIvgPage('login');
    }
    return;
  }

  if (IVG_PAGE === 'register') {
    if (enforcePrivateDeviceIsolation() || bootDirty) scheduleSaveState();
    initContractBannerUI();
    updateNetworkUI();
    applyBujpBrandingUI();
    const restoredMM = await restoreMetaMaskSessionOnLoad();
    if (!restoredMM) initShidoRpcReader();
    return;
  }

  navigateIvgPage(activeGuardSession ? (activeGuardSession.role === 'pimpinan' ? 'pimpinan' : 'satpam') : 'login', window.location.search);
}

if (typeof document !== 'undefined' && IVG_PAGE && IVG_PAGE !== 'router') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootIvanGuardApp);
  } else {
    setTimeout(bootIvanGuardApp, 0);
  }
}
