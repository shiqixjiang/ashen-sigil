// Ashen Sigil — browser UI. Renders engine state, routes clicks/keys into
// engine calls, and plays the visual feedback (floating numbers, shakes,
// ember particles, synthesized sfx) around them.

import {
  CARD_BY_ID, RELIC_BY_ID, POTION_BY_ID, healRun, grantRandomRelic,
} from './data.js';
import {
  newRun, runRng, reachableNodes, currentNode, score, DIFFICULTIES, FLOORS,
  startCombat, playCard, endTurn, usePotion, canPlay, cardCost, cardFx,
  intentText, intentKind, battleRewards, shopStock, rollEvent,
} from './engine.js';
import { icon, creature, KIND_COLORS } from './art.js';
import { sfx, isMuted, toggleMute } from './audio.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // deterministic scenes for screenshots

let run = null;
let combat = null;
let screen = 'title'; // title | map | combat | reward | rest | shop | event | treasure | end
let selected = -1; // hand index awaiting a target
let reward = null;
let shop = null;
let eventState = null;
let modal = null; // {title, cards:[{id,up}], note}
let toast = '';
let difficulty = 'standard';
let seedInput = '';
let busy = false; // brief lock while enemy animations play

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hasSave = () => { try { return !!localStorage.getItem('ashen-sigil-save'); } catch { return false; } };
const bestScore = () => { try { return Number(localStorage.getItem('ashen-sigil-best') || 0); } catch { return 0; } };

function save() {
  if (!run || run.over || SHOT) return;
  try {
    localStorage.setItem('ashen-sigil-save', JSON.stringify({ run, screen: screen === 'combat' ? 'map' : screen }));
  } catch { /* storage full/blocked: play on without saving */ }
}
function clearSave() { try { localStorage.removeItem('ashen-sigil-save'); } catch { /* ignore */ } }

// ---------- shared fragments ----------
function topBar() {
  if (!run) return '';
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<span class="relic" title="${esc(r.name)} — ${esc(r.text)}">${icon(r.icon)}</span>`;
  }).join('');
  const potions = [0, 1, 2].map((i) => {
    const id = run.potions[i];
    if (!id) return '<span class="potion empty"></span>';
    const p = POTION_BY_ID[id];
    const usable = screen === 'combat' && combat && !combat.over;
    return `<button class="potion" data-act="potion" data-i="${i}" ${usable ? '' : 'disabled'}
      title="${esc(p.name)} — ${esc(p.text)}${usable ? ' (click to use)' : ''}">${icon(p.icon)}</button>`;
  }).join('');
  return `<header class="topbar">
    <div class="brand">${icon('sigil')}<span>Ashen Sigil</span></div>
    <div class="stat hp">${icon('heart')}<b>${run.hp}</b><span>/${run.maxHp}</span>
      <div class="hpbar"><i style="width:${Math.max(0, (run.hp / run.maxHp) * 100)}%"></i></div></div>
    <div class="stat gold">${icon('coin')}<b>${run.gold}</b></div>
    <div class="stat floor">${icon('camp')}<span>Floor <b>${Math.max(1, run.floor)}</b>/${FLOORS}</span></div>
    <div class="relics">${relics}</div>
    <div class="potions">${potions}</div>
    <button class="ghost" data-act="deck" title="View deck (D)">${icon('deck')}<span>${run.deck.length}</span></button>
    <button class="ghost" data-act="help" title="How to play">?</button>
    <button class="ghost" data-act="mute" title="Sound (M)">${isMuted() ? '♪̸' : '♪'}</button>
  </header>`;
}

function cardHtml(card, opts = {}) {
  const def = CARD_BY_ID[card.id];
  const fx = cardFx(card);
  const cost = cardCost(card);
  const text = card.up && def.upText ? def.upText : def.text;
  const classes = ['card', def.type, def.rarity, opts.cls || ''].join(' ');
  const target = def.target === 'all' ? 'ALL enemies' : def.target === 'enemy' ? 'Target' : '';
  return `<div class="${classes}" ${opts.attrs || ''} role="button" tabindex="0"
      aria-label="${esc(def.name)}, cost ${cost}. ${esc(text)}">
    <div class="card-cost">${cost}</div>
    <div class="card-name">${esc(def.name)}${card.up ? '<span class="plus">+</span>' : ''}</div>
    <div class="card-art">${icon(def.icon, 'card-glyph')}</div>
    <div class="card-type">${def.type}${target ? ` · ${target}` : ''}</div>
    <div class="card-text">${esc(text)}</div>
    ${opts.price !== undefined ? `<div class="card-price">${icon('coin')} ${opts.price}</div>` : ''}
    ${fx.exhaust ? '<div class="card-exhaust">Exhaust</div>' : ''}
  </div>`;
}

function statusChips(e, isPlayer = false) {
  const chips = [];
  if (e.block > 0) chips.push(`<span class="chip block">${icon('shield')} ${e.block}</span>`);
  if (e.str) chips.push(`<span class="chip buff">Strength ${e.str > 0 ? '+' : ''}${e.str}</span>`);
  if (isPlayer && e.dex) chips.push(`<span class="chip buff">Dexterity +${e.dex}</span>`);
  if (isPlayer && e.thorns) chips.push(`<span class="chip buff">Thorns ${e.thorns}</span>`);
  if (isPlayer && e.plated) chips.push(`<span class="chip buff">Plated ${e.plated}</span>`);
  if (isPlayer && e.ritual) chips.push(`<span class="chip buff">Ritual ${e.ritual}</span>`);
  if (e.scorch > 0) chips.push(`<span class="chip scorch">${icon('flame')} Scorch ${e.scorch}</span>`);
  if (e.vuln > 0) chips.push(`<span class="chip debuff">Vulnerable ${e.vuln}</span>`);
  if (e.weak > 0) chips.push(`<span class="chip debuff">Weak ${e.weak}</span>`);
  if (isPlayer && e.frail > 0) chips.push(`<span class="chip debuff">Frail ${e.frail}</span>`);
  return chips.length ? `<div class="chips">${chips.join('')}</div>` : '';
}

function intentHtml(enemy) {
  const kind = intentKind(enemy);
  const icons = { attack: 'sword', attackDebuff: 'sword', block: 'shield', buff: 'fist', debuff: 'eye', scorch: 'flame' };
  const label = { attack: 'Attacks for', attackDebuff: 'Attacks & afflicts', block: 'Gains', buff: 'Grows stronger', debuff: 'Afflicts you', scorch: 'Burns you' }[kind] || '';
  return `<div class="intent ${kind}" title="${label} ${esc(intentText(enemy, run.difficulty))}">
    ${icon(icons[kind] || 'question')}<b>${esc(intentText(enemy, run.difficulty))}</b></div>`;
}

// ---------- screens ----------
function renderTitle() {
  const best = bestScore();
  app.innerHTML = `<div class="screen title-screen">
    <div class="title-hero">${creature('keeper', 'creature hero-art')}</div>
    <h1 class="game-title">ASHEN&nbsp;SIGIL</h1>
    <p class="tagline">A roguelike deckbuilder. Climb fifteen floors of a burning
      tower, forge your deck from ember and ash, and break the Sigil Keeper.</p>
    <div class="diff-row" role="radiogroup" aria-label="Difficulty">
      ${Object.entries(DIFFICULTIES).map(([id, d]) => `
        <button class="diff ${difficulty === id ? 'on' : ''}" data-act="diff" data-i="${id}">
          ${d.label}<small>score ×${d.score}</small></button>`).join('')}
    </div>
    <div class="title-actions">
      <button class="primary big" data-act="new">Begin the climb</button>
      ${hasSave() ? '<button class="big" data-act="continue">Continue run</button>' : ''}
      <button class="big" data-act="help">How to play</button>
    </div>
    <label class="seed-row">Seed <input id="seed" type="text" placeholder="random"
      value="${esc(seedInput)}" maxlength="24" autocomplete="off">
      <button class="ghost" data-act="daily">Daily seed</button></label>
    ${best ? `<p class="best">Best score: <b>${best}</b></p>` : ''}
    <p class="controls-hint">Mouse or keys 1–9 to play cards · E ends the turn · D views the deck</p>
  </div>`;
}

const NODE_META = {
  battle: { icon: 'sword', label: 'Battle' },
  elite: { icon: 'skull', label: 'Elite — relic reward' },
  rest: { icon: 'camp', label: 'Rest site' },
  shop: { icon: 'shop', label: 'Merchant' },
  event: { icon: 'question', label: 'Unknown' },
  treasure: { icon: 'chest', label: 'Treasure' },
  boss: { icon: 'crown', label: 'The Sigil Keeper' },
};
function renderMap() {
  const reachable = new Set(reachableNodes(run));
  const W = 660; const H = 800;
  const x = (col) => 70 + col * ((W - 140) / 4);
  const y = (floor) => H - 34 - (floor - 1) * ((H - 76) / (FLOORS - 1));
  let edges = '';
  run.map.forEach((row, f) => row.forEach((node) => {
    for (const ni of node.next) {
      const target = run.map[f + 1][ni];
      const walked = run.visited.includes(`${node.floor}:${row.indexOf(node)}`)
        && run.visited.includes(`${target.floor}:${ni}`);
      edges += `<line x1="${x(node.col)}" y1="${y(node.floor)}" x2="${x(target.col)}" y2="${y(target.floor)}"
        class="edge ${walked ? 'walked' : ''}"/>`;
    }
  }));
  let nodes = '';
  run.map.forEach((row, f) => row.forEach((node, i) => {
    const isNext = f + 1 === run.floor + 1 && reachable.has(i);
    const visited = run.visited.includes(`${node.floor}:${i}`);
    const here = run.floor === node.floor && run.nodeIndex === i;
    const meta = NODE_META[node.type];
    nodes += `<g class="node ${node.type} ${isNext ? 'next' : ''} ${visited ? 'visited' : ''} ${here ? 'here' : ''}"
        ${isNext ? `data-act="node" data-i="${i}" tabindex="0" role="button"` : ''}
        transform="translate(${x(node.col)},${y(node.floor)})">
      <title>Floor ${node.floor}: ${meta.label}${isNext ? ' — click to travel' : ''}</title>
      <circle r="${node.type === 'boss' ? 26 : 20}"/>
      <g transform="translate(-11,-11) scale(0.92)"><path d="" /></g>
      <foreignObject x="-12" y="-12" width="24" height="24"><div class="node-ic">${icon(meta.icon)}</div></foreignObject>
    </g>`;
  }));
  app.innerHTML = `${topBar()}<div class="screen map-screen">
    <div class="map-side">
      <h2>The Burning Tower</h2>
      <p>Choose your path upward. <b>Elites</b> guard relics, <b>rest sites</b>
      heal or upgrade a card, and the <b>Sigil Keeper</b> waits at the top.</p>
      <ul class="legend">${Object.entries(NODE_META).map(([, m]) =>
        `<li>${icon(m.icon)} ${m.label}</li>`).join('')}</ul>
      <p class="seed-note">Seed <b>${esc(run.seed)}</b> · ${DIFFICULTIES[run.difficulty].label}</p>
      <button class="danger ghost" data-act="abandon">Abandon run</button>
    </div>
    <svg class="map" viewBox="0 0 ${W} ${H}" role="group" aria-label="Tower map">${edges}${nodes}</svg>
  </div>${modalHtml()}${toastHtml()}`;
}

function renderCombat() {
  const p = combat.player;
  const foes = combat.enemies.map((e) => {
    const [c1, c2] = KIND_COLORS[e.kind] || KIND_COLORS.wraith;
    const targetable = selected >= 0 && e.alive
      && CARD_BY_ID[combat.hand[selected].id].target === 'enemy';
    return `<div class="foe ${e.alive ? '' : 'dead'} ${targetable ? 'targetable' : ''} ${e.boss ? 'boss' : ''}"
        data-uid="${e.uid}" style="--c1:${c1};--c2:${c2}"
        ${targetable ? 'data-act="target" tabindex="0" role="button"' : ''}>
      ${e.alive ? intentHtml(e) : ''}
      <div class="foe-art">${creature(e.kind)}</div>
      <div class="foe-name">${esc(e.name)}${e.enraged ? ' <span class="enraged">ENRAGED</span>' : ''}</div>
      <div class="foe-hp"><i style="width:${(e.hp / e.maxHp) * 100}%"></i>
        <span>${e.hp}/${e.maxHp}${e.block ? ` · ${icon('shield')} ${e.block}` : ''}</span></div>
      ${statusChips(e)}
      <div class="floaters" data-float="${e.uid}"></div>
    </div>`;
  }).join('');
  const hand = combat.hand.map((card, i) => {
    const playable = canPlay(run, combat, card) && !busy;
    const mid = (combat.hand.length - 1) / 2;
    const rot = (i - mid) * 3.2;
    const lift = Math.abs(i - mid) * 7;
    return cardHtml(card, {
      cls: `${playable ? 'playable' : 'unplayable'} ${selected === i ? 'selected' : ''}`,
      attrs: `data-act="card" data-i="${i}" style="--rot:${rot}deg;--lift:${lift}px;z-index:${i + 1}"`,
    });
  }).join('');
  const log = combat.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('');
  app.innerHTML = `${topBar()}<div class="screen combat-screen">
    <div class="arena">
      <div class="hero" id="hero" style="--c1:${KIND_COLORS.hero[0]};--c2:${KIND_COLORS.hero[1]}">
        <div class="foe-art">${creature('hero')}</div>
        <div class="foe-name">You, the Ember Knight</div>
        <div class="foe-hp hero-hp"><i style="width:${(run.hp / run.maxHp) * 100}%"></i>
          <span>${run.hp}/${run.maxHp}${p.block ? ` · ${icon('shield')} ${p.block}` : ''}</span></div>
        ${statusChips(p, true)}
        <div class="floaters" data-float="hero"></div>
      </div>
      <div class="foes">${foes}</div>
    </div>
    <div class="combat-log">${log}</div>
    ${selected >= 0 ? '<div class="target-hint">Choose a target — Esc to cancel</div>' : ''}
    <div class="hand-row">
      <button class="pile" data-act="drawpile" title="Draw pile">${icon('deck')}<b>${combat.drawPile.length}</b><small>Draw</small></button>
      <div class="energy" title="Energy">${icon('flame', 'ic energy-ic')}<b>${p.energy}</b><span>/${p.maxEnergy}</span></div>
      <div class="hand">${hand || '<div class="hand-empty">No cards in hand</div>'}</div>
      <div class="turn-box">
        <div class="turn-label">Turn ${combat.turn}</div>
        <button class="primary" data-act="endturn" ${busy || combat.over ? 'disabled' : ''}>End Turn</button>
      </div>
      <button class="pile" data-act="discardpile" title="Discard pile">${icon('deck')}<b>${combat.discardPile.length}</b><small>Discard</small></button>
    </div>
  </div>${modalHtml()}${toastHtml()}`;
}

function renderReward() {
  const node = currentNode(run);
  const title = node?.type === 'elite' ? 'Elite vanquished!' : 'Victory!';
  app.innerHTML = `${topBar()}<div class="screen center-screen">
    <h2 class="screen-title">${title}</h2>
    <p class="reward-line">${icon('coin')} <b>+${reward.gold} gold</b>
      ${reward.potion ? ` · ${icon('potion')} <b>${esc(POTION_BY_ID[reward.potion].name)}</b>` : ''}
      ${reward.relic ? ` · ${icon('gem')} <b>${esc(reward.relic)}</b>` : ''}</p>
    <p>Add a card to your deck, or skip:</p>
    <div class="card-row">${reward.cards.map((id, i) =>
      cardHtml({ id, up: false }, { cls: 'offer', attrs: `data-act="reward-card" data-i="${i}"` })).join('')}</div>
    <button class="big" data-act="reward-skip">Skip — keep the deck lean</button>
  </div>${modalHtml()}${toastHtml()}`;
}

function renderRest() {
  app.innerHTML = `${topBar()}<div class="screen center-screen">
    <div class="big-ic">${icon('camp')}</div>
    <h2 class="screen-title">Rest Site</h2>
    <p>The embers here are gentle. Choose one:</p>
    <div class="choice-row">
      <button class="choice" data-act="rest-heal">${icon('heart')}<b>Rest</b>
        <span>Heal ${Math.floor(run.maxHp * 0.3)} HP (30% of max)</span></button>
      <button class="choice" data-act="rest-upgrade">${icon('hammer')}<b>Forge</b>
        <span>Upgrade a card in your deck</span></button>
    </div>
  </div>${modalHtml()}${toastHtml()}`;
}

function renderShop() {
  const afford = (price) => run.gold >= price;
  const cardOffers = shop.cards.map((offer, i) => offer.sold
    ? '<div class="card sold"><div class="card-name">Sold</div></div>'
    : cardHtml({ id: offer.id, up: false }, {
      cls: `offer ${afford(offer.price) ? '' : 'unplayable'}`,
      attrs: `data-act="shop-card" data-i="${i}"`, price: offer.price,
    })).join('');
  const relicOffer = shop.relic && !shop.relic.sold
    ? `<button class="choice ${afford(shop.relic.price) ? '' : 'cant'}" data-act="shop-relic">
        ${icon(RELIC_BY_ID[shop.relic.id].icon)}<b>${esc(RELIC_BY_ID[shop.relic.id].name)}</b>
        <span>${esc(RELIC_BY_ID[shop.relic.id].text)}</span>
        <span class="price">${icon('coin')} ${shop.relic.price}</span></button>`
    : '<div class="choice sold"><b>Relic sold</b></div>';
  const potionOffers = shop.potions.map((offer, i) => offer.sold
    ? '<div class="choice sold"><b>Sold</b></div>'
    : `<button class="choice ${afford(offer.price) && run.potions.length < 3 ? '' : 'cant'}"
        data-act="shop-potion" data-i="${i}">${icon(POTION_BY_ID[offer.id].icon)}
        <b>${esc(POTION_BY_ID[offer.id].name)}</b><span>${esc(POTION_BY_ID[offer.id].text)}</span>
        <span class="price">${icon('coin')} ${offer.price}</span></button>`).join('');
  app.innerHTML = `${topBar()}<div class="screen shop-screen">
    <h2 class="screen-title">${icon('shop')} The Ash Merchant</h2>
    <p class="shop-quote">“Everything must go. The tower is burning, after all.”</p>
    <div class="card-row">${cardOffers}</div>
    <div class="choice-row">${relicOffer}${potionOffers}
      <button class="choice ${!shop.removalUsed && afford(shop.removalPrice) ? '' : 'cant'}"
        data-act="shop-remove">${icon('flame')}<b>Card Removal</b>
        <span>Burn one card from your deck forever</span>
        <span class="price">${shop.removalUsed ? 'Used' : `${icon('coin')} ${shop.removalPrice}`}</span></button>
    </div>
    <button class="primary big" data-act="leave">Leave the shop</button>
  </div>${modalHtml()}${toastHtml()}`;
}

function renderEvent() {
  const ev = eventState.event;
  app.innerHTML = `${topBar()}<div class="screen center-screen">
    <div class="big-ic">${icon(ev.icon)}</div>
    <h2 class="screen-title">${esc(ev.title)}</h2>
    <p class="event-body">${esc(ev.body)}</p>
    ${eventState.result
      ? `<p class="event-result">${esc(eventState.result)}</p>
         <button class="primary big" data-act="leave">Continue</button>`
      : `<div class="choice-col">${ev.choices.map((c, i) => `
          <button class="choice wide ${c.need(run) ? '' : 'cant'}" data-act="event-choice" data-i="${i}"
            ${c.need(run) ? '' : 'disabled'}><b>${esc(c.label)}</b><span>${esc(c.sub)}</span></button>`).join('')}
        </div>`}
  </div>${modalHtml()}${toastHtml()}`;
}

function renderTreasure() {
  app.innerHTML = `${topBar()}<div class="screen center-screen">
    <div class="big-ic">${icon('chest')}</div>
    <h2 class="screen-title">Treasure</h2>
    <p class="event-result">${esc(toast)}</p>
    <button class="primary big" data-act="leave">Continue</button>
  </div>${modalHtml()}`;
}

function renderEnd() {
  const won = run.won;
  const s = score(run);
  app.innerHTML = `${topBar()}<div class="screen center-screen end-screen">
    <div class="title-hero">${creature(won ? 'hero' : 'keeper', 'creature hero-art')}</div>
    <h2 class="screen-title ${won ? 'win' : 'lose'}">${won ? 'The Sigil is Broken!' : 'The Ash Claims You'}</h2>
    <p>${won
      ? 'The Keeper shatters, and dawn — real dawn — spills down the tower stairs.'
      : `You fell on floor ${run.floor} of ${FLOORS}. The tower keeps your ember for the next climber.`}</p>
    <div class="score-box">
      <div><span>Score</span><b>${s}</b></div>
      <div><span>Floors climbed</span><b>${run.floor}</b></div>
      <div><span>Enemies slain</span><b>${run.stats.kills}</b></div>
      <div><span>Elites felled</span><b>${run.stats.elites}</b></div>
      <div><span>Cards played</span><b>${run.stats.cardsPlayed}</b></div>
      <div><span>Deck size</span><b>${run.deck.length}</b></div>
      <div><span>Relics</span><b>${run.relics.length}</b></div>
      <div><span>Seed</span><b>${esc(run.seed)}</b></div>
    </div>
    <div class="title-actions">
      <button class="primary big" data-act="again">Climb again</button>
      <button class="big" data-act="deck">View final deck</button>
      <button class="big" data-act="totitle">Title screen</button>
    </div>
  </div>${modalHtml()}${toastHtml()}`;
}

function modalHtml() {
  if (!modal) return '';
  if (modal.help) {
    return `<div class="modal-back" data-act="close-modal"><div class="modal help-modal" role="dialog">
      <h3>How to play</h3>
      <ul>
        <li><b>Goal:</b> climb 15 floors and defeat the Sigil Keeper.</li>
        <li><b>Combat:</b> you have 3 Energy and draw 5 cards each turn.
          Click a card to play it; attacks ask you to pick a target.
          Enemies telegraph their next move above their heads — Block to survive it.</li>
        <li><b>Statuses:</b> Vulnerable takes +50% damage, Weak deals −25%,
          Frail gains −25% Block, Scorch burns at the start of the victim's turn.</li>
        <li><b>Deckbuilding:</b> after each battle, add 1 of 3 cards (or skip —
          a lean deck draws its best cards more often). Rest sites heal or
          upgrade; elites and treasure grant relics; merchants sell power
          and will burn a card out of your deck.</li>
        <li><b>Potions</b> sit in the top bar — click one during combat to use it.</li>
        <li><b>Keys:</b> 1–9 play cards, E / Space ends the turn, D views the
          deck, M toggles sound, Esc cancels targeting.</li>
      </ul>
      <button class="primary" data-act="close-modal">Close</button>
    </div></div>`;
  }
  const cards = modal.cards.map((card, i) => cardHtml(card, {
    cls: modal.pick ? 'offer' : 'small',
    attrs: modal.pick ? `data-act="modal-pick" data-i="${i}"` : '',
  })).join('');
  return `<div class="modal-back" ${modal.pick ? '' : 'data-act="close-modal"'}>
    <div class="modal" role="dialog"><h3>${esc(modal.title)}</h3>
    ${modal.note ? `<p>${esc(modal.note)}</p>` : ''}
    <div class="card-grid">${cards || '<p>Empty.</p>'}</div>
    ${modal.pick ? '' : '<button class="primary" data-act="close-modal">Close</button>'}
    </div></div>`;
}
function toastHtml() {
  return toast && screen !== 'treasure' ? `<div class="toast">${esc(toast)}</div>` : '';
}

function render() {
  if (screen === 'title') renderTitle();
  else if (screen === 'map') renderMap();
  else if (screen === 'combat') renderCombat();
  else if (screen === 'reward') renderReward();
  else if (screen === 'rest') renderRest();
  else if (screen === 'shop') renderShop();
  else if (screen === 'event') renderEvent();
  else if (screen === 'treasure') renderTreasure();
  else if (screen === 'end') renderEnd();
  if (toast && screen !== 'treasure') {
    const t = toast;
    setTimeout(() => { if (toast === t) { toast = ''; render(); } }, 2600);
  }
}

// ---------- feedback ----------
function floatText(target, text, cls) {
  const host = document.querySelector(`[data-float="${target}"]`);
  if (!host) return;
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${38 + Math.random() * 24}%`;
  host.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}
function shake(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
}
function showEvents(events) {
  for (const ev of events) {
    if (ev.kind === 'hit') { floatText(ev.uid, `-${ev.amount}`, 'dmg'); shake(`.foe[data-uid="${ev.uid}"]`); sfx.hit(); }
    if (ev.kind === 'scorchTick') { floatText(ev.uid, `-${ev.amount}`, 'scorch'); }
    if (ev.kind === 'hurt') { floatText('hero', ev.amount ? `-${ev.amount}` : 'Blocked', ev.amount ? 'hurt' : 'blocked'); if (ev.amount) { shake('#hero'); sfx.hurt(); } }
    if (ev.kind === 'block') { floatText('hero', `+${ev.amount} Block`, 'blocked'); sfx.block(); }
    if (ev.kind === 'heal') { floatText('hero', `+${ev.amount} HP`, 'heal'); sfx.heal(); }
    if (ev.kind === 'enemyBlock') floatText(ev.uid, `+${ev.amount} Block`, 'blocked');
    if (ev.kind === 'status') floatText(ev.uid ?? 'hero', ev.text, 'status');
  }
}

// ---------- flow ----------
function startRun(seed, diff) {
  run = newRun(seed, diff);
  combat = null; reward = null; shop = null; eventState = null; selected = -1; toast = '';
  screen = 'map';
  save(); render();
}
function enterNode(index) {
  const nextFloor = run.floor + 1;
  const node = run.map[nextFloor - 1][index];
  run.floor = nextFloor;
  run.nodeIndex = index;
  run.visited.push(`${nextFloor}:${index}`);
  selected = -1;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    combat = startCombat(run, node.type);
    screen = 'combat';
    sfx.turn();
  } else if (node.type === 'rest') screen = 'rest';
  else if (node.type === 'shop') { shop = shopStock(run); screen = 'shop'; }
  else if (node.type === 'event') { eventState = { event: rollEvent(run), result: '' }; screen = 'event'; }
  else if (node.type === 'treasure') {
    const rng = runRng(run);
    const gold = 40 + Math.floor(rng() * 40);
    run.gold += gold; run.stats.goldEarned += gold;
    const relic = grantRandomRelic(run, rng);
    toast = `Inside: ${gold} gold${relic ? ` and the ${relic}` : ''}.`;
    screen = 'treasure';
    sfx.coin();
  }
  save(); render();
}
function afterCombat() {
  const node = currentNode(run);
  if (!combat.won) { finishRun(false); return; }
  sfx.victory();
  if (node.type === 'boss') { run.won = true; finishRun(true); return; }
  reward = battleRewards(run, node.type);
  combat = null;
  screen = 'reward';
  save(); render();
}
function finishRun(won) {
  run.over = true; run.won = won;
  screen = 'end';
  clearSave();
  try {
    if (score(run) > bestScore()) localStorage.setItem('ashen-sigil-best', String(score(run)));
  } catch { /* ignore */ }
  if (won) sfx.victory(); else sfx.defeat();
  render();
}
function backToMap() {
  combat = null; reward = null; shop = null; eventState = null; selected = -1;
  screen = 'map';
  save(); render();
}

function tryPlayCard(index) {
  if (busy || !combat || combat.over) return;
  const card = combat.hand[index];
  if (!card) return;
  if (!canPlay(run, combat, card)) { toast = 'Not enough Energy.'; render(); return; }
  const def = CARD_BY_ID[card.id];
  if (def.target === 'enemy' && combat.enemies.filter((e) => e.alive).length > 1) {
    selected = selected === index ? -1 : index;
    sfx.click(); render();
    return;
  }
  const target = combat.enemies.find((e) => e.alive);
  doPlay(index, target ? target.uid : null);
}
function doPlay(index, targetUid) {
  const events = playCard(run, combat, index, targetUid);
  selected = -1;
  sfx.play();
  render();
  showEvents(events);
  if (combat.over) setTimeout(afterCombat, 900);
  else save();
}
function doEndTurn() {
  if (busy || !combat || combat.over) return;
  busy = true; selected = -1;
  const events = endTurn(run, combat);
  render();
  showEvents(events);
  sfx.turn();
  setTimeout(() => {
    busy = false;
    if (combat && combat.over) afterCombat();
    else { save(); render(); }
  }, 650);
}

// ---------- actions ----------
const actions = {
  diff: (i) => { difficulty = i; sfx.click(); render(); },
  daily: () => {
    const d = new Date();
    seedInput = `daily-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    render();
  },
  new: () => {
    const input = document.getElementById('seed');
    seedInput = input ? input.value.trim() : seedInput;
    const seed = seedInput || `ember-${Math.floor(Math.random() * 1e9).toString(36)}`;
    sfx.click();
    startRun(seed, difficulty);
  },
  continue: () => {
    try {
      const saved = JSON.parse(localStorage.getItem('ashen-sigil-save'));
      run = saved.run; screen = 'map'; combat = null; selected = -1;
      toast = 'Run restored.';
      render();
    } catch { toast = 'No saved run found.'; render(); }
  },
  help: () => { modal = { help: true }; render(); },
  mute: () => { toggleMute(); render(); },
  deck: () => {
    if (!run) return;
    const sorted = [...run.deck].sort((a, b) => CARD_BY_ID[a.id].name.localeCompare(CARD_BY_ID[b.id].name));
    modal = { title: `Your deck (${run.deck.length} cards)`, cards: sorted };
    render();
  },
  drawpile: () => { modal = { title: `Draw pile (${combat.drawPile.length})`, cards: [...combat.drawPile], note: 'Shown in no particular order.' }; render(); },
  discardpile: () => { modal = { title: `Discard pile (${combat.discardPile.length})`, cards: [...combat.discardPile] }; render(); },
  'close-modal': () => { modal = null; render(); },
  abandon: () => { clearSave(); run = null; screen = 'title'; render(); },
  node: (i) => enterNode(Number(i)),
  card: (i) => tryPlayCard(Number(i)),
  target: (i, el) => {
    const uid = Number(el.closest('.foe').dataset.uid);
    if (selected >= 0) doPlay(selected, uid);
  },
  endturn: () => doEndTurn(),
  potion: (i) => {
    if (screen !== 'combat' || !combat || busy) return;
    const events = usePotion(run, combat, Number(i));
    render(); showEvents(events); save();
  },
  'reward-card': (i) => {
    const id = reward.cards[Number(i)];
    run.deck.push({ id, up: false });
    toast = `${CARD_BY_ID[id].name} added to your deck.`;
    sfx.coin(); backToMap();
  },
  'reward-skip': () => backToMap(),
  'rest-heal': () => {
    const amt = Math.floor(run.maxHp * 0.3);
    healRun(run, amt);
    toast = `You rest and heal ${amt} HP.`;
    sfx.heal(); backToMap();
  },
  'rest-upgrade': () => {
    const upgradable = run.deck.map((c, i) => ({ ...c, deckIndex: i })).filter((c) => !c.up);
    if (!upgradable.length) { toast = 'Every card is already upgraded.'; render(); return; }
    modal = {
      title: 'Forge: choose a card to upgrade', pick: 'upgrade',
      cards: upgradable.map((c) => ({ id: c.id, up: true })),
      deckIndexes: upgradable.map((c) => c.deckIndex),
    };
    render();
  },
  'shop-card': (i) => {
    const offer = shop.cards[Number(i)];
    if (offer.sold || run.gold < offer.price) { toast = 'Not enough gold.'; render(); return; }
    run.gold -= offer.price; offer.sold = true;
    run.deck.push({ id: offer.id, up: false });
    toast = `Bought ${CARD_BY_ID[offer.id].name}.`;
    sfx.coin(); save(); render();
  },
  'shop-relic': () => {
    if (!shop.relic || shop.relic.sold || run.gold < shop.relic.price) { toast = 'Not enough gold.'; render(); return; }
    run.gold -= shop.relic.price; shop.relic.sold = true;
    run.relics.push(shop.relic.id);
    if (shop.relic.id === 'emberheart') { run.maxHp += 12; healRun(run, 12); }
    toast = `Bought the ${RELIC_BY_ID[shop.relic.id].name}.`;
    sfx.coin(); save(); render();
  },
  'shop-potion': (i) => {
    const offer = shop.potions[Number(i)];
    if (offer.sold || run.gold < offer.price) { toast = 'Not enough gold.'; render(); return; }
    if (run.potions.length >= 3) { toast = 'Your potion belt is full.'; render(); return; }
    run.gold -= offer.price; offer.sold = true;
    run.potions.push(offer.id);
    toast = `Bought ${POTION_BY_ID[offer.id].name}.`;
    sfx.coin(); save(); render();
  },
  'shop-remove': () => {
    if (shop.removalUsed || run.gold < shop.removalPrice) { toast = 'Cannot remove a card now.'; render(); return; }
    modal = {
      title: `Burn a card (${shop.removalPrice} gold)`, pick: 'remove',
      cards: run.deck.map((c) => ({ ...c })),
      deckIndexes: run.deck.map((_, i) => i),
    };
    render();
  },
  'modal-pick': (i) => {
    const deckIndex = modal.deckIndexes[Number(i)];
    if (modal.pick === 'upgrade') {
      run.deck[deckIndex].up = true;
      toast = `${CARD_BY_ID[run.deck[deckIndex].id].name} upgraded!`;
      modal = null; sfx.heal(); backToMap();
    } else if (modal.pick === 'remove') {
      const [gone] = run.deck.splice(deckIndex, 1);
      run.gold -= shop.removalPrice; shop.removalUsed = true;
      toast = `${CARD_BY_ID[gone.id].name} burned away.`;
      modal = null; sfx.coin(); save(); render();
    }
  },
  'event-choice': (i) => {
    const choice = eventState.event.choices[Number(i)];
    if (!choice.need(run)) return;
    eventState.result = choice.apply(run, runRng(run));
    sfx.click(); save(); render();
  },
  leave: () => backToMap(),
  again: () => startRun(`ember-${Math.floor(Math.random() * 1e9).toString(36)}`, run.difficulty),
  totitle: () => { run = null; screen = 'title'; render(); },
};

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (fn) { ev.preventDefault(); fn(el.dataset.i, el); }
});
app.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' || ev.key === ' ') {
    const el = ev.target.closest?.('[data-act]');
    if (el && el.tagName !== 'BUTTON') { ev.preventDefault(); actions[el.dataset.act]?.(el.dataset.i, el); }
  }
});
document.addEventListener('keydown', (ev) => {
  if (ev.target.tagName === 'INPUT') return;
  if (ev.key === 'Escape') { selected = -1; modal = null; render(); return; }
  if (ev.key === 'm' || ev.key === 'M') { toggleMute(); render(); return; }
  if ((ev.key === 'd' || ev.key === 'D') && run) { actions.deck(); return; }
  if (screen !== 'combat') return;
  if (ev.key === 'e' || ev.key === 'E' || ev.key === ' ') { ev.preventDefault(); doEndTurn(); return; }
  const n = Number(ev.key);
  if (n >= 1 && n <= 9) tryPlayCard(n - 1);
});

// Ember particles drifting up the tower, behind everything.
function startEmbers() {
  const canvas = document.getElementById('embers');
  const ctx = canvas.getContext('2d');
  let w; let h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize(); addEventListener('resize', resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2,
    v: 0.0004 + Math.random() * 0.0012, sway: Math.random() * Math.PI * 2,
  }));
  (function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.v; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const x = (m.x + Math.sin(t / 1600 + m.sway) * 0.012) * w;
      ctx.beginPath();
      ctx.arc(x, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,150,70,0.5)';
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })(0);
}

// Deterministic scenes for the entry screenshots (?shot=...). These build a
// real run through the same engine, then pose it mid-action.
function shotScene(name) {
  if (name === 'title') { screen = 'title'; render(); return; }
  run = newRun('ashen-sigil-demo', 'standard');
  run.relics = ['whetstone', 'lantern'];
  run.gold = 132;
  if (name === 'map') {
    // Walk a plausible path so visited nodes and the next choice show.
    let index = 1;
    for (let f = 1; f <= 6; f++) {
      run.floor = f; run.nodeIndex = index; run.visited.push(`${f}:${index}`);
      const next = run.map[f - 1][index].next;
      index = next[next.length - 1];
    }
    run.deck.push({ id: 'pyre', up: true }, { id: 'might', up: false }, { id: 'aegis', up: false });
    run.hp = 54;
    screen = 'map'; render(); return;
  }
  if (name === 'battle' || name === 'boss' || name === 'reward') {
    run.deck.push(
      { id: 'pyre', up: true }, { id: 'flurry', up: false }, { id: 'might', up: false },
      { id: 'bulwark', up: false }, { id: 'cataclysm', up: false },
    );
    run.floor = name === 'boss' ? FLOORS : 7;
    run.nodeIndex = 0;
    run.visited.push(`${run.floor}:0`);
    combat = startCombat(run, name === 'boss' ? 'boss' : 'elite');
    if (name === 'reward') {
      reward = battleRewards(run, 'elite');
      combat = null; screen = 'reward'; render(); return;
    }
    // Pose a mid-fight state: some damage, statuses and block on show.
    combat.turn = 3;
    combat.enemies[0].hp = Math.floor(combat.enemies[0].maxHp * 0.62);
    combat.enemies[0].scorch = 4;
    combat.enemies[0].vuln = 2;
    if (name === 'battle') {
      combat.hand = [
        { id: 'pyre', up: true, uid: 90 }, { id: 'twinfang', up: false, uid: 91 },
        { id: 'aegis', up: false, uid: 92 }, { id: 'ward', up: true, uid: 93 },
        { id: 'kindle', up: false, uid: 94 },
      ];
    }
    combat.player.block = 9;
    combat.player.energy = 3;
    combat.player.str = 2;
    run.hp = 51;
    screen = 'combat'; render(); return;
  }
  screen = 'title'; render();
}

if (SHOT) document.body.classList.add('shot');
startEmbers();
if (SHOT) shotScene(SHOT);
else render();
