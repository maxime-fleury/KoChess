// ============================================================
// KoChess – Board Renderer
// SVG-based chessboard with Wikipedia piece images.
// Used by both the game page and the admin dashboard.
// ============================================================

const BoardRenderer = (() => {
  // Wikipedia SVG piece URLs
  const PIECE_URLS = {
    wK: 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg',
    wQ: 'https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg',
    wR: 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
    wB: 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
    wN: 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
    wP: 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
    bK: 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg',
    bQ: 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
    bR: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
    bB: 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
    bN: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg',
    bP: 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
  };

  // Store custom piece images (data URLs)
  let customPieceImages = {};

  function getPieceUrl(piece) {
    if (!piece) return null;
    const key = piece.color + piece.type;
    if (PIECE_URLS[key]) return PIECE_URLS[key];
    if (customPieceImages[key]) return customPieceImages[key];
    // Fallback: render a text-based piece
    return null;
  }

  function registerCustomImage(color, typeName, dataUrl) {
    customPieceImages[color + typeName] = dataUrl;
  }

  function registerCustomImages(pieces) {
    for (const p of pieces) {
      if (p.whiteImage) customPieceImages['w' + p.name] = p.whiteImage;
      if (p.blackImage) customPieceImages['b' + p.name] = p.blackImage;
    }
  }

  // ---- Render game board ----
  function renderGameBoard(container, state, options = {}) {
    const {
      flipped = false,
      selectedSquare = null,     // { r, c }
      legalMoves = [],           // [{ r, c }]
      lastMove = null,           // { fromR, fromC, toR, toC }
      onSquareClick = null,
      size = 560,
      showCoords = true,
    } = options;

    const sqSize = size / 8;
    const lightColor = options.lightColor || '#f0d9b5';
    const darkColor = options.darkColor || '#b58863';
    const highlightColor = options.highlightColor || 'rgba(255, 255, 0, 0.5)';
    const selectedColor = options.selectedColor || 'rgba(100, 200, 255, 0.5)';
    const moveColor = options.moveColor || 'rgba(0, 200, 0, 0.35)';
    const lastMoveColor = options.lastMoveColor || 'rgba(255, 255, 0, 0.3)';
    const checkColor = options.checkColor || 'rgba(255, 0, 0, 0.5)';

    let svg = container.querySelector('svg');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${size} ${size + (showCoords ? 20 : 0)}`);
      svg.setAttribute('width', size);
      svg.setAttribute('height', size + (showCoords ? 20 : 0));
      container.appendChild(svg);
    }
    svg.innerHTML = '';

    // Flip transform
    let g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    if (flipped) {
      g.setAttribute('transform', `translate(${size}, ${size}) scale(-1, -1)`);
    }
    svg.appendChild(g);

    // Board squares
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const isLight = (r + c) % 2 === 0;
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', c * sqSize);
        rect.setAttribute('y', r * sqSize);
        rect.setAttribute('width', sqSize);
        rect.setAttribute('height', sqSize);
        rect.setAttribute('fill', isLight ? lightColor : darkColor);
        rect.setAttribute('data-r', r);
        rect.setAttribute('data-c', c);
        rect.style.cursor = 'pointer';
        g.appendChild(rect);

        // Last move highlight
        if (lastMove) {
          if ((r === lastMove.fromR && c === lastMove.fromC) ||
              (r === lastMove.toR && c === lastMove.toC)) {
            const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            hl.setAttribute('x', c * sqSize);
            hl.setAttribute('y', r * sqSize);
            hl.setAttribute('width', sqSize);
            hl.setAttribute('height', sqSize);
            hl.setAttribute('fill', lastMoveColor);
            hl.setAttribute('pointer-events', 'none');
            g.appendChild(hl);
          }
        }

        // Selected square
        if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
          const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          hl.setAttribute('x', c * sqSize);
          hl.setAttribute('y', r * sqSize);
          hl.setAttribute('width', sqSize);
          hl.setAttribute('height', sqSize);
          hl.setAttribute('fill', selectedColor);
          hl.setAttribute('pointer-events', 'none');
          g.appendChild(hl);
        }

        // Legal move dots
        const isLegal = legalMoves.some(m => m.r === r && m.c === c);
        if (isLegal) {
          const piece = state.board[r * 8 + c];
          if (piece) {
            // Capture ring
            const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            ring.setAttribute('cx', c * sqSize + sqSize / 2);
            ring.setAttribute('cy', r * sqSize + sqSize / 2);
            ring.setAttribute('r', sqSize * 0.4);
            ring.setAttribute('fill', 'none');
            ring.setAttribute('stroke', moveColor);
            ring.setAttribute('stroke-width', sqSize * 0.08);
            ring.setAttribute('pointer-events', 'none');
            g.appendChild(ring);
          } else {
            // Move dot
            const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            dot.setAttribute('cx', c * sqSize + sqSize / 2);
            dot.setAttribute('cy', r * sqSize + sqSize / 2);
            dot.setAttribute('r', sqSize * 0.15);
            dot.setAttribute('fill', moveColor);
            dot.setAttribute('pointer-events', 'none');
            g.appendChild(dot);
          }
        }

        // Check highlight
        if (state.inCheck) {
          const king = ChessEngine.findKing(state, state.turn);
          if (king && king.r === r && king.c === c) {
            const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            hl.setAttribute('x', c * sqSize);
            hl.setAttribute('y', r * sqSize);
            hl.setAttribute('width', sqSize);
            hl.setAttribute('height', sqSize);
            hl.setAttribute('fill', checkColor);
            hl.setAttribute('pointer-events', 'none');
            g.appendChild(hl);
          }
        }
      }
    }

    // Pieces
    for (let i = 0; i < 64; i++) {
      const piece = state.board[i];
      if (!piece) continue;
      const r = Math.floor(i / 8);
      const c = i % 8;

      const url = getPieceUrl(piece);
      if (url) {
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        img.setAttribute('href', url);
        img.setAttribute('x', c * sqSize + sqSize * 0.05);
        img.setAttribute('y', r * sqSize + sqSize * 0.05);
        img.setAttribute('width', sqSize * 0.9);
        img.setAttribute('height', sqSize * 0.9);
        img.setAttribute('data-r', r);
        img.setAttribute('data-c', c);
        img.style.cursor = 'pointer';
        g.appendChild(img);
      } else {
        // Fallback: text piece
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', c * sqSize + sqSize / 2);
        text.setAttribute('y', r * sqSize + sqSize * 0.68);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-size', sqSize * 0.5);
        text.setAttribute('fill', piece.color === 'w' ? '#fff' : '#000');
        text.setAttribute('stroke', piece.color === 'w' ? '#000' : '#fff');
        text.setAttribute('stroke-width', '1');
        text.setAttribute('data-r', r);
        text.setAttribute('data-c', c);
        text.style.cursor = 'pointer';
        text.textContent = piece.type.length > 2 ? piece.type.substring(0, 2) : piece.type;
        g.appendChild(text);
      }

      // Level badge
      if (piece.level > 0) {
        const badge = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        badge.setAttribute('cx', c * sqSize + sqSize * 0.8);
        badge.setAttribute('cy', r * sqSize + sqSize * 0.22);
        badge.setAttribute('r', sqSize * 0.14);
        badge.setAttribute('fill', '#ffd700');
        badge.setAttribute('stroke', '#000');
        badge.setAttribute('stroke-width', '0.5');
        badge.setAttribute('pointer-events', 'none');
        g.appendChild(badge);

        const lvlText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        lvlText.setAttribute('x', c * sqSize + sqSize * 0.8);
        lvlText.setAttribute('y', r * sqSize + sqSize * 0.26);
        lvlText.setAttribute('text-anchor', 'middle');
        lvlText.setAttribute('font-size', sqSize * 0.16);
        lvlText.setAttribute('fill', '#000');
        lvlText.setAttribute('font-weight', 'bold');
        lvlText.setAttribute('pointer-events', 'none');
        lvlText.textContent = piece.level;
        g.appendChild(lvlText);
      }
    }

    // Coordinates
    if (showCoords) {
      const coordGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      coordGroup.setAttribute('transform', `translate(0, ${size})`);
      for (let c = 0; c < 8; c++) {
        const label = flipped ? String.fromCharCode(104 - c) : String.fromCharCode(97 + c);
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', c * sqSize + sqSize / 2);
        text.setAttribute('y', 14);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-size', '11');
        text.setAttribute('fill', (c % 2 === 0) ? darkColor : lightColor);
        text.textContent = label;
        coordGroup.appendChild(text);
      }
      svg.appendChild(coordGroup);

      const rankGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      for (let r = 0; r < 8; r++) {
        const label = flipped ? (r + 1) : (8 - r);
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', size - 12);
        text.setAttribute('y', r * sqSize + sqSize * 0.65);
        text.setAttribute('text-anchor', 'end');
        text.setAttribute('font-size', '11');
        text.setAttribute('fill', (r % 2 === 0) ? darkColor : lightColor);
        text.textContent = label;
        rankGroup.appendChild(text);
      }
      svg.appendChild(rankGroup);
    }

    // Click handler
    svg.onclick = (e) => {
      if (!onSquareClick) return;
      let target = e.target;
      while (target && target !== svg) {
        const r = target.getAttribute('data-r');
        const c = target.getAttribute('data-c');
        if (r !== null && c !== null) {
          onSquareClick(parseInt(r), parseInt(c));
          return;
        }
        target = target.parentElement;
      }
    };

    return svg;
  }

  // ---- Render admin board (larger, for movement editing) ----
  function renderAdminBoard(container, options = {}) {
    const {
      size = 640,
      gridSize = 11,          // 11x11 grid (center piece at 5,5)
      movements = [],         // [{ dr, dc, action }]
      selectedCell = null,    // { dr, dc }
      onCellClick = null,
    } = options;

    const sqSize = size / gridSize;
    const center = Math.floor(gridSize / 2); // 5

    let svg = container.querySelector('svg');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
      svg.setAttribute('width', size);
      svg.setAttribute('height', size);
      container.appendChild(svg);
    }
    svg.innerHTML = '';

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.appendChild(g);

    // Draw grid
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const isCenter = (r === center && c === center);
        const isLight = (r + c) % 2 === 0;
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', c * sqSize);
        rect.setAttribute('y', r * sqSize);
        rect.setAttribute('width', sqSize);
        rect.setAttribute('height', sqSize);
        rect.setAttribute('fill', isCenter ? '#5b8bd4' : (isLight ? '#f0d9b5' : '#b58863'));
        rect.setAttribute('stroke', isCenter ? '#2c5282' : '#666');
        rect.setAttribute('stroke-width', isCenter ? '2' : '0.5');
        rect.setAttribute('data-r', r);
        rect.setAttribute('data-c', c);
        g.appendChild(rect);

        // Movement indicators
        const dr = r - center;
        const dc = c - center;
        if (!isCenter) {
          const movement = movements.find(m => m.dr === dr && m.dc === dc);
          if (movement) {
            const color = actionColor(movement.action);
            const marker = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            marker.setAttribute('x', c * sqSize + 2);
            marker.setAttribute('y', r * sqSize + 2);
            marker.setAttribute('width', sqSize - 4);
            marker.setAttribute('height', sqSize - 4);
            marker.setAttribute('fill', color);
            marker.setAttribute('opacity', '0.5');
            marker.setAttribute('data-r', r);
            marker.setAttribute('data-c', c);
            g.appendChild(marker);
          }
        }

        // Selected cell highlight
        if (selectedCell && selectedCell.dr === dr && selectedCell.dc === dc) {
          const hl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          hl.setAttribute('x', c * sqSize + 1);
          hl.setAttribute('y', r * sqSize + 1);
          hl.setAttribute('width', sqSize - 2);
          hl.setAttribute('height', sqSize - 2);
          hl.setAttribute('fill', 'none');
          hl.setAttribute('stroke', '#ff0');
          hl.setAttribute('stroke-width', '2');
          g.appendChild(hl);
        }

        // Center piece icon
        if (isCenter) {
          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          text.setAttribute('x', c * sqSize + sqSize / 2);
          text.setAttribute('y', r * sqSize + sqSize * 0.65);
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('font-size', sqSize * 0.4);
          text.setAttribute('fill', '#fff');
          text.textContent = '♟';
          g.appendChild(text);
        }
      }
    }

    // Legend
    const legend = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    legend.setAttribute('transform', `translate(${size + 10}, 10)`);

    const actions = [
      { label: 'Move', action: 'move', color: '#4caf50' },
      { label: 'Capture', action: 'capture', color: '#f44336' },
      { label: 'Move+Capture', action: 'moveCapture', color: '#ff9800' },
      { label: 'Jump', action: 'jump', color: '#2196f3' },
      { label: 'Unlimited', action: 'unlimited', color: '#9c27b0' },
      { label: 'Conditional', action: 'conditional', color: '#00bcd4' },
    ];

    // SVG click handler
    svg.onclick = (e) => {
      if (!onCellClick) return;
      let target = e.target;
      while (target && target !== svg) {
        const r = target.getAttribute('data-r');
        const c = target.getAttribute('data-c');
        if (r !== null && c !== null) {
          const dr = parseInt(r) - center;
          const dc = parseInt(c) - center;
          if (dr === 0 && dc === 0) return; // ignore center click
          onCellClick(dr, dc);
          return;
        }
        target = target.parentElement;
      }
    };

    return { svg, actions };
  }

  function actionColor(action) {
    const colors = {
      move: '#4caf50',
      capture: '#f44336',
      moveCapture: '#ff9800',
      jump: '#2196f3',
      unlimited: '#9c27b0',
      conditional: '#00bcd4',
    };
    return colors[action] || '#999';
  }

  // ---- Render merge UI piece preview ----
  function renderPiecePreview(container, pieceType, color, level = 0, size = 100) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);

    const url = PIECE_URLS[color + pieceType] || customPieceImages[color + pieceType];
    if (url) {
      const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      img.setAttribute('href', url);
      img.setAttribute('x', size * 0.1);
      img.setAttribute('y', size * 0.1);
      img.setAttribute('width', size * 0.8);
      img.setAttribute('height', size * 0.8);
      svg.appendChild(img);
    } else {
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', size / 2);
      text.setAttribute('y', size * 0.68);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', size * 0.5);
      text.setAttribute('fill', color === 'w' ? '#fff' : '#000');
      text.setAttribute('stroke', color === 'w' ? '#000' : '#fff');
      text.setAttribute('stroke-width', '1');
      text.textContent = pieceType;
      svg.appendChild(text);
    }

    if (level > 0) {
      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      badge.setAttribute('cx', size * 0.8);
      badge.setAttribute('cy', size * 0.2);
      badge.setAttribute('r', size * 0.15);
      badge.setAttribute('fill', '#ffd700');
      badge.setAttribute('stroke', '#000');
      badge.setAttribute('stroke-width', '0.5');
      svg.appendChild(badge);

      const lvlText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      lvlText.setAttribute('x', size * 0.8);
      lvlText.setAttribute('y', size * 0.25);
      lvlText.setAttribute('text-anchor', 'middle');
      lvlText.setAttribute('font-size', size * 0.18);
      lvlText.setAttribute('fill', '#000');
      lvlText.setAttribute('font-weight', 'bold');
      lvlText.textContent = level;
      svg.appendChild(lvlText);
    }

    container.innerHTML = '';
    container.appendChild(svg);
    return svg;
  }

  return {
    renderGameBoard, renderAdminBoard, renderPiecePreview,
    registerCustomImage, registerCustomImages,
    getPieceUrl, actionColor,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BoardRenderer;
