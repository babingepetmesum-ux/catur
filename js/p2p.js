(function () {
  const RATE_WINDOW_MS = 2000;
  const RATE_MAX_MSGS = 28;
  const LOBBY_ROOM_PREFIX = "__mysatpam_public_lobby_v1";
  const LOBBY_APP_ID = "shidochess-p2p-arena-v1";
  const LOBBY_TTL_MS = 22000;
  const MAX_LOBBY_ENTRIES = 60;
  const VALID_LOBBY_TC = new Set(["0|0", "180|2", "300|0", "600|0"]);

  class P2PManager {
    constructor() {
      this.room = null;
      this.roomCode = null;
      this.clientId = this._generateClientId();
      this.displayName = "Pemain";
      this.peers = new Map();
      this.rateBuckets = new Map();
      this.actions = {};
      this.handlers = {};
      this.isHost = false;
      this.lastStateProvider = null;
      this._authPayload = null;
      this._helloTimer = 0;

      // Public matchmaking lobby state (sharded channels 1..5 to avoid mesh overload)
      this.lobbyChannel = 1;
      this.lobbyRoom = null;
      this.lobbyActions = {};
      this.lobbyEntries = new Map();
      this.lobbyCallbacks = [];
      this.lobbyAnnounceData = null;
      this._lobbyBeatTimer = 0;
      this._lobbyPruneTimer = 0;
      this._lobbyEmitTimer = 0;
      this._helloRetryTimer = 0;
      this.lobbyRateBuckets = new Map();
    }

    _getLobbyTopic() {
      return this.lobbyChannel === 1
        ? `${LOBBY_ROOM_PREFIX}__`
        : `${LOBBY_ROOM_PREFIX}_ch${this.lobbyChannel}__`;
    }

    _generateClientId() {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return "p-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }

    buildRoomAuthMessage(roomCode, clientId, walletAddress, ts) {
      return `MySatpam P2P Room Auth\nRoom: ${roomCode}\nClient: ${clientId}\nWallet: ${String(walletAddress || "").toLowerCase()}\nTs: ${ts}`;
    }

    _allowPeerMessage(peerId) {
      if (!peerId) return false;
      const now = Date.now();
      let bucket = this.rateBuckets.get(peerId);
      if (!bucket || now - bucket.windowStart > RATE_WINDOW_MS) {
        bucket = { windowStart: now, count: 1 };
        this.rateBuckets.set(peerId, bucket);
        return true;
      }
      bucket.count++;
      return bucket.count <= RATE_MAX_MSGS;
    }

    setHandlers(handlers) {
      this.handlers = handlers || {};
    }

    setStateProvider(fn) {
      this.lastStateProvider = fn;
    }

    async join(roomCode, options = {}) {
      this.leave();

      const loadTrystero = window.ShidoLibs && window.ShidoLibs.loadTrystero;
      if (!loadTrystero) {
        throw new Error("Trystero P2P loader is not ready.");
      }

      const cleanCode = String(roomCode || "").trim().slice(0, 48);
      if (!cleanCode) {
        throw new Error("Invalid P2P room code.");
      }

      const resolveWallet = () =>
        typeof options.getWalletAddress === "function"
          ? options.getWalletAddress()
          : options.walletAddress || null;

      let authProof = null;
      if (typeof options.signAuth === "function") {
        const wallet = resolveWallet();
        if (wallet) {
          const ts = Date.now();
          const msg = this.buildRoomAuthMessage(cleanCode, this.clientId, wallet, ts);
          const signature = await options.signAuth(msg);
          authProof = { walletSig: signature, authTs: ts, authRoom: cleanCode };
        }
      }

      const joinRoom = await loadTrystero();
      this.roomCode = cleanCode;
      this.displayName = String(options.displayName || "Pemain").trim().slice(0, 24) || "Pemain";
      this.isHost = Boolean(options.isHost);
      this._authPayload = authProof;

      const appId = options.appId || "shidochess-p2p-arena-v1";
      this.room = joinRoom({ appId }, this.roomCode);

      const hello = this.room.makeAction("hello");
      const move = this.room.makeAction("move");
      const control = this.room.makeAction("control");
      const chat = this.room.makeAction("chat");
      const sig = this.room.makeAction("sig");
      this.actions = { hello, move, control, chat, sig };

      const resolveProfile = () =>
        typeof options.getProfile === "function" ? options.getProfile() : null;

      const sendMyHello = (targetPeer) => {
        const snapshot = this.lastStateProvider ? this.lastStateProvider() : {};
        const prof = resolveProfile();
        const payload = {
          clientId: this.clientId,
          displayName: prof && prof.name ? String(prof.name).slice(0, 24) : this.displayName,
          walletAddress: resolveWallet(),
          isHost: this.isHost,
          ...(this._authPayload || {}),
          ...snapshot
        };
        if (targetPeer) {
          hello.send(payload, { target: targetPeer }).catch(() => {});
        } else {
          hello.send(payload).catch(() => {});
        }
      };

      const wrapListener = (handlerName, storePeer = false) => (data, ctx) => {
        if (!data || typeof data !== "object" || Array.isArray(data)) return;
        const uid = String((ctx && (ctx.peerId || ctx.userId)) || data.clientId || "").slice(0, 64);
        if (!this._allowPeerMessage(uid)) return;
        if (storePeer) this.peers.set(uid, data);
        const fn = this.handlers[handlerName];
        if (typeof fn === "function") fn(data, uid);
      };

      hello.onMessage(wrapListener("onPeerHello", true));
      move.onMessage(wrapListener("onMove"));
      control.onMessage(wrapListener("onControl"));
      chat.onMessage(wrapListener("onChat"));
      sig.onMessage(wrapListener("onSignature"));

      this.room.onUserJoin(({ peerId, userId }) => {
        const target = peerId || userId;
        sendMyHello(target);
        if (this.handlers.onJoin) this.handlers.onJoin(target);
      });

      this.room.onUserLeave(({ peerId, userId }) => {
        const uid = peerId || userId;
        this.peers.delete(uid);
        this.rateBuckets.delete(uid);
        if (this.handlers.onLeave) this.handlers.onLeave(uid);
      });

      this._helloTimer = setTimeout(() => sendMyHello(), 350);
      this._helloRetryTimer = setTimeout(() => {
        if (this.room && this.peers.size === 0) sendMyHello();
      }, 1500);
      return this.roomCode;
    }

    _allowLobbyMsg(uid) {
      if (!uid) return false;
      const now = Date.now();
      let b = this.lobbyRateBuckets.get(uid);
      if (!b || now - b.windowStart > 2000) {
        this.lobbyRateBuckets.set(uid, { windowStart: now, count: 1 });
        return true;
      }
      b.count++;
      return b.count <= 20;
    }

    _emitLobbyChange(immediate = false) {
      const dispatch = () => {
        this._lobbyEmitTimer = 0;
        const list = this.getLobbyRooms();
        this.lobbyCallbacks.forEach((cb) => {
          try { cb(list); } catch (_) {}
        });
      };
      if (immediate) {
        clearTimeout(this._lobbyEmitTimer);
        dispatch();
        return;
      }
      if (this._lobbyEmitTimer) return;
      this._lobbyEmitTimer = setTimeout(dispatch, 180);
    }

    _pruneLobbyExpired() {
      const now = Date.now();
      let changed = false;
      for (const [k, item] of this.lobbyEntries.entries()) {
        if (item.isSelf) continue;
        if (now - (item.receivedAt || 0) > LOBBY_TTL_MS) {
          this.lobbyEntries.delete(k);
          changed = true;
        }
      }
      if (changed) this._emitLobbyChange();
    }

    async joinLobby(onUpdate) {
      if (typeof onUpdate === "function" && !this.lobbyCallbacks.includes(onUpdate)) {
        this.lobbyCallbacks.push(onUpdate);
      }
      if (this.lobbyRoom) {
        this._emitLobbyChange();
        return;
      }
      const loadTrystero = window.ShidoLibs && window.ShidoLibs.loadTrystero;
      if (!loadTrystero) return;

      const joinRoom = await loadTrystero();
      this.lobbyRoom = joinRoom({ appId: LOBBY_APP_ID }, this._getLobbyTopic());
      const announce = this.lobbyRoom.makeAction("announce");
      const close = this.lobbyRoom.makeAction("close");
      this.lobbyActions = { announce, close };

      announce.onMessage((data, ctx) => {
        if (!data || typeof data !== "object" || Array.isArray(data)) return;
        const uid = String((ctx && (ctx.peerId || ctx.userId)) || data.clientId || "").slice(0, 64);
        if (!this._allowLobbyMsg(uid)) return;
        const roomCode = String(data.roomCode || "").trim();
        if (!/^[a-zA-Z0-9_-]{1,24}$/.test(roomCode)) return;
        const clientId = String(data.clientId || "").slice(0, 64);
        if (!clientId || clientId === this.clientId) return;
        if (!this.lobbyEntries.has(uid) && this.lobbyEntries.size >= MAX_LOBBY_ENTRIES) {
          this._pruneLobbyExpired();
          if (this.lobbyEntries.size >= MAX_LOBBY_ENTRIES) return;
        }
        const timeControl = VALID_LOBBY_TC.has(data.timeControl) ? data.timeControl : "300|0";
        const displayName =
          String(data.displayName || "Pemain").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 20) ||
          "Pemain";
        const opponentName =
          String(data.opponentName || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 20);
        const playerCount = Number(data.playerCount) === 2 ? 2 : 1;

        this.lobbyEntries.set(uid, {
          userId: uid,
          clientId,
          roomCode,
          displayName,
          opponentName,
          playerCount,
          maxPlayers: 2,
          timeControl,
          receivedAt: Date.now(),
          isSelf: false
        });
        this._emitLobbyChange(false);
      });

      close.onMessage((data, ctx) => {
        const uid = String((ctx && (ctx.peerId || ctx.userId)) || (data && data.clientId) || "").slice(0, 64);
        if (uid && this.lobbyEntries.delete(uid)) {
          this._emitLobbyChange();
        }
      });

      this.lobbyRoom.onUserJoin(({ peerId, userId }) => {
        const target = peerId || userId;
        if (this.lobbyAnnounceData && this.lobbyActions.announce) {
          this.lobbyActions.announce
            .send({ ...this.lobbyAnnounceData, ts: Date.now() }, target ? { target } : undefined)
            .catch(() => {});
        }
      });

      this.lobbyRoom.onUserLeave(({ peerId, userId }) => {
        const uid = peerId || userId;
        this.lobbyRateBuckets.delete(uid);
        if (this.lobbyEntries.delete(uid)) {
          this._emitLobbyChange();
        }
      });

      if (!this._lobbyPruneTimer) {
        this._lobbyPruneTimer = setInterval(() => this._pruneLobbyExpired(), 4000);
      }
      this._emitLobbyChange();
    }

    async announceLobbyHost({
      roomCode,
      displayName,
      opponentName = "",
      playerCount = 1,
      timeControl
    }) {
      const cleanCode = String(roomCode || "").trim();
      if (!/^[a-zA-Z0-9_-]{1,24}$/.test(cleanCode)) return;
      const tc = VALID_LOBBY_TC.has(timeControl) ? timeControl : "300|0";
      const cleanName =
        String(displayName || "Pemain").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 20) ||
        "Pemain";
      const cleanOpp =
        String(opponentName || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 20);
      const count = Number(playerCount) === 2 ? 2 : 1;

      await this.joinLobby();
      this.lobbyAnnounceData = {
        clientId: this.clientId,
        roomCode: cleanCode,
        displayName: cleanName,
        opponentName: cleanOpp,
        playerCount: count,
        maxPlayers: 2,
        timeControl: tc
      };
      this.lobbyEntries.set("__self__", {
        userId: "__self__",
        clientId: this.clientId,
        roomCode: cleanCode,
        displayName: cleanName,
        opponentName: cleanOpp,
        playerCount: count,
        maxPlayers: 2,
        timeControl: tc,
        receivedAt: Date.now(),
        isSelf: true
      });
      this._emitLobbyChange();

      const pushBeat = () => {
        if (!this.lobbyAnnounceData || !this.lobbyActions.announce) return;
        this.lobbyActions.announce
          .send({ ...this.lobbyAnnounceData, ts: Date.now() })
          .catch(() => {});
      };
      pushBeat();
      clearInterval(this._lobbyBeatTimer);
      this._lobbyBeatTimer = setInterval(pushBeat, count === 2 ? 8500 : 4000);
    }

    async setLobbyChannel(ch) {
      const next = Math.max(1, Math.min(5, Math.round(Number(ch) || 1)));
      if (next === this.lobbyChannel && this.lobbyRoom) return next;
      const savedAnnounce = this.lobbyAnnounceData ? { ...this.lobbyAnnounceData } : null;
      this.stopLobbyAnnounce();
      if (this.lobbyRoom && typeof this.lobbyRoom.leave === "function") {
        try {
          Promise.resolve(this.lobbyRoom.leave()).catch(() => {});
        } catch (_) {}
      }
      this.lobbyRoom = null;
      this.lobbyActions = {};
      this.lobbyEntries.clear();
      this.lobbyRateBuckets.clear();
      this.lobbyChannel = next;
      this._emitLobbyChange(true);
      await this.joinLobby();
      if (savedAnnounce) {
        await this.announceLobbyHost(savedAnnounce);
      }
      return this.lobbyChannel;
    }

    stopLobbyAnnounce() {
      clearInterval(this._lobbyBeatTimer);
      this._lobbyBeatTimer = 0;
      const hadSelf = Boolean(this.lobbyAnnounceData);
      const oldRoom = this.lobbyAnnounceData ? this.lobbyAnnounceData.roomCode : null;
      this.lobbyAnnounceData = null;
      this.lobbyEntries.delete("__self__");
      if (hadSelf && this.lobbyActions.close) {
        this.lobbyActions.close
          .send({ clientId: this.clientId, roomCode: oldRoom })
          .catch(() => {});
      }
      this._emitLobbyChange(true);
    }

    getLobbyRooms() {
      this._pruneLobbyExpired();
      const arr = Array.from(this.lobbyEntries.values());
      const slotNum = (c) => {
        const m = /^room-(\d+)$/i.exec(String(c || ""));
        return m ? Number(m[1]) : 999999;
      };
      arr.sort((a, b) => {
        if ((a.playerCount || 1) !== (b.playerCount || 1)) {
          return (a.playerCount || 1) - (b.playerCount || 1);
        }
        const sa = slotNum(a.roomCode);
        const sb = slotNum(b.roomCode);
        if (sa !== sb) return sa - sb;
        return (b.receivedAt || 0) - (a.receivedAt || 0);
      });
      return arr;
    }

    _sendAction(name, payload, targetPeer = null) {
      const action = this.actions[name];
      if (!action) return;
      return (targetPeer ? action.send(payload, { target: targetPeer }) : action.send(payload)).catch(() => {});
    }

    sendMove(payload) {
      return this._sendAction("move", payload);
    }

    sendControl(payload, targetPeer = null) {
      return this._sendAction("control", payload, targetPeer);
    }

    sendChat(payload) {
      return this._sendAction("chat", payload);
    }

    sendSignature(payload) {
      return this._sendAction("sig", payload);
    }

    leave() {
      clearTimeout(this._helloTimer);
      clearTimeout(this._helloRetryTimer);
      this._helloTimer = 0;
      this._helloRetryTimer = 0;
      this.stopLobbyAnnounce();
      if (this.room && typeof this.room.leave === "function") {
        try {
          Promise.resolve(this.room.leave()).catch(() => {});
        } catch (_) {}
      }
      this.room = null;
      this.roomCode = null;
      this._authPayload = null;
      this.actions = {};
      this.peers.clear();
      this.rateBuckets.clear();
    }
  }

  window.ChessP2P = new P2PManager();
})();
