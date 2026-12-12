// Ashen Sigil — content tables: cards, enemies, relics, potions, events.
// Everything the run can draw from lives here as plain data; engine.js
// interprets it. Card effects are declarative (`fx`) so the same table
// drives combat, the deck viewer, rewards, the shop and the Node tests.
//
// fx keys (all optional):
//   dmg/hits   damage per hit and number of hits (target or all enemies)
//   block      block gained        draw     cards drawn
//   energy     energy gained       heal     HP restored
//   scorch     Scorch stacks on target(s) — ticks at their turn start
//   vuln/weak  turns of Vulnerable / Weak applied to target(s)
//   selfWeak/selfFrail  turns applied to the player
//   str/dex    permanent (this combat) Strength / Dexterity for the player
//   thorns     Thorns for the player   plated  block at each turn start
//   ritual     Strength gained at each turn start (power)
//   exhaust    card leaves the combat after play
//   selfDmg    HP the player loses   gold   gold gained mid-combat
//   retainBlock  block no longer expires this combat (power)
//   drawPerTurn  extra card drawn each turn (power)
// `up` overrides fx/cost when the card is upgraded at a rest site.

export const CARDS = [
  // ---- starter ----
  { id: 'strike', name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'sword',
    text: 'Deal 6 damage.', fx: { dmg: 6 }, upText: 'Deal 9 damage.', up: { dmg: 9 } },
  { id: 'ward', name: 'Ward', cost: 1, type: 'skill', rarity: 'starter', target: 'none', icon: 'shield',
    text: 'Gain 5 Block.', fx: { block: 5 }, upText: 'Gain 8 Block.', up: { block: 8 } },
  { id: 'kindle', name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', target: 'none', icon: 'flame',
    text: 'Gain 1 Energy. Exhaust.', fx: { energy: 1, exhaust: true },
    upText: 'Gain 2 Energy. Exhaust.', up: { energy: 2, exhaust: true } },
  { id: 'cinder', name: 'Heavy Cinder', cost: 2, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'hammer',
    text: 'Deal 12 damage.', fx: { dmg: 12 }, upText: 'Deal 16 damage.', up: { dmg: 16 } },

  // ---- common attacks ----
  { id: 'twinfang', name: 'Twin Fangs', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'fangs',
    text: 'Deal 4 damage twice.', fx: { dmg: 4, hits: 2 }, upText: 'Deal 5 damage twice.', up: { dmg: 5, hits: 2 } },
  { id: 'scorchblade', name: 'Scorchblade', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'flame',
    text: 'Deal 5 damage. Apply 3 Scorch.', fx: { dmg: 5, scorch: 3 },
    upText: 'Deal 7 damage. Apply 4 Scorch.', up: { dmg: 7, scorch: 4 } },
  { id: 'sweep', name: 'Cinder Sweep', cost: 1, type: 'attack', rarity: 'common', target: 'all', icon: 'wave',
    text: 'Deal 5 damage to ALL enemies.', fx: { dmg: 5 }, upText: 'Deal 8 damage to ALL enemies.', up: { dmg: 8 } },
  { id: 'lunge', name: 'Ashen Lunge', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', icon: 'bolt',
    text: 'Deal 4 damage.', fx: { dmg: 4 }, upText: 'Deal 6 damage.', up: { dmg: 6 } },
  { id: 'hexcut', name: 'Hex Cut', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'eye',
    text: 'Deal 5 damage. Apply 1 Weak.', fx: { dmg: 5, weak: 1 },
    upText: 'Deal 7 damage. Apply 2 Weak.', up: { dmg: 7, weak: 2 } },
  { id: 'sunder', name: 'Sunder', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', icon: 'hammer',
    text: 'Deal 10 damage. Apply 2 Vulnerable.', fx: { dmg: 10, vuln: 2 },
    upText: 'Deal 13 damage. Apply 2 Vulnerable.', up: { dmg: 13, vuln: 2 } },

  // ---- common skills ----
  { id: 'bulwark', name: 'Bulwark', cost: 2, type: 'skill', rarity: 'common', target: 'none', icon: 'shield',
    text: 'Gain 12 Block.', fx: { block: 12 }, upText: 'Gain 16 Block.', up: { block: 16 } },
  { id: 'sidestep', name: 'Sidestep', cost: 1, type: 'skill', rarity: 'common', target: 'none', icon: 'wind',
    text: 'Gain 4 Block. Draw 1 card.', fx: { block: 4, draw: 1 },
    upText: 'Gain 6 Block. Draw 1 card.', up: { block: 6, draw: 1 } },
  { id: 'study', name: 'Study the Ash', cost: 1, type: 'skill', rarity: 'common', target: 'none', icon: 'book',
    text: 'Draw 2 cards.', fx: { draw: 2 }, upText: 'Draw 3 cards.', up: { draw: 3 } },
  { id: 'brand', name: 'Brand', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', icon: 'sigil',
    text: 'Apply 2 Vulnerable.', fx: { vuln: 2 }, upText: 'Apply 3 Vulnerable.', up: { vuln: 3 } },
  { id: 'douse', name: 'Douse', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', icon: 'wave',
    text: 'Apply 2 Weak. Draw 1 card.', fx: { weak: 2, draw: 1 },
    upText: 'Apply 3 Weak. Draw 1 card.', up: { weak: 3, draw: 1 } },
  { id: 'secondwind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', target: 'none', icon: 'heart',
    text: 'Heal 5 HP. Exhaust.', fx: { heal: 5, exhaust: true },
    upText: 'Heal 8 HP. Exhaust.', up: { heal: 8, exhaust: true } },

  // ---- uncommon ----
  { id: 'flurry', name: 'Ember Flurry', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'fangs',
    text: 'Deal 3 damage 4 times.', fx: { dmg: 3, hits: 4 },
    upText: 'Deal 4 damage 4 times.', up: { dmg: 4, hits: 4 } },
  { id: 'pyre', name: 'Pyre', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', icon: 'flame',
    text: 'Deal 7 damage and 3 Scorch to ALL enemies.', fx: { dmg: 7, scorch: 3 },
    upText: 'Deal 9 damage and 4 Scorch to ALL enemies.', up: { dmg: 9, scorch: 4 } },
  { id: 'bloodprice', name: 'Blood Price', cost: 0, type: 'skill', rarity: 'uncommon', target: 'none', icon: 'drop',
    text: 'Lose 3 HP. Gain 2 Energy. Draw 1 card.', fx: { selfDmg: 3, energy: 2, draw: 1 },
    upText: 'Lose 2 HP. Gain 2 Energy. Draw 2 cards.', up: { selfDmg: 2, energy: 2, draw: 2 } },
  { id: 'ironstance', name: 'Iron Stance', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none', icon: 'shield',
    text: 'Gain 7 Block and 4 Thorns.', fx: { block: 7, thorns: 4 },
    upText: 'Gain 10 Block and 5 Thorns.', up: { block: 10, thorns: 5 } },
  { id: 'might', name: 'Gather Might', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none', icon: 'fist',
    text: 'Gain 2 Strength.', fx: { str: 2 }, upText: 'Gain 3 Strength.', up: { str: 3 } },
  { id: 'grace', name: 'Falling Grace', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none', icon: 'wind',
    text: 'Gain 2 Dexterity.', fx: { dex: 2 }, upText: 'Gain 3 Dexterity.', up: { dex: 3 } },
  { id: 'executioner', name: 'Executioner', cost: 3, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'sword',
    text: 'Deal 24 damage.', fx: { dmg: 24 }, upText: 'Deal 32 damage.', up: { dmg: 32 } },
  { id: 'reckless', name: 'Reckless Blaze', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'flame',
    text: 'Deal 14 damage. Gain 1 Frail.', fx: { dmg: 14, selfFrail: 1 },
    upText: 'Deal 18 damage. Gain 1 Frail.', up: { dmg: 18, selfFrail: 1 } },
  { id: 'aegis', name: 'Aegis Sigil', cost: 2, type: 'power', rarity: 'uncommon', target: 'none', icon: 'sigil',
    text: 'At the start of your turn, gain 4 Block.', fx: { plated: 4 },
    upText: 'At the start of your turn, gain 6 Block.', up: { plated: 6 } },
  { id: 'smoulder', name: 'Smouldering Heart', cost: 1, type: 'power', rarity: 'uncommon', target: 'none', icon: 'heart',
    text: 'At the start of your turn, gain 1 Strength.', fx: { ritual: 1 },
    upCost: 0, upText: 'At the start of your turn, gain 1 Strength.', up: { ritual: 1 } },

  // ---- rare ----
  { id: 'cataclysm', name: 'Cataclysm', cost: 3, type: 'attack', rarity: 'rare', target: 'all', icon: 'star',
    text: 'Deal 16 damage to ALL enemies. Apply 2 Vulnerable to ALL.',
    fx: { dmg: 16, vuln: 2 }, upText: 'Deal 20 damage to ALL enemies. Apply 2 Vulnerable to ALL.',
    up: { dmg: 20, vuln: 2 } },
  { id: 'phoenix', name: 'Phoenix Vow', cost: 2, type: 'power', rarity: 'rare', target: 'none', icon: 'flame',
    text: 'Draw 1 extra card each turn.', fx: { drawPerTurn: 1 },
    upCost: 1, upText: 'Draw 1 extra card each turn.', up: { drawPerTurn: 1 } },
  { id: 'stoneheart', name: 'Stoneheart', cost: 2, type: 'power', rarity: 'rare', target: 'none', icon: 'gem',
    text: 'Your Block no longer expires at the start of your turn.', fx: { retainBlock: true },
    upCost: 1, upText: 'Your Block no longer expires at the start of your turn.', up: { retainBlock: true } },
  { id: 'soulharvest', name: 'Soul Harvest', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', icon: 'moon',
    text: 'Deal 13 damage. Heal 6 HP.', fx: { dmg: 13, heal: 6 },
    upText: 'Deal 16 damage. Heal 9 HP.', up: { dmg: 16, heal: 9 } },
  { id: 'timeflare', name: 'Timeflare', cost: 0, type: 'skill', rarity: 'rare', target: 'none', icon: 'star',
    text: 'Gain 2 Energy. Draw 2 cards. Exhaust.', fx: { energy: 2, draw: 2, exhaust: true },
    upText: 'Gain 2 Energy. Draw 3 cards. Exhaust.', up: { energy: 2, draw: 3, exhaust: true } },
  { id: 'doombrand', name: 'Doombrand', cost: 2, type: 'skill', rarity: 'rare', target: 'enemy', icon: 'sigil',
    text: 'Apply 9 Scorch. Apply 2 Vulnerable.', fx: { scorch: 9, vuln: 2 },
    upText: 'Apply 12 Scorch. Apply 2 Vulnerable.', up: { scorch: 12, vuln: 2 } },
  { id: 'barrier', name: 'Barrier of Dawn', cost: 2, type: 'skill', rarity: 'rare', target: 'none', icon: 'sun',
    text: 'Gain 16 Block. Draw 1 card.', fx: { block: 16, draw: 1 },
    upText: 'Gain 20 Block. Draw 1 card.', up: { block: 20, draw: 1 } },
  { id: 'thousand', name: 'Thousand Embers', cost: 3, type: 'attack', rarity: 'rare', target: 'enemy', icon: 'star',
    text: 'Deal 2 damage 8 times.', fx: { dmg: 2, hits: 8 },
    upText: 'Deal 3 damage 8 times.', up: { dmg: 3, hits: 8 } },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'ward', 'ward', 'ward', 'ward',
  'kindle', 'cinder',
];

// Enemy move kinds: attack {dmg,hits}, block {amt}, buff {str},
// debuff {weak|frail|vuln}, attackDebuff {dmg, weak|frail}, scorch {amt}
// (applies Scorch to the player), heal {amt}.
export const ENEMIES = {
  // tier 1 — floors 1-5
  ashmite: { name: 'Ashmite', kind: 'beast', hp: [24, 30], tier: 1, moves: [
    { kind: 'attack', dmg: 6, w: 3 }, { kind: 'attack', dmg: 4, hits: 2, w: 2 },
    { kind: 'debuff', weak: 1, w: 1 } ] },
  cinderimp: { name: 'Cinder Imp', kind: 'imp', hp: [20, 26], tier: 1, moves: [
    { kind: 'attack', dmg: 7, w: 3 }, { kind: 'scorch', amt: 2, w: 2 },
    { kind: 'block', amt: 6, w: 1 } ] },
  hollow: { name: 'Hollow Penitent', kind: 'wraith', hp: [28, 34], tier: 1, moves: [
    { kind: 'attack', dmg: 8, w: 3 }, { kind: 'debuff', frail: 1, w: 2 },
    { kind: 'buff', str: 1, w: 1 } ] },
  ratking: { name: 'Soot Rat', kind: 'beast', hp: [16, 20], tier: 1, moves: [
    { kind: 'attack', dmg: 5, w: 3 }, { kind: 'attack', dmg: 3, hits: 2, w: 2 } ] },
  // tier 2 — floors 6-10
  pyreknight: { name: 'Pyre Knight', kind: 'knight', hp: [46, 54], tier: 2, moves: [
    { kind: 'attack', dmg: 11, w: 3 }, { kind: 'block', amt: 10, w: 2 },
    { kind: 'attackDebuff', dmg: 7, weak: 1, w: 2 } ] },
  widow: { name: 'Glass Widow', kind: 'spider', hp: [38, 46], tier: 2, moves: [
    { kind: 'attack', dmg: 6, hits: 2, w: 3 }, { kind: 'scorch', amt: 3, w: 2 },
    { kind: 'debuff', vuln: 1, w: 1 } ] },
  bellringer: { name: 'Bellringer', kind: 'cultist', hp: [40, 48], tier: 2, moves: [
    { kind: 'buff', str: 2, w: 2 }, { kind: 'attack', dmg: 10, w: 3 },
    { kind: 'debuff', frail: 2, w: 1 } ] },
  golem: { name: 'Kiln Golem', kind: 'golem', hp: [58, 68], tier: 2, moves: [
    { kind: 'attack', dmg: 13, w: 3 }, { kind: 'block', amt: 14, w: 2 },
    { kind: 'attack', dmg: 8, hits: 2, w: 1 } ] },
  // tier 3 — floors 11-14
  inquisitor: { name: 'Ash Inquisitor', kind: 'cultist', hp: [62, 72], tier: 3, moves: [
    { kind: 'attackDebuff', dmg: 10, frail: 1, w: 3 }, { kind: 'attack', dmg: 15, w: 3 },
    { kind: 'buff', str: 2, w: 1 } ] },
  drake: { name: 'Ember Drake', kind: 'drake', hp: [66, 76], tier: 3, moves: [
    { kind: 'attack', dmg: 9, hits: 2, w: 3 }, { kind: 'scorch', amt: 4, w: 2 },
    { kind: 'attack', dmg: 17, w: 2 } ] },
  sentinel: { name: 'Obsidian Sentinel', kind: 'golem', hp: [80, 92], tier: 3, moves: [
    { kind: 'block', amt: 18, w: 2 }, { kind: 'attack', dmg: 16, w: 3 },
    { kind: 'attackDebuff', dmg: 11, weak: 1, w: 2 } ] },
  // elites
  warhound: { name: 'Warhound of Cinders', kind: 'beast', hp: [72, 80], tier: 'elite', moves: [
    { kind: 'attack', dmg: 8, hits: 3, w: 3 }, { kind: 'buff', str: 2, w: 1 },
    { kind: 'attack', dmg: 16, w: 2 } ] },
  mirrorwitch: { name: 'Mirror Witch', kind: 'wraith', hp: [70, 78], tier: 'elite', moves: [
    { kind: 'debuff', weak: 2, w: 2 }, { kind: 'attack', dmg: 12, w: 3 },
    { kind: 'block', amt: 14, w: 2 }, { kind: 'scorch', amt: 4, w: 1 } ] },
  furnace: { name: 'The Furnace Saint', kind: 'golem', hp: [86, 96], tier: 'elite', moves: [
    { kind: 'attack', dmg: 18, w: 3 }, { kind: 'scorch', amt: 5, w: 2 },
    { kind: 'buff', str: 2, w: 1 } ] },
  // boss
  sigilkeeper: { name: 'The Sigil Keeper', kind: 'keeper', hp: [152, 152], tier: 'boss', moves: [
    { kind: 'attack', dmg: 14, hits: 2, w: 3 }, { kind: 'debuff', frail: 2, w: 1 },
    { kind: 'block', amt: 20, w: 1 }, { kind: 'scorch', amt: 5, w: 2 },
    { kind: 'attack', dmg: 24, w: 2 } ] },
};

export const RELICS = [
  { id: 'emberheart', name: 'Ember Heart', icon: 'heart', text: 'Raise max HP by 12 and heal 12.' },
  { id: 'swiftboots', name: 'Swift Boots', icon: 'wind', text: 'Draw 1 extra card on the first turn of each combat.' },
  { id: 'whetstone', name: 'Whetstone', icon: 'sword', text: 'Start each combat with 1 Strength.' },
  { id: 'tortoise', name: 'Tortoise Charm', icon: 'shield', text: 'Start each combat with 8 Block.' },
  { id: 'coinpurse', name: 'Coin Purse', icon: 'gem', text: 'Gain 25% more gold from battles. Shop prices are 15% lower.' },
  { id: 'vial', name: 'Blood Vial', icon: 'drop', text: 'Heal 3 HP after each battle.' },
  { id: 'thorncrown', name: 'Thorn Crown', icon: 'star', text: 'Start each combat with 3 Thorns.' },
  { id: 'lantern', name: 'Ash Lantern', icon: 'sun', text: 'Gain 1 extra Energy on the first turn of each combat.' },
  { id: 'hourglass', name: 'Cracked Hourglass', icon: 'moon', text: 'Every 3rd card you play each combat draws 1 card.' },
  { id: 'pyrebrand', name: 'Pyre Brand', icon: 'flame', text: 'Your attacks apply 1 Scorch.' },
  { id: 'deeppockets', name: 'Deep Pockets', icon: 'book', text: 'Card rewards offer 4 choices instead of 3.' },
  { id: 'phoenixfeather', name: 'Phoenix Feather', icon: 'flame', text: 'The first time you would die, revive at 30% HP instead.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const POTIONS = [
  { id: 'healing', name: 'Healing Draught', icon: 'heart', text: 'Heal 20 HP.' },
  { id: 'energy', name: 'Spark Tonic', icon: 'bolt', text: 'Gain 2 Energy.' },
  { id: 'block', name: 'Stone Skin', icon: 'shield', text: 'Gain 12 Block.' },
  { id: 'might', name: 'Might Elixir', icon: 'fist', text: 'Gain 2 Strength this combat.' },
  { id: 'fire', name: 'Liquid Fire', icon: 'flame', text: 'Apply 8 Scorch to ALL enemies.' },
  { id: 'swift', name: 'Swiftwater', icon: 'wind', text: 'Draw 3 cards.' },
];
export const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));

export const EVENTS = [
  { id: 'shrine', title: 'A Shrine of Cold Ash', icon: 'sigil',
    body: 'A stone bowl holds a single warm ember. An inscription reads: "Give, and be given."',
    choices: [
      { label: 'Offer 30 gold', sub: 'Heal 18 HP', need: (r) => r.gold >= 30,
        apply: (r) => { r.gold -= 30; healRun(r, 18); return 'The ember flares. Warmth knits your wounds.'; } },
      { label: 'Take the ember', sub: 'Gain a random relic, lose 8 HP', need: () => true,
        apply: (r, rng) => { hurtRun(r, 8); const got = grantRandomRelic(r, rng);
          return got ? `It burns your palm, then settles: ${got}.` : 'It burns your palm, then fades to nothing.'; } },
      { label: 'Leave it be', sub: 'Nothing happens', need: () => true,
        apply: () => 'You bow your head and walk on.' },
    ] },
  { id: 'gambler', title: 'The Dice Gambler', icon: 'gem',
    body: 'A hooded figure rattles bone dice. "One throw, traveller. The ash decides."',
    choices: [
      { label: 'Wager 40 gold', sub: '50%: win 100 gold. 50%: lose the wager', need: (r) => r.gold >= 40,
        apply: (r, rng) => { r.gold -= 40;
          if (rng() < 0.5) { r.gold += 100; return 'Double sixes. The figure pays without a word.'; }
          return 'Snake eyes. The figure sweeps your coins away.'; } },
      { label: 'Refuse', sub: 'Nothing happens', need: () => true,
        apply: () => '"The ash remembers cowards too," they shrug.' },
    ] },
  { id: 'library', title: 'The Sunken Library', icon: 'book',
    body: 'Half-burned tomes line a flooded vault. One shelf is still dry.',
    choices: [
      { label: 'Study a tome', sub: 'Upgrade a random card', need: (r) => r.deck.some((c) => !c.up),
        apply: (r, rng) => { const pool = r.deck.filter((c) => !c.up);
          const c = pool[Math.floor(rng() * pool.length)]; c.up = true;
          return `You master a new technique: ${CARD_BY_ID[c.id].name} is upgraded.`; } },
      { label: 'Pry open the strongbox', sub: 'Gain 60 gold, lose 6 HP', need: () => true,
        apply: (r) => { r.gold += 60; hurtRun(r, 6); return 'The lid bites, but the gold is real.'; } },
      { label: 'Leave', sub: 'Nothing happens', need: () => true,
        apply: () => 'The water keeps its secrets.' },
    ] },
  { id: 'wanderer', title: 'A Wounded Wanderer', icon: 'heart',
    body: 'A fellow climber slumps against the wall, clutching a satchel of vials.',
    choices: [
      { label: 'Share your supplies', sub: 'Lose 8 HP, gain 2 potions', need: () => true,
        apply: (r, rng) => { hurtRun(r, 8); let n = 0;
          while (n < 2 && r.potions.length < 3) { r.potions.push(POTIONS[Math.floor(rng() * POTIONS.length)].id); n++; }
          return n ? 'They press vials into your hands, grateful.' : 'Your belt is already full of vials.'; } },
      { label: 'Trade 25 gold', sub: 'Gain a random potion', need: (r) => r.gold >= 25 && r.potions.length < 3,
        apply: (r, rng) => { r.gold -= 25;
          const p = POTIONS[Math.floor(rng() * POTIONS.length)]; r.potions.push(p.id);
          return `A fair trade: ${p.name}.`; } },
      { label: 'Walk past', sub: 'Nothing happens', need: () => true,
        apply: () => 'Their eyes follow you until the dark takes them.' },
    ] },
  { id: 'forge', title: 'The Abandoned Forge', icon: 'hammer',
    body: 'The coals are still hot. Someone left in a hurry — or was taken.',
    choices: [
      { label: 'Reforge a card', sub: 'Remove a random starter card, gain a random uncommon card',
        need: (r) => r.deck.some((c) => CARD_BY_ID[c.id].rarity === 'starter'),
        apply: (r, rng) => { const i = r.deck.findIndex((c) => CARD_BY_ID[c.id].rarity === 'starter');
          const gone = CARD_BY_ID[r.deck[i].id].name; r.deck.splice(i, 1);
          const pool = CARDS.filter((c) => c.rarity === 'uncommon');
          const got = pool[Math.floor(rng() * pool.length)]; r.deck.push({ id: got.id, up: false });
          return `${gone} melts down and is reborn as ${got.name}.`; } },
      { label: 'Warm your hands', sub: 'Heal 12 HP', need: () => true,
        apply: (r) => { healRun(r, 12); return 'For a moment, the climb feels possible.'; } },
    ] },
];

// Small helpers events share; defined here so data.js stays self-contained.
export function healRun(run, amt) { run.hp = Math.min(run.maxHp, run.hp + amt); }
export function hurtRun(run, amt) { run.hp = Math.max(1, run.hp - amt); }
export function grantRandomRelic(run, rng) {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id));
  if (!pool.length) return null;
  const relic = pool[Math.floor(rng() * pool.length)];
  run.relics.push(relic.id);
  if (relic.id === 'emberheart') { run.maxHp += 12; healRun(run, 12); }
  return relic.name;
}
