// art.js — all Emberfall Duels artwork is drawn procedurally as inline SVG.
//
// Each suit has a shape (Ember triangle, Tide drop, Thorn leaf, Stone square)
// so cards can be told apart by shape as well as colour. Creature art is a
// bold silhouette built from an archetype body (beast, bird, serpent, golem,
// sprout, humanoid) plus an accessory (horns, wings, crown, fins…), tinted
// by suit. Rival portraits are geometric masks in each rival's colours.
// No image files, no network: the whole look ships as code.

import { SUITS } from './cards.js';

export function suitShape(shape, cx, cy, r, fill) {
  switch (shape) {
    case 'triangle':
      return `<polygon points="${cx},${cy - r} ${cx + r},${cy + r * 0.8} ${cx - r},${cy + r * 0.8}" fill="${fill}"/>`;
    case 'square':
      return `<rect x="${cx - r * 0.82}" y="${cy - r * 0.82}" width="${r * 1.64}" height="${r * 1.64}" rx="${r * 0.18}" fill="${fill}"/>`;
    case 'drop':
      return `<path d="M ${cx} ${cy - r} C ${cx + r * 0.75} ${cy - r * 0.1} ${cx + r * 0.8} ${cy + r * 0.35} ${cx + r * 0.55} ${cy + r * 0.68} A ${r * 0.72} ${r * 0.72} 0 1 1 ${cx - r * 0.55} ${cy + r * 0.68} C ${cx - r * 0.8} ${cy + r * 0.35} ${cx - r * 0.75} ${cy - r * 0.1} ${cx} ${cy - r} Z" fill="${fill}"/>`;
    case 'leaf':
      return `<path d="M ${cx - r * 0.75} ${cy + r * 0.8} C ${cx - r * 0.8} ${cy - r * 0.5} ${cx + r * 0.1} ${cy - r * 0.95} ${cx + r * 0.85} ${cy - r * 0.85} C ${cx + r * 0.8} ${cy + r * 0.45} ${cx - r * 0.05} ${cy + r * 0.85} ${cx - r * 0.75} ${cy + r * 0.8} Z" fill="${fill}"/>`;
    case 'star': {
      const points = [];
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? r : r * 0.45;
        points.push(`${(cx + Math.cos(angle) * radius).toFixed(1)},${(cy + Math.sin(angle) * radius).toFixed(1)}`);
      }
      return `<polygon points="${points.join(' ')}" fill="${fill}"/>`;
    }
    default:
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  }
}

export function suitBadge(suitKey, size = 26) {
  const suit = SUITS[suitKey];
  return `<svg class="suit-badge" width="${size}" height="${size}" viewBox="0 0 40 40" aria-label="${suit.name}">`
    + `<circle cx="20" cy="20" r="18" fill="${suit.deep}" stroke="${suit.color}" stroke-width="2.5"/>`
    + suitShape(suit.shape, 20, 20, 10, suit.color)
    + '</svg>';
}

// Silhouette bodies in a 120x84 box, drawn dark against the suit gradient.
const BODIES = {
  beast: '<path d="M14 66 Q10 44 30 38 L44 30 Q52 16 68 18 L84 12 L88 24 Q104 30 102 46 L96 66 L84 66 L80 54 L40 56 L34 66 Z"/>',
  bird: '<path d="M60 10 Q74 12 76 26 L96 8 L90 34 Q104 52 88 68 L70 60 L64 76 L56 60 L36 70 Q24 50 40 34 L28 16 L46 26 Q48 12 60 10 Z"/>',
  serpent: '<path d="M16 70 Q44 44 30 34 Q20 24 38 16 Q58 8 66 22 L92 10 L86 30 Q104 44 88 58 Q70 72 44 66 L58 76 Z"/>',
  golem: '<path d="M38 78 L34 40 L22 30 L30 14 L50 8 L70 8 L90 14 L98 30 L86 40 L82 78 L66 78 L62 56 L58 56 L54 78 Z"/>',
  sprout: '<path d="M60 78 Q56 52 60 38 Q40 40 30 22 Q52 20 60 34 Q68 18 90 20 Q80 40 62 38 Q66 54 62 78 Z"/>',
  humanoid: '<path d="M60 8 a11 11 0 1 1 -0.01 0 M38 78 L44 44 L28 30 L38 22 L52 34 L68 34 L82 22 L92 30 L76 44 L82 78 L66 78 L60 54 L54 78 Z"/>',
  imp: '<path d="M34 20 L48 30 Q60 20 72 30 L86 20 L80 40 Q92 58 76 70 L66 60 L60 78 L54 60 L44 70 Q28 58 40 40 Z"/>',
  treant: '<path d="M60 6 L70 24 L92 14 L82 34 L100 40 L80 50 L84 78 L66 78 L60 58 L54 78 L36 78 L40 50 L20 40 L38 34 L28 14 L50 24 Z"/>',
};

const ARCHETYPE = {
  imp: 'imp', hound: 'beast', acolyte: 'humanoid', knight: 'humanoid', brute: 'golem',
  phoenix: 'bird', sprite: 'bird', archer: 'humanoid', coral: 'treant', serpent: 'serpent',
  leviathan: 'serpent', sprout: 'sprout', wolf: 'beast', druid: 'humanoid', stalker: 'beast',
  treant: 'treant', golem: 'golem', brawler: 'humanoid', smith: 'humanoid', titan: 'golem',
};

const SPELL_GLYPH = {
  flame: 'triangle', wave: 'drop', rain: 'drop', vine: 'leaf', lash: 'leaf',
  crack: 'square', wind: 'star', offering: 'star',
};

export function cardArtSvg(card) {
  const suit = SUITS[card.suit];
  const gradientId = `g-${card.id}`;
  let figure;
  if (card.kind === 'spell') {
    figure = suitShape(SPELL_GLYPH[card.art] || suit.shape, 60, 42, 26, suit.glow)
      + suitShape(suit.shape, 60, 42, 11, suit.deep);
  } else {
    const body = BODIES[ARCHETYPE[card.art] || 'beast'];
    figure = `<g fill="#160f22" opacity="0.92">${body}</g>`
      + `<circle cx="52" cy="34" r="3.2" fill="${suit.glow}"/>`
      + `<circle cx="68" cy="34" r="3.2" fill="${suit.glow}"/>`;
  }
  return `<svg class="card-art" viewBox="0 0 120 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="${suit.color}"/><stop offset="1" stop-color="${suit.deep}"/>`
    + `</linearGradient></defs>`
    + `<rect width="120" height="84" fill="url(#${gradientId})"/>`
    + `<g opacity="0.22">${suitShape(suit.shape, 98, 14, 20, '#ffffff')}</g>`
    + `<ellipse cx="60" cy="76" rx="42" ry="7" fill="#000000" opacity="0.3"/>`
    + figure
    + '</svg>';
}

// A geometric mask portrait for a rival (or the player, with kind 'player').
export function portraitSvg(face, size = 84) {
  const hairShape = suitShape(face.shape, 50, 26, 17, face.hair);
  return `<svg class="portrait" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">`
    + `<circle cx="50" cy="50" r="47" fill="${face.accent}"/>`
    + `<circle cx="50" cy="50" r="47" fill="none" stroke="${face.hair}" stroke-width="3"/>`
    + `<ellipse cx="50" cy="56" rx="27" ry="31" fill="${face.skin}"/>`
    + hairShape
    + `<path d="M23 52 Q26 24 50 22 Q74 24 77 52 L68 40 Q50 30 32 40 Z" fill="${face.hair}"/>`
    + `<circle cx="39" cy="56" r="3.6" fill="#221631"/><circle cx="61" cy="56" r="3.6" fill="#221631"/>`
    + `<path d="M40 72 Q50 79 60 72" stroke="#221631" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
    + suitShape(face.shape, 50, 88, 7, face.hair)
    + '</svg>';
}

export const PLAYER_FACE = { skin: '#ffe3c2', hair: '#ffb52e', accent: '#2a1a4a', shape: 'star' };
