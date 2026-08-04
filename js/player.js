// ============================================================
// KoChess – Player Session Manager
// Pseudonym generation, points, localStorage persistence
// ============================================================

const PlayerManager = (() => {
  const STORAGE_KEY = 'kochess_player';

  const ADJECTIVES = [
    'Swift', 'Brave', 'Clever', 'Bold', 'Mighty', 'Noble', 'Wild', 'Sharp',
    'Quick', 'Fierce', 'Silent', 'Royal', 'Grand', 'Epic', 'Cosmic', 'Mystic',
    'Thunder', 'Shadow', 'Crystal', 'Golden', 'Silver', 'Iron', 'Storm', 'Blaze',
    'Phantom', 'Turbo', 'Ultra', 'Hyper', 'Omega', 'Alpha'
  ];

  const NOUNS = [
    'Knight', 'Bishop', 'Rook', 'Queen', 'King', 'Pawn', 'Tiger', 'Eagle',
    'Dragon', 'Phoenix', 'Wolf', 'Falcon', 'Panther', 'Cobra', 'Lion', 'Hawk',
    'Wizard', 'Ninja', 'Samurai', 'Viking', 'Titan', 'Gladiator', 'Oracle', 'Sage',
    'Warlock', 'Monk', 'Hunter', 'Ranger', 'Paladin', 'Berserker'
  ];

  function generatePseudonym() {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const num = Math.floor(Math.random() * 1000);
    return `${adj}${noun}${num}`;
  }

  function createPlayer() {
    return {
      pseudonym: generatePseudonym(),
      points: 0,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      inventory: [],        // owned custom pieces
      pieceCollection: {    // standard pieces with levels
        K: { level: 0, count: 1 },
        Q: { level: 0, count: 1 },
        R: { level: 0, count: 2 },
        B: { level: 0, count: 2 },
        N: { level: 0, count: 2 },
        P: { level: 0, count: 8 },
      },
      unlockedPieces: [],   // custom piece names unlocked
    };
  }

  function load() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) return JSON.parse(data);
    } catch (e) { /* ignore */ }
    const player = createPlayer();
    save(player);
    return player;
  }

  function save(player) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
    } catch (e) { /* ignore */ }
  }

  function addPoints(player, amount) {
    player.points += amount;
    save(player);
  }

  function recordWin(player) {
    player.gamesPlayed++;
    player.wins++;
    const basePoints = 100;
    const bonusPoints = Math.floor(Math.random() * 50);
    addPoints(player, basePoints + bonusPoints);
    save(player);
  }

  function recordLoss(player) {
    player.gamesPlayed++;
    player.losses++;
    addPoints(player, 10);
    save(player);
  }

  function recordDraw(player) {
    player.gamesPlayed++;
    player.draws++;
    addPoints(player, 30);
    save(player);
  }

  function unlockPiece(player, pieceName, cost) {
    if (player.points < cost) return false;
    if (player.unlockedPieces.includes(pieceName)) return false;
    player.points -= cost;
    player.unlockedPieces.push(pieceName);
    save(player);
    return true;
  }

  function mergePieces(player, pieceType) {
    const col = player.pieceCollection[pieceType];
    if (!col || col.count < 2) return false;
    if (col.level >= 6) return false; // max level
    col.count -= 2;
    col.level += 1;
    col.count += 1;
    save(player);
    return true;
  }

  function getMergeCost(pieceType, currentLevel) {
    return 50 * (currentLevel + 1);
  }

  return {
    generatePseudonym, createPlayer, load, save,
    addPoints, recordWin, recordLoss, recordDraw,
    unlockPiece, mergePieces, getMergeCost,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PlayerManager;
