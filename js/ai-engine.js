(function () {
  function createSearchEngine(ChessCtor) {
    const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

    // Piece-Square Tables from White's perspective (rank 8 index 0 -> rank 1 index 7)
    const PST = {
      p: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [5, 5, 10, 27, 27, 10, 5, 5],
        [0, 0, 0, 24, 24, 0, 0, 0],
        [5, -5, -10, 0, 0, -10, -5, 5],
        [5, 10, 10, -22, -22, 10, 10, 5],
        [0, 0, 0, 0, 0, 0, 0, 0]
      ],
      n: [
        [-50, -40, -30, -30, -30, -30, -40, -50],
        [-40, -20, 0, 0, 0, 0, -20, -40],
        [-30, 0, 10, 15, 15, 10, 0, -30],
        [-30, 5, 15, 20, 20, 15, 5, -30],
        [-30, 0, 15, 20, 20, 15, 0, -30],
        [-30, 5, 10, 15, 15, 10, 5, -30],
        [-40, -20, 0, 5, 5, 0, -20, -40],
        [-50, -40, -30, -30, -30, -30, -40, -50]
      ],
      b: [
        [-20, -10, -10, -10, -10, -10, -10, -20],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-10, 0, 5, 10, 10, 5, 0, -10],
        [-10, 5, 5, 10, 10, 5, 5, -10],
        [-10, 0, 10, 10, 10, 10, 0, -10],
        [-10, 10, 10, 10, 10, 10, 10, -10],
        [-10, 5, 0, 0, 0, 0, 5, -10],
        [-20, -10, -10, -10, -10, -10, -10, -20]
      ],
      r: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [5, 10, 10, 10, 10, 10, 10, 5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [0, 0, 0, 5, 5, 0, 0, 0]
      ],
      q: [
        [-20, -10, -10, -5, -5, -10, -10, -20],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-10, 0, 5, 5, 5, 5, 0, -10],
        [-5, 0, 5, 5, 5, 5, 0, -5],
        [0, 0, 5, 5, 5, 5, 0, -5],
        [-10, 5, 5, 5, 5, 5, 0, -10],
        [-10, 0, 5, 0, 0, 0, 0, -10],
        [-20, -10, -10, -5, -5, -10, -10, -20]
      ],
      k: [
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-20, -30, -30, -40, -40, -30, -30, -20],
        [-10, -20, -20, -20, -20, -20, -20, -10],
        [20, 20, 0, 0, 0, 0, 20, 20],
        [20, 30, 10, 0, 0, 10, 30, 20]
      ]
    };

    function evaluateMaterialAndPST(chess) {
      const board = chess.board();
      let score = 0;
      for (let r = 0; r < 8; r++) {
        const row = board[r];
        for (let c = 0; c < 8; c++) {
          const piece = row[c];
          if (!piece) continue;
          const val = PIECE_VALUES[piece.type] || 0;
          const pstRow = piece.color === "w" ? r : 7 - r;
          const total = val + PST[piece.type][pstRow][c];
          score += piece.color === "w" ? total : -total;
        }
      }
      return score;
    }

    function scoreMoveGuess(m) {
      let score = 0;
      if (m.captured) {
        score += 10 * (PIECE_VALUES[m.captured] || 100) - (PIECE_VALUES[m.piece] || 100);
      }
      if (m.promotion) score += PIECE_VALUES[m.promotion] || 800;
      if (m.san && m.san.indexOf("+") !== -1) score += 55;
      return score;
    }

    function orderMoves(moves) {
      for (let i = 0; i < moves.length; i++) {
        moves[i]._s = scoreMoveGuess(moves[i]);
      }
      return moves.sort((a, b) => b._s - a._s);
    }

    function isTimedOut(ctx) {
      if (ctx.timedOut) return true;
      if ((++ctx.nodes & 63) === 0 && Date.now() > ctx.deadline) {
        ctx.timedOut = true;
        return true;
      }
      return false;
    }

    function quiescence(chess, alpha, beta, ctx, qDepth) {
      const inCheck = chess.inCheck();
      const allMoves = chess.moves({ verbose: true });
      if (allMoves.length === 0) {
        return inCheck ? -999999 : 0;
      }

      const color = chess.turn() === "w" ? 1 : -1;
      const standPat = color * evaluateMaterialAndPST(chess);
      if (qDepth <= 0 || isTimedOut(ctx)) return standPat;

      if (!inCheck) {
        if (standPat >= beta) return beta;
        if (alpha < standPat) alpha = standPat;
      }

      // While in check, search all legal evasions; otherwise only captures and promotions
      const candidates = inCheck
        ? allMoves
        : allMoves.filter((m) => m.captured || m.promotion);
      orderMoves(candidates);

      for (let i = 0; i < candidates.length; i++) {
        chess.move(candidates[i]);
        const score = -quiescence(chess, -beta, -alpha, ctx, qDepth - 1);
        chess.undo();
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
        if (ctx.timedOut) break;
      }
      return alpha;
    }

    function negamax(chess, depth, alpha, beta, ctx) {
      const moves = chess.moves({ verbose: true });
      // Check terminal mate/stalemate strictly BEFORE 50-move/draw checks per FIDE rules
      if (moves.length === 0) {
        return chess.inCheck() ? -999999 - depth : 0;
      }
      if (chess.isDraw() || chess.isThreefoldRepetition()) {
        return 0;
      }
      if (depth === 0 || isTimedOut(ctx)) {
        return quiescence(chess, alpha, beta, ctx, ctx.qMax);
      }

      orderMoves(moves);
      let best = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        chess.move(moves[i]);
        const ev = -negamax(chess, depth - 1, -beta, -alpha, ctx);
        chess.undo();
        if (ev > best) best = ev;
        if (ev > alpha) alpha = ev;
        if (alpha >= beta || ctx.timedOut) break;
      }
      return best;
    }

    function chooseBestMove(fen, difficulty = 2) {
      const chess = new ChessCtor(fen);
      const moves = orderMoves(chess.moves({ verbose: true }));
      if (!moves.length) return null;

      const level = Number(difficulty) || 2;
      const depth = level === 1 ? 1 : level === 2 ? 2 : 3;
      const ctx = {
        nodes: 0,
        timedOut: false,
        qMax: level === 1 ? 0 : level === 2 ? 2 : 3,
        deadline: Date.now() + (level === 3 ? 1200 : 650)
      };

      const scored = [];
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        chess.move(m);
        const score = -negamax(chess, depth - 1, -Infinity, Infinity, ctx);
        chess.undo();
        scored.push({ move: m, score });
        if ((ctx.timedOut || Date.now() > ctx.deadline) && scored.length >= 1) break;
      }

      scored.sort((a, b) => b.score - a.score);

      if (level === 1 && scored.length > 1) {
        const poolSize = Math.min(3, scored.length);
        return scored[Math.floor(Math.random() * poolSize)].move;
      }

      const bestScore = scored[0].score;
      const topTies = scored.filter((item) => Math.abs(item.score - bestScore) <= 6);
      const picked = topTies[Math.floor(Math.random() * topTies.length)].move;
      return picked
        ? { from: picked.from, to: picked.to, promotion: picked.promotion || undefined }
        : null;
    }

    return { chooseBestMove };
  }

  let syncEngine = null;
  function chooseBestMoveSync(fen, difficulty = 2) {
    const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
    if (!Chess) return null;
    if (!syncEngine) syncEngine = createSearchEngine(Chess);
    return syncEngine.chooseBestMove(fen, difficulty);
  }

  let aiWorker = null;
  let workerBroken = false;
  let reqSeq = 0;
  const pendingReqs = new Map();

  function getWorker() {
    if (workerBroken || typeof Worker === "undefined" || typeof Blob === "undefined") {
      return null;
    }
    if (aiWorker) return aiWorker;
    if (window.location && window.location.protocol === "file:") {
      workerBroken = true;
      return null;
    }
    try {
      const workerCode = [
        'import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm";',
        `const engine = (${createSearchEngine.toString()})(Chess);`,
        "self.onmessage = (e) => {",
        "  const { id, fen, difficulty } = e.data || {};",
        "  try {",
        "    const move = engine.chooseBestMove(fen, difficulty);",
        "    self.postMessage({ id, move });",
        "  } catch (err) {",
        "    self.postMessage({ id, error: err && err.message ? err.message : 'AI_ERR' });",
        "  }",
        "};"
      ].join("\n");
      const blobUrl = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
      aiWorker = new Worker(blobUrl, { type: "module" });
      URL.revokeObjectURL(blobUrl);

      aiWorker.onmessage = (e) => {
        const { id, move } = e.data || {};
        const resolver = pendingReqs.get(id);
        if (!resolver) return;
        pendingReqs.delete(id);
        clearTimeout(resolver.timer);
        resolver.resolve(move || null);
      };
      aiWorker.onerror = () => {
        workerBroken = true;
        for (const [id, resolver] of pendingReqs.entries()) {
          clearTimeout(resolver.timer);
          pendingReqs.delete(id);
          resolver.resolve(chooseBestMoveSync(resolver.fen, resolver.difficulty));
        }
        if (aiWorker) {
          try {
            aiWorker.terminate();
          } catch (_) {}
          aiWorker = null;
        }
      };
      return aiWorker;
    } catch (_) {
      workerBroken = true;
      return null;
    }
  }

  function chooseBestMoveAsync(fen, difficulty = 2) {
    const worker = getWorker();
    if (!worker) {
      return Promise.resolve(chooseBestMoveSync(fen, difficulty));
    }
    const id = ++reqSeq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (!pendingReqs.has(id)) return;
        pendingReqs.delete(id);
        workerBroken = true;
        try {
          if (aiWorker) aiWorker.terminate();
        } catch (_) {}
        aiWorker = null;
        resolve(chooseBestMoveSync(fen, difficulty));
      }, 2800);

      pendingReqs.set(id, { resolve, timer, fen, difficulty });
      worker.postMessage({ id, fen, difficulty });
    });
  }

  window.ChessAI = {
    chooseBestMove: chooseBestMoveSync,
    chooseBestMoveAsync
  };
})();
