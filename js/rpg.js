// ============================================================
// KoChess – RPG Progression System
// Piece evolution, stats, bonuses from level +0 to +6
// ============================================================

const RPGSystem = (() => {
  // ---- Evolution tables for each standard piece ----
  // Each level: { valueMul, ability, passive, visualEffect }

  const EVOLUTIONS = {
    K: [
      { level: 0, name: 'King',            valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'King +1',         valueMul: 1.0, ability: 'Royal Guard: cannot be checked by knights', passive: 'All adjacent pieces get +5% defense', visual: 'subtle glow' },
      { level: 2, name: 'King +2',         valueMul: 1.0, ability: 'Fortress: castle through check once per game', passive: 'Adjacent pieces get +10% defense', visual: 'golden outline' },
      { level: 3, name: 'King +3',         valueMul: 1.0, ability: 'Iron Will: immune to check for 1 turn after capture', passive: 'All pieces get +5% value', visual: 'golden aura' },
      { level: 4, name: 'King +4',         valueMul: 1.0, ability: 'Royal Decree: swap with any piece once per game', passive: 'All pieces +10% value', visual: 'pulsing golden aura' },
      { level: 5, name: 'King +5',         valueMul: 1.0, ability: 'Checkmate Immunity: survive one checkmate (respawns)', passive: 'All pieces +15% value', visual: 'crown effect' },
      { level: 6, name: 'King +6',         valueMul: 1.0, ability: 'Immortal King: respawn after capture once', passive: 'All pieces +20% value, +10% defense', visual: 'divine light' },
    ],
    Q: [
      { level: 0, name: 'Queen',           valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'Queen +1',        valueMul: 1.1, ability: 'Piercing Gaze: see through 1 piece', passive: '', visual: 'faint glow' },
      { level: 2, name: 'Queen +2',        valueMul: 1.2, ability: 'Double Strike: capture 2 pieces in one move once', passive: '', visual: 'silver glow' },
      { level: 3, name: 'Queen +3',        valueMul: 1.35, ability: 'Knight Step: gain 1 knight-like move per turn', passive: 'Adjacent rooks get +1 range', visual: 'diamond sparkle' },
      { level: 4, name: 'Queen +4',        valueMul: 1.5, ability: 'Teleport: move to any empty square once per game', passive: 'Adjacent bishops get diagonal slide range +1', visual: 'rainbow trail' },
      { level: 5, name: 'Queen +5',        valueMul: 1.7, ability: 'Massacre: capture all pieces in a 3x3 area once', passive: 'All pieces in same row get +10% value', visual: 'flame aura' },
      { level: 6, name: 'Queen +6',        valueMul: 2.0, ability: 'Godmode: become invincible for 2 turns', passive: 'All pieces get +15% value', visual: 'divine radiance' },
    ],
    R: [
      { level: 0, name: 'Rook',            valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'Rook +1',         valueMul: 1.05, ability: 'Battering Ram: push enemy piece 1 square', passive: '', visual: 'stone texture' },
      { level: 2, name: 'Rook +2',         valueMul: 1.15, ability: 'Fortify: +2 defense for 1 turn', passive: 'Cannot be captured by pawns', visual: 'iron texture' },
      { level: 3, name: 'Rook +3',         valueMul: 1.25, ability: 'Siege Tower: capture through 1 friendly piece', passive: '', visual: 'steel texture' },
      { level: 4, name: 'Rook +4',         valueMul: 1.4, ability: 'Earthquake: destroy all pieces in row/col once per game', passive: 'Adjacent pawns get +1 range', visual: 'crystal texture' },
      { level: 5, name: 'Rook +5',         valueMul: 1.6, ability: 'Unstoppable: cannot be blocked', passive: '', visual: 'obsidian texture' },
      { level: 6, name: 'Rook +6',         valueMul: 1.85, ability: 'Cataclysm: destroy entire row and column once', passive: 'All rooks get +20% value', visual: 'void texture' },
    ],
    B: [
      { level: 0, name: 'Bishop',          valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'Bishop +1',       valueMul: 1.05, ability: 'Blessing: heal adjacent piece (un-capture once)', passive: '', visual: 'holy glow' },
      { level: 2, name: 'Bishop +2',       valueMul: 1.15, ability: 'Convert: turn enemy pawn into friendly once', passive: 'Immune to queen captures', visual: 'cross aura' },
      { level: 3, name: 'Bishop +3',       valueMul: 1.25, ability: 'Sanctuary: create safe zone 3x3 for 1 turn', passive: '', visual: 'cathedral glow' },
      { level: 4, name: 'Bishop +4',       valueMul: 1.4, ability: 'Excommunicate: remove enemy piece from board once', passive: 'All bishops +10% range', visual: 'stained glass trail' },
      { level: 5, name: 'Bishop +5',       valueMul: 1.6, ability: 'Judgment: destroy all enemy pieces on same color squares', passive: '', visual: 'divine beam' },
      { level: 6, name: 'Bishop +6',       valueMul: 1.85, ability: 'Apocalypse: reset entire board to starting position once', passive: 'All bishops immune to capture for 1 turn', visual: 'celestial light' },
    ],
    N: [
      { level: 0, name: 'Knight',          valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'Knight +1',       valueMul: 1.05, ability: 'Trample: move through enemy pieces', passive: '', visual: 'dust trail' },
      { level: 2, name: 'Knight +2',       valueMul: 1.15, ability: 'Flanking: +1 attack from behind', passive: 'Cannot be captured by bishops', visual: 'wind swirl' },
      { level: 3, name: 'Knight +3',       valueMul: 1.25, ability: 'Charge: move 4 squares in L-shape instead of 3', passive: '', visual: 'lightning trail' },
      { level: 4, name: 'Knight +4',       valueMul: 1.4, ability: 'Double Jump: make 2 knight moves in 1 turn once', passive: 'All knights move through pieces', visual: 'thunder effect' },
      { level: 5, name: 'Knight +5',       valueMul: 1.6, ability: 'Cavalry Charge: move in a 5-square L-shape', passive: '', visual: 'storm aura' },
      { level: 6, name: 'Knight +6',       valueMul: 1.85, ability: 'Ragnarok: capture all pieces in a 5x5 area once', passive: 'All knights +30% value', visual: 'apocalyptic aura' },
    ],
    P: [
      { level: 0, name: 'Pawn',            valueMul: 1.0, ability: '', passive: '', visual: 'default' },
      { level: 1, name: 'Pawn +1',         valueMul: 1.1, ability: 'Sidestep: move 1 square sideways once per game', passive: '', visual: 'slight glow' },
      { level: 2, name: 'Pawn +2',         valueMul: 1.2, ability: 'Fortify: cannot be captured for 1 turn', passive: 'Immune to knight forks', visual: 'shield icon' },
      { level: 3, name: 'Pawn +3',         valueMul: 1.35, ability: 'Double Capture: capture diagonally forward twice', passive: '', visual: 'twin blades' },
      { level: 4, name: 'Pawn +4',         valueMul: 1.5, ability: 'Promotion Boost: promote to any piece +1 level', passive: 'Adjacent pawns do not block each other', visual: 'golden glow' },
      { level: 5, name: 'Pawn +5',         valueMul: 1.7, ability: 'Phalanx: all pawns in same column move together once', passive: '', visual: 'phalanx formation' },
      { level: 6, name: 'Pawn +6',         valueMul: 2.0, ability: 'Revolution: promote to Queen +6 on reaching 8th rank', passive: 'All pawns +25% value', visual: 'revolutionary fire' },
    ],
  };

  function getEvolution(pieceType, level) {
    const table = EVOLUTIONS[pieceType];
    if (!table) return null;
    return table[Math.min(level, 6)] || table[0];
  }

  function getPieceStats(pieceType, level) {
    const evo = getEvolution(pieceType, level);
    const base = ChessEngine.BASE_VALUES[pieceType] || 1;
    return {
      type: pieceType,
      level: level,
      name: evo ? evo.name : `${pieceType} +${level}`,
      value: Math.round(base * (evo ? evo.valueMul : 1)),
      ability: evo ? evo.ability : '',
      passive: evo ? evo.passive : '',
      visual: evo ? evo.visual : 'default',
    };
  }

  function applyRGPBonuses(player) {
    // Compute global bonuses based on owned piece levels
    let globalValueBonus = 0;
    let globalDefenseBonus = 0;

    for (const [type, col] of Object.entries(player.pieceCollection)) {
      const evo = getEvolution(type, col.level);
      if (!evo) continue;
      // Extract bonuses from passive description
      if (evo.passive.includes('All pieces') && evo.passive.includes('% value')) {
        const match = evo.passive.match(/(\d+)%/);
        if (match) globalValueBonus += parseInt(match[1]);
      }
      if (evo.passive.includes('% defense')) {
        const match = evo.passive.match(/(\d+)%/);
        if (match) globalDefenseBonus += parseInt(match[1]);
      }
    }

    return { valueBonus: globalValueBonus, defenseBonus: globalDefenseBonus };
  }

  return {
    EVOLUTIONS, getEvolution, getPieceStats, applyRGPBonuses,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RPGSystem;
