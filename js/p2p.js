(function () {
  const RATE_WINDOW_MS = 2000;
  const RATE_MAX_MSGS = 28;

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
        const uid = String((ctx && ctx.userId) || data.clientId || "").slice(0, 64);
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

      this.room.onUserJoin(({ userId }) => {
        sendMyHello(userId);
        if (this.handlers.onJoin) this.handlers.onJoin(userId);
      });

      this.room.onUserLeave(({ userId }) => {
        this.peers.delete(userId);
        this.rateBuckets.delete(userId);
        if (this.handlers.onLeave) this.handlers.onLeave(userId);
      });

      this._helloTimer = setTimeout(() => sendMyHello(), 350);
      return this.roomCode;
    }

    _sendAction(name, payload) {
      const action = this.actions[name];
      if (action) return action.send(payload).catch(() => {});
    }

    sendMove(payload) {
      return this._sendAction("move", payload);
    }

    sendControl(payload) {
      return this._sendAction("control", payload);
    }

    sendChat(payload) {
      return this._sendAction("chat", payload);
    }

    sendSignature(payload) {
      return this._sendAction("sig", payload);
    }

    leave() {
      clearTimeout(this._helloTimer);
      this._helloTimer = 0;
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
