// Original inline-SVG art: card glyphs, map icons and creature silhouettes.
// No image files — every shape is drawn here so the game ships as text.

const PATHS = {
  sword: 'M14 3l7 7-9.5 9.5a2.1 2.1 0 0 1-3-3L14 3zM5 14l5 5M3 21l3-1-2-2-1 3z',
  shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z',
  flame: 'M12 3c1 4-4 6-4 10a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5C13.5 8 13 5 12 3z',
  hammer: 'M13 4l7 7M10 7l7 7-3 3-7-7 3-3zM8 12L3 17l4 4 5-5',
  fangs: 'M5 4c1 6 3 10 7 13 4-3 6-7 7-13-2 2-4 3-7 3S7 6 5 4zM9 9l1.5 5L12 10l1.5 4L15 9',
  wave: 'M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0',
  bolt: 'M13 2L5 13h5l-1 9 8-11h-5l1-9z',
  eye: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  wind: 'M4 9h10a3 3 0 1 0-3-3M3 13h14a3 3 0 1 1-3 3M5 17h7',
  book: 'M6 3h13v18H6zM6 3v18M10 8h6M10 12h6',
  sigil: 'M12 3l8 9-8 9-8-9 8-9zM12 8l3.5 4L12 16l-3.5-4L12 8z',
  heart: 'M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z',
  drop: 'M12 3c3 5 6 8.5 6 12a6 6 0 0 1-12 0c0-3.5 3-7 6-12z',
  fist: 'M8 12V6a1.8 1.8 0 0 1 3.6 0V5a1.8 1.8 0 0 1 3.6 0v1a1.8 1.8 0 0 1 3.6 1v6a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-4l-1.6-4A2 2 0 0 1 7 9.6L8 12z',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8L12 3z',
  gem: 'M7 4h10l4 6-9 10L3 10l4-6zM3 10h18M12 20L8.5 10 12 4l3.5 6L12 20',
  moon: 'M20 15A8.5 8.5 0 1 1 9 4a7 7 0 0 0 11 11z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.4 6 3.6 0 1.3-1.3 2.2-3 2.2-1.3 0-2.4-.5-3-1.5',
  skull: 'M12 3a8 8 0 0 1 8 8c0 3-1.6 4.6-3 5.6V20H7v-3.4C5.6 15.6 4 14 4 11a8 8 0 0 1 8-8zM9 12h.01M15 12h.01M10 20v-3M14 20v-3',
  camp: 'M12 4L3 20h18L12 4zM12 11l-4 9h8l-4-9z',
  shop: 'M4 8l1.5-4h13L20 8M4 8v12h16V8M4 8h16M9 20v-6h6v6',
  chest: 'M4 9h16v11H4zM4 9a8 5 0 0 1 16 0M4 13h16M10 13h4v4h-4z',
  question: 'M9.5 9a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1 1-1.1 2.2M12 17.5h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  crown: 'M3 18h18M4 18L3 8l6 5 3-8 3 8 6-5-1 10H4z',
  deck: 'M7 4h11v16H7zM4 7v13h11M11 9l2.5 3L11 15l-2.5-3L11 9z',
  potion: 'M10 3h4M11 3v5l-4.5 8A3.5 3.5 0 0 0 9.5 21h5a3.5 3.5 0 0 0 3-5L13 8V3M8 15h8',
  key: 'M14 10a5 5 0 1 0-4.6 6.2L4 21.6V17h4v-4h3.4A5 5 0 0 0 14 10zM16 8h.01',
};
export function icon(name, cls = 'ic') {
  const d = PATHS[name] || PATHS.sigil;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" `
    + `stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`
    + `<path d="${d}"/></svg>`;
}

// Creature silhouettes, one per enemy `kind`. Drawn on a 120x120 canvas with
// a body gradient supplied by CSS variables (--c1/--c2 on the element).
const CREATURES = {
  beast: `<path d="M18 78 Q10 52 34 40 L52 30 Q60 16 78 20 L96 12 L92 28 Q106 36 102 54 L96 80 L84 80 L80 62 L44 64 L38 80 L26 80 Z"/>
    <path d="M20 60 Q4 58 6 40 Q14 50 24 50Z"/><circle cx="88" cy="36" r="3.4" class="eye"/>
    <path d="M94 50 l6 8 M86 52 l4 8" class="fang"/>`,
  imp: `<path d="M60 22 Q84 22 86 48 Q100 40 104 24 Q112 48 92 60 Q94 84 76 92 L70 108 L60 94 L50 108 L44 92 Q26 84 28 60 Q8 48 16 24 Q20 40 34 48 Q36 22 60 22Z"/>
    <circle cx="48" cy="52" r="4" class="eye"/><circle cx="72" cy="52" r="4" class="eye"/>
    <path d="M48 72 Q60 80 72 72" class="fang"/>`,
  wraith: `<path d="M60 8 Q88 14 90 46 Q92 78 84 108 L72 94 L60 110 L48 94 L36 108 Q28 78 30 46 Q32 14 60 8Z"/>
    <ellipse cx="47" cy="44" rx="5" ry="8" class="eye"/><ellipse cx="73" cy="44" rx="5" ry="8" class="eye"/>
    <ellipse cx="60" cy="66" rx="6" ry="10" class="eye"/>`,
  knight: `<path d="M60 6 L84 18 V52 Q84 78 60 92 Q36 78 36 52 V18 Z"/>
    <path d="M44 38 h32 M60 24 v30" class="fang"/><path d="M30 60 L14 104 L24 108 L38 72Z"/>
    <path d="M90 60 L106 104 L96 108 L82 72Z"/><circle cx="60" cy="104" r="5" class="eye"/>`,
  spider: `<ellipse cx="60" cy="66" rx="26" ry="30"/><circle cx="60" cy="36" r="15"/>
    <path d="M38 52 L10 34 M36 66 L6 62 M38 82 L12 98 M82 52 L110 34 M84 66 L114 62 M82 82 L108 98" class="leg"/>
    <circle cx="54" cy="34" r="3" class="eye"/><circle cx="66" cy="34" r="3" class="eye"/>
    <circle cx="60" cy="27" r="2.4" class="eye"/><path d="M52 46 l3 8 M68 46 l-3 8" class="fang"/>`,
  cultist: `<path d="M60 6 Q86 12 84 40 L96 108 L24 108 L36 40 Q34 12 60 6Z"/>
    <ellipse cx="60" cy="36" rx="16" ry="19" class="face"/>
    <circle cx="53" cy="34" r="3" class="eye"/><circle cx="67" cy="34" r="3" class="eye"/>
    <path d="M60 58 l9 12 -9 12 -9-12Z" class="eye"/>`,
  golem: `<path d="M38 30 h44 l8 22 -6 54 H36 L30 52Z"/><path d="M44 30 Q46 12 60 12 Q74 12 76 30Z"/>
    <path d="M30 44 L10 60 L18 104 L34 100 L32 62Z"/><path d="M90 44 L110 60 L102 104 L86 100 L88 62Z"/>
    <circle cx="51" cy="24" r="3" class="eye"/><circle cx="69" cy="24" r="3" class="eye"/>
    <path d="M48 62 h24 M52 78 h16" class="fang"/>`,
  drake: `<path d="M34 84 Q28 52 52 40 L70 22 L66 38 Q92 30 104 8 Q106 40 84 54 Q92 74 80 92 L68 92 L64 74 L48 76 L44 92Z"/>
    <path d="M40 54 Q14 46 10 22 Q30 32 46 38Z"/><circle cx="72" cy="36" r="3.4" class="eye"/>
    <path d="M82 48 l8 4 M76 54 l7 6" class="fang"/>`,
  keeper: `<path d="M36 24 L24 0 L48 14 M84 24 L96 0 L72 14" class="leg"/>
    <path d="M60 4 L92 30 L86 108 L34 108 L28 30Z"/>
    <path d="M60 18 l16 20 -16 20 -16-20Z" class="face"/>
    <circle cx="60" cy="38" r="6" class="eye"/>
    <path d="M28 44 L6 84 L18 90 L34 58Z"/><path d="M92 44 L114 84 L102 90 L86 58Z"/>
    <path d="M44 84 h32 M50 96 h20" class="fang"/>`,
  hero: `<path d="M60 8 Q84 14 82 42 L94 110 L26 110 L38 42 Q36 14 60 8Z"/>
    <ellipse cx="60" cy="38" rx="15" ry="18" class="face"/>
    <circle cx="54" cy="36" r="2.8" class="eye"/><circle cx="66" cy="36" r="2.8" class="eye"/>
    <path d="M86 52 L104 16 L110 20 L96 60Z"/><path d="M60 62 l8 11 -8 11 -8-11Z" class="eye"/>`,
};
export function creature(kind, cls = 'creature') {
  const body = CREATURES[kind] || CREATURES.wraith;
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">${body}</svg>`;
}

// Per-kind colour pairs so each foe reads differently at a glance.
export const KIND_COLORS = {
  beast: ['#b57a4a', '#4a2c1a'], imp: ['#c2502e', '#6e2413'], wraith: ['#9db1d6', '#33405e'],
  knight: ['#9aa3b5', '#454e63'], spider: ['#6e5a8a', '#352a4d'], cultist: ['#a03d5c', '#571f33'],
  golem: ['#a08a6a', '#3d3428'], drake: ['#c2702e', '#6e3a13'], keeper: ['#b03a3a', '#4d1414'],
  hero: ['#4f97a8', '#1d3d47'],
};
