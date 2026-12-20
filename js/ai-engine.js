/**
 * Dual-Layer Chess AI Engine:
 * 1. Stockfish 10 UCI Web Worker (grandmaster-strength tactical & positional engine, Skill Level 1..20)
 * 2. Upgraded Built-in Iterative-Deepening Alpha-Beta + PVS + Transposition Table + Tapered Eval fallback
 */
(function () {
  "use strict";

  const STOCKFISH_URL = "https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js";

  const LEVEL_PROFILES = {
    1: { skill: 1, contempt: 0, sfDepth: 3, sfTime: 180, jsDepth: 2, jsQDepth: 1, jsTime: 160, randomPool: 3 },
    2: { skill: 6, contempt: 10, sfDepth: 6, sfTime: 450, jsDepth: 4, jsQDepth: 4, jsTime: 450, randomPool: 1 },
    3: { skill: 14, contempt: 18, sfDepth: 11, sfTime: 950, jsDepth: 6, jsQDepth: 6, jsTime: 1100, randomPool: 1 },
    4: { skill: 20, contempt: 24, sfDepth: 20, sfTime: 1650, jsDepth: 8, jsQDepth: 7, jsTime: 2100, randomPool: 1 }
  };

  function getProfile(difficulty) {
    const lvl = Math.max(1, Math.min(4, Math.round(Number(difficulty) || 2)));
    return { level: lvl, cfg: LEVEL_PROFILES[lvl] || LEVEL_PROFILES[2] };
  }

  // ---------- Layer 2: Built-in Iterative-Deepening Alpha-Beta Engine ----------
  function createSearchEngine(ChessCtor) {
    const PIECE_VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
    const PHASE_WEIGHTS = { p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 };
    const MATE_SCORE = 900000;
    const MAX_TT_SIZE = 32000;

    // Middlegame PST from White's perspective (rank 8 row 0 -> rank 1 row 7)
    const PST_MG = {
      p: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [55, 55, 55, 55, 55, 55, 55, 55],
        [14, 14, 24, 34, 34, 24, 14, 14],
        [6, 6, 14, 30, 30, 14, 6, 6],
        [0, 0, 6, 26, 26, 6, 0, 0],
        [4, -4, -8, 2, 2, -8, -4, 4],
        [6, 12, 12, -24, -24, 12, 12, 6],
        [0, 0, 0, 0, 0, 0, 0, 0]
      ],
      n: [
        [-50, -40, -30, -30, -30, -30, -40, -50],
        [-40, -20, 0, 4, 4, 0, -20, -40],
        [-30, 4, 14, 18, 18, 14, 4, -30],
        [-30, 6, 18, 24, 24, 18, 6, -30],
        [-30, 2, 18, 24, 24, 18, 2, -30],
        [-30, 6, 12, 16, 16, 12, 6, -30],
        [-40, -20, 0, 5, 5, 0, -20, -40],
        [-50, -38, -28, -28, -28, -28, -38, -50]
      ],
      b: [
        [-20, -10, -10, -10, -10, -10, -10, -20],
        [-10, 4, 0, 0, 0, 0, 4, -10],
        [-10, 2, 10, 14, 14, 10, 2, -10],
        [-10, 8, 8, 14, 14, 8, 8, -10],
        [-10, 4, 14, 14, 14, 14, 4, -10],
        [-10, 12, 12, 12, 12, 12, 12, -10],
        [-10, 8, 0, 2, 2, 0, 8, -10],
        [-20, -10, -14, -10, -10, -14, -10, -20]
      ],
      r: [
        [2, 2, 4, 6, 6, 4, 2, 2],
        [10, 18, 18, 18, 18, 18, 18, 10],
        [-4, 0, 0, 2, 2, 0, 0, -4],
        [-4, 0, 0, 2, 2, 0, 0, -4],
        [-4, 0, 0, 2, 2, 0, 0, -4],
        [-4, 0, 0, 2, 2, 0, 0, -4],
        [-4, 0, 0, 4, 4, 0, 0, -4],
        [0, 0, 4, 10, 10, 4, 0, 0]
      ],
      q: [
        [-20, -10, -10, -5, -5, -10, -10, -20],
        [-10, 0, 2, 2, 2, 2, 0, -10],
        [-10, 2, 6, 8, 8, 6, 2, -10],
        [-5, 2, 6, 8, 8, 6, 2, -5],
        [-4, 2, 6, 8, 8, 6, 2, -5],
        [-10, 6, 6, 6, 6, 6, 2, -10],
        [-10, 0, 6, 2, 2, 2, 0, -10],
        [-20, -10, -10, -4, -4, -10, -10, -20]
      ],
      k: [
        [-40, -50, -50, -60, -60, -50, -50, -40],
        [-40, -50, -50, -60, -60, -50, -50, -40],
        [-40, -50, -50, -60, -60, -50, -50, -40],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-20, -30, -30, -40, -40, -30, -30, -20],
        [-12, -20, -20, -24, -24, -20, -20, -12],
        [18, 22, 2, -4, -4, 2, 22, 18],
        [22, 34, 14, -8, -8, 12, 34, 22]
      ]
    };

    const KING_PST_EG = [
      [-50, -30, -20, -15, -15, -20, -30, -50],
      [-30, -10, 8, 16, 16, 8, -10, -30],
      [-20, 10, 26, 34, 34, 26, 10, -20],
      [-15, 16, 34, 44, 44, 34, 16, -15],
      [-15, 16, 34, 44, 44, 34, 16, -15],
      [-20, 10, 26, 34, 34, 26, 10, -20],
      [-30, -10, 8, 16, 16, 8, -10, -30],
      [-50, -30, -20, -15, -15, -20, -30, -50]
    ];

    function evaluatePosition(chess) {
      const board = chess.board();
      let mgScore = 0;
      let egScore = 0;
      let phase = 0;
      let wBishops = 0;
      let bBishops = 0;
      let wKingPos = null;
      let bKingPos = null;
      const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
      const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
      const wPawnMinRow = [8, 8, 8, 8, 8, 8, 8, 8];
      const bPawnMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1];
      const rooks = [];

      for (let r = 0; r < 8; r++) {
        const row = board[r];
        for (let c = 0; c < 8; c++) {
          const piece = row[c];
          if (!piece) continue;
          const t = piece.type;
          const isW = piece.color === "w";
          const pstRow = isW ? r : 7 - r;
          const mat = PIECE_VALUES[t] || 0;
          phase += PHASE_WEIGHTS[t] || 0;

          if (t === "k") {
            if (isW) wKingPos = { r, c };
            else bKingPos = { r, c };
            mgScore += isW ? mat + PST_MG.k[pstRow][c] : -(mat + PST_MG.k[pstRow][c]);
            egScore += isW ? mat + KING_PST_EG[pstRow][c] : -(mat + KING_PST_EG[pstRow][c]);
          } else {
            const pst = PST_MG[t][pstRow][c];
            const val = mat + pst;
            mgScore += isW ? val : -val;
            egScore += isW ? mat + (t === "p" ? pst * 1.15 : pst * 0.75) : -(mat + (t === "p" ? pst * 1.15 : pst * 0.75));
          }

          if (t === "b") {
            if (isW) wBishops++;
            else bBishops++;
          } else if (t === "p") {
            if (isW) {
              wPawnFiles[c]++;
              if (r < wPawnMinRow[c]) wPawnMinRow[c] = r;
            } else {
              bPawnFiles[c]++;
              if (r > bPawnMaxRow[c]) bPawnMaxRow[c] = r;
            }
          } else if (t === "r") {
            rooks.push({ isW, r, c });
          }
        }
      }

      // Bishop pair
      if (wBishops >= 2) { mgScore += 32; egScore += 44; }
      if (bBishops >= 2) { mgScore -= 32; egScore -= 44; }

      // Pawn structure & passed pawns
      for (let c = 0; c < 8; c++) {
        if (wPawnFiles[c] > 1) {
          const pen = (wPawnFiles[c] - 1) * 14;
          mgScore -= pen; egScore -= pen + 6;
        }
        if (bPawnFiles[c] > 1) {
          const pen = (bPawnFiles[c] - 1) * 14;
          mgScore += pen; egScore += pen + 6;
        }
        if (wPawnFiles[c] > 0) {
          const hasNeighbor = (c > 0 && wPawnFiles[c - 1] > 0) || (c < 7 && wPawnFiles[c + 1] > 0);
          if (!hasNeighbor) { mgScore -= 11; egScore -= 15; }
          const minR = wPawnMinRow[c];
          const passed =
            bPawnMaxRow[c] < minR &&
            (c === 0 || bPawnMaxRow[c - 1] < minR) &&
            (c === 7 || bPawnMaxRow[c + 1] < minR);
          if (passed) {
            const adv = 7 - minR;
            mgScore += adv * 8;
            egScore += adv * adv * 4 + 12;
          }
        }
        if (bPawnFiles[c] > 0) {
          const hasNeighbor = (c > 0 && bPawnFiles[c - 1] > 0) || (c < 7 && bPawnFiles[c + 1] > 0);
          if (!hasNeighbor) { mgScore += 11; egScore += 15; }
          const maxR = bPawnMaxRow[c];
          const passed =
            wPawnMinRow[c] > maxR &&
            (c === 0 || wPawnMinRow[c - 1] > maxR) &&
            (c === 7 || wPawnMinRow[c + 1] > maxR);
          if (passed) {
            mgScore -= maxR * 8;
            egScore -= maxR * maxR * 4 + 12;
          }
        }
      }

      // Rook on open/semi-open file & 7th rank
      for (let i = 0; i < rooks.length; i++) {
        const rk = rooks[i];
        const ownP = rk.isW ? wPawnFiles[rk.c] : bPawnFiles[rk.c];
        const oppP = rk.isW ? bPawnFiles[rk.c] : wPawnFiles[rk.c];
        let bonus = 0;
        if (ownP === 0) bonus += oppP === 0 ? 22 : 11;
        if ((rk.isW && rk.r === 1) || (!rk.isW && rk.r === 6)) bonus += 24;
        if (rk.isW) { mgScore += bonus; egScore += bonus + 6; }
        else { mgScore -= bonus; egScore -= bonus + 6; }
      }

      // King pawn shield in middlegame
      if (wKingPos && wKingPos.r >= 6 && (wKingPos.c <= 2 || wKingPos.c >= 5)) {
        const shieldCols = wKingPos.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (let i = 0; i < shieldCols.length; i++) {
          if (wPawnMinRow[shieldCols[i]] >= 5 && wPawnMinRow[shieldCols[i]] <= 6) mgScore += 12;
        }
      }
      if (bKingPos && bKingPos.r <= 1 && (bKingPos.c <= 2 || bKingPos.c >= 5)) {
        const shieldCols = bKingPos.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (let i = 0; i < shieldCols.length; i++) {
          if (bPawnMaxRow[shieldCols[i]] >= 1 && bPawnMaxRow[shieldCols[i]] <= 2) mgScore -= 12;
        }
      }

      const clampedPhase = Math.min(24, phase);
      let score = Math.round((mgScore * clampedPhase + egScore * (24 - clampedPhase)) / 24);

      // Endgame mop-up: drive losing King to edge and advance winning King
      if (clampedPhase <= 7 && wKingPos && bKingPos && Math.abs(score) >= 240) {
        const kDist = Math.abs(wKingPos.r - bKingPos.r) + Math.abs(wKingPos.c - bKingPos.c);
        if (score > 0) {
          const edgeDist = Math.abs(bKingPos.r - 3.5) + Math.abs(bKingPos.c - 3.5);
          score += Math.round(edgeDist * 14 + (14 - kDist) * 7);
        } else {
          const edgeDist = Math.abs(wKingPos.r - 3.5) + Math.abs(wKingPos.c - 3.5);
          score -= Math.round(edgeDist * 14 + (14 - kDist) * 7);
        }
      }

      return score;
    }

    function ttKey(chess) {
      const parts = chess.fen().split(" ");
      return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
    }

    function moveKey(m) {
      return m.from + m.to + (m.promotion || "");
    }

    function orderMoves(moves, ttBestKey, ply, killers, history) {
      const k1 = killers[ply] ? killers[ply][0] : null;
      const k2 = killers[ply] ? killers[ply][1] : null;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const mk = moveKey(m);
        let s = 0;
        if (ttBestKey && mk === ttBestKey) {
          s = 1000000;
        } else if (m.captured) {
          s = 100000 + 10 * (PIECE_VALUES[m.captured] || 100) - (PIECE_VALUES[m.piece] || 100);
        } else if (m.promotion) {
          s = 90000 + (PIECE_VALUES[m.promotion] || 800);
        } else if (k1 && mk === k1) {
          s = 45000;
        } else if (k2 && mk === k2) {
          s = 40000;
        } else {
          s = history.get(mk) || 0;
          if (m.san && m.san.indexOf("+") !== -1) s += 800;
        }
        m._s = s;
      }
      return moves.sort((a, b) => b._s - a._s);
    }

    function isTimedOut(ctx) {
      if (ctx.timedOut) return true;
      if ((++ctx.nodes & 63) === 0 && Date.now() >= ctx.deadline) {
        ctx.timedOut = true;
        return true;
      }
      return false;
    }

    function quiescence(chess, alpha, beta, ctx, qDepth) {
      const inCheck = chess.inCheck();
      const allMoves = chess.moves({ verbose: true });
      if (allMoves.length === 0) {
        return inCheck ? -MATE_SCORE + 50 : 0;
      }

      const color = chess.turn() === "w" ? 1 : -1;
      const standPat = color * evaluatePosition(chess);
      if (qDepth <= 0 || isTimedOut(ctx)) return standPat;

      if (!inCheck) {
        if (standPat >= beta) return beta;
        if (alpha < standPat) alpha = standPat;
      }

      const candidates = inCheck
        ? allMoves
        : allMoves.filter((m) => m.captured || m.promotion);
      orderMoves(candidates, null, 0, ctx.killers, ctx.history);

      for (let i = 0; i < candidates.length; i++) {
        const m = candidates[i];
        // Delta pruning for hopeless captures when not in check
        if (!inCheck && !m.promotion && m.captured && standPat + (PIECE_VALUES[m.captured] || 100) + 180 < alpha) {
          continue;
        }
        chess.move(m);
        const score = -quiescence(chess, -beta, -alpha, ctx, qDepth - 1);
        chess.undo();
        if (ctx.timedOut) return alpha;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    function negamax(chess, depth, ply, alpha, beta, ctx, allowNull) {
      if (isTimedOut(ctx)) return alpha;

      const moves = chess.moves({ verbose: true });
      // Terminal mate/stalemate strictly BEFORE FIDE 50-move / draw checks
      if (moves.length === 0) {
        return chess.inCheck() ? -MATE_SCORE + ply : 0;
      }
      if (chess.isDraw() || chess.isThreefoldRepetition()) {
        return 0;
      }

      const inCheck = chess.inCheck();
      const extDepth = depth + (inCheck ? 1 : 0);
      if (extDepth <= 0) {
        return quiescence(chess, alpha, beta, ctx, ctx.qMax);
      }

      const alphaOrig = alpha;
      const key = ttKey(chess);
      const ttEntry = ctx.tt.get(key);
      let ttBest = null;
      if (ttEntry) {
        ttBest = ttEntry.best;
        if (ttEntry.depth >= extDepth && ply > 0) {
          if (ttEntry.flag === 0) return ttEntry.score;
          if (ttEntry.flag === 1 && ttEntry.score > alpha) alpha = ttEntry.score;
          else if (ttEntry.flag === 2 && ttEntry.score < beta) beta = ttEntry.score;
          if (alpha >= beta) return ttEntry.score;
        }
      }

      // Null-move pruning (skip in check or low-material / pawn-only positions)
      if (allowNull && !inCheck && extDepth >= 3 && ply > 0) {
        const fenParts = key.split(" ");
        const piecesOnly = fenParts[0].replace(/[^nbrqNBRQ]/g, "");
        if (piecesOnly.length >= 2 && fenParts[3] === "-") {
          const nullFen = `${fenParts[0]} ${fenParts[1] === "w" ? "b" : "w"} ${fenParts[2]} - 0 1`;
          try {
            const nullChess = new ChessCtor(nullFen);
            const r = extDepth >= 5 ? 3 : 2;
            const nullScore = -negamax(nullChess, extDepth - 1 - r, ply + 1, -beta, -beta + 1, ctx, false);
            if (!ctx.timedOut && nullScore >= beta) return beta;
          } catch (_) {}
        }
      }

      orderMoves(moves, ttBest, ply, ctx.killers, ctx.history);

      let best = -Infinity;
      let bestMoveKey = null;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        chess.move(m);

        let ev;
        const isQuiet = !m.captured && !m.promotion && !inCheck;
        if (i === 0) {
          ev = -negamax(chess, extDepth - 1, ply + 1, -beta, -alpha, ctx, true);
        } else {
          // Late Move Reduction on late quiet moves
          const reduce = isQuiet && extDepth >= 3 && i >= 4 && !chess.inCheck() ? 1 : 0;
          ev = -negamax(chess, extDepth - 1 - reduce, ply + 1, -alpha - 1, -alpha, ctx, true);
          if (!ctx.timedOut && ev > alpha && (reduce > 0 || ev < beta)) {
            ev = -negamax(chess, extDepth - 1, ply + 1, -beta, -alpha, ctx, true);
          }
        }
        chess.undo();

        if (ctx.timedOut) return alpha;

        if (ev > best) {
          best = ev;
          bestMoveKey = moveKey(m);
        }
        if (ev > alpha) alpha = ev;
        if (alpha >= beta) {
          if (!m.captured && !m.promotion) {
            const mk = moveKey(m);
            const row = ctx.killers[ply] || (ctx.killers[ply] = [null, null]);
            if (row[0] !== mk) {
              row[1] = row[0];
              row[0] = mk;
            }
            ctx.history.set(mk, (ctx.history.get(mk) || 0) + extDepth * extDepth);
          }
          break;
        }
      }

      if (ctx.tt.size < MAX_TT_SIZE) {
        const flag = best <= alphaOrig ? 2 : best >= beta ? 1 : 0;
        ctx.tt.set(key, { depth: extDepth, score: best, flag, best: bestMoveKey });
      }
      return best;
    }

    function chooseBestMove(fen, difficulty = 2) {
      const chess = new ChessCtor(fen);
      const { level, cfg } = getProfile(difficulty);
      const rootMoves = chess.moves({ verbose: true });
      if (!rootMoves.length) return null;

      const ctx = {
        nodes: 0,
        timedOut: false,
        qMax: cfg.jsQDepth,
        deadline: Date.now() + cfg.jsTime,
        tt: new Map(),
        killers: [],
        history: new Map()
      };

      let bestMove = rootMoves[0];
      let bestScored = rootMoves.map((m) => ({ move: m, score: -Infinity }));

      for (let depth = 1; depth <= cfg.jsDepth; depth++) {
        orderMoves(rootMoves, bestMove ? moveKey(bestMove) : null, 0, ctx.killers, ctx.history);
        let iterBestMove = rootMoves[0];
        let iterBestScore = -Infinity;
        let alpha = -Infinity;
        const iterResults = [];
        let aborted = false;

        for (let i = 0; i < rootMoves.length; i++) {
          const m = rootMoves[i];
          chess.move(m);
          let score;
          if (i === 0 || level === 1) {
            score = -negamax(chess, depth - 1, 1, -Infinity, -alpha, ctx, true);
          } else {
            score = -negamax(chess, depth - 1, 1, -alpha - 1, -alpha, ctx, true);
            if (!ctx.timedOut && score > alpha) {
              score = -negamax(chess, depth - 1, 1, -Infinity, -alpha, ctx, true);
            }
          }
          chess.undo();

          if (ctx.timedOut) {
            aborted = true;
            break;
          }

          iterResults.push({ move: m, score });
          if (score > iterBestScore) {
            iterBestScore = score;
            iterBestMove = m;
          }
          if (level > 1 && score > alpha) {
            alpha = score;
          }
        }

        if (!aborted && iterResults.length === rootMoves.length) {
          iterResults.sort((a, b) => b.score - a.score);
          bestScored = iterResults;
          bestMove = iterResults[0].move;
          if (iterResults[0].score >= MATE_SCORE - 50) break;
        } else {
          if (aborted && iterBestMove && iterBestScore > (bestScored[0]?.score ?? -Infinity)) {
            bestMove = iterBestMove;
          }
          break;
        }
      }

      let picked = bestMove;
      if (level === 1 && bestScored.length > 1) {
        const pool = bestScored.slice(0, Math.min(3, bestScored.length));
        const capPool = pool.filter((x) => x.score >= bestScored[0].score - 110);
        const usable = capPool.length ? capPool : [bestScored[0]];
        picked = usable[Math.floor(Math.random() * usable.length)].move;
      }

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

  // ---------- Layer 1A: Stockfish 10 UCI Worker (Primary when online) ----------
  let sfWorker = null;
  let sfState = "idle"; // idle | loading | ready | broken
  let sfWaiters = [];
  let activeSfJob = null;

  function resolveSfWaiters(ok) {
    const list = sfWaiters;
    sfWaiters = [];
    list.forEach((fn) => fn(ok));
  }

  function validateUciMove(fen, uciMove) {
    if (!uciMove || uciMove === "(none)" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uciMove)) {
      return null;
    }
    const Chess = window.ShidoLibs && window.ShidoLibs.Chess;
    if (!Chess) return null;
    try {
      const c = new Chess(fen);
      const res = c.move({
        from: uciMove.slice(0, 2),
        to: uciMove.slice(2, 4),
        promotion: uciMove.length > 4 ? uciMove[4] : undefined
      });
      return res
        ? { from: res.from, to: res.to, promotion: res.promotion || undefined }
        : null;
    } catch (_) {
      return null;
    }
  }

  function ensureStockfishWorker() {
    if (sfState === "broken" || typeof Worker === "undefined" || typeof Blob === "undefined") {
      return null;
    }
    if (window.location && window.location.protocol === "file:") {
      sfState = "broken";
      return null;
    }
    if (sfWorker) return sfWorker;

    sfState = "loading";
    try {
      const code = `importScripts("${STOCKFISH_URL}");`;
      const blobUrl = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      sfWorker = new Worker(blobUrl);
      URL.revokeObjectURL(blobUrl);

      const loadTimeout = setTimeout(() => {
        if (sfState === "loading") {
          sfState = "broken";
          resolveSfWaiters(false);
          try {
            if (sfWorker) sfWorker.terminate();
          } catch (_) {}
          sfWorker = null;
        }
      }, 15000);

      sfWorker.onmessage = (e) => {
        const line = String(e.data || "").trim();
        if (!line) return;

        if (line === "uciok") {
          sfWorker.postMessage("setoption name Hash value 32");
          sfWorker.postMessage("isready");
          return;
        }
        if (line === "readyok") {
          if (sfState === "loading") {
            clearTimeout(loadTimeout);
            sfState = "ready";
            resolveSfWaiters(true);
          }
          return;
        }
        if (line.startsWith("bestmove") && activeSfJob) {
          const job = activeSfJob;
          activeSfJob = null;
          clearTimeout(job.timer);
          const tok = line.split(/\s+/)[1] || "";
          job.resolve(validateUciMove(job.fen, tok));
        }
      };

      sfWorker.onerror = () => {
        clearTimeout(loadTimeout);
        sfState = "broken";
        resolveSfWaiters(false);
        if (activeSfJob) {
          const job = activeSfJob;
          activeSfJob = null;
          clearTimeout(job.timer);
          job.resolve(null);
        }
        try {
          if (sfWorker) sfWorker.terminate();
        } catch (_) {}
        sfWorker = null;
      };

      sfWorker.postMessage("uci");
      return sfWorker;
    } catch (_) {
      sfState = "broken";
      resolveSfWaiters(false);
      return null;
    }
  }

  function askStockfish(fen, difficulty) {
    ensureStockfishWorker();
    if (sfState !== "ready" || !sfWorker) return Promise.resolve(null);

    const { level, cfg } = getProfile(difficulty);
    if (activeSfJob) {
      try {
        sfWorker.postMessage("stop");
      } catch (_) {}
      const prev = activeSfJob;
      activeSfJob = null;
      clearTimeout(prev.timer);
      prev.resolve(null);
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (activeSfJob && activeSfJob.resolve === resolve) {
          activeSfJob = null;
          try {
            sfWorker.postMessage("stop");
          } catch (_) {}
          resolve(null);
        }
      }, cfg.sfTime + 1800);

      activeSfJob = { fen, resolve, timer };
      sfWorker.postMessage(`setoption name Skill Level value ${cfg.skill}`);
      sfWorker.postMessage(`setoption name Contempt value ${cfg.contempt}`);
      sfWorker.postMessage(`position fen ${fen}`);
      if (level === 4) {
        sfWorker.postMessage(`go movetime ${cfg.sfTime}`);
      } else {
        sfWorker.postMessage(`go depth ${cfg.sfDepth} movetime ${cfg.sfTime}`);
      }
    });
  }

  // ---------- Layer 1B: Non-Blocking Built-in Worker Fallback ----------
  let aiWorker = null;
  let workerBroken = false;
  let reqSeq = 0;
  const pendingReqs = new Map();

  function getBuiltinWorker() {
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
        `const getProfile = ${getProfile.toString()};`,
        `const LEVEL_PROFILES = ${JSON.stringify(LEVEL_PROFILES)};`,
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

  function chooseBestMoveBuiltinAsync(fen, difficulty) {
    const worker = getBuiltinWorker();
    if (!worker) {
      return Promise.resolve(chooseBestMoveSync(fen, difficulty));
    }
    const { cfg } = getProfile(difficulty);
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
      }, cfg.jsTime + 1500);

      pendingReqs.set(id, { resolve, timer, fen, difficulty });
      worker.postMessage({ id, fen, difficulty });
    });
  }

  async function chooseBestMoveAsync(fen, difficulty = 2) {
    const { level } = getProfile(difficulty);
    // Start loading Stockfish quietly on first AI request; wait briefly only on Hard/Extreme if just started
    if (sfState === "idle") {
      ensureStockfishWorker();
      if (level >= 3 && sfState === "loading") {
        await new Promise((res) => {
          const t = setTimeout(() => res(false), 900);
          sfWaiters.push((ok) => {
            clearTimeout(t);
            res(ok);
          });
        });
      }
    } else if (sfState === "loading" && level >= 3) {
      await new Promise((res) => {
        const t = setTimeout(() => res(false), 500);
        sfWaiters.push((ok) => {
          clearTimeout(t);
          res(ok);
        });
      });
    }

    if (sfState === "ready") {
      const sfMove = await askStockfish(fen, level);
      if (sfMove) return sfMove;
    }
    return chooseBestMoveBuiltinAsync(fen, level);
  }

  // Gently pre-warm Stockfish in the background once page is idle
  if (typeof window !== "undefined") {
    window.addEventListener(
      "shido-libs-ready",
      () => {
        setTimeout(() => ensureStockfishWorker(), 700);
      },
      { once: true }
    );
  }

  window.ChessAI = Object.freeze({
    chooseBestMove: chooseBestMoveSync,
    chooseBestMoveAsync,
    getEngineStatus: () => ({ stockfish: sfState })
  });
})();
