(function () {
  const SHIDO_MAINNET = {
    key: "mainnet",
    chainId: 9008,
    chainIdHex: "0x2330",
    name: "Shido Network",
    rpcUrls: ["https://evm.shidoscan.net"],
    symbol: "SHIDO",
    decimals: 18,
    explorer: "https://shidoscan.com"
  };

  // Kontrak V1 lama (fallback bila V2 kosong)
  const CONTRACT_V1_ADDRESS = "0x9Adb57EFb164c769Ff7Fa0f48AC9d88d225263A4";
  // Kontrak V2 ShidoChessTournamentV2 aktif di Shido Mainnet (9008)
  const CONTRACT_V2_ADDRESS = "0x62873cF52101c3C3B378c31beBa5540C48795cEb";

  const STORAGE_AUTOCONNECT_KEY = "mysatpam_wallet_autoconnect_v1";
  const STORAGE_WATCH_ADDR_KEY = "mysatpam_watch_wallet_v1";
  const STORAGE_V2_CONTRACT_KEY = "mysatpam_v2_contract_v1";
  const STORAGE_SERVER_URL_KEY = "mysatpam_tourney_server_v1";

  const BASE_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function tournaments(uint256) view returns (uint256 id, address creator, address arbiter, string title, uint256 entryFee, uint256 prizePool, uint8 maxPlayers, uint8 winnerCount, uint256 auditWindowSeconds)",
    "function tournamentStates(uint256) view returns (uint256 createdAt, uint256 finishedAt, uint8 status, address firstPlace, address secondPlace, bool firstClaimed, bool secondClaimed, bool disputed, bool isDraw)",
    "function getRequiredDisputeBond(uint256 tournamentId) view returns (uint256)",
    "function getTournamentPlayers(uint256 tournamentId) view returns (address[])",
    "function refunded(uint256 tournamentId, address player) view returns (bool)",
    "function hasDisputed(uint256 tournamentId, address player) view returns (bool)",
    "function pendingBondRefunds(uint256 tournamentId, address player) view returns (uint256)",
    "function joinTournament(uint256 tournamentId) payable",
    "function cancelTournament(uint256 tournamentId)",
    "function expireStalledTournament(uint256 tournamentId)",
    "function claimRefund(uint256 tournamentId)",
    "function claimSponsorRefund(uint256 tournamentId)",
    "function claimDisputeBondRefund(uint256 tournamentId)",
    "function submitMatchResultDualSig((uint256 tournamentId, uint256 matchId, address playerWhite, address playerBlack, address winner, bytes32 pgnHash, uint256 deadline) proof, bytes sigWhite, bytes sigBlack)",
    "function submitMatchResultArbiter(uint256 tournamentId, uint256 matchId, address playerWhite, address playerBlack, address winner, bytes32 pgnHash)",
    "function disputeTournament(uint256 tournamentId, string reason) payable",
    "function resolveDispute(uint256 tournamentId, address newFirstPlace, address newSecondPlace, bool isDraw, bool upheld)",
    "function claimPrize(uint256 tournamentId)"
  ];

  const CONTRACT_V1_ABI = [
    ...BASE_ABI,
    "function tournamentExtras(uint256) view returns (uint256 sponsorPool, uint256 activatedAt, uint256 disputedAt, address disputeReporter, uint256 disputeBondHeld, bool sponsorRefunded, uint256 settledMatchCount)",
    "function createTournament(string title, uint256 entryFee, uint8 maxPlayers, uint8 winnerCount, uint256 auditWindowSeconds, address arbiter) payable returns (uint256)",
    "function finalizeTournament(uint256 tournamentId, address firstPlace, address secondPlace)"
  ];

  const CONTRACT_V2_ABI = [
    ...BASE_ABI,
    "function MIN_SPONSOR_AMOUNT() view returns (uint256)",
    "function owner() view returns (address)",
    "function trustedArbiters(address) view returns (bool)",
    "function sponsorContributions(uint256 tournamentId, address donor) view returns (uint256)",
    "function tournamentExtras(uint256) view returns (uint256 sponsorPool, uint256 activatedAt, uint256 disputedAt, address disputeReporter, uint256 disputeBondHeld, uint256 settledMatchCount)",
    "function tournamentFormats(uint256) view returns (uint8)",
    "function tournamentTimeControls(uint256) view returns (string)",
    "function addSponsorPrize(uint256 tournamentId, string label) payable",
    "function createTournament((string title, uint256 entryFee, uint8 maxPlayers, uint8 winnerCount, uint8 format, string timeControl, uint256 auditWindowSeconds, address arbiter) p) payable returns (uint256)",
    "function startTournamentEarly(uint256 tournamentId)",
    "function finalizeTournament(uint256 tournamentId, address firstPlace, address secondPlace, bool isDraw)",
    "event SponsorAdded(uint256 indexed tournamentId, address indexed donor, uint256 amount, uint256 newPrizePool, string label)"
  ];

  const MATCH_RESULT_TYPES = {
    MatchResult: [
      { name: "tournamentId", type: "uint256" },
      { name: "matchId", type: "uint256" },
      { name: "playerWhite", type: "address" },
      { name: "playerBlack", type: "address" },
      { name: "winner", type: "address" },
      { name: "pgnHash", type: "bytes32" },
      { name: "deadline", type: "uint256" }
    ]
  };

  class ShidoWeb3Manager {
    constructor() {
      this.contractV1Address = CONTRACT_V1_ADDRESS;
      this.contractV2Address = this._loadStoredV2Address();
      this.tournamentServerUrl = this._loadStoredServerUrl();
      this.provider = null;
      this.signer = null;
      this.account = null;
      this.currentChainId = null;
      this.lastBalanceWei = 0n;
      this.isWatchOnly = false;
      this.onWalletChanged = null;
      this._readProvider = null;
      this._manualDisconnected = false;
      this._activeEthereum = null;
      this._needsPermissionPrompt = false;
    }

    _loadStoredV2Address() {
      if (CONTRACT_V2_ADDRESS) return CONTRACT_V2_ADDRESS;
      try {
        const saved = (localStorage.getItem(STORAGE_V2_CONTRACT_KEY) || "").trim();
        if (/^0x[0-9a-fA-F]{40}$/.test(saved)) return saved;
      } catch (_) {}
      return "";
    }

    _loadStoredServerUrl() {
      if (window.MYSATPAM_TOURNAMENT_SERVER) {
        return String(window.MYSATPAM_TOURNAMENT_SERVER).replace(/\/+$/, "");
      }
      if (window.location && window.location.port === "8788") {
        return window.location.origin;
      }
      try {
        return String(localStorage.getItem(STORAGE_SERVER_URL_KEY) || "").trim().replace(/\/+$/, "");
      } catch (_) {
        return "";
      }
    }

    setAdvancedConfig({ contractV2Address, serverUrl }) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      const cleanV2 = String(contractV2Address || "").trim();
      if (cleanV2) {
        if (!ethers || !ethers.isAddress(cleanV2)) {
          throw new Error("Alamat Kontrak V2 tidak valid (harus format 0x... 42 karakter).");
        }
        this.contractV2Address = ethers.getAddress(cleanV2);
        try {
          localStorage.setItem(STORAGE_V2_CONTRACT_KEY, this.contractV2Address);
        } catch (_) {}
      } else {
        this.contractV2Address = CONTRACT_V2_ADDRESS || "";
        try {
          localStorage.removeItem(STORAGE_V2_CONTRACT_KEY);
        } catch (_) {}
      }

      const cleanUrl = String(serverUrl || "").trim().replace(/\/+$/, "");
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        throw new Error("URL Server Turnamen harus diawali http:// atau https://");
      }
      this.tournamentServerUrl = cleanUrl;
      try {
        if (cleanUrl) localStorage.setItem(STORAGE_SERVER_URL_KEY, cleanUrl);
        else localStorage.removeItem(STORAGE_SERVER_URL_KEY);
      } catch (_) {}
    }

    isV2Active() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      return Boolean(ethers && this.contractV2Address && ethers.isAddress(this.contractV2Address));
    }

    get contractAddress() {
      return this.isV2Active() ? this.contractV2Address : this.contractV1Address;
    }

    _getInjectedProviders() {
      const list = [];
      const add = (p) => {
        if (p && typeof p.request === "function" && !list.includes(p)) {
          list.push(p);
        }
      };
      add(this._activeEthereum);
      if (window.ethereum) {
        add(window.ethereum.selectedProvider);
        add(window.ethereum);
        if (Array.isArray(window.ethereum.providers)) {
          window.ethereum.providers.forEach((p) => {
            if (p && p.selectedAddress) add(p);
          });
        }
      }
      return list;
    }

    async _revokeWalletPermissions(providers) {
      const targets = Array.isArray(providers) ? providers : this._getInjectedProviders();
      if (!targets.length) return false;

      let revoked = false;
      for (const prov of targets) {
        try {
          if (typeof prov.request !== "function") continue;
          await Promise.race([
            prov.request({
              method: "wallet_revokePermissions",
              params: [{ eth_accounts: {} }]
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3500))
          ]);
          const remaining = await Promise.race([
            prov.request({ method: "eth_accounts" }),
            new Promise((resolve) => setTimeout(() => resolve([]), 1000))
          ]);
          if (!Array.isArray(remaining) || remaining.length === 0) {
            revoked = true;
          }
        } catch (_) {}
      }
      return revoked;
    }

    getNetwork() {
      return SHIDO_MAINNET;
    }

    hasValidContract() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      return Boolean(ethers && ethers.isAddress(this.contractAddress));
    }

    shortAddress(addr) {
      if (!addr) return "-";
      return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
    }

    isRightChain() {
      return Number(this.currentChainId) === SHIDO_MAINNET.chainId;
    }

    _getReadProvider() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (this.provider && this.isRightChain()) return this.provider;
      if (!this._readProvider) {
        const staticNet = ethers.Network.from(SHIDO_MAINNET.chainId);
        this._readProvider = new ethers.JsonRpcProvider(SHIDO_RPC_URL_SAFE(SHIDO_MAINNET.rpcUrls[0]), staticNet, {
          staticNetwork: staticNet
        });
      }
      return this._readProvider;
    }

    _bindWalletEvents() {
      if (!window.ethereum || this._eventsBound) return;
      this._eventsBound = true;
      if (typeof window.ethereum.on !== "function") return;

      window.ethereum.on("accountsChanged", async (accs) => {
        if (this._manualDisconnected) return;
        const nextAcc = Array.isArray(accs) && accs[0] ? accs[0] : null;
        if (!nextAcc) {
          this.disconnectWallet();
          return;
        }
        this.account = nextAcc;
        await this._refreshSigner();
      });

      window.ethereum.on("chainChanged", async (hexId) => {
        if (this._manualDisconnected) return;
        this.currentChainId =
          typeof hexId === "string" && hexId.startsWith("0x")
            ? parseInt(hexId, 16)
            : Number(hexId);
        const eth = window.ShidoLibs && window.ShidoLibs.ethers;
        if (eth && window.ethereum) {
          this.provider = new eth.BrowserProvider(window.ethereum);
        }
        await this._refreshSigner();
      });
    }

    async connectWallet() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("Library ethers.js belum siap.");
      if (!window.ethereum) {
        throw new Error(
          "Wallet Web3 tidak ditemukan. Di HP/non-kripto, buka lewat DApp Browser di aplikasi Shido Wallet atau gunakan MetaMask di desktop."
        );
      }

      this._manualDisconnected = false;
      this.isWatchOnly = false;
      this._activeEthereum = window.ethereum;

      if (this._needsPermissionPrompt && typeof window.ethereum.request === "function") {
        try {
          await window.ethereum.request({
            method: "wallet_requestPermissions",
            params: [{ eth_accounts: {} }]
          });
        } catch (permErr) {
          const code = permErr && (permErr.code ?? permErr.data?.originalError?.code);
          if (code === 4001) {
            throw new Error("Permintaan koneksi wallet dibatalkan pengguna.");
          }
        }
      }

      this.provider = new ethers.BrowserProvider(window.ethereum);
      await this.provider.send("eth_requestAccounts", []);
      this._needsPermissionPrompt = false;
      this.signer = await this.provider.getSigner();
      this.account = await this.signer.getAddress();
      const net = await this.provider.getNetwork();
      this.currentChainId = Number(net.chainId);
      try {
        localStorage.setItem(STORAGE_AUTOCONNECT_KEY, "1");
        localStorage.removeItem(STORAGE_WATCH_ADDR_KEY);
      } catch (_) {}

      this._bindWalletEvents();
      if (!this.isRightChain()) {
        try {
          await this.switchToShido();
        } catch (_) {}
      }
      if (this.onWalletChanged) this.onWalletChanged();
      return this.account;
    }

    connectWatchAddress(addr) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("Library ethers.js belum siap.");
      const trimmed = String(addr || "").trim();
      if (!ethers.isAddress(trimmed)) {
        throw new Error("Masukkan alamat wallet EVM yang valid (diawali 0x, 42 karakter).");
      }
      this._manualDisconnected = false;
      this.isWatchOnly = true;
      this.provider = null;
      this.signer = null;
      this.account = ethers.getAddress(trimmed);
      this.currentChainId = this.getNetwork().chainId;
      try {
        localStorage.setItem(STORAGE_AUTOCONNECT_KEY, "1");
        localStorage.setItem(STORAGE_WATCH_ADDR_KEY, this.account);
      } catch (_) {}
      if (this.onWalletChanged) this.onWalletChanged();
      return this.account;
    }

    async disconnectWallet() {
      const hadExtension = Boolean(!this.isWatchOnly && window.ethereum);
      const providers = hadExtension ? this._getInjectedProviders() : [];

      this._manualDisconnected = true;
      this.isWatchOnly = false;
      this.account = null;
      this.signer = null;
      this.provider = null;
      this.currentChainId = null;
      this._activeEthereum = null;
      try {
        localStorage.setItem(STORAGE_AUTOCONNECT_KEY, "0");
        localStorage.removeItem(STORAGE_WATCH_ADDR_KEY);
      } catch (_) {}
      if (this.onWalletChanged) this.onWalletChanged();

      if (!hadExtension) {
        this._needsPermissionPrompt = false;
        return { hadExtension: false, walletRevoked: false };
      }

      const walletRevoked = await this._revokeWalletPermissions(providers);
      this._needsPermissionPrompt = !walletRevoked;
      return { hadExtension: true, walletRevoked };
    }

    async tryAutoReconnect() {
      try {
        if (localStorage.getItem(STORAGE_AUTOCONNECT_KEY) !== "1") return null;
        const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
        if (!ethers) return null;
        if (window.ethereum) {
          const accs = await window.ethereum.request({ method: "eth_accounts" });
          if (Array.isArray(accs) && accs[0]) {
            this._manualDisconnected = false;
            this.isWatchOnly = false;
            this._activeEthereum = window.ethereum;
            this.provider = new ethers.BrowserProvider(window.ethereum);
            this.signer = await this.provider.getSigner();
            this.account = await this.signer.getAddress();
            const net = await this.provider.getNetwork();
            this.currentChainId = Number(net.chainId);
            this._bindWalletEvents();
            if (this.onWalletChanged) this.onWalletChanged();
            return this.account;
          }
        }
        const savedWatch = localStorage.getItem(STORAGE_WATCH_ADDR_KEY);
        if (savedWatch && ethers.isAddress(savedWatch)) {
          return this.connectWatchAddress(savedWatch);
        }
        return null;
      } catch (_) {
        return null;
      }
    }

    async getBalanceWei() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers || !this.account || !ethers.isAddress(this.account)) {
        this.lastBalanceWei = 0n;
        return 0n;
      }
      try {
        const prov = this._getReadProvider();
        const wei = await prov.getBalance(this.account);
        this.lastBalanceWei = wei;
        return wei;
      } catch (_) {
        return 0n;
      }
    }

    async checkShidoBalance({ requiredShido = "0", minGasShido = "0.005" } = {}) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers || !this.account) {
        return { ok: false, hasGas: false, balanceWei: 0n, balanceStr: "0", neededStr: String(minGasShido) };
      }
      const wei = await this.getBalanceWei();
      const feeWei = ethers.parseEther(String(requiredShido || "0"));
      const gasWei = ethers.parseEther(String(minGasShido || "0.005"));
      const totalNeedWei = feeWei + gasWei;
      const num = Number(ethers.formatEther(wei));
      const needNum = Number(ethers.formatEther(totalNeedWei));
      const balanceStr = !Number.isFinite(num) || num <= 0 ? "0" : parseFloat(num.toFixed(6)).toString();
      const neededStr = !Number.isFinite(needNum) ? String(minGasShido) : parseFloat(needNum.toFixed(4)).toString();
      return {
        ok: wei >= totalNeedWei,
        hasGas: wei >= gasWei,
        balanceWei: wei,
        balanceStr,
        neededStr
      };
    }

    async hasEnoughGasForClaim(minShido = "0.005") {
      return this.checkShidoBalance({ requiredShido: "0", minGasShido: minShido });
    }

    async syncServerConfig() {
      if (!this.tournamentServerUrl) return null;
      try {
        const res = await fetch(`${this.tournamentServerUrl}/api/config`);
        if (!res.ok) return null;
        const cfg = await res.json();
        if (cfg && cfg.contractV2Address && !this.contractV2Address) {
          this.setAdvancedConfig({
            contractV2Address: cfg.contractV2Address,
            serverUrl: this.tournamentServerUrl
          });
        }
        return cfg;
      } catch (_) {
        return null;
      }
    }

    async getBalance() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers || !this.account || !ethers.isAddress(this.account)) return "0";
      try {
        const wei = await this.getBalanceWei();
        const num = Number(ethers.formatEther(wei));
        if (!Number.isFinite(num) || num <= 0) return "0";
        return num >= 1000
          ? num.toLocaleString("id-ID", { maximumFractionDigits: 2 })
          : parseFloat(num.toFixed(4)).toString();
      } catch (_) {
        return "0";
      }
    }

    async _refreshSigner() {
      if (!this.account || !this.provider) {
        this.signer = null;
      } else {
        try {
          this.signer = await this.provider.getSigner();
          this.account = await this.signer.getAddress();
        } catch (_) {
          this.signer = null;
        }
      }
      if (this.onWalletChanged) this.onWalletChanged();
    }

    async switchToShido() {
      if (!window.ethereum) throw new Error("MetaMask / Wallet tidak terdeteksi.");
      const target = this.getNetwork();
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: target.chainIdHex }]
        });
      } catch (err) {
        const errCode = err && (err.code ?? err.data?.originalError?.code);
        if (errCode === 4902 || String(err?.message || "").includes("Unrecognized chain")) {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: target.chainIdHex,
                chainName: target.name,
                nativeCurrency: {
                  name: target.symbol,
                  symbol: target.symbol,
                  decimals: target.decimals
                },
                rpcUrls: target.rpcUrls,
                blockExplorerUrls: [target.explorer]
              }
            ]
          });
        } else {
          throw err;
        }
      }
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (ethers && window.ethereum) {
        this.provider = new ethers.BrowserProvider(window.ethereum);
        const net = await this.provider.getNetwork();
        this.currentChainId = Number(net.chainId);
        try {
          this.signer = await this.provider.getSigner();
          this.account = await this.signer.getAddress();
        } catch (_) {}
      } else {
        this.currentChainId = target.chainId;
      }
      if (this.onWalletChanged) this.onWalletChanged();
    }

    _getContract(withSigner = false) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("ethers.js belum siap.");
      const addr = this.contractAddress;
      if (!ethers.isAddress(addr)) {
        throw new Error("Alamat kontrak ShidoChessTournament belum valid.");
      }
      const abi = this.isV2Active() ? CONTRACT_V2_ABI : CONTRACT_V1_ABI;
      if (withSigner) {
        if (!this.signer) {
          throw new Error(
            this.isWatchOnly
              ? "Mode Watch-Only tidak dapat menandatangani transaksi. Buka halaman ini dari DApp Browser di dalam aplikasi Shido Wallet / MetaMask."
              : "Hubungkan wallet terlebih dahulu."
          );
        }
        return new ethers.Contract(addr, abi, this.signer);
      }
      return new ethers.Contract(addr, abi, this._getReadProvider());
    }

    async _writeContract() {
      if (!this.isRightChain()) await this.switchToShido();
      return this._getContract(true);
    }

    async _sendTx(buildTx) {
      const contract = await this._writeContract();
      const tx = await buildTx(contract);
      const receipt = await tx.wait();
      return { txHash: receipt.hash };
    }

    _requireValidPlayers(playerWhite, playerBlack, msg) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("Library ethers.js belum siap.");
      if (
        !ethers.isAddress(playerWhite) ||
        !ethers.isAddress(playerBlack) ||
        playerWhite === ethers.ZeroAddress ||
        playerBlack === ethers.ZeroAddress ||
        playerWhite.toLowerCase() === playerBlack.toLowerCase()
      ) {
        throw new Error(msg);
      }
      return ethers;
    }

    _getDomain(ethers) {
      const v2 = this.isV2Active();
      return {
        name: v2 ? "ShidoChessTournamentV2" : "ShidoChessTournament",
        version: v2 ? "2" : "1",
        chainId: this.getNetwork().chainId,
        verifyingContract: ethers.getAddress(this.contractAddress)
      };
    }

    _buildMatchTypedData(ethers, { tournamentId, matchId, playerWhite, playerBlack, winner, pgnHash, deadline }) {
      if (!ethers.isAddress(this.contractAddress)) {
        throw new Error("Alamat kontrak ShidoChessTournament belum valid.");
      }
      if (typeof pgnHash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(pgnHash)) {
        throw new Error("Format hash PGN tidak valid.");
      }
      const validWinner = winner && ethers.isAddress(winner) ? ethers.getAddress(winner) : ethers.ZeroAddress;
      const cleanWhite = ethers.getAddress(playerWhite);
      const cleanBlack = ethers.getAddress(playerBlack);
      if (
        validWinner !== ethers.ZeroAddress &&
        validWinner !== cleanWhite &&
        validWinner !== cleanBlack
      ) {
        throw new Error("Alamat pemenang harus salah satu peserta laga atau 0x0 (Remis).");
      }

      return {
        domain: this._getDomain(ethers),
        types: MATCH_RESULT_TYPES,
        value: {
          tournamentId: BigInt(tournamentId),
          matchId: BigInt(matchId),
          playerWhite: cleanWhite,
          playerBlack: cleanBlack,
          winner: validWinner,
          pgnHash,
          deadline: BigInt(deadline)
        }
      };
    }

    async listTournaments() {
      const ethers = window.ShidoLibs.ethers;
      const contract = this._getContract(false);
      const v2 = this.isV2Active();
      const count = Number(await contract.tournamentCount());
      const start = Math.max(1, count - 15);
      const ids = [];
      for (let i = count; i >= start; i--) ids.push(i);

      const viewer = this.account && ethers.isAddress(this.account) ? this.account : null;

      return Promise.all(
        ids.map(async (id) => {
          const baseCalls = [
            contract.tournaments(id),
            contract.tournamentStates(id),
            contract.tournamentExtras(id),
            contract.getTournamentPlayers(id),
            contract.getRequiredDisputeBond(id)
          ];
          if (v2) {
            baseCalls.push(contract.tournamentFormats(id), contract.tournamentTimeControls(id));
          } else {
            baseCalls.push(Promise.resolve(0), Promise.resolve("180|2"));
          }
          if (viewer) {
            baseCalls.push(
              contract.hasDisputed(id, viewer),
              contract.pendingBondRefunds(id, viewer),
              contract.refunded(id, viewer),
              v2 ? contract.sponsorContributions(id, viewer) : Promise.resolve(0n)
            );
          }

          const [
            t,
            st,
            ex,
            players,
            reqBondWei,
            rawFormat,
            rawTimeControl,
            myHasDisputed,
            myPendingBondWei,
            myRefunded,
            mySponsorWei
          ] = await Promise.all(baseCalls);

          const isCreatorViewer = Boolean(viewer && t.creator.toLowerCase() === viewer.toLowerCase());
          const mySponsorContribution = v2
            ? mySponsorWei
              ? ethers.formatEther(mySponsorWei)
              : "0"
            : isCreatorViewer && !ex.sponsorRefunded
            ? ethers.formatEther(ex.sponsorPool)
            : "0";

          return {
            id: Number(t.id),
            title: t.title,
            entryFee: ethers.formatEther(t.entryFee),
            prizePool: ethers.formatEther(t.prizePool),
            maxPlayers: Number(t.maxPlayers),
            winnerCount: Number(t.winnerCount),
            format: Number(rawFormat || 0),
            timeControl: String(rawTimeControl || "180|2"),
            auditWindowSeconds: Number(t.auditWindowSeconds),
            createdAt: Number(st.createdAt),
            finishedAt: Number(st.finishedAt),
            status: Number(st.status),
            creator: t.creator,
            arbiter: t.arbiter,
            players: Array.from(players),
            firstPlace: st.firstPlace === ethers.ZeroAddress ? null : st.firstPlace,
            secondPlace: st.secondPlace === ethers.ZeroAddress ? null : st.secondPlace,
            firstClaimed: Boolean(st.firstClaimed),
            secondClaimed: Boolean(st.secondClaimed),
            disputed: Boolean(st.disputed),
            isDraw: Boolean(st.isDraw),
            sponsorPool: ethers.formatEther(ex.sponsorPool),
            activatedAt: Number(ex.activatedAt),
            disputedAt: Number(ex.disputedAt),
            disputeReporter: ex.disputeReporter === ethers.ZeroAddress ? null : ex.disputeReporter,
            disputeBondHeld: ethers.formatEther(ex.disputeBondHeld),
            sponsorRefunded: v2 ? false : Boolean(ex.sponsorRefunded),
            mySponsorContribution,
            settledMatchCount: Number(ex.settledMatchCount),
            requiredDisputeBond: ethers.formatEther(reqBondWei),
            myHasDisputed: Boolean(myHasDisputed),
            myPendingBondRefund: myPendingBondWei ? ethers.formatEther(myPendingBondWei) : "0",
            myRefunded: Boolean(myRefunded),
            isV2: v2,
            roomCode: `shido-t${Number(t.id)}-m1`
          };
        })
      );
    }

    async createTournament({
      title,
      entryFee,
      sponsorPrize,
      maxPlayers,
      format,
      timeControl,
      auditWindowSeconds,
      arbiter
    }) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("ethers.js belum siap.");

      const cleanTitle = String(title || "").trim();
      const titleBytes = new TextEncoder().encode(cleanTitle).length;
      if (titleBytes === 0 || titleBytes > 80) {
        throw new Error("Nama kejuaraan wajib 1-80 byte.");
      }

      const feeNum = Number(entryFee || 0);
      if (!Number.isFinite(feeNum) || feeNum < 0) {
        throw new Error("Biaya daftar SHIDO tidak valid.");
      }

      const sponsorNum = Number(sponsorPrize || 0);
      if (!Number.isFinite(sponsorNum) || sponsorNum < 0) {
        throw new Error("Nominal hadiah sponsor SHIDO tidak valid.");
      }
      const sponsorWei = ethers.parseEther(String(sponsorPrize || "0"));
      const feeWei = ethers.parseEther(String(entryFee || "0"));

      const mp = Math.floor(Number(maxPlayers));
      const fmt = Number(format) === 1 ? 1 : 0;
      const tc = String(timeControl || "180|2").trim();

      const auditSec = Number(auditWindowSeconds);
      if (!Number.isInteger(auditSec) || auditSec < 300 || auditSec > 604800) {
        throw new Error("Masa periksa wajib antara 5 menit hingga 7 hari.");
      }

      const cleanArbiter = (arbiter || "").trim();
      if (cleanArbiter && !ethers.isAddress(cleanArbiter)) {
        throw new Error("Alamat wasit netral tidak valid.");
      }
      const arbiterAddr = cleanArbiter ? ethers.getAddress(cleanArbiter) : ethers.ZeroAddress;
      const winnerCount = mp >= 3 ? 2 : 1;

      if (this.isV2Active()) {
        if (!Number.isInteger(mp) || mp < 2 || mp > 128) {
          throw new Error("Jumlah peserta V2 harus antara 2 sampai 128 pemain.");
        }
        if (arbiterAddr !== ethers.ZeroAddress) {
          const readContract = this._getContract(false);
          const isTrusted = await readContract.trustedArbiters(arbiterAddr);
          if (!isTrusted) {
            throw new Error(
              "Alamat wasit yang dimasukkan belum terdaftar di trustedArbiters resmi. Kosongkan untuk memakai Wasit Platform."
            );
          }
        }
        return this._sendTx((contract) =>
          contract.createTournament(
            {
              title: cleanTitle,
              entryFee: feeWei,
              maxPlayers: mp,
              winnerCount,
              format: fmt,
              timeControl: tc,
              auditWindowSeconds: auditSec,
              arbiter: arbiterAddr
            },
            { value: sponsorWei }
          )
        );
      }

      if (mp !== 2 && mp !== 4 && mp !== 8) {
        throw new Error(
          "Kontrak V1 yang sedang aktif hanya mendukung 2, 4, atau 8 pemain. Deploy & masukkan Smart Contract V2 di Pengaturan Lanjutan untuk 9-128 pemain & Swiss."
        );
      }
      return this._sendTx((contract) =>
        contract.createTournament(
          cleanTitle,
          feeWei,
          mp,
          winnerCount,
          auditSec,
          arbiterAddr,
          { value: sponsorWei }
        )
      );
    }

    async addSponsorPrize(tournamentId, amountShido, label = "") {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("ethers.js belum siap.");
      if (!this.isV2Active()) {
        throw new Error("Donasi hadiah komunitas saat turnamen dibuka/berjalan membutuhkan Smart Contract V2.");
      }
      const amtNum = Number(amountShido || 0);
      if (!Number.isFinite(amtNum) || amtNum < 1) {
        throw new Error("Minimal donasi hadiah adalah 1 SHIDO.");
      }
      const cleanLabel = String(label || "").trim().slice(0, 48);
      if (new TextEncoder().encode(cleanLabel).length > 48) {
        throw new Error("Nama/label donatur maksimal 48 byte.");
      }
      const value = ethers.parseEther(String(amountShido));
      return this._sendTx((c) => c.addSponsorPrize(tournamentId, cleanLabel, { value }));
    }

    async getTournamentSponsors(tournamentId) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers || !this.isV2Active()) return [];
      const prov = this._getReadProvider();
      const contract = this._getContract(false);
      try {
        const latest = await prov.getBlockNumber();
        const filter = contract.filters.SponsorAdded(tournamentId);
        let logs = [];
        try {
          logs = await contract.queryFilter(filter, Math.max(0, latest - 50000), latest);
        } catch (_) {
          logs = await contract.queryFilter(filter, Math.max(0, latest - 9500), latest);
        }
        return logs
          .map((ev) => ({
            donor: ev.args.donor,
            amount: ethers.formatEther(ev.args.amount),
            newPrizePool: ethers.formatEther(ev.args.newPrizePool),
            label: String(ev.args.label || "").trim(),
            blockNumber: ev.blockNumber,
            txHash: ev.transactionHash
          }))
          .reverse();
      } catch (_) {
        return [];
      }
    }

    async joinTournament(tournament) {
      const feeWei = window.ShidoLibs.ethers.parseEther(String(tournament.entryFee || "0"));
      return this._sendTx((c) => c.joinTournament(tournament.id, { value: feeWei }));
    }

    async startTournamentEarly(tournamentId) {
      if (!this.isV2Active()) {
        throw new Error("Fitur mulai lebih awal membutuhkan Smart Contract V2.");
      }
      return this._sendTx((c) => c.startTournamentEarly(tournamentId));
    }

    async cancelTournament(tournamentId) {
      return this._sendTx((c) => c.cancelTournament(tournamentId));
    }

    async expireStalledTournament(tournamentId) {
      return this._sendTx((c) => c.expireStalledTournament(tournamentId));
    }

    async claimRefund(tournamentId) {
      return this._sendTx((c) => c.claimRefund(tournamentId));
    }

    async claimSponsorRefund(tournamentId) {
      return this._sendTx((c) => c.claimSponsorRefund(tournamentId));
    }

    async claimDisputeBondRefund(tournamentId) {
      return this._sendTx((c) => c.claimDisputeBondRefund(tournamentId));
    }

    async finalizeTournament(tournamentId, firstPlace, secondPlace, isDraw = false) {
      const ethers = window.ShidoLibs.ethers;
      if (!ethers.isAddress(firstPlace)) throw new Error("Alamat wallet Juara 1 tidak valid.");
      if (secondPlace && !ethers.isAddress(secondPlace)) {
        throw new Error("Alamat wallet Juara 2 tidak valid.");
      }
      const p1 = ethers.getAddress(firstPlace);
      const p2 = secondPlace ? ethers.getAddress(secondPlace) : ethers.ZeroAddress;
      if (this.isV2Active()) {
        return this._sendTx((c) => c.finalizeTournament(tournamentId, p1, p2, Boolean(isDraw)));
      }
      return this._sendTx((c) => c.finalizeTournament(tournamentId, p1, p2));
    }

    async signMatchResult(params) {
      const ethers = this._requireValidPlayers(
        params.playerWhite,
        params.playerBlack,
        "Alamat wallet pemain Putih dan Hitam harus valid dan berbeda."
      );
      if (!this.signer) {
        throw new Error(
          this.isWatchOnly
            ? "Mode Watch-Only tidak bisa menandatangani hasil. Buka di DApp Browser Shido Wallet."
            : "Hubungkan wallet untuk tanda tangan EIP-712."
        );
      }
      if (!this.isRightChain()) await this.switchToShido();

      const { domain, types, value } = this._buildMatchTypedData(ethers, params);
      return this.signer.signTypedData(domain, types, value);
    }

    verifyMatchSignature(params) {
      try {
        const ethers = this._requireValidPlayers(
          params.playerWhite,
          params.playerBlack,
          "Invalid players"
        );
        if (typeof params.signature !== "string" || !/^0x[0-9a-fA-F]{130}$/.test(params.signature)) {
          return false;
        }
        if (!ethers.isAddress(params.expectedSigner)) return false;
        const { domain, types, value } = this._buildMatchTypedData(ethers, params);
        const recovered = ethers.verifyTypedData(domain, types, value, params.signature);
        return recovered.toLowerCase() === params.expectedSigner.toLowerCase();
      } catch (_) {
        return false;
      }
    }

    async submitMatchResult({
      tournamentId,
      matchId,
      playerWhite,
      playerBlack,
      winner,
      pgnHash,
      deadline,
      sigWhite,
      sigBlack
    }) {
      const ethers = this._requireValidPlayers(
        playerWhite,
        playerBlack,
        "Alamat wallet kedua pemain wajib valid dan berbeda."
      );
      const { value } = this._buildMatchTypedData(ethers, {
        tournamentId,
        matchId,
        playerWhite,
        playerBlack,
        winner,
        pgnHash,
        deadline: deadline || 0
      });

      return this._sendTx((contract) => {
        if (sigWhite && sigBlack) {
          return contract.submitMatchResultDualSig(value, sigWhite, sigBlack);
        }
        return contract.submitMatchResultArbiter(
          tournamentId,
          matchId,
          value.playerWhite,
          value.playerBlack,
          value.winner,
          value.pgnHash
        );
      });
    }

    async disputeTournament(tournamentId, reason) {
      const cleanReason = String(reason || "Indikasi Engine/Curang").trim().slice(0, 240);
      const readContract = this._getContract(false);
      const bondWei = await readContract.getRequiredDisputeBond(tournamentId);
      return this._sendTx((c) =>
        c.disputeTournament(tournamentId, cleanReason, { value: bondWei })
      );
    }

    async resolveDispute(tournamentId, newFirstPlace, newSecondPlace, isDraw, upheld) {
      const ethers = window.ShidoLibs.ethers;
      if (upheld) {
        if (!ethers.isAddress(newFirstPlace)) throw new Error("Alamat Juara 1 tidak valid.");
        if (newSecondPlace && !ethers.isAddress(newSecondPlace)) {
          throw new Error("Alamat Juara 2 tidak valid.");
        }
      }
      const first =
        newFirstPlace && ethers.isAddress(newFirstPlace)
          ? ethers.getAddress(newFirstPlace)
          : ethers.ZeroAddress;
      const second =
        newSecondPlace && ethers.isAddress(newSecondPlace)
          ? ethers.getAddress(newSecondPlace)
          : ethers.ZeroAddress;
      return this._sendTx((c) =>
        c.resolveDispute(tournamentId, first, second, Boolean(isDraw), Boolean(upheld))
      );
    }

    async claimPrize(tournamentId) {
      return this._sendTx((c) => c.claimPrize(tournamentId));
    }
  }

  function SHIDO_RPC_URL_SAFE(url) {
    return url || "https://evm.shidoscan.net";
  }

  window.ShidoWeb3 = new ShidoWeb3Manager();
})();
