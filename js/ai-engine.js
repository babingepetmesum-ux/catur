(function () {
  const PIECE_VALUES = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
  };

  // Piece-Square Tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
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
    if (m.promotion) {
      score += PIECE_VALUES[m.promotion] || 800;
    }
    if (m.san && m.san.indexOf("+") !== -1) {
      score += 55;
    }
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

  function isFiftyMoveOrDrawRule(chess) {
    if (chess.isInsufficientMaterial() || chess.isThreefoldRepetition()) return true;
    const halfMoves = Number(chess.fen().split(" ")[4] || 0);
    return halfMoves >= 100;
  }

  function quiescence(chess, alpha, beta, ctx, qDepth) {
    const color = chess.turn() === "w" ? 1 : -1;
    if (chess.inCheck() && chess.isCheckmate()) {
      return -999999;
    }
    const standPat = color * evaluateMaterialAndPST(chess);
    if (qDepth <= 0 || isTimedOut(ctx)) return standPat;
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const allMoves = chess.moves({ verbose: true });
    const captures = [];
    for (let i = 0; i < allMoves.length; i++) {
      const m = allMoves[i];
      if (m.captured || m.promotion) captures.push(m);
    }
    orderMoves(captures);

    for (let i = 0; i < captures.length; i++) {
      chess.move(captures[i]);
      const score = -quiescence(chess, -beta, -alpha, ctx, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
      if (ctx.timedOut) break;
    }
    return alpha;
  }

  function negamax(chess, depth, alpha, beta, ctx) {
    if (isFiftyMoveOrDrawRule(chess)) return 0;

    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) {
      return chess.inCheck() ? -999999 - depth : 0;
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
    const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
    if (!Chess) return null;

    const chess = new Chess(fen);
    const moves = orderMoves(chess.moves({ verbose: true }));
    if (!moves.length) return null;

    const level = Number(difficulty) || 2;
    const depth = level === 1 ? 1 : level === 2 ? 2 : 3;
    const ctx = {
      nodes: 0,
      timedOut: false,
      qMax: level === 1 ? 0 : level === 2 ? 2 : 3,
      deadline: Date.now() + (level === 3 ? 1300 : 750)
    };

    const scored = [];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      chess.move(m);
      const score = -negamax(chess, depth - 1, -Infinity, Infinity, ctx);
      chess.undo();
      scored.push({ move: m, score });
      if ((ctx.timedOut || Date.now() > ctx.deadline) && scored.length >= 3) break;
    }

    scored.sort((a, b) => b.score - a.score);

    // Easy mode picks randomly among top 3 reasonable moves so beginners have fun
    if (level === 1 && scored.length > 1) {
      const poolSize = Math.min(3, scored.length);
      return scored[Math.floor(Math.random() * poolSize)].move;
    }

    // Slight tie-breaker randomness among equal top scores
    const bestScore = scored[0].score;
    const topTies = scored.filter((item) => Math.abs(item.score - bestScore) <= 6);
    return topTies[Math.floor(Math.random() * topTies.length)].move;
  }

  window.ChessAI = { chooseBestMove };
})();
