// ============================================================
// KoChess – Stockfish AI Manager
// Integrates Stockfish via Web Worker for solo play.
// Difficulty levels: 1 (easy) to 10 (hardest)
// ============================================================

const StockfishManager = (() => {
  let worker = null;
  let isReady = false;
  let pendingResolve = null;
  let currentDifficulty = 1;
  let engineOutput = '';
  let initialized = false;

  // Skill level mapping (1–10 → Stockfish skill 0–20)
  // Also adjust depth
  const SKILL_MAP = [0, 0, 2, 4, 6, 8, 10, 13, 16, 20];
  const DEPTH_MAP = [1, 2, 4, 6, 8, 10, 12, 14, 16, 20];

  function init() {
    return new Promise((resolve, reject) => {
      if (initialized) {
        resolve();
        return;
      }

      try {
        // Create a Web Worker that loads stockfish
        const workerCode = `
          importScripts('/stockfish/stockfish-nnue-16.js');
        `;

        // Actually, stockfish-nnue-16.js exposes Stockfish as a global in worker context
        // We need to use the -no-Worker variant since we manage the worker ourselves
        // Actually let's use the single-threaded variant and post messages directly

        // For simplicity, let's use a different approach:
        // The stockfish-nnue-16.js when loaded in a worker auto-initializes as UCI engine
        // We just need to create the worker pointing to the script

        worker = new Worker('/stockfish/stockfish-nnue-16.js');

        worker.onmessage = (e) => {
          const msg = e.data || e;
          const text = typeof msg === 'string' ? msg : '';

          if (text.includes('uciok') || text.includes('readyok')) {
            if (!isReady) {
              isReady = true;
              initialized = true;
              // Set UCI options after init
              sendCommand('setoption name UCI_LimitStrength value true');
              setDifficulty(currentDifficulty);
              resolve();
            }
          }

          if (pendingResolve && text.includes('bestmove')) {
            const match = text.match(/bestmove\s+(\S+)/);
            if (match) {
              const move = match[1];
              pendingResolve(move);
              pendingResolve = null;
            }
          }
        };

        worker.onerror = (err) => {
          console.error('Stockfish worker error:', err);
          if (!initialized) reject(err);
        };

        // Initialize UCI
        sendCommand('uci');
        sendCommand('isready');

        // Timeout fallback
        setTimeout(() => {
          if (!initialized) {
            initialized = true;
            isReady = true;
            resolve(); // proceed anyway, will use fallback AI
          }
        }, 5000);

      } catch (err) {
        console.warn('Stockfish worker creation failed, using fallback AI:', err);
        initialized = true;
        isReady = true;
        resolve();
      }
    });
  }

  function sendCommand(cmd) {
    if (worker) {
      worker.postMessage(cmd);
    }
  }

  function setDifficulty(level) {
    currentDifficulty = Math.max(1, Math.min(10, level));
    const skill = SKILL_MAP[currentDifficulty - 1];
    const depth = DEPTH_MAP[currentDifficulty - 1];
    sendCommand(`setoption name Skill Level value ${skill}`);
    sendCommand(`setoption name UCI_Elo value ${1320 + (currentDifficulty - 1) * 100}`);
  }

  function fenFromState(state) {
    // Build FEN from game state
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r * 8 + c];
        if (piece) {
          if (empty > 0) { fen += empty; empty = 0; }
          let ch = piece.type;
          // Custom pieces use P (pawn) as placeholder in FEN for compatibility
          if (!'KQRBNP'.includes(ch)) ch = 'P';
          fen += piece.color === 'w' ? ch : ch.toLowerCase();
        } else {
          empty++;
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }

    fen += state.turn === 'w' ? ' w ' : ' b ';

    let castling = '';
    if (state.castling.wK) castling += 'K';
    if (state.castling.wQ) castling += 'Q';
    if (state.castling.bK) castling += 'k';
    if (state.castling.bQ) castling += 'q';
    if (!castling) castling = '-';
    fen += castling + ' ';

    if (state.enPassant) {
      fen += String.fromCharCode(97 + state.enPassant.c) + (8 - state.enPassant.r) + ' ';
    } else {
      fen += '- ';
    }
    fen += state.halfMoves + ' ' + state.fullMoves;
    return fen;
  }

  function getBestMove(state) {
    return new Promise((resolve) => {
      if (!isReady || !worker) {
        resolve(fallbackAI(state));
        return;
      }

      const fen = fenFromState(state);
      sendCommand('position fen ' + fen);
      const depth = DEPTH_MAP[currentDifficulty - 1];
      sendCommand(`go depth ${depth} movetime ${500 + currentDifficulty * 300}`);

      // Safety timeout
      const timeout = setTimeout(() => {
        if (pendingResolve) {
          pendingResolve = null;
          resolve(fallbackAI(state));
        }
      }, 5000);

      pendingResolve = (move) => {
        clearTimeout(timeout);
        resolve(move);
      };
    });
  }

  // ---- Fallback AI ----
  function fallbackAI(state) {
    // Simple evaluation-based move picker
    const allMoves = ChessEngine.getAllLegalMoves(state, state.turn);
    if (allMoves.length === 0) return null;

    // Sort by simple material gain + randomness for difficulty
    allMoves.sort((a, b) => {
      const scoreA = simpleEval(state, a);
      const scoreB = simpleEval(state, b);
      // Add randomness inversely proportional to difficulty
      const noise = (Math.random() - 0.5) * (20 - currentDifficulty * 2);
      return (scoreB + noise) - (scoreA + noise);
    });

    const best = allMoves[0];
    const from = String.fromCharCode(97 + best.fromC) + (8 - best.fromR);
    const to = String.fromCharCode(97 + best.toC) + (8 - best.toR);
    return from + to + (best.extra && best.extra.promotion ? 'q' : '');
  }

  function simpleEval(state, move) {
    let score = 0;
    const targetPiece = state.board[move.toR * 8 + move.toC];
    if (targetPiece) score += ChessEngine.getPieceValue(targetPiece) * 10;
    // Prefer center control
    const centerDist = Math.abs(move.toR - 3.5) + Math.abs(move.toC - 3.5);
    score += (7 - centerDist);
    // Prefer developing pieces
    const movingPiece = state.board[move.fromR * 8 + move.fromC];
    if (movingPiece && (movingPiece.type === 'N' || movingPiece.type === 'B')) score += 2;
    return score;
  }

  function destroy() {
    if (worker) {
      worker.terminate();
      worker = null;
      isReady = false;
      initialized = false;
    }
  }

  return { init, setDifficulty, getBestMove, destroy, isReady: () => isReady };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StockfishManager;
