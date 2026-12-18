// ai.js — how the rival duelist thinks, and what it telegraphs.
//
// The rival shows an INTENT banner every turn: a readable hint of what it is
// about to do, derived from its actual hand and board, so the player can
// counter it (hold removal for the Guard, race the lethal, and so on).
//
// Sharpness scales with the rival: Pip (0) plays the first affordable card
// into a random lane; mid rivals (1) score every play; Vesper and Bram (2)
// also hunt lethal, save blast spells for real targets and put Guards in
// front of the player's strongest lane.

import { CARD_BY_ID } from './cards.js';
import {
  LANE_COUNT, boardPower, canPlay, cardOf, creaturesOf, effectiveAttack, playCard,
} from './engine.js';

export function computeIntent(state) {
  const foe = state.enemy;
  const affordable = foe.hand.map((id) => CARD_BY_ID[id])
    .filter((card) => card.cost <= Math.min(8, 2 + state.turn + 1));
  const boardThreat = boardPower(state, 'enemy');
  // Lethal means damage that actually reaches the hero: a player Guard
  // intercepts everything, and blocked lanes trade with creatures instead.
  const playerHasGuard = creaturesOf(state, 'player')
    .some((c) => cardOf(c).keywords.includes('guard'));
  const faceDamage = playerHasGuard ? 0 : state.lanes.reduce((sum, lane) => {
    return lane.enemy && !lane.player
      ? sum + effectiveAttack(state, 'enemy', lane.enemy) : sum;
  }, 0);
  if (faceDamage >= state.player.life && faceDamage > 0) {
    return { icon: '☠', text: `Intent: lethal next strike (${faceDamage} to your hero) — block or heal!` };
  }
  const blast = affordable.find((card) => card.kind === 'spell' && card.effect === 'blast');
  if (blast && creaturesOf(state, 'player').length > 0) {
    return { icon: '✦', text: `Intent: will blast your strongest lane for ${blast.amount}` };
  }
  const guard = affordable.find((card) => card.keywords.includes('guard'));
  if (guard) return { icon: '⛨', text: `Intent: will raise a Guard (${guard.name})` };
  const swift = affordable.find((card) => card.keywords.includes('swift'));
  if (swift) return { icon: '➤', text: `Intent: swift strike incoming (${swift.name})` };
  const freeze = affordable.find((card) => card.effect === 'freeze');
  if (freeze && creaturesOf(state, 'player').length > 0) {
    return { icon: '❄', text: 'Intent: will freeze your biggest attacker' };
  }
  const weakest = weakestPlayerLane(state);
  if (boardThreat > 0) {
    return { icon: '⚔', text: `Intent: will strike your weakest lane (lane ${weakest + 1})` };
  }
  const biggest = affordable.filter((card) => card.kind === 'creature')
    .sort((a, b) => b.cost - a.cost)[0];
  if (biggest) return { icon: '◆', text: `Intent: gathering strength — ${biggest.name} is coming` };
  return { icon: '…', text: 'Intent: watching and waiting' };
}

function weakestPlayerLane(state) {
  let weakest = 0;
  let lowest = Infinity;
  state.lanes.forEach((lane, index) => {
    const hp = lane.player ? lane.player.hp : 0;
    if (hp < lowest) { lowest = hp; weakest = index; }
  });
  return weakest;
}

function strongestPlayerLane(state) {
  let strongest = -1;
  let highest = -1;
  state.lanes.forEach((lane, index) => {
    if (lane.player) {
      const power = effectiveAttack(state, 'player', lane.player);
      if (power > highest) { highest = power; strongest = index; }
    }
  });
  return strongest;
}

// Score one possible play. Higher is better for the rival.
function scorePlay(state, card, laneIndex, sharpness) {
  const playerCreature = state.lanes[laneIndex].player;
  const ownCreature = state.lanes[laneIndex].enemy;
  let score = card.cost * 2 + state.rng.nextFloat() * (sharpness === 0 ? 14 : 2);
  if (card.kind === 'creature') {
    score += card.attack * 1.6 + card.health;
    if (card.keywords.includes('guard')) {
      score += 5;
      // A Guard opposite the player's strongest lane intercepts everything.
      if (sharpness >= 2 && laneIndex === strongestPlayerLane(state)) score += 6;
      if (state.player.life > state.enemy.life) score += 2;
    }
    if (card.keywords.includes('swift')) {
      score += 4;
      if (!playerCreature && card.attack >= state.player.life) score += 100; // lethal
      if (!playerCreature) score += 3;
    }
    if (card.keywords.some((k) => k.startsWith('blast'))) {
      const blast = Number(card.keywords.find((k) => k.startsWith('blast')).slice(5));
      if (playerCreature && blast >= playerCreature.hp) score += 9; // clean removal
      else if (!playerCreature) score += 2;
    }
    if (card.keywords.includes('drain') && state.enemy.life < 10) score += 4;
    if (card.keywords.includes('insight')) score += 3;
    // Resonance: playing into a suit already on the board is worth extra.
    const suitsInPlay = creaturesOf(state, 'enemy').map((c) => cardOf(c).suit);
    if (suitsInPlay.includes(card.suit)) score += 3;
    // Prefer an empty lane opposite nothing (face damage) when ahead.
    if (!playerCreature && state.enemy.life >= state.player.life) score += 2;
  } else {
    switch (card.effect) {
      case 'blast':
        if (playerCreature && card.amount >= playerCreature.hp) {
          score += 8 + effectiveAttack(state, 'player', playerCreature) * 2;
        } else if (!playerCreature && card.amount >= state.player.life) score += 100;
        else if (sharpness >= 2) score -= 8; // hold removal for a real target
        else score += 1;
        break;
      case 'freeze':
        if (playerCreature) score += 4 + effectiveAttack(state, 'player', playerCreature);
        break;
      case 'heal':
        score += state.enemy.life <= 8 ? 12 : -6;
        break;
      case 'buff':
        if (ownCreature) score += 5 + (ownCreature.hp <= 2 ? 3 : 0);
        break;
      case 'channel':
        score += 4;
        break;
      case 'offering':
        if (ownCreature && ownCreature.hp <= 1) score += 7;
        else score -= 10;
        break;
    }
  }
  return score;
}

// Play one card for the rival (the best it can find, or a Pip-flavoured
// random one). Returns true if a card was played, so the caller can animate
// each play before asking for the next.
export function aiPlayOneCard(state, events) {
  const sharpness = state.mode === 'quick' ? state.difficulty : state.rival.sharpness;
  const options = [];
  state.enemy.hand.forEach((cardId, handIndex) => {
    const card = CARD_BY_ID[cardId];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (canPlay(state, 'enemy', handIndex, lane).ok) {
        options.push({ handIndex, lane, card, score: scorePlay(state, card, lane, sharpness) });
      }
    }
  });
  if (options.length === 0) return false;
  options.sort((a, b) => b.score - a.score);
  const choice = sharpness === 0
    ? options[state.rng.nextInt(Math.min(3, options.length))]
    : options[0];
  if (choice.score < -4 && sharpness >= 2) return false; // hold the card
  const result = playCard(state, 'enemy', choice.handIndex, choice.lane, events);
  return result.ok;
}
