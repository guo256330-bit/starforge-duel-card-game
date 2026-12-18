// Headless play tests for Starforge Duel logic: opening, energy, guard,
// rush, spells, AI turns and a full match to a winner.
import assert from 'node:assert';
import {
  createGame, beginMatch, canPlay, playCard, attack, legalTargets,
  endPlayerTurn, makeCard,
} from '../game/src/logic.js';

// Opening state
let g = createGame(7);
assert.equal(g.player.life, 30);
assert.equal(g.enemy.life, 30);
assert.equal(g.player.hand.length, 4);
assert.equal(g.player.deck.length, 30);
beginMatch(g);
assert.equal(g.phase, 'play');
assert.equal(g.player.maxEnergy, 1);
assert.equal(g.player.energy, 1);
assert.equal(g.player.hand.length, 5, 'draws on first turn');

// Deterministic seed gives the same opening hand
const g2 = createGame(7);
assert.deepEqual(g2.player.hand.map((c) => c.id), createGame(7).player.hand.map((c) => c.id));

// Playing a creature costs energy and respects summoning sickness
g.player.hand = [makeCard('ember-hound'), makeCard('cinder-imp')];
g.player.energy = 4; g.player.maxEnergy = 4;
let res = playCard(g, 'player', g.player.hand[0].uid);
assert.ok(res.ok);
assert.equal(g.player.energy, 1);
assert.equal(g.player.board.length, 1);
assert.equal(g.player.board[0].ready, false, 'no Rush, cannot attack yet');
assert.equal(attack(g, 'player', g.player.board[0].uid, 'hero').ok, false);

// Rush creature attacks immediately
res = playCard(g, 'player', g.player.hand[0].uid);
assert.ok(res.ok);
const imp = g.player.board.find((c) => c.id === 'cinder-imp');
assert.equal(imp.ready, true);
const enemyLifeBefore = g.enemy.life;
assert.ok(attack(g, 'player', imp.uid, 'hero').ok);
assert.equal(g.enemy.life, enemyLifeBefore - 2);
assert.equal(attack(g, 'player', imp.uid, 'hero').ok, false, 'one attack per turn');

// Guard must be struck before the hero
g = createGame(11);
beginMatch(g);
const warden = makeCard('reef-warden'); warden.ready = true;
g.enemy.board = [warden];
const lancer = makeCard('star-lancer'); lancer.ready = true;
g.player.board = [lancer];
assert.deepEqual(legalTargets(g, 'player'), [warden.uid]);
assert.equal(attack(g, 'player', lancer.uid, 'hero').ok, false, 'guard blocks hero');
assert.ok(attack(g, 'player', lancer.uid, warden.uid).ok);
assert.equal(warden.curHp, 6 - 3);
assert.equal(lancer.curHp, 2 - 2);
assert.equal(g.player.board.length, 0, 'lancer died to retaliation');

// Spells: damage, heal, draw, blast
g = createGame(3);
beginMatch(g);
g.player.energy = 8; g.player.maxEnergy = 8;
g.player.life = 20;
g.player.hand = [makeCard('spark-bolt'), makeCard('moonwell'), makeCard('star-chart'), makeCard('meteor-fall')];
const foe = makeCard('tide-sprite'); foe.ready = true;
g.enemy.board = [foe];
playCard(g, 'player', g.player.hand[0].uid);
assert.equal(g.enemy.life, 27);
playCard(g, 'player', g.player.hand[0].uid);
assert.equal(g.player.life, 26);
const handBefore = g.player.hand.length;
playCard(g, 'player', g.player.hand[0].uid);
assert.equal(g.player.hand.length, handBefore - 1 + 2);
g.player.energy = 8;
playCard(g, 'player', g.player.hand[0].uid);
assert.equal(g.enemy.board.length, 0, 'meteor kills the sprite');

// Cannot overspend energy or overfill the board
g.player.energy = 0;
g.player.hand = [makeCard('cinder-imp')];
assert.equal(canPlay(g, 'player', g.player.hand[0]), false);
g.player.energy = 8;
g.player.board = [makeCard('tide-sprite'), makeCard('tide-sprite'), makeCard('tide-sprite'), makeCard('tide-sprite')];
assert.equal(canPlay(g, 'player', g.player.hand[0]), false, 'board cap of 4');

// AI takes a full turn and hands back with grown energy
g = createGame(21);
beginMatch(g);
const moves = endPlayerTurn(g);
assert.ok(Array.isArray(moves));
assert.equal(g.active, 'player');
assert.equal(g.player.maxEnergy, 2);
assert.equal(g.turn, 2);

// Full autopilot match reaches a winner
g = createGame(42);
beginMatch(g);
for (let round = 0; round < 80 && !g.winner; round++) {
  for (let guard = 0; guard < 8; guard++) {
    const playable = g.player.hand.filter((c) => canPlay(g, 'player', c))
      .sort((a, b) => b.cost - a.cost);
    if (!playable.length) break;
    playCard(g, 'player', playable[0].uid);
    if (g.winner) break;
  }
  for (const c of [...g.player.board]) {
    if (c.ready && !g.winner) {
      const targets = legalTargets(g, 'player');
      attack(g, 'player', c.uid, targets.includes('hero') ? 'hero' : targets[0]);
    }
  }
  if (!g.winner) endPlayerTurn(g);
}
assert.ok(g.winner === 'player' || g.winner === 'enemy', `match finished, winner=${g.winner}`);
assert.equal(g.phase, 'over');
console.log(`all logic tests passed (autopilot winner: ${g.winner}, turns: ${g.turn})`);
