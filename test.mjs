// Ashen Sigil engine tests: `node test.mjs`
// Drives whole runs with a greedy bot through the real engine and asserts
// the invariants the UI relies on (map reachability, combat termination,
// card economy, rewards, determinism).
import assert from 'node:assert';
import { CARD_BY_ID } from './game/src/data.js';
import {
  newRun, runRng, reachableNodes, startCombat, playCard, endTurn,
  canPlay, cardCost, battleRewards, shopStock, score, FLOORS, usePotion,
} from './game/src/engine.js';

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

// --- map shape: 15 floors, boss on top, every node reachable from below ---
for (const seed of ['alpha', 'beta', 'gamma', 'delta']) {
  const run = newRun(seed);
  ok(run.map.length === FLOORS, 'map has 15 floors');
  ok(run.map[FLOORS - 1][0].type === 'boss', 'boss on floor 15');
  ok(run.map[FLOORS - 2].every((n) => n.type === 'rest'), 'rest before boss');
  run.map.forEach((row, f) => {
    if (f === FLOORS - 1) return;
    for (const node of row) ok(node.next.length >= 1, `floor ${f + 1} node has an exit`);
    run.map[f + 1].forEach((_, i) =>
      ok(row.some((n) => n.next.includes(i)), `floor ${f + 2} node ${i} reachable`));
  });
}

// --- determinism: same seed, same map and same first combat ---
{
  const a = newRun('same-seed'); const b = newRun('same-seed');
  assert.deepStrictEqual(a.map, b.map); checks++;
  a.floor = 1; b.floor = 1;
  const ca = startCombat(a, 'battle'); const cb = startCombat(b, 'battle');
  assert.deepStrictEqual(ca.enemies.map((e) => [e.id, e.hp]), cb.enemies.map((e) => [e.id, e.hp]));
  checks++;
}

// --- greedy bot plays full runs ---
function playCombat(run, combat) {
  let guard = 0;
  while (!combat.over && guard++ < 300) {
    if (run.hp < run.maxHp * 0.35 && run.potions.includes('healing')) {
      usePotion(run, combat, run.potions.indexOf('healing'));
    }
    let acted = true;
    while (acted && !combat.over) {
      acted = false;
      // Sensible play: powers first, block when incoming damage is high,
      // otherwise the most expensive attack at the weakest foe.
      const incoming = combat.enemies.filter((e) => e.alive)
        .reduce((s, e) => s + (e.intent?.kind?.startsWith('attack')
          ? e.intent.dmg * (e.intent.hits || 1) : 0), 0);
      const value = (i) => {
        const def = CARD_BY_ID[combat.hand[i].id];
        let v = cardCost(combat.hand[i]) * 2;
        if (def.type === 'power') v += 10;
        if (def.fx.block && incoming > combat.player.block + 4) v += 8;
        if (def.fx.draw || def.fx.energy) v += 4;
        if (def.fx.heal && run.hp < run.maxHp * 0.6) v += 6;
        return v;
      };
      const order = combat.hand.map((c, i) => i)
        .filter((i) => canPlay(run, combat, combat.hand[i]))
        .sort((x, y) => value(y) - value(x));
      if (order.length) {
        const i = order[0];
        const def = CARD_BY_ID[combat.hand[i].id];
        const foes = combat.enemies.filter((e) => e.alive).sort((x, y) => x.hp - y.hp);
        playCard(run, combat, i, foes[0]?.uid);
        ok(combat.hand.length <= 10, 'hand never exceeds the 10-card cap');
        acted = true;
      }
    }
    if (!combat.over) endTurn(run, combat);
    ok(run.hp <= run.maxHp, 'hp never above max');
    ok(combat.player.energy >= 0, 'energy never negative');
  }
  ok(guard < 300, 'combat terminates');
  return combat.won;
}

function playRun(seed, difficulty) {
  const run = newRun(seed, difficulty);
  let guard = 0;
  while (!run.over && guard++ < 40) {
    const options = reachableNodes(run);
    ok(options.length > 0, 'always a node to travel to');
    const rng = runRng(run);
    // Prefer rest when hurt, otherwise a random reachable node.
    const nextFloor = run.floor + 1;
    let index = options[Math.floor(rng() * options.length)];
    if (run.hp < run.maxHp * 0.4) {
      const rest = options.find((i) => run.map[nextFloor - 1][i].type === 'rest');
      if (rest !== undefined) index = rest;
    }
    if (run.hp < run.maxHp * 0.55
      && run.map[nextFloor - 1][index].type === 'elite') {
      const safer = options.find((i) => run.map[nextFloor - 1][i].type !== 'elite');
      if (safer !== undefined) index = safer;
    }
    const node = run.map[nextFloor - 1][index];
    run.floor = nextFloor; run.nodeIndex = index;
    run.visited.push(`${nextFloor}:${index}`);
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      const combat = startCombat(run, node.type);
      const won = playCombat(run, combat);
      if (!won) { run.over = true; break; }
      if (node.type === 'boss') { run.over = true; run.won = true; break; }
      const rewards = battleRewards(run, node.type);
      ok(rewards.cards.length >= 3, 'card reward offers at least 3');
      if (rewards.cards.length && rng() < 0.9) {
        const rank = { rare: 3, uncommon: 2, common: 1, starter: 0 };
        const best = [...rewards.cards]
          .sort((a, b) => rank[CARD_BY_ID[b].rarity] - rank[CARD_BY_ID[a].rarity])[0];
        run.deck.push({ id: best, up: false });
      }
    } else if (node.type === 'rest') {
      if (run.hp > run.maxHp * 0.55 && run.deck.some((c) => !c.up)) {
        run.deck.find((c) => !c.up).up = true;
      } else {
        run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
      }
    } else if (node.type === 'shop') {
      const stock = shopStock(run);
      ok(stock.cards.length === 5, 'shop stocks 5 cards');
      const affordable = stock.cards.find((c) => c.price <= run.gold);
      if (affordable) { run.gold -= affordable.price; run.deck.push({ id: affordable.id, up: false }); }
    } else if (node.type === 'treasure') {
      run.gold += 50;
    } else if (node.type === 'event') {
      run.gold += 10;
    }
    ok(run.gold >= 0, 'gold never negative');
  }
  ok(run.over, 'run ends');
  ok(score(run) > 0, 'score positive');
  return run;
}

const results = { story: [], standard: [], ashen: [] };
for (const difficulty of Object.keys(results)) {
  for (let i = 0; i < 40; i++) {
    const run = playRun(`bot-${difficulty}-${i}`, difficulty);
    results[difficulty].push(run);
  }
  const wins = results[difficulty].filter((r) => r.won).length;
  const avgFloor = results[difficulty].reduce((s, r) => s + r.floor, 0) / 40;
  console.log(`${difficulty}: bot wins ${wins}/40, avg floor reached ${avgFloor.toFixed(1)}`);
}
// Balance sanity: a greedy bot should sometimes win on story, rarely on ashen,
// and standard should sit between — the game must be beatable but not trivial.
const winRate = (d) => results[d].filter((r) => r.won).length / 40;
ok(winRate('story') > 0, 'story is beatable by a greedy bot');
ok(winRate('story') >= winRate('ashen'), 'ashen is not easier than story');

console.log(`All ${checks} checks passed.`);
