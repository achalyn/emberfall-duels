// render.js — turns duel state into the table you see.
//
// Rendering is string-built HTML swapped into #screen on every state change;
// animations are CSS classes (card slam, hover lift, playable glow) and the
// fx layer. Cards carry their suit colour as CSS variables so one stylesheet
// dresses all four suits. Every interactive element has a data-action the
// input layer delegates on.

import { CARD_BY_ID, SUITS, keywordLabel } from './cards.js';
import { PLAYER_FACE, cardArtSvg, portraitSvg, suitBadge } from './art.js';
import { canPlay, cardOf, effectiveAttack, resonatingSuits } from './engine.js';
import { isMuted } from './audio.js';

export function suitVars(card) {
  const suit = SUITS[card.suit];
  return `--suit:${suit.color};--suit-deep:${suit.deep};--suit-glow:${suit.glow}`;
}

export function keywordChips(card) {
  if (!card.keywords.length) return '';
  const chips = card.keywords.map((k) => `<span class="keyword-chip">${keywordLabel(k)}</span>`).join('');
  return `<div class="keyword-row">${chips}</div>`;
}

// A full card as it appears in hand (and in the title fan).
export function handCardHtml(card, { index = -1, playable = false, selected = false, showKey = false } = {}) {
  const type = card.kind === 'creature'
    ? `${SUITS[card.suit].name} creature` : `${SUITS[card.suit].name} spell`;
  const stats = card.kind === 'creature'
    ? `<div class="stat stat-atk" title="Attack">${card.attack}</div><div class="stat stat-hp" title="Health">${card.health}</div>`
    : '';
  const classes = ['card', 'hand-card', playable ? 'playable' : 'unaffordable', selected ? 'selected' : '']
    .filter(Boolean).join(' ');
  return `<article class="${classes}" style="${suitVars(card)}" data-action="select-card" data-index="${index}"
      title="${card.name} — ${card.text}">
    <div class="card-head"><div class="cost-orb" title="Energy cost">${card.cost}</div>
      <div class="card-name">${card.name}</div>${suitBadge(card.suit, 27)}</div>
    ${showKey && index >= 0 ? `<div class="hand-key">${index + 1}</div>` : ''}
    ${cardArtSvg(card)}
    <div class="card-type">${type}</div>
    <p class="card-text">${card.text}</p>
    ${keywordChips(card)}${stats}
  </article>`;
}

// A creature standing in a lane: bigger numbers, keyword chips, state glows.
export function boardCardHtml(state, side, laneIndex) {
  const creature = state.lanes[laneIndex][side];
  if (!creature) {
    const label = side === 'enemy' ? 'EMPTY LANE' : 'PLAY HERE';
    return `<div class="slot-empty">${label}</div>`;
  }
  const card = cardOf(creature);
  const attack = effectiveAttack(state, side, creature);
  const resonating = resonatingSuits(state, side).has(card.suit);
  const classes = ['card', 'board-card',
    creature.ready && !creature.frozen ? 'ready' : 'exhausted',
    creature.frozen ? 'frozen' : '',
    creature.uid === state.lastPlayedUid ? 'just-played' : '',
  ].filter(Boolean).join(' ');
  return `<article class="${classes}" style="${suitVars(card)}" data-creature="${side}-${laneIndex}"
      title="${card.name} — ${card.text}${resonating ? ' Resonating: +1 attack.' : ''}">
    <div class="card-head"><div class="cost-orb">${card.cost}</div>
      <div class="card-name">${card.name}</div>${suitBadge(card.suit, 25)}</div>
    ${cardArtSvg(card)}
    <div class="card-type">${SUITS[card.suit].name}${resonating ? ' · resonating +1' : ''}${creature.frozen ? ' · frozen' : ''}</div>
    ${keywordChips(card)}
    <div class="stat stat-atk ${attack > card.attack ? 'buffed' : ''}">${attack}</div>
    <div class="stat stat-hp ${creature.hp < creature.maxHp ? 'hurt' : ''}">${creature.hp}</div>
  </article>`;
}

function energyPips(hero) {
  let pips = '';
  for (let i = 0; i < Math.max(hero.maxEnergy, hero.energy); i++) {
    pips += `<div class="energy-pip ${i < hero.energy ? 'full' : ''}"></div>`;
  }
  return `<div class="energy-row"><span class="energy-label">ENERGY</span>${pips}
    <span class="energy-num">${hero.energy}/${hero.maxEnergy}</span></div>`;
}

function deckCounts(hero, label) {
  return `<div class="deck-counts">${label} deck <b>${hero.deck.length}</b><br>discard <b>${hero.discard.length}</b></div>`;
}

export function duelHtml(state, ui) {
  const rival = state.rival;
  const enemyBacks = state.enemy.hand.map(() => '<div class="card-back"></div>').join('');
  const intent = state.intent
    ? `<div class="intent-banner"><span class="intent-icon">${state.intent.icon}</span><span>${state.intent.text}</span></div>`
    : '';
  const selectedCard = state.selectedCard >= 0
    ? CARD_BY_ID[state.player.hand[state.selectedCard]] : null;

  const lanes = state.lanes.map((lane, index) => {
    const targetable = selectedCard && state.phase === 'player'
      && canPlay(state, 'player', state.selectedCard, index).ok;
    const focus = ui.keyboardLane === index && state.phase === 'player';
    return `<section class="lane ${targetable ? 'targetable' : ''} ${focus ? 'keyboard-focus' : ''}"
        data-action="choose-lane" data-lane="${index}">
      <div class="slot">${boardCardHtml(state, 'enemy', index)}</div>
      <div class="lane-label">LANE ${index + 1}</div>
      <div class="slot">${boardCardHtml(state, 'player', index)}</div>
    </section>`;
  }).join('');

  const hand = state.player.hand.map((cardId, index) => {
    const card = CARD_BY_ID[cardId];
    const playable = state.phase === 'player' && card.cost <= state.player.energy
      && [0, 1, 2].some((lane) => canPlay(state, 'player', index, lane).ok);
    return handCardHtml(card, {
      index, playable, selected: state.selectedCard === index, showKey: true,
    });
  }).join('');

  const logLines = state.log.slice(-7).map((line) => `<div>${line}</div>`).join('');
  const banner = state.phase === 'player'
    ? `⚔ YOUR TURN · ROUND ${state.turn}`
    : state.phase === 'mulligan' ? '✦ OPENING HAND'
    : state.phase === 'over' ? '✦ DUEL DECIDED'
    : `⚔ ${rival.name.toUpperCase()}'S TURN · ROUND ${state.turn}`;
  const hint = ui.hint || (selectedCard
    ? `Choose a glowing lane for ${selectedCard.name} (← → + Enter, or click).`
    : 'Click a glowing card, then a lane. E ends your turn.');

  const mulligan = state.phase === 'mulligan' ? `
    <div class="mulligan-bar panel">
      <p>Your opening hand — keep it, or mulligan once for a fresh five?</p>
      <button class="btn" data-action="mulligan" ${state.mulliganUsed ? 'disabled' : ''}>↻ Mulligan</button>
      <button class="btn btn-primary" data-action="begin-duel">Begin duel ⚔</button>
    </div>` : '';

  return `<div class="duel">
    <div class="turn-banner">${banner}</div>
    <header class="enemy-bar">
      <div class="hero-block" data-hero="enemy">
        ${portraitSvg(rival.face, 88)}
        <div><div class="hero-name">${rival.name}</div>
        <div class="hero-sub">${rival.title} · ${state.mode === 'endless' ? `streak ${state.streak + 1}` : state.mode}</div></div>
      </div>
      <div class="speech">“${state.speech}”</div>
      ${intent}
      <div class="enemy-hand" title="Rival's hand">${enemyBacks}</div>
      ${deckCounts(state.enemy, 'Rival')}
      <div class="life-orb" data-hero-orb="enemy"><span class="life-num">${Math.max(0, state.enemy.life)}</span><span class="life-label">RIVAL</span></div>
    </header>
    <div class="board-row">
      <aside class="log-panel panel"><h4>DUEL LOG</h4><div class="log-lines">${logLines}</div>
        <div class="log-legend">
          <div class="legend-row">${suitBadge('ember', 24)}${suitBadge('tide', 24)}${suitBadge('thorn', 24)}${suitBadge('stone', 24)}</div>
          <p><b>Resonance:</b> two of your creatures sharing a suit each gain +1 attack.
          <b>Guard</b> intercepts every strike.</p>
        </div>
      </aside>
      <div class="lanes">${lanes}</div>
    </div>
    <div class="bottom-row">
      <aside class="player-panel panel">
        <div class="hero-block" data-hero="player">
          ${portraitSvg(PLAYER_FACE, 64)}
          <div><div class="hero-name" style="font-size:21px">You</div>
          <div class="hero-sub">the Emberfall challenger</div></div>
          <div class="life-orb" data-hero-orb="player" style="width:66px;height:66px;margin-left:auto">
            <span class="life-num" style="font-size:32px">${Math.max(0, state.player.life)}</span>
            <span class="life-label">YOU</span></div>
        </div>
        ${energyPips(state.player)}
        ${deckCounts(state.player, 'Your')}
      </aside>
      <div class="hand-zone">${hand || '<p style="color:#b7a6e8;font-weight:700">Your hand is empty — end the turn to draw.</p>'}</div>
      <aside class="controls">
        <div class="hint-line">${hint}</div>
        <button class="btn btn-primary" data-action="end-turn" ${state.phase !== 'player' ? 'disabled' : ''}>End Turn ⚔</button>
        <div class="controls-grid">
          <button class="btn btn-small" data-action="help">? Help (H)</button>
          <button class="btn btn-small" data-action="pause">❚❚ Pause (P)</button>
          <button class="btn btn-small" data-action="mute">${isMuted() ? '♪ Unmute (M)' : '♪ Mute (M)'}</button>
          <button class="btn btn-small" data-action="concede">⚑ Concede</button>
        </div>
      </aside>
    </div>
    ${mulligan}
  </div>`;
}
