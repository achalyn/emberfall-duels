// engine.js — the rules of Emberfall Duels, with no DOM in sight.
//
// A duel is three lanes. On your turn you gain energy (the cap grows by one
// each round, to 8), draw, and play creature and spell cards into lanes.
// Ending your turn sends every ready creature of yours attacking: it strikes
// the creature opposite it, or the rival hero if that lane is empty — unless
// a Guard stands anywhere on the other side, which must be struck first.
// Creatures fight back when struck. Swift creatures attack the moment they
// are played; everyone else waits until the end of their owner's next turn.
// Two or more of your creatures sharing a suit resonate: +1 attack each.
// Reduce the rival to 0 life before they do the same to you.
//
// Every mutating function appends "events" describing what happened, so the
// presentation layer can animate damage numbers, sounds and log lines in
// step with the rules instead of guessing.

import { CARD_BY_ID, PLAYER_DECK, RIVAL_DECKS } from './cards.js';

export const LANE_COUNT = 3;
export const HAND_LIMIT = 8;
export const ENERGY_CAP = 8;
export const PLAYER_LIFE = 20;

let nextUid = 1;

function makeSide(life, deck) {
  return {
    life, maxLife: life, energy: 3, maxEnergy: 3,
    hand: [], deck: deck.slice(), discard: [], fatigue: 0,
  };
}

export function createDuel({ mode, rival, difficulty = 1, streak = 0, rng }) {
  const enemyLife = rival.life + (mode === 'endless' ? streak * 2 : 0)
    + (mode === 'quick' ? (difficulty - 1) * 2 : 0);
  const state = {
    mode, rival, difficulty, streak, rng,
    turn: 1, phase: 'mulligan', winner: null,
    player: makeSide(PLAYER_LIFE, rng.shuffle(PLAYER_DECK)),
    enemy: makeSide(enemyLife, rng.shuffle(RIVAL_DECKS[rival.id])),
    lanes: Array.from({ length: LANE_COUNT }, () => ({ player: null, enemy: null })),
    log: [], intent: null, speech: rival.intro,
    selectedCard: -1, selectedLane: 1, mulliganUsed: false,
    lastPlayedUid: 0, lastHitBy: 'the rival',
    stats: { played: 0, spells: 0, kills: 0, lost: 0, damageDealt: 0, damageTaken: 0 },
  };
  drawCards(state, 'player', 5, []);
  drawCards(state, 'enemy', 5, []);
  pushLog(state, `${rival.name}, ${rival.title}, takes the far side of the table.`);
  return state;
}

export function pushLog(state, message) {
  state.log.push(message);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export const otherSide = (side) => (side === 'player' ? 'enemy' : 'player');
export const cardOf = (creature) => CARD_BY_ID[creature.cardId];

export function creaturesOf(state, side) {
  return state.lanes.map((lane) => lane[side]).filter(Boolean);
}

// Suits with two or more creatures in play resonate for +1 attack each.
export function resonatingSuits(state, side) {
  const counts = {};
  for (const creature of creaturesOf(state, side)) {
    const suit = cardOf(creature).suit;
    counts[suit] = (counts[suit] || 0) + 1;
  }
  return new Set(Object.keys(counts).filter((suit) => counts[suit] >= 2));
}

export function effectiveAttack(state, side, creature) {
  const bonus = resonatingSuits(state, side).has(cardOf(creature).suit) ? 1 : 0;
  return creature.atk + bonus;
}

export function drawCards(state, side, count, events) {
  const hero = state[side];
  for (let i = 0; i < count; i++) {
    if (hero.deck.length === 0) {
      hero.fatigue += 1;
      damageHero(state, side, hero.fatigue, 'an empty deck', events);
      pushLog(state, `${side === 'player' ? 'You draw' : 'The rival draws'} from an empty deck: ${hero.fatigue} fatigue.`);
      continue;
    }
    const cardId = hero.deck.pop();
    if (hero.hand.length >= HAND_LIMIT) {
      hero.discard.push(cardId);
      pushLog(state, `A full hand burns ${CARD_BY_ID[cardId].name}.`);
    } else {
      hero.hand.push(cardId);
      events.push({ kind: 'draw', side });
    }
  }
}

// Energy refills and the cap grows: turn 1 plays with 3, then 4, 5 … to 8.
export function beginTurn(state, side, events) {
  const hero = state[side];
  const endlessBonus = side === 'enemy' && state.mode === 'endless'
    ? Math.min(2, Math.floor(state.streak / 2)) : 0;
  hero.maxEnergy = Math.min(ENERGY_CAP, 2 + state.turn + endlessBonus);
  hero.energy = hero.maxEnergy;
  for (const creature of creaturesOf(state, side)) {
    if (!creature.justPlayed) creature.ready = true;
    creature.justPlayed = false;
  }
  drawCards(state, side, 1, events);
}

export function canPlay(state, side, handIndex, laneIndex) {
  const hero = state[side];
  const card = CARD_BY_ID[hero.hand[handIndex]];
  if (!card) return { ok: false, reason: 'No card there.' };
  if (card.cost > hero.energy) return { ok: false, reason: `Needs ${card.cost} energy.` };
  const lane = state.lanes[laneIndex];
  if (card.kind === 'creature' && lane[side]) {
    return { ok: false, reason: 'That lane is occupied.' };
  }
  if (card.kind === 'spell') {
    if ((card.effect === 'buff' || card.effect === 'offering') && !lane[side]) {
      return { ok: false, reason: 'Choose a lane with your creature.' };
    }
    if (card.effect === 'freeze' && !lane[otherSide(side)]) {
      return { ok: false, reason: 'Choose a lane with an enemy creature.' };
    }
  }
  return { ok: true };
}

export function playCard(state, side, handIndex, laneIndex, events) {
  const check = canPlay(state, side, handIndex, laneIndex);
  if (!check.ok) return check;
  const hero = state[side];
  const card = CARD_BY_ID[hero.hand[handIndex]];
  hero.hand.splice(handIndex, 1);
  hero.energy -= card.cost;
  if (side === 'player') {
    state.stats.played += 1;
    if (card.kind === 'spell') state.stats.spells += 1;
  }
  const who = side === 'player' ? 'You play' : `${state.rival.name} plays`;
  pushLog(state, `${who} ${card.name} (${card.cost}).`);

  if (card.kind === 'creature') {
    const creature = {
      uid: nextUid++, cardId: card.id, atk: card.attack,
      hp: card.health, maxHp: card.health,
      frozen: false, ready: false, justPlayed: true,
    };
    state.lanes[laneIndex][side] = creature;
    state.lastPlayedUid = creature.uid;
    events.push({ kind: 'play', side, lane: laneIndex, name: card.name });
    applyOnPlayKeywords(state, side, laneIndex, creature, events);
    if (card.keywords.includes('swift') && state.lanes[laneIndex][side] === creature && !state.winner) {
      creature.ready = true;
      creature.justPlayed = false;
      attackWith(state, side, laneIndex, events);
    }
  } else {
    hero.discard.push(card.id);
    events.push({ kind: 'spell', side, lane: laneIndex, name: card.name });
    applySpell(state, side, laneIndex, card, events);
  }
  checkWinner(state);
  return { ok: true };
}

function applyOnPlayKeywords(state, side, laneIndex, creature, events) {
  const card = cardOf(creature);
  for (const keyword of card.keywords) {
    if (keyword.startsWith('blast')) {
      blastLane(state, side, laneIndex, Number(keyword.slice(5)), card.name, events);
    } else if (keyword === 'insight') {
      drawCards(state, side, 1, events);
      pushLog(state, `${card.name} glimpses the next card.`);
    } else if (keyword.startsWith('bloom')) {
      healHero(state, side, Number(keyword.slice(5)), events);
    } else if (keyword === 'forge') {
      for (const ally of creaturesOf(state, side)) {
        if (ally !== creature) { ally.atk += 1; ally.hp += 1; ally.maxHp += 1; }
      }
      events.push({ kind: 'buff', side, lane: laneIndex });
      pushLog(state, `${card.name} reforges the whole line: +1/+1.`);
    }
  }
}

function applySpell(state, side, laneIndex, card, events) {
  const foe = otherSide(side);
  switch (card.effect) {
    case 'blast':
      blastLane(state, side, laneIndex, card.amount, card.name, events);
      break;
    case 'freeze': {
      const target = state.lanes[laneIndex][foe];
      if (target) {
        target.frozen = true;
        events.push({ kind: 'freeze', side: foe, lane: laneIndex });
        pushLog(state, `${cardOf(target).name} is frozen solid.`);
      }
      drawCards(state, side, 1, events);
      break;
    }
    case 'heal':
      healHero(state, side, card.amount, events);
      break;
    case 'buff': {
      const target = state.lanes[laneIndex][side];
      if (target) {
        target.atk += card.amount; target.hp += card.amount; target.maxHp += card.amount;
        events.push({ kind: 'buff', side, lane: laneIndex });
        pushLog(state, `${cardOf(target).name} grows +${card.amount}/+${card.amount}.`);
      }
      break;
    }
    case 'channel':
      state[side].energy = Math.min(ENERGY_CAP + 2, state[side].energy + card.amount);
      drawCards(state, side, 1, events);
      pushLog(state, `Second wind: +${card.amount} energy and a card.`);
      break;
    case 'offering': {
      const target = state.lanes[laneIndex][side];
      if (target) {
        const gained = cardOf(target).cost;
        killCreature(state, side, laneIndex, events, true);
        state[side].energy = Math.min(ENERGY_CAP + 2, state[side].energy + gained);
        drawCards(state, side, 2, events);
        pushLog(state, `The offering returns ${gained} energy and two cards.`);
      }
      break;
    }
  }
}

// Blast hits the enemy creature in the lane, or the hero if the lane is empty.
export function blastLane(state, side, laneIndex, amount, sourceName, events) {
  const foe = otherSide(side);
  const target = state.lanes[laneIndex][foe];
  if (target) {
    damageCreature(state, foe, laneIndex, amount, sourceName, events);
  } else {
    damageHero(state, foe, amount, sourceName, events);
  }
}

export function damageCreature(state, side, laneIndex, amount, sourceName, events) {
  const creature = state.lanes[laneIndex][side];
  if (!creature || amount <= 0) return;
  creature.hp -= amount;
  events.push({ kind: 'damage', side, lane: laneIndex, amount, hero: false });
  pushLog(state, `${sourceName} hits ${cardOf(creature).name} for ${amount}.`);
  if (creature.hp <= 0) killCreature(state, side, laneIndex, events);
}

export function killCreature(state, side, laneIndex, events, sacrificed = false) {
  const creature = state.lanes[laneIndex][side];
  if (!creature) return;
  state.lanes[laneIndex][side] = null;
  state[side].discard.push(creature.cardId);
  events.push({ kind: 'death', side, lane: laneIndex, name: cardOf(creature).name });
  pushLog(state, sacrificed
    ? `${cardOf(creature).name} is offered up.`
    : `${cardOf(creature).name} falls.`);
  if (side === 'enemy' && !sacrificed) state.stats.kills += 1;
  if (side === 'player') state.stats.lost += 1;
}

export function damageHero(state, side, amount, sourceName, events) {
  if (amount <= 0 || state.winner) return;
  state[side].life -= amount;
  events.push({ kind: 'damage', side, lane: -1, amount, hero: true });
  if (side === 'enemy') state.stats.damageDealt += amount;
  if (side === 'player') { state.stats.damageTaken += amount; state.lastHitBy = sourceName; }
  pushLog(state, `${sourceName} strikes ${side === 'player' ? 'you' : state.rival.name} for ${amount}.`);
  checkWinner(state);
}

export function healHero(state, side, amount, events) {
  const hero = state[side];
  const healed = Math.min(amount, hero.maxLife - hero.life);
  if (healed <= 0) return;
  hero.life += healed;
  events.push({ kind: 'heal', side, lane: -1, amount: healed, hero: true });
  pushLog(state, `${side === 'player' ? 'You heal' : `${state.rival.name} heals`} for ${healed}.`);
}

// One creature attacks. A Guard anywhere on the defending side intercepts;
// otherwise the opposing lane creature is struck, else the hero. A struck
// creature fights back with its own attack.
export function attackWith(state, side, laneIndex, events) {
  const attacker = state.lanes[laneIndex][side];
  if (!attacker || state.winner) return false;
  if (attacker.frozen) {
    attacker.frozen = false;
    attacker.ready = false;
    events.push({ kind: 'thaw', side, lane: laneIndex });
    pushLog(state, `${cardOf(attacker).name} thaws out and misses its strike.`);
    return true;
  }
  if (!attacker.ready) return false;
  attacker.ready = false;
  const foe = otherSide(side);
  const guardLane = state.lanes.findIndex((lane) => {
    const c = lane[foe];
    return c && cardOf(c).keywords.includes('guard');
  });
  const targetLane = guardLane >= 0 ? guardLane : laneIndex;
  const defender = state.lanes[targetLane][foe];
  const power = effectiveAttack(state, side, attacker);
  events.push({ kind: 'attack', side, lane: laneIndex, targetLane, name: cardOf(attacker).name });
  if (defender) {
    const retaliation = effectiveAttack(state, foe, defender);
    damageCreature(state, foe, targetLane, power, cardOf(attacker).name, events);
    if (cardOf(attacker).keywords.includes('drain')) healHero(state, side, power, events);
    if (state.lanes[laneIndex][side] === attacker) {
      damageCreature(state, side, laneIndex, retaliation, cardOf(defender).name, events);
    }
  } else {
    damageHero(state, foe, power, cardOf(attacker).name, events);
    if (cardOf(attacker).keywords.includes('drain')) healHero(state, side, power, events);
  }
  checkWinner(state);
  return true;
}

// Resolve the next pending attacker for a side; returns false when the whole
// line has struck. The presentation layer calls this one strike at a time so
// combat animates lane by lane.
export function resolveNextAttack(state, side, events) {
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const creature = state.lanes[lane][side];
    if (creature && (creature.ready || creature.frozen) && !creature.justPlayed) {
      return attackWith(state, side, lane, events);
    }
  }
  return false;
}

export function boardPower(state, side) {
  return state.lanes.reduce((sum, lane, index) => {
    const creature = lane[side];
    return creature ? sum + effectiveAttack(state, side, state.lanes[index][side]) : sum;
  }, 0);
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.life <= 0 && state.player.life <= 0) state.winner = 'draw';
  else if (state.enemy.life <= 0) state.winner = 'player';
  else if (state.player.life <= 0) state.winner = 'enemy';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

export function concede(state) {
  state.winner = 'enemy';
  state.phase = 'over';
  state.lastHitBy = 'your own concession';
  pushLog(state, 'You lower your hand and concede the duel.');
}

// Scene staging helper: put a creature straight into a lane as if it had been
// played a turn ago (ready to strike). Used by the screenshot scenes, which
// build real states through the same engine the game plays with.
export function placeCreature(state, side, cardId, laneIndex, overrides = {}) {
  const card = CARD_BY_ID[cardId];
  const creature = {
    uid: nextUid++, cardId, atk: card.attack, hp: card.health, maxHp: card.health,
    frozen: false, ready: true, justPlayed: false, ...overrides,
  };
  state.lanes[laneIndex][side] = creature;
  return creature;
}
