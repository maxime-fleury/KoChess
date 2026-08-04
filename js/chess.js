// ============================================================
// KoChess – Core Chess Engine
// Full rules: moves, check, checkmate, stalemate, castling,
// en passant, promotion, 50-move rule, threefold repetition.
// ============================================================

const ChessEngine = (() => {
  // ---- Constants ----
  const WHITE = 'w';
  const BLACK = 'b';

  const PIECES = { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: 'P' };

  // Piece values (base)
  const BASE_VALUES = { K: 0, Q: 9, R: 5, B: 3, N: 3, P: 1 };

  // ---- Board utils ----
  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function posToIdx(r, c) { return r * 8 + c; }
  function idxToPos(i) { return { r: Math.floor(i / 8), c: i % 8 }; }

  // ---- Create initial board ----
  function createBoard() {
    const board = Array(64).fill(null);
    const backRank = [PIECES.R, PIECES.N, PIECES.B, PIECES.Q, PIECES.K, PIECES.B, PIECES.N, PIECES.R];
    for (let c = 0; c < 8; c++) {
      board[posToIdx(0, c)] = { type: backRank[c], color: BLACK, level: 0 };
      board[posToIdx(1, c)] = { type: PIECES.P, color: BLACK, level: 0 };
      board[posToIdx(6, c)] = { type: PIECES.P, color: WHITE, level: 0 };
      board[posToIdx(7, c)] = { type: backRank[c], color: WHITE, level: 0 };
    }
    return board;
  }

  // ---- Game state ----
  function createGameState() {
    return {
      board: createBoard(),
      turn: WHITE,
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,       // { r, c } of the en-passant target square
      halfMoves: 0,          // 50-move rule counter
      fullMoves: 1,
      history: [],           // for undo / repetition
      capturedWhite: [],     // captured white pieces (for RPG)
      capturedBlack: [],     // captured black pieces
      inCheck: false,
      gameOver: false,
      result: null,          // 'white', 'black', 'draw'
      resultReason: '',
    };
  }

  // ---- Clone state (for move simulation) ----
  function cloneState(state) {
    return {
      board: state.board.map(p => p ? { ...p } : null),
      turn: state.turn,
      castling: { ...state.castling },
      enPassant: state.enPassant ? { ...state.enPassant } : null,
      halfMoves: state.halfMoves,
      fullMoves: state.fullMoves,
      history: [...state.history],
      capturedWhite: [...state.capturedWhite],
      capturedBlack: [...state.capturedBlack],
      inCheck: state.inCheck,
      gameOver: state.gameOver,
      result: state.result,
      resultReason: state.resultReason,
    };
  }

  // ---- FEN-style board hash for repetition detection ----
  function boardHash(state) {
    let h = state.turn;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      h += (p ? p.color + p.type + p.level : '--') + '|';
    }
    h += '|' + state.castling.wK + state.castling.wQ + state.castling.bK + state.castling.bQ;
    return h;
  }

  // ---- Check if square is attacked by opponent ----
  function isSquareAttacked(state, r, c, byColor) {
    const opponentColor = byColor === WHITE ? BLACK : WHITE;

    // Check all opponent pieces to see if any can attack (r,c)
    for (let i = 0; i < 64; i++) {
      const piece = state.board[i];
      if (!piece || piece.color !== opponentColor) continue;
      const pos = idxToPos(i);

      const moves = getRawMoves(state, pos.r, pos.c, piece);
      for (const m of moves) {
        if (m.r === r && m.c === c) return true;
      }
    }
    return false;
  }

  // ---- Get raw (pseudo-legal) moves for one piece ----
  function getRawMoves(state, r, c, piece) {
    const moves = [];
    const color = piece.color;
    const type = piece.type;
    const dir = color === WHITE ? -1 : 1; // pawn direction

    function addMove(tr, tc) {
      if (!inBounds(tr, tc)) return;
      const target = state.board[posToIdx(tr, tc)];
      if (target && target.color === color) return; // can't capture own piece
      moves.push({ r: tr, c: tc });
    }

    function slideMoves(dr, dc) {
      for (let i = 1; i < 8; i++) {
        const tr = r + dr * i;
        const tc = c + dc * i;
        if (!inBounds(tr, tc)) break;
        const target = state.board[posToIdx(tr, tc)];
        if (target && target.color === color) break;
        moves.push({ r: tr, c: tc });
        if (target) break; // stop after capture
      }
    }

    switch (type) {
      case PIECES.P:
        // Forward one
        const fwd = r + dir;
        if (inBounds(fwd, c) && !state.board[posToIdx(fwd, c)]) {
          moves.push({ r: fwd, c });
          // Forward two from start
          const startRow = color === WHITE ? 6 : 1;
          const fwd2 = r + 2 * dir;
          if (r === startRow && !state.board[posToIdx(fwd2, c)]) {
            moves.push({ r: fwd2, c });
          }
        }
        // Captures
        for (const dc of [-1, 1]) {
          const tc = c + dc;
          if (!inBounds(fwd, tc)) continue;
          const target = state.board[posToIdx(fwd, tc)];
          if (target && target.color !== color) {
            moves.push({ r: fwd, c: tc });
          }
          // En passant
          if (state.enPassant && state.enPassant.r === fwd && state.enPassant.c === tc) {
            moves.push({ r: fwd, c: tc, enPassant: true });
          }
        }
        break;

      case PIECES.N:
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          addMove(r + dr, c + dc);
        }
        break;

      case PIECES.B:
        for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) slideMoves(dr, dc);
        break;

      case PIECES.R:
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) slideMoves(dr, dc);
        break;

      case PIECES.Q:
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) slideMoves(dr, dc);
        break;

      case PIECES.K:
        for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) addMove(r + dr, c + dc);
        // Castling
        if (color === WHITE && r === 7 && c === 4) {
          if (state.castling.wK && !state.board[posToIdx(7,5)] && !state.board[posToIdx(7,6)]
              && !isSquareAttacked(state, 7, 4, WHITE) && !isSquareAttacked(state, 7, 5, WHITE) && !isSquareAttacked(state, 7, 6, WHITE)) {
            moves.push({ r: 7, c: 6, castle: 'kingside' });
          }
          if (state.castling.wQ && !state.board[posToIdx(7,3)] && !state.board[posToIdx(7,2)] && !state.board[posToIdx(7,1)]
              && !isSquareAttacked(state, 7, 4, WHITE) && !isSquareAttacked(state, 7, 3, WHITE) && !isSquareAttacked(state, 7, 2, WHITE)) {
            moves.push({ r: 7, c: 2, castle: 'queenside' });
          }
        }
        if (color === BLACK && r === 0 && c === 4) {
          if (state.castling.bK && !state.board[posToIdx(0,5)] && !state.board[posToIdx(0,6)]
              && !isSquareAttacked(state, 0, 4, BLACK) && !isSquareAttacked(state, 0, 5, BLACK) && !isSquareAttacked(state, 0, 6, BLACK)) {
            moves.push({ r: 0, c: 6, castle: 'kingside' });
          }
          if (state.castling.bQ && !state.board[posToIdx(0,3)] && !state.board[posToIdx(0,2)] && !state.board[posToIdx(0,1)]
              && !isSquareAttacked(state, 0, 4, BLACK) && !isSquareAttacked(state, 0, 3, BLACK) && !isSquareAttacked(state, 0, 2, BLACK)) {
            moves.push({ r: 0, c: 2, castle: 'queenside' });
          }
        }
        break;

      default:
        // Custom piece — delegate to movement pattern
        const pattern = getCustomPieceMoves(type);
        if (pattern) {
          for (const pat of pattern) {
            applyPattern(moves, state, r, c, color, pat);
          }
        }
        break;
    }
    return moves;
  }

  // ---- Apply a custom movement pattern ----
  function applyPattern(moves, state, r, c, color, pattern) {
    const { dr, dc, action, maxSteps } = pattern;
    const steps = action === 'unlimited' ? (maxSteps || 7) : 1;

    for (let i = 1; i <= steps; i++) {
      const tr = r + dr * i;
      const tc = c + dc * i;
      if (!inBounds(tr, tc)) break;
      const target = state.board[posToIdx(tr, tc)];

      if (target && target.color === color) break;

      switch (action) {
        case 'move':
          if (!target) moves.push({ r: tr, c: tc });
          if (target) return; // stop at piece
          break;
        case 'capture':
          if (target) moves.push({ r: tr, c: tc });
          if (target) return;
          break;
        case 'moveCapture':
          moves.push({ r: tr, c: tc });
          if (target) return;
          break;
        case 'jump':
          if (!target || target.color !== color) moves.push({ r: tr, c: tc });
          break;
        case 'unlimited':
          moves.push({ r: tr, c: tc });
          if (target) return;
          break;
        default:
          if (!target || target.color !== color) moves.push({ r: tr, c: tc });
          if (target) return;
          break;
      }
    }
  }

  // ---- Get legal moves for a piece at (r,c) ----
  function getLegalMoves(state, r, c) {
    const piece = state.board[posToIdx(r, c)];
    if (!piece || piece.color !== state.turn) return [];

    const rawMoves = getRawMoves(state, r, c, piece);
    return rawMoves.filter(move => {
      const sim = simulateMove(state, r, c, move.r, move.c, move);
      return sim !== null;
    });
  }

  // ---- Simulate a move and return new state (null if illegal) ----
  function simulateMove(state, fromR, fromC, toR, toC, extra = {}) {
    const sim = cloneState(state);
    const fromIdx = posToIdx(fromR, fromC);
    const toIdx = posToIdx(toR, toC);
    const piece = sim.board[fromIdx];
    if (!piece) return null;

    // Execute the move
    sim.board[toIdx] = piece;
    sim.board[fromIdx] = null;

    // Handle en passant capture
    if (extra.enPassant) {
      const capturedR = sim.turn === WHITE ? toR + 1 : toR - 1;
      sim.board[posToIdx(capturedR, toC)] = null;
    }

    // Handle castling (key is "castle", not "castlE")
    if (extra.castle === 'kingside') {
      const rookR = sim.turn === WHITE ? 7 : 0;
      sim.board[posToIdx(rookR, 5)] = sim.board[posToIdx(rookR, 7)];
      sim.board[posToIdx(rookR, 7)] = null;
    }
    if (extra.castle === 'queenside') {
      const rookR = sim.turn === WHITE ? 7 : 0;
      sim.board[posToIdx(rookR, 3)] = sim.board[posToIdx(rookR, 0)];
      sim.board[posToIdx(rookR, 0)] = null;
    }

    // Update castling rights
    if (piece.type === PIECES.K) {
      if (piece.color === WHITE) { sim.castling.wK = false; sim.castling.wQ = false; }
      else { sim.castling.bK = false; sim.castling.bQ = false; }
    }
    if (piece.type === PIECES.R) {
      if (fromR === 7 && fromC === 0) sim.castling.wQ = false;
      if (fromR === 7 && fromC === 7) sim.castling.wK = false;
      if (fromR === 0 && fromC === 0) sim.castling.bQ = false;
      if (fromR === 0 && fromC === 7) sim.castling.bK = false;
    }
    // If a rook is captured on its starting square
    if (toR === 7 && toC === 0) sim.castling.wQ = false;
    if (toR === 7 && toC === 7) sim.castling.wK = false;
    if (toR === 0 && toC === 0) sim.castling.bQ = false;
    if (toR === 0 && toC === 7) sim.castling.bK = false;

    // Check if own king is in check after the move
    // state.turn is still the original color (not yet switched)
    const kingPos = findKing(sim, state.turn);
    if (!kingPos || isSquareAttacked(sim, kingPos.r, kingPos.c, state.turn)) return null;

    // Switch turn
    sim.turn = sim.turn === WHITE ? BLACK : WHITE;
    return sim;
  }

  // ---- Execute a move on the actual state ----
  function makeMove(state, fromR, fromC, toR, toC, extra = {}) {
    const fromIdx = posToIdx(fromR, fromC);
    const toIdx = posToIdx(toR, toC);
    const piece = state.board[fromIdx];
    const captured = state.board[toIdx];
    if (!piece) return;

    // Store history for undo / repetition
    state.history.push({
      fromR, fromC, toR, toC,
      piece: { ...piece },
      captured: captured ? { ...captured } : null,
      castling: { ...state.castling },
      enPassant: state.enPassant ? { ...state.enPassant } : null,
      halfMoves: state.halfMoves,
      fullMoves: state.fullMoves,
      enPassantCapture: extra.enPassant || false,
      castle: extra.castle || null,
    });

    // Execute
    state.board[toIdx] = piece;
    state.board[fromIdx] = null;

    // En passant capture
    if (extra.enPassant) {
      const capR = state.turn === WHITE ? toR + 1 : toR - 1;
      const capPiece = state.board[posToIdx(capR, toC)];
      if (capPiece) {
        if (capPiece.color === WHITE) state.capturedWhite.push({ ...capPiece });
        else state.capturedBlack.push({ ...capPiece });
      }
      state.board[posToIdx(capR, toC)] = null;
    }

    // Castling (key is "castle", not "castlE")
    if (extra.castle === 'kingside') {
      const r = state.turn === WHITE ? 7 : 0;
      state.board[posToIdx(r, 5)] = state.board[posToIdx(r, 7)];
      state.board[posToIdx(r, 7)] = null;
    }
    if (extra.castle === 'queenside') {
      const r = state.turn === WHITE ? 7 : 0;
      state.board[posToIdx(r, 3)] = state.board[posToIdx(r, 0)];
      state.board[posToIdx(r, 0)] = null;
    }

    // Captured piece tracking
    if (captured) {
      if (captured.color === WHITE) state.capturedWhite.push({ ...captured });
      else state.capturedBlack.push({ ...captured });
    }

    // Castling rights
    if (piece.type === PIECES.K) {
      if (piece.color === WHITE) { state.castling.wK = false; state.castling.wQ = false; }
      else { state.castling.bK = false; state.castling.bQ = false; }
    }
    if (piece.type === PIECES.R) {
      if (fromR === 7 && fromC === 0) state.castling.wQ = false;
      if (fromR === 7 && fromC === 7) state.castling.wK = false;
      if (fromR === 0 && fromC === 0) state.castling.bQ = false;
      if (fromR === 0 && fromC === 7) state.castling.bK = false;
    }
    if (toR === 7 && toC === 0) state.castling.wQ = false;
    if (toR === 7 && toC === 7) state.castling.wK = false;
    if (toR === 0 && toC === 0) state.castling.bQ = false;
    if (toR === 0 && toC === 7) state.castling.bK = false;

    // En passant target
    state.enPassant = null;
    if (piece.type === PIECES.P && Math.abs(toR - fromR) === 2) {
      state.enPassant = { r: (fromR + toR) / 2, c: fromC };
    }

    // 50-move rule
    if (piece.type === PIECES.P || captured || extra.enPassant) {
      state.halfMoves = 0;
    } else {
      state.halfMoves++;
    }

    if (state.turn === BLACK) state.fullMoves++;

    // Switch turn
    state.turn = state.turn === WHITE ? BLACK : WHITE;

    // Check for check / checkmate / stalemate
    updateGameStatus(state);
  }

  // ---- Undo last move ----
  function undoMove(state) {
    if (state.history.length === 0) return;
    const h = state.history.pop();
    const fromIdx = posToIdx(h.fromR, h.fromC);
    const toIdx = posToIdx(h.toR, h.toC);

    state.board[fromIdx] = h.piece;
    state.board[toIdx] = h.captured;

    if (h.enPassantCapture) {
      const capR = state.turn === BLACK ? h.toR + 1 : h.toR - 1;
      state.board[posToIdx(capR, h.toC)] = null; // remove phantom pawn
    }
    if (h.castle === 'kingside') {
      const r = state.turn === BLACK ? 7 : 0;
      state.board[posToIdx(r, 7)] = state.board[posToIdx(r, 5)];
      state.board[posToIdx(r, 5)] = null;
    }
    if (h.castle === 'queenside') {
      const r = state.turn === BLACK ? 7 : 0;
      state.board[posToIdx(r, 0)] = state.board[posToIdx(r, 3)];
      state.board[posToIdx(r, 3)] = null;
    }

    state.castling = h.castling;
    state.enPassant = h.enPassant;
    state.halfMoves = h.halfMoves;
    state.fullMoves = h.fullMoves;
    state.turn = state.turn === WHITE ? BLACK : WHITE;
    state.gameOver = false;
    state.result = null;
    state.resultReason = '';
    state.inCheck = false;
    updateGameStatus(state);
  }

  // ---- Find king ----
  function findKing(state, color) {
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p.type === PIECES.K && p.color === color) return idxToPos(i);
    }
    return null;
  }

  // ---- Check if king is in check ----
  function isInCheck(state, color) {
    const king = findKing(state, color);
    if (!king) return false;
    return isSquareAttacked(state, king.r, king.c, color);
  }

  // ---- Check for checkmate / stalemate / draw ----
  function updateGameStatus(state) {
    state.inCheck = isInCheck(state, state.turn);

    // Check if any legal moves exist
    let hasLegalMoves = false;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p.color === state.turn) {
        const pos = idxToPos(i);
        if (getLegalMoves(state, pos.r, pos.c).length > 0) {
          hasLegalMoves = true;
          break;
        }
      }
    }

    if (!hasLegalMoves) {
      state.gameOver = true;
      if (state.inCheck) {
        state.result = state.turn === WHITE ? 'black' : 'white';
        state.resultReason = 'checkmate';
      } else {
        state.result = 'draw';
        state.resultReason = 'stalemate';
      }
    }

    // 50-move rule
    if (state.halfMoves >= 100) {
      state.gameOver = true;
      state.result = 'draw';
      state.resultReason = '50-move rule';
    }

    // Threefold repetition
    const currentHash = boardHash(state);
    let count = 0;
    for (let i = state.history.length - 1; i >= 0; i--) {
      // We need historical hashes for this — simplified: count same positions
      // For a proper implementation, we'd store hashes in history
      count++;
    }
    // Simplified threefold check
    let repCount = 1;
    for (let i = 0; i < state.history.length; i++) {
      const h = state.history[i];
      if (h.boardHash === currentHash) repCount++;
    }
    if (repCount >= 3) {
      state.gameOver = true;
      state.result = 'draw';
      state.resultReason = 'threefold repetition';
    }

    // Store hash for repetition detection
    const lastHistory = state.history[state.history.length - 1];
    if (lastHistory) lastHistory.boardHash = currentHash;
  }

  // ---- Check if a move promotes a pawn ----
  function isPromotion(state, fromR, fromC, toR) {
    const piece = state.board[posToIdx(fromR, fromC)];
    if (!piece || piece.type !== PIECES.P) return false;
    return (piece.color === WHITE && toR === 0) || (piece.color === BLACK && toR === 7);
  }

  // ---- Promote a pawn ----
  function promotePawn(state, r, c, toType) {
    const piece = state.board[posToIdx(r, c)];
    if (piece) piece.type = toType;
  }

  // ---- Get all legal moves for a color ----
  function getAllLegalMoves(state, color) {
    const allMoves = [];
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p.color === color) {
        const pos = idxToPos(i);
        const moves = getLegalMoves(state, pos.r, pos.c);
        for (const m of moves) {
          allMoves.push({ fromR: pos.r, fromC: pos.c, toR: m.r, toC: m.c, extra: m });
        }
      }
    }
    return allMoves;
  }

  // ---- Custom piece registry ----
  let customPiecePatterns = {};

  function registerCustomPiece(typeName, patterns) {
    customPiecePatterns[typeName] = patterns;
  }

  function getCustomPieceMoves(typeName) {
    return customPiecePatterns[typeName] || null;
  }

  function getAllCustomPieces() {
    return Object.keys(customPiecePatterns);
  }

  function loadCustomPieces(pieces) {
    for (const piece of pieces) {
      customPiecePatterns[piece.name] = piece.movements;
    }
  }

  // ---- Get piece value accounting for level ----
  function getPieceValue(piece) {
    if (!piece) return 0;
    const base = BASE_VALUES[piece.type] !== undefined ? BASE_VALUES[piece.type] : 1;
    // Each level adds ~15% to the base value, capped
    const multiplier = 1 + piece.level * 0.15;
    return Math.round(base * multiplier);
  }

  // ---- Get material advantage ----
  function getMaterialCount(state, color) {
    let total = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p.color === color) total += getPieceValue(p);
    }
    return total;
  }

  // ---- Public API ----
  return {
    WHITE, BLACK, PIECES, BASE_VALUES,
    createBoard, createGameState, cloneState,
    inBounds, posToIdx, idxToPos,
    getRawMoves, getLegalMoves, getAllLegalMoves,
    simulateMove, makeMove, undoMove,
    isInCheck, isSquareAttacked, findKing,
    isPromotion, promotePawn,
    updateGameStatus, boardHash,
    registerCustomPiece, getCustomPieceMoves,
    getAllCustomPieces, loadCustomPieces,
    getPieceValue, getMaterialCount,
  };
})();

// ES module / global
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChessEngine;
}
