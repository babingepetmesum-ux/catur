(function () {
  const _priv = new WeakMap();

  function createEmptyState() {
    return {
      active: false,
      lockedPgn: false,
      localColor: "w",
      currentTurn: "w",
      turnStartedAt: Date.now(),
      tabBlurInCurrentTurn: false,
      lastBlurTimestamp: 0,
      sessionMeta: null,
      moves: [],
      tabSwitches: 0,
      tabSwitchesOwnTurn: 0,
      copyAttempts: 0,
      events: [],
      onUpdate: null,
      onTelemetryEvent: null
    };
  }

  class AntiCheatMonitor {
    constructor() {
      const st = createEmptyState();
      _priv.set(this, st);

      const recordBlur = (source) => {
        if (!st.active) return;
        const now = Date.now();
        // Prevent double-counting visibilitychange + window.blur within 450ms
        if (now - st.lastBlurTimestamp < 450) return;
        st.lastBlurTimestamp = now;

        st.tabSwitches++;
        const isOwnTurn = st.currentTurn === st.localColor;
        if (isOwnTurn) {
          st.tabSwitchesOwnTurn++;
          st.tabBlurInCurrentTurn = true;
        }
        if (st.events.length < 250) {
          st.events.push({
            type: source,
            at: new Date(now).toISOString(),
            ownTurn: isOwnTurn,
            ply: st.moves.length
          });
        }
        this._emitTelemetryEvent({ type: source, ownTurn: isOwnTurn, ply: st.moves.length });
        this._emitUpdate();
      };

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) recordBlur("tab_hidden");
      });
      window.addEventListener("blur", () => recordBlur("window_blur"));
    }

    get active() {
      return _priv.get(this).active;
    }

    get lockedPgn() {
      return _priv.get(this).lockedPgn;
    }

    get turnStartedAt() {
      return _priv.get(this).turnStartedAt;
    }

    get localColor() {
      return _priv.get(this).localColor;
    }

    set localColor(col) {
      const st = _priv.get(this);
      // Only permit initial side assignment before moves are recorded
      if (st.moves.length === 0 && (col === "w" || col === "b")) {
        st.localColor = col;
      }
    }

    set onUpdate(fn) {
      const st = _priv.get(this);
      if (typeof fn === "function" || fn === null) st.onUpdate = fn;
    }

    set onTelemetryEvent(fn) {
      const st = _priv.get(this);
      if (typeof fn === "function" || fn === null) st.onTelemetryEvent = fn;
    }

    startSession(meta = {}) {
      const st = _priv.get(this);
      st.active = true;
      st.lockedPgn = Boolean(meta.lockPgn);
      st.localColor = meta.localColor === "b" ? "b" : "w";
      st.currentTurn = "w";
      st.sessionMeta = {
        tournamentId: meta.tournamentId || null,
        matchId: meta.matchId || null,
        mode: meta.mode || "tournament",
        timeControl: meta.timeControl || "180|2",
        startedAt: new Date().toISOString()
      };
      this.resetTelemetry();
    }

    stopSession() {
      const st = _priv.get(this);
      st.active = false;
      st.lockedPgn = false;
      this._emitUpdate();
    }

    resetTelemetry() {
      const st = _priv.get(this);
      st.turnStartedAt = Date.now();
      st.tabBlurInCurrentTurn = false;
      st.moves = [];
      st.tabSwitches = 0;
      st.tabSwitchesOwnTurn = 0;
      st.copyAttempts = 0;
      st.events = [];
      this._emitUpdate();
    }

    markTurnStart(turnColor) {
      const st = _priv.get(this);
      st.currentTurn = turnColor === "b" ? "b" : "w";
      st.turnStartedAt = Date.now();
      st.tabBlurInCurrentTurn = false;
    }

    recordMove(moveObj, color, explicitTimeMs) {
      const st = _priv.get(this);
      if (!st.active || !moveObj || st.moves.length >= 600) return;
      const now = Date.now();
      const elapsed =
        typeof explicitTimeMs === "number" && Number.isFinite(explicitTimeMs)
          ? Math.max(0, Math.min(3600000, explicitTimeMs))
          : Math.max(0, now - st.turnStartedAt);

      const blurBefore = color === st.localColor ? st.tabBlurInCurrentTurn : false;
      st.moves.push({
        ply: st.moves.length + 1,
        color,
        san: moveObj.san,
        from: moveObj.from,
        to: moveObj.to,
        moveTimeMs: elapsed,
        tabBlurBeforeMove: blurBefore,
        at: new Date(now).toISOString()
      });

      this._emitTelemetryEvent({
        type: "move",
        ply: st.moves.length,
        color,
        moveTimeMs: elapsed,
        tabBlurBeforeMove: blurBefore
      });
      st.tabBlurInCurrentTurn = false;
      this._emitUpdate();
    }

    recordBlockedCopy() {
      const st = _priv.get(this);
      if (!st.active) return;
      st.copyAttempts++;
      if (st.events.length < 250) {
        st.events.push({
          type: "copy_blocked",
          at: new Date().toISOString(),
          ply: st.moves.length
        });
      }
      this._emitTelemetryEvent({ type: "copy_blocked", ply: st.moves.length });
      this._emitUpdate();
    }

    getLiveMetrics() {
      const st = _priv.get(this);
      const ownMoves = st.moves.filter((m) => m.color === st.localColor);
      const avgMs = ownMoves.length
        ? ownMoves.reduce((acc, m) => acc + m.moveTimeMs, 0) / ownMoves.length
        : 0;

      const tr = window.ChessI18n ? (k, v) => window.ChessI18n.t(k, v) : null;
      let riskLevel = "low";
      let riskLabel = tr ? tr("ac_safe") : "Aman";
      if (st.tabSwitchesOwnTurn >= 5 || st.copyAttempts >= 2) {
        riskLevel = "high";
        riskLabel = tr ? tr("ac_high") : "Curiga Tinggi";
      } else if (st.tabSwitchesOwnTurn >= 2 || st.copyAttempts >= 1) {
        riskLevel = "warn";
        riskLabel = tr ? tr("ac_warn") : "Perlu Tinjauan";
      }

      return Object.freeze({
        tabSwitches: st.tabSwitchesOwnTurn,
        avgMoveSec: (avgMs / 1000).toFixed(1),
        lockedPgn: st.lockedPgn,
        riskLevel,
        riskLabel
      });
    }

    exportBundle(pgn, extraMeta = {}) {
      const st = _priv.get(this);
      return {
        version: 1,
        meta: {
          ...(st.sessionMeta || {}),
          ...extraMeta,
          exportedAt: new Date().toISOString()
        },
        pgn: pgn || "",
        telemetry: {
          tabSwitches: st.tabSwitches,
          tabSwitchesOwnTurn: st.tabSwitchesOwnTurn,
          copyAttempts: st.copyAttempts,
          moves: st.moves.map((m) => ({ ...m })),
          events: st.events.map((e) => ({ ...e }))
        }
      };
    }

    async computePgnHash(pgn) {
      const text = String(pgn || "");
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (ethers && typeof ethers.id === "function") {
        return ethers.id(text);
      }
      if (window.crypto && crypto.subtle) {
        const bytes = new TextEncoder().encode(text);
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        return "0x" + hex;
      }
      return "0x" + "0".repeat(64);
    }

    analyzeBundle(input) {
      let data = input;
      if (typeof input === "string") {
        try {
          data = JSON.parse(input);
        } catch (_) {
          data = { pgn: input, telemetry: { moves: [], tabSwitchesOwnTurn: 0, copyAttempts: 0 } };
        }
      }
      if (!data || typeof data !== "object") data = {};

      const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
      const pgn = data.pgn || "";
      let pgnValid = false;
      let totalPlies = 0;

      if (Chess && String(pgn).trim()) {
        try {
          const checker = new Chess();
          checker.loadPgn(pgn);
          totalPlies = checker.history().length;
          pgnValid = totalPlies > 0;
        } catch (_) {
          pgnValid = false;
        }
      }

      const tel = data.telemetry && typeof data.telemetry === "object" ? data.telemetry : {};
      const moves = Array.isArray(tel.moves) ? tel.moves.slice(0, 600) : [];
      const rawTabOwn = Number(tel.tabSwitchesOwnTurn);
      const tabOwn = Number.isFinite(rawTabOwn) && rawTabOwn > 0 ? Math.floor(rawTabOwn) : 0;
      const rawCopyTries = Number(tel.copyAttempts);
      const copyTries = Number.isFinite(rawCopyTries) && rawCopyTries > 0 ? Math.floor(rawCopyTries) : 0;

      const times = moves
        .map((m) => Number(m && m.moveTimeMs))
        .filter((t) => Number.isFinite(t) && t > 0 && t <= 3600000);
      const avgMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
      const variance = times.length
        ? times.reduce((a, b) => a + Math.pow(b - avgMs, 2), 0) / times.length
        : 0;
      const stdDevMs = Math.sqrt(variance);
      const blurBeforeMoves = moves.filter((m) => Boolean(m && m.tabBlurBeforeMove)).length;
      const sub300ms = times.filter((t) => t < 300).length;

      const tr = window.ChessI18n ? (k, v) => window.ChessI18n.t(k, v) : null;
      const flags = [];
      let score = 0;

      if (pgnValid && totalPlies >= 8 && times.length < Math.floor(totalPlies * 0.5)) {
        score += 30;
        flags.push(
          tr
            ? tr("audit_flag_missing", { logged: times.length, total: totalPlies })
            : `Telemetri langkah tidak lengkap (${times.length}/${totalPlies} ply) — indikasi log telemetri dimodifikasi/dihapus.`
        );
      }
      if (tabOwn >= 3) {
        score += 35;
        flags.push(
          tr ? tr("audit_flag_tabs", { n: tabOwn }) : `Sering pindah tab saat giliran sendiri (${tabOwn}x).`
        );
      }
      if (blurBeforeMoves >= 2) {
        score += 30;
        flags.push(
          tr ? tr("audit_flag_blur", { n: blurBeforeMoves }) : `Terdeteksi ${blurBeforeMoves} langkah dilakukan tepat setelah pindah tab.`
        );
      }
      if (times.length >= 12 && avgMs > 1800 && stdDevMs < 650) {
        score += 25;
        flags.push(
          tr
            ? tr("audit_flag_uniform", {
                avg: (avgMs / 1000).toFixed(1),
                std: (stdDevMs / 1000).toFixed(2)
              })
            : `Pola waktu berpikir sangat seragam (rata-rata ${(avgMs / 1000).toFixed(1)}s, stdDev ${(stdDevMs / 1000).toFixed(2)}s) — indikasi copy-engine atau bot.`
        );
      }
      if (times.length >= 10 && sub300ms / times.length > 0.45) {
        score += 20;
        flags.push(
          tr
            ? tr("audit_flag_fast", { fast: sub300ms, total: times.length })
            : `Banyak langkah ultra-cepat <0.3s (${sub300ms}/${times.length}) — cek kemungkinan skrip otomatis.`
        );
      }
      if (copyTries > 0) {
        score += 15;
        flags.push(
          tr ? tr("audit_flag_copy", { n: copyTries }) : `Percobaan menyalin FEN/PGN saat dikunci (${copyTries}x).`
        );
      }

      let verdict = tr ? tr("audit_verdict_safe") : "Aman (Normal)";
      if (score >= 60) verdict = tr ? tr("audit_verdict_high") : "Risiko Tinggi (Disarankan Audit Stockfish / Hold Hadiah)";
      else if (score >= 25) verdict = tr ? tr("audit_verdict_warn") : "Perlu Tinjauan Panitia";

      return {
        pgnValid,
        totalPlies,
        loggedMoves: moves.length,
        tabOwn,
        blurBeforeMoves,
        avgMoveSec: (avgMs / 1000).toFixed(2),
        stdDevSec: (stdDevMs / 1000).toFixed(2),
        riskScore: Math.min(100, score),
        verdict,
        flags
      };
    }

    _emitTelemetryEvent(evt) {
      const st = _priv.get(this);
      if (st.active && typeof st.onTelemetryEvent === "function") {
        st.onTelemetryEvent(evt);
      }
    }

    _emitUpdate() {
      const st = _priv.get(this);
      if (typeof st.onUpdate === "function") {
        st.onUpdate(this.getLiveMetrics());
      }
    }
  }

  Object.freeze(AntiCheatMonitor.prototype);
  const monitor = new AntiCheatMonitor();
  Object.defineProperty(window, "AntiCheat", {
    value: Object.freeze(monitor),
    writable: false,
    configurable: false
  });
})();
