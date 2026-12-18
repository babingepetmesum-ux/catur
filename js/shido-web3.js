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

  const CONTRACT_ABI = [
    "function tournamentCount() view returns (uint256)",
    "function tournaments(uint256) view returns (uint256 id, address creator, address arbiter, string title, uint256 entryFee, uint256 prizePool, uint8 maxPlayers, uint8 winnerCount, uint256 auditWindowSeconds)",
    "function tournamentStates(uint256) view returns (uint256 createdAt, uint256 finishedAt, uint8 status, address firstPlace, address secondPlace, bool firstClaimed, bool secondClaimed, bool disputed, bool isDraw)",
    "function tournamentExtras(uint256) view returns (uint256 sponsorPool, uint256 activatedAt, uint256 disputedAt, address disputeReporter, uint256 disputeBondHeld, bool sponsorRefunded)",
    "function getTournamentPlayers(uint256 tournamentId) view returns (address[])",
    "function isRegistered(uint256 tournamentId, address player) view returns (bool)",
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
    "function resolveDispute(uint256 tournamentId, address newFirstPlace, address newSecondPlace, bool upheld)",
    "function claimPrize(uint256 tournamentId)"
  ];

  const STORAGE_CONTRACT_KEY = "shidochess_contract_addr_v1";

  class ShidoWeb3Manager {
    constructor() {
      this.networkKey = "mainnet";
      this.contractAddress = localStorage.getItem(STORAGE_CONTRACT_KEY) || "";
      this.provider = null;
      this.signer = null;
      this.account = null;
      this.currentChainId = null;
      this.onWalletChanged = null;

      // Clean up legacy local simulation/test keys if present
      try {
        localStorage.removeItem("shidochess_sim_tournaments_v1");
        localStorage.removeItem("shidochess_sim_wallet");
      } catch (_) {}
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
      this.contractAddress = trimmed;
      if (trimmed) {
        localStorage.setItem(STORAGE_CONTRACT_KEY, trimmed);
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
      const rpcProvider = this.provider || new ethers.JsonRpcProvider(this.getNetwork().rpcUrls[0]);
      return new ethers.Contract(this.contractAddress, CONTRACT_ABI, rpcProvider);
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
      if (!ethers.isAddress(playerWhite) || !ethers.isAddress(playerBlack)) {
        throw new Error(msg);
      }
      return ethers;
    }

    async listTournaments() {
      const ethers = window.ShidoLibs.ethers;
      const contract = this._getContract(false);
      const count = Number(await contract.tournamentCount());
      const start = Math.max(1, count - 15);
      const ids = [];
      for (let i = count; i >= start; i--) ids.push(i);

      return Promise.all(
        ids.map(async (id) => {
          const [t, st, ex, players] = await Promise.all([
            contract.tournaments(id),
            contract.tournamentStates(id),
            contract.tournamentExtras(id),
            contract.getTournamentPlayers(id)
          ]);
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
            disputedAt: Number(ex.disputedAt),
            disputeReporter: ex.disputeReporter === ethers.ZeroAddress ? null : ex.disputeReporter,
            disputeBondHeld: ethers.formatEther(ex.disputeBondHeld),
            timeControl: "180|2",
            roomCode: `shido-t${Number(t.id)}-m1`
          };
        })
      );
    }

    async createTournament({ title, entryFee, maxPlayers, auditWindowSeconds, arbiter }) {
      const ethers = window.ShidoLibs && window.ShidoLibs.ethers;
      const winnerCount = maxPlayers >= 4 ? 2 : 1;
      const cleanArbiter = (arbiter || "").trim();
      if (cleanArbiter && ethers && !ethers.isAddress(cleanArbiter)) {
        throw new Error("Alamat arbiter netral tidak valid.");
      }

      return this._sendTx((contract) =>
        contract.createTournament(
          title,
          ethers.parseEther(String(entryFee || "0")),
          Number(maxPlayers),
          winnerCount,
          Number(auditWindowSeconds),
          cleanArbiter || ethers.ZeroAddress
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

    async claimRefund(tournamentId) {
      return this._sendTx((c) => c.claimRefund(tournamentId));
    }

    async signMatchResult({ tournamentId, matchId, playerWhite, playerBlack, winner, pgnHash, deadline }) {
      const ethers = this._requireValidPlayers(
        playerWhite,
        playerBlack,
        "Alamat wallet pemain Putih dan Hitam harus terhubung."
      );
      if (!this.signer) throw new Error("Hubungkan wallet untuk tanda tangan EIP-712.");
      if (!ethers.isAddress(this.contractAddress)) {
        throw new Error("Alamat kontrak ShidoChessTournament belum valid.");
      }
      if (!this.isRightChain()) await this.switchToShido();

      const validWinner = winner && ethers.isAddress(winner) ? winner : ethers.ZeroAddress;
      const domain = {
        name: "ShidoChessTournament",
        version: "1",
        chainId: this.getNetwork().chainId,
        verifyingContract: this.contractAddress
      };
      const types = {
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
      const value = {
        tournamentId: BigInt(tournamentId),
        matchId: BigInt(matchId),
        playerWhite,
        playerBlack,
        winner: validWinner,
        pgnHash,
        deadline: BigInt(deadline)
      };
      return this.signer.signTypedData(domain, types, value);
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
        "Alamat wallet kedua pemain wajib valid."
      );
      const normalizedWinner = winner && ethers.isAddress(winner) ? winner : ethers.ZeroAddress;

      return this._sendTx((contract) => {
        if (sigWhite && sigBlack) {
          const proof = {
            tournamentId: BigInt(tournamentId),
            matchId: BigInt(matchId),
            playerWhite,
            playerBlack,
            winner: normalizedWinner,
            pgnHash,
            deadline: BigInt(deadline)
          };
          return contract.submitMatchResultDualSig(proof, sigWhite, sigBlack);
        }
        return contract.submitMatchResultArbiter(
          tournamentId,
          matchId,
          playerWhite,
          playerBlack,
          normalizedWinner,
          pgnHash
        );
      });
    }

    async disputeTournament(tournamentId, reason, entryFee = "0") {
      const bondWei = window.ShidoLibs.ethers.parseEther(String(entryFee || "0")) / 2n;
      return this._sendTx((c) =>
        c.disputeTournament(tournamentId, reason || "Indikasi Engine/Curang", { value: bondWei })
      );
    }

    async resolveDispute(tournamentId, newFirstPlace, newSecondPlace, upheld) {
      const zero = window.ShidoLibs.ethers.ZeroAddress;
      return this._sendTx((c) =>
        c.resolveDispute(tournamentId, newFirstPlace || zero, newSecondPlace || zero, Boolean(upheld))
      );
    }

    async claimPrize(tournamentId) {
      return this._sendTx((c) => c.claimPrize(tournamentId));
    }
  }

  window.ShidoWeb3 = new ShidoWeb3Manager();
})();
