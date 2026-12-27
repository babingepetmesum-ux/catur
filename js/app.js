(function () {
  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  const state = {
    chess: null,
    mode: "ai", // 'ai' | 'casual-p2p' | 'tournament'
    playerColor: "w",
    flipped: false,
    selectedSquare: null,
    legalTargets: [],
    lastMove: null,
    pendingPromotion: null,
    gameOver: false,
    gameResult: null, // { winnerColor, winnerAddress, reason }

    // AI config
    aiDifficulty: 2,
    aiColor: "b",
    aiThinking: false,
    aiMoveToken: 0,

    // Clock
    timeControlStr: "0|0",
    baseMs: 0,
    incMs: 0,
    whiteTimeMs: 0,
    blackTimeMs: 0,
    clockStarted: false,
    lastTickAt: null,
    clockTimerId: null,
    lastTopClockStr: "",
    lastBottomClockStr: "",
    oppZeroSince: 0,

    // Casual & Tournament P2P
    p2pOpponentName: "Menunggu Lawan...",
    p2pConnected: false,
    p2pSeq: 0,
    remoteSeq: 0,
    lockedPeerId: null,
    lockedClientId: null,
    p2pJoining: false,
    drawOfferPending: false,
    rematchRequestPending: false,
    lastIncomingPromptAt: 0,

    // Tournament
    activeTournament: null,
    activeMatchId: 1,
    opponentWallet: null,
    lastBundle: null,
    lastAutoAudit: null,
    autoAuditHistory: [],
    lastServerMatchAudit: null,
    peerAuditNotice: null,
    tourneyFilter: "active",
    cachedTournaments: [],
    serverMatchKey: null,
    tourneySocket: null,
    tourneyServerStates: {},
    pendingClaimTournamentId: null,
    pendingSponsorTournamentId: null,
    signatures: { w: null, b: null, pgnHash: null, winnerAddr: null, deadline: null },

    // 3D Camera state
    camera: {
      tilt: 48,
      yaw: 34,
      zoom: 0.90,
      orbitMode: false,
      justDragged: false,
      facingBucket: ""
    },
    pendingAnim: null,
    showRoleMarkers: localStorage.getItem("mysatpam_role_markers_v1") !== "0"
  };

  const ROLE_MARKERS_STORAGE_KEY = "mysatpam_role_markers_v1";
  const CAMERA_STORAGE_KEY = "shidochess_camera_v3";
  const PROFILES_STORAGE_KEY = "mysatpam_profiles_v1";
  const CAMERA_PRESETS = {
    flat: { tilt: 0, yaw: 0, zoom: 1.0 },
    classic3d: { tilt: 42, yaw: 0, zoom: 0.94 },
    fantasy34: { tilt: 48, yaw: 34, zoom: 0.90 }
  };

  // DOM & i18n helpers
  const $ = (id) => document.getElementById(id);
  const T = (key, vars) => (window.ChessI18n ? window.ChessI18n.t(key, vars) : key);
  const sideLabel = (col) => (col === "w" ? T("color_white") : T("color_black"));
  const resolveReasonText = (spec) => {
    if (spec && typeof spec === "object" && spec.key) {
      const vars = { ...(spec.vars || {}) };
      if (vars.sideColor) vars.side = sideLabel(vars.sideColor);
      return T(spec.key, vars);
    }
    return String(spec || "");
  };

  function syncLangSwitchUI() {
    const lang = window.ChessI18n ? window.ChessI18n.getLang() : "id";
    if ($("btnLangId")) {
      $("btnLangId").classList.toggle("active", lang === "id");
      $("btnLangId").setAttribute("aria-pressed", String(lang === "id"));
    }
    if ($("btnLangEn")) {
      $("btnLangEn").classList.toggle("active", lang === "en");
      $("btnLangEn").setAttribute("aria-pressed", String(lang === "en"));
    }
  }

  function refreshLanguageUI() {
    if (window.ChessI18n) window.ChessI18n.applyDom();
    syncLangSwitchUI();
    syncCameraUI(false);
    if ($("p2pDisplayName")) {
      const curName = $("p2pDisplayName").value.trim();
      if (!curName || curName === "Pemain" || curName === "Player") {
        $("p2pDisplayName").value = T("player_default");
      }
    }
    if (window.ShidoWeb3) refreshWalletHeader();
    updateTourneyPrizePreview();
    if ($("p2pStatusBox")) {
      if (state.p2pConnected) {
        $("p2pStatusBox").textContent = T("p2p_connected_status", {
          opp: state.p2pOpponentName,
          side: sideLabel(state.playerColor)
        });
      } else if (window.ChessP2P && window.ChessP2P.roomCode) {
        $("p2pStatusBox").textContent = T("p2p_room_active", {
          code: formatRoomLabel(window.ChessP2P.roomCode)
        });
      }
    }
    syncChatConnectionUI();
    updateP2PRoomButtons();
    renderP2PLobby();
    if (window.ChessPwEmotes && $("pwEmoteGrid")) {
      window.ChessPwEmotes.refreshPickerLabels($("pwEmoteGrid"));
      document.querySelectorAll("#pwQuickEmotes .emote-quick-btn").forEach((btn) => {
        const lbl = window.ChessPwEmotes.getLabel(btn.dataset.pwCode);
        if (lbl) {
          btn.title = lbl;
          btn.setAttribute("aria-label", lbl);
        }
      });
    }
    if ($("tournamentList")) renderFilteredTournamentList();
    renderAutoAuditPanel();
    if (state.lastBundle && window.AntiCheat) {
      const refreshedReport = window.AntiCheat.analyzeBundle(state.lastBundle);
      if (state.lastAutoAudit) state.lastAutoAudit.report = refreshedReport;
      if ($("auditReportBox") && !$("auditReportBox").classList.contains("hidden")) {
        renderAuditReport(refreshedReport);
      }
      if (state.gameOver && state.mode === "tournament") {
        renderGameOverAutoAudit();
      }
    }
    if (state.chess) {
      updateToolbarAndBanners();
      renderPlayerBars();
      renderBoard();
      renderMoves();
      renderStatusPill();
    }
    if (state.gameOver && state.gameResult) {
      const wc = state.gameResult.winnerColor;
      if ($("gameOverTitle")) {
        $("gameOverTitle").textContent =
          wc === "draw"
            ? T("modal_res_draw")
            : wc === "w"
            ? T("modal_res_w")
            : T("modal_res_b");
      }
      if ($("gameOverDesc")) {
        $("gameOverDesc").textContent = resolveReasonText(state.gameResult.reasonSpec || state.gameResult.reason);
      }
      updateSettlementButtons();
    }
    if (state.mode === "tournament" && window.AntiCheat && $("acRiskBadge")) {
      const m = window.AntiCheat.getLiveMetrics();
      $("acLockState").textContent = m.lockedPgn ? T("ac_yes") : T("ac_no");
      $("acRiskBadge").textContent = m.riskLabel;
    }
  }

  function isClassic2DMode() {
    return Boolean(
      window.ChessPiecesTheme && window.ChessPiecesTheme.is2D && window.ChessPiecesTheme.is2D()
    );
  }

  // ---------- Wallet Player Profile Manager ----------
  function loadAllProfiles() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveAllProfiles(map) {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {
      showToast("Gagal menyimpan profil ke penyimpanan browser.", "warn");
    }
  }

  function getWalletProfile(address) {
    if (!address) return null;
    const key = String(address).toLowerCase();
    const all = loadAllProfiles();
    const raw = all[key] && typeof all[key] === "object" ? all[key] : {};
    const defaultName = `${T("player_default")} ${String(address).slice(2, 6).toUpperCase()}`;
    const name = String(raw.name || "").trim().slice(0, 24) || defaultName;
    const rawTitle = String(raw.title || "").trim().slice(0, 36);
    const title =
      !rawTitle || rawTitle === "Ksatria MySatpam" || rawTitle === "MySatpam Knight"
        ? T("profile_default_title")
        : rawTitle;
    const st = raw.stats && typeof raw.stats === "object" ? raw.stats : {};
    const stats = {
      games: Math.max(0, Number(st.games) || 0),
      wins: Math.max(0, Number(st.wins) || 0),
      draws: Math.max(0, Number(st.draws) || 0),
      losses: Math.max(0, Number(st.losses) || 0)
    };
    return {
      address,
      name,
      title,
      stats
    };
  }

  function getActiveWalletProfile() {
    const acc = window.ShidoWeb3 && window.ShidoWeb3.account;
    return acc ? getWalletProfile(acc) : null;
  }

  function updateWalletProfile(address, patch) {
    if (!address) return null;
    const key = String(address).toLowerCase();
    const all = loadAllProfiles();
    const cur = getWalletProfile(address);
    all[key] = {
      name:
        patch.name !== undefined
          ? String(patch.name || "").trim().slice(0, 24) || `Pemain ${String(address).slice(2, 6).toUpperCase()}`
          : cur.name,
      title:
        patch.title !== undefined
          ? String(patch.title || "").trim().slice(0, 36) || "Ksatria MySatpam"
          : cur.title,
      stats: patch.stats || cur.stats
    };
    saveAllProfiles(all);
    return getWalletProfile(address);
  }

  function recordProfileGameOutcome(winnerColor) {
    const acc = window.ShidoWeb3 && window.ShidoWeb3.account;
    if (!acc) return;
    const cur = getWalletProfile(acc);
    const stats = { ...cur.stats, games: cur.stats.games + 1 };
    if (winnerColor === "draw") stats.draws += 1;
    else if (winnerColor === state.playerColor) stats.wins += 1;
    else stats.losses += 1;
    updateWalletProfile(acc, { stats });
    refreshWalletHeader();
  }

  function showToast(msg, type = "info") {
    const container = $("toastContainer");
    while (container.children.length >= 3) {
      container.firstElementChild.remove();
    }
    const el = document.createElement("div");
    el.className = `toast ${type === "warn" ? "warn" : type === "err" ? "err" : ""}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 4200);
  }

  function formatMs(ms) {
    if (state.baseMs === 0) return "∞";
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function parseTimeControl(tcStr) {
    const [b, inc] = String(tcStr || "0|0").split("|").map(Number);
    return {
      baseMs: (b || 0) * 1000,
      incMs: (inc || 0) * 1000
    };
  }

  function getPieceKey(piece) {
    if (!piece) return "";
    return `${piece.color}${piece.type.toUpperCase()}`;
  }

  function sameAddr(a, b) {
    return Boolean(a && b && a.toLowerCase() === b.toLowerCase());
  }

  function isRegisteredPlayer(t, addr) {
    const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
    if (!addr || !t || !Array.isArray(t.players)) return false;
    if (ethers && !ethers.isAddress(addr)) return false;
    if (sameAddr(addr, t.arbiter)) return false;
    return t.players.some((p) => sameAddr(p, addr));
  }

  function getTournamentWallets(t) {
    const myAddr = window.ShidoWeb3.account;
    if (!myAddr) throw new Error("Hubungkan wallet terlebih dahulu.");
    if (!isRegisteredPlayer(t, myAddr)) {
      throw new Error("Wallet yang terhubung bukan peserta terdaftar di turnamen ini.");
    }
    const verifiedPeerWallet = isRegisteredPlayer(t, state.opponentWallet) ? state.opponentWallet : null;
    const oppAddr =
      verifiedPeerWallet ||
      (t && t.maxPlayers === 2 ? (t.players || []).find((p) => !sameAddr(p, myAddr)) : null);
    if (!oppAddr || sameAddr(oppAddr, myAddr) || !isRegisteredPlayer(t, oppAddr)) {
      throw new Error("Alamat wallet lawan terdaftar belum terverifikasi.");
    }
    return {
      myAddr,
      oppAddr,
      playerWhite: state.playerColor === "w" ? myAddr : oppAddr,
      playerBlack: state.playerColor === "b" ? myAddr : oppAddr
    };
  }

  function generateRoomCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    if (window.crypto && crypto.getRandomValues) {
      const buf = new Uint8Array(8);
      crypto.getRandomValues(buf);
      let out = "shido-";
      for (let i = 0; i < buf.length; i++) out += alphabet[buf[i] % alphabet.length];
      return out;
    }
    return "shido-" + Math.random().toString(36).slice(2, 10).toUpperCase();
  }

  function syncLastMoveFromHistory() {
    state.selectedSquare = null;
    state.legalTargets = [];
    state.pendingAnim = null;
    const hist = state.chess ? state.chess.history({ verbose: true }) : [];
    const prev = hist.length ? hist[hist.length - 1] : null;
    state.lastMove = prev ? { from: prev.from, to: prev.to } : null;
  }

  // ---------- Game Setup & Reset ----------
  function startNewGame(config = {}) {
    const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
    if (!Chess) {
      showToast(T("err_chess_not_loaded"), "err");
      return;
    }

    stopClock();
    state.chess = new Chess();
    state.mode = config.mode || state.mode;
    state.selectedSquare = null;
    state.legalTargets = [];
    state.lastMove = null;
    state.pendingPromotion = null;
    state.gameOver = false;
    state.gameResult = null;
    state.aiThinking = false;
    state.aiMoveToken = (state.aiMoveToken || 0) + 1;
    state.p2pSeq = 0;
    state.remoteSeq = 0;
    state.drawOfferPending = false;
    state.rematchRequestPending = false;
    state.lastTopClockStr = "";
    state.lastBottomClockStr = "";
    state.oppZeroSince = 0;
    state.serverMatchKey = config.serverMatchKey || null;
    state.lastServerMatchAudit = null;
    state.peerAuditNotice = null;
    state.signatures = { w: null, b: null, pgnHash: null, winnerAddr: null, deadline: null };

    state.timeControlStr = config.timeControl || "0|0";
    const tc = parseTimeControl(state.timeControlStr);
    state.baseMs = tc.baseMs;
    state.incMs = tc.incMs;
    state.whiteTimeMs = tc.baseMs;
    state.blackTimeMs = tc.baseMs;
    state.clockStarted = false;
    state.lastTickAt = null;

    if (state.mode !== "casual-p2p" && state.mode !== "tournament") {
      state.p2pConnected = false;
      state.lockedPeerId = null;
      state.lockedClientId = null;
      window.ChessP2P.leave();
      updateP2PRoomButtons();
      syncChatConnectionUI();
    }

    if (state.mode === "ai") {
      state.aiDifficulty = Number(config.difficulty || 2);
      let pCol = config.playerColor || "w";
      if (pCol === "random") pCol = Math.random() < 0.5 ? "w" : "b";
      state.playerColor = pCol;
      state.aiColor = pCol === "w" ? "b" : "w";
      state.flipped = pCol === "b";
      state.opponentWallet = null;
    } else {
      state.playerColor = config.playerColor || "w";
      state.flipped = state.playerColor === "b";
      if (state.mode === "tournament" && config.opponentWallet !== undefined) {
        state.opponentWallet = config.opponentWallet;
      }
    }

    if (state.mode === "tournament") {
      window.AntiCheat.startSession({
        tournamentId: state.activeTournament ? state.activeTournament.id : 1,
        matchId: state.activeMatchId,
        localColor: state.playerColor,
        timeControl: state.timeControlStr,
        lockPgn: true
      });
    } else {
      window.AntiCheat.stopSession();
      window.AntiCheat.resetTelemetry();
    }

    $("promotionModal").classList.add("hidden");
    $("gameOverModal").classList.add("hidden");
    updateToolbarAndBanners();
    applyCamera(false);
    renderAll();

    // If AI plays White, make first move automatically
    if (state.mode === "ai" && state.chess.turn() === state.aiColor) {
      triggerAiMove();
    }
  }

  function syncFullscreenSideUI() {
    const btnW = $("btnFsWhite");
    const btnB = $("btnFsBlack");
    if (!btnW || !btnB) return;

    const isLockedOnline = state.mode === "casual-p2p" || state.mode === "tournament";
    const activeSide = state.playerColor === "b" ? "b" : "w";

    btnW.classList.toggle("active", activeSide === "w");
    btnB.classList.toggle("active", activeSide === "b");
    btnW.setAttribute("aria-pressed", String(activeSide === "w"));
    btnB.setAttribute("aria-pressed", String(activeSide === "b"));

    btnW.disabled = isLockedOnline && activeSide !== "w";
    btnB.disabled = isLockedOnline && activeSide !== "b";
    const lockTitle = isLockedOnline ? T("side_locked_p2p_title") : "";
    btnW.title = lockTitle || T("play_as_white");
    btnB.title = lockTitle || T("play_as_black");
  }

  function updateToolbarAndBanners() {
    const isOnlineOrTourney =
      state.mode === "casual-p2p" || state.mode === "tournament";
    const sideLocked =
      state.mode === "tournament" || (state.mode === "casual-p2p" && state.p2pConnected);
    const undoBlocked = isOnlineOrTourney;
    const restartBlocked = state.mode === "tournament" || (state.mode === "casual-p2p" && !state.p2pConnected);
    const restartHidden = state.mode === "tournament";
    $("btnFlipBoard").disabled = sideLocked;
    $("btnFlipBoard").title = sideLocked ? T("tb_flip_locked") : T("tb_flip_title");
    $("btnUndo").disabled = undoBlocked;
    $("btnUndo").classList.toggle("hidden", undoBlocked);
    if ($("btnFsUndo")) {
      $("btnFsUndo").disabled = undoBlocked;
      $("btnFsUndo").classList.toggle("hidden", undoBlocked);
    }
    if ($("btnFsRestart")) {
      $("btnFsRestart").disabled = restartBlocked;
      $("btnFsRestart").classList.toggle("hidden", restartHidden);
    }
    $("btnOfferDraw").classList.toggle("hidden", !isOnlineOrTourney || Boolean(state.serverMatchKey));
    $("btnResign").classList.remove("hidden");
    $("antiCheatBanner").classList.toggle("hidden", state.mode !== "tournament");
    syncFullscreenSideUI();
  }

  // ---------- Clock Engine ----------
  function startClockIfNeeded() {
    if (state.baseMs === 0 || state.clockStarted || state.gameOver) return;
    state.clockStarted = true;
    state.lastTickAt = Date.now();
    state.oppZeroSince = 0;
    state.clockTimerId = setInterval(tickClock, 200);
  }

  function stopClock() {
    if (state.clockTimerId) {
      clearInterval(state.clockTimerId);
      state.clockTimerId = null;
    }
    state.clockStarted = false;
    state.oppZeroSince = 0;
  }

  function tickClock() {
    if (!state.clockStarted || state.gameOver || !state.chess) return;
    const now = Date.now();
    const dt = now - (state.lastTickAt || now);
    state.lastTickAt = now;

    const isServerClock = Boolean(state.mode === "tournament" && state.serverMatchKey && state.tourneySocket?.connected);
    const turn = state.chess.turn();
    const isOppTurn = (state.mode === "casual-p2p" || state.mode === "tournament") && turn !== state.playerColor;

    if (turn === "w") {
      state.whiteTimeMs = Math.max(0, state.whiteTimeMs - dt);
      if (state.whiteTimeMs <= 0) {
        state.whiteTimeMs = 0;
        renderClocks();
        if (!isServerClock) {
          if (!isOppTurn) {
            finishGame("b", { key: "res_timeout_flag", vars: { sideColor: "w" } });
          } else {
            if (!state.oppZeroSince) state.oppZeroSince = now;
            if (now - state.oppZeroSince >= 600) {
              finishGame("b", { key: "res_timeout_flag", vars: { sideColor: "w" } });
            }
          }
        }
        return;
      }
    } else {
      state.blackTimeMs = Math.max(0, state.blackTimeMs - dt);
      if (state.blackTimeMs <= 0) {
        state.blackTimeMs = 0;
        renderClocks();
        if (!isServerClock) {
          if (!isOppTurn) {
            finishGame("w", { key: "res_timeout_flag", vars: { sideColor: "b" } });
          } else {
            if (!state.oppZeroSince) state.oppZeroSince = now;
            if (now - state.oppZeroSince >= 600) {
              finishGame("w", { key: "res_timeout_flag", vars: { sideColor: "b" } });
            }
          }
        }
        return;
      }
    }
    state.oppZeroSince = 0;
    renderClocks();
  }

  // ---------- Move Handling ----------
  function canLocalPlayerMove() {
    if (!state.chess || state.gameOver || state.aiThinking) return false;
    const turn = state.chess.turn();
    if (state.mode === "ai") return turn === state.playerColor;
    if (state.mode === "tournament" && state.serverMatchKey) {
      return Boolean(state.tourneySocket && state.tourneySocket.connected && turn === state.playerColor);
    }
    if (state.mode === "casual-p2p" || state.mode === "tournament") {
      return state.p2pConnected && turn === state.playerColor;
    }
    return false;
  }

  function handleSquareClick(square) {
    if (!canLocalPlayerMove()) return;

    const piece = state.chess.get(square);
    const turn = state.chess.turn();

    // If clicking a legal destination square from current selection
    if (state.selectedSquare && state.legalTargets.includes(square)) {
      attemptMove(state.selectedSquare, square);
      return;
    }

    // Select own piece
    if (piece && piece.color === turn) {
      state.selectedSquare = square;
      const verboseMoves = state.chess.moves({ square, verbose: true });
      state.legalTargets = verboseMoves.map((m) => m.to);
      const isNarutoSkin =
        window.ChessPiecesTheme &&
        window.ChessPiecesTheme.getTheme &&
        window.ChessPiecesTheme.getTheme() === "naruto";
      if (isNarutoSkin && window.ChessSound && window.ChessSound.playJutsuCharge) {
        let jt = "";
        if (window.NarutoRoster) {
          const hs = window.NarutoRoster.computeHeroState(state.chess);
          const hid = window.NarutoRoster.getHeroIdForPiece(
            square,
            `${piece.color}${piece.type.toUpperCase()}`,
            hs.sqToHero
          );
          const heroObj = window.NarutoRoster.getHero(hid);
          if (heroObj) jt = heroObj.jutsuType;
        }
        window.ChessSound.playJutsuCharge(piece.color === "w", jt);
      }
      renderBoard();
      return;
    }

    // Clear selection
    state.selectedSquare = null;
    state.legalTargets = [];
    renderBoard();
  }

  function attemptMove(from, to) {
    const candidates = state.chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!candidates.length) return;

    const hasPromo = candidates.some((m) => Boolean(m.promotion));
    if (hasPromo) {
      state.pendingPromotion = { from, to, color: state.chess.turn() };
      openPromotionModal(state.chess.turn());
      return;
    }

    executeLocalMove({ from, to });
  }

  function openPromotionModal(color) {
    const box = $("promoChoices");
    box.innerHTML = "";
    ["q", "r", "b", "n"].forEach((role) => {
      const btn = document.createElement("button");
      btn.className = "promo-btn";
      btn.innerHTML = window.ChessPiecesTheme.getMarkup(`${color}${role.toUpperCase()}`) || role;
      btn.onclick = () => {
        $("promotionModal").classList.add("hidden");
        const pending = state.pendingPromotion;
        state.pendingPromotion = null;
        if (pending) {
          executeLocalMove({ from: pending.from, to: pending.to, promotion: role });
        }
      };
      box.appendChild(btn);
    });
    $("promotionModal").classList.remove("hidden");
  }

  function executeLocalMove(moveInput, isRemote = false, remoteMeta = null) {
    const turnBefore = state.chess.turn();
    let moveObj = null;
    try {
      moveObj = state.chess.move(moveInput);
    } catch (_) {
      return null;
    }
    if (!moveObj) return null;

    startClockIfNeeded();
    state.drawOfferPending = false;
    state.rematchRequestPending = false;
    state.oppZeroSince = 0;

    // Apply time increment on move completion
    if (state.baseMs > 0 && state.chess.history().length > 1) {
      if (turnBefore === "w") state.whiteTimeMs += state.incMs;
      else state.blackTimeMs += state.incMs;
    }

    if (isRemote && remoteMeta && state.baseMs > 0) {
      // Only permit opponent clock updates equal to or below local expected time (never inflate)
      const oppClockKey = turnBefore === "w" ? "whiteTimeMs" : "blackTimeMs";
      const reportedMs = Number(remoteMeta[oppClockKey]);
      if (Number.isFinite(reportedMs)) {
        state[oppClockKey] = Math.max(0, Math.min(state[oppClockKey], reportedMs));
      }
    }
    state.lastTickAt = Date.now();

    const isNarutoSkin =
      window.ChessPiecesTheme &&
      window.ChessPiecesTheme.getTheme &&
      window.ChessPiecesTheme.getTheme() === "naruto";
    const postHeroState =
      isNarutoSkin && window.NarutoRoster
        ? window.NarutoRoster.computeHeroState(state.chess)
        : null;
    const capturedHeroId =
      postHeroState && moveObj.captured && postHeroState.captured.length
        ? postHeroState.captured[postHeroState.captured.length - 1].heroId
        : null;

    state.selectedSquare = null;
    state.legalTargets = [];
    state.lastMove = { from: moveObj.from, to: moveObj.to };
    state.pendingAnim = {
      from: moveObj.from,
      to: moveObj.to,
      captured: moveObj.captured || null,
      capturedHeroId,
      moveObj,
      rookMove: window.ChessAnimations ? window.ChessAnimations.getCastledRookMove(moveObj) : null
    };

    // Use authoritative server timing when present; otherwise rely strictly on local wall-clock measurement
    const rawRemoteMoveMs = state.serverMatchKey && remoteMeta ? Number(remoteMeta.moveTimeMs) : NaN;
    const moveTimeMs =
      isRemote && Number.isFinite(rawRemoteMoveMs)
        ? Math.max(0, Math.min(3600000, rawRemoteMoveMs))
        : Math.max(0, Date.now() - window.AntiCheat.turnStartedAt);
    window.AntiCheat.recordMove(moveObj, turnBefore, moveTimeMs);
    window.AntiCheat.markTurnStart(state.chess.turn());

    // Sound FX
    if (isNarutoSkin && window.ChessSound.playRasengan) {
      const movedHeroId = postHeroState && postHeroState.sqToHero ? postHeroState.sqToHero[moveObj.to] : null;
      const movedHero = movedHeroId && window.NarutoRoster ? window.NarutoRoster.getHero(movedHeroId) : null;
      window.ChessSound.playRasengan(
        moveObj.color === "w",
        Boolean(moveObj.captured),
        movedHero ? movedHero.jutsuType : ""
      );
      if (state.chess.inCheck()) {
        setTimeout(() => window.ChessSound.playCheck(), 260);
      }
    } else if (state.chess.inCheck()) {
      window.ChessSound.playCheck();
    } else {
      window.ChessSound.playMove(moveObj);
    }

    renderAll();

    // Broadcast move (Socket.IO authoritative tournament server OR Trystero P2P)
    if (!isRemote && (state.mode === "casual-p2p" || state.mode === "tournament")) {
      if (state.mode === "tournament" && state.serverMatchKey && state.tourneySocket?.connected) {
        state.tourneySocket.emit("match:move", {
          matchKey: state.serverMatchKey,
          from: moveObj.from,
          to: moveObj.to,
          promotion: moveObj.promotion || undefined
        });
      } else {
        state.p2pSeq++;
        window.ChessP2P.sendMove({
          from: moveObj.from,
          to: moveObj.to,
          promotion: moveObj.promotion || undefined,
          san: moveObj.san,
          moveTimeMs,
          whiteTimeMs: state.whiteTimeMs,
          blackTimeMs: state.blackTimeMs,
          seq: state.p2pSeq
        });
      }
    }

    // Check game over
    if (checkAndHandleGameOver()) return moveObj;

    // Trigger AI move if needed
    if (state.mode === "ai" && state.chess.turn() === state.aiColor) {
      triggerAiMove(560);
    }

    return moveObj;
  }

  function triggerAiMove(delayMs = 260) {
    if (state.gameOver || !state.chess) return;
    const token = ++state.aiMoveToken;
    state.aiThinking = true;
    renderPlayerBars();

    const fenSnapshot = state.chess.fen();
    const diff = state.aiDifficulty;

    setTimeout(() => {
      if (
        token !== state.aiMoveToken ||
        state.gameOver ||
        !state.chess ||
        state.chess.fen() !== fenSnapshot ||
        state.chess.turn() !== state.aiColor
      ) {
        if (token === state.aiMoveToken) state.aiThinking = false;
        return;
      }
      const searchPromise =
        window.ChessAI && typeof window.ChessAI.chooseBestMoveAsync === "function"
          ? window.ChessAI.chooseBestMoveAsync(fenSnapshot, diff)
          : Promise.resolve(window.ChessAI ? window.ChessAI.chooseBestMove(fenSnapshot, diff) : null);

      searchPromise.then((best) => {
        if (
          token !== state.aiMoveToken ||
          state.gameOver ||
          !state.chess ||
          state.chess.fen() !== fenSnapshot ||
          state.chess.turn() !== state.aiColor
        ) {
          if (token === state.aiMoveToken) state.aiThinking = false;
          return;
        }
        state.aiThinking = false;
        if (best) {
          executeLocalMove(
            { from: best.from, to: best.to, promotion: best.promotion || undefined },
            true
          );
        }
      });
    }, delayMs);
  }

  function checkAndHandleGameOver() {
    if (!state.chess.isGameOver()) return false;

    if (state.chess.isCheckmate()) {
      const winner = state.chess.turn() === "w" ? "b" : "w";
      finishGame(winner, { key: "res_checkmate", vars: { sideColor: winner } });
      return true;
    }

    let drawReason = { key: "res_draw_default" };
    if (state.chess.isStalemate()) drawReason = { key: "res_stalemate" };
    else if (state.chess.isThreefoldRepetition()) drawReason = { key: "res_threefold" };
    else if (state.chess.isInsufficientMaterial()) drawReason = { key: "res_insufficient" };
    else if (state.chess.isDraw()) drawReason = { key: "res_50moves" };

    finishGame("draw", drawReason);
    return true;
  }

  async function finishGame(winnerColor, reasonInput) {
    if (state.gameOver) return;
    state.gameOver = true;
    state.aiThinking = false;
    stopClock();
    window.ChessSound.playGameOver();

    const reasonSpec = typeof reasonInput === "object" && reasonInput?.key ? reasonInput : null;
    const reason = resolveReasonText(reasonSpec || reasonInput);

    const pgn = state.chess.pgn();
    state.lastBundle = window.AntiCheat.exportBundle(pgn, {
      mode: state.mode,
      winnerColor,
      reason,
      localColor: state.playerColor
    });
    const completedMode = state.mode;
    const isServerMatch = Boolean(state.serverMatchKey);
    window.AntiCheat.stopSession();
    updateToolbarAndBanners();

    let autoReport = null;
    if (completedMode === "tournament") {
      autoReport = window.AntiCheat.analyzeBundle(state.lastBundle);
      const entry = {
        id: `local-${Date.now()}`,
        tournamentId: state.activeTournament ? state.activeTournament.id : null,
        tournamentTitle: state.activeTournament?.title || T("tourney_title"),
        matchId: state.activeMatchId || 1,
        opponent: state.p2pOpponentName || T("opponent_default"),
        winnerColor,
        report: autoReport,
        serverMatchAudit: state.lastServerMatchAudit || null,
        peerNotice: state.peerAuditNotice || null,
        source: isServerMatch ? "server" : "p2p",
        at: new Date().toISOString()
      };
      state.lastAutoAudit = entry;
      state.autoAuditHistory.unshift(entry);
      if (state.autoAuditHistory.length > 12) state.autoAuditHistory.length = 12;

      if ($("auditInputArea")) {
        $("auditInputArea").value = JSON.stringify(state.lastBundle, null, 2);
      }
      renderAuditReport(autoReport);
      renderAutoAuditPanel();

      if (!isServerMatch && window.ChessP2P.room) {
        window.ChessP2P.sendControl({
          kind: "peer_audit_notice",
          riskScore: autoReport.riskScore,
          verdict: autoReport.verdict,
          tabOwn: autoReport.tabOwn,
          blurBeforeMoves: autoReport.blurBeforeMoves,
          flags: autoReport.flags.slice(0, 3)
        });
      }
    }

    const zeroAddr =
      (window.ShidoLibs && window.ShidoLibs.ethers && window.ShidoLibs.ethers.ZeroAddress) ||
      "0x0000000000000000000000000000000000000000";
    let winnerAddr = null;
    if (state.mode === "tournament" && state.activeTournament) {
      const t = state.activeTournament;
      const myAddr = isRegisteredPlayer(t, window.ShidoWeb3.account) ? window.ShidoWeb3.account : null;
      const oppAddr =
        (isRegisteredPlayer(t, state.opponentWallet) ? state.opponentWallet : null) ||
        (t.maxPlayers === 2 ? (t.players || []).find((p) => !myAddr || !sameAddr(p, myAddr)) : null) ||
        null;

      if (winnerColor === "draw") winnerAddr = zeroAddr;
      else if (winnerColor === state.playerColor) winnerAddr = myAddr;
      else winnerAddr = oppAddr;
    }

    state.gameResult = { winnerColor, winnerAddr, reason, reasonSpec };
    recordProfileGameOutcome(winnerColor);
    renderAll();

    // Populate modal
    $("gameOverTitle").textContent =
      winnerColor === "draw"
        ? T("modal_res_draw")
        : winnerColor === "w"
        ? T("modal_res_w")
        : T("modal_res_b");
    $("gameOverDesc").textContent = reason;

    const settleBox = $("settlementBox");
    if ($("btnExportTelemetry")) {
      $("btnExportTelemetry").classList.toggle("hidden", state.mode !== "tournament");
    }
    if (state.mode === "tournament") {
      renderGameOverAutoAudit();
    } else if ($("autoAuditBox")) {
      $("autoAuditBox").classList.add("hidden");
    }
    $("btnRematch").classList.toggle("hidden", state.mode === "tournament");
    if (state.mode === "tournament" && state.activeTournament && winnerAddr && !state.serverMatchKey) {
      settleBox.classList.remove("hidden");
      const pgnHash = await window.AntiCheat.computePgnHash(pgn);
      state.signatures.pgnHash = pgnHash;
      state.signatures.winnerAddr = winnerAddr;
      if (!state.signatures.deadline) {
        // Shared 5-minute bucket deadline (+1h) so both P2P clients derive the same EIP-712 timestamp
        state.signatures.deadline = Math.ceil(Date.now() / 300000) * 300 + 3600;
      }
      $("settlementPgnHash").textContent = pgnHash;
      $("settlementLog").textContent =
        winnerColor === "draw" ? T("settlement_draw_hint") : T("settlement_win_hint");
      $("btnSubmitResult").disabled = true;
    } else {
      settleBox.classList.add("hidden");
    }

    state.pendingPromotion = null;
    $("promotionModal").classList.add("hidden");
    $("gameOverModal").classList.remove("hidden");
  }

  // ---------- Camera & 3D Perspective ----------
  function loadCameraPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(CAMERA_STORAGE_KEY) || "null");
      if (saved && typeof saved.tilt === "number") {
        state.camera.tilt = Math.max(0, Math.min(62, saved.tilt));
        state.camera.yaw = Math.max(-180, Math.min(180, saved.yaw || 0));
        state.camera.zoom = Math.max(0.7, Math.min(1.3, saved.zoom || 0.9));
      }
    } catch (_) {}
  }

  function getFacingBucket() {
    const cam = state.camera;
    if (cam.tilt <= 4) return "flat";
    const rad = (cam.yaw * Math.PI) / 180;
    const nearIsBottom = Math.cos(rad) >= 0 ? "b" : "t";
    const sx = Math.sin(rad);
    const dir = Math.abs(sx) < 0.14 ? "c" : sx > 0 ? "r" : "l";
    return `${nearIsBottom}-${dir}`;
  }

  function getPieceFacingOptions(piece, fIdx) {
    const cam = state.camera;
    const rad = (cam.yaw * Math.PI) / 180;
    const isBottomTeam =
      (piece.color === "w" && !state.flipped) ||
      (piece.color === "b" && state.flipped);

    const screenDx = isBottomTeam ? Math.sin(rad) : -Math.sin(rad);
    const screenDy = isBottomTeam ? -Math.cos(rad) : Math.cos(rad);

    if (cam.tilt <= 4) {
      return { faceDir: "center" };
    }

    if (Math.abs(screenDx) >= 0.14) {
      return { faceDir: screenDx > 0 ? "right" : "left" };
    }

    if (screenDy <= 0.05) {
      return { faceDir: fIdx < 4 ? "right" : "left" };
    }

    return { faceDir: "center" };
  }

  let camSaveTimer = 0;

  function syncCameraUI(save = true) {
    const cam = state.camera;
    const is2DSkin = isClassic2DMode();
    cam.tilt = Math.max(0, Math.min(62, Math.round(cam.tilt)));
    while (cam.yaw > 180) cam.yaw -= 360;
    while (cam.yaw < -180) cam.yaw += 360;
    cam.yaw = Math.round(cam.yaw);
    cam.zoom = Math.max(0.7, Math.min(1.3, Number(cam.zoom.toFixed(2))));

    if ($("cameraBar")) {
      $("cameraBar").classList.toggle("is-2d-skin", is2DSkin);
    }

    if ($("rangeTilt")) {
      $("rangeTilt").value = String(is2DSkin ? 0 : cam.tilt);
      $("valTilt").textContent = `${is2DSkin ? 0 : cam.tilt}°`;
      $("rangeYaw").value = String(is2DSkin ? 0 : cam.yaw);
      $("valYaw").textContent = `${is2DSkin ? 0 : cam.yaw}°`;
      $("rangeZoom").value = String(is2DSkin ? 100 : Math.round(cam.zoom * 100));
      $("valZoom").textContent = `${is2DSkin ? 100 : Math.round(cam.zoom * 100)}%`;
      $("rangeTilt").disabled = is2DSkin;
      $("rangeYaw").disabled = is2DSkin;
      $("rangeZoom").disabled = is2DSkin;
    }

    document.querySelectorAll(".cam-preset-btn[data-cam]").forEach((btn) => {
      if (is2DSkin) {
        btn.classList.toggle("active", btn.dataset.cam === "flat");
        btn.disabled = btn.dataset.cam !== "flat";
        return;
      }
      btn.disabled = false;
      const p = CAMERA_PRESETS[btn.dataset.cam];
      const match =
        p &&
        Math.abs(p.tilt - cam.tilt) <= 1 &&
        Math.abs(p.yaw - cam.yaw) <= 1;
      btn.classList.toggle("active", Boolean(match));
    });

    if ($("btnToggleOrbitMode")) {
      $("btnToggleOrbitMode").disabled = is2DSkin;
      $("btnToggleOrbitMode").classList.toggle("active", !is2DSkin && cam.orbitMode);
      $("btnToggleOrbitMode").textContent = !is2DSkin && cam.orbitMode ? T("cam_orbit_active") : T("cam_orbit");
    }

    if (save && !is2DSkin) {
      clearTimeout(camSaveTimer);
      camSaveTimer = setTimeout(() => {
        try {
          localStorage.setItem(
            CAMERA_STORAGE_KEY,
            JSON.stringify({ tilt: cam.tilt, yaw: cam.yaw, zoom: cam.zoom })
          );
        } catch (_) {}
      }, 160);
    }
  }

  function initThreeBoard() {
    if (!window.ThreeChessBoard || !window.ShidoLibs || !window.ShidoLibs.threeReady) {
      return false;
    }
    if (window.ThreeChessBoard.isActive()) return true;

    const ok = window.ThreeChessBoard.init({
      mountEl: $("threeCanvasMount"),
      onSquareClick: (sq) => {
        handleSquareClick(sq);
      },
      onCameraChange: (nextCam) => {
        state.camera.tilt = nextCam.tilt;
        state.camera.yaw = nextCam.yaw;
        state.camera.zoom = nextCam.zoom;
        syncCameraUI(true);
      }
    });

    const mount = $("threeCanvasMount");
    const fallbackPersp = $("boardPerspective");
    if (ok) {
      if (mount) mount.classList.remove("hidden");
      if (fallbackPersp) fallbackPersp.classList.add("hidden");
      window.ThreeChessBoard.setCamera({
        ...state.camera,
        flipped: state.flipped
      });
    } else {
      if (mount) mount.classList.add("hidden");
      if (fallbackPersp) fallbackPersp.classList.remove("hidden");
    }
    return ok;
  }

  function applyCamera(save = true) {
    syncCameraUI(save);
    const cam = state.camera;
    const vp = $("boardViewport");

    if (isClassic2DMode()) {
      if (window.ThreeChessBoard && window.ThreeChessBoard.setPaused) {
        window.ThreeChessBoard.setPaused(true);
      }
      if (vp) {
        vp.classList.add("classic-2d-mode", "flat-mode");
        vp.classList.remove("orbit-active", "orbit-dragging");
        vp.style.setProperty("--board-tilt", "0deg");
        vp.style.setProperty("--board-yaw", "0deg");
        vp.style.setProperty("--board-zoom", "1");
        vp.style.setProperty("--piece-scale", "1");
        vp.style.setProperty("--piece-origin-y", "50%");
        vp.style.setProperty("--piece-top", "0%");
        vp.style.setProperty("--piece-z", "0px");
      }
      return;
    }

    if (vp) vp.classList.remove("classic-2d-mode");

    if (window.ThreeChessBoard && window.ThreeChessBoard.isActive()) {
      if (window.ThreeChessBoard.setPaused) {
        window.ThreeChessBoard.setPaused(false);
      }
      if (vp) {
        vp.classList.toggle("flat-mode", cam.tilt <= 4);
        vp.classList.toggle("orbit-active", cam.orbitMode);
      }
      window.ThreeChessBoard.setCamera({
        ...cam,
        flipped: state.flipped
      });
      return;
    }

    if (vp) {
      vp.style.setProperty("--board-tilt", `${cam.tilt}deg`);
      vp.style.setProperty("--board-yaw", `${cam.yaw}deg`);
      vp.style.setProperty("--board-zoom", String(cam.zoom));

      const isFlat = cam.tilt <= 4;
      vp.classList.toggle("flat-mode", isFlat);
      vp.classList.toggle("orbit-active", cam.orbitMode);

      if (isFlat) {
        vp.style.setProperty("--piece-scale", "0.78");
        vp.style.setProperty("--piece-origin-y", "50%");
        vp.style.setProperty("--piece-top", "-6%");
        vp.style.setProperty("--piece-z", "2px");
      } else {
        const t = Math.min(1, cam.tilt / 50);
        const pivotT = Math.min(1, cam.tilt / 18);
        const originPct = 50 + 46 * pivotT; // 50% -> 96% (pedestal bottom foot)
        const topPct = -6 - 47.04 * pivotT; // -6% -> -53.04%
        vp.style.setProperty("--piece-scale", (0.82 + 0.14 * t).toFixed(3));
        vp.style.setProperty("--piece-origin-y", `${originPct.toFixed(2)}%`);
        vp.style.setProperty("--piece-top", `${topPct.toFixed(2)}%`);
        vp.style.setProperty("--piece-z", "8px");
      }
    }

    const nextBucket = getFacingBucket();
    if (cam.facingBucket && nextBucket !== cam.facingBucket && state.chess) {
      cam.facingBucket = nextBucket;
      renderBoard();
    } else {
      cam.facingBucket = nextBucket;
    }
  }

  function bindCameraControls() {
    document.querySelectorAll(".cam-preset-btn[data-cam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isClassic2DMode()) return;
        const p = CAMERA_PRESETS[btn.dataset.cam];
        if (!p) return;
        state.camera.tilt = p.tilt;
        state.camera.yaw = p.yaw;
        state.camera.zoom = p.zoom;
        applyCamera(true);
      });
    });

    $("btnToggleOrbitMode").addEventListener("click", () => {
      if (isClassic2DMode()) return;
      state.camera.orbitMode = !state.camera.orbitMode;
      if (window.ThreeChessBoard) {
        window.ThreeChessBoard.setOrbitMode(state.camera.orbitMode);
      }
      applyCamera(false);
    });

    $("rangeTilt").addEventListener("input", (e) => {
      if (isClassic2DMode()) return;
      state.camera.tilt = Number(e.target.value);
      applyCamera(true);
    });
    $("rangeYaw").addEventListener("input", (e) => {
      if (isClassic2DMode()) return;
      state.camera.yaw = Number(e.target.value);
      applyCamera(true);
    });
    $("rangeZoom").addEventListener("input", (e) => {
      if (isClassic2DMode()) return;
      state.camera.zoom = Number(e.target.value) / 100;
      applyCamera(true);
    });

    const vp = $("boardViewport");
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startYaw = 0;
    let startTilt = 0;
    let movedDist = 0;

    vp.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    vp.addEventListener("pointerdown", (e) => {
      if (isClassic2DMode()) return;
      if (window.ThreeChessBoard && window.ThreeChessBoard.isActive()) return;
      const clickedSquare = Boolean(e.target.closest(".square"));
      const canOrbit =
        e.button === 2 ||
        e.button === 1 ||
        state.camera.orbitMode ||
        !clickedSquare;

      if (!canOrbit) return;
      dragging = true;
      movedDist = 0;
      startX = e.clientX;
      startY = e.clientY;
      startYaw = state.camera.yaw;
      startTilt = state.camera.tilt;
      vp.classList.add("orbit-dragging");
    });

    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      if (movedDist > 4) state.camera.justDragged = true;

      state.camera.yaw = startYaw + dx * 0.45;
      state.camera.tilt = startTilt - dy * 0.35;
      applyCamera(false);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      vp.classList.remove("orbit-dragging");
      applyCamera(true);
      setTimeout(() => {
        state.camera.justDragged = false;
      }, 40);
    };

    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    vp.addEventListener(
      "wheel",
      (e) => {
        if (isClassic2DMode()) return;
        if (window.ThreeChessBoard && window.ThreeChessBoard.isActive()) return;
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.05 : 0.05;
        state.camera.zoom = Math.max(0.7, Math.min(1.3, state.camera.zoom + delta));
        applyCamera(true);
      },
      { passive: false }
    );
  }

  // ---------- Rendering ----------
  function renderAll() {
    renderBoard();
    renderPlayerBars();
    renderClocks();
    renderCaptured();
    renderMoves();
    renderStatusPill();
  }

  function updateBoardOverlay() {
    const overlay = $("boardOverlayStatus");
    const waitingPeer =
      (state.mode === "casual-p2p" || state.mode === "tournament") &&
      !state.p2pConnected;
    if (waitingPeer) {
      overlay.classList.remove("hidden");
      overlay.textContent = T("overlay_waiting_p2p");
    } else {
      overlay.classList.add("hidden");
    }
  }

  function renderBoard() {
    if (!state.chess) return;

    const currentTheme = window.ChessPiecesTheme.getTheme();
    const heroState =
      currentTheme === "naruto" && window.NarutoRoster
        ? window.NarutoRoster.computeHeroState(state.chess)
        : null;
    const heroHud = $("narutoHeroHud");
    if (heroHud) {
      if (currentTheme === "naruto" && state.selectedSquare && heroState && window.NarutoRoster) {
        const selPiece = state.chess.get(state.selectedSquare);
        const selHeroId = selPiece
          ? window.NarutoRoster.getHeroIdForPiece(
              state.selectedSquare,
              `${selPiece.color}${selPiece.type.toUpperCase()}`,
              heroState.sqToHero
            )
          : null;
        const selHero = selHeroId ? window.NarutoRoster.getHero(selHeroId) : null;
        if (selHero) {
          const langNow = window.ChessI18n && window.ChessI18n.getLang ? window.ChessI18n.getLang() : "id";
          const jLabel = langNow === "en" ? selHero.jutsuEn : selHero.jutsuId;
          const hexCss = `#${(selHero.mainHex || 0x38bdf8).toString(16).padStart(6, "0")}`;
          heroHud.style.setProperty("--hero-accent", hexCss);
          heroHud.innerHTML = `<span class="hero-dot" aria-hidden="true"></span><span>${escapeHtml(selHero.name)}</span><span class="hero-jutsu">· ${escapeHtml(jLabel)}</span>`;
          heroHud.classList.remove("hidden");
        } else {
          heroHud.classList.add("hidden");
        }
      } else {
        heroHud.classList.add("hidden");
      }
    }

    const use2DBoard = isClassic2DMode();
    const mount = $("threeCanvasMount");
    const persp = $("boardPerspective");
    const vp = $("boardViewport");

    const threeActive =
      !use2DBoard && (initThreeBoard() || (window.ThreeChessBoard && window.ThreeChessBoard.isActive()));
    if (threeActive) {
      if (mount) mount.classList.remove("hidden");
      if (persp) persp.classList.add("hidden");
      if (vp) vp.classList.remove("classic-2d-mode");
      if (window.ThreeChessBoard.setPaused) window.ThreeChessBoard.setPaused(false);
      window.ThreeChessBoard.syncBoard({
        chess: state.chess,
        flipped: state.flipped,
        selectedSquare: state.selectedSquare,
        legalTargets: state.legalTargets,
        lastMove: state.lastMove,
        pendingAnim: state.pendingAnim,
        theme: currentTheme,
        heroMap: heroState ? heroState.sqToHero : null,
        showRoleMarkers: state.showRoleMarkers,
        isCheck: state.chess.inCheck(),
        isCheckmate: state.chess.isCheckmate(),
        checkTurn: state.chess.turn()
      });
      state.pendingAnim = null;
      updateBoardOverlay();
      return;
    }

    if (use2DBoard && window.ThreeChessBoard && window.ThreeChessBoard.setPaused) {
      window.ThreeChessBoard.setPaused(true);
    }
    if (mount) mount.classList.add("hidden");
    if (persp) persp.classList.remove("hidden");
    if (vp) vp.classList.toggle("classic-2d-mode", use2DBoard);

    const boardEl = $("chessboard");
    boardEl.innerHTML = "";

    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"];
    const displayRanks = state.flipped ? [...ranks].reverse() : ranks;
    const displayFiles = state.flipped ? [...files].reverse() : files;

    // Render engraved coordinates on wooden border rims
    if ($("rimFilesTop")) {
      const filesHtml = displayFiles.map((f) => `<span>${f.toUpperCase()}</span>`).join("");
      const ranksHtml = displayRanks.map((r) => `<span>${r}</span>`).join("");
      $("rimFilesTop").innerHTML = filesHtml;
      $("rimFilesBottom").innerHTML = filesHtml;
      $("rimRanksLeft").innerHTML = ranksHtml;
      $("rimRanksRight").innerHTML = ranksHtml;
    }

    const inCheck = state.chess.inCheck();
    const isCheckmate = state.chess.isCheckmate();
    const checkTurn = state.chess.turn();
    const squareEls = {};
    const animTargets = [];

    displayRanks.forEach((rank, rIdx) => {
      displayFiles.forEach((file, fIdx) => {
        const sq = `${file}${rank}`;
        const fileIdx = files.indexOf(file);
        const rankNum = Number(rank);
        const isLight = (fileIdx + rankNum) % 2 === 0;

        const sqEl = document.createElement("div");
        sqEl.className = `square ${isLight ? "light" : "dark"}`;
        sqEl.dataset.square = sq;
        squareEls[sq] = sqEl;

        if (state.lastMove && (state.lastMove.from === sq || state.lastMove.to === sq)) {
          sqEl.classList.add("last-move");
        }
        if (state.selectedSquare === sq) {
          sqEl.classList.add("selected");
        }

        const piece = state.chess.get(sq);
        if (inCheck && piece && piece.type === "k" && piece.color === checkTurn) {
          sqEl.classList.add("in-check");
        }

        if (state.legalTargets.includes(sq)) {
          sqEl.classList.add(piece ? "legal-capture" : "legal-dot");
        }

        if (fIdx === 0) {
          const rLabel = document.createElement("span");
          rLabel.className = "coord-rank";
          rLabel.textContent = rank;
          sqEl.appendChild(rLabel);
        }
        if (rIdx === 7) {
          const fLabel = document.createElement("span");
          fLabel.className = "coord-file";
          fLabel.textContent = file;
          sqEl.appendChild(fLabel);
        }

        if (piece) {
          const shadowEl = document.createElement("div");
          shadowEl.className = "piece-ground-shadow";
          sqEl.appendChild(shadowEl);

          const pWrap = document.createElement("div");
          pWrap.className = "piece-wrap";

          const actorEl = document.createElement("div");
          const actorTypes = { k: "king", q: "queen", b: "bishop", r: "rook", p: "pawn" };
          const animKind = piece.type === "n"
            ? (piece.color === "w" ? "actor-pegasus" : "actor-gargoyle")
            : `actor-${actorTypes[piece.type]}-${piece.color}`;

          let defeatClass = "";
          if (!use2DBoard && isCheckmate && piece.type === "k" && piece.color === checkTurn) {
            defeatClass = piece.color === "w" ? "king-defeated-white" : "king-defeated-black";
            if (window.ChessAnimations) {
              window.ChessAnimations.spawnFx(
                sqEl,
                piece.color === "w" ? "fx-crown-drop" : "fx-shadow-shroud",
                piece.color === "w" ? 1300 : 4000
              );
            }
          }

          actorEl.className = `piece-actor ${animKind} ${defeatClass}`.trim();
          const staggerSec = (((fileIdx * 7 + rankNum * 13) % 16) * -0.31).toFixed(2);
          actorEl.style.setProperty("--anim-delay", `${staggerSec}s`);

          const pKey = getPieceKey(piece);
          const heroId =
            currentTheme === "naruto" && window.NarutoRoster
              ? window.NarutoRoster.getHeroIdForPiece(sq, pKey, heroState ? heroState.sqToHero : null)
              : null;
          const facingOpts = { ...getPieceFacingOptions(piece, fIdx), withProps: true, heroId };
          actorEl.innerHTML =
            window.ChessPiecesTheme.getMarkup(pKey, facingOpts) || "";

          pWrap.appendChild(actorEl);
          pWrap.addEventListener("click", (e) => {
            e.stopPropagation();
            if (state.camera.justDragged) return;
            handleSquareClick(sq);
          });
          sqEl.appendChild(pWrap);

          if (state.showRoleMarkers && window.ChessPiecesTheme) {
            const pKey = getPieceKey(piece);
            const badge = document.createElement("span");
            badge.className = `sq-role-badge ${piece.color}`;
            const iconSpan = document.createElement("span");
            iconSpan.className = "sq-role-icon";
            iconSpan.innerHTML = window.ChessPiecesTheme.getClassicSvg(pKey);
            const txtSpan = document.createElement("span");
            txtSpan.textContent = window.ChessPiecesTheme.getRoleLabel(piece.type);
            badge.append(iconSpan, txtSpan);
            sqEl.appendChild(badge);
          }

          if (state.pendingAnim) {
            if (state.pendingAnim.to === sq) {
              animTargets.push({
                pWrap,
                from: state.pendingAnim.from,
                to: sq,
                rIdx,
                fIdx,
                piece,
                moveObj: state.pendingAnim.moveObj
              });
            } else if (state.pendingAnim.rookMove && state.pendingAnim.rookMove.to === sq) {
              animTargets.push({
                pWrap,
                from: state.pendingAnim.rookMove.from,
                to: sq,
                rIdx,
                fIdx,
                piece,
                moveObj: { color: piece.color, flags: state.pendingAnim.moveObj.flags }
              });
            }
          }
        }

        sqEl.addEventListener("click", () => {
          if (state.camera.justDragged) return;
          handleSquareClick(sq);
        });
        boardEl.appendChild(sqEl);
      });
    });

    if (state.pendingAnim && window.ChessAnimations) {
      animTargets.forEach((item) => {
        const fromCol = displayFiles.indexOf(item.from[0]);
        const fromRow = displayRanks.indexOf(item.from[1]);
        const dxCols = fromCol - item.fIdx;
        const dyRows = fromRow - item.rIdx;
        window.ChessAnimations.animatePieceMove(
          item.pWrap,
          squareEls[item.from],
          squareEls[item.to],
          item.piece,
          dxCols,
          dyRows,
          state.camera,
          item.moveObj
        );
      });
    }

    state.pendingAnim = null;
    updateBoardOverlay();
  }

  function renderPlayerBars() {
    if (!state.chess) return;
    const topColor = state.flipped ? "w" : "b";
    const bottomColor = state.flipped ? "b" : "w";
    const turn = state.chess.turn();

    const getNameForColor = (col) => {
      const oppName = state.p2pConnected || state.opponentWallet
        ? state.p2pOpponentName
        : T("waiting_opponent");
      if (state.mode === "ai") {
        const diffText = T(`diff_${state.aiDifficulty}`) || T("diff_2");
        return col === state.aiColor
          ? `${T("comp_label", { diff: diffText })}${state.aiThinking ? T("thinking_suffix") : ""}`
          : T("you");
      }
      if (state.mode === "casual-p2p" || state.mode === "tournament") {
        return col === state.playerColor ? T("you") : oppName;
      }
      return sideLabel(col);
    };

    const subText = (col) => {
      const side = sideLabel(col);
      const net =
        state.mode === "tournament"
          ? T("status_chain")
          : state.mode === "casual-p2p"
          ? T("status_p2p")
          : state.mode === "ai" && col === state.playerColor
          ? T("ready_to_play")
          : T("status_offline");
      return T("side_sub", { side, net });
    };

    const renderBarPiece = (el, col) => {
      el.classList.toggle("side-w", col === "w");
      el.classList.toggle("side-b", col === "b");
      el.textContent = col === "w" ? "♙" : "♟";
    };

    const showP2pCallout =
      (state.mode === "casual-p2p" || state.mode === "tournament") &&
      state.p2pConnected &&
      !state.gameOver;
    const langNow = window.ChessI18n && window.ChessI18n.getLang ? window.ChessI18n.getLang() : "id";

    const renderTurnBadge = (badgeEl, active, isSelf) => {
      if (!badgeEl) return;
      if (!active) {
        badgeEl.classList.add("hidden");
        badgeEl.classList.remove("is-self", "is-opp");
        delete badgeEl.dataset.turnKey;
        return;
      }
      const key = `${isSelf ? "self" : "opp"}:${langNow}`;
      if (badgeEl.dataset.turnKey !== key) {
        badgeEl.dataset.turnKey = key;
        badgeEl.textContent = "";
        const emoteCode = isSelf ? "36" : "46";
        const emoteEl =
          window.ChessPwEmotes && window.ChessPwEmotes.createEmoteElement
            ? window.ChessPwEmotes.createEmoteElement(emoteCode, { size: "xs", decorative: true })
            : null;
        if (emoteEl) {
          badgeEl.appendChild(emoteEl);
        } else {
          const fb = document.createElement("span");
          fb.setAttribute("aria-hidden", "true");
          fb.textContent = isSelf ? "👋" : "🤔";
          badgeEl.appendChild(fb);
        }
        const txt = document.createElement("span");
        txt.textContent = T(isSelf ? "turn_callout_self" : "turn_callout_opp");
        badgeEl.appendChild(txt);
      }
      badgeEl.classList.toggle("is-self", isSelf);
      badgeEl.classList.toggle("is-opp", !isSelf);
      badgeEl.classList.remove("hidden");
    };

    const topActive = !state.gameOver && turn === topColor;
    const bottomActive = !state.gameOver && turn === bottomColor;

    $("topPlayerName").textContent = getNameForColor(topColor);
    $("topPlayerSub").textContent = subText(topColor);
    renderBarPiece($("topAvatar"), topColor);
    $("topPlayerBar").classList.toggle("active-turn", topActive);
    $("topPlayerBar").classList.toggle("turn-urgent-self", showP2pCallout && topActive && topColor === state.playerColor);
    $("topPlayerBar").classList.toggle("turn-urgent-opp", showP2pCallout && topActive && topColor !== state.playerColor);
    renderTurnBadge($("topTurnBadge"), showP2pCallout && topActive, topColor === state.playerColor);

    $("bottomPlayerName").textContent = getNameForColor(bottomColor);
    $("bottomPlayerSub").textContent = subText(bottomColor);
    renderBarPiece($("bottomAvatar"), bottomColor);
    $("bottomPlayerBar").classList.toggle("active-turn", bottomActive);
    $("bottomPlayerBar").classList.toggle("turn-urgent-self", showP2pCallout && bottomActive && bottomColor === state.playerColor);
    $("bottomPlayerBar").classList.toggle("turn-urgent-opp", showP2pCallout && bottomActive && bottomColor !== state.playerColor);
    renderTurnBadge($("bottomTurnBadge"), showP2pCallout && bottomActive, bottomColor === state.playerColor);
    renderTurnBadge($("fsTurnBadge"), showP2pCallout, turn === state.playerColor);
  }

  function renderClocks() {
    const topColor = state.flipped ? "w" : "b";
    const bottomColor = state.flipped ? "b" : "w";
    const topMs = topColor === "w" ? state.whiteTimeMs : state.blackTimeMs;
    const bottomMs = bottomColor === "w" ? state.whiteTimeMs : state.blackTimeMs;

    const topStr = formatMs(topMs);
    const bottomStr = formatMs(bottomMs);
    if (topStr !== state.lastTopClockStr) {
      state.lastTopClockStr = topStr;
      $("topClock").textContent = topStr;
    }
    if (bottomStr !== state.lastBottomClockStr) {
      state.lastBottomClockStr = bottomStr;
      $("bottomClock").textContent = bottomStr;
    }
    $("topClock").classList.toggle("low-time", state.baseMs > 0 && topMs <= 15000);
    $("bottomClock").classList.toggle("low-time", state.baseMs > 0 && bottomMs <= 15000);
  }

  function renderCaptured() {
    if (!state.chess) return;
    const startCount = {
      w: { p: 8, n: 2, b: 2, r: 2, q: 1 },
      b: { p: 8, n: 2, b: 2, r: 2, q: 1 }
    };
    const current = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
    };

    const board = state.chess.board();
    for (const row of board) {
      for (const p of row) {
        if (p && p.type !== "k") current[p.color][p.type]++;
      }
    }

    const capturedByWhite = [];
    const capturedByBlack = [];
    let whiteMat = 0;
    let blackMat = 0;

    const isNarutoSkin =
      window.ChessPiecesTheme &&
      window.ChessPiecesTheme.getTheme &&
      window.ChessPiecesTheme.getTheme() === "naruto";

    if (isNarutoSkin && window.NarutoRoster) {
      const hs = window.NarutoRoster.computeHeroState(state.chess);
      const rankOrder = { q: 0, r: 1, b: 2, n: 3, p: 4 };
      hs.captured.forEach((cap) => {
        const entry = { key: `${cap.color}${String(cap.type || "p").toUpperCase()}`, heroId: cap.heroId };
        if (cap.color === "b") capturedByWhite.push(entry);
        else capturedByBlack.push(entry);
      });
      capturedByWhite.sort((a, b) => (rankOrder[a.key[1].toLowerCase()] ?? 9) - (rankOrder[b.key[1].toLowerCase()] ?? 9));
      capturedByBlack.sort((a, b) => (rankOrder[a.key[1].toLowerCase()] ?? 9) - (rankOrder[b.key[1].toLowerCase()] ?? 9));
      ["q", "r", "b", "n", "p"].forEach((t) => {
        whiteMat += current.w[t] * PIECE_VALUES[t];
        blackMat += current.b[t] * PIECE_VALUES[t];
      });
    } else {
      ["q", "r", "b", "n", "p"].forEach((t) => {
        whiteMat += current.w[t] * PIECE_VALUES[t];
        blackMat += current.b[t] * PIECE_VALUES[t];
        for (let i = 0; i < startCount.b[t] - current.b[t]; i++) {
          capturedByWhite.push({ key: `b${t.toUpperCase()}`, heroId: null });
        }
        for (let i = 0; i < startCount.w[t] - current.w[t]; i++) {
          capturedByBlack.push({ key: `w${t.toUpperCase()}`, heroId: null });
        }
      });
    }

    const renderTray = (el, piecesList, adv) => {
      el.innerHTML = piecesList
        .map((item) => `<span class="captured-mini">${window.ChessPiecesTheme.getMarkup(item.key, { heroId: item.heroId }) || ""}</span>`)
        .join("");
      if (adv > 0) {
        const badge = document.createElement("span");
        badge.className = "adv-badge";
        badge.textContent = `+${adv}`;
        el.appendChild(badge);
      }
    };

    const topColor = state.flipped ? "w" : "b";
    if (topColor === "b") {
      renderTray($("topCaptured"), capturedByBlack, blackMat - whiteMat);
      renderTray($("bottomCaptured"), capturedByWhite, whiteMat - blackMat);
    } else {
      renderTray($("topCaptured"), capturedByWhite, whiteMat - blackMat);
      renderTray($("bottomCaptured"), capturedByBlack, blackMat - whiteMat);
    }
  }

  function renderMoves() {
    const listEl = $("moveList");
    if (!state.chess) return;
    const history = state.chess.history();
    if (!history.length) {
      listEl.innerHTML = `<div class="muted center-empty">${escapeHtml(T("moves_empty"))}</div>`;
      return;
    }

    let html = "";
    for (let i = 0; i < history.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const wMove = escapeHtml(history[i] || "");
      const bMove = escapeHtml(history[i + 1] || "");
      html += `<div class="move-row"><span class="move-num">${moveNum}.</span><span>${wMove}</span><span>${bMove}</span></div>`;
    }
    listEl.innerHTML = html;
    listEl.scrollTop = listEl.scrollHeight;
  }

  function renderStatusPill() {
    const el = $("gameStatusBadge");
    if (!state.chess) return;
    if (state.gameOver) {
      el.textContent = T("status_finished");
      return;
    }
    const turnText = state.chess.turn() === "w" ? T("turn_white") : T("turn_black");
    el.textContent = state.chess.inCheck() ? T("check_suffix", { turn: turnText }) : turnText;
  }

  // ---------- P2P Integration ----------
  function sanitizeText(raw, maxLen = 24) {
    return String(raw || "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function isAuthorizedPeer(peerId) {
    return Boolean(peerId && state.lockedPeerId && peerId === state.lockedPeerId);
  }

  function canShowPeerPrompt() {
    const now = Date.now();
    if (now - state.lastIncomingPromptAt < 12000) return false;
    state.lastIncomingPromptAt = now;
    return true;
  }

  function setupP2PHandlers() {
    window.ChessP2P.setStateProvider(() => ({
      pgn: state.chess ? state.chess.pgn() : "",
      timeControl: state.timeControlStr,
      whiteTimeMs: state.whiteTimeMs,
      blackTimeMs: state.blackTimeMs,
      playerColor: state.playerColor
    }));

    window.ChessP2P.setHandlers({
      onJoin: () => {
        if (!state.p2pConnected) {
          showToast(T("p2p_join_notice"));
        }
      },
      onLeave: (peerId) => {
        if (state.lockedPeerId && peerId && peerId !== state.lockedPeerId) return;
        state.p2pConnected = false;
        if (state.mode === "casual-p2p" && (!state.chess || state.chess.history().length === 0)) {
          state.lockedPeerId = null;
        }
        if (
          state.mode === "casual-p2p" &&
          window.ChessP2P.isHost &&
          window.ChessP2P.lobbyAnnounceData
        ) {
          window.ChessP2P.announceLobbyHost({
            ...window.ChessP2P.lobbyAnnounceData,
            opponentName: "",
            playerCount: 1
          });
        }
        $("p2pStatusBox").textContent = T("p2p_peer_left");
        syncChatConnectionUI();
        renderBoard();
      },
      onPeerHello: (data, peerId) => {
        if (!peerId) return;

        if (state.mode === "tournament") {
          const t = state.activeTournament;
          const myAddr = window.ShidoWeb3.account;
          const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
          if (!t || !myAddr || !ethers || !isRegisteredPlayer(t, myAddr)) return;
          if (!isRegisteredPlayer(t, data.walletAddress) || sameAddr(data.walletAddress, myAddr)) {
            return;
          }
          // Verify cryptographic wallet signature binding walletAddress + roomCode + peer clientId
          const authTs = Number(data.authTs);
          const roomCode = window.ChessP2P.roomCode;
          let sigOk = false;
          if (
            typeof data.walletSig === "string" &&
            typeof data.clientId === "string" &&
            data.authRoom === roomCode &&
            Number.isFinite(authTs) &&
            Math.abs(Date.now() - authTs) <= 300000
          ) {
            try {
              const authMsg = window.ChessP2P.buildRoomAuthMessage(roomCode, data.clientId, data.walletAddress, authTs);
              const recovered = ethers.verifyMessage(authMsg, data.walletSig);
              sigOk = sameAddr(recovered, data.walletAddress);
            } catch (_) {}
          }
          if (!sigOk) {
            showToast(T("p2p_auth_rejected"), "warn");
            return;
          }
          if (state.opponentWallet && !sameAddr(state.opponentWallet, data.walletAddress)) {
            return;
          }
          state.opponentWallet = data.walletAddress;
          state.lockedPeerId = peerId;
        } else {
          const incomingCid = data.clientId ? String(data.clientId) : null;
          const sameLockedSession =
            Boolean(state.lockedClientId && incomingCid && incomingCid === state.lockedClientId);
          if (
            state.lockedPeerId &&
            peerId !== state.lockedPeerId &&
            !sameLockedSession &&
            state.p2pConnected
          ) {
            window.ChessP2P.sendControl({ kind: "room_full" }, peerId);
            return;
          }
          state.lockedPeerId = peerId;
          if (incomingCid) state.lockedClientId = incomingCid;
        }

        state.p2pConnected = true;
        state.p2pOpponentName = sanitizeText(data.displayName, 24) || "Lawan P2P";

        const hasPlayedMoves = Boolean(state.chess && state.chess.history().length > 0);
        let myColor = state.playerColor;
        if (!hasPlayedMoves && !state.gameOver) {
          if (state.mode === "tournament" && state.activeTournament && state.activeTournament.maxPlayers === 2) {
            const myAddr = window.ShidoWeb3.account;
            const myIdx = (state.activeTournament.players || []).findIndex((p) => sameAddr(p, myAddr));
            myColor = myIdx === 0 ? "w" : "b";
          } else if (window.ChessP2P.isHost && !data.isHost) {
            myColor = "w";
          } else if (!window.ChessP2P.isHost && data.isHost) {
            myColor = "b";
          } else {
            myColor = window.ChessP2P.clientId < String(data.clientId || "") ? "w" : "b";
            if (myColor === "b") {
              window.ChessP2P.isHost = false;
              if (window.ChessP2P.stopLobbyAnnounce) window.ChessP2P.stopLobbyAnnounce();
            }
          }

          const colorChanged = state.playerColor !== myColor;
          state.playerColor = myColor;
          state.flipped = myColor === "b";
          if (colorChanged && state.mode === "tournament") {
            window.AntiCheat.localColor = myColor;
          }
        }

        // Safe PGN sync on reconnect: strictly require prefix match so history cannot be rewritten
        if (
          typeof data.pgn === "string" &&
          data.pgn.length > 0 &&
          data.pgn.length <= 20000 &&
          state.chess &&
          !state.gameOver
        ) {
          const temp = new window.ShidoLibs.Chess();
          try {
            temp.loadPgn(data.pgn);
            const localHist = state.chess.history();
            const remoteHist = temp.history();
            if (remoteHist.length > localHist.length) {
              let prefixValid = true;
              for (let i = 0; i < localHist.length; i++) {
                if (localHist[i] !== remoteHist[i]) {
                  prefixValid = false;
                  break;
                }
              }

              let allowSync = prefixValid;
              if (
                allowSync &&
                state.mode === "tournament" &&
                localHist.length === 0 &&
                remoteHist.length > 1
              ) {
                allowSync = confirm(T("p2p_reconnect_confirm", { ply: remoteHist.length }));
              }

              if (allowSync) {
                state.chess.loadPgn(data.pgn);
                if (state.mode === "casual-p2p" && typeof data.timeControl === "string") {
                  const tc = parseTimeControl(data.timeControl);
                  if (tc.baseMs >= 0 && tc.baseMs <= 7200000 && tc.incMs >= 0 && tc.incMs <= 60000) {
                    state.baseMs = tc.baseMs;
                    state.incMs = tc.incMs;
                  }
                }
                if (state.baseMs > 0) {
                  const maxPossibleClock = state.baseMs + remoteHist.length * state.incMs;
                  const wMs = Number(data.whiteTimeMs);
                  const bMs = Number(data.blackTimeMs);
                  if (Number.isFinite(wMs)) {
                    state.whiteTimeMs = Math.max(1000, Math.min(maxPossibleClock, wMs));
                  }
                  if (Number.isFinite(bMs)) {
                    state.blackTimeMs = Math.max(1000, Math.min(maxPossibleClock, bMs));
                  }
                }
                syncLastMoveFromHistory();
                if (!state.chess.isGameOver()) startClockIfNeeded();
              }
            }
          } catch (_) {}
        }

        if (state.mode === "casual-p2p" && window.ChessP2P.isHost && window.ChessP2P.lobbyAnnounceData) {
          window.ChessP2P.announceLobbyHost({
            ...window.ChessP2P.lobbyAnnounceData,
            opponentName: state.p2pOpponentName,
            playerCount: 2
          });
        }
        if (window.ChessSound && window.ChessSound.playNotify) {
          window.ChessSound.playNotify();
        }
        $("p2pStatusBox").textContent = T("p2p_connected_status", {
          opp: state.p2pOpponentName,
          side: sideLabel(state.playerColor)
        });
        syncChatConnectionUI();
        updateP2PRoomButtons();
        updateToolbarAndBanners();
        renderAll();
      },
      onMove: (data, peerId) => {
        if (!isAuthorizedPeer(peerId)) return;
        if (!state.chess || state.gameOver) return;
        if (state.chess.turn() === state.playerColor) return;
        if (
          typeof data.from !== "string" ||
          typeof data.to !== "string" ||
          !/^[a-h][1-8]$/.test(data.from) ||
          !/^[a-h][1-8]$/.test(data.to)
        ) {
          return;
        }
        if (data.promotion !== undefined && !["q", "r", "b", "n"].includes(data.promotion)) {
          return;
        }
        if (Number.isInteger(data.seq)) {
          if (data.seq <= state.remoteSeq) return;
          state.remoteSeq = data.seq;
        }
        executeLocalMove(
          { from: data.from, to: data.to, promotion: data.promotion },
          true,
          data
        );
      },
      onControl: (data, peerId) => {
        if (data && data.kind === "room_full" && state.mode === "casual-p2p" && !state.p2pConnected) {
          leaveP2PRoom(true);
          showToast(T("toast_p2p_room_full"), "warn");
          return;
        }
        if (!isAuthorizedPeer(peerId) || typeof data.kind !== "string") return;

        switch (data.kind) {
          case "resign":
            if (state.gameOver) break;
            finishGame(state.playerColor, { key: "res_opp_resign" });
            break;
          case "offer_draw":
            if (state.gameOver || !canShowPeerPrompt()) break;
            if (confirm(T("p2p_draw_offer_confirm", { opp: state.p2pOpponentName }))) {
              window.ChessP2P.sendControl({ kind: "accept_draw" });
              finishGame("draw", { key: "p2p_draw_agreed_both" });
            } else {
              window.ChessP2P.sendControl({ kind: "decline_draw" });
            }
            break;
          case "accept_draw":
            if (state.gameOver || !state.drawOfferPending) break;
            state.drawOfferPending = false;
            finishGame("draw", { key: "res_draw_agreed" });
            break;
          case "decline_draw":
            if (!state.drawOfferPending) break;
            state.drawOfferPending = false;
            showToast(T("toast_draw_declined"), "warn");
            break;
          case "request_rematch": {
            if (state.mode !== "casual-p2p" || !canShowPeerPrompt()) break;
            if (confirm(T("p2p_rematch_confirm", { opp: state.p2pOpponentName }))) {
              window.ChessP2P.sendControl({ kind: "accept_rematch" });
              const nextColor = state.playerColor === "w" ? "b" : "w";
              startNewGame({
                mode: "casual-p2p",
                playerColor: nextColor,
                timeControl: state.timeControlStr
              });
              showToast(T("toast_rematch_started"));
            } else {
              window.ChessP2P.sendControl({ kind: "decline_rematch" });
            }
            break;
          }
          case "accept_rematch": {
            if (state.mode !== "casual-p2p" || !state.rematchRequestPending) break;
            state.rematchRequestPending = false;
            const nextColor = state.playerColor === "w" ? "b" : "w";
            startNewGame({
              mode: "casual-p2p",
              playerColor: nextColor,
              timeControl: state.timeControlStr
            });
            showToast(T("toast_rematch_started"));
            break;
          }
          case "decline_rematch":
            if (state.mode !== "casual-p2p" || !state.rematchRequestPending) break;
            state.rematchRequestPending = false;
            showToast(T("p2p_rematch_declined"), "warn");
            break;
          case "rematch": {
            if (state.mode !== "casual-p2p" || !state.gameOver) break;
            const nextColor = state.playerColor === "w" ? "b" : "w";
            startNewGame({
              mode: "casual-p2p",
              playerColor: nextColor,
              timeControl: state.timeControlStr
            });
            showToast(T("toast_rematch_started"));
            break;
          }
          case "peer_audit_notice": {
            if (state.mode !== "tournament" || !state.gameOver) break;
            state.peerAuditNotice = {
              riskScore: Math.max(0, Math.min(100, Number(data.riskScore) || 0)),
              verdict: sanitizeText(data.verdict || "Selesai", 60),
              tabOwn: Math.max(0, Number(data.tabOwn) || 0),
              flags: Array.isArray(data.flags)
                ? data.flags.slice(0, 3).map((f) => sanitizeText(String(f), 140)).filter(Boolean)
                : []
            };
            if (state.lastAutoAudit) {
              state.lastAutoAudit.peerNotice = state.peerAuditNotice;
            }
            renderGameOverAutoAudit();
            renderAutoAuditPanel();
            break;
          }
        }
      },
      onChat: (data, peerId) => {
        if (!isAuthorizedPeer(peerId) || typeof data.text !== "string") return;
        const cleanText = sanitizeText(data.text, 200);
        if (!cleanText) return;
        const cleanSender = sanitizeText(data.sender, 24) || T("opponent_default");
        appendChatLine({ isSelf: false, sender: cleanSender, text: cleanText });
      },
      onSignature: (data, peerId) => {
        if (!isAuthorizedPeer(peerId)) return;
        if (state.mode !== "tournament" || !state.gameOver || !state.activeTournament) return;
        if (data.color !== "w" && data.color !== "b") return;
        // Opponent cannot overwrite local player's signature
        if (data.color === state.playerColor) return;

        const nowSec = Math.floor(Date.now() / 1000);
        const incomingDeadline = Number(data.deadline);
        const targetDeadline =
          Number.isInteger(incomingDeadline) &&
          incomingDeadline >= nowSec + 30 &&
          incomingDeadline <= nowSec + 86400
            ? incomingDeadline
            : state.signatures.deadline;
        if (!targetDeadline || !state.signatures.pgnHash) return;

        let wallets;
        try {
          wallets = getTournamentWallets(state.activeTournament);
        } catch (_) {
          return;
        }

        const expectedSigner = data.color === "w" ? wallets.playerWhite : wallets.playerBlack;
        const isValid = window.ShidoWeb3.verifyMatchSignature({
          tournamentId: state.activeTournament.id,
          matchId: state.activeMatchId,
          playerWhite: wallets.playerWhite,
          playerBlack: wallets.playerBlack,
          winner: state.signatures.winnerAddr,
          pgnHash: state.signatures.pgnHash,
          deadline: targetDeadline,
          signature: data.signature,
          expectedSigner
        });
        if (!isValid) {
          showToast("Tanda tangan EIP-712 dari lawan tidak valid & ditolak.", "warn");
          return;
        }

        if (data.color === "w" && state.signatures.deadline !== targetDeadline) {
          state.signatures.deadline = targetDeadline;
          if (state.signatures.b) {
            state.signatures.b = null;
            showToast("Deadline disinkronkan dari Putih, silakan tanda tangan ulang.", "warn");
          }
        } else if (!state.signatures.deadline) {
          state.signatures.deadline = targetDeadline;
        }
        state.signatures[data.color] = data.signature;
        showToast("Tanda tangan EIP-712 lawan terverifikasi!");
        updateSettlementButtons();
      }
    });
  }

  function syncChatConnectionUI() {
    const pill = $("p2pChatConnPill");
    if (!pill) return;
    const isLive = Boolean(state.p2pConnected);
    pill.classList.toggle("live", isLive);
    pill.textContent = isLive ? T("chat_live_pill") : T("chat_waiting_pill");
  }

  function clearChatLog() {
    const log = $("p2pChatLog");
    if (!log) return;
    log.querySelectorAll(".chat-msg").forEach((el) => el.remove());
    const empty = $("p2pChatEmpty");
    if (empty) empty.classList.remove("hidden");
  }

  function appendChatLine({ isSelf, sender, text }) {
    const log = $("p2pChatLog");
    if (!log) return;
    const empty = $("p2pChatEmpty");
    if (empty) empty.classList.add("hidden");

    while (log.querySelectorAll(".chat-msg").length >= 60) {
      const firstMsg = log.querySelector(".chat-msg");
      if (!firstMsg) break;
      firstMsg.remove();
    }

    const row = document.createElement("div");
    row.className = `chat-msg ${isSelf ? "is-self" : "is-opp"}`;

    const dot = document.createElement("span");
    dot.className = `chat-dot ${isSelf ? "is-self" : "is-opp"}`;
    const dotTitle = isSelf ? T("you") : sanitizeText(sender, 24) || T("opponent_default");
    dot.title = dotTitle;
    dot.setAttribute("aria-label", dotTitle);

    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";

    const body = document.createElement("div");
    body.className = "chat-body";
    const emoteOnly = window.ChessPwEmotes
      ? window.ChessPwEmotes.renderRichText(body, text)
      : ((body.textContent = text), false);
    if (emoteOnly) bubble.classList.add("is-emote-only");

    const timeEl = document.createElement("span");
    timeEl.className = "chat-time";
    const now = new Date();
    timeEl.textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    bubble.append(body, timeEl);
    row.append(dot, bubble);
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function normalizeRoomInput(raw) {
    const clean = String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
    if (!clean) return "";
    if (/^[1-9][0-9]{0,2}$/.test(clean)) return `room-${clean}`;
    return clean;
  }

  function formatRoomLabel(code) {
    const raw = String(code || "");
    const m = /^room-(\d+)$/i.exec(raw);
    return m ? `Room ${m[1]}` : raw;
  }

  function pickNextFreeNumberedRoom(rooms) {
    const taken = new Set((rooms || []).map((r) => String(r.roomCode || "").toLowerCase()));
    for (let i = 1; i <= 99; i++) {
      const candidate = `room-${i}`;
      if (!taken.has(candidate)) return candidate;
    }
    return generateRoomCode();
  }

  function syncSlotButtonsUI(roomsOverride = null) {
    const bar = $("p2pSlotBar");
    if (!bar) return;
    const rooms = Array.isArray(roomsOverride)
      ? roomsOverride
      : window.ChessP2P && typeof window.ChessP2P.getLobbyRooms === "function"
      ? window.ChessP2P.getLobbyRooms()
      : [];
    const byRoom = new Map(rooms.map((r) => [String(r.roomCode || "").toLowerCase(), r]));
    const inCasualRoom = Boolean(
      window.ChessP2P && window.ChessP2P.roomCode && state.mode === "casual-p2p"
    );
    const activeCode = inCasualRoom
      ? String(window.ChessP2P.roomCode || "").toLowerCase()
      : normalizeRoomInput($("p2pRoomInput")?.value || "").toLowerCase();

    bar.querySelectorAll(".room-slot-btn[data-slot]").forEach((btn) => {
      const slot = String(btn.dataset.slot || "").toLowerCase();
      const entry = byRoom.get(slot);
      const count = entry ? (entry.playerCount === 2 ? 2 : 1) : 0;
      btn.classList.toggle("selected", activeCode === slot);
      btn.classList.toggle("has-waiting", count === 1);
      btn.classList.toggle("is-full", count === 2);
      btn.disabled = inCasualRoom;
      const capEl = btn.querySelector(".slot-cap");
      if (capEl) capEl.textContent = count > 0 ? `${count}/2` : "";
    });
  }

  function updateP2PRoomButtons() {
    const inCasualRoom = Boolean(
      window.ChessP2P && window.ChessP2P.roomCode && state.mode === "casual-p2p"
    );
    if ($("btnHostP2p")) $("btnHostP2p").classList.toggle("hidden", inCasualRoom);
    if ($("btnLeaveP2p")) {
      $("btnLeaveP2p").classList.toggle("hidden", !inCasualRoom);
      $("btnLeaveP2p").disabled = !inCasualRoom;
    }
    if ($("btnCopyInvite")) $("btnCopyInvite").disabled = !inCasualRoom;
    if ($("p2pRoomInput")) $("p2pRoomInput").disabled = inCasualRoom;
    if ($("p2pTimeControl")) $("p2pTimeControl").disabled = inCasualRoom;
    if ($("btnGenRoom")) $("btnGenRoom").disabled = inCasualRoom;
    syncSlotButtonsUI();
  }

  function renderP2PLobby(listOverride = null) {
    const listEl = $("p2pLobbyList");
    const countEl = $("p2pLobbyCount");
    if (!listEl) return;
    const rooms = Array.isArray(listOverride)
      ? listOverride
      : window.ChessP2P && typeof window.ChessP2P.getLobbyRooms === "function"
      ? window.ChessP2P.getLobbyRooms()
      : [];
    syncSlotButtonsUI(rooms);
    if (countEl) countEl.textContent = String(rooms.length);

    listEl.textContent = "";
    if (!rooms.length) {
      const empty = document.createElement("div");
      empty.className = "lobby-empty";
      empty.textContent = T("lobby_empty");
      listEl.appendChild(empty);
      return;
    }

    rooms.forEach((item) => {
      const count = item.playerCount === 2 ? 2 : 1;
      const isFull = count >= 2;
      const row = document.createElement("div");
      row.className = `lobby-row${item.isSelf ? " is-self" : ""}`;

      const info = document.createElement("div");
      info.className = "lobby-peer-info";
      const nameEl = document.createElement("div");
      nameEl.className = "lobby-peer-name";
      const roomLbl = formatRoomLabel(item.roomCode);
      const playersLine =
        isFull && item.opponentName
          ? `${item.displayName} vs ${item.opponentName}`
          : item.isSelf
          ? `${item.displayName} (${T("you")})`
          : item.displayName;
      nameEl.textContent = `${roomLbl} · ${playersLine}`;

      const metaEl = document.createElement("div");
      metaEl.className = "lobby-peer-meta";
      const tcLbl =
        item.timeControl === "0|0" ? T("tc_none") : formatTimeControlLabel(item.timeControl);
      metaEl.textContent = tcLbl;
      info.append(nameEl, metaEl);
      row.appendChild(info);

      const rightBox = document.createElement("div");
      rightBox.className = "lobby-row-right";

      const capPill = document.createElement("span");
      capPill.className = `lobby-cap-pill${isFull ? " full" : ""}`;
      capPill.textContent = `${count}/2`;
      rightBox.appendChild(capPill);

      if (isFull) {
        const fullTag = document.createElement("span");
        fullTag.className = "lobby-full-tag";
        fullTag.textContent = T("lobby_full_badge");
        rightBox.appendChild(fullTag);
      } else if (item.isSelf) {
        const waitTag = document.createElement("span");
        waitTag.className = "lobby-self-tag";
        waitTag.textContent = T("lobby_waiting_self");
        rightBox.appendChild(waitTag);
      } else {
        const joinBtn = document.createElement("button");
        joinBtn.type = "button";
        joinBtn.className = "lobby-join-btn";
        joinBtn.textContent = T("lobby_join");
        joinBtn.addEventListener("click", () => {
          if ($("p2pRoomInput")) {
            $("p2pRoomInput").value = formatRoomLabel(item.roomCode).replace(/^Room\s+/i, "");
          }
          joinP2PRoom(item.roomCode, "casual-p2p", false, item.timeControl);
        });
        rightBox.appendChild(joinBtn);
      }

      row.appendChild(rightBox);
      listEl.appendChild(row);
    });
  }

  function ensureP2PLobbyStarted() {
    if (!window.ChessP2P || typeof window.ChessP2P.joinLobby !== "function") return Promise.resolve();
    return window.ChessP2P.joinLobby((rooms) => renderP2PLobby(rooms)).catch(() => {});
  }

  function leaveP2PRoom(skipConfirm = false) {
    if (
      !skipConfirm &&
      state.mode === "casual-p2p" &&
      state.p2pConnected &&
      !state.gameOver &&
      state.chess &&
      state.chess.history().length > 0
    ) {
      if (!confirm(T("toast_confirm_leave_p2p"))) return;
    }

    state.p2pConnected = false;
    state.p2pOpponentName = T("waiting_opponent");
    state.opponentWallet = null;
    state.lockedPeerId = null;
    state.lockedClientId = null;
    state.remoteSeq = 0;
    state.rematchRequestPending = false;
    state.drawOfferPending = false;

    if (window.ChessP2P) {
      window.ChessP2P.stopLobbyAnnounce();
      window.ChessP2P.leave();
    }
    clearChatLog();
    syncChatConnectionUI();
    updateP2PRoomButtons();

    if ($("p2pStatusBox")) $("p2pStatusBox").textContent = T("p2p_not_connected");

    startNewGame({
      mode: "ai",
      difficulty: $("aiDifficulty") ? $("aiDifficulty").value : 2,
      playerColor: $("aiPlayerColor") ? $("aiPlayerColor").value : "w",
      timeControl: $("aiTimeControl") ? $("aiTimeControl").value : "0|0"
    });
    showToast(T("toast_p2p_left"));
  }

  async function joinP2PRoom(roomCode, modeName, isHost, timeControl, joinOpts = {}) {
    if (state.p2pJoining) return false;
    state.p2pJoining = true;
    try {
      state.p2pConnected = false;
      state.p2pOpponentName = T("waiting_opponent");
      state.opponentWallet = null;
      state.lockedPeerId = null;
      state.lockedClientId = null;
      state.remoteSeq = 0;
      clearChatLog();
      syncChatConnectionUI();
      startNewGame({
        mode: modeName,
        playerColor: isHost ? "w" : "b",
        timeControl: timeControl || "300|0"
      });
      $("p2pStatusBox").textContent = T("p2p_connecting_status");

      const activeProf = getActiveWalletProfile();
      const resolvedName =
        (activeProf && activeProf.name) ||
        sanitizeText($("p2pDisplayName").value, 24) ||
        T("player_default");

      const joinedCode = await window.ChessP2P.join(roomCode, {
        displayName: resolvedName,
        isHost,
        walletAddress: window.ShidoWeb3.account,
        getWalletAddress: () => window.ShidoWeb3.account,
        signAuth:
          modeName === "tournament" && window.ShidoWeb3.signer
            ? (msg) => window.ShidoWeb3.signer.signMessage(msg)
            : null,
        getProfile: () => {
          const p = getActiveWalletProfile();
          return p ? { name: p.name } : null;
        }
      });
      if (!joinedCode) return false;

      updateP2PRoomButtons();
      const roomLbl = formatRoomLabel(roomCode);
      $("p2pStatusBox").textContent = T("p2p_room_active", { code: roomLbl });
      showToast(T("p2p_joined_toast", { code: roomLbl }));

      const shouldPublish =
        modeName === "casual-p2p" &&
        isHost &&
        (joinOpts.forcePublish || Boolean($("p2pPublishLobby") && $("p2pPublishLobby").checked));
      if (shouldPublish && window.ChessP2P.announceLobbyHost) {
        await window.ChessP2P.announceLobbyHost({
          roomCode,
          displayName: resolvedName,
          timeControl: timeControl || "300|0"
        });
      }
      return true;
    } catch (err) {
      try {
        window.ChessP2P.leave();
      } catch {}
      state.p2pConnected = false;
      state.lockedPeerId = null;
      state.lockedClientId = null;
      if (state.mode === "casual-p2p") {
        startNewGame({
          mode: "ai",
          difficulty: $("aiDifficulty") ? $("aiDifficulty").value : state.aiDifficulty,
          playerColor: $("aiPlayerColor") ? $("aiPlayerColor").value : "w",
          timeControl: $("aiTimeControl") ? $("aiTimeControl").value : "0|0"
        });
      }
      updateP2PRoomButtons();
      syncChatConnectionUI();
      const reason = (err && err.message) || "P2P Error";
      showToast(T("p2p_join_failed", { reason }), "err");
      if ($("p2pStatusBox")) $("p2pStatusBox").textContent = T("p2p_join_failed", { reason });
      return false;
    } finally {
      state.p2pJoining = false;
    }
  }

  // ---------- Shido Web3, Tournament Server, Wallet Profile & Tournaments ----------
  function formatTimeControlLabel(tcStr) {
    const map = { "180|2": "Blitz 3+2", "300|0": "Blitz 5+0", "600|0": "Rapid 10+0" };
    return map[String(tcStr || "180|2")] || String(tcStr || "Blitz 3+2").replace("|", "+");
  }

  async function ensureTournamentAuthToken() {
    const w3 = window.ShidoWeb3;
    const baseUrl = w3.tournamentServerUrl;
    if (!baseUrl) throw new Error("URL Server Turnamen belum dikonfigurasi.");
    if (!w3.account || w3.isWatchOnly || !w3.signer) {
      throw new Error(
        "Mode Watch-Only tidak dapat login ke server turnamen. Buka dari DApp Browser di dalam aplikasi Shido Wallet."
      );
    }

    const cacheKey = `mysatpam_srv_token_${w3.account.toLowerCase()}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) return cached;
    } catch (_) {}

    const nonceRes = await fetch(`${baseUrl}/api/auth/nonce?wallet=${encodeURIComponent(w3.account)}`);
    const nonceData = await nonceRes.json();
    if (!nonceRes.ok || !nonceData.message) {
      throw new Error(nonceData.error || "Gagal meminta nonce autentikasi server.");
    }

    const signature = await w3.signer.signMessage(nonceData.message);
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet: w3.account, signature })
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.token) {
      throw new Error(verifyData.error || "Verifikasi login server turnamen gagal.");
    }

    try {
      sessionStorage.setItem(cacheKey, verifyData.token);
    } catch (_) {}
    return verifyData.token;
  }

  function disconnectTournamentSocket() {
    if (state.tourneySocket) {
      try {
        state.tourneySocket.disconnect();
      } catch (_) {}
      state.tourneySocket = null;
    }
  }

  async function connectTournamentSocket() {
    const baseUrl = window.ShidoWeb3.tournamentServerUrl;
    if (!baseUrl || !window.ShidoWeb3.account || window.ShidoWeb3.isWatchOnly) return null;
    if (state.tourneySocket && state.tourneySocket.connected) return state.tourneySocket;

    const token = await ensureTournamentAuthToken();
    const ioClient = await window.ShidoLibs.loadSocketIO();
    disconnectTournamentSocket();

    const sock = ioClient(baseUrl, {
      auth: { token },
      transports: ["websocket", "polling"]
    });
    state.tourneySocket = sock;

    const openServerAssignedMatch = (data) => {
      const cached = (state.cachedTournaments || []).find((x) => x.id === Number(data.tournamentId));
      state.activeTournament = cached || {
        id: Number(data.tournamentId),
        players: [window.ShidoWeb3.account, data.opponent],
        maxPlayers: 50
      };
      state.activeMatchId = Number(data.matchId || 1);
      state.p2pOpponentName = window.ShidoWeb3.shortAddress(data.opponent);

      startNewGame({
        mode: "tournament",
        playerColor: data.color,
        opponentWallet: data.opponent,
        timeControl: data.timeControl || "180|2",
        serverMatchKey: data.matchKey
      });

      if (data.pgn) {
        try {
          state.chess.loadPgn(data.pgn);
          syncLastMoveFromHistory();
        } catch (_) {}
      }
      if (typeof data.whiteTimeMs === "number" && typeof data.blackTimeMs === "number") {
        state.whiteTimeMs = data.whiteTimeMs;
        state.blackTimeMs = data.blackTimeMs;
        if (state.chess && state.chess.history().length > 0) {
          startClockIfNeeded();
        }
      }
      renderAll();
      showToast(
        `Ronde #${data.round} siap! Anda bermain sebagai Catur ${data.color === "w" ? "Putih" : "Hitam"} vs ${state.p2pOpponentName}.`
      );
    };

    sock.on("match:assigned", openServerAssignedMatch);
    sock.on("match:sync", openServerAssignedMatch);

    sock.on("match:move_update", (data) => {
      if (!data || data.matchKey !== state.serverMatchKey || !state.chess || state.gameOver) return;
      if (state.chess.turn() !== state.playerColor) {
        executeLocalMove(
          { from: data.from, to: data.to, promotion: data.promotion || undefined },
          true,
          data
        );
      }
      if (typeof data.whiteTimeMs === "number") state.whiteTimeMs = data.whiteTimeMs;
      if (typeof data.blackTimeMs === "number") state.blackTimeMs = data.blackTimeMs;
      renderClocks();
    });

    sock.on("match:ended", (data) => {
      if (!data || data.matchKey !== state.serverMatchKey) return;
      if (data.matchAudit) {
        state.lastServerMatchAudit = data.matchAudit;
        const tid = Number(data.tournamentId || state.activeTournament?.id || 0);
        if (tid && state.tourneyServerStates[tid]) {
          state.tourneyServerStates[tid].matchAudits = state.tourneyServerStates[tid].matchAudits || {};
          state.tourneyServerStates[tid].matchAudits[data.matchId] = data.matchAudit;
        }
      }
      if (state.gameOver) {
        applyServerMatchAudit(data.matchAudit);
      } else {
        finishGame(data.winnerSide, data.reason || "Pertandingan selesai.");
      }
      renderTournaments();
    });

    sock.on("tourney:bye", (data) => {
      showToast(`Ronde #${data.round}: Anda mendapat BYE (+1 poin penuh) otomatis!`);
      renderTournaments();
    });

    sock.on("tourney:round_started", (data) => {
      showToast(`Turnamen #${data.tournamentId}: Ronde ${data.round}/${data.totalRounds} dimulai!`);
      renderTournaments();
    });

    sock.on("tourney:batch_registered", () => renderTournaments());
    sock.on("tourney:finalized", (data) => {
      if (data && data.tournamentId) {
        const cur = state.tourneyServerStates[data.tournamentId] || { tournamentId: data.tournamentId };
        cur.finalizedOnChain = true;
        if (Array.isArray(data.auditReports)) cur.auditReports = data.auditReports;
        state.tourneyServerStates[data.tournamentId] = cur;
      }
      showToast(`Turnamen #${data.tournamentId} selesai & diaudit otomatis!`);
      renderAutoAuditPanel();
      renderTournaments();
    });

    return sock;
  }

  async function openSponsorModal(t) {
    const w3 = window.ShidoWeb3;
    if (!w3.account || w3.isWatchOnly || !window.ethereum) {
      showToast(T("wallet_required_sponsor"), "warn");
      return;
    }
    state.pendingSponsorTournamentId = t.id;
    const prof = getActiveWalletProfile();
    if ($("sponsorModalTitle")) {
      $("sponsorModalTitle").textContent = T("sponsor_title_id", { id: t.id });
    }
    if ($("sponsorModalDesc")) {
      $("sponsorModalDesc").textContent = T("sponsor_desc_id", {
        title: t.title,
        prize: formatAmountShido(t.prizePool)
      });
    }
    if ($("sponsorAmountInput")) $("sponsorAmountInput").value = "10";
    document.querySelectorAll(".sponsor-donate-chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.donate === "10");
    });
    if ($("sponsorLabelInput") && !$("sponsorLabelInput").value && prof) {
      $("sponsorLabelInput").value = prof.name;
    }
    if ($("sponsorModal")) $("sponsorModal").classList.remove("hidden");
  }

  async function initiateClaimPrize(t) {
    const w3 = window.ShidoWeb3;
    if (!w3.account) {
      showToast(T("wallet_required_tourney"), "warn");
      return;
    }

    const { ok, balanceStr } = await w3.hasEnoughGasForClaim("0.005");
    if (w3.isWatchOnly || !ok) {
      state.pendingClaimTournamentId = t.id;
      if ($("claimGasPrizeText")) {
        $("claimGasPrizeText").innerHTML = w3.isWatchOnly
          ? T("claim_watch_html")
          : T("claim_gas_bal_html", { bal: escapeHtml(balanceStr) });
      }
      if ($("claimGasWalletAddr")) $("claimGasWalletAddr").value = w3.account;
      if ($("claimGasModal")) $("claimGasModal").classList.remove("hidden");
      return;
    }

    try {
      const res = await w3.claimPrize(t.id);
      showToast(res?.payout ? `Hadiah ${res.payout} SHIDO berhasil dicairkan!` : "Hadiah SHIDO berhasil dicairkan!");
      renderTournaments();
    } catch (err) {
      showToast(err.message, "warn");
    }
  }

  function updateTourneyNoGasBanner({ hasGas, balanceStr, isWatchOnly }) {
    const banner = $("tourneyNoGasBanner");
    const msgEl = $("tourneyNoGasMsg");
    if (!banner || !msgEl) return;
    if (!window.ShidoWeb3.account || (hasGas && !isWatchOnly)) {
      banner.classList.add("hidden");
      return;
    }
    msgEl.innerHTML = isWatchOnly
      ? T("nogas_watch_html")
      : T("nogas_low_html", { bal: escapeHtml(balanceStr) });
    banner.classList.remove("hidden");
  }

  async function ensureTourneyGasOrRedirect(requiredShido = "0") {
    const w3 = window.ShidoWeb3;
    if (!w3.account) {
      showToast(T("wallet_required_tourney"), "warn");
      return false;
    }
    if (w3.isWatchOnly || !window.ethereum) {
      updateTourneyNoGasBanner({ hasGas: false, balanceStr: "0", isWatchOnly: true });
      showToast(T("toast_watch_blocked"), "warn");
      return false;
    }
    const bal = await w3.checkShidoBalance({ requiredShido, minGasShido: "0.005" });
    if (!bal.ok) {
      updateTourneyNoGasBanner({ hasGas: bal.hasGas, balanceStr: bal.balanceStr, isWatchOnly: false });
      showToast(
        T("toast_low_shido", { bal: bal.balanceStr, needed: bal.neededStr }),
        "warn"
      );
      return false;
    }
    return true;
  }

  async function handleDirectTournamentJoin(t) {
    const ok = await ensureTourneyGasOrRedirect(t.entryFee || "0", "daftar turnamen");
    if (!ok) return;
    try {
      await window.ShidoWeb3.joinTournament(t);
      showToast(T("toast_tourney_joined"));
      if (window.ShidoWeb3.tournamentServerUrl) {
        await connectTournamentSocket().catch(() => {});
      }
      renderTournaments();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  function formatAmountShido(val, zeroText = "0 SHIDO") {
    const num = Number(val || 0);
    if (!Number.isFinite(num) || num <= 0) return zeroText;
    const clean = parseFloat(num.toFixed(4)).toString();
    return `${clean} SHIDO`;
  }

  function formatDurationHuman(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    if (s >= 86400 && s % 86400 === 0) {
      const hours = Math.round(s / 3600);
      return hours === 24 ? T("dur_24h") : T("dur_days", { n: Math.round(s / 86400) });
    }
    if (s >= 3600) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return m > 0 ? T("dur_hm", { h, m }) : T("dur_h", { h });
    }
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return rem > 0 ? T("dur_ms", { m, rem }) : T("dur_m", { m });
    }
    return T("dur_s", { s });
  }

  function updateTourneyPrizePreview() {
    const box = $("tourneyPrizePreview");
    if (!box) return;
    const fee = Math.max(0, Number($("tourneyFee")?.value || 0));
    const sponsor = Math.max(0, Number($("tourneySponsorFee")?.value || 0));
    const rawPlayers = Number($("tourneyPlayers")?.value || 2);
    const players = Math.max(2, Math.min(128, Math.floor(Number.isFinite(rawPlayers) ? rawPlayers : 2)));
    const total = Number.isFinite(fee) && Number.isFinite(sponsor)
      ? parseFloat((sponsor + fee * players).toFixed(4))
      : 0;

    document.querySelectorAll(".fee-chip:not(.sponsor-chip):not(.players-chip)").forEach((chip) => {
      chip.classList.toggle("active", Number(chip.dataset.fee) === fee);
    });
    document.querySelectorAll(".sponsor-chip").forEach((chip) => {
      chip.classList.toggle("active", Number(chip.dataset.sponsor) === sponsor);
    });
    document.querySelectorAll(".players-chip").forEach((chip) => {
      chip.classList.toggle("active", Number(chip.dataset.players) === players);
    });

    if (total <= 0) {
      box.innerHTML = `
        <div class="prize-preview-main">${T("preview_friendly_main")}</div>
        <div class="prize-preview-sub">${T("preview_friendly_sub")}</div>
      `;
      return;
    }

    const totalFmt = formatAmountShido(total);
    const sourceNote =
      fee === 0 && sponsor > 0
        ? T("preview_src_sponsor", { amt: formatAmountShido(sponsor) })
        : sponsor > 0
        ? T("preview_src_mixed", { amt: formatAmountShido(sponsor), n: players })
        : T("preview_src_fees", { n: players });

    if (players === 2) {
      box.innerHTML = `
        <div class="prize-preview-main">${T("preview_est_main", { total: totalFmt })}</div>
        <div class="prize-preview-sub">${T("preview_est_2p", { src: sourceNote })}</div>
      `;
    } else {
      const first = formatAmountShido(parseFloat((total * 0.7).toFixed(4)));
      const second = formatAmountShido(parseFloat((total - parseFloat((total * 0.7).toFixed(4))).toFixed(4)));
      box.innerHTML = `
        <div class="prize-preview-main">${T("preview_est_main", { total: totalFmt })}</div>
        <div class="prize-preview-sub">${T("preview_est_mp", { src: sourceNote, first, second })}</div>
      `;
    }
  }

  function refreshWalletHeader() {
    const w3 = window.ShidoWeb3;
    const dot = $("walletDot");
    const label = $("walletHeaderLabel");
    const walletBtn = $("btnWalletHeader");
    const profCard = $("playerProfileCard");
    const connectHint = $("tourneyConnectHint");
    const p2pNameField = $("p2pDisplayNameField");
    const p2pHostRow = $("p2pHostRow");

    if (w3.account) {
      const prof = getWalletProfile(w3.account);

      dot.className = "dot online";
      label.textContent = T("disconnect");
      walletBtn.classList.add("is-connected");
      walletBtn.title = T("wallet_disconnect_hint", { addr: w3.shortAddress(w3.account) });
      if (connectHint) connectHint.classList.add("hidden");
      if (p2pNameField) p2pNameField.classList.add("hidden");
      if (p2pHostRow) p2pHostRow.classList.add("single-col");

      if (profCard) {
        profCard.classList.remove("hidden");
        $("cardProfileName").textContent = prof.name;
        $("cardProfileTitle").textContent = prof.title;
        $("cardProfileAddr").textContent = w3.shortAddress(w3.account);
        $("cardProfileChain").textContent = "Shido";
        $("statGames").textContent = String(prof.stats.games);
        $("statWins").textContent = String(prof.stats.wins);
        $("statDraws").textContent = String(prof.stats.draws);
        $("statLosses").textContent = String(prof.stats.losses);

        const activeAcc = w3.account;
        w3.checkShidoBalance({ requiredShido: "0", minGasShido: "0.005" }).then((bal) => {
          if (window.ShidoWeb3.account === activeAcc) {
            if ($("cardProfileBalance")) {
              $("cardProfileBalance").textContent = `${bal.balanceStr} SHIDO`;
            }
            updateTourneyNoGasBanner({
              hasGas: bal.hasGas,
              balanceStr: bal.balanceStr,
              isWatchOnly: w3.isWatchOnly
            });
          }
        });
      }

      if ($("p2pDisplayName")) {
        $("p2pDisplayName").value = prof.name;
      }
      if ($("btnCreateTourney")) {
        $("btnCreateTourney").disabled = false;
        $("btnCreateTourney").title = "";
      }
    } else {
      dot.className = "dot offline";
      label.textContent = T("connect");
      walletBtn.classList.remove("is-connected");
      walletBtn.title = T("wallet_connect_hint");
      if (connectHint) connectHint.classList.remove("hidden");
      if ($("tourneyNoGasBanner")) $("tourneyNoGasBanner").classList.add("hidden");
      if (p2pNameField) p2pNameField.classList.remove("hidden");
      if (p2pHostRow) p2pHostRow.classList.remove("single-col");

      if (profCard) profCard.classList.add("hidden");
      if ($("profileModal")) $("profileModal").classList.add("hidden");

      if ($("btnCreateTourney")) {
        $("btnCreateTourney").disabled = true;
        $("btnCreateTourney").title = T("connect_hdr_tooltip");
      }
    }

    if (state.chess) {
      renderPlayerBars();
    }
  }

  function isTournamentActionableOrActive(t, myId) {
    if (t.status === 0 || t.status === 1) return true;
    const joined = Boolean(myId && t.players.some((p) => sameAddr(p, myId)));
    const isCreator = sameAddr(myId, t.creator);
    if (parseFloat(t.myPendingBondRefund || "0") > 0) return true;
    if (t.status === 2) {
      const hasSecondWinner = t.isDraw || (t.winnerCount === 2 && Boolean(t.secondPlace));
      const bothClaimed = hasSecondWinner
        ? Boolean(t.firstClaimed && t.secondClaimed)
        : Boolean(t.firstClaimed);
      return Boolean(t.disputed || !bothClaimed);
    }
    if (t.status === 3) {
      const canRefundPlayer = parseFloat(t.entryFee || "0") > 0 && joined && !t.myRefunded;
      const canRefundSponsor = parseFloat(t.mySponsorContribution || "0") > 0;
      return Boolean(canRefundPlayer || canRefundSponsor);
    }
    return false;
  }

  function buildTournamentCard(t, myId, nowSec) {
    const card = document.createElement("div");
    card.className = `tourney-item status-${t.status}`;

    const runTourneyTx = async (fn, okMsg, { okLevel = "info", errLevel = "err" } = {}) => {
      try {
        const res = await fn();
        showToast(typeof okMsg === "function" ? okMsg(res) : okMsg, okLevel);
        renderTournaments();
      } catch (err) {
        showToast(err.message, errLevel);
      }
    };

    const joined = Boolean(myId && t.players.some((p) => sameAddr(p, myId)));
    const isCreator = sameAddr(myId, t.creator);
    const isArbiter = sameAddr(myId, t.arbiter);
    const unlockSec = (t.finishedAt || 0) + (t.auditWindowSeconds || 0);
    const remainingAudit = Math.max(0, unlockSec - nowSec);
    const statusTag =
      t.status === 0
        ? "tag-open"
        : t.status === 1
        ? "tag-emerald"
        : t.status === 2
        ? "tag-gold"
        : "tag-neutral";

    const feeNum = Number(t.entryFee || 0);
    const poolNum = Number(t.prizePool || 0);
    const sponsorNum = Number(t.sponsorPool || 0);
    const targetPool = parseFloat((sponsorNum + feeNum * t.maxPlayers).toFixed(4));
    const feeLabel = feeNum <= 0 ? T("fee_free") : formatAmountShido(t.entryFee);
    const prizeLabel =
      t.status === 0 && poolNum < targetPool && targetPool > 0
        ? `${formatAmountShido(targetPool)}`
        : targetPool <= 0 && poolNum <= 0
        ? T("lbl_friendly")
        : formatAmountShido(t.prizePool);
    const formatLabel =
      t.format === 1
        ? T("t_fmt_swiss", { n: t.maxPlayers })
        : t.maxPlayers === 2
        ? T("t_fmt_duel")
        : T("t_fmt_ko", { n: t.maxPlayers });
    const timeLabel = formatTimeControlLabel(t.timeControl);
    const srvState = state.tourneyServerStates[t.id] || null;
    const fillPct = Math.min(100, Math.round((t.players.length / Math.max(1, t.maxPlayers)) * 100));

    const rolePill = joined
      ? `<span class="role-badge joined">${escapeHtml(T("lbl_registered"))}</span>`
      : isArbiter && !isCreator
      ? `<span class="role-badge arbiter">${escapeHtml(T("lbl_arbiter_badge"))}</span>`
      : "";

    const progressHtml =
      t.status === 0 || t.status === 1
        ? `
          <div class="tourney-slot-wrap">
            <div class="tourney-slot-label">
              <span>${escapeHtml(T("lbl_reg_players"))}</span>
              <strong>${escapeHtml(T("lbl_players_count", { cur: t.players.length, max: t.maxPlayers }))}</strong>
            </div>
            <div class="tourney-slot-track"><div class="tourney-slot-fill" style="width:${fillPct}%"></div></div>
          </div>
        `
        : "";

    card.innerHTML = `
      <div class="tourney-top">
        <div class="tourney-title-wrap">
          <span class="tourney-id-chip">#${t.id}</span>
          <span class="tourney-title">${escapeHtml(t.title)}</span>
          ${rolePill}
        </div>
        <span class="tag ${statusTag}">${escapeHtml(T(`t_status_${t.status}`))}</span>
      </div>
      <div class="tourney-highlights">
        <div class="t-stat-pill"><span>${escapeHtml(T("lbl_total_prize"))}</span><strong>${prizeLabel}</strong></div>
        <div class="t-stat-pill"><span>${escapeHtml(T("lbl_ticket"))}</span><strong>${feeLabel}</strong></div>
        <div class="t-stat-pill"><span>${escapeHtml(T("lbl_fmt_time"))}</span><strong>${escapeHtml(formatLabel)} · ${escapeHtml(timeLabel)}</strong></div>
        <div class="t-stat-pill"><span>${escapeHtml(T("lbl_inspect"))}</span><strong>${formatDurationHuman(t.auditWindowSeconds)}</strong></div>
      </div>
      ${progressHtml}
    `;

    const helperNote = document.createElement("div");
    helperNote.className = "tourney-step-note";

    const btnRow = document.createElement("div");
    btnRow.className = "btn-row";

    if (t.status === 0) {
      const seatsLeft = Math.max(0, t.maxPlayers - t.players.length);
      if (joined) {
        helperNote.textContent = T("t_open_joined", { seats: seatsLeft });
      } else if (isArbiter) {
        helperNote.textContent = T("t_open_arbiter");
      } else if (feeNum <= 0) {
        helperNote.textContent = T("t_open_free", { seats: seatsLeft });
      } else {
        helperNote.textContent = T("t_open_paid", { seats: seatsLeft });
      }
      card.appendChild(helperNote);

      const joinLabel = feeNum <= 0 ? T("lbl_join_gas") : T("lbl_join_fee", { fee: feeLabel });
      if (!myId) {
        const btn = makeActionBtn(joinLabel, "btn btn-primary btn-sm", () => {});
        btn.disabled = true;
        btn.title = T("connect_hdr_tooltip");
        btnRow.appendChild(btn);
      } else if (!joined && !isArbiter) {
        btnRow.appendChild(
          makeActionBtn(joinLabel, "btn btn-primary btn-sm", () => handleDirectTournamentJoin(t))
        );
      }

      const minEarlyPlayers = t.winnerCount === 2 ? 3 : 2;
      if (
        t.isV2 &&
        (isCreator || isArbiter) &&
        t.players.length >= minEarlyPlayers &&
        t.players.length < t.maxPlayers
      ) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_start_now", { n: t.players.length }), "btn btn-gold btn-sm", async () => {
            if (!confirm(`Mulai turnamen dengan ${t.players.length} peserta yang sudah terdaftar?`)) return;
            if (window.ShidoWeb3.tournamentServerUrl) {
              try {
                const authToken = await ensureTournamentAuthToken();
                const res = await fetch(`${window.ShidoWeb3.tournamentServerUrl}/api/tournaments/${t.id}/start`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ authToken })
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error || "Gagal memulai via server.");
                await connectTournamentSocket().catch(() => {});
                showToast("Turnamen dimulai & pairing Ronde 1 dibagikan otomatis!");
                renderTournaments();
                return;
              } catch (err) {
                showToast(err.message, "err");
                return;
              }
            }
            runTourneyTx(() => window.ShidoWeb3.startTournamentEarly(t.id), "Turnamen dimulai lebih awal!");
          })
        );
      }

      if (isCreator || isArbiter) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_cancel_tourney"), "btn btn-danger btn-sm", () => {
            if (!confirm("Batalkan turnamen ini? Semua peserta & dana sponsor dapat ditarik kembali.")) return;
            runTourneyTx(() => window.ShidoWeb3.cancelTournament(t.id), "Turnamen dibatalkan!");
          })
        );
      }
      if (nowSec >= t.createdAt + 7 * 86400) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_expire_refund"), "btn btn-secondary btn-sm", () =>
            runTourneyTx(
              () => window.ShidoWeb3.expireStalledTournament(t.id),
              "Turnamen kedaluwarsa dibatalkan, tiket siap ditarik kembali!"
            )
          )
        );
      }
    } else if (t.status === 1) {
      const hasServerBracket = Boolean(srvState && srvState.started && srvState.bracket);
      const isAutomatedLargeOrSwiss = hasServerBracket || t.format === 1 || t.maxPlayers > 8;

      if (isAutomatedLargeOrSwiss) {
        const br = srvState ? srvState.bracket : null;
        if (br) {
          const curRound = br.rounds[br.currentRound - 1];
          const myMatch =
            myId && curRound
              ? curRound.matches.find(
                  (m) => sameAddr(m.playerWhite, myId) || sameAddr(m.playerBlack, myId)
                )
              : null;
          const gotBye = Boolean(myId && curRound && sameAddr(curRound.byePlayer, myId));

          if (br.finished) {
            helperNote.textContent = T("t_act_finished");
          } else if (myMatch && myMatch.status === "pending") {
            const isW = sameAddr(myMatch.playerWhite, myId);
            const opp = isW ? myMatch.playerBlack : myMatch.playerWhite;
            helperNote.textContent = T("t_act_pending", {
              cur: br.currentRound,
              tot: br.totalRounds,
              table: myMatch.table,
              side: isW ? T("color_white") : T("color_black"),
              opp: window.ShidoWeb3.shortAddress(opp)
            });
          } else if (gotBye) {
            helperNote.textContent = T("t_act_bye", { cur: br.currentRound, tot: br.totalRounds });
          } else if (myMatch && myMatch.status === "settled") {
            helperNote.textContent = T("t_act_settled", { cur: br.currentRound, tot: br.totalRounds });
          } else {
            helperNote.textContent = T("t_act_running", {
              cur: br.currentRound,
              tot: br.totalRounds,
              fmt: t.format === 1 ? "Swiss" : T("fmt_knockout")
            });
          }
          card.appendChild(helperNote);

          const standings = Array.isArray(br.standings) ? br.standings.slice(0, 3) : [];
          if (standings.length > 0) {
            const rankBox = document.createElement("div");
            rankBox.className = "swiss-standings-mini";
            rankBox.innerHTML = standings
              .map((addr, idx) => {
                const st = br.stats && br.stats[addr];
                return `<span><strong>#${idx + 1}</strong> ${window.ShidoWeb3.shortAddress(addr)} (${st ? st.score : 0} pts)</span>`;
              })
              .join("");
            card.appendChild(rankBox);
          }
          appendServerAuditBadge(card, srvState);

          if (joined && window.ShidoWeb3.tournamentServerUrl) {
            btnRow.appendChild(
              makeActionBtn(
                state.tourneySocket?.connected ? T("lbl_sync_board") : T("lbl_join_auto_table"),
                "btn btn-gold btn-sm",
                async () => {
                  try {
                    await connectTournamentSocket();
                    showToast("Terhubung ke server pairing & jam wasit otomatis!");
                  } catch (err) {
                    showToast(err.message, "err");
                  }
                }
              )
            );
          }

          if ((isArbiter || isCreator) && br.finished && !srvState.finalizedOnChain && window.ShidoWeb3.tournamentServerUrl) {
            btnRow.appendChild(
              makeActionBtn(T("lbl_finalize_fallback"), "btn btn-primary btn-sm", async () => {
                try {
                  const authToken = await ensureTournamentAuthToken();
                  const res = await fetch(`${window.ShidoWeb3.tournamentServerUrl}/api/tournaments/${t.id}/audit-finalize`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ authToken })
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || "Gagal mengaudit/menyelesaikan turnamen.");
                  showToast("Audit Stockfish selesai & juara resmi disahkan on-chain!");
                  renderTournaments();
                } catch (err) {
                  showToast(err.message, "err");
                }
              })
            );
          }
        } else {
          helperNote.textContent = window.ShidoWeb3.tournamentServerUrl
            ? T("t_act_nosrv")
            : T("t_act_need_srv");
          card.appendChild(helperNote);

          if (window.ShidoWeb3.tournamentServerUrl) {
            btnRow.appendChild(
              makeActionBtn(T("lbl_activate_pairing"), "btn btn-gold btn-sm", async () => {
                try {
                  await fetch(`${window.ShidoWeb3.tournamentServerUrl}/api/tournaments/${t.id}/sync-active`, {
                    method: "POST"
                  });
                  if (joined) await connectTournamentSocket().catch(() => {});
                  renderTournaments();
                } catch (err) {
                  showToast(err.message, "err");
                }
              })
            );
          }
        }
      } else if (joined) {
        const myIdx = t.players.findIndex((p) => sameAddr(p, myId));
        if (t.maxPlayers >= 4) {
          helperNote.textContent = T("t_ko_pick");
          card.appendChild(helperNote);

          const koWrap = document.createElement("div");
          koWrap.className = "ko-inline-controls";
          const matchSel = document.createElement("select");
          matchSel.className = "ko-select";
          const defaultMatch = Math.floor(Math.max(0, myIdx) / 2) + 1;
          for (let m = 1; m <= 8; m++) {
            const opt = document.createElement("option");
            opt.value = String(m);
            opt.textContent = T("t_table_n", { n: m });
            if (m === defaultMatch) opt.selected = true;
            matchSel.appendChild(opt);
          }
          const sideSel = document.createElement("select");
          sideSel.className = "ko-select";
          sideSel.innerHTML = `<option value="w" ${myIdx % 2 === 0 ? "selected" : ""}>${escapeHtml(T("color_white"))}</option><option value="b" ${myIdx % 2 === 1 ? "selected" : ""}>${escapeHtml(T("color_black"))}</option>`;

          const goBtn = makeActionBtn(T("lbl_enter_table"), "btn btn-gold btn-sm", () => {
            const matchId = Number(matchSel.value) || 1;
            const isWhite = sideSel.value === "w";
            state.activeTournament = t;
            state.activeMatchId = matchId;
            joinP2PRoom(`shido-t${t.id}-m${matchId}`, "tournament", isWhite, t.timeControl || "180|2");
          });
          koWrap.append(matchSel, sideSel, goBtn);
          card.appendChild(koWrap);
        } else {
          const mySide = (t.players.length > 0 ? myIdx === 0 : isCreator) ? T("color_white") : T("color_black");
          helperNote.textContent = T("t_duel_ready", { side: mySide });
          card.appendChild(helperNote);

          btnRow.appendChild(
            makeActionBtn(T("lbl_start_match"), "btn btn-gold btn-sm", () => {
              state.activeTournament = t;
              state.activeMatchId = 1;
              const isWhite = t.players.length > 0 ? myIdx === 0 : isCreator;
              joinP2PRoom(t.roomCode, "tournament", isWhite, t.timeControl || "180|2");
            })
          );
        }
      } else if (isArbiter) {
        helperNote.textContent =
          t.maxPlayers >= 4
            ? T("t_arb_active_mp", { n: t.settledMatchCount || 0 })
            : T("t_arb_active_2p");
        card.appendChild(helperNote);
      } else {
        helperNote.textContent = T("t_active_spectate");
        card.appendChild(helperNote);
      }

      if (isArbiter && t.maxPlayers >= 3 && (t.settledMatchCount || 0) > 0) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_settle_final"), "btn btn-primary btn-sm", () => {
            const first = prompt(
              `Masukkan wallet Juara 1 (70%):\nPeserta: ${(t.players || []).join(", ")}`
            );
            if (!first) return;
            const second = prompt(
              `Masukkan wallet Juara 2 (30%):\nPeserta: ${(t.players || []).join(", ")}`,
              t.players.find((p) => !sameAddr(p, first.trim())) || ""
            );
            if (!second) return;
            runTourneyTx(
              () => window.ShidoWeb3.finalizeTournament(t.id, first.trim(), second.trim(), false),
              "Juara turnamen ditetapkan! Masa periksa anti-cheat dimulai."
            );
          })
        );
      }

      if (t.activatedAt && nowSec >= t.activatedAt + 7 * 86400) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_cancel_stalled"), "btn btn-secondary btn-sm", () =>
            runTourneyTx(
              () => window.ShidoWeb3.expireStalledTournament(t.id),
              "Turnamen tidak aktif dibatalkan, tiket peserta dapat ditarik kembali!"
            )
          )
        );
      }
    } else if (t.status === 2) {
      const hasSecondWinner = t.isDraw || (t.winnerCount === 2 && Boolean(t.secondPlace));
      const winnerLabel = t.isDraw
        ? T("t_win_draw", {
            a: window.ShidoWeb3.shortAddress(t.firstPlace),
            b: window.ShidoWeb3.shortAddress(t.secondPlace)
          })
        : hasSecondWinner
        ? T("t_win_12", {
            a: window.ShidoWeb3.shortAddress(t.firstPlace),
            b: window.ShidoWeb3.shortAddress(t.secondPlace)
          })
        : T("t_win_1", { a: window.ShidoWeb3.shortAddress(t.firstPlace) });
      const bothClaimed = hasSecondWinner
        ? Boolean(t.firstClaimed && t.secondClaimed)
        : Boolean(t.firstClaimed);

      helperNote.textContent = t.disputed
        ? T("t_fin_disputed")
        : bothClaimed
        ? T("t_fin_claimed", { winners: winnerLabel })
        : remainingAudit > 0
        ? T("t_fin_audit", { winners: winnerLabel, time: formatDurationHuman(remainingAudit) })
        : T("t_fin_ready", { winners: winnerLabel });
      card.appendChild(helperNote);
      appendServerAuditBadge(card, srvState);

      if (!bothClaimed && !t.disputed) {
        const claimBtn = makeActionBtn(T("lbl_claim_prize"), "btn btn-gold btn-sm", () =>
          initiateClaimPrize(t)
        );
        if (!myId || remainingAudit > 0) {
          claimBtn.disabled = true;
          claimBtn.title = !myId
            ? T("connect_hdr_tooltip")
            : T("t_fin_audit", { winners: winnerLabel, time: formatDurationHuman(remainingAudit) });
        }
        btnRow.appendChild(claimBtn);

        if (remainingAudit > 0 && joined && !t.myHasDisputed) {
          const bondLabel = formatAmountShido(
            t.requiredDisputeBond || Math.max(1, parseFloat(t.entryFee || "0") / 2)
          );
          btnRow.appendChild(
            makeActionBtn(T("lbl_dispute", { bond: bondLabel }), "btn btn-danger btn-sm", () => {
              const reason =
                prompt(
                  `Tuliskan bukti/alasan kecurangan lawan (jaminan ${bondLabel} dikembalikan bila terbukti, atau masuk hadiah lawan bila laporan palsu):`
                ) || "";
              if (!reason.trim()) return;
              runTourneyTx(
                () => window.ShidoWeb3.disputeTournament(t.id, reason.trim()),
                "Komplain terkirim! Hadiah ditahan menunggu pemeriksaan Wasit.",
                { okLevel: "warn" }
              );
            })
          );
        }
      } else if (t.disputed) {
        if (isArbiter) {
          btnRow.appendChild(
            makeActionBtn(T("lbl_resolve_dispute"), "btn btn-primary btn-sm", () => {
              const upheld = confirm(
                "Apakah laporan kecurangan TERBUKTI?\n\nOK = Terbukti Curang (koreksi pemenang & kembalikan jaminan pelapor)\nCancel = Tolak Komplain (hasil awal sah & jaminan masuk ke hadiah)"
              );
              let newFirst = t.firstPlace || "";
              let newSecond = t.secondPlace || "";
              let isDraw = Boolean(t.isDraw);
              if (upheld) {
                isDraw = confirm(
                  "Ubah hasil akhir menjadi Seri 50/50?\n\nOK = Seri 50/50\nCancel = Tetapkan Pemenang / Juara 1"
                );
                const inputFirst = prompt(
                  `Masukkan alamat wallet Juara 1 yang sah:\nPeserta: ${(t.players || []).join(", ")}`,
                  t.players.find((p) => !sameAddr(p, t.firstPlace)) || ""
                );
                if (!inputFirst) return;
                newFirst = inputFirst.trim();
                if (isDraw || t.winnerCount === 2) {
                  const inputSecond = prompt(
                    `Masukkan alamat wallet ${isDraw ? "Pemain 2 (Seri 50/50)" : "Juara 2"} yang sah:\nPeserta: ${(t.players || []).join(", ")}`,
                    t.players.find((p) => !sameAddr(p, newFirst)) || ""
                  );
                  if (!inputSecond) return;
                  newSecond = inputSecond.trim();
                } else {
                  newSecond = "";
                }
              }
              runTourneyTx(
                () => window.ShidoWeb3.resolveDispute(t.id, newFirst, newSecond, isDraw, upheld),
                upheld ? "Komplain disahkan, pemenang diperbarui!" : "Komplain ditolak, hadiah siap diambil!"
              );
            })
          );
        }
        if (t.disputedAt && nowSec >= t.disputedAt + 3 * 86400) {
          btnRow.appendChild(
            makeActionBtn(T("lbl_expire_dispute"), "btn btn-secondary btn-sm", () =>
              runTourneyTx(
                () => window.ShidoWeb3.expireStalledTournament(t.id),
                "Batas waktu wasit habis: klaim hadiah & pengembalian jaminan dibuka!"
              )
            )
          );
        }
      }
    } else if (t.status === 3) {
      const canRefund = feeNum > 0 && joined && !t.myRefunded;
      const mySponsorRefundNum = parseFloat(t.mySponsorContribution || "0");
      const sponsorRefundText = formatAmountShido(t.mySponsorContribution);

      if (canRefund && mySponsorRefundNum > 0) {
        helperNote.textContent = T("t_can_both", { fee: feeLabel, sponsor: sponsorRefundText });
      } else if (canRefund) {
        helperNote.textContent = T("t_can_fee", { fee: feeLabel });
      } else if (mySponsorRefundNum > 0) {
        helperNote.textContent = T("t_can_sponsor", { sponsor: sponsorRefundText });
      } else {
        helperNote.textContent = T("t_can_none");
      }
      card.appendChild(helperNote);

      if (canRefund) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_claim_ticket", { fee: feeLabel }), "btn btn-primary btn-sm", () =>
            runTourneyTx(() => window.ShidoWeb3.claimRefund(t.id), "Tiket berhasil dikembalikan ke wallet Anda!")
          )
        );
      }
      if (mySponsorRefundNum > 0) {
        btnRow.appendChild(
          makeActionBtn(T("lbl_claim_sponsor", { amt: sponsorRefundText }), "btn btn-secondary btn-sm", () =>
            runTourneyTx(() => window.ShidoWeb3.claimSponsorRefund(t.id), "Donasi sponsor berhasil ditarik kembali ke wallet Anda!")
          )
        );
      }
    }

    if (parseFloat(t.myPendingBondRefund || "0") > 0) {
      const bondRefundLbl = formatAmountShido(t.myPendingBondRefund);
      btnRow.appendChild(
        makeActionBtn(T("lbl_claim_bond", { amt: bondRefundLbl }), "btn btn-primary btn-sm", () =>
          runTourneyTx(
            () => window.ShidoWeb3.claimDisputeBondRefund(t.id),
            `Jaminan ${bondRefundLbl} berhasil dikembalikan!`
          )
        )
      );
    }

    const sponsorBoardBox = document.createElement("div");
    sponsorBoardBox.className = "sponsor-board hidden";

    if ((t.status === 0 || t.status === 1) && t.isV2) {
      btnRow.appendChild(
        makeActionBtn(T("lbl_add_prize"), "btn btn-secondary btn-sm", () => openSponsorModal(t))
      );
    }

    if (t.isV2 && sponsorNum > 0) {
      btnRow.appendChild(
        makeActionBtn(T("lbl_sponsor_board"), "btn btn-ghost btn-sm", async () => {
          if (!sponsorBoardBox.classList.contains("hidden")) {
            sponsorBoardBox.classList.add("hidden");
            return;
          }
          sponsorBoardBox.innerHTML = `<div class="muted small-note">${escapeHtml(T("t_donor_loading"))}</div>`;
          sponsorBoardBox.classList.remove("hidden");
          const donors = await window.ShidoWeb3.getTournamentSponsors(t.id);
          if (!donors.length) {
            sponsorBoardBox.innerHTML = `<div class="sponsor-board-title">${escapeHtml(T("t_donor_empty_title", { amt: formatAmountShido(t.sponsorPool) }))}</div><div class="muted small-note">${escapeHtml(T("t_donor_empty_sub"))}</div>`;
            return;
          }
          sponsorBoardBox.innerHTML = `<div class="sponsor-board-title">${escapeHtml(T("t_donor_count", { n: donors.length }))}</div>`;
          donors.slice(0, 10).forEach((d) => {
            const row = document.createElement("div");
            row.className = "sponsor-board-row";
            const nameEl = document.createElement("span");
            nameEl.className = "sponsor-board-name";
            nameEl.textContent = d.label
              ? `${d.label} (${window.ShidoWeb3.shortAddress(d.donor)})`
              : window.ShidoWeb3.shortAddress(d.donor);
            const amtEl = document.createElement("span");
            amtEl.className = "sponsor-board-amt";
            amtEl.textContent = `+${formatAmountShido(d.amount)}`;
            row.append(nameEl, amtEl);
            sponsorBoardBox.appendChild(row);
          });
        })
      );
    }

    card.appendChild(sponsorBoardBox);
    if (btnRow.children.length > 0) {
      card.appendChild(btnRow);
    }
    return card;
  }

  function renderFilteredTournamentList() {
    const container = $("tournamentList");
    if (!container) return;
    const items = state.cachedTournaments || [];
    const myId = window.ShidoWeb3.account;
    const nowSec = Math.floor(Date.now() / 1000);

    const statusPriority = { 1: 0, 0: 1, 2: 2, 3: 3 };
    const sorted = [...items].sort((a, b) => {
      const pa = statusPriority[a.status] ?? 9;
      const pb = statusPriority[b.status] ?? 9;
      if (pa !== pb) return pa - pb;
      return b.id - a.id;
    });

    const activeItems = sorted.filter((t) => isTournamentActionableOrActive(t, myId));
    const historyItems = sorted.filter((t) => !isTournamentActionableOrActive(t, myId));

    if ($("tFilterActive")) $("tFilterActive").textContent = T("filter_active", { n: activeItems.length });
    if ($("tFilterHistory")) $("tFilterHistory").textContent = T("filter_history", { n: historyItems.length });
    if ($("tFilterAll")) $("tFilterAll").textContent = T("filter_all", { n: sorted.length });

    document.querySelectorAll(".tfilter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tfilter === state.tourneyFilter);
    });

    const visibleItems =
      state.tourneyFilter === "active"
        ? activeItems
        : state.tourneyFilter === "history"
        ? historyItems
        : sorted;

    container.innerHTML = "";

    if (!visibleItems.length) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "tourney-empty-state";
      if (state.tourneyFilter === "active") {
        emptyBox.innerHTML = `
          <div class="tourney-empty-title">${escapeHtml(T("tourney_empty_title"))}</div>
          <div class="muted small-note">${escapeHtml(T("tourney_empty_sub"))}</div>
        `;
        const actions = document.createElement("div");
        actions.className = "btn-row";
        actions.style.justifyContent = "center";
        actions.style.marginTop = "8px";
        actions.appendChild(
          makeActionBtn(T("btn_new_tourney"), "btn btn-secondary btn-sm", () => {
            if ($("createTourneyPanel")) $("createTourneyPanel").classList.remove("hidden");
            if ($("tourneyTitle")) $("tourneyTitle").focus();
          })
        );
        if (historyItems.length > 0) {
          actions.appendChild(
            makeActionBtn(T("tourney_view_history", { n: historyItems.length }), "btn btn-ghost btn-sm", () => {
              state.tourneyFilter = "history";
              renderFilteredTournamentList();
            })
          );
        }
        emptyBox.appendChild(actions);
      } else {
        emptyBox.innerHTML = `<div class="muted">${escapeHtml(T("tourney_history_empty"))}</div>`;
      }
      container.appendChild(emptyBox);
      return;
    }

    visibleItems.forEach((t) => container.appendChild(buildTournamentCard(t, myId, nowSec)));
  }

  async function renderTournaments(opts = {}) {
    const container = $("tournamentList");
    if (!container) return;
    if (!state.cachedTournaments.length) {
      container.innerHTML = `<div class="muted center-empty">${escapeHtml(T("tourney_loading"))}</div>`;
    }
    try {
      const list = await window.ShidoWeb3.listTournaments({
        forceRefresh: Boolean(opts && opts.forceRefresh)
      });
      state.cachedTournaments = list;

      const srvUrl = window.ShidoWeb3.tournamentServerUrl;
      if (srvUrl) {
        const syncIds = list
          .filter((x) => x.status === 0 || x.status === 1 || x.status === 2)
          .slice(0, 8)
          .map((x) => x.id);
        await Promise.all(
          syncIds.map(async (tid) => {
            try {
              const r = await fetch(`${srvUrl}/api/tournaments/${tid}/state`);
              if (r.ok) state.tourneyServerStates[tid] = await r.json();
            } catch (_) {}
          })
        );
      }
      renderFilteredTournamentList();
      renderAutoAuditPanel();
    } catch (err) {
      container.innerHTML = `<div class="muted err">${escapeHtml(err.message)}</div>`;
    }
  }

  function makeActionBtn(label, className, onClick) {
    const b = document.createElement("button");
    b.className = className;
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateSettlementButtons() {
    const hasBoth = Boolean(state.signatures.w && state.signatures.b);
    const hasMine = Boolean(state.signatures[state.playerColor]);
    const isArbiter = Boolean(
      state.activeTournament?.arbiter &&
        window.ShidoWeb3.account &&
        state.activeTournament.arbiter.toLowerCase() === window.ShidoWeb3.account.toLowerCase()
    );
    $("btnSubmitResult").disabled = !(hasBoth || (isArbiter && hasMine));
    if (hasBoth) {
      $("settlementLog").textContent = T("settlement_both_ready");
    } else if (hasMine && !isArbiter) {
      $("settlementLog").textContent = T("settlement_wait_opp");
    }
  }

  // ---------- Automatic & Manual Audit Renderers ----------
  function getAuditSeverityClass(riskScore) {
    const score = Number(riskScore) || 0;
    if (score >= 60) return "danger";
    if (score >= 25) return "warn";
    return "safe";
  }

  function appendServerAuditBadge(card, srvState) {
    if (!card || !srvState) return;
    const reports = Array.isArray(srvState.auditReports) ? srvState.auditReports : [];
    const matchAudits = srvState.matchAudits ? Object.values(srvState.matchAudits) : [];
    if (!reports.length && !matchAudits.length) return;

    const pill = document.createElement("div");
    if (reports.length > 0) {
      const flagged = reports.filter((r) => r && r.flagged);
      pill.className = `auto-audit-card-pill ${flagged.length ? "flagged" : ""}`;
      pill.textContent = flagged.length
        ? T("audit_card_top_flagged", { n: reports.length, flagged: flagged.length })
        : T("audit_card_top_clean", { n: reports.length });
    } else {
      const flaggedMatches = matchAudits.filter(
        (m) => (m.white && m.white.score >= 60) || (m.black && m.black.score >= 60)
      );
      pill.className = `auto-audit-card-pill ${flaggedMatches.length ? "flagged" : ""}`;
      pill.textContent = flaggedMatches.length
        ? T("audit_card_match_flagged", { flagged: flaggedMatches.length, total: matchAudits.length })
        : T("audit_card_match_clean", { total: matchAudits.length });
    }
    card.appendChild(pill);
  }

  function applyServerMatchAudit(matchAudit) {
    if (!matchAudit || !state.lastAutoAudit) return;
    state.lastAutoAudit.serverMatchAudit = matchAudit;
    renderGameOverAutoAudit();
    renderAutoAuditPanel();
  }

  function renderGameOverAutoAudit() {
    const box = $("autoAuditBox");
    if (!box) return;
    const entry = state.lastAutoAudit;
    if (!entry || state.mode !== "tournament") {
      box.classList.add("hidden");
      return;
    }

    const rep = entry.report;
    const srv = entry.serverMatchAudit;
    let displayScore = rep ? rep.riskScore : 0;
    const flags = rep && Array.isArray(rep.flags) ? [...rep.flags] : [];

    if (srv) {
      const srvMax = Math.max(srv.white?.score || 0, srv.black?.score || 0);
      if (srvMax > displayScore) displayScore = srvMax;
      (srv.white?.flags || []).forEach((f) => flags.push(`${T("color_white")}: ${f}`));
      (srv.black?.flags || []).forEach((f) => flags.push(`${T("color_black")}: ${f}`));
    }
    if (entry.peerNotice && entry.peerNotice.riskScore > displayScore) {
      displayScore = entry.peerNotice.riskScore;
    }

    const sev = getAuditSeverityClass(displayScore);
    const statusText =
      sev === "danger"
        ? T("audit_danger")
        : sev === "warn"
        ? T("audit_warn")
        : T("audit_clean");

    const subNote = srv
      ? T("audit_note_srv_done")
      : entry.source === "server"
      ? T("audit_note_srv_queue")
      : T("audit_note_local");

    const peerLine = entry.peerNotice
      ? `<div class="auto-audit-sub">${escapeHtml(T("audit_peer_line", { score: entry.peerNotice.riskScore, tabs: entry.peerNotice.tabOwn }))}</div>`
      : "";
    const flagLines = flags.length
      ? `<div class="auto-audit-sub">⚠️ ${escapeHtml(flags.slice(0, 2).join(" • "))}</div>`
      : "";

    box.className = `auto-audit-box ${sev === "safe" ? "" : sev}`;
    box.classList.remove("hidden");
    box.innerHTML = `
      <div class="auto-audit-head">
        <span>🛡️ ${escapeHtml(T("audit_auto_prefix"))}: ${escapeHtml(statusText)}</span>
        <span>${escapeHtml(T("audit_score", { score: displayScore }))}</span>
      </div>
      <div class="auto-audit-sub">${escapeHtml(subNote)}</div>
      ${peerLine}
      ${flagLines}
    `;
  }

  function renderAutoAuditPanel() {
    const listBox = $("autoAuditList");
    if (!listBox) return;
    const chunks = [];

    // 1. Server Stockfish + Per-Match automated audits
    const srvEntries = Object.entries(state.tourneyServerStates || {})
      .sort((a, b) => Number(b[0]) - Number(a[0]));
    for (const [tid, srv] of srvEntries) {
      const reports = Array.isArray(srv?.auditReports) ? srv.auditReports : [];
      const matchList = srv?.matchAudits ? Object.values(srv.matchAudits) : [];
      if (!reports.length && !matchList.length) continue;

      if (reports.length > 0) {
        const flagged = reports.filter((r) => r && r.flagged);
        const sev = flagged.length ? "danger" : "safe";
        const rowsHtml = reports
          .map((r) => {
            const sfPct = r.stockfishTop1Peak ? ` · Stockfish ${Math.round(r.stockfishTop1Peak * 100)}%` : "";
            return `<div>• ${escapeHtml(window.ShidoWeb3.shortAddress(r.player))}: <strong>${r.riskScore}/100</strong>${sfPct}${escapeHtml(r.flagged ? T("audit_srv_filtered") : T("audit_srv_safe"))}</div>`;
          })
          .join("");
        chunks.push(`
          <div class="auto-audit-item ${sev}">
            <div class="auto-audit-head">
              <span>${escapeHtml(T("audit_srv_top", { id: tid, n: reports.length }))}</span>
              <span>${escapeHtml(flagged.length ? T("audit_srv_high_count", { n: flagged.length }) : T("audit_srv_all_clean"))}</span>
            </div>
            ${rowsHtml}
          </div>
        `);
      } else {
        const flaggedMatches = matchList.filter(
          (m) => (m.white && m.white.score >= 60) || (m.black && m.black.score >= 60)
        );
        const sev = flaggedMatches.length ? "danger" : "safe";
        chunks.push(`
          <div class="auto-audit-item ${sev}">
            <div class="auto-audit-head">
              <span>${escapeHtml(T("audit_srv_match", { id: tid }))}</span>
              <span>${escapeHtml(T("audit_srv_tables", { n: matchList.length }))}</span>
            </div>
            <div class="auto-audit-sub">${escapeHtml(
              flaggedMatches.length
                ? T("audit_srv_tables_flagged", { flagged: flaggedMatches.length })
                : T("audit_srv_tables_clean")
            )}</div>
          </div>
        `);
      }
    }

    // 2. Local session automated tournament audits
    (state.autoAuditHistory || []).forEach((item) => {
      const rep = item.report || {};
      const srv = item.serverMatchAudit;
      let score = rep.riskScore || 0;
      if (srv) {
        score = Math.max(score, srv.white?.score || 0, srv.black?.score || 0);
      }
      const sev = getAuditSeverityClass(score);
      chunks.push(`
        <div class="auto-audit-item ${sev}">
          <div class="auto-audit-head">
            <span>${escapeHtml(T("audit_local_item", { title: item.tournamentTitle || T("tourney_title"), matchId: item.matchId }))}</span>
            <span>${escapeHtml(T("audit_score", { score }))}</span>
          </div>
          <div class="auto-audit-sub">vs ${escapeHtml(item.opponent)} · ${escapeHtml(rep.verdict || T("status_finished"))}</div>
        </div>
      `);
    });

    if (!chunks.length) {
      listBox.innerHTML = `<div class="muted small-note">${escapeHtml(T("audit_empty_note"))}</div>`;
    } else {
      listBox.innerHTML = chunks.join("");
    }
  }

  function renderAuditReport(report) {
    const box = $("auditReportBox");
    box.classList.remove("hidden");
    const flagsHtml = report.flags.length
      ? report.flags.map((f) => `<li>⚠️ ${escapeHtml(f)}</li>`).join("")
      : `<li>✅ ${escapeHtml(T("audit_no_flags"))}</li>`;

    box.innerHTML = `
      <div><strong>${escapeHtml(T("audit_status_pgn"))}</strong> ${escapeHtml(report.pgnValid ? T("audit_pgn_valid", { n: report.totalPlies }) : T("audit_pgn_invalid"))}</div>
      <div><strong>${escapeHtml(T("audit_logged_moves"))}</strong> ${escapeHtml(T("audit_moves_unit", { n: report.loggedMoves }))}</div>
      <div><strong>${escapeHtml(T("audit_tab_switches"))}</strong> ${report.tabOwn}x ${escapeHtml(T("audit_before_move", { n: report.blurBeforeMoves }))}</div>
      <div><strong>${escapeHtml(T("audit_think_time"))}</strong> ${escapeHtml(T("audit_think_vals", { avg: report.avgMoveSec, std: report.stdDevSec }))}</div>
      <div><strong>${escapeHtml(T("audit_suspicion_score"))}</strong> ${report.riskScore}/100 — <strong>${escapeHtml(report.verdict)}</strong></div>
      <ul style="padding-left:18px; margin-top:4px;">${flagsHtml}</ul>
    `;
  }

  // ---------- Event Binding ----------
  function bindUIEvents() {
    // Top mode tabs
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".panel-tab").forEach((p) => p.classList.add("hidden"));
        $(`tab-${tab}`).classList.remove("hidden");
        if (document.body.classList.contains("arena-fullscreen")) {
          document.body.classList.add("drawer-open");
        }
        if (tab === "casual") ensureP2PLobbyStarted();
        if (tab === "tournament") renderTournaments();
        if (tab === "audit") {
          renderAutoAuditPanel();
          if (window.ShidoWeb3.tournamentServerUrl) renderTournaments();
        }
      });
    });

    // Fullscreen Arena & Drawer toggle
    const ICON_EXPAND = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;
    const ICON_SHRINK = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`;
    const ICON_VOL_ON = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
    const ICON_VOL_OFF = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>`;

    const syncFullscreenUI = () => {
      const isFull = document.body.classList.contains("arena-fullscreen");
      $("btnFullscreen").innerHTML = isFull ? ICON_SHRINK : ICON_EXPAND;
      if ($("fullscreenExitBar")) {
        $("fullscreenExitBar").classList.toggle("hidden", !isFull);
      }
      if (!isFull) document.body.classList.remove("drawer-open");
      syncFullscreenSideUI();
    };

    const switchPlayerSide = (chosenColor) => {
      if (chosenColor !== "w" && chosenColor !== "b") return;
      const sideText = sideLabel(chosenColor);

      if (state.mode === "ai") {
        $("aiPlayerColor").value = chosenColor;
        state.aiMoveToken = (state.aiMoveToken || 0) + 1;
        state.aiThinking = false;

        if (state.gameOver) {
          startNewGame({
            mode: "ai",
            difficulty: $("aiDifficulty").value,
            playerColor: chosenColor,
            timeControl: $("aiTimeControl").value
          });
          showToast(T("toast_swap_side", { side: sideText }));
          return;
        }

        state.playerColor = chosenColor;
        state.aiColor = chosenColor === "w" ? "b" : "w";
        state.flipped = chosenColor === "b";
        state.selectedSquare = null;
        state.legalTargets = [];
        applyCamera(false);
        renderAll();
        syncFullscreenSideUI();
        showToast(T("toast_swap_side", { side: sideText }));

        if (state.chess && !state.gameOver && state.chess.turn() === state.aiColor) {
          triggerAiMove(300);
        }
      } else if (
        state.mode === "casual-p2p" &&
        !state.p2pConnected &&
        (!state.chess || state.chess.history().length === 0)
      ) {
        state.playerColor = chosenColor;
        state.flipped = chosenColor === "b";
        applyCamera(false);
        renderAll();
        syncFullscreenSideUI();
        showToast(T("toast_swap_p2p", { side: sideText }));
      } else {
        showToast(T("toast_side_locked"), "warn");
      }
    };

    if ($("btnFsWhite")) $("btnFsWhite").addEventListener("click", () => switchPlayerSide("w"));
    if ($("btnFsBlack")) $("btnFsBlack").addEventListener("click", () => switchPlayerSide("b"));

    const toggleFullscreen = async () => {
      const isCurrentlyFull = document.body.classList.contains("arena-fullscreen");
      if (!isCurrentlyFull) {
        document.body.classList.add("arena-fullscreen");
        syncFullscreenUI();
        if (document.documentElement.requestFullscreen) {
          try {
            await document.documentElement.requestFullscreen();
          } catch (_) {}
        }
      } else {
        document.body.classList.remove("arena-fullscreen");
        syncFullscreenUI();
        if (document.fullscreenElement && document.exitFullscreen) {
          try {
            await document.exitFullscreen();
          } catch (_) {}
        }
      }
    };

    $("btnFullscreen").addEventListener("click", toggleFullscreen);
    if ($("btnFsExit")) $("btnFsExit").addEventListener("click", toggleFullscreen);
    if ($("btnFsToggleDrawer")) {
      $("btnFsToggleDrawer").addEventListener("click", () => {
        document.body.classList.toggle("drawer-open");
      });
    }

    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && document.body.classList.contains("arena-fullscreen")) {
        document.body.classList.remove("arena-fullscreen");
        syncFullscreenUI();
      }
    });

    // Dual-language switcher (ID / EN)
    const handleLangSwitch = (lang) => {
      if (!window.ChessI18n) return;
      window.ChessI18n.setLang(lang);
      refreshLanguageUI();
      showToast(T("toast_lang_changed"));
    };
    if ($("btnLangId")) $("btnLangId").addEventListener("click", () => handleLangSwitch("id"));
    if ($("btnLangEn")) $("btnLangEn").addEventListener("click", () => handleLangSwitch("en"));

    // Piece theme selector (Fantasy, Art-Toys & Classic 3D / 2D)
    const themeSel = $("pieceThemeSelect");
    themeSel.value = window.ChessPiecesTheme.getTheme();
    themeSel.addEventListener("change", (e) => {
      const nextTheme = e.target.value;
      window.ChessPiecesTheme.setTheme(nextTheme);
      applyCamera(false);
      renderBoard();
      renderCaptured();
      showToast(T(`toast_theme_${nextTheme}`) || T("toast_theme_classic"));
    });

    // Sound toggle & Master Volume (1 - 10)
    const syncSoundUI = () => {
      const snd = window.ChessSound;
      if (!snd) return;
      const isMuted = Boolean(snd.muted);
      const vol = snd.getVolume ? snd.getVolume() : 7;
      if ($("btnSoundToggle")) {
        $("btnSoundToggle").setAttribute("aria-pressed", String(isMuted));
        $("btnSoundToggle").innerHTML = isMuted ? ICON_VOL_OFF : ICON_VOL_ON;
      }
      if ($("rangeVolume")) $("rangeVolume").value = String(vol);
      if ($("valVolume")) $("valVolume").textContent = isMuted ? "0" : String(vol);
      if ($("volumeControl")) $("volumeControl").classList.toggle("is-muted", isMuted);
    };

    syncSoundUI();

    $("btnSoundToggle").addEventListener("click", () => {
      window.ChessSound.setMuted(!window.ChessSound.muted);
      syncSoundUI();
    });

    if ($("rangeVolume")) {
      $("rangeVolume").addEventListener("input", (e) => {
        window.ChessSound.setVolume(Number(e.target.value), false);
        syncSoundUI();
      });
      $("rangeVolume").addEventListener("change", (e) => {
        window.ChessSound.setVolume(Number(e.target.value), true);
        syncSoundUI();
      });
    }

    $("btnDismissProtocol").addEventListener("click", () => {
      $("protocolNotice").classList.add("hidden");
    });

    // Board Toolbar: Putar Posisi (Swap Player Side White <-> Black)
    const syncRoleMarkerToggleUI = () => {
      const active = Boolean(state.showRoleMarkers);
      if ($("btnToggleRoleMarkers")) {
        $("btnToggleRoleMarkers").classList.toggle("active", active);
        $("btnToggleRoleMarkers").setAttribute("aria-pressed", String(active));
      }
      if ($("btnFsRoleMarkers")) {
        $("btnFsRoleMarkers").classList.toggle("active", active);
        $("btnFsRoleMarkers").setAttribute("aria-pressed", String(active));
      }
    };

    const handleToggleRoleMarkers = () => {
      state.showRoleMarkers = !state.showRoleMarkers;
      try {
        localStorage.setItem(ROLE_MARKERS_STORAGE_KEY, state.showRoleMarkers ? "1" : "0");
      } catch (_) {}
      syncRoleMarkerToggleUI();
      renderBoard();
      showToast(
        state.showRoleMarkers ? T("toast_symbols_on") : T("toast_symbols_off")
      );
    };

    if ($("btnToggleRoleMarkers")) {
      $("btnToggleRoleMarkers").addEventListener("click", handleToggleRoleMarkers);
    }
    if ($("btnFsRoleMarkers")) {
      $("btnFsRoleMarkers").addEventListener("click", handleToggleRoleMarkers);
    }
    syncRoleMarkerToggleUI();

    $("btnFlipBoard").addEventListener("click", () => {
      const currentSide = state.playerColor === "b" ? "b" : "w";
      switchPlayerSide(currentSide === "w" ? "b" : "w");
    });

    const performUndo = () => {
      if (!state.chess || state.gameOver || state.mode !== "ai") {
        return;
      }
      const minMoves = state.playerColor === "b" ? 2 : 1;
      if (state.chess.history().length < minMoves) return;
      state.aiMoveToken = (state.aiMoveToken || 0) + 1;
      state.aiThinking = false;
      state.chess.undo();
      if (state.chess.turn() === state.aiColor) state.chess.undo();
      syncLastMoveFromHistory();
      renderAll();
    };

    $("btnUndo").addEventListener("click", performUndo);
    if ($("btnFsUndo")) $("btnFsUndo").addEventListener("click", performUndo);

    $("btnOfferDraw").addEventListener("click", () => {
      if (state.gameOver || !state.p2pConnected) return;
      if (state.drawOfferPending) {
        showToast("Tawaran remis sudah dikirim, menunggu jawaban lawan.", "warn");
        return;
      }
      state.drawOfferPending = true;
      window.ChessP2P.sendControl({ kind: "offer_draw" });
      showToast("Tawaran remis dikirim ke lawan.");
    });

    $("btnResign").addEventListener("click", () => {
      if (state.gameOver) return;
      if (!confirm(T("toast_confirm_resign"))) return;
      if (state.mode === "tournament" && state.serverMatchKey && state.tourneySocket?.connected) {
        state.tourneySocket.emit("match:resign", { matchKey: state.serverMatchKey });
      } else if (state.mode === "casual-p2p" || state.mode === "tournament") {
        window.ChessP2P.sendControl({ kind: "resign" });
      }
      const winner = state.playerColor === "w" ? "b" : "w";
      finishGame(winner, { key: "res_resign" });
    });

    $("btnCopyPgn").addEventListener("click", async () => {
      if (!state.chess) return;
      if (window.AntiCheat.lockedPgn && !state.gameOver) {
        window.AntiCheat.recordBlockedCopy();
        showToast(T("toast_pgn_locked"), "warn");
        return;
      }
      try {
        await navigator.clipboard.writeText(state.chess.pgn() || "*");
        showToast(T("toast_pgn_copied"));
      } catch (_) {
        showToast("Clipboard error.", "err");
      }
    });

    const guardLockedNotationCopy = (e) => {
      if (window.AntiCheat.lockedPgn && !state.gameOver) {
        e.preventDefault();
        window.AntiCheat.recordBlockedCopy();
        showToast(T("toast_pgn_notation_locked"), "warn");
      }
    };
    $("moveList").addEventListener("copy", guardLockedNotationCopy);
    $("moveList").addEventListener("cut", guardLockedNotationCopy);

    const startAiFromForm = () => {
      startNewGame({
        mode: "ai",
        difficulty: $("aiDifficulty").value,
        playerColor: $("aiPlayerColor").value,
        timeControl: $("aiTimeControl").value
      });
    };

    const performRestart = () => {
      if (state.mode === "tournament") return;
      $("gameOverModal").classList.add("hidden");
      if (state.mode === "casual-p2p") {
        if (!state.p2pConnected) return;
        if (!state.gameOver && state.chess && state.chess.history().length > 0) {
          if (state.rematchRequestPending) {
            showToast(T("p2p_rematch_wait"), "warn");
            return;
          }
          state.rematchRequestPending = true;
          window.ChessP2P.sendControl({ kind: "request_rematch" });
          showToast(T("p2p_rematch_wait"));
          return;
        }
        window.ChessP2P.sendControl({ kind: "rematch" });
        const nextColor = state.playerColor === "w" ? "b" : "w";
        startNewGame({
          mode: "casual-p2p",
          playerColor: nextColor,
          timeControl: state.timeControlStr
        });
        showToast(T("toast_rematch_started"));
        return;
      }
      startAiFromForm();
      showToast(T("toast_restart"));
    };

    // Tab 1: Start AI
    $("btnStartAi").addEventListener("click", () => {
      startAiFromForm();
      showToast(T("toast_ai_start"));
    });
    $("aiDifficulty").addEventListener("change", () => {
      if (state.mode === "ai") {
        state.aiDifficulty = Math.max(1, Math.min(4, Number($("aiDifficulty").value) || 2));
        renderPlayerBars();
      }
    });

    // Tab 2: Online P2P (Slots 1-5 + Multi-Group Lobby + Custom Invite Code)
    document.querySelectorAll(".room-slot-btn[data-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if ($("p2pRoomInput") && !$("p2pRoomInput").disabled) {
          const slot = btn.dataset.slot;
          $("p2pRoomInput").value = formatRoomLabel(slot).replace(/^Room\s+/i, "");
          syncSlotButtonsUI();
        }
      });
    });

    if ($("p2pRoomInput")) {
      $("p2pRoomInput").addEventListener("input", () => syncSlotButtonsUI());
    }

    $("btnGenRoom").addEventListener("click", () => {
      $("p2pRoomInput").value = generateRoomCode();
      syncSlotButtonsUI();
    });

    $("btnHostP2p").addEventListener("click", () => {
      const rooms =
        window.ChessP2P && typeof window.ChessP2P.getLobbyRooms === "function"
          ? window.ChessP2P.getLobbyRooms()
          : [];
      let code = normalizeRoomInput($("p2pRoomInput").value);
      if (!code) {
        code = pickNextFreeNumberedRoom(rooms);
        const m = /^room-(\d+)$/i.exec(code);
        $("p2pRoomInput").value = m ? m[1] : code;
      }
      const existing = rooms.find(
        (r) => String(r.roomCode || "").toLowerCase() === code.toLowerCase() && !r.isSelf
      );
      if (existing) {
        if ((existing.playerCount || 1) >= 2) {
          showToast(T("toast_p2p_room_full"), "warn");
          return;
        }
        joinP2PRoom(existing.roomCode, "casual-p2p", false, existing.timeControl);
        return;
      }
      joinP2PRoom(code, "casual-p2p", true, $("p2pTimeControl").value);
    });

    if ($("btnLeaveP2p")) {
      $("btnLeaveP2p").addEventListener("click", () => {
        leaveP2PRoom(false);
      });
    }

    if ($("btnFindLobbyMatch")) {
      $("btnFindLobbyMatch").addEventListener("click", async () => {
        await ensureP2PLobbyStarted();
        const rooms = window.ChessP2P.getLobbyRooms();
        const open = rooms.filter((r) => !r.isSelf && (r.playerCount || 1) < 2);
        if (open.length > 0) {
          const target = open[0];
          if ($("p2pRoomInput")) {
            $("p2pRoomInput").value = formatRoomLabel(target.roomCode).replace(/^Room\s+/i, "");
          }
          showToast(T("toast_lobby_matched"));
          joinP2PRoom(target.roomCode, "casual-p2p", false, target.timeControl);
          return;
        }
        let code =
          window.ChessP2P.roomCode && state.mode === "casual-p2p"
            ? window.ChessP2P.roomCode
            : normalizeRoomInput($("p2pRoomInput") ? $("p2pRoomInput").value : "");
        const takenFull = rooms.find(
          (r) =>
            code &&
            String(r.roomCode || "").toLowerCase() === code.toLowerCase() &&
            !r.isSelf
        );
        if (!code || takenFull) {
          code = pickNextFreeNumberedRoom(rooms);
          if ($("p2pRoomInput")) {
            const m = /^room-(\d+)$/i.exec(code);
            $("p2pRoomInput").value = m ? m[1] : code;
          }
        }
        if ($("p2pPublishLobby")) $("p2pPublishLobby").checked = true;
        if (window.ChessP2P.roomCode === code && state.mode === "casual-p2p" && !state.p2pConnected) {
          const prof = getActiveWalletProfile();
          const name =
            (prof && prof.name) ||
            sanitizeText($("p2pDisplayName")?.value, 24) ||
            T("player_default");
          await window.ChessP2P.announceLobbyHost({
            roomCode: code,
            displayName: name,
            playerCount: 1,
            timeControl: $("p2pTimeControl").value
          });
          showToast(T("toast_lobby_waiting", { room: formatRoomLabel(code) }));
          return;
        }
        const joined = await joinP2PRoom(code, "casual-p2p", true, $("p2pTimeControl").value, {
          forcePublish: true
        });
        if (joined) {
          showToast(T("toast_lobby_waiting", { room: formatRoomLabel(code) }));
        }
      });
    }

    if ($("btnRefreshLobby")) {
      $("btnRefreshLobby").addEventListener("click", async () => {
        await ensureP2PLobbyStarted();
        renderP2PLobby();
      });
    }

    document.querySelectorAll("#p2pLobbyChannelBar .lobby-ch-btn[data-ch]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ch = Number(btn.dataset.ch || 1);
        document
          .querySelectorAll("#p2pLobbyChannelBar .lobby-ch-btn")
          .forEach((b) => b.classList.toggle("active", b === btn));
        if (window.ChessP2P && typeof window.ChessP2P.setLobbyChannel === "function") {
          await window.ChessP2P.setLobbyChannel(ch);
          renderP2PLobby();
        }
      });
    });

    if ($("p2pPublishLobby")) {
      $("p2pPublishLobby").addEventListener("change", async (e) => {
        if (state.mode !== "casual-p2p" || !window.ChessP2P.roomCode || state.p2pConnected) return;
        if (e.target.checked) {
          const prof = getActiveWalletProfile();
          const name =
            (prof && prof.name) ||
            sanitizeText($("p2pDisplayName")?.value, 24) ||
            T("player_default");
          await window.ChessP2P.announceLobbyHost({
            roomCode: window.ChessP2P.roomCode,
            displayName: name,
            timeControl: state.timeControlStr || $("p2pTimeControl").value
          });
        } else {
          window.ChessP2P.stopLobbyAnnounce();
        }
      });
    }

    $("btnCopyInvite").addEventListener("click", async () => {
      const code = window.ChessP2P.roomCode || normalizeRoomInput($("p2pRoomInput").value);
      if (!code) return;
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "casual");
      url.searchParams.set("room", code);
      try {
        await navigator.clipboard.writeText(url.toString());
        showToast(T("toast_invite_copied"));
      } catch (_) {
        prompt("Salin link undangan berikut:", url.toString());
      }
    });

    const sendChatMessage = (text) => {
      const clean = sanitizeText(text, 200);
      if (!clean) return;
      const activeProf = getActiveWalletProfile();
      const sender =
        (activeProf && activeProf.name) ||
        sanitizeText($("p2pDisplayName")?.value, 24) ||
        T("you");
      appendChatLine({ isSelf: true, sender, text: clean });
      if (state.p2pConnected) {
        window.ChessP2P.sendChat({ sender, text: clean });
      } else {
        showToast(T("toast_chat_need_peer"), "warn");
      }
    };

    const setPwPickerOpen = (open) => {
      const picker = $("pwEmotePicker");
      const toggleBtn = $("btnTogglePwEmotes");
      if (!picker || !toggleBtn) return;
      picker.classList.toggle("hidden", !open);
      toggleBtn.setAttribute("aria-expanded", String(open));
    };

    if (window.ChessPwEmotes) {
      window.ChessPwEmotes.ensureSharedDefs();
      const togglePrev = $("pwTogglePreview");
      if (togglePrev) {
        const ico = window.ChessPwEmotes.createEmoteElement("02", { size: "xs", decorative: true });
        if (ico) togglePrev.appendChild(ico);
      }

      const quickWrap = $("pwQuickEmotes");
      if (quickWrap) {
        quickWrap.textContent = "";
        window.ChessPwEmotes.QUICK_CODES.forEach((code) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "emote-quick-btn";
          btn.dataset.pwCode = code;
          const lbl = window.ChessPwEmotes.getLabel(code);
          btn.title = lbl;
          btn.setAttribute("aria-label", lbl);
          const em = window.ChessPwEmotes.createEmoteElement(code, { size: "quick", decorative: true });
          if (em) btn.appendChild(em);
          btn.addEventListener("click", () => sendChatMessage(`[pw:${code}]`));
          quickWrap.appendChild(btn);
        });
      }

      const gridEl = $("pwEmoteGrid");
      if (gridEl) {
        window.ChessPwEmotes.buildPickerGrid(gridEl, (code) => {
          const input = $("p2pChatInput");
          const token = `[pw:${code}]`;
          if (input && input.value.trim().length > 0) {
            const sep = input.value.endsWith(" ") ? "" : " ";
            input.value = `${input.value}${sep}${token} `.slice(0, 180);
            input.focus();
            return;
          }
          sendChatMessage(token);
          setPwPickerOpen(false);
        });
      }
    }

    if ($("btnTogglePwEmotes")) {
      $("btnTogglePwEmotes").addEventListener("click", () => {
        const picker = $("pwEmotePicker");
        if (!picker) return;
        setPwPickerOpen(picker.classList.contains("hidden"));
      });
    }
    if ($("btnClosePwPicker")) {
      $("btnClosePwPicker").addEventListener("click", () => setPwPickerOpen(false));
    }

    $("p2pChatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("p2pChatInput");
      const text = input.value.trim();
      if (!text) return;
      sendChatMessage(text);
      input.value = "";
      setPwPickerOpen(false);
    });

    // Tab 3: User-Friendly Tournament Lobby Controls
    if ($("btnToggleCreateTourney") && $("createTourneyPanel")) {
      $("btnToggleCreateTourney").addEventListener("click", () => {
        const panel = $("createTourneyPanel");
        const willOpen = panel.classList.contains("hidden");
        panel.classList.toggle("hidden", !willOpen);
        if (willOpen && $("tourneyTitle")) $("tourneyTitle").focus();
      });
    }
    if ($("btnCancelCreateTourney") && $("createTourneyPanel")) {
      $("btnCancelCreateTourney").addEventListener("click", () => {
        $("createTourneyPanel").classList.add("hidden");
      });
    }

    document.querySelectorAll(".fee-chip[data-fee]").forEach((chip) => {
      chip.addEventListener("click", () => {
        if ($("tourneyFee")) $("tourneyFee").value = chip.dataset.fee;
        updateTourneyPrizePreview();
      });
    });
    document.querySelectorAll(".sponsor-chip[data-sponsor]").forEach((chip) => {
      chip.addEventListener("click", () => {
        if ($("tourneySponsorFee")) $("tourneySponsorFee").value = chip.dataset.sponsor;
        updateTourneyPrizePreview();
      });
    });
    document.querySelectorAll(".players-chip[data-players]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = Number(chip.dataset.players || 2);
        if ($("tourneyPlayers")) $("tourneyPlayers").value = String(val);
        if ($("tourneyFormat") && val > 8) $("tourneyFormat").value = "1";
        updateTourneyPrizePreview();
      });
    });
    if ($("tourneyFee")) $("tourneyFee").addEventListener("input", updateTourneyPrizePreview);
    if ($("tourneySponsorFee")) $("tourneySponsorFee").addEventListener("input", updateTourneyPrizePreview);
    if ($("tourneyPlayers")) {
      $("tourneyPlayers").addEventListener("input", () => {
        const n = Number($("tourneyPlayers").value || 2);
        if ($("tourneyFormat") && n > 8) $("tourneyFormat").value = "1";
        updateTourneyPrizePreview();
      });
    }
    if ($("tourneyServerUrl")) $("tourneyServerUrl").value = window.ShidoWeb3.tournamentServerUrl || "";
    if ($("contractV2Input")) $("contractV2Input").value = window.ShidoWeb3.contractV2Address || "";
    if ($("btnSaveTourneyAdvanced")) {
      $("btnSaveTourneyAdvanced").addEventListener("click", async () => {
        try {
          window.ShidoWeb3.setAdvancedConfig({
            serverUrl: $("tourneyServerUrl")?.value || "",
            contractV2Address: $("contractV2Input")?.value || ""
          });
          const cfg = await window.ShidoWeb3.syncServerConfig();
          if (cfg && cfg.contractV2Address && $("contractV2Input")) {
            $("contractV2Input").value = cfg.contractV2Address;
          }
          if (cfg && cfg.arbiterAddress && $("tourneyArbiter") && !$("tourneyArbiter").value) {
            $("tourneyArbiter").value = cfg.arbiterAddress;
          }
          showToast("Pengaturan server & Kontrak V2 disimpan!");
          renderTournaments();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    }
    updateTourneyPrizePreview();

    document.querySelectorAll(".tfilter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tourneyFilter = btn.dataset.tfilter || "active";
        renderFilteredTournamentList();
      });
    });

    // Header Single Connect / Disconnect Toggle & Player Profile Editor
    const openProfileModal = () => {
      const acc = window.ShidoWeb3.account;
      if (!acc) return;
      const prof = getWalletProfile(acc);
      $("profileNameInput").value = prof.name;
      $("profileTitleInput").value = prof.title;
      $("profileWalletReadonly").value = acc;
      $("profileModal").classList.remove("hidden");
      $("profileNameInput").focus();
    };

    if ($("btnEditProfile")) $("btnEditProfile").addEventListener("click", openProfileModal);
    if ($("btnCloseProfile")) {
      $("btnCloseProfile").addEventListener("click", () => {
        $("profileModal").classList.add("hidden");
      });
    }

    if ($("btnCopyWalletAddr")) {
      $("btnCopyWalletAddr").addEventListener("click", async () => {
        const acc = window.ShidoWeb3.account;
        if (!acc) return;
        try {
          await navigator.clipboard.writeText(acc);
          showToast(T("toast_copy_wallet_ok"));
        } catch (_) {
          showToast(T("toast_copy_err"), "err");
        }
      });
    }

    if ($("btnSaveProfile")) {
      $("btnSaveProfile").addEventListener("click", () => {
        const acc = window.ShidoWeb3.account;
        if (!acc) return;
        const saved = updateWalletProfile(acc, {
          name: $("profileNameInput").value,
          title: $("profileTitleInput").value
        });
        if ($("p2pDisplayName") && saved) {
          $("p2pDisplayName").value = saved.name;
        }
        $("profileModal").classList.add("hidden");
        refreshWalletHeader();
        showToast(T("toast_profile_saved"));
      });
    }

    $("btnWalletHeader").addEventListener("click", async () => {
      const walletBtn = $("btnWalletHeader");
      if (walletBtn.disabled) return;
      if (window.ShidoWeb3.account) {
        walletBtn.disabled = true;
        try {
          disconnectTournamentSocket();
          const res = await window.ShidoWeb3.disconnectWallet();
          refreshWalletHeader();
          renderTournaments();
          if (res && res.walletRevoked) {
            showToast(T("toast_wallet_revoked"));
          } else if (res && res.hadExtension) {
            showToast(T("toast_wallet_partial"), "warn");
          } else {
            showToast(T("toast_wallet_disconnected"));
          }
        } finally {
          walletBtn.disabled = false;
        }
        return;
      }
      if (!window.ethereum && $("walletConnectModal")) {
        $("watchWalletInput").value = "";
        $("walletConnectModal").classList.remove("hidden");
        $("watchWalletInput").focus();
        return;
      }
      walletBtn.disabled = true;
      try {
        await window.ShidoWeb3.connectWallet();
        refreshWalletHeader();
        showToast(T("toast_wallet_connected"));
        renderTournaments();
      } catch (err) {
        showToast(err.message, "err");
      } finally {
        walletBtn.disabled = false;
      }
    });

    if ($("btnCloseWalletModal")) {
      $("btnCloseWalletModal").addEventListener("click", () => {
        $("walletConnectModal").classList.add("hidden");
      });
    }

    if ($("watchWalletForm")) {
      $("watchWalletForm").addEventListener("submit", (e) => {
        e.preventDefault();
        try {
          window.ShidoWeb3.connectWatchAddress($("watchWalletInput").value);
          $("walletConnectModal").classList.add("hidden");
          refreshWalletHeader();
          renderTournaments();
          showToast(T("toast_wallet_connected"));
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    }

    $("btnCreateTourney").addEventListener("click", async () => {
      try {
        const title = $("tourneyTitle").value.trim() || "MySatpam Cup";
        const entryFee = $("tourneyFee").value || "0";
        const sponsorPrize = $("tourneySponsorFee")?.value || "0";
        const ok = await ensureTourneyGasOrRedirect(sponsorPrize, "create");
        if (!ok) return;
        const maxPlayers = Number($("tourneyPlayers").value);
        const format = Number($("tourneyFormat")?.value || 0);
        const timeControl = $("tourneyTimeControl")?.value || "180|2";
        const auditWindowSeconds = Number($("tourneyAuditSec").value);
        const arbiter = ($("tourneyArbiter")?.value || "").trim();

        await window.ShidoWeb3.createTournament({
          title,
          entryFee,
          sponsorPrize,
          maxPlayers,
          format,
          timeControl,
          auditWindowSeconds,
          arbiter
        });
        if ($("createTourneyPanel")) $("createTourneyPanel").classList.add("hidden");
        state.tourneyFilter = "active";
        showToast(T("toast_tourney_created"));
        renderTournaments();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    if ($("btnCloseClaimGas")) {
      $("btnCloseClaimGas").addEventListener("click", () => $("claimGasModal").classList.add("hidden"));
    }
    if ($("btnCancelClaimGas")) {
      $("btnCancelClaimGas").addEventListener("click", () => $("claimGasModal").classList.add("hidden"));
    }
    if ($("btnCopyClaimWallet")) {
      $("btnCopyClaimWallet").addEventListener("click", async () => {
        const addr = $("claimGasWalletAddr")?.value;
        if (!addr) return;
        try {
          await navigator.clipboard.writeText(addr);
          showToast("Alamat wallet penerima hadiah disalin!");
        } catch (_) {
          showToast("Gagal menyalin alamat.", "err");
        }
      });
    }
    if ($("btnProceedClaimAnyway")) {
      $("btnProceedClaimAnyway").addEventListener("click", async () => {
        const tid = state.pendingClaimTournamentId;
        if (!tid) return;
        $("claimGasModal").classList.add("hidden");
        try {
          await window.ShidoWeb3.claimPrize(tid);
          showToast("Hadiah SHIDO berhasil dicairkan!");
          renderTournaments();
        } catch (err) {
          showToast(err.message, "warn");
        }
      });
    }

    if ($("btnCloseSponsorModal")) {
      $("btnCloseSponsorModal").addEventListener("click", () => $("sponsorModal").classList.add("hidden"));
    }
    document.querySelectorAll(".sponsor-donate-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if ($("sponsorAmountInput")) $("sponsorAmountInput").value = chip.dataset.donate;
        document.querySelectorAll(".sponsor-donate-chip").forEach((c) => c.classList.toggle("active", c === chip));
      });
    });
    if ($("sponsorAmountInput")) {
      $("sponsorAmountInput").addEventListener("input", () => {
        const val = Number($("sponsorAmountInput").value || 0);
        document.querySelectorAll(".sponsor-donate-chip").forEach((c) =>
          c.classList.toggle("active", Number(c.dataset.donate) === val)
        );
      });
    }
    if ($("sponsorForm")) {
      $("sponsorForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const tid = state.pendingSponsorTournamentId;
        if (!tid) return;
        try {
          const amt = $("sponsorAmountInput")?.value || "1";
          const lbl = $("sponsorLabelInput")?.value || "";
          const ok = await ensureTourneyGasOrRedirect(amt, "mengirim donasi hadiah");
          if (!ok) return;
          await window.ShidoWeb3.addSponsorPrize(tid, amt, lbl);
          $("sponsorModal").classList.add("hidden");
          showToast(`Terima kasih! Donasi ${formatAmountShido(amt)} berhasil ditambahkan ke hadiah!`);
          renderTournaments();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    }

    $("btnRefreshTourneys").addEventListener("click", () => renderTournaments({ forceRefresh: true }));
    if ($("btnSwitchModeAi")) {
      $("btnSwitchModeAi").addEventListener("click", () => {
        document.querySelector('[data-tab="ai"]')?.click();
      });
    }
    if ($("btnSwitchModeHuman")) {
      $("btnSwitchModeHuman").addEventListener("click", () => {
        document.querySelector('[data-tab="casual"]')?.click();
      });
    }

    // Tab 4: Audit Inspector
    $("btnLoadLastTelemetry").addEventListener("click", () => {
      if (!state.lastBundle) {
        showToast("Belum ada pertandingan selesai di sesi ini.", "warn");
        return;
      }
      $("auditInputArea").value = JSON.stringify(state.lastBundle, null, 2);
      showToast("Data laga terakhir dimuat.");
    });

    $("btnRunAudit").addEventListener("click", () => {
      const raw = $("auditInputArea").value.trim();
      if (!raw) {
        showToast("Tempelkan JSON telemetri atau PGN terlebih dahulu.", "warn");
        return;
      }
      const report = window.AntiCheat.analyzeBundle(raw);
      renderAuditReport(report);
    });

    // Game Over & Settlement Modal
    $("btnCloseGameOver").addEventListener("click", () => {
      $("gameOverModal").classList.add("hidden");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!$("promotionModal").classList.contains("hidden")) {
        $("promotionModal").classList.add("hidden");
        state.pendingPromotion = null;
      } else if ($("walletConnectModal") && !$("walletConnectModal").classList.contains("hidden")) {
        $("walletConnectModal").classList.add("hidden");
      } else if ($("sponsorModal") && !$("sponsorModal").classList.contains("hidden")) {
        $("sponsorModal").classList.add("hidden");
      } else if ($("claimGasModal") && !$("claimGasModal").classList.contains("hidden")) {
        $("claimGasModal").classList.add("hidden");
      } else if ($("profileModal") && !$("profileModal").classList.contains("hidden")) {
        $("profileModal").classList.add("hidden");
      } else if (!$("gameOverModal").classList.contains("hidden")) {
        $("gameOverModal").classList.add("hidden");
      }
    });

    $("btnExportTelemetry").addEventListener("click", async () => {
      if (!state.lastBundle) return;
      const json = JSON.stringify(state.lastBundle, null, 2);
      $("auditInputArea").value = json;
      try {
        await navigator.clipboard.writeText(json);
        showToast("Bundle audit JSON disalin & dimuat ke tab Audit!");
      } catch (_) {
        showToast("Bundle dimuat ke tab Audit Anti-Cheat.");
      }
    });

    $("btnRematch").addEventListener("click", performRestart);
    if ($("btnFsRestart")) $("btnFsRestart").addEventListener("click", performRestart);

    $("btnSignResult").addEventListener("click", async () => {
      try {
        const t = state.activeTournament;
        const { playerWhite, playerBlack } = getTournamentWallets(t);
        const deadline =
          state.signatures.deadline || (Math.ceil(Date.now() / 300000) * 300 + 3600);
        state.signatures.deadline = deadline;

        const sig = await window.ShidoWeb3.signMatchResult({
          tournamentId: t.id,
          matchId: state.activeMatchId,
          playerWhite,
          playerBlack,
          winner: state.signatures.winnerAddr,
          pgnHash: state.signatures.pgnHash,
          deadline
        });
        state.signatures[state.playerColor] = sig;
        window.ChessP2P.sendSignature({
          color: state.playerColor,
          signature: sig,
          deadline
        });
        $("settlementLog").textContent = T("settlement_signed_mine");
        updateSettlementButtons();
        showToast("OK");
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    $("btnSubmitResult").addEventListener("click", async () => {
      try {
        const t = state.activeTournament;
        const { playerWhite, playerBlack } = getTournamentWallets(t);

        await window.ShidoWeb3.submitMatchResult({
          tournamentId: t.id,
          matchId: state.activeMatchId,
          playerWhite,
          playerBlack,
          winner: state.signatures.winnerAddr,
          pgnHash: state.signatures.pgnHash,
          deadline: state.signatures.deadline,
          sigWhite: state.signatures.w,
          sigBlack: state.signatures.b
        });
        $("gameOverModal").classList.add("hidden");
        showToast("Hasil pertandingan tercatat di Shido!");
        document.querySelector('[data-tab="tournament"]').click();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    // Live Anti-Cheat Telemetry Strip & Real-Time Server Relay
    window.AntiCheat.onUpdate = (m) => {
      $("acTabCount").textContent = String(m.tabSwitches);
      $("acAvgTime").textContent = `${m.avgMoveSec}s`;
      $("acLockState").textContent = m.lockedPgn ? T("ac_yes") : T("ac_no");
      const badge = $("acRiskBadge");
      badge.textContent = m.riskLabel;
      badge.className = `ac-badge ${m.riskLevel === "warn" ? "warn" : m.riskLevel === "high" ? "high" : ""}`;
    };

    window.AntiCheat.onTelemetryEvent = (evt) => {
      if (
        state.mode === "tournament" &&
        state.serverMatchKey &&
        state.tourneySocket?.connected &&
        evt &&
        evt.type !== "move"
      ) {
        state.tourneySocket.emit("match:telemetry", {
          matchKey: state.serverMatchKey,
          type: evt.type,
          ply: evt.ply || 0
        });
      }
    };

    window.ShidoWeb3.onWalletChanged = refreshWalletHeader;
  }

  // ---------- Boot ----------
  function bootstrap() {
    if (window.location.protocol === "file:") {
      $("protocolNotice").classList.remove("hidden");
    }

    loadCameraPrefs();
    if (!isClassic2DMode()) {
      initThreeBoard();
    }
    bindCameraControls();
    applyCamera(false);
    bindUIEvents();
    if (window.ChessI18n) {
      window.ChessI18n.applyDom();
      syncLangSwitchUI();
      if ($("p2pDisplayName") && $("p2pDisplayName").value.trim() === "Pemain") {
        $("p2pDisplayName").value = T("player_default");
      }
    }
    setupP2PHandlers();
    refreshWalletHeader();
    renderAutoAuditPanel();
    updateTourneyPrizePreview();
    window.ShidoWeb3.syncServerConfig().then((cfg) => {
      if (cfg && cfg.contractV2Address && $("contractV2Input")) {
        $("contractV2Input").value = cfg.contractV2Address;
      }
      if (cfg && cfg.arbiterAddress && $("tourneyArbiter") && !$("tourneyArbiter").value) {
        $("tourneyArbiter").value = cfg.arbiterAddress;
      }
    });
    window.ShidoWeb3.tryAutoReconnect().then((acc) => {
      if (acc) renderTournaments();
    });

    if (
      !isClassic2DMode() &&
      window.ShidoLibs &&
      window.ShidoLibs.threeError &&
      !window.ThreeChessBoard?.isActive()
    ) {
      const mount = $("threeCanvasMount");
      const fallbackPersp = $("boardPerspective");
      if (mount) mount.classList.add("hidden");
      if (fallbackPersp) fallbackPersp.classList.remove("hidden");
    }

    window.addEventListener(
      "shido-three-ready",
      () => {
        if (!isClassic2DMode() && initThreeBoard()) {
          applyCamera(false);
          renderBoard();
        }
      },
      { once: true }
    );

    if (window.ShidoLibs && window.ShidoLibs.error) {
      showToast(window.ShidoLibs.error, "err");
      return;
    }

    // Handle invite URL ?mode=casual&room=XXXX
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get("room");
    if (inviteRoom) {
      const normalizedInvite = normalizeRoomInput(inviteRoom) || inviteRoom;
      document.querySelector('[data-tab="casual"]').click();
      $("p2pRoomInput").value = formatRoomLabel(normalizedInvite).replace(/^Room\s+/i, "");
      joinP2PRoom(normalizedInvite, "casual-p2p", false, "300|0");
    } else {
      startNewGame({
        mode: "ai",
        difficulty: 2,
        playerColor: "w",
        timeControl: "0|0"
      });
    }
  }

  if (window.ShidoLibs && (window.ShidoLibs.ready || window.ShidoLibs.error)) {
    bootstrap();
  } else {
    window.addEventListener("shido-libs-ready", bootstrap, { once: true });
  }
})();
