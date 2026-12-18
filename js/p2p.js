(function () {
  class P2PManager {
    constructor() {
      this.room = null;
      this.roomCode = null;
      this.clientId = this._generateClientId();
      this.displayName = "Pemain";
      this.peers = new Map();
      this.actions = {};
      this.handlers = {};
      this.isHost = false;
      this.lastStateProvider = null;
      this._helloTimer = 0;
    }

    _generateClientId() {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return "p-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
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
        throw new Error("Trystero P2P loader belum siap.");
      }

      const joinRoom = await loadTrystero();
      this.roomCode = String(roomCode).trim();
      this.displayName = options.displayName || "Pemain";
      this.isHost = Boolean(options.isHost);

      const appId = options.appId || "shidochess-p2p-arena-v1";
      this.room = joinRoom({ appId }, this.roomCode);

      const hello = this.room.makeAction("hello");
      const move = this.room.makeAction("move");
      const control = this.room.makeAction("control");
      const chat = this.room.makeAction("chat");
      const sig = this.room.makeAction("sig");

      this.actions = { hello, move, control, chat, sig };

      const sendMyHello = (targetPeer) => {
        const snapshot = this.lastStateProvider ? this.lastStateProvider() : {};
        const payload = {
          clientId: this.clientId,
          displayName: this.displayName,
          walletAddress: options.walletAddress || null,
          isHost: this.isHost,
          ...snapshot
        };
        if (targetPeer) {
          hello.send(payload, { target: targetPeer }).catch(() => {});
        } else {
          hello.send(payload).catch(() => {});
        }
      };

      hello.onMessage((data, ctx) => {
        const uid = (ctx && ctx.userId) || data.clientId;
        this.peers.set(uid, data);
        if (this.handlers.onPeerHello) this.handlers.onPeerHello(data, uid);
      });

      move.onMessage((data, ctx) => {
        if (this.handlers.onMove) this.handlers.onMove(data, ctx);
      });

      control.onMessage((data, ctx) => {
        if (this.handlers.onControl) this.handlers.onControl(data, ctx);
      });

      chat.onMessage((data, ctx) => {
        if (this.handlers.onChat) this.handlers.onChat(data, ctx);
      });

      sig.onMessage((data, ctx) => {
        if (this.handlers.onSignature) this.handlers.onSignature(data, ctx);
      });

      this.room.onUserJoin(({ userId }) => {
        sendMyHello(userId);
        if (this.handlers.onJoin) this.handlers.onJoin(userId);
      });

      this.room.onUserLeave(({ userId }) => {
        this.peers.delete(userId);
        if (this.handlers.onLeave) this.handlers.onLeave(userId);
      });

      // Broadcast initial hello once connected to relays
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
      this.actions = {};
      this.peers.clear();
    }
  }

  window.ChessP2P = new P2PManager();
})();
