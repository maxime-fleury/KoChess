// ============================================================
// KoChess – Game Controller
// Click handling, Stockfish AI, pawn promotion, game flow,
// RPG panel, merge system, difficulty selector.
// ============================================================

(function () {
  const E = ChessEngine;
  const B = BoardRenderer;
  const P = PlayerManager;
  const R = RPGSystem;
  const S = StorageManager;

  // ---- State ----
  let gameState = E.createGameState();
  let player = P.load();
  let selectedSquare = null;
  let currentLegalMoves = [];
  let lastMove = null;
  let moveHistoryList = [];
  let isPlayerWhite = true;  // player always white, AI = black
  let aiThinking = false;
  let difficulty = S.loadSettings().difficulty || 1;
  let mergeSlots = [null, null]; // piece types in merge slots
  let promotionCallback = null;

  // ---- DOM refs ----
  const boardContainer = document.getElementById('boardContainer');
  const statusText = document.getElementById('statusText');
  const moveHistory = document.getElementById('moveHistory');
  const pieceCollection = document.getElementById('pieceCollection');
  const mergeSlot1 = document.getElementById('mergeSlot1');
  const mergeSlot2 = document.getElementById('mergeSlot2');
  const mergeResult = document.getElementById('mergeResult');
  const btnMerge = document.getElementById('btnMerge');
  const mergeCost = document.getElementById('mergeCost');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const promoPieces = document.getElementById('promoPieces');
  const difficultyBtns = document.getElementById('difficultyBtns');

  // ---- Init ----
  function init() {
    // Load custom pieces into engine
    const customPieces = S.loadCustomPieces();
    E.loadCustomPieces(customPieces);
    B.registerCustomImages(customPieces);

    // Update player info
    updatePlayerUI();

    // Build difficulty buttons
    for (let i = 1; i <= 10; i++) {
      const btn = document.createElement('button');
      btn.className = `diff-btn${i === difficulty ? ' active' : ''}`;
      btn.textContent = i;
      btn.title = `Niveau ${i}`;
      btn.addEventListener('click', () => setDifficulty(i));
      difficultyBtns.appendChild(btn);
    }

    // Init Stockfish
    StockfishManager.init().then(() => {
      StockfishManager.setDifficulty(difficulty);
    });

    // Render board
    renderBoard();

    // Event listeners
    document.getElementById('btnNewGame').addEventListener('click', newGame);
    document.getElementById('btnUndo').addEventListener('click', undoMove);
    document.getElementById('btnFlip').addEventListener('click', flipBoard);
    document.getElementById('btnResign').addEventListener('click', resign);
    btnMerge.addEventListener('click', doMerge);
    mergeSlot1.addEventListener('click', () => clearMergeSlot(0));
    mergeSlot2.addEventListener('click', () => clearMergeSlot(1));
  }

  // ---- Render board ----
  function renderBoard() {
    const legalSquares = [];
    if (selectedSquare !== null) {
      legalSquares.push(...currentLegalMoves);
    }

    B.renderGameBoard(boardContainer, gameState, {
      selectedSquare,
      legalMoves: legalSquares,
      lastMove,
      onSquareClick: handleSquareClick,
      lightColor: '#e8d5f5',
      darkColor: '#5c2d91',
      highlightColor: 'rgba(255,45,149,0.4)',
      selectedColor: 'rgba(0,229,255,0.4)',
      moveColor: 'rgba(0,229,255,0.4)',
      lastMoveColor: 'rgba(224,64,251,0.25)',
      checkColor: 'rgba(255,23,68,0.55)',
      flipped: !isPlayerWhite,
    });
  }

  // ---- Square click ----
  function handleSquareClick(r, c) {
    if (gameState.gameOver || aiThinking) return;

    const clickedPiece = gameState.board[r * 8 + c];

    // If we have a selected piece and click a legal move
    if (selectedSquare !== null) {
      const move = currentLegalMoves.find(m => m.r === r && m.c === c);
      if (move) {
        // Check for promotion
        if (E.isPromotion(gameState, selectedSquare.r, selectedSquare.c, r)) {
          showPromotionModal(selectedSquare.r, selectedSquare.c, r, c, move);
          return;
        }
        executeMove(selectedSquare.r, selectedSquare.c, r, c, move);
        return;
      }
    }

    // Select a friendly piece
    if (clickedPiece && clickedPiece.color === gameState.turn && clickedPiece.color === E.WHITE) {
      selectPiece(r, c);
    } else {
      deselectPiece();
    }
  }

  function selectPiece(r, c) {
    selectedSquare = { r, c };
    currentLegalMoves = E.getLegalMoves(gameState, r, c);
    renderBoard();
  }

  function deselectPiece() {
    selectedSquare = null;
    currentLegalMoves = [];
    renderBoard();
  }

  // ---- Execute a move ----
  function executeMove(fromR, fromC, toR, toC, extra = {}) {
    const capturedBefore = gameState.board[toR * 8 + toC];
    E.makeMove(gameState, fromR, fromC, toR, toC, extra);
    lastMove = { fromR, fromC, toR, toC };

    // Format move for history
    const piece = gameState.board[toR * 8 + toC];
    const from = String.fromCharCode(97 + fromC) + (8 - fromR);
    const to = String.fromCharCode(97 + toC) + (8 - toR);
    const captured = (capturedBefore || extra.enPassant) ? 'x' : '';
    let notation = piece.type + from + captured + to;
    if (extra.enPassant) notation += ' e.p.';
    if (extra.castle) notation = extra.castle === 'kingside' ? 'O-O' : 'O-O-O';

    moveHistoryList.push(notation);
    updateMoveHistory();

    deselectPiece();
    renderBoard();
    updateStatus();

    if (gameState.gameOver) {
      handleGameOver();
      return;
    }

    // AI turn
    if (gameState.turn === E.BLACK) {
      doAIMove();
    }
  }

  // ---- AI Move ----
  async function doAIMove() {
    aiThinking = true;
    statusText.innerHTML = '<span class="glow-purple">🤖 Stockfish réfléchit...</span>';
    updateStatusLine();

    try {
      const bestMove = await StockfishManager.getBestMove(gameState);
      if (bestMove) {
        const fromC = bestMove.charCodeAt(0) - 97;
        const fromR = 8 - parseInt(bestMove[1]);
        const toC = bestMove.charCodeAt(2) - 97;
        const toR = 8 - parseInt(bestMove[3]);
        const promotion = bestMove.length > 4 ? bestMove[4].toUpperCase() : null;

        const movingPiece = gameState.board[fromR * 8 + fromC];
        if (!movingPiece) { aiThinking = false; return; }

        const extra = {};
        if (promotion) extra.promotion = promotion;

        // Check if it's en passant
        const rawMoves = E.getRawMoves(gameState, fromR, fromC, movingPiece);
        const matchedMove = rawMoves.find(m => m.r === toR && m.c === toC);
        if (matchedMove) Object.assign(extra, matchedMove);

        if (E.isPromotion(gameState, fromR, fromC, toR)) {
          E.makeMove(gameState, fromR, fromC, toR, toC, extra);
          E.promotePawn(gameState, toR, toC, promotion || 'Q');
        } else {
          E.makeMove(gameState, fromR, fromC, toR, toC, extra);
        }

        lastMove = { fromR, fromC, toR, toC };
        moveHistoryList.push(bestMove);
        updateMoveHistory();

        renderBoard();
        updateStatus();
      }
    } catch (e) {
      console.error('AI error:', e);
    }

    aiThinking = false;

    if (gameState.gameOver) {
      handleGameOver();
    }
  }

  // ---- Game Over ----
  function handleGameOver() {
    updateStatus();

    let title = '';
    let subtitle = '';
    let emoji = '';

    if (gameState.result === 'white') {
      title = '🏆 VICTOIRE !';
      subtitle = `Échec et mat ! +${100 + Math.floor(Math.random() * 50)} points`;
      emoji = '👑';
      P.recordWin(player);
    } else if (gameState.result === 'black') {
      title = '💀 DÉFAITE';
      subtitle = 'Vous avez perdu... +10 pts de consolation';
      emoji = '😢';
      P.recordLoss(player);
    } else {
      title = '🤝 MATCH NUL';
      subtitle = gameState.resultReason;
      emoji = '🕊️';
      P.recordDraw(player);
    }

    updatePlayerUI();

    gameOverOverlay.innerHTML = `
      <div class="game-over-card">
        <div style="font-size:4rem">${emoji}</div>
        <h3 class="glow-pink">${title}</h3>
        <p class="text-secondary">${subtitle}</p>
        <p class="glow-gold">⭐ ${player.points} points</p>
        <button class="btn-ngnl btn-ngnl-pink mt-3" onclick="document.getElementById('gameOverOverlay').style.display='none';window._koNewGame()">🔄 Nouvelle Partie</button>
      </div>
    `;
    gameOverOverlay.style.display = 'flex';
    window._koNewGame = newGame;
  }

  // ---- Promotion Modal ----
  function showPromotionModal(fromR, fromC, toR, toC, extra) {
    const promoTypes = ['Q', 'R', 'B', 'N'];
    promoPieces.innerHTML = '';

    for (const type of promoTypes) {
      const div = document.createElement('div');
      div.className = 'promo-piece';
      const url = B.getPieceUrl({ color: 'w', type });
      if (url) {
        div.innerHTML = `<img src="${url}" alt="${type}">`;
      } else {
        div.textContent = type;
      }
      div.addEventListener('click', () => {
        const modalEl = document.getElementById('promoModal');
        const modal = bootstrap.Modal.getInstance(modalEl);
        modal.hide();
        E.makeMove(gameState, fromR, fromC, toR, toC, extra);
        E.promotePawn(gameState, toR, toC, type);
        lastMove = { fromR, fromC, toR, toC };
        moveHistoryList.push(String.fromCharCode(97 + fromC) + (8 - fromR) + String.fromCharCode(97 + toC) + (8 - toR) + '=' + type);
        updateMoveHistory();
        deselectPiece();
        renderBoard();
        updateStatus();
        if (gameState.turn === E.BLACK && !gameState.gameOver) doAIMove();
        if (gameState.gameOver) handleGameOver();
      });
      promoPieces.appendChild(div);
    }

    const modal = new bootstrap.Modal(document.getElementById('promoModal'));
    modal.show();
  }

  // ---- New Game ----
  function newGame() {
    gameState = E.createGameState();
    selectedSquare = null;
    currentLegalMoves = [];
    lastMove = null;
    moveHistoryList = [];
    aiThinking = false;
    gameOverOverlay.style.display = 'none';
    renderBoard();
    updateStatus();
    updateMoveHistory();
  }

  function undoMove() {
    if (aiThinking || gameState.gameOver || gameState.history.length === 0) return;
    // Undo AI move, then player move (2 moves if both played)
    E.undoMove(gameState);
    if (gameState.history.length > 0) {
      E.undoMove(gameState);
    }
    if (moveHistoryList.length > 0) moveHistoryList.pop();
    if (moveHistoryList.length > 0) moveHistoryList.pop();
    lastMove = null;
    deselectPiece();
    renderBoard();
    updateStatus();
    updateMoveHistory();
  }

  function flipBoard() {
    isPlayerWhite = !isPlayerWhite;
    renderBoard();
  }

  function resign() {
    gameState.gameOver = true;
    gameState.result = 'black';
    gameState.resultReason = 'abandon';
    updatePlayerUI();
    renderBoard();
    handleGameOver();
  }

  // ---- Difficulty ----
  function setDifficulty(level) {
    difficulty = level;
    StockfishManager.setDifficulty(level);
    S.saveSettings({ ...S.loadSettings(), difficulty: level });
    document.querySelectorAll('#difficultyBtns .diff-btn').forEach((b, i) => {
      b.classList.toggle('active', i + 1 === level);
    });
  }

  // ---- UI Updates ----
  function updateStatus() {
    if (gameState.gameOver) {
      if (gameState.result === 'white') {
        statusText.innerHTML = '<span class="glow-gold">🏆 Échec et mat ! Vous avez gagné !</span>';
      } else if (gameState.result === 'draw') {
        statusText.innerHTML = '<span class="glow-purple">🤝 Match nul — ' + gameState.resultReason + '</span>';
      } else {
        statusText.innerHTML = '<span class="glow-pink">💀 Défaite — ' + gameState.resultReason + '</span>';
      }
    } else if (gameState.inCheck) {
      statusText.innerHTML = '<span class="glow-pink" style="animation:pulse-glow 1s infinite">⚠️ ÉCHEC !</span>';
    } else {
      const turnLabel = gameState.turn === E.WHITE ? '⚪ À vous de jouer' : '🤖 Stockfish réfléchit...';
      statusText.innerHTML = `<span class="${gameState.turn === E.WHITE ? 'shine-text' : 'glow-purple'}">${turnLabel}</span>`;
    }
  }

  function updateStatusLine() {
    // small inline status refresh
  }

  function updateMoveHistory() {
    if (moveHistoryList.length === 0) {
      moveHistory.innerHTML = '<span class="text-secondary">En attente du premier coup...</span>';
    } else {
      let html = '';
      for (let i = 0; i < moveHistoryList.length; i += 2) {
        const moveNum = Math.floor(i / 2) + 1;
        const whiteMove = moveHistoryList[i] || '';
        const blackMove = moveHistoryList[i + 1] || '';
        html += `<div class="move-item"><span style="color:var(--ngnl-gold)">${moveNum}.</span> ${whiteMove} ${blackMove}</div>`;
      }
      moveHistory.innerHTML = html;
      moveHistory.scrollTop = moveHistory.scrollHeight;
    }
  }

  function updatePlayerUI() {
    document.getElementById('playerName').textContent = `🎭 ${player.pseudonym}`;
    document.getElementById('playerPoints').textContent = `⭐ ${player.points} pts`;
    document.getElementById('playerWins').textContent = `🏆 ${player.wins}V / ${player.losses}D / ${player.draws}N`;
    renderPieceCollection();
  }

  // ---- Piece Collection ----
  function renderPieceCollection() {
    let html = '';
    for (const [type, col] of Object.entries(player.pieceCollection)) {
      const stats = R.getPieceStats(type, col.level);
      const dots = Array.from({ length: 7 }, (_, i) =>
        `<span class="lvl-dot ${i <= col.level ? 'filled' : 'empty'}"></span>`
      ).join('');

      html += `
        <div class="d-flex align-items-center gap-2 mb-2 p-2 merge-card" style="border-style:solid;cursor:pointer"
             onclick="window._koAddToMerge('${type}')">
          <div style="width:44px;height:44px" id="preview-${type}"></div>
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;font-size:0.9rem">${stats.name}</div>
            <div style="font-size:0.75rem;color:var(--text-secondary)">${dots}</div>
            <div style="font-size:0.7rem;color:var(--ngnl-gold)">Valeur: ${stats.value} | ×${col.count}</div>
          </div>
          <button class="btn-ngnl btn-ngnl-gold btn-ngnl-sm"
                  onclick="event.stopPropagation();window._koAddToMerge('${type}')"
                  ${col.count < 2 || col.level >= 6 ? 'disabled' : ''}>Merge</button>
        </div>`;
    }

    // Custom unlocked pieces
    for (const name of player.unlockedPieces) {
      html += `
        <div class="d-flex align-items-center gap-2 mb-2 p-2" style="background:var(--bg-card2);border-radius:10px">
          <span class="badge-ngnl badge-purple">Custom</span>
          <span style="font-weight:600">${name}</span>
        </div>`;
    }

    pieceCollection.innerHTML = html || '<span class="text-secondary">Aucune pièce</span>';

    // Render piece previews
    for (const [type, col] of Object.entries(player.pieceCollection)) {
      const el = document.getElementById(`preview-${type}`);
      if (el) B.renderPiecePreview(el, type, 'w', col.level, 44);
    }
  }

  // ---- Merge System ----
  window._koAddToMerge = function (pieceType) {
    if (mergeSlots[0] === null) {
      mergeSlots[0] = pieceType;
    } else if (mergeSlots[1] === null) {
      mergeSlots[1] = pieceType;
    } else {
      mergeSlots = [pieceType, null];
    }
    updateMergeUI();
  };

  function clearMergeSlot(index) {
    mergeSlots[index] = null;
    updateMergeUI();
  }

  function updateMergeUI() {
    const col1 = mergeSlots[0] ? player.pieceCollection[mergeSlots[0]] : null;
    const col2 = mergeSlots[1] ? player.pieceCollection[mergeSlots[1]] : null;

    mergeSlot1.innerHTML = mergeSlots[0]
      ? `<div id="ms1-preview"></div><small style="font-size:0.65rem;color:var(--ngnl-gold)">${mergeSlots[0]} +${col1?.level||0}</small>`
      : '<span class="text-secondary" style="font-size:0.7rem">Glisser pièce</span>';
    mergeSlot2.innerHTML = mergeSlots[1]
      ? `<div id="ms2-preview"></div><small style="font-size:0.65rem;color:var(--ngnl-gold)">${mergeSlots[1]} +${col2?.level||0}</small>`
      : '<span class="text-secondary" style="font-size:0.7rem">Glisser pièce</span>';

    // Render previews inside merge slots
    if (mergeSlots[0]) {
      setTimeout(() => {
        const el = document.getElementById('ms1-preview');
        if (el) B.renderPiecePreview(el, mergeSlots[0], 'w', col1?.level || 0, 55);
      }, 10);
    }
    if (mergeSlots[1]) {
      setTimeout(() => {
        const el = document.getElementById('ms2-preview');
        if (el) B.renderPiecePreview(el, mergeSlots[1], 'w', col2?.level || 0, 55);
      }, 10);
    }

    const canMerge = mergeSlots[0] && mergeSlots[1] &&
      mergeSlots[0] === mergeSlots[1] &&
      col1 && col1.count >= 2 &&
      col1.level < 6;

    btnMerge.disabled = !canMerge;

    if (canMerge) {
      const cost = P.getMergeCost(mergeSlots[0], col1.level);
      mergeCost.style.display = 'inline';
      mergeCost.textContent = `Coût: ${cost} pts`;
      btnMerge.textContent = `⚡ Fusionner → ${mergeSlots[0]} +${col1.level + 1}`;

      mergeResult.innerHTML = `<div id="msr-preview"></div><small style="font-size:0.65rem;color:var(--ngnl-lime)">${mergeSlots[0]} +${col1.level + 1}</small>`;
      setTimeout(() => {
        const el = document.getElementById('msr-preview');
        if (el) B.renderPiecePreview(el, mergeSlots[0], 'w', col1.level + 1, 55);
      }, 10);
    } else {
      mergeCost.style.display = 'none';
      mergeResult.innerHTML = '<span class="text-secondary" style="font-size:0.7rem">Résultat</span>';
    }
  }

  function doMerge() {
    if (!mergeSlots[0] || !mergeSlots[1] || mergeSlots[0] !== mergeSlots[1]) return;
    const type = mergeSlots[0];
    const col = player.pieceCollection[type];
    if (!col || col.count < 2 || col.level >= 6) return;

    const cost = P.getMergeCost(type, col.level);
    if (player.points < cost) {
      alert(`Pas assez de points ! Il vous faut ${cost} pts.`);
      return;
    }

    player.points -= cost;
    P.mergePieces(player, type);
    mergeSlots = [null, null];
    updateMergeUI();
    updatePlayerUI();
    P.save(player);
  }

  // ---- Boot ----
  init();
  window._koNewGame = newGame;
})();
