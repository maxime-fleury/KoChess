// ============================================================
// KoChess – Admin Controller
// Password gate, piece creation, movement editor, image uploads.
// ============================================================

(function () {
  const ADMIN_PASSWORD = '1234';
  const B = BoardRenderer;
  const S = StorageManager;

  // ---- State ----
  let movements = [];        // [{ dr, dc, action }]
  let whiteImageData = null;
  let blackImageData = null;
  let editingPieceName = null; // null = new piece
  let allPieces = [];

  // ---- DOM refs ----
  const passwordGate = document.getElementById('passwordGate');
  const dashboardMain = document.getElementById('dashboardMain');
  const adminPassword = document.getElementById('adminPassword');
  const btnLogin = document.getElementById('btnLogin');
  const loginError = document.getElementById('loginError');
  const pieceNameInput = document.getElementById('pieceName');
  const whiteImageInput = document.getElementById('whiteImageInput');
  const blackImageInput = document.getElementById('blackImageInput');
  const whitePreview = document.getElementById('whitePreview');
  const blackPreview = document.getElementById('blackPreview');
  const adminBoardContainer = document.getElementById('adminBoardContainer');
  const activeActionSelect = document.getElementById('activeAction');
  const movementList = document.getElementById('movementList');
  const moveCount = document.getElementById('moveCount');
  const existingPieces = document.getElementById('existingPieces');
  const btnSavePiece = document.getElementById('btnSavePiece');
  const btnDeletePiece = document.getElementById('btnDeletePiece');
  const btnClearForm = document.getElementById('btnClearForm');

  // ---- Auth ----
  btnLogin.addEventListener('click', () => {
    if (adminPassword.value === ADMIN_PASSWORD) {
      passwordGate.style.display = 'none';
      dashboardMain.style.display = 'block';
      initDashboard();
    } else {
      loginError.style.display = 'block';
      adminPassword.classList.add('is-invalid');
      setTimeout(() => { loginError.style.display = 'none'; adminPassword.classList.remove('is-invalid'); }, 2000);
    }
  });
  adminPassword.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnLogin.click();
  });

  // Check if already logged in (simple session)
  if (sessionStorage.getItem('kochess_admin') === 'true') {
    passwordGate.style.display = 'none';
    dashboardMain.style.display = 'block';
    initDashboard();
  }

  // ---- Init Dashboard ----
  function initDashboard() {
    sessionStorage.setItem('kochess_admin', 'true');
    allPieces = S.loadCustomPieces();
    renderExistingPieces();
    renderAdminBoard();
    renderMovementList();

    // Image upload handlers
    whiteImageInput.addEventListener('change', (e) => handleImageUpload(e, true));
    blackImageInput.addEventListener('change', (e) => handleImageUpload(e, false));

    // Action selector
    activeActionSelect.addEventListener('change', renderAdminBoard);

    // Save
    btnSavePiece.addEventListener('click', savePiece);
    btnDeletePiece.addEventListener('click', deletePiece);
    btnClearForm.addEventListener('click', clearForm);
  }

  // ---- Image Upload ----
  function handleImageUpload(e, isWhite) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      if (isWhite) {
        whiteImageData = dataUrl;
        whitePreview.innerHTML = `<img src="${dataUrl}" style="max-width:100%;max-height:80px;border-radius:8px">`;
      } else {
        blackImageData = dataUrl;
        blackPreview.innerHTML = `<img src="${dataUrl}" style="max-width:100%;max-height:80px;border-radius:8px">`;
      }
    };
    reader.readAsDataURL(file);
  }

  // ---- Admin Board ----
  function renderAdminBoard() {
    const currentAction = activeActionSelect.value;
    const activeActionLabel = activeActionSelect.options[activeActionSelect.selectedIndex].text;

    B.renderAdminBoard(adminBoardContainer, {
      size: 550,
      gridSize: 11,
      movements,
      onCellClick: (dr, dc) => {
        handleCellClick(dr, dc, currentAction);
      },
    });
  }

  function handleCellClick(dr, dc, action) {
    const existingIndex = movements.findIndex(m => m.dr === dr && m.dc === dc);
    if (existingIndex >= 0) {
      if (movements[existingIndex].action === action) {
        // Same action: remove it
        movements.splice(existingIndex, 1);
      } else {
        // Different action: update
        movements[existingIndex].action = action;
      }
    } else {
      movements.push({ dr, dc, action });
    }
    renderAdminBoard();
    renderMovementList();
  }

  // ---- Movement List ----
  function renderMovementList() {
    moveCount.textContent = movements.length;

    if (movements.length === 0) {
      movementList.innerHTML = '<p class="text-secondary">Aucun déplacement défini. Cliquez sur l\'échiquier.</p>';
      return;
    }

    let html = '';
    const actionLabels = {
      move: '🟢 Déplacement',
      capture: '🔴 Capture',
      moveCapture: '🟠 Déplacement + Capture',
      jump: '🔵 Saut',
      unlimited: '🟣 Illimité',
      conditional: '🩵 Conditionnel',
    };

    // Group by action
    const grouped = {};
    for (const m of movements) {
      if (!grouped[m.action]) grouped[m.action] = [];
      grouped[m.action].push(`(${m.dr > 0 ? '+' : ''}${m.dr}, ${m.dc > 0 ? '+' : ''}${m.dc})`);
    }

    for (const [action, coords] of Object.entries(grouped)) {
      html += `
        <div class="mb-2 p-2" style="background:var(--bg-card2);border-radius:8px;border-left:3px solid ${B.actionColor(action)}">
          <div style="font-weight:700;font-size:0.85rem">${actionLabels[action] || action}</div>
          <div style="font-size:0.75rem;color:var(--text-secondary)">${coords.join(', ')}</div>
        </div>`;
    }

    movementList.innerHTML = html;
  }

  // ---- Save Piece ----
  function savePiece() {
    const name = pieceNameInput.value.trim();
    if (!name) {
      alert('Veuillez entrer un nom pour la pièce.');
      return;
    }
    if (movements.length === 0) {
      alert('Veuillez définir au moins un déplacement.');
      return;
    }
    // Check name doesn't conflict with standard pieces
    const standardTypes = ['K', 'Q', 'R', 'B', 'N', 'P'];
    if (standardTypes.includes(name.toUpperCase())) {
      alert('Ce nom est réservé pour une pièce standard.');
      return;
    }

    const piece = {
      name,
      whiteImage: whiteImageData,
      blackImage: blackImageData,
      movements: [...movements],
    };

    // Remove old version if editing
    if (editingPieceName && editingPieceName !== name) {
      S.deleteCustomPiece(editingPieceName);
    }

    S.addCustomPiece(piece);
    allPieces = S.loadCustomPieces();
    editingPieceName = name;

    alert(`Pièce "${name}" sauvegardée ! ✅`);
    renderExistingPieces();
    updateEditModeUI();
  }

  // ---- Delete Piece ----
  function deletePiece() {
    if (!editingPieceName) return;
    if (!confirm(`Supprimer la pièce "${editingPieceName}" ?`)) return;

    S.deleteCustomPiece(editingPieceName);
    allPieces = S.loadCustomPieces();
    clearForm();
    renderExistingPieces();
  }

  // ---- Clear Form ----
  function clearForm() {
    pieceNameInput.value = '';
    whiteImageData = null;
    blackImageData = null;
    movements = [];
    editingPieceName = null;
    whiteImageInput.value = '';
    blackImageInput.value = '';
    whitePreview.innerHTML = '<span class="text-secondary" style="font-size:0.8rem">Aperçu</span>';
    blackPreview.innerHTML = '<span class="text-secondary" style="font-size:0.8rem">Aperçu</span>';
    renderAdminBoard();
    renderMovementList();
    updateEditModeUI();
  }

  function updateEditModeUI() {
    if (editingPieceName) {
      btnDeletePiece.style.display = 'inline-block';
      btnSavePiece.textContent = '💾 Mettre à jour';
    } else {
      btnDeletePiece.style.display = 'none';
      btnSavePiece.textContent = '💾 Sauvegarder';
    }
  }

  // ---- Load piece for editing ----
  function loadPieceForEdit(piece) {
    pieceNameInput.value = piece.name;
    whiteImageData = piece.whiteImage;
    blackImageData = piece.blackImage;
    movements = piece.movements ? [...piece.movements] : [];
    editingPieceName = piece.name;

    if (piece.whiteImage) {
      whitePreview.innerHTML = `<img src="${piece.whiteImage}" style="max-width:100%;max-height:80px;border-radius:8px">`;
    } else {
      whitePreview.innerHTML = '<span class="text-secondary" style="font-size:0.8rem">Aucune image</span>';
    }
    if (piece.blackImage) {
      blackPreview.innerHTML = `<img src="${piece.blackImage}" style="max-width:100%;max-height:80px;border-radius:8px">`;
    } else {
      blackPreview.innerHTML = '<span class="text-secondary" style="font-size:0.8rem">Aucune image</span>';
    }

    renderAdminBoard();
    renderMovementList();
    updateEditModeUI();
  }

  // ---- Render existing pieces list ----
  function renderExistingPieces() {
    existingPieces.innerHTML = '';
    if (allPieces.length === 0) {
      existingPieces.innerHTML = '<span class="text-secondary" style="font-size:0.8rem">Aucune pièce personnalisée</span>';
      return;
    }
    for (const p of allPieces) {
      const chip = document.createElement('span');
      chip.className = 'badge-ngnl badge-purple';
      chip.style.cssText = 'cursor:pointer;padding:0.4rem 0.8rem;font-size:0.8rem';
      chip.textContent = p.name;
      chip.title = `Cliquer pour éditer "${p.name}"`;
      chip.addEventListener('click', () => loadPieceForEdit(p));
      existingPieces.appendChild(chip);
    }
  }
})();
