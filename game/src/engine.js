// Ashen Sigil — run and combat engine. Pure logic, no DOM: the browser UI
// renders this state and the Node test-suite drives whole runs through it.
//
// A run climbs a 15-floor branching map to the Sigil Keeper. Combat is
// energy-and-hand card play against telegraphed enemy intents; between
// fights the deck grows through rewards, shops, rests, events and relics.

import {
  CARDS, CARD_BY_ID, STARTER_DECK, ENEMIES, RELICS, POTIONS, EVENTS,
  healRun, grantRandomRelic,
} from './data.js';

// ---------- seeded RNG ----------
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

export const DIFFICULTIES = {
  story: { label: 'Story', enemyHp: 0.9, enemyDmg: 0.8, score: 1 },
  standard: { label: 'Standard', enemyHp: 0.95, enemyDmg: 0.84, score: 2 },
  ashen: { label: 'Ashen', enemyHp: 1.12, enemyDmg: 1.08, score: 3 },
};

// ---------- map ----------
export const FLOORS = 15;
// Node types: battle, elite, rest, shop, event, treasure, boss.
export function generateMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    if (floor === FLOORS) { rows.push([{ floor, col: 2, type: 'boss', next: [] }]); continue; }
    if (floor === FLOORS - 1) {
      rows.push([1, 2, 3].map((col) => ({ floor, col, type: 'rest', next: [] })));
      continue;
    }
    const count = floor === 1 ? 3 : randInt(rng, 3, 5);
    const cols = shuffle(rng, [0, 1, 2, 3, 4]).slice(0, count).sort((a, b) => a - b);
    rows.push(cols.map((col) => ({ floor, col, type: nodeType(rng, floor), next: [] })));
  }
  // Edges: each node links to the nearest node(s) on the next floor, and
  // every node on the next floor keeps at least one incoming edge.
  for (let f = 0; f < rows.length - 1; f++) {
    const cur = rows[f]; const nxt = rows[f + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col));
      node.next.push(nxt.indexOf(sorted[0]));
      if (sorted[1] && Math.abs(sorted[1].col - node.col) <= 1 && rng() < 0.55) {
        node.next.push(nxt.indexOf(sorted[1]));
      }
      node.next = [...new Set(node.next)].sort((a, b) => a - b);
    }
    nxt.forEach((node, i) => {
      if (!cur.some((c) => c.next.includes(i))) {
        const nearest = [...cur].sort((a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col))[0];
        nearest.next = [...new Set([...nearest.next, i])].sort((a, b) => a - b);
      }
    });
  }
  return rows;
}
function nodeType(rng, floor) {
  if (floor === 1) return 'battle';
  if (floor === 8) return rng() < 0.6 ? 'treasure' : 'battle';
  const roll = rng();
  if (floor >= 5 && roll < 0.14) return 'elite';
  if (roll < 0.24) return 'event';
  if (roll < 0.33) return 'shop';
  if (roll < 0.43 && floor >= 4) return 'rest';
  return 'battle';
}

// ---------- run ----------
export function newRun(seedText, difficulty = 'standard') {
  const seed = String(seedText || 'ashen-sigil');
  const rng = mulberry32(hashSeed(seed));
  return {
    seed, difficulty, rngState: null,
    hp: 80, maxHp: 80, gold: 60,
    deck: STARTER_DECK.map((id) => ({ id, up: false })),
    relics: [], potions: ['healing'],
    map: generateMap(rng),
    floor: 0, nodeIndex: -1, visited: [], // "floor:index" strings
    stats: { kills: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, goldEarned: 0, elites: 0 },
    phoenixUsed: false, over: false, won: false,
    // rng is re-created from seed + a draw counter so a saved run resumes
    // on the exact same random stream.
    draws: 0,
  };
}
// The run's live RNG: deterministic from (seed, draws). Callers use runRng
// so every random choice advances the saved counter.
export function runRng(run) {
  const base = mulberry32(hashSeed(run.seed) ^ 0x9e3779b9);
  for (let i = 0; i < run.draws; i++) base();
  return () => { run.draws++; return base(); };
}
export function reachableNodes(run) {
  if (run.floor === 0) return run.map[0].map((_, i) => i);
  const cur = run.map[run.floor - 1][run.nodeIndex];
  return cur ? cur.next : [];
}
export function currentNode(run) {
  return run.floor === 0 ? null : run.map[run.floor - 1][run.nodeIndex];
}
export function score(run) {
  const d = DIFFICULTIES[run.difficulty];
  return Math.round((run.floor * 100 + run.stats.kills * 25 + run.stats.elites * 150
    + (run.won ? 1000 + run.hp * 5 : 0) + run.gold) * d.score);
}

// ---------- combat ----------
function tierForFloor(floor) { return floor <= 5 ? 1 : floor <= 10 ? 2 : 3; }
export function pickEncounter(rng, floor, type) {
  if (type === 'boss') return ['sigilkeeper'];
  if (type === 'elite') {
    const elites = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === 'elite');
    return [pick(rng, elites)];
  }
  const tier = tierForFloor(floor);
  const pool = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === tier);
  const lower = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === Math.max(1, tier - 1));
  const count = floor <= 2 ? 1 : rng() < 0.42 ? 2 : rng() < 0.12 ? 3 : 1;
  const foes = [];
  for (let i = 0; i < count; i++) foes.push(pick(rng, i === 0 ? pool : [...pool, ...lower]));
  return foes;
}

export function startCombat(run, type) {
  const rng = runRng(run);
  const diff = DIFFICULTIES[run.difficulty];
  const ids = pickEncounter(rng, run.floor, type);
  const enemies = ids.map((id, i) => {
    const def = ENEMIES[id];
    const hp = Math.round(randInt(rng, def.hp[0], def.hp[1]) * diff.enemyHp);
    return {
      uid: i, id, name: def.name, kind: def.kind, hp, maxHp: hp, block: 0,
      str: 0, vuln: 0, weak: 0, scorch: 0, intent: null, lastMove: -1,
      boss: def.tier === 'boss', enraged: false, alive: true,
    };
  });
  const combat = {
    type, turn: 0, over: false, won: false,
    player: {
      block: 0, energy: 0, maxEnergy: 3, str: 0, dex: 0, thorns: 0,
      vuln: 0, weak: 0, frail: 0, scorch: 0, plated: 0, ritual: 0,
      drawPerTurn: 0, retainBlock: false,
    },
    enemies,
    drawPile: shuffle(rng, run.deck.map((c, i) => ({ ...c, uid: i }))),
    hand: [], discardPile: [], exhaustPile: [],
    cardsPlayedThisCombat: 0, log: [],
  };
  if (run.relics.includes('whetstone')) combat.player.str += 1;
  if (run.relics.includes('tortoise')) combat.player.block += 8;
  if (run.relics.includes('thorncrown')) combat.player.thorns += 3;
  for (const e of enemies) chooseIntent(run, combat, e);
  beginPlayerTurn(run, combat, true);
  return combat;
}

function chooseIntent(run, combat, enemy) {
  const rng = runRng(run);
  const moves = ENEMIES[enemy.id].moves;
  let pool = moves.map((m, i) => ({ m, i })).filter(({ i }) => i !== enemy.lastMove);
  if (!pool.length) pool = moves.map((m, i) => ({ m, i }));
  const total = pool.reduce((s, x) => s + (x.m.w || 1), 0);
  let roll = rng() * total;
  for (const x of pool) { roll -= x.m.w || 1; if (roll <= 0) { enemy.intent = x.m; enemy.lastMove = x.i; return; } }
  enemy.intent = pool[pool.length - 1].m;
  enemy.lastMove = pool[pool.length - 1].i;
}

export function cardFx(card) {
  const def = CARD_BY_ID[card.id];
  return card.up && def.up ? { ...def.fx, ...def.up } : def.fx;
}
export function cardCost(card) {
  const def = CARD_BY_ID[card.id];
  return card.up && def.upCost !== undefined ? def.upCost : def.cost;
}

function drawCards(run, combat, n) {
  const rng = runRng(run);
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) return;
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) return;
      combat.drawPile = shuffle(rng, combat.discardPile);
      combat.discardPile = [];
      combat.log.push('Discard pile shuffled into the deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

function beginPlayerTurn(run, combat, first = false) {
  combat.turn++;
  const p = combat.player;
  if (!first) {
    // Scorch on the player ticks, then decays.
    if (p.scorch > 0) { damagePlayer(run, combat, p.scorch, true); p.scorch = Math.max(0, p.scorch - 1); }
    if (p.vuln > 0) p.vuln--;
    if (p.weak > 0) p.weak--;
    if (p.frail > 0) p.frail--;
  }
  if (combat.over) return;
  if (!p.retainBlock) p.block = first ? p.block : 0;
  if (p.plated) p.block += p.plated;
  if (p.ritual) p.str += p.ritual;
  p.energy = p.maxEnergy + (first && run.relics.includes('lantern') ? 1 : 0);
  const draw = 5 + p.drawPerTurn + (first && run.relics.includes('swiftboots') ? 1 : 0);
  drawCards(run, combat, draw);
}

// Damage to an enemy, honouring Vulnerable and Block. Returns HP lost.
export function damageEnemy(run, combat, enemy, base, fromAttack = true) {
  if (!enemy.alive) return 0;
  let dmg = base;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const lost = dmg - blocked;
  enemy.hp -= lost;
  run.stats.damageDealt += lost;
  if (enemy.hp <= 0) {
    enemy.hp = 0; enemy.alive = false;
    run.stats.kills++;
    combat.log.push(`${enemy.name} crumbles to ash.`);
    if (combat.enemies.every((e) => !e.alive)) { combat.over = true; combat.won = true; }
  } else if (enemy.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
    enemy.enraged = true; enemy.str += 3;
    combat.log.push('The Sigil Keeper cracks open — its blows grow heavier!');
  }
  return lost;
}
// Damage to the player. `piercing` ignores Block (Scorch, self-harm).
export function damagePlayer(run, combat, base, piercing = false) {
  const p = combat.player;
  let dmg = base;
  if (!piercing && p.vuln > 0) dmg = Math.floor(dmg * 1.5);
  if (!piercing) {
    const blocked = Math.min(p.block, dmg);
    p.block -= blocked;
    dmg -= blocked;
  }
  run.hp -= dmg;
  run.stats.damageTaken += dmg;
  if (run.hp <= 0) {
    if (run.relics.includes('phoenixfeather') && !run.phoenixUsed) {
      run.phoenixUsed = true;
      run.hp = Math.max(1, Math.floor(run.maxHp * 0.3));
      combat.log.push('The Phoenix Feather burns — you rise from the ash!');
    } else {
      run.hp = 0; run.over = true; run.won = false;
      combat.over = true; combat.won = false;
    }
  }
  return dmg;
}

export function canPlay(run, combat, card) {
  return !combat.over && combat.player.energy >= cardCost(card);
}

// Play a hand card. targetUid required for target:'enemy' cards.
// Returns a list of visual events for the UI: {kind, uid?, amount, text}
export function playCard(run, combat, handIndex, targetUid = null) {
  const events = [];
  const card = combat.hand[handIndex];
  if (!card || !canPlay(run, combat, card)) return events;
  const def = CARD_BY_ID[card.id];
  const fx = cardFx(card);
  const p = combat.player;
  p.energy -= cardCost(card);
  combat.hand.splice(handIndex, 1);
  run.stats.cardsPlayed++;
  combat.cardsPlayedThisCombat++;

  const targets = def.target === 'all'
    ? combat.enemies.filter((e) => e.alive)
    : def.target === 'enemy'
      ? combat.enemies.filter((e) => e.alive && e.uid === targetUid)
      : [];
  if (def.target === 'enemy' && !targets.length) { // fizzle safety: refund
    p.energy += cardCost(card); combat.hand.splice(handIndex, 0, card);
    run.stats.cardsPlayed--; combat.cardsPlayedThisCombat--;
    return events;
  }

  if (fx.selfDmg) { const lost = damagePlayer(run, combat, fx.selfDmg, true); events.push({ kind: 'hurt', amount: lost }); }
  if (fx.dmg) {
    for (const enemy of targets) {
      for (let hit = 0; hit < (fx.hits || 1) && enemy.alive; hit++) {
        let base = fx.dmg + p.str;
        if (p.weak > 0) base = Math.floor(base * 0.75);
        const lost = damageEnemy(run, combat, enemy, Math.max(0, base));
        events.push({ kind: 'hit', uid: enemy.uid, amount: lost });
      }
      if (run.relics.includes('pyrebrand') && def.type === 'attack' && enemy.alive) enemy.scorch += 1;
    }
  }
  for (const enemy of targets) {
    if (!enemy.alive) continue;
    if (fx.scorch) { enemy.scorch += fx.scorch; events.push({ kind: 'status', uid: enemy.uid, text: `Scorch +${fx.scorch}` }); }
    if (fx.vuln) { enemy.vuln += fx.vuln; events.push({ kind: 'status', uid: enemy.uid, text: `Vulnerable ${fx.vuln}` }); }
    if (fx.weak) { enemy.weak += fx.weak; events.push({ kind: 'status', uid: enemy.uid, text: `Weak ${fx.weak}` }); }
  }
  if (fx.block) {
    let gain = fx.block + p.dex;
    if (p.frail > 0) gain = Math.floor(gain * 0.75);
    p.block += Math.max(0, gain);
    events.push({ kind: 'block', amount: Math.max(0, gain) });
  }
  if (fx.energy) p.energy += fx.energy;
  if (fx.draw) drawCards(run, combat, fx.draw);
  if (fx.heal) { healRun(run, fx.heal); events.push({ kind: 'heal', amount: fx.heal }); }
  if (fx.str) p.str += fx.str;
  if (fx.dex) p.dex += fx.dex;
  if (fx.thorns) p.thorns += fx.thorns;
  if (fx.plated) p.plated += fx.plated;
  if (fx.ritual) p.ritual += fx.ritual;
  if (fx.drawPerTurn) p.drawPerTurn += fx.drawPerTurn;
  if (fx.retainBlock) p.retainBlock = true;
  if (fx.selfWeak) p.weak += fx.selfWeak;
  if (fx.selfFrail) p.frail += fx.selfFrail;

  if (def.type === 'power' || fx.exhaust) combat.exhaustPile.push(card);
  else combat.discardPile.push(card);

  if (run.relics.includes('hourglass') && combat.cardsPlayedThisCombat % 3 === 0 && !combat.over) {
    drawCards(run, combat, 1);
    events.push({ kind: 'status', text: 'Hourglass: draw 1' });
  }
  return events;
}

export function usePotion(run, combat, potionIndex) {
  const events = [];
  const id = run.potions[potionIndex];
  if (!id || combat.over) return events;
  run.potions.splice(potionIndex, 1);
  const p = combat.player;
  if (id === 'healing') { healRun(run, 20); events.push({ kind: 'heal', amount: 20 }); }
  if (id === 'energy') p.energy += 2;
  if (id === 'block') { p.block += 12; events.push({ kind: 'block', amount: 12 }); }
  if (id === 'might') p.str += 2;
  if (id === 'swift') drawCards(run, combat, 3);
  if (id === 'fire') {
    for (const e of combat.enemies.filter((x) => x.alive)) {
      e.scorch += 8; events.push({ kind: 'status', uid: e.uid, text: 'Scorch +8' });
    }
  }
  return events;
}

// End the player turn: enemies act on their intents, then a new turn begins.
export function endTurn(run, combat) {
  const events = [];
  if (combat.over) return events;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  const diff = DIFFICULTIES[run.difficulty];
  for (const enemy of combat.enemies) {
    if (combat.over) break;
    if (!enemy.alive) continue;
    // Scorch ticks before the enemy acts.
    if (enemy.scorch > 0) {
      const lost = damageEnemy(run, combat, enemy, enemy.scorch, false);
      events.push({ kind: 'scorchTick', uid: enemy.uid, amount: lost });
      enemy.scorch = Math.max(0, enemy.scorch - 1);
      if (!enemy.alive) continue;
    }
    enemy.block = 0;
    const move = enemy.intent;
    if (move.kind === 'attack' || move.kind === 'attackDebuff') {
      for (let hit = 0; hit < (move.hits || 1); hit++) {
        let base = Math.round((move.dmg + enemy.str) * diff.enemyDmg);
        if (enemy.weak > 0) base = Math.floor(base * 0.75);
        const lost = damagePlayer(run, combat, Math.max(0, base));
        events.push({ kind: 'hurt', uid: enemy.uid, amount: lost });
        if (combat.player.thorns > 0 && enemy.alive) {
          const back = damageEnemy(run, combat, enemy, combat.player.thorns, false);
          events.push({ kind: 'hit', uid: enemy.uid, amount: back });
        }
        if (combat.over) break;
      }
      if (move.weak) combat.player.weak += move.weak;
      if (move.frail) combat.player.frail += move.frail;
    } else if (move.kind === 'block') {
      enemy.block += move.amt;
      events.push({ kind: 'enemyBlock', uid: enemy.uid, amount: move.amt });
    } else if (move.kind === 'buff') {
      enemy.str += move.str;
      events.push({ kind: 'status', uid: enemy.uid, text: `Strength +${move.str}` });
    } else if (move.kind === 'debuff') {
      if (move.weak) combat.player.weak += move.weak;
      if (move.frail) combat.player.frail += move.frail;
      if (move.vuln) combat.player.vuln += move.vuln;
      events.push({ kind: 'status', text: 'You are afflicted!' });
    } else if (move.kind === 'scorch') {
      combat.player.scorch += move.amt;
      events.push({ kind: 'status', text: `Scorch +${move.amt} on you` });
    }
    if (enemy.vuln > 0) enemy.vuln--;
    if (enemy.weak > 0) enemy.weak--;
    if (enemy.alive) chooseIntent(run, combat, enemy);
  }
  if (!combat.over) beginPlayerTurn(run, combat);
  return events;
}

export function intentText(enemy, difficulty = 'standard') {
  const move = enemy.intent;
  if (!move) return '';
  const diff = DIFFICULTIES[difficulty];
  if (move.kind === 'attack' || move.kind === 'attackDebuff') {
    let base = Math.round((move.dmg + enemy.str) * diff.enemyDmg);
    if (enemy.weak > 0) base = Math.floor(base * 0.75);
    const hits = move.hits || 1;
    return hits > 1 ? `${base}×${hits}` : `${base}`;
  }
  if (move.kind === 'block') return `Block ${move.amt}`;
  if (move.kind === 'buff') return `Strength +${move.str}`;
  if (move.kind === 'scorch') return `Scorch ${move.amt}`;
  if (move.kind === 'debuff') {
    if (move.weak) return `Weak ${move.weak}`;
    if (move.frail) return `Frail ${move.frail}`;
    if (move.vuln) return `Vulnerable ${move.vuln}`;
  }
  return move.kind;
}
export function intentKind(enemy) {
  const k = enemy.intent?.kind;
  if (k === 'attack') return 'attack';
  if (k === 'attackDebuff') return 'attackDebuff';
  return k || 'unknown';
}

// ---------- rewards / economy ----------
export function rollCardRewards(run, type) {
  const rng = runRng(run);
  const count = run.relics.includes('deeppockets') ? 4 : 3;
  const weights = type === 'elite'
    ? { common: 40, uncommon: 40, rare: 20 }
    : { common: 62, uncommon: 30, rare: 8 };
  const offers = [];
  let guard = 0;
  while (offers.length < count && guard++ < 60) {
    const roll = rng() * 100;
    const rarity = roll < weights.rare ? 'rare'
      : roll < weights.rare + weights.uncommon ? 'uncommon' : 'common';
    const pool = CARDS.filter((c) => c.rarity === rarity && !offers.includes(c.id));
    if (pool.length) offers.push(pick(rng, pool).id);
  }
  return offers;
}
export function battleRewards(run, type) {
  const rng = runRng(run);
  let gold = type === 'elite' ? randInt(rng, 35, 55) : randInt(rng, 14, 28);
  if (run.relics.includes('coinpurse')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.stats.goldEarned += gold;
  const rewards = { gold, cards: rollCardRewards(run, type), potion: null, relic: null };
  if (rng() < 0.4 && run.potions.length < 3) {
    rewards.potion = pick(rng, POTIONS).id;
    run.potions.push(rewards.potion);
  }
  if (type === 'elite') {
    rewards.relic = grantRandomRelic(run, rng);
    run.stats.elites++;
  }
  if (run.relics.includes('vial')) healRun(run, 3);
  return rewards;
}
export function shopStock(run) {
  const rng = runRng(run);
  const discount = run.relics.includes('coinpurse') ? 0.85 : 1;
  const price = (base) => Math.round(base * discount);
  const cards = [];
  const pool = CARDS.filter((c) => c.rarity !== 'starter');
  while (cards.length < 5) {
    const card = pick(rng, pool);
    if (cards.some((c) => c.id === card.id)) continue;
    const base = card.rarity === 'rare' ? randInt(rng, 140, 170)
      : card.rarity === 'uncommon' ? randInt(rng, 70, 95) : randInt(rng, 45, 65);
    cards.push({ id: card.id, price: price(base), sold: false });
  }
  const relicPool = RELICS.filter((r) => !run.relics.includes(r.id));
  const relic = relicPool.length
    ? { id: pick(rng, relicPool).id, price: price(randInt(rng, 130, 170)), sold: false } : null;
  const potions = [0, 1].map(() => ({
    id: pick(rng, POTIONS).id, price: price(randInt(rng, 35, 55)), sold: false,
  }));
  return { cards, relic, potions, removalPrice: price(60), removalUsed: false };
}
export function rollEvent(run) {
  const rng = runRng(run);
  return pick(rng, EVENTS);
}
export { healRun, grantRandomRelic };
