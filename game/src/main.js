// Starforge Duel — browser layer: renders logic.js state, handles mouse and
// keyboard, and sets up deterministic scenes for screenshots (?shot=...).
import {
  SUITS, createGame, beginMatch, canPlay, playCard, attack,
  aiTakeTurn, legalTargets, makeCard,
} from './logic.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
let game = createGame(seed);
let selectedAttacker = null;
let busy = false;

const $ = (id) => document.getElementById(id);
const stage = $('stage');

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

function cardEl(card, opts = {}) {
  const el = document.createElement('div');
  el.className = 'card' + (card.kind === 'spell' ? ' spell' : '');
  el.dataset.suit = card.suit;
  el.dataset.uid = card.uid;
  const suit = SUITS[card.suit];
  el.innerHTML = `
    <div class="art"></div><div class="rings"></div>
    <div class="glyph" style="color:${suit.color}">${suit.glyph}</div>
    <div class="cost">${card.cost}</div>
    <div class="name">${card.name}</div>
    ${card.keyword ? `<div class="kw">${card.keyword}</div>` : ''}
    <div class="type-line">${suit.name} ${card.kind}</div>
    <div class="text">${card.text}</div>
    <div class="stat atk" title="Attack">${card.atk ?? ''}</div>
    <div class="stat hp${card.curHp < card.hp ? ' hurt' : ''}" title="Health">${card.curHp}</div>
    ${opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : ''}`;
  el.title = `${card.name} — ${card.cost} energy. ${card.text}`;
  return el;
}

function pips(el, energy, max) {
  el.innerHTML = '';
  for (let i = 0; i < Math.max(max, 1); i++) {
    const s = document.createElement('span');
    s.textContent = '◆';
    if (i >= energy) s.className = 'spent';
    el.appendChild(s);
  }
  const label = document.createElement('span');
  label.style.cssText = 'font:700 14px Verdana;color:#eaf7ff;letter-spacing:0';
  label.textContent = ` ${energy}/${max}`;
  el.appendChild(label);
}

function render() {
  const p = game.player;
  const e = game.enemy;
  $('player-life').textContent = Math.max(0, p.life);
  $('enemy-life').textContent = Math.max(0, e.life);
  $('player-life-fill').style.width = `${Math.max(0, p.life) / p.maxLife * 100}%`;
  $('enemy-life-fill').style.width = `${Math.max(0, e.life) / e.maxLife * 100}%`;
  $('player-sub').textContent = `Deck ${p.deck.length} · Discard ${p.discard} · Hand ${p.hand.length}`;
  $('enemy-sub').textContent = `Deck ${e.deck.length} · Discard ${e.discard} · Hand ${e.hand.length}`;
  pips($('player-energy'), p.energy, p.maxEnergy);
  pips($('enemy-energy'), e.energy, e.maxEnergy);
  $('turn-badge').textContent = game.phase === 'play'
    ? `Turn ${game.turn} · ${game.active === 'player' ? 'Your move' : 'Warden moves'}`
    : 'Starforge Duel';
  $('log-line').textContent = game.log[game.log.length - 1] || 'Welcome to the Starforge.';
  $('end-turn').disabled = busy || game.phase !== 'play' || game.active !== 'player';

  // Opponent hand: face-down backs.
  const eh = $('enemy-hand');
  eh.innerHTML = '';
  for (let i = 0; i < e.hand.length; i++) {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.textContent = '★';
    eh.appendChild(back);
  }

  const targets = selectedAttacker ? legalTargets(game, 'player') : [];
  $('enemy-hero').classList.toggle('targetable', targets.includes('hero'));

  const eb = $('enemy-board');
  eb.innerHTML = e.board.length ? '' : '<div class="board-empty">The Warden has summoned nothing… yet.</div>';
  for (const c of e.board) {
    const el = cardEl(c);
    if (targets.includes(c.uid)) {
      el.classList.add('targetable');
      el.addEventListener('click', () => doAttack(c.uid));
    }
    eb.appendChild(el);
  }

  const pb = $('player-board');
  pb.innerHTML = p.board.length ? '' : '<div class="board-empty">Your side of the table is empty — play a creature card below.</div>';
  for (const c of p.board) {
    const el = cardEl(c);
    if (game.phase === 'play' && game.active === 'player' && c.ready && !busy) {
      el.classList.add('ready');
      el.addEventListener('click', () => {
        selectedAttacker = selectedAttacker === c.uid ? null : c.uid;
        sfx.click();
        render();
      });
    } else if (game.phase === 'play') {
      el.classList.add('sleeping');
    }
    if (selectedAttacker === c.uid) el.classList.add('selected');
    pb.appendChild(el);
  }

  const hand = $('player-hand');
  hand.innerHTML = '';
  const n = p.hand.length;
  p.hand.forEach((c, i) => {
    const playable = !busy && canPlay(game, 'player', c);
    const el = cardEl(c, { keyHint: i + 1 });
    el.classList.add(playable ? 'playable' : 'unplayable');
    const tilt = n > 1 ? (i - (n - 1) / 2) * 2.4 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 5 : 0;
    el.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    if (playable) el.addEventListener('click', () => doPlay(c.uid));
    hand.appendChild(el);
  });
}

function showOverlay(kind) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden', 'defeat');
  if (kind === 'victory') {
    $('overlay-title').textContent = 'Victory!';
    $('overlay-text').textContent = `The Nova Warden shatters into stardust on turn ${game.turn}. You finish with ${Math.max(0, game.player.life)} life and ${game.player.hand.length} cards in hand — the Starforge is yours.`;
    $('overlay-btn').textContent = 'Duel Again';
  } else if (kind === 'defeat') {
    overlay.classList.add('defeat');
    $('overlay-title').textContent = 'Defeat';
    $('overlay-text').textContent = `The Warden's light overwhelms yours on turn ${game.turn}. She keeps ${Math.max(0, game.enemy.life)} life. Shuffle the forge and try another line of play.`;
    $('overlay-btn').textContent = 'Try Again';
  } else {
    $('overlay-title').textContent = 'Starforge Duel';
    $('overlay-btn').textContent = 'Begin the Duel';
  }
}

function afterAction() {
  render();
  if (game.winner === 'player') { sfx.win(); showOverlay('victory'); }
  if (game.winner === 'enemy') { sfx.lose(); showOverlay('defeat'); }
}

function doPlay(uid) {
  const card = game.player.hand.find((c) => c.uid === uid);
  const res = playCard(game, 'player', uid);
  if (!res.ok) return;
  if (card && card.kind === 'spell') sfx.spell(); else sfx.play();
  selectedAttacker = null;
  afterAction();
}

function doAttack(target) {
  if (!selectedAttacker) return;
  const res = attack(game, 'player', selectedAttacker, target);
  if (!res.ok) return;
  sfx.attack();
  selectedAttacker = null;
  afterAction();
}

$('enemy-hero').addEventListener('click', () => doAttack('hero'));

$('end-turn').addEventListener('click', () => {
  if (busy || game.phase !== 'play' || game.active !== 'player') return;
  busy = true;
  selectedAttacker = null;
  game.active = 'enemy';
  game.log.push('The Nova Warden takes her turn…');
  render();
  setTimeout(() => {
    aiTakeTurn(game);
    busy = false;
    if (!game.winner) sfx.hurt();
    afterAction();
  }, 650);
});

$('overlay-btn').addEventListener('click', () => {
  sfx.click();
  if (game.phase === 'over') game = createGame(Math.floor(Math.random() * 1e9));
  $('overlay').classList.add('hidden');
  selectedAttacker = null;
  beginMatch(game);
  render();
});

addEventListener('keydown', (ev) => {
  if (game.phase !== 'play') {
    if (ev.key === 'Enter') $('overlay-btn').click();
    return;
  }
  if (ev.key >= '1' && ev.key <= '8') {
    const card = game.player.hand[Number(ev.key) - 1];
    if (card && !busy && canPlay(game, 'player', card)) doPlay(card.uid);
  } else if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault();
    $('end-turn').click();
  } else if (ev.key === 'Escape') {
    selectedAttacker = null;
    render();
  }
});

// Deterministic screenshot scenes: a rich mid-game table behind each screen.
function setupShot(kind) {
  game = createGame(seed);
  beginMatch(game);
  const p = game.player;
  const e = game.enemy;
  p.life = 24; e.life = 19;
  p.maxEnergy = 6; p.energy = 4;
  e.maxEnergy = 6; e.energy = 2;
  game.turn = 6;
  const put = (side, id, ready = true, hurt = 0) => {
    const c = makeCard(id);
    c.curHp = c.hp - hurt;
    c.ready = ready;
    game[side].board.push(c);
    return c;
  };
  put('enemy', 'reef-warden');
  put('enemy', 'ember-hound', true, 1);
  put('enemy', 'star-lancer');
  put('player', 'thorn-ranger');
  put('player', 'comet-rider');
  put('player', 'moss-squire', false, 1);
  p.hand = ['nova-sovereign', 'spark-bolt', 'moonwell', 'star-chart', 'cinder-imp'].map(makeCard);
  e.hand = ['forge-giant', 'meteor-fall', 'tide-sprite', 'wild-growth'].map(makeCard);
  p.deck = p.deck.slice(0, 17);
  e.deck = e.deck.slice(0, 16);
  game.log = ['Comet Rider crashes into Reef Warden — Guard holds the line.'];
  if (kind === 'title') {
    showOverlay('title');
  } else if (kind === 'table') {
    $('overlay').classList.add('hidden');
    selectedAttacker = p.board[1].uid;
  } else if (kind === 'victory') {
    e.life = 0; game.winner = 'player'; game.phase = 'over';
    game.log = ['Nova Sovereign strikes the Warden for 9. The forge goes quiet.'];
    showOverlay('victory');
  } else if (kind === 'defeat') {
    p.life = 0; e.life = 11; game.winner = 'enemy'; game.phase = 'over';
    game.log = ['Forge Giant strikes you for 6. Your light fades.'];
    showOverlay('defeat');
  }
  render();
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else { showOverlay('title'); render(); }

// Exposed for automated play tests.
window.__starforge = { get game() { return game; }, render };
