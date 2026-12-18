// cards.js — the Emberfall Duels card pool.
//
// Four suits, each told apart by colour AND shape so a card reads at thumbnail
// size: Ember is a red triangle, Tide a blue drop, Thorn a green leaf and
// Stone an amber square. 28 unique cards: 20 creatures and 8 spells.
//
// Creature keywords:
//   Guard  — enemy attackers must strike a Guard before anything else.
//   Swift  — attacks the moment it is played instead of waiting a turn.
//   Drain  — heals its hero for the damage it deals.
//   Blast N— on play, deals N damage to the opposing lane (or the rival).
//   Insight— on play, draw a card.   Bloom N — on play, heal your hero N.
//   Forge  — on play, your other creatures gain +1/+1.
//
// Spells are aimed at a lane: Blast spells hit the enemy creature there (or
// the rival if the lane is empty), buffs and offerings use your own creature.

export const SUITS = {
  ember: { name: 'Ember', shape: 'triangle', color: '#ff5a3c', deep: '#7c1d0e', glow: '#ffb199' },
  tide: { name: 'Tide', shape: 'drop', color: '#2fb7ff', deep: '#0b3d63', glow: '#a5e3ff' },
  thorn: { name: 'Thorn', shape: 'leaf', color: '#4ade6a', deep: '#14532d', glow: '#b7f4c4' },
  stone: { name: 'Stone', shape: 'square', color: '#ffb52e', deep: '#6b4305', glow: '#ffe1a1' },
};

const creature = (id, name, suit, cost, attack, health, keywords, text, art) =>
  ({ id, name, suit, cost, attack, health, keywords, text, art, kind: 'creature' });
const spell = (id, name, suit, cost, effect, amount, text, art) =>
  ({ id, name, suit, cost, effect, amount, text, art, kind: 'spell', attack: 0, health: 0, keywords: [] });

export const CARDS = [
  // ---- Ember: fast, burning, first to strike ----
  creature('spark-imp', 'Spark Imp', 'ember', 1, 2, 1, ['swift'], 'Swift. A grin made of cinders.', 'imp'),
  creature('cinder-hound', 'Cinder Hound', 'ember', 2, 3, 2, [], 'It fetches whatever is still burning.', 'hound'),
  creature('flame-acolyte', 'Flame Acolyte', 'ember', 3, 2, 3, ['blast2'], 'Blast 2 when played.', 'acolyte'),
  creature('ember-knight', 'Ember Knight', 'ember', 4, 4, 4, ['guard'], 'Guard. Her shield is a banked coal.', 'knight'),
  creature('magma-brute', 'Magma Brute', 'ember', 5, 6, 5, [], 'Every step leaves a small volcano.', 'brute'),
  creature('phoenix-herald', 'Phoenix Herald', 'ember', 7, 6, 6, ['swift', 'blast3'], 'Swift. Blast 3 when played.', 'phoenix'),
  spell('ignite', 'Ignite', 'ember', 2, 'blast', 3, 'Deal 3 damage in a lane.', 'flame'),
  // ---- Tide: patient, draining, full of answers ----
  creature('tide-sprite', 'Tide Sprite', 'tide', 1, 1, 3, ['insight'], 'Insight: draw a card.', 'sprite'),
  creature('mist-archer', 'Mist Archer', 'tide', 2, 2, 3, [], 'You hear the bowstring after the arrow.', 'archer'),
  creature('coral-guardian', 'Coral Guardian', 'tide', 3, 2, 6, ['guard'], 'Guard. A reef that learned to walk.', 'coral'),
  creature('wave-serpent', 'Wave Serpent', 'tide', 5, 5, 6, ['drain'], 'Drain. The tide takes, then gives back.', 'serpent'),
  creature('abyss-leviathan', 'Abyss Leviathan', 'tide', 7, 7, 8, ['guard'], 'Guard. The deep, standing up.', 'leviathan'),
  spell('riptide', 'Riptide', 'tide', 3, 'freeze', 1, 'Freeze a lane and draw a card.', 'wave'),
  spell('healing-rain', 'Healing Rain', 'tide', 2, 'heal', 5, 'Heal your hero for 5.', 'rain'),
  // ---- Thorn: growth, venom, second chances ----
  creature('thorn-sprout', 'Thorn Sprout', 'thorn', 1, 1, 2, ['guard'], 'Guard. Small, brave, pointy.', 'sprout'),
  creature('bramble-wolf', 'Bramble Wolf', 'thorn', 3, 3, 3, ['swift'], 'Swift. It hunts between heartbeats.', 'wolf'),
  creature('grove-druid', 'Grove Druid', 'thorn', 3, 2, 4, ['insight', 'bloom2'], 'Insight. Bloom 2: heal 2.', 'druid'),
  creature('venom-stalker', 'Venom Stalker', 'thorn', 4, 4, 3, ['drain'], 'Drain. Its bite is a slow promise.', 'stalker'),
  creature('elder-treant', 'Elder Treant', 'thorn', 6, 5, 9, ['guard'], 'Guard. Older than the table it stands on.', 'treant'),
  spell('wild-growth', 'Wild Growth', 'thorn', 2, 'buff', 2, 'Your creature in a lane gains +2/+2.', 'vine'),
  spell('thorn-lash', 'Thorn Lash', 'thorn', 1, 'blast', 2, 'Deal 2 damage in a lane.', 'lash'),
  // ---- Stone: walls, weight, and one very big finish ----
  creature('pebble-golem', 'Pebble Golem', 'stone', 2, 1, 5, ['guard'], 'Guard. Mostly pebble, entirely stubborn.', 'golem'),
  creature('quarry-brawler', 'Quarry Brawler', 'stone', 3, 4, 3, [], 'He arm-wrestles the mountain. He wins.', 'brawler'),
  creature('rune-smith', 'Rune Smith', 'stone', 4, 3, 5, ['forge'], 'Forge: your other creatures gain +1/+1.', 'smith'),
  creature('mountain-titan', 'Mountain Titan', 'stone', 7, 8, 8, [], 'Geography, but angry.', 'titan'),
  spell('shatter', 'Shatter', 'stone', 4, 'blast', 5, 'Deal 5 damage in a lane.', 'crack'),
  spell('second-wind', 'Second Wind', 'stone', 1, 'channel', 2, 'Gain 2 energy and draw a card.', 'wind'),
  spell('soul-offering', 'Soul Offering', 'stone', 0, 'offering', 0, 'Sacrifice your creature: gain its cost in energy, draw 2.', 'offering'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// A balanced 30-card deck for the player: a little of every suit so resonance
// (two creatures of one suit in play, +1 attack each) is a real decision.
export const PLAYER_DECK = [
  'spark-imp', 'spark-imp', 'tide-sprite', 'thorn-sprout', 'cinder-hound',
  'mist-archer', 'pebble-golem', 'thorn-lash', 'second-wind', 'ignite',
  'flame-acolyte', 'coral-guardian', 'bramble-wolf', 'grove-druid',
  'quarry-brawler', 'healing-rain', 'wild-growth', 'ember-knight',
  'venom-stalker', 'rune-smith', 'riptide', 'magma-brute', 'wave-serpent',
  'shatter', 'elder-treant', 'soul-offering', 'phoenix-herald',
  'abyss-leviathan', 'mountain-titan', 'cinder-hound',
];

// Rival decks lean hard into one or two suits, which is how you read them:
// see Ember and Thorn and you know swift strikes and growth are coming.
export const RIVAL_DECKS = {
  pip: ['thorn-sprout', 'thorn-sprout', 'spark-imp', 'tide-sprite', 'cinder-hound',
    'mist-archer', 'thorn-lash', 'bramble-wolf', 'grove-druid', 'pebble-golem',
    'ignite', 'flame-acolyte', 'coral-guardian', 'quarry-brawler', 'wild-growth',
    'ember-knight', 'venom-stalker', 'healing-rain', 'second-wind', 'magma-brute',
    'rune-smith', 'riptide', 'wave-serpent', 'elder-treant', 'shatter',
    'soul-offering', 'thorn-sprout', 'cinder-hound', 'mist-archer', 'bramble-wolf'],
  sable: ['spark-imp', 'spark-imp', 'cinder-hound', 'cinder-hound', 'ignite',
    'flame-acolyte', 'flame-acolyte', 'thorn-lash', 'bramble-wolf', 'bramble-wolf',
    'ember-knight', 'magma-brute', 'magma-brute', 'second-wind', 'venom-stalker',
    'quarry-brawler', 'thorn-sprout', 'grove-druid', 'wild-growth', 'shatter',
    'phoenix-herald', 'spark-imp', 'cinder-hound', 'ignite', 'flame-acolyte',
    'ember-knight', 'soul-offering', 'thorn-lash', 'bramble-wolf', 'magma-brute'],
  maren: ['tide-sprite', 'tide-sprite', 'mist-archer', 'mist-archer', 'coral-guardian',
    'coral-guardian', 'riptide', 'riptide', 'healing-rain', 'pebble-golem',
    'wave-serpent', 'wave-serpent', 'abyss-leviathan', 'grove-druid', 'second-wind',
    'rune-smith', 'shatter', 'thorn-sprout', 'quarry-brawler', 'elder-treant',
    'tide-sprite', 'mist-archer', 'coral-guardian', 'riptide', 'healing-rain',
    'wave-serpent', 'soul-offering', 'wild-growth', 'venom-stalker', 'abyss-leviathan'],
  bram: ['pebble-golem', 'pebble-golem', 'quarry-brawler', 'quarry-brawler', 'rune-smith',
    'rune-smith', 'elder-treant', 'mountain-titan', 'shatter', 'shatter',
    'second-wind', 'second-wind', 'coral-guardian', 'ember-knight', 'thorn-sprout',
    'grove-druid', 'wild-growth', 'soul-offering', 'magma-brute', 'abyss-leviathan',
    'pebble-golem', 'quarry-brawler', 'rune-smith', 'elder-treant', 'mountain-titan',
    'healing-rain', 'riptide', 'venom-stalker', 'wave-serpent', 'thorn-lash'],
  vesper: ['spark-imp', 'cinder-hound', 'flame-acolyte', 'ember-knight', 'magma-brute',
    'phoenix-herald', 'ignite', 'tide-sprite', 'mist-archer', 'coral-guardian',
    'wave-serpent', 'abyss-leviathan', 'riptide', 'thorn-sprout', 'bramble-wolf',
    'grove-druid', 'venom-stalker', 'elder-treant', 'wild-growth', 'pebble-golem',
    'quarry-brawler', 'rune-smith', 'mountain-titan', 'shatter', 'second-wind',
    'soul-offering', 'healing-rain', 'thorn-lash', 'phoenix-herald', 'mountain-titan'],
};

export function keywordLabel(keyword) {
  if (keyword.startsWith('blast')) return `Blast ${keyword.slice(5)}`;
  if (keyword.startsWith('bloom')) return `Bloom ${keyword.slice(5)}`;
  return keyword[0].toUpperCase() + keyword.slice(1);
}
