// Starforge Duel — pure game logic. No DOM here, so tests can play whole
// matches headlessly and the browser layer only renders state.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff7a45' },
  tide: { name: 'Tide', glyph: '●', color: '#4fc3ff' },
  grove: { name: 'Grove', glyph: '◆', color: '#7ee08a' },
  star: { name: 'Star', glyph: '★', color: '#ffd75e' },
};

// kind: creature | spell. effect: damage | heal | draw | buff | blast.
export const TEMPLATES = [
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', cost: 1, kind: 'creature', atk: 2, hp: 1, keyword: 'Rush', text: 'Rush. Attacks the turn it lands.' },
  { id: 'tide-sprite', name: 'Tide Sprite', suit: 'tide', cost: 1, kind: 'creature', atk: 1, hp: 3, text: 'A small wave with big patience.' },
  { id: 'moss-squire', name: 'Moss Squire', suit: 'grove', cost: 2, kind: 'creature', atk: 2, hp: 3, keyword: 'Guard', text: 'Guard. Enemies must strike it first.' },
  { id: 'star-lancer', name: 'Star Lancer', suit: 'star', cost: 2, kind: 'creature', atk: 3, hp: 2, text: 'Its lance is a falling star, caught.' },
  { id: 'ember-hound', name: 'Ember Hound', suit: 'ember', cost: 3, kind: 'creature', atk: 4, hp: 3, text: 'It fetches sparks and grudges.' },
  { id: 'reef-warden', name: 'Reef Warden', suit: 'tide', cost: 3, kind: 'creature', atk: 2, hp: 6, keyword: 'Guard', text: 'Guard. The reef does not blink.' },
  { id: 'thorn-ranger', name: 'Thorn Ranger', suit: 'grove', cost: 3, kind: 'creature', atk: 3, hp: 4, text: 'Every path she walks grows teeth.' },
  { id: 'comet-rider', name: 'Comet Rider', suit: 'star', cost: 4, kind: 'creature', atk: 5, hp: 4, keyword: 'Rush', text: 'Rush. Arrives before the thunder.' },
  { id: 'forge-giant', name: 'Forge Giant', suit: 'ember', cost: 5, kind: 'creature', atk: 6, hp: 7, text: 'The anvil learned to walk.' },
  { id: 'abyss-oracle', name: 'Abyss Oracle', suit: 'tide', cost: 5, kind: 'creature', atk: 4, hp: 8, text: 'It has seen your next three turns.' },
  { id: 'elder-oakheart', name: 'Elder Oakheart', suit: 'grove', cost: 6, kind: 'creature', atk: 7, hp: 9, keyword: 'Guard', text: 'Guard. Older than the table itself.' },
  { id: 'nova-sovereign', name: 'Nova Sovereign', suit: 'star', cost: 7, kind: 'creature', atk: 9, hp: 9, text: 'A crown of collapsing light.' },
  { id: 'spark-bolt', name: 'Spark Bolt', suit: 'ember', cost: 1, kind: 'spell', effect: 'damage', amount: 3, text: 'Deal 3 damage to the enemy hero.' },
  { id: 'moonwell', name: 'Moonwell', suit: 'tide', cost: 2, kind: 'spell', effect: 'heal', amount: 6, text: 'Restore 6 life to your hero.' },
  { id: 'star-chart', name: 'Star Chart', suit: 'star', cost: 2, kind: 'spell', effect: 'draw', amount: 2, text: 'Draw 2 cards.' },
  { id: 'wild-growth', name: 'Wild Growth', suit: 'grove', cost: 2, kind: 'spell', effect: 'buff', amount: 2, text: 'Give your strongest creature +2/+2.' },
  { id: 'meteor-fall', name: 'Meteor Fall', suit: 'ember', cost: 4, kind: 'spell', effect: 'blast', amount: 3, text: 'Deal 3 damage to every enemy creature.' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uidCounter = 1;
export function makeCard(templateId) {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t) throw new Error(`unknown card ${templateId}`);
  return { ...t, uid: uidCounter++, curHp: t.hp ?? 0, ready: false };
}

export function buildDeck(rng) {
  const ids = [];
  for (const t of TEMPLATES) { ids.push(t.id, t.id); }
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.map(makeCard);
}

function makeSide(name) {
  return { name, life: 30, maxLife: 30, energy: 0, maxEnergy: 0, hand: [], board: [], deck: [], discard: 0 };
}

export function createGame(seed = 1) {
  uidCounter = 1;
  const rng = mulberry32(seed);
  const game = {
    seed, rng, turn: 0, active: 'player', phase: 'title',
    player: makeSide('You'), enemy: makeSide('Nova Warden'),
    log: [], winner: null,
  };
  game.player.deck = buildDeck(rng);
  game.enemy.deck = buildDeck(rng);
  for (let i = 0; i < 4; i++) { drawCard(game, 'player'); drawCard(game, 'enemy'); }
  return game;
}

export function other(side) { return side === 'player' ? 'enemy' : 'player'; }

export function drawCard(game, side) {
  const s = game[side];
  if (s.deck.length === 0) { s.life -= 2; game.log.push(`${s.name} is out of cards and takes 2 fatigue.`); checkWin(game); return null; }
  const card = s.deck.pop();
  if (s.hand.length < 8) s.hand.push(card);
  return card;
}

export function startTurn(game, side) {
  const s = game[side];
  game.active = side;
  s.maxEnergy = Math.min(8, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const c of s.board) c.ready = true;
  drawCard(game, side);
}

export function beginMatch(game) {
  game.phase = 'play';
  game.turn = 1;
  startTurn(game, 'player');
  game.log.push('The duel begins. Spend energy, summon creatures, strike the Warden.');
}

export function canPlay(game, side, card) {
  const s = game[side];
  if (game.phase !== 'play' || game.active !== side) return false;
  if (card.cost > s.energy) return false;
  if (card.kind === 'creature' && s.board.length >= 4) return false;
  if (card.id === 'wild-growth' && s.board.length === 0) return false;
  return true;
}

export function playCard(game, side, uid) {
  const s = game[side];
  const foe = game[other(side)];
  const idx = s.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return { ok: false, why: 'not in hand' };
  const card = s.hand[idx];
  if (!canPlay(game, side, card)) return { ok: false, why: 'cannot play' };
  s.hand.splice(idx, 1);
  s.energy -= card.cost;
  if (card.kind === 'creature') {
    card.curHp = card.hp;
    card.ready = card.keyword === 'Rush';
    s.board.push(card);
    game.log.push(`${s.name} summons ${card.name} (${card.atk}/${card.hp}).`);
  } else {
    s.discard++;
    if (card.effect === 'damage') { foe.life -= card.amount; game.log.push(`${s.name} casts ${card.name} for ${card.amount}.`); }
    if (card.effect === 'heal') { s.life = Math.min(s.maxLife, s.life + card.amount); game.log.push(`${s.name} casts ${card.name}, restoring ${card.amount} life.`); }
    if (card.effect === 'draw') { for (let i = 0; i < card.amount; i++) drawCard(game, side); game.log.push(`${s.name} casts ${card.name} and draws ${card.amount}.`); }
    if (card.effect === 'buff') {
      const best = [...s.board].sort((a, b) => b.atk - a.atk)[0];
      best.atk += card.amount; best.hp += card.amount; best.curHp += card.amount;
      game.log.push(`${card.name} empowers ${best.name} to ${best.atk}/${best.curHp}.`);
    }
    if (card.effect === 'blast') {
      for (const c of foe.board) c.curHp -= card.amount;
      game.log.push(`${s.name} casts ${card.name} across the enemy board.`);
      sweepDead(game);
    }
  }
  checkWin(game);
  return { ok: true, card };
}

export function sweepDead(game) {
  for (const side of ['player', 'enemy']) {
    const s = game[side];
    const dead = s.board.filter((c) => c.curHp <= 0);
    for (const c of dead) game.log.push(`${c.name} shatters into stardust.`);
    s.board = s.board.filter((c) => c.curHp > 0);
    s.discard += dead.length;
  }
}

export function legalTargets(game, side) {
  const foe = game[other(side)];
  const guards = foe.board.filter((c) => c.keyword === 'Guard');
  if (guards.length) return guards.map((c) => c.uid);
  return ['hero', ...foe.board.map((c) => c.uid)];
}

export function attack(game, side, attackerUid, target) {
  const s = game[side];
  const foe = game[other(side)];
  const attacker = s.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || game.active !== side || game.phase !== 'play') return { ok: false, why: 'attacker not ready' };
  if (!legalTargets(game, side).includes(target)) return { ok: false, why: 'guard blocks' };
  attacker.ready = false;
  if (target === 'hero') {
    foe.life -= attacker.atk;
    game.log.push(`${attacker.name} strikes ${foe.name} for ${attacker.atk}.`);
  } else {
    const defender = foe.board.find((c) => c.uid === target);
    defender.curHp -= attacker.atk;
    attacker.curHp -= defender.atk;
    game.log.push(`${attacker.name} clashes with ${defender.name} (${attacker.atk} vs ${defender.atk}).`);
    sweepDead(game);
  }
  checkWin(game);
  return { ok: true };
}

export function checkWin(game) {
  if (game.winner) return game.winner;
  if (game.enemy.life <= 0 && game.player.life > 0) game.winner = 'player';
  else if (game.player.life <= 0) game.winner = 'enemy';
  if (game.winner) {
    game.phase = 'over';
    game.log.push(game.winner === 'player' ? 'The Nova Warden falls. Victory!' : 'Your light fades. Defeat.');
  }
  return game.winner;
}

// One full AI turn, step by step so the UI can animate the same moves.
export function aiTakeTurn(game) {
  const moves = [];
  if (game.phase !== 'play') return moves;
  startTurn(game, 'enemy');
  // Play the most expensive affordable card first, repeat until stuck.
  for (let guard = 0; guard < 8; guard++) {
    const playable = game.enemy.hand.filter((c) => canPlay(game, 'enemy', c))
      .sort((a, b) => b.cost - a.cost);
    if (!playable.length) break;
    const pick = playable[0];
    const res = playCard(game, 'enemy', pick.uid);
    if (!res.ok) break;
    moves.push(`play:${pick.name}`);
    if (game.winner) return moves;
  }
  // Attack: kill a creature when the trade is clean, otherwise go face.
  for (const attacker of [...game.enemy.board]) {
    if (!attacker.ready || game.winner) continue;
    const targets = legalTargets(game, 'enemy');
    const killable = game.player.board
      .filter((c) => targets.includes(c.uid) && c.curHp <= attacker.atk && c.atk >= 3)
      .sort((a, b) => b.atk - a.atk)[0];
    const target = killable ? killable.uid : (targets.includes('hero') ? 'hero' : targets[0]);
    if (target === undefined) continue;
    const res = attack(game, 'enemy', attacker.uid, target);
    if (res.ok) moves.push(`attack:${attacker.name}`);
  }
  if (!game.winner) {
    game.turn++;
    startTurn(game, 'player');
  }
  return moves;
}

export function endPlayerTurn(game) {
  if (game.phase !== 'play' || game.active !== 'player') return [];
  game.log.push('You end your turn.');
  return aiTakeTurn(game);
}
