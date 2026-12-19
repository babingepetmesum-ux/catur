(function () {
  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  const state = {
    chess: null,
    mode: "ai", // 'ai' | 'casual-local' | 'casual-p2p' | 'tournament'
    playerColor: "w", // local controllable color ('both' in casual-local)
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

    // Casual & Tournament P2P
    p2pOpponentName: "Menunggu Lawan...",
    p2pConnected: false,
    p2pSeq: 0,
    remoteSeq: 0,
    lockedPeerId: null,
    drawOfferPending: false,
    undoRequestPending: false,
    lastIncomingPromptAt: 0,

    // Tournament
    activeTournament: null,
    activeMatchId: 1,
    opponentWallet: null,
    lastBundle: null,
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
    pendingAnim: null
  };

  const CAMERA_STORAGE_KEY = "shidochess_camera_v3";
  const CAMERA_PRESETS = {
    flat: { tilt: 0, yaw: 0, zoom: 1.0 },
    classic3d: { tilt: 42, yaw: 0, zoom: 0.94 },
    fantasy34: { tilt: 48, yaw: 34, zoom: 0.90 }
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function isClassic2DMode() {
    return Boolean(
      window.ChessPiecesTheme && window.ChessPiecesTheme.is2D && window.ChessPiecesTheme.is2D()
    );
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
      showToast("Library chess.js belum termuat. Periksa koneksi internet.", "err");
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
    state.p2pSeq = 0;
    state.remoteSeq = 0;
    state.drawOfferPending = false;
    state.undoRequestPending = false;
    state.lastTopClockStr = "";
    state.lastBottomClockStr = "";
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
      state.lockedPeerId = null;
      window.ChessP2P.leave();
    }

    if (state.mode === "ai") {
      state.aiDifficulty = Number(config.difficulty || 2);
      let pCol = config.playerColor || "w";
      if (pCol === "random") pCol = Math.random() < 0.5 ? "w" : "b";
      state.playerColor = pCol;
      state.aiColor = pCol === "w" ? "b" : "w";
      state.flipped = pCol === "b";
      state.opponentWallet = null;
    } else if (state.mode === "casual-local") {
      state.playerColor = "both";
      state.flipped = false;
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
    const activeSide =
      state.mode === "casual-local"
        ? state.flipped
          ? "b"
          : "w"
        : state.playerColor === "b"
        ? "b"
        : "w";

    btnW.classList.toggle("active", activeSide === "w");
    btnB.classList.toggle("active", activeSide === "b");
    btnW.setAttribute("aria-pressed", String(activeSide === "w"));
    btnB.setAttribute("aria-pressed", String(activeSide === "b"));

    btnW.disabled = isLockedOnline && activeSide !== "w";
    btnB.disabled = isLockedOnline && activeSide !== "b";
    const lockTitle = isLockedOnline ? "Warna ditentukan oleh sesi P2P / Turnamen" : "";
    btnW.title = lockTitle || "Bermain sebagai Catur Putih";
    btnB.title = lockTitle || "Bermain sebagai Catur Hitam";
  }

  function updateToolbarAndBanners() {
    const isOnlineOrTourney =
      state.mode === "casual-p2p" || state.mode === "tournament";
    const undoDisabled =
      state.mode === "tournament" || (isOnlineOrTourney && !state.p2pConnected);
    const undoHidden = state.mode === "tournament";
    $("btnUndo").disabled = undoDisabled;
    $("btnUndo").classList.toggle("hidden", undoHidden);
    if ($("btnFsUndo")) {
      $("btnFsUndo").disabled = undoDisabled;
      $("btnFsUndo").classList.toggle("hidden", undoHidden);
    }
    if ($("btnFsRestart")) {
      $("btnFsRestart").disabled = undoDisabled;
      $("btnFsRestart").classList.toggle("hidden", undoHidden);
    }
    $("btnOfferDraw").classList.toggle("hidden", !isOnlineOrTourney);
    $("btnResign").classList.toggle("hidden", state.mode === "casual-local");
    $("antiCheatBanner").classList.toggle("hidden", state.mode !== "tournament");
    syncFullscreenSideUI();
  }

  // ---------- Clock Engine ----------
  function startClockIfNeeded() {
    if (state.baseMs === 0 || state.clockStarted || state.gameOver) return;
    state.clockStarted = true;
    state.lastTickAt = Date.now();
    state.clockTimerId = setInterval(tickClock, 200);
  }

  function stopClock() {
    if (state.clockTimerId) {
      clearInterval(state.clockTimerId);
      state.clockTimerId = null;
    }
    state.clockStarted = false;
  }

  function tickClock() {
    if (!state.clockStarted || state.gameOver || !state.chess) return;
    const now = Date.now();
    const dt = now - (state.lastTickAt || now);
    state.lastTickAt = now;

    const turn = state.chess.turn();
    if (turn === "w") {
      state.whiteTimeMs -= dt;
      if (state.whiteTimeMs <= 0) {
        state.whiteTimeMs = 0;
        renderClocks();
        finishGame("b", "Waktu Putih habis (Flagging).");
        return;
      }
    } else {
      state.blackTimeMs -= dt;
      if (state.blackTimeMs <= 0) {
        state.blackTimeMs = 0;
        renderClocks();
        finishGame("w", "Waktu Hitam habis (Flagging).");
        return;
      }
    }
    renderClocks();
  }

  // ---------- Move Handling ----------
  function canLocalPlayerMove() {
    if (!state.chess || state.gameOver || state.aiThinking) return false;
    const turn = state.chess.turn();
    if (state.mode === "casual-local") return true;
    if (state.mode === "ai") return turn === state.playerColor;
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
    state.undoRequestPending = false;

    // Apply time increment on move completion
    if (state.baseMs > 0 && state.chess.history().length > 1) {
      if (turnBefore === "w") state.whiteTimeMs += state.incMs;
      else state.blackTimeMs += state.incMs;
    }

    if (isRemote && remoteMeta && state.baseMs > 0) {
      // Only sync opponent's own clock within bounded range; never allow peer to overwrite local player's clock
      const oppClockKey = turnBefore === "w" ? "whiteTimeMs" : "blackTimeMs";
      const reportedMs = Number(remoteMeta[oppClockKey]);
      if (Number.isFinite(reportedMs)) {
        const maxAllowedMs = state[oppClockKey] + 1500;
        state[oppClockKey] = Math.max(0, Math.min(maxAllowedMs, reportedMs));
      }
    }
    state.lastTickAt = Date.now();

    state.selectedSquare = null;
    state.legalTargets = [];
    state.lastMove = { from: moveObj.from, to: moveObj.to };
    state.pendingAnim = {
      from: moveObj.from,
      to: moveObj.to,
      captured: moveObj.captured || null,
      moveObj,
      rookMove: window.ChessAnimations ? window.ChessAnimations.getCastledRookMove(moveObj) : null
    };

    // Record telemetry
    const rawRemoteMoveMs = remoteMeta ? Number(remoteMeta.moveTimeMs) : NaN;
    const moveTimeMs =
      isRemote && Number.isFinite(rawRemoteMoveMs)
        ? Math.max(0, Math.min(3600000, rawRemoteMoveMs))
        : Math.max(0, Date.now() - window.AntiCheat.turnStartedAt);
    window.AntiCheat.recordMove(moveObj, turnBefore, moveTimeMs);
    window.AntiCheat.markTurnStart(state.chess.turn());

    // Sound FX
    if (state.chess.inCheck()) window.ChessSound.playCheck();
    else window.ChessSound.playMove(moveObj);

    // Local pass & play auto-flip
    if (state.mode === "casual-local" && $("localAutoFlip").checked && !state.chess.isGameOver()) {
      state.flipped = state.chess.turn() === "b";
    }

    renderAll();

    // Broadcast P2P if local move in online mode
    if (!isRemote && (state.mode === "casual-p2p" || state.mode === "tournament")) {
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
    state.aiThinking = true;
    renderPlayerBars();

    const fenSnapshot = state.chess.fen();
    const diff = state.aiDifficulty;

    setTimeout(() => {
      if (state.gameOver || !state.chess || state.chess.fen() !== fenSnapshot) {
        state.aiThinking = false;
        return;
      }
      const best = window.ChessAI.chooseBestMove(fenSnapshot, diff);
      state.aiThinking = false;
      if (best) {
        executeLocalMove(
          { from: best.from, to: best.to, promotion: best.promotion || undefined },
          true
        );
      }
    }, delayMs);
  }

  function checkAndHandleGameOver() {
    if (!state.chess.isGameOver()) return false;

    if (state.chess.isCheckmate()) {
      const winner = state.chess.turn() === "w" ? "b" : "w";
      const label = winner === "w" ? "Putih" : "Hitam";
      finishGame(winner, `Skakmat! ${label} menang.`);
      return true;
    }

    let drawReason = "Permainan berakhir remis.";
    if (state.chess.isStalemate()) drawReason = "Remis karena Pat (Stalemate).";
    else if (state.chess.isThreefoldRepetition()) drawReason = "Remis karena Pengulangan Posisi 3x.";
    else if (state.chess.isInsufficientMaterial()) drawReason = "Remis karena Materi Tidak Mencukupi.";
    else if (state.chess.isDraw()) drawReason = "Remis (Aturan 50 Langkah).";

    finishGame("draw", drawReason);
    return true;
  }

  async function finishGame(winnerColor, reason) {
    if (state.gameOver) return;
    state.gameOver = true;
    state.aiThinking = false;
    stopClock();
    window.ChessSound.playGameOver();

    const pgn = state.chess.pgn();
    state.lastBundle = window.AntiCheat.exportBundle(pgn, {
      mode: state.mode,
      winnerColor,
      reason,
      localColor: state.playerColor
    });
    window.AntiCheat.stopSession();
    updateToolbarAndBanners();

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

    state.gameResult = { winnerColor, winnerAddr, reason };
    renderAll();

    // Populate modal
    $("gameOverTitle").textContent =
      winnerColor === "draw"
        ? "Hasil: Remis (1/2 - 1/2)"
        : winnerColor === "w"
        ? "Putih Menang!"
        : "Hitam Menang!";
    $("gameOverDesc").textContent = reason;

    const settleBox = $("settlementBox");
    $("btnRematch").classList.toggle("hidden", state.mode === "tournament");
    if (state.mode === "tournament" && state.activeTournament && winnerAddr) {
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
        winnerColor === "draw"
          ? "Pertandingan Remis! Klik 'Tanda Tangan Hasil' untuk membagi hadiah 50/50 via EIP-712."
          : "Klik 'Tanda Tangan Hasil' untuk menandatangani pesan EIP-712 (gratis gas), lalu kirim ke Shido.";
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
      $("btnToggleOrbitMode").textContent = !is2DSkin && cam.orbitMode ? "Geser Aktif" : "Geser";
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
      overlay.textContent = "Menunggu lawan bergabung ke room P2P...";
    } else {
      overlay.classList.add("hidden");
    }
  }

  function renderBoard() {
    if (!state.chess) return;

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
        theme: window.ChessPiecesTheme.getTheme(),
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

          const facingOpts = { ...getPieceFacingOptions(piece, fIdx), withProps: true };
          actorEl.innerHTML =
            window.ChessPiecesTheme.getMarkup(getPieceKey(piece), facingOpts) || "";

          pWrap.appendChild(actorEl);
          pWrap.addEventListener("click", (e) => {
            e.stopPropagation();
            if (state.camera.justDragged) return;
            handleSquareClick(sq);
          });
          sqEl.appendChild(pWrap);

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
      if (state.mode === "ai") {
        const diffMap = { 1: "Mudah", 2: "Menengah", 3: "Sulit" };
        return col === state.aiColor
          ? `Komputer (${diffMap[state.aiDifficulty] || "Klub"})${state.aiThinking ? " • Berpikir..." : ""}`
          : "Anda";
      }
      if (state.mode === "casual-local") {
        return col === "w" ? "Pemain Putih" : "Pemain Hitam";
      }
      if (state.mode === "casual-p2p") {
        return col === state.playerColor
          ? `${$("p2pDisplayName").value || "Anda"}`
          : state.p2pOpponentName;
      }
      if (state.mode === "tournament") {
        return col === state.playerColor ? "Anda (Peserta Shido)" : state.p2pOpponentName;
      }
      return col === "w" ? "Putih" : "Hitam";
    };

    const subText = (col) => {
      const side = col === "w" ? "Putih" : "Hitam";
      const net =
        state.mode === "tournament"
          ? "Shido Chain"
          : state.mode === "casual-p2p"
          ? "Online P2P"
          : "Offline";
      return `${side} • ${net}`;
    };

    $("topPlayerName").textContent = getNameForColor(topColor);
    $("topPlayerSub").textContent = subText(topColor);
    $("topAvatar").textContent = "♟";
    $("topAvatar").classList.toggle("side-w", topColor === "w");
    $("topAvatar").classList.toggle("side-b", topColor === "b");
    $("topPlayerBar").classList.toggle("active-turn", !state.gameOver && turn === topColor);

    $("bottomPlayerName").textContent = getNameForColor(bottomColor);
    $("bottomPlayerSub").textContent = subText(bottomColor);
    $("bottomAvatar").textContent = "♟";
    $("bottomAvatar").classList.toggle("side-w", bottomColor === "w");
    $("bottomAvatar").classList.toggle("side-b", bottomColor === "b");
    $("bottomPlayerBar").classList.toggle("active-turn", !state.gameOver && turn === bottomColor);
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

    ["q", "r", "b", "n", "p"].forEach((t) => {
      whiteMat += current.w[t] * PIECE_VALUES[t];
      blackMat += current.b[t] * PIECE_VALUES[t];
      for (let i = 0; i < startCount.b[t] - current.b[t]; i++) {
        capturedByWhite.push(`b${t.toUpperCase()}`);
      }
      for (let i = 0; i < startCount.w[t] - current.w[t]; i++) {
        capturedByBlack.push(`w${t.toUpperCase()}`);
      }
    });

    const renderTray = (el, piecesList, adv) => {
      el.innerHTML = piecesList
        .map((k) => `<span class="captured-mini">${window.ChessPiecesTheme.getMarkup(k) || ""}</span>`)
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
      listEl.innerHTML = `<div class="muted center-empty">Belum ada langkah.</div>`;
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
      el.textContent = "Selesai";
      return;
    }
    const turnText = state.chess.turn() === "w" ? "Giliran Putih" : "Giliran Hitam";
    el.textContent = state.chess.inCheck() ? `${turnText} (Skak!)` : turnText;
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
          showToast("Peserta masuk ke room P2P...");
        }
      },
      onLeave: (peerId) => {
        if (state.lockedPeerId && peerId && peerId !== state.lockedPeerId) return;
        state.p2pConnected = false;
        if (state.mode === "casual-p2p" && (!state.chess || state.chess.history().length === 0)) {
          state.lockedPeerId = null;
        }
        $("p2pStatusBox").textContent = "Status: Lawan terputus / keluar dari room.";
        renderBoard();
      },
      onPeerHello: (data, peerId) => {
        if (!peerId) return;

        if (state.mode === "tournament") {
          const t = state.activeTournament;
          const myAddr = window.ShidoWeb3.account;
          if (!t || !myAddr || !isRegisteredPlayer(t, myAddr)) return;
          if (!isRegisteredPlayer(t, data.walletAddress) || sameAddr(data.walletAddress, myAddr)) {
            // Reject unregistered spectators / spoofed wallets trying to join predictable tournament room
            return;
          }
          if (state.opponentWallet && !sameAddr(state.opponentWallet, data.walletAddress)) {
            return;
          }
          state.opponentWallet = data.walletAddress;
          state.lockedPeerId = peerId;
        } else {
          if (state.lockedPeerId && peerId !== state.lockedPeerId && state.p2pConnected) {
            return;
          }
          state.lockedPeerId = peerId;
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
                allowSync = confirm(
                  `Lawan mengirimkan posisi lanjutan (${remoteHist.length} ply). Muat posisi tersebut?\n\nKlik OK hanya jika Anda baru saja refresh di tengah laga. Klik Cancel jika ini laga baru.`
                );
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
                  const maxPossibleClock = state.baseMs + remoteHist.length * state.incMs + 1500;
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

        $("p2pStatusBox").textContent = `Terhubung dengan ${state.p2pOpponentName} • Anda main sebagai ${
          state.playerColor === "w" ? "Putih" : "Hitam"
        }.`;
        $("p2pChatBox").classList.remove("hidden");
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
        if (!isAuthorizedPeer(peerId) || typeof data.kind !== "string") return;

        switch (data.kind) {
          case "resign":
            if (state.gameOver) break;
            finishGame(state.playerColor, "Lawan menyerah.");
            break;
          case "offer_draw":
            if (state.gameOver || !canShowPeerPrompt()) break;
            if (confirm(`${state.p2pOpponentName} mengajak Remis. Setuju?`)) {
              window.ChessP2P.sendControl({ kind: "accept_draw" });
              finishGame("draw", "Kedua pemain sepakat Remis.");
            } else {
              window.ChessP2P.sendControl({ kind: "decline_draw" });
            }
            break;
          case "accept_draw":
            if (state.gameOver || !state.drawOfferPending) break;
            state.drawOfferPending = false;
            finishGame("draw", "Lawan menyetujui tawaran Remis.");
            break;
          case "decline_draw":
            if (!state.drawOfferPending) break;
            state.drawOfferPending = false;
            showToast("Lawan menolak tawaran remis.", "warn");
            break;
          case "request_undo":
            if (
              state.mode !== "casual-p2p" ||
              state.gameOver ||
              !state.chess ||
              state.chess.history().length === 0 ||
              !canShowPeerPrompt()
            ) {
              break;
            }
            if (confirm(`${state.p2pOpponentName} meminta Undo 1 langkah terakhir. Izinkan?`)) {
              state.chess.undo();
              syncLastMoveFromHistory();
              renderAll();
              window.ChessP2P.sendControl({ kind: "accept_undo" });
            } else {
              window.ChessP2P.sendControl({ kind: "decline_undo" });
            }
            break;
          case "accept_undo":
            if (state.mode !== "casual-p2p" || state.gameOver || !state.undoRequestPending) break;
            state.undoRequestPending = false;
            state.chess.undo();
            syncLastMoveFromHistory();
            renderAll();
            showToast("Permintaan Undo disetujui lawan.");
            break;
          case "decline_undo":
            if (state.mode !== "casual-p2p" || !state.undoRequestPending) break;
            state.undoRequestPending = false;
            showToast("Lawan menolak permintaan Undo.", "warn");
            break;
          case "rematch": {
            // Never allow P2P rematch reset during Shido on-chain tournaments
            if (state.mode !== "casual-p2p") break;
            if (!state.gameOver) {
              if (!canShowPeerPrompt()) break;
              if (!confirm(`${state.p2pOpponentName} meminta mulai ulang permainan. Setuju?`)) {
                break;
              }
            }
            const nextColor = state.playerColor === "w" ? "b" : "w";
            startNewGame({
              mode: "casual-p2p",
              playerColor: nextColor,
              timeControl: state.timeControlStr
            });
            showToast("Rematch dimulai! Warna bidak ditukar.");
            break;
          }
        }
      },
      onChat: (data, peerId) => {
        if (!isAuthorizedPeer(peerId) || typeof data.text !== "string") return;
        const cleanText = sanitizeText(data.text, 140);
        if (!cleanText) return;
        const cleanSender = sanitizeText(data.sender, 24) || "Lawan";
        appendChatLine(cleanSender, cleanText);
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

  function appendChatLine(sender, text) {
    const log = $("p2pChatLog");
    while (log.children.length >= 60) {
      log.firstElementChild.remove();
    }
    const row = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = `${sender}: `;
    row.appendChild(strong);
    row.appendChild(document.createTextNode(text));
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  async function joinP2PRoom(roomCode, modeName, isHost, timeControl) {
    try {
      state.p2pConnected = false;
      state.p2pOpponentName = "Menunggu Lawan...";
      state.opponentWallet = null;
      state.lockedPeerId = null;
      state.remoteSeq = 0;
      startNewGame({
        mode: modeName,
        playerColor: isHost ? "w" : "b",
        timeControl: timeControl || "300|0"
      });
      $("p2pStatusBox").textContent = "Menghubungkan ke relay P2P (Trystero/Nostr)...";

      await window.ChessP2P.join(roomCode, {
        displayName: sanitizeText($("p2pDisplayName").value, 24) || "Pemain",
        isHost,
        walletAddress: window.ShidoWeb3.account,
        getWalletAddress: () => window.ShidoWeb3.account
      });

      $("btnCopyInvite").disabled = false;
      $("p2pStatusBox").textContent = `Room "${roomCode}" aktif. Bagikan link undangan ke teman Anda!`;
      showToast(`Masuk room P2P: ${roomCode}`);
    } catch (err) {
      showToast(`Gagal menghubungkan P2P: ${err.message}`, "err");
      $("p2pStatusBox").textContent = `Gagal P2P: ${err.message}`;
    }
  }

  // ---------- Shido Web3 & Tournaments ----------
  function refreshWalletHeader() {
    const w3 = window.ShidoWeb3;
    const dot = $("walletDot");
    const label = $("walletHeaderLabel");
    const info = $("walletNetworkInfo");

    if (w3.account) {
      dot.className = "dot online";
      const net = w3.getNetwork();
      const chainLabel = w3.isRightChain() ? net.name : `Chain ${w3.currentChainId || "?"}`;
      label.textContent = `${w3.shortAddress(w3.account)} · ${chainLabel}`;
      info.textContent = `${w3.shortAddress(w3.account)} (${chainLabel})`;
    } else {
      dot.className = "dot offline";
      label.textContent = "Connect Wallet";
      info.textContent = "Wallet belum terhubung";
    }
  }

  const TOURNEY_STATUS_NAMES = ["Pendaftaran Dibuka", "Sedang Berlangsung", "Selesai", "Dibatalkan"];

  function buildTournamentCard(t, myId, nowSec) {
    const card = document.createElement("div");
    card.className = "tourney-item";

    const runTourneyTx = async (fn, okMsg, { okLevel = "info", errLevel = "err" } = {}) => {
      try {
        const res = await fn();
        showToast(typeof okMsg === "function" ? okMsg(res) : okMsg, okLevel);
        renderTournaments();
      } catch (err) {
        showToast(err.message, errLevel);
      }
    };

    const joined = myId && t.players.some((p) => sameAddr(p, myId));
    const isCreator = sameAddr(myId, t.creator);
    const isArbiter = sameAddr(myId, t.arbiter);
    const unlockSec = (t.finishedAt || 0) + (t.auditWindowSeconds || 0);
    const remainingAudit = Math.max(0, unlockSec - nowSec);
    const statusTag =
      t.status === 1
        ? "tag-emerald"
        : t.status === 2
        ? "tag-gold"
        : "tag-neutral";

    card.innerHTML = `
      <div class="tourney-top">
        <span class="tourney-title">#${t.id} ${escapeHtml(t.title)}</span>
        <span class="tag ${statusTag}">${TOURNEY_STATUS_NAMES[t.status] || "Open"}</span>
      </div>
      <div class="tourney-meta">
        <span>Tiket: <strong>${t.entryFee} SHIDO</strong></span>
        <span>Hadiah: <strong>${t.prizePool} SHIDO</strong></span>
        <span>Peserta: <strong>${t.players.length}/${t.maxPlayers}</strong></span>
        <span>Audit: <strong>${t.auditWindowSeconds}s</strong></span>
      </div>
    `;

    const btnRow = document.createElement("div");
    btnRow.className = "btn-row";

    if (t.status === 0) {
      if (!joined && !isArbiter) {
        btnRow.appendChild(
          makeActionBtn(`Daftar (${t.entryFee} SHIDO)`, "btn btn-primary btn-sm", () =>
            runTourneyTx(() => window.ShidoWeb3.joinTournament(t), "Berhasil mendaftar turnamen!")
          )
        );
      } else {
        const tagSpan = document.createElement("span");
        tagSpan.className = "muted small-note";
        tagSpan.textContent = isArbiter
          ? "Arbiter netral (tidak ikut bermain)"
          : "Terdaftar · Menunggu slot penuh";
        btnRow.appendChild(tagSpan);
      }

      if (isCreator || isArbiter) {
        btnRow.appendChild(
          makeActionBtn("Batalkan", "btn btn-danger btn-sm", () => {
            if (!confirm("Batalkan turnamen ini agar peserta bisa menarik refund?")) return;
            runTourneyTx(() => window.ShidoWeb3.cancelTournament(t.id), "Turnamen dibatalkan!");
          })
        );
      }
      if (nowSec >= t.createdAt + 7 * 86400) {
        btnRow.appendChild(
          makeActionBtn("Batalkan Kedaluwarsa", "btn btn-secondary btn-sm", () =>
            runTourneyTx(
              () => window.ShidoWeb3.expireStalledTournament(t.id),
              "Turnamen kedaluwarsa dibatalkan, refund dibuka!"
            )
          )
        );
      }
    } else if (t.status === 1) {
      if (joined) {
        btnRow.appendChild(
          makeActionBtn("Masuk Laga", "btn btn-gold btn-sm", () => {
            state.activeTournament = t;
            const myIdx = t.players.findIndex((p) => sameAddr(p, myId));
            if (t.maxPlayers >= 4) {
              const rawMatch = prompt(
                "Masukkan Nomor Match Knockout (1-16):",
                String(Math.floor(Math.max(0, myIdx) / 2) + 1)
              );
              const matchId = Number(rawMatch);
              if (!Number.isInteger(matchId) || matchId < 1 || matchId > 16) return;
              const isWhite = confirm(
                `Match #${matchId}: Klik OK jika Anda bermain PUTIH, Cancel jika HITAM.`
              );
              state.activeMatchId = matchId;
              joinP2PRoom(`shido-t${t.id}-m${matchId}`, "tournament", isWhite, t.timeControl || "180|2");
            } else {
              state.activeMatchId = 1;
              const isWhite = t.players.length > 0 ? myIdx === 0 : isCreator;
              joinP2PRoom(t.roomCode, "tournament", isWhite, t.timeControl || "180|2");
            }
          })
        );
      } else if (isArbiter) {
        const arbNote = document.createElement("span");
        arbNote.className = "muted small-note";
        arbNote.textContent = `Arbiter netral${
          t.maxPlayers >= 4 ? ` · Match selesai: ${t.settledMatchCount || 0}` : ""
        }`;
        btnRow.appendChild(arbNote);
      }

      if (isArbiter && t.maxPlayers >= 4 && (t.settledMatchCount || 0) > 0) {
        btnRow.appendChild(
          makeActionBtn("Tetapkan Juara", "btn btn-primary btn-sm", () => {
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
              () => window.ShidoWeb3.finalizeTournament(t.id, first.trim(), second.trim()),
              "Juara turnamen ditetapkan! Audit window dimulai."
            );
          })
        );
      }

      if (t.activatedAt && nowSec >= t.activatedAt + 7 * 86400) {
        btnRow.appendChild(
          makeActionBtn("Batalkan Stagnan", "btn btn-secondary btn-sm", () =>
            runTourneyTx(
              () => window.ShidoWeb3.expireStalledTournament(t.id),
              "Turnamen stagnan dibatalkan, refund dibuka!"
            )
          )
        );
      }
    } else if (t.status === 2) {
      const hasSecondWinner = t.isDraw || (t.winnerCount === 2 && Boolean(t.secondPlace));
      const winnerLabel = t.isDraw
        ? `Remis 50/50 (${window.ShidoWeb3.shortAddress(t.firstPlace)} & ${window.ShidoWeb3.shortAddress(t.secondPlace)})`
        : hasSecondWinner
        ? `Juara 1: ${window.ShidoWeb3.shortAddress(t.firstPlace)} · Juara 2: ${window.ShidoWeb3.shortAddress(t.secondPlace)}`
        : window.ShidoWeb3.shortAddress(t.firstPlace);
      const bothClaimed = hasSecondWinner
        ? Boolean(t.firstClaimed && t.secondClaimed)
        : Boolean(t.firstClaimed);
      const statusNote = document.createElement("div");
      statusNote.className = "muted small-note";
      statusNote.textContent = t.disputed
        ? "Sengketa aktif · Hadiah dibekukan menunggu Arbiter"
        : bothClaimed
        ? `Hadiah telah diklaim (${winnerLabel})`
        : remainingAudit > 0
        ? `Audit window: ${remainingAudit}s tersisa · ${winnerLabel}`
        : `Siap diklaim · Pemenang: ${winnerLabel}`;
      card.appendChild(statusNote);

      if (!bothClaimed && !t.disputed) {
        btnRow.appendChild(
          makeActionBtn("Klaim Hadiah", "btn btn-gold btn-sm", () =>
            runTourneyTx(
              () => window.ShidoWeb3.claimPrize(t.id),
              (res) => (res?.payout ? `Hadiah ${res.payout} SHIDO berhasil diklaim!` : "Hadiah SHIDO berhasil diklaim!"),
              { errLevel: "warn" }
            )
          )
        );

        if (remainingAudit > 0 && joined && !t.myHasDisputed) {
          const bondAmt = t.requiredDisputeBond || String(Math.max(1, parseFloat(t.entryFee || "0") / 2));
          btnRow.appendChild(
            makeActionBtn(`Laporkan Curang (${bondAmt} SHIDO)`, "btn btn-danger btn-sm", () => {
              const reason =
                prompt(
                  `Alasan laporan kecurangan (jaminan ${bondAmt} SHIDO dikembalikan jika terbukti, hangus ke prize pool jika palsu):`
                ) || "";
              if (!reason.trim()) return;
              runTourneyTx(
                () => window.ShidoWeb3.disputeTournament(t.id, reason.trim()),
                "Laporan dikirim! Klaim hadiah dibekukan menunggu keputusan Arbiter.",
                { okLevel: "warn" }
              );
            })
          );
        }
      } else if (t.disputed) {
        if (isArbiter) {
          btnRow.appendChild(
            makeActionBtn("Putuskan Sengketa", "btn btn-primary btn-sm", () => {
              const upheld = confirm(
                "Apakah laporan kecurangan TERBUKTI?\n\nOK = Terbukti Curang (ubah hasil & kembalikan jaminan pelapor)\nCancel = Tolak Laporan (hasil awal sah & jaminan masuk prize pool)"
              );
              let newFirst = t.firstPlace || "";
              let newSecond = t.secondPlace || "";
              let isDraw = Boolean(t.isDraw);
              if (upheld) {
                isDraw = confirm(
                  "Ubah hasil akhir menjadi Remis 50/50?\n\nOK = Remis 50/50\nCancel = Ada pemenang tunggal / Juara 1"
                );
                const inputFirst = prompt(
                  `Masukkan alamat wallet Juara 1 yang sah:\nPeserta: ${(t.players || []).join(", ")}`,
                  t.players.find((p) => !sameAddr(p, t.firstPlace)) || ""
                );
                if (!inputFirst) return;
                newFirst = inputFirst.trim();
                if (isDraw || t.winnerCount === 2) {
                  const inputSecond = prompt(
                    `Masukkan alamat wallet ${isDraw ? "Pemain 2 (Remis 50/50)" : "Juara 2"} yang sah:\nPeserta: ${(t.players || []).join(", ")}`,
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
                upheld ? "Sengketa disahkan, hasil diperbarui!" : "Sengketa ditolak, hadiah dibuka!"
              );
            })
          );
        }
        if (t.disputedAt && nowSec >= t.disputedAt + 3 * 86400) {
          btnRow.appendChild(
            makeActionBtn("Buka Sengketa Kedaluwarsa", "btn btn-secondary btn-sm", () =>
              runTourneyTx(
                () => window.ShidoWeb3.expireStalledTournament(t.id),
                "Sengketa kedaluwarsa dibuka, klaim hadiah & refund jaminan siap!"
              )
            )
          );
        }
      }
    } else if (t.status === 3) {
      if (parseFloat(t.entryFee || "0") > 0 && joined && !t.myRefunded) {
        btnRow.appendChild(
          makeActionBtn(`Tarik Refund (${t.entryFee} SHIDO)`, "btn btn-secondary btn-sm", () =>
            runTourneyTx(() => window.ShidoWeb3.claimRefund(t.id), "Refund biaya daftar berhasil ditarik!")
          )
        );
      }
      if (isCreator && parseFloat(t.sponsorPool || "0") > 0 && !t.sponsorRefunded) {
        btnRow.appendChild(
          makeActionBtn(`Refund Sponsor (${t.sponsorPool} SHIDO)`, "btn btn-secondary btn-sm", () =>
            runTourneyTx(() => window.ShidoWeb3.claimSponsorRefund(t.id), "Refund dana sponsor berhasil ditarik!")
          )
        );
      }
    }

    if (parseFloat(t.myPendingBondRefund || "0") > 0) {
      btnRow.appendChild(
        makeActionBtn(`Tarik Jaminan (${t.myPendingBondRefund} SHIDO)`, "btn btn-primary btn-sm", () =>
          runTourneyTx(
            () => window.ShidoWeb3.claimDisputeBondRefund(t.id),
            `Jaminan sengketa ${t.myPendingBondRefund} SHIDO berhasil ditarik!`
          )
        )
      );
    }

    card.appendChild(btnRow);
    return card;
  }

  async function renderTournaments() {
    const container = $("tournamentList");
    if (!window.ShidoWeb3.hasValidContract()) {
      container.innerHTML = `<div class="muted center-empty">Kontrak belum diatur. Tempel alamat <code>ShidoChessTournament.sol</code> hasil deploy di atas lalu klik <strong>Simpan</strong>.</div>`;
      return;
    }
    container.innerHTML = `<div class="muted">Memuat daftar kejuaraan dari Shido Network...</div>`;
    try {
      const items = await window.ShidoWeb3.listTournaments();
      if (!items.length) {
        container.innerHTML = `<div class="muted center-empty">Belum ada turnamen. Buat turnamen pertama di atas!</div>`;
        return;
      }

      const myId = window.ShidoWeb3.account;
      const nowSec = Math.floor(Date.now() / 1000);
      container.innerHTML = "";
      items.forEach((t) => container.appendChild(buildTournamentCard(t, myId, nowSec)));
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
      $("settlementLog").textContent = "✅ Kedua tanda tangan EIP-712 terkumpul! Siap dikirim ke kontrak Shido.";
    } else if (hasMine && !isArbiter) {
      $("settlementLog").textContent = "⏳ Menunggu tanda tangan EIP-712 dari lawan sebelum dikirim ke kontrak.";
    }
  }

  // ---------- Audit Report Renderer ----------
  function renderAuditReport(report) {
    const box = $("auditReportBox");
    box.classList.remove("hidden");
    const flagsHtml = report.flags.length
      ? report.flags.map((f) => `<li>⚠️ ${escapeHtml(f)}</li>`).join("")
      : `<li>✅ Tidak ditemukan anomali waktu berpikir atau perpindahan tab mencurigakan.</li>`;

    box.innerHTML = `
      <div><strong>Status PGN:</strong> ${report.pgnValid ? `Valid (${report.totalPlies} ply)` : "Tidak ada / PGN belum valid"}</div>
      <div><strong>Log Langkah Terekam:</strong> ${report.loggedMoves} langkah</div>
      <div><strong>Pindah Tab Saat Giliran Sendiri:</strong> ${report.tabOwn}x (Tepat sebelum melangkah: ${report.blurBeforeMoves}x)</div>
      <div><strong>Waktu Berpikir:</strong> Rata-rata ${report.avgMoveSec}s • StdDev ${report.stdDevSec}s</div>
      <div><strong>Skor Kecurigaan:</strong> ${report.riskScore}/100 — <strong>${escapeHtml(report.verdict)}</strong></div>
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
        if (tab === "tournament") renderTournaments();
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
      $("btnBoardFullscreen").textContent = isFull ? "Keluar Penuh" : "Layar Penuh";
      if ($("fullscreenExitBar")) {
        $("fullscreenExitBar").classList.toggle("hidden", !isFull);
      }
      if (!isFull) document.body.classList.remove("drawer-open");
      syncFullscreenSideUI();
    };

    const chooseFullscreenSide = (chosenColor) => {
      if (chosenColor !== "w" && chosenColor !== "b") return;
      if (state.mode === "ai") {
        $("aiPlayerColor").value = chosenColor;
        if (state.playerColor === chosenColor && !state.gameOver) {
          state.flipped = chosenColor === "b";
          applyCamera(false);
          syncFullscreenSideUI();
          showToast(`Anda bermain sebagai Catur ${chosenColor === "w" ? "Putih" : "Hitam"}.`);
          return;
        }
        startNewGame({
          mode: "ai",
          difficulty: $("aiDifficulty").value,
          playerColor: chosenColor,
          timeControl: $("aiTimeControl").value
        });
        showToast(`Bermain sebagai Catur ${chosenColor === "w" ? "Putih" : "Hitam"}!`);
      } else if (state.mode === "casual-local") {
        state.flipped = chosenColor === "b";
        applyCamera(false);
        renderAll();
        syncFullscreenSideUI();
        showToast(`Sudut pandang diatur ke Catur ${chosenColor === "w" ? "Putih" : "Hitam"}.`);
      } else {
        showToast("Warna bidak ditentukan oleh sesi P2P / Turnamen.", "warn");
      }
    };

    if ($("btnFsWhite")) $("btnFsWhite").addEventListener("click", () => chooseFullscreenSide("w"));
    if ($("btnFsBlack")) $("btnFsBlack").addEventListener("click", () => chooseFullscreenSide("b"));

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
    $("btnBoardFullscreen").addEventListener("click", toggleFullscreen);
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

    // Casual subtabs
    document.querySelectorAll(".subtab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sub = btn.dataset.casual;
        document.querySelectorAll(".subtab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $("casualLocalPanel").classList.toggle("hidden", sub !== "local");
        $("casualP2pPanel").classList.toggle("hidden", sub !== "p2p");
      });
    });

    // Piece theme selector (Fantasy, Art-Toys & Classic 3D / 2D)
    const themeToast = {
      fantasy: "Tema Bidak Fantasi 9-Sudut (3D) diaktifkan!",
      gibran: "Tema Skin Gibran (9-Sudut 3D) diaktifkan!",
      satpam: "Tema Satpam vs Maling (9-Sudut) diaktifkan!",
      beladiri: "Tema Bela Diri MMA vs Silat diaktifkan!",
      kerajaan: "Tema Kerajaan Eropa vs Arab diaktifkan!",
      religisains: "Tema Religi vs Sains diaktifkan!",
      elfdevil: "Tema Elf vs Devil diaktifkan!",
      sculpted: "Tema Patung Poligonal 3D diaktifkan!",
      classic: "Tema Bidak Klasik 3D Staunton diaktifkan!",
      classic2d: "Tema Klasik 2D (Piece Set Klasik) diaktifkan!"
    };
    const themeSel = $("pieceThemeSelect");
    themeSel.value = window.ChessPiecesTheme.getTheme();
    themeSel.addEventListener("change", (e) => {
      window.ChessPiecesTheme.setTheme(e.target.value);
      applyCamera(false);
      renderBoard();
      renderCaptured();
      showToast(themeToast[e.target.value] || themeToast.classic);
    });

    // Sound toggle
    $("btnSoundToggle").addEventListener("click", () => {
      window.ChessSound.muted = !window.ChessSound.muted;
      $("btnSoundToggle").setAttribute("aria-pressed", String(window.ChessSound.muted));
      $("btnSoundToggle").innerHTML = window.ChessSound.muted ? ICON_VOL_OFF : ICON_VOL_ON;
    });

    $("btnDismissProtocol").addEventListener("click", () => {
      $("protocolNotice").classList.add("hidden");
    });

    // Board Toolbar
    $("btnFlipBoard").addEventListener("click", () => {
      state.flipped = !state.flipped;
      applyCamera(false);
      renderAll();
      syncFullscreenSideUI();
    });

    const performUndo = () => {
      if (!state.chess || state.gameOver || state.mode === "tournament") return;
      if (state.mode === "ai") {
        const minMoves = state.playerColor === "b" ? 2 : 1;
        if (state.chess.history().length < minMoves) return;
        state.aiThinking = false;
        state.chess.undo();
        if (state.chess.turn() === state.aiColor) state.chess.undo();
      } else if (state.mode === "casual-local") {
        state.chess.undo();
      } else if (state.mode === "casual-p2p") {
        if (!state.p2pConnected || state.chess.history().length === 0) return;
        if (state.undoRequestPending) {
          showToast("Menunggu jawaban permintaan Undo sebelumnya.", "warn");
          return;
        }
        state.undoRequestPending = true;
        window.ChessP2P.sendControl({ kind: "request_undo" });
        showToast("Permintaan Undo dikirim ke lawan.");
        return;
      }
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
      if (state.gameOver || state.mode === "casual-local") return;
      if (!confirm("Yakin ingin menyerah pada pertandingan ini?")) return;
      if (state.mode === "casual-p2p" || state.mode === "tournament") {
        window.ChessP2P.sendControl({ kind: "resign" });
      }
      const winner = state.playerColor === "w" ? "b" : "w";
      finishGame(winner, "Anda memilih menyerah.");
    });

    $("btnCopyPgn").addEventListener("click", async () => {
      if (!state.chess) return;
      if (window.AntiCheat.lockedPgn && !state.gameOver) {
        window.AntiCheat.recordBlockedCopy();
        showToast("Salin PGN/FEN dikunci selama kejuaraan berlangsung!", "warn");
        return;
      }
      try {
        await navigator.clipboard.writeText(state.chess.pgn() || "*");
        showToast("PGN disalin ke clipboard!");
      } catch (_) {
        showToast("Gagal mengakses clipboard.", "err");
      }
    });

    const guardLockedNotationCopy = (e) => {
      if (window.AntiCheat.lockedPgn && !state.gameOver) {
        e.preventDefault();
        window.AntiCheat.recordBlockedCopy();
        showToast("Salin notasi langkah dikunci selama kejuaraan berlangsung!", "warn");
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

    const startLocalFromForm = () => {
      startNewGame({
        mode: "casual-local",
        timeControl: $("localTimeControl").value
      });
    };

    const performRestart = () => {
      if (state.mode === "tournament") return;
      $("gameOverModal").classList.add("hidden");
      if (state.mode === "casual-p2p") {
        if (!state.p2pConnected) return;
        window.ChessP2P.sendControl({ kind: "rematch" });
        const nextColor = state.playerColor === "w" ? "b" : "w";
        startNewGame({
          mode: "casual-p2p",
          playerColor: nextColor,
          timeControl: state.timeControlStr
        });
        showToast("Permainan dimulai ulang! Warna bidak ditukar.");
        return;
      }
      if (state.mode === "ai") startAiFromForm();
      else startLocalFromForm();
      showToast("Permainan dimulai ulang!");
    };

    // Tab 1: Start AI
    $("btnStartAi").addEventListener("click", () => {
      startAiFromForm();
      showToast("Pertandingan vs Komputer dimulai!");
    });

    // Tab 2A: Start Local
    $("btnStartLocal").addEventListener("click", () => {
      startLocalFromForm();
      showToast("Mode Pass & Play dimulai!");
    });

    // Tab 2B: P2P
    $("btnGenRoom").addEventListener("click", () => {
      $("p2pRoomInput").value = generateRoomCode();
    });

    $("btnHostP2p").addEventListener("click", () => {
      let code = $("p2pRoomInput").value.trim();
      if (!code) {
        code = generateRoomCode();
        $("p2pRoomInput").value = code;
      }
      joinP2PRoom(code, "casual-p2p", true, $("p2pTimeControl").value);
    });

    $("btnCopyInvite").addEventListener("click", async () => {
      const code = window.ChessP2P.roomCode || $("p2pRoomInput").value.trim();
      if (!code) return;
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "casual");
      url.searchParams.set("room", code);
      try {
        await navigator.clipboard.writeText(url.toString());
        showToast("Link undangan disalin! Kirim ke teman Anda.");
      } catch (_) {
        prompt("Salin link undangan berikut:", url.toString());
      }
    });

    const sendChatMessage = (text) => {
      const sender = $("p2pDisplayName").value.trim() || "Anda";
      appendChatLine(sender, text);
      window.ChessP2P.sendChat({ sender, text });
    };

    document.querySelectorAll(".emote-btn").forEach((btn) => {
      btn.addEventListener("click", () => sendChatMessage(btn.dataset.emote));
    });

    $("p2pChatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("p2pChatInput");
      const text = input.value.trim();
      if (!text) return;
      sendChatMessage(text);
      input.value = "";
    });

    // Tab 3: Shido Config & Tournaments
    $("contractAddressInput").value = window.ShidoWeb3.contractAddress;

    $("shidoNetworkSelect").addEventListener("change", (e) => {
      window.ShidoWeb3.setNetwork(e.target.value);
      refreshWalletHeader();
    });

    $("btnSaveContract").addEventListener("click", () => {
      try {
        window.ShidoWeb3.setContractAddress($("contractAddressInput").value);
        showToast(
          window.ShidoWeb3.contractAddress
            ? "Alamat smart contract disimpan!"
            : "Alamat kontrak dibersihkan."
        );
        renderTournaments();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    const connectAction = async () => {
      try {
        await window.ShidoWeb3.connectWallet();
        refreshWalletHeader();
        showToast("Wallet terhubung!");
        renderTournaments();
      } catch (err) {
        showToast(err.message, "err");
      }
    };

    $("btnWalletHeader").addEventListener("click", connectAction);
    $("btnConnectWallet").addEventListener("click", connectAction);

    $("btnSwitchShido").addEventListener("click", async () => {
      try {
        await window.ShidoWeb3.switchToShido();
        refreshWalletHeader();
        showToast(`Berhasil pindah ke ${window.ShidoWeb3.getNetwork().name}!`);
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    $("btnCreateTourney").addEventListener("click", async () => {
      try {
        const title = $("tourneyTitle").value.trim() || "Shido Chess Cup";
        const entryFee = $("tourneyFee").value || "0";
        const maxPlayers = Number($("tourneyPlayers").value);
        const auditWindowSeconds = Number($("tourneyAuditSec").value);
        const arbiter = ($("tourneyArbiter")?.value || "").trim();

        await window.ShidoWeb3.createTournament({
          title,
          entryFee,
          maxPlayers,
          auditWindowSeconds,
          arbiter
        });
        showToast("Turnamen berhasil dibuat!");
        renderTournaments();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    $("btnRefreshTourneys").addEventListener("click", renderTournaments);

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
        $("settlementLog").textContent = "✍️ Tanda tangan berhasil! Menunggu/siap kirim ke Shido.";
        updateSettlementButtons();
        showToast("Hasil ditandatangani!");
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

    // Live Anti-Cheat Telemetry Strip updates
    window.AntiCheat.onUpdate = (m) => {
      $("acTabCount").textContent = String(m.tabSwitches);
      $("acAvgTime").textContent = `${m.avgMoveSec}s`;
      $("acLockState").textContent = m.lockedPgn ? "Ya" : "Tidak";
      const badge = $("acRiskBadge");
      badge.textContent = m.riskLabel;
      badge.className = `ac-badge ${m.riskLevel === "warn" ? "warn" : m.riskLevel === "high" ? "high" : ""}`;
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
    setupP2PHandlers();
    refreshWalletHeader();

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
      document.querySelector('[data-tab="casual"]').click();
      document.querySelector('[data-casual="p2p"]').click();
      $("p2pRoomInput").value = inviteRoom;
      joinP2PRoom(inviteRoom, "casual-p2p", false, "300|0");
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
