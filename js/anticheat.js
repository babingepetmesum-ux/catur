(function () {
  class AntiCheatMonitor {
    constructor() {
      this.active = false;
      this.lockedPgn = false;
      this.localColor = "w";
      this.currentTurn = "w";
      this.turnStartedAt = Date.now();
      this.tabBlurInCurrentTurn = false;
      this.lastBlurTimestamp = 0;

      this.sessionMeta = null;
      this.moves = [];
      this.tabSwitches = 0;
      this.tabSwitchesOwnTurn = 0;
      this.copyAttempts = 0;
      this.events = [];
      this.onUpdate = null;
      this.onTelemetryEvent = null;

      this._bindListeners();
    }

    _bindListeners() {
      const recordBlur = (source) => {
        if (!this.active) return;
        const now = Date.now();
        // Prevent double-counting visibilitychange + window.blur within 450ms
        if (now - this.lastBlurTimestamp < 450) return;
        this.lastBlurTimestamp = now;

        this.tabSwitches++;
        const isOwnTurn = this.currentTurn === this.localColor;
        if (isOwnTurn) {
          this.tabSwitchesOwnTurn++;
          this.tabBlurInCurrentTurn = true;
        }
        if (this.events.length < 250) {
          this.events.push({
            type: source,
            at: new Date().toISOString(),
            ownTurn: isOwnTurn,
            ply: this.moves.length
          });
        }
        this._emitTelemetryEvent({ type: source, ownTurn: isOwnTurn, ply: this.moves.length });
        this._emitUpdate();
      };

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) recordBlur("tab_hidden");
      });

      window.addEventListener("blur", () => {
        recordBlur("window_blur");
      });
    }

    startSession(meta = {}) {
      this.active = true;
      this.lockedPgn = Boolean(meta.lockPgn);
      this.localColor = meta.localColor || "w";
      this.currentTurn = "w";
      this.sessionMeta = {
        tournamentId: meta.tournamentId || null,
        matchId: meta.matchId || null,
        mode: meta.mode || "tournament",
        timeControl: meta.timeControl || "180|2",
        startedAt: new Date().toISOString()
      };
      this.resetTelemetry();
    }

    stopSession() {
      this.active = false;
      this.lockedPgn = false;
      this._emitUpdate();
    }

    resetTelemetry() {
      this.turnStartedAt = Date.now();
      this.tabBlurInCurrentTurn = false;
      this.moves = [];
      this.tabSwitches = 0;
      this.tabSwitchesOwnTurn = 0;
      this.copyAttempts = 0;
      this.events = [];
      this._emitUpdate();
    }

    markTurnStart(turnColor) {
      this.currentTurn = turnColor;
      this.turnStartedAt = Date.now();
      this.tabBlurInCurrentTurn = false;
    }

    recordMove(moveObj, color, explicitTimeMs) {
      if (!this.active) return;
      if (!moveObj || this.moves.length >= 600) return;
      const now = Date.now();
      const elapsed =
        typeof explicitTimeMs === "number" && Number.isFinite(explicitTimeMs)
          ? Math.max(0, Math.min(3600000, explicitTimeMs))
          : Math.max(0, now - this.turnStartedAt);

      this.moves.push({
        ply: this.moves.length + 1,
        color,
        san: moveObj.san,
        from: moveObj.from,
        to: moveObj.to,
        moveTimeMs: elapsed,
        tabBlurBeforeMove: color === this.localColor ? this.tabBlurInCurrentTurn : false,
        at: new Date(now).toISOString()
      });

      this._emitTelemetryEvent({
        type: "move",
        ply: this.moves.length,
        color,
        moveTimeMs: elapsed,
        tabBlurBeforeMove: color === this.localColor ? this.tabBlurInCurrentTurn : false
      });
      this.tabBlurInCurrentTurn = false;
      this._emitUpdate();
    }

    recordBlockedCopy() {
      if (!this.active) return;
      this.copyAttempts++;
      if (this.events.length < 250) {
        this.events.push({
          type: "copy_blocked",
          at: new Date().toISOString(),
          ply: this.moves.length
        });
      }
      this._emitTelemetryEvent({ type: "copy_blocked", ply: this.moves.length });
      this._emitUpdate();
    }

    getLiveMetrics() {
      const ownMoves = this.moves.filter((m) => m.color === this.localColor);
      const avgMs = ownMoves.length
        ? ownMoves.reduce((acc, m) => acc + m.moveTimeMs, 0) / ownMoves.length
        : 0;

      const tr = window.ChessI18n ? (k, v) => window.ChessI18n.t(k, v) : null;
      let riskLevel = "low";
      let riskLabel = tr ? tr("ac_safe") : "Aman";
      if (this.tabSwitchesOwnTurn >= 5 || this.copyAttempts >= 2) {
        riskLevel = "high";
        riskLabel = tr ? tr("ac_high") : "Curiga Tinggi";
      } else if (this.tabSwitchesOwnTurn >= 2 || this.copyAttempts >= 1) {
        riskLevel = "warn";
        riskLabel = tr ? tr("ac_warn") : "Perlu Tinjauan";
      }

      return {
        tabSwitches: this.tabSwitchesOwnTurn,
        avgMoveSec: (avgMs / 1000).toFixed(1),
        lockedPgn: this.lockedPgn,
        riskLevel,
        riskLabel
      };
    }

    exportBundle(pgn, extraMeta = {}) {
      return {
        version: 1,
        meta: {
          ...(this.sessionMeta || {}),
          ...extraMeta,
          exportedAt: new Date().toISOString()
        },
        pgn: pgn || "",
        telemetry: {
          tabSwitches: this.tabSwitches,
          tabSwitchesOwnTurn: this.tabSwitchesOwnTurn,
          copyAttempts: this.copyAttempts,
          moves: this.moves,
          events: this.events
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
          // Allow raw PGN paste as fallback
          data = { pgn: input, telemetry: { moves: [], tabSwitchesOwnTurn: 0, copyAttempts: 0 } };
        }
      }
      if (!data || typeof data !== "object") {
        data = {};
      }

      const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
      const pgn = data.pgn || "";
      let pgnValid = false;
      let totalPlies = 0;

      if (Chess && pgn.trim()) {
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
          tr
            ? tr("audit_flag_tabs", { n: tabOwn })
            : `Sering pindah tab saat giliran sendiri (${tabOwn}x).`
        );
      }
      if (blurBeforeMoves >= 2) {
        score += 30;
        flags.push(
          tr
            ? tr("audit_flag_blur", { n: blurBeforeMoves })
            : `Terdeteksi ${blurBeforeMoves} langkah dilakukan tepat setelah pindah tab.`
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
          tr
            ? tr("audit_flag_copy", { n: copyTries })
            : `Percobaan menyalin FEN/PGN saat dikunci (${copyTries}x).`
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
      if (this.active && typeof this.onTelemetryEvent === "function") {
        this.onTelemetryEvent(evt);
      }
    }

    _emitUpdate() {
      if (typeof this.onUpdate === "function") {
        this.onUpdate(this.getLiveMetrics());
      }
    }
  }

  window.AntiCheat = new AntiCheatMonitor();
})();
