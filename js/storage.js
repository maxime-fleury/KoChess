// ============================================================
// KoChess – Storage Manager
// Save / load custom pieces, game state, settings
// ============================================================

const StorageManager = (() => {
  const KEYS = {
    CUSTOM_PIECES: 'kochess_custom_pieces',
    GAME_STATE: 'kochess_game_state',
    SETTINGS: 'kochess_settings',
  };

  // ---- Custom pieces ----
  function saveCustomPieces(pieces) {
    try {
      localStorage.setItem(KEYS.CUSTOM_PIECES, JSON.stringify(pieces));
    } catch (e) { /* ignore */ }
  }

  function loadCustomPieces() {
    try {
      const data = localStorage.getItem(KEYS.CUSTOM_PIECES);
      return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
  }

  function addCustomPiece(piece) {
    const pieces = loadCustomPieces();
    // Check for duplicate name
    const existing = pieces.findIndex(p => p.name === piece.name);
    if (existing >= 0) {
      pieces[existing] = piece; // update
    } else {
      pieces.push(piece);
    }
    saveCustomPieces(pieces);
    return pieces;
  }

  function deleteCustomPiece(name) {
    const pieces = loadCustomPieces().filter(p => p.name !== name);
    saveCustomPieces(pieces);
    return pieces;
  }

  // ---- Game state ----
  function saveGameState(state) {
    try {
      // We can't serialize functions, so save only data
      const serializable = {
        board: state.board,
        turn: state.turn,
        castling: state.castling,
        enPassant: state.enPassant,
        halfMoves: state.halfMoves,
        fullMoves: state.fullMoves,
        history: state.history,
        capturedWhite: state.capturedWhite,
        capturedBlack: state.capturedBlack,
        gameOver: state.gameOver,
        result: state.result,
        resultReason: state.resultReason,
      };
      localStorage.setItem(KEYS.GAME_STATE, JSON.stringify(serializable));
    } catch (e) { /* ignore */ }
  }

  function loadGameState() {
    try {
      const data = localStorage.getItem(KEYS.GAME_STATE);
      if (data) {
        const parsed = JSON.parse(data);
        return ChessEngine.createGameState(); // merge? for now just return null
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function clearGameState() {
    localStorage.removeItem(KEYS.GAME_STATE);
  }

  // ---- Settings ----
  function saveSettings(settings) {
    try {
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) { /* ignore */ }
  }

  function loadSettings() {
    try {
      const data = localStorage.getItem(KEYS.SETTINGS);
      return data ? JSON.parse(data) : { difficulty: 1, soundEnabled: true, showHints: true };
    } catch (e) {
      return { difficulty: 1, soundEnabled: true, showHints: true };
    }
  }

  return {
    saveCustomPieces, loadCustomPieces, addCustomPiece, deleteCustomPiece,
    saveGameState, loadGameState, clearGameState,
    saveSettings, loadSettings,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StorageManager;
