(function () {
  const SHIDO_NETWORKS = {
    testnet: {
      key: "testnet",
      chainId: 9007,
      chainIdHex: "0x232f",
      name: "Shido Testnet",
      rpcUrls: ["https://rpc-testnet-nodes.shidoscan.com"],
      symbol: "SHIDO",
      decimals: 18,
      explorer: "https://testnet.shidoscan.com"
    },
    mainnet: {
      key: "mainnet",
      chainId: 9008,
      chainIdHex: "0x2330",
      name: "Shido Network",
      rpcUrls: ["https://evm.shidoscan.net"],
      symbol: "SHIDO",
      decimals: 18,
      explorer: "https://shidoscan.com"
    }
  };

  const DEFAULT_CONTRACT_ADDRESS = "0x9Adb57EFb164c769Ff7Fa0f48AC9d88d225263A4";

  const CONTRACT_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function tournaments(uint256) view returns (uint256 id, address creator, address arbiter, string title, uint256 entryFee, uint256 prizePool, uint8 maxPlayers, uint8 winnerCount, uint256 auditWindowSeconds)",
    "function tournamentStates(uint256) view returns (uint256 createdAt, uint256 finishedAt, uint8 status, address firstPlace, address secondPlace, bool firstClaimed, bool secondClaimed, bool disputed, bool isDraw)",
    "function tournamentExtras(uint256) view returns (uint256 sponsorPool, uint256 activatedAt, uint256 disputedAt, address disputeReporter, uint256 disputeBondHeld, bool sponsorRefunded, uint256 settledMatchCount)",
    "function getRequiredDisputeBond(uint256 tournamentId) view returns (uint256)",
    "function getTournamentPlayers(uint256 tournamentId) view returns (address[])",
    "function refunded(uint256 tournamentId, address player) view returns (bool)",
    "function hasDisputed(uint256 tournamentId, address player) view returns (bool)",
    "function pendingBondRefunds(uint256 tournamentId, address player) view returns (uint256)",
    "function createTournament(string title, uint256 entryFee, uint8 maxPlayers, uint8 winnerCount, uint256 auditWindowSeconds, address arbiter) payable returns (uint256)",
    "function joinTournament(uint256 tournamentId) payable",
    "function cancelTournament(uint256 tournamentId)",
    "function expireStalledTournament(uint256 tournamentId)",
    "function claimRefund(uint256 tournamentId)",
    "function claimSponsorRefund(uint256 tournamentId)",
    "function claimDisputeBondRefund(uint256 tournamentId)",
    "function submitMatchResultDualSig((uint256 tournamentId, uint256 matchId, address playerWhite, address playerBlack, address winner, bytes32 pgnHash, uint256 deadline) proof, bytes sigWhite, bytes sigBlack)",
    "function submitMatchResultArbiter(uint256 tournamentId, uint256 matchId, address playerWhite, address playerBlack, address winner, bytes32 pgnHash)",
    "function finalizeTournament(uint256 tournamentId, address firstPlace, address secondPlace)",
    "function disputeTournament(uint256 tournamentId, string reason) payable",
    "function resolveDispute(uint256 tournamentId, address newFirstPlace, address newSecondPlace, bool isDraw, bool upheld)",
    "function claimPrize(uint256 tournamentId)"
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

  const STORAGE_CONTRACT_KEY = "shidochess_contract_addr_v1";

  class ShidoWeb3Manager {
    constructor() {
      this.networkKey = "mainnet";
      this.contractAddress = localStorage.getItem(STORAGE_CONTRACT_KEY) || DEFAULT_CONTRACT_ADDRESS;
      this.provider = null;
      this.signer = null;
      this.account = null;
      this.currentChainId = null;
      this.onWalletChanged = null;
      this._readProviders = {};
    }

    getNetwork() {
      return SHIDO_NETWORKS[this.networkKey] || SHIDO_NETWORKS.mainnet;
    }

    setNetwork(key) {
      if (SHIDO_NETWORKS[key]) this.networkKey = key;
    }

    hasValidContract() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      return Boolean(ethers && ethers.isAddress(this.contractAddress));
    }

    setContractAddress(addr) {
      const trimmed = (addr || "").trim();
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (trimmed && ethers && !ethers.isAddress(trimmed)) {
        throw new Error("Format alamat kontrak Shido tidak valid.");
      }
      this.contractAddress = trimmed ? (ethers ? ethers.getAddress(trimmed) : trimmed) : "";
      if (this.contractAddress) {
        localStorage.setItem(STORAGE_CONTRACT_KEY, this.contractAddress);
      } else {
        localStorage.removeItem(STORAGE_CONTRACT_KEY);
      }
    }

    shortAddress(addr) {
      if (!addr) return "-";
      return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
    }

    isRightChain() {
      return Number(this.currentChainId) === this.getNetwork().chainId;
    }

    _getReadProvider() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (this.provider && this.isRightChain()) return this.provider;
      const net = this.getNetwork();
      if (!this._readProviders[net.key]) {
        const staticNet = ethers.Network.from(net.chainId);
        this._readProviders[net.key] = new ethers.JsonRpcProvider(net.rpcUrls[0], staticNet, {
          staticNetwork: staticNet
        });
      }
      return this._readProviders[net.key];
    }

    async connectWallet() {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("Library ethers.js belum siap.");
      if (!window.ethereum) {
        throw new Error(
          "Wallet Web3 (MetaMask / Shido Wallet) tidak ditemukan. Pastikan halaman dibuka lewat http://localhost:8787 atau HTTPS."
        );
      }

      this.provider = new ethers.BrowserProvider(window.ethereum);
      await this.provider.send("eth_requestAccounts", []);
      this.signer = await this.provider.getSigner();
      this.account = await this.signer.getAddress();
      const net = await this.provider.getNetwork();
      this.currentChainId = Number(net.chainId);

      if (window.ethereum && !this._eventsBound) {
        this._eventsBound = true;
        window.ethereum.on("accountsChanged", async (accs) => {
          this.account = accs[0] || null;
          await this._refreshSigner();
        });
        window.ethereum.on("chainChanged", async (hexId) => {
          this.currentChainId = parseInt(hexId, 16);
          const eth = window.ShidoLibs && window.ShidoLibs.ethers;
          if (eth && window.ethereum) {
            this.provider = new eth.BrowserProvider(window.ethereum);
          }
          await this._refreshSigner();
        });
      }

      if (this.onWalletChanged) this.onWalletChanged();
      return this.account;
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
      if (this.provider) {
        const net = await this.provider.getNetwork();
        this.currentChainId = Number(net.chainId);
      } else {
        this.currentChainId = target.chainId;
      }
      if (this.onWalletChanged) this.onWalletChanged();
    }

    _getContract(withSigner = false) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      if (!ethers) throw new Error("ethers.js belum siap.");
      if (!ethers.isAddress(this.contractAddress)) {
        throw new Error("Alamat kontrak ShidoChessTournament belum valid.");
      }
      if (withSigner) {
        if (!this.signer) throw new Error("Hubungkan wallet terlebih dahulu.");
        return new ethers.Contract(this.contractAddress, CONTRACT_ABI, this.signer);
      }
      return new ethers.Contract(this.contractAddress, CONTRACT_ABI, this._getReadProvider());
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
        domain: {
          name: "ShidoChessTournament",
          version: "1",
          chainId: this.getNetwork().chainId,
          verifyingContract: ethers.getAddress(this.contractAddress)
        },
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
          if (viewer) {
            baseCalls.push(
              contract.hasDisputed(id, viewer),
              contract.pendingBondRefunds(id, viewer),
              contract.refunded(id, viewer)
            );
          }
          const [t, st, ex, players, reqBondWei, myHasDisputed, myPendingBondWei, myRefunded] =
            await Promise.all(baseCalls);

          return {
            id: Number(t.id),
            title: t.title,
            entryFee: ethers.formatEther(t.entryFee),
            prizePool: ethers.formatEther(t.prizePool),
            maxPlayers: Number(t.maxPlayers),
            winnerCount: Number(t.winnerCount),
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
            sponsorRefunded: Boolean(ex.sponsorRefunded),
            settledMatchCount: Number(ex.settledMatchCount),
            requiredDisputeBond: ethers.formatEther(reqBondWei),
            myHasDisputed: Boolean(myHasDisputed),
            myPendingBondRefund: myPendingBondWei ? ethers.formatEther(myPendingBondWei) : "0",
            myRefunded: Boolean(myRefunded),
            timeControl: "180|2",
            roomCode: `shido-t${Number(t.id)}-m1`
          };
        })
      );
    }

    async createTournament({ title, entryFee, maxPlayers, auditWindowSeconds, arbiter }) {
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

      const mp = Number(maxPlayers);
      if (mp !== 2 && mp !== 4 && mp !== 8) {
        throw new Error("Format peserta harus 2, 4, atau 8 pemain.");
      }

      const auditSec = Number(auditWindowSeconds);
      if (!Number.isInteger(auditSec) || auditSec < 300 || auditSec > 604800) {
        throw new Error("Audit window wajib antara 5 menit (300s) hingga 7 hari.");
      }

      const winnerCount = mp >= 4 ? 2 : 1;
      const cleanArbiter = (arbiter || "").trim();
      if (cleanArbiter && !ethers.isAddress(cleanArbiter)) {
        throw new Error("Alamat arbiter netral tidak valid.");
      }

      return this._sendTx((contract) =>
        contract.createTournament(
          cleanTitle,
          ethers.parseEther(String(entryFee || "0")),
          mp,
          winnerCount,
          auditSec,
          cleanArbiter ? ethers.getAddress(cleanArbiter) : ethers.ZeroAddress
        )
      );
    }

    async joinTournament(tournament) {
      const feeWei = window.ShidoLibs.ethers.parseEther(String(tournament.entryFee || "0"));
      return this._sendTx((c) => c.joinTournament(tournament.id, { value: feeWei }));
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

    async finalizeTournament(tournamentId, firstPlace, secondPlace) {
      const ethers = window.ShidoLibs.ethers;
      if (!ethers.isAddress(firstPlace)) throw new Error("Alamat wallet Juara 1 tidak valid.");
      if (secondPlace && !ethers.isAddress(secondPlace)) {
        throw new Error("Alamat wallet Juara 2 tidak valid.");
      }
      return this._sendTx((c) =>
        c.finalizeTournament(
          tournamentId,
          ethers.getAddress(firstPlace),
          secondPlace ? ethers.getAddress(secondPlace) : ethers.ZeroAddress
        )
      );
    }

    async signMatchResult(params) {
      const ethers = this._requireValidPlayers(
        params.playerWhite,
        params.playerBlack,
        "Alamat wallet pemain Putih dan Hitam harus valid dan berbeda."
      );
      if (!this.signer) throw new Error("Hubungkan wallet untuk tanda tangan EIP-712.");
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
      const first = newFirstPlace && ethers.isAddress(newFirstPlace)
        ? ethers.getAddress(newFirstPlace)
        : ethers.ZeroAddress;
      const second = newSecondPlace && ethers.isAddress(newSecondPlace)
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

  window.ShidoWeb3 = new ShidoWeb3Manager();
})();
