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

  function evaluateBoard(chess) {
    if (chess.isCheckmate()) {
      return chess.turn() === "w" ? -999999 : 999999;
    }
    if (chess.isDraw()) return 0;

    const board = chess.board();
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        const val = PIECE_VALUES[piece.type] || 0;
        const pstRow = piece.color === "w" ? r : 7 - r;
        const pstVal = PST[piece.type][pstRow][c];
        if (piece.color === "w") {
          score += val + pstVal;
        } else {
          score -= val + pstVal;
        }
      }
    }
    return score;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => scoreMoveGuess(b) - scoreMoveGuess(a));
  }

  function scoreMoveGuess(m) {
    let score = 0;
    if (m.captured) {
      score += 10 * (PIECE_VALUES[m.captured] || 100) - (PIECE_VALUES[m.piece] || 100);
    }
    if (m.promotion) {
      score += PIECE_VALUES[m.promotion] || 800;
    }
    if (m.san && m.san.includes("+")) {
      score += 55;
    }
    return score;
  }

  function quiescence(chess, alpha, beta, ctx, qDepth) {
    ctx.nodes++;
    const color = chess.turn() === "w" ? 1 : -1;
    const standPat = color * evaluateBoard(chess);
    if (qDepth <= 0 || Date.now() > ctx.deadline) return standPat;
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const m of captures) {
      chess.move(m);
      const score = -quiescence(chess, -beta, -alpha, ctx, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
      if (Date.now() > ctx.deadline) break;
    }
    return alpha;
  }

  function negamax(chess, depth, alpha, beta, ctx) {
    ctx.nodes++;
    const color = chess.turn() === "w" ? 1 : -1;
    if (chess.isGameOver()) {
      const val = color * evaluateBoard(chess);
      // Prefer faster checkmates
      if (val > 900000) return val + depth;
      if (val < -900000) return val - depth;
      return val;
    }
    if (depth === 0 || Date.now() > ctx.deadline) {
      return quiescence(chess, alpha, beta, ctx, ctx.qMax);
    }

    const moves = orderMoves(chess.moves({ verbose: true }));
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      const ev = -negamax(chess, depth - 1, -beta, -alpha, ctx);
      chess.undo();
      if (ev > best) best = ev;
      if (ev > alpha) alpha = ev;
      if (alpha >= beta || Date.now() > ctx.deadline) break;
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
      qMax: level === 1 ? 0 : level === 2 ? 2 : 3,
      deadline: Date.now() + (level === 3 ? 1300 : 750)
    };

    const scored = [];
    for (const m of moves) {
      chess.move(m);
      const score = -negamax(chess, depth - 1, -Infinity, Infinity, ctx);
      chess.undo();
      scored.push({ move: m, score });
      if (Date.now() > ctx.deadline && scored.length >= 3) break;
    }

    scored.sort((a, b) => b.score - a.score);

    // Easy mode picks randomly among top 3 reasonable moves so beginners have fun
    if (level === 1 && scored.length > 1) {
      const poolSize = Math.min(3, scored.length);
      const pick = scored[Math.floor(Math.random() * poolSize)];
      return pick.move;
    }

    // Slight tie-breaker randomness among equal top scores
    const bestScore = scored[0].score;
    const topTies = scored.filter((item) => Math.abs(item.score - bestScore) <= 6);
    const chosen = topTies[Math.floor(Math.random() * topTies.length)];
    return chosen.move;
  }

  window.ChessAI = { chooseBestMove, evaluateBoard };
})();
