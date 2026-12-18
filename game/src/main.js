// main.js — Emberfall Duels boot, screen flow and turn choreography.
//
// main.js owns the UI state (which screen, which overlay, campaign progress)
// and sequences the duel: the player plays cards, End Turn resolves their
// line's strikes one lane at a time, then the rival draws, plays by the AI's
// judgement and strikes back — each step rendered and animated before the
// next, so combat reads as a story instead of a spreadsheet.
//
// Screenshot scenes (?scene=cover|title|win|loss&seed=N) stage real game
// states through the same engine functions normal play uses; ?fast=1 shortens
// animation delays for automated play-tests.

import { CARD_BY_ID } from './cards.js';
import { RIVALS, loadProgress, saveProgress, starsForWin } from './rivals.js';
import { createRng, seedFromText } from './rng.js';
import {
  attackWith, beginTurn, canPlay, concede, createDuel, placeCreature,
  playCard, pushLog, resolveNextAttack,
} from './engine.js';
import { aiPlayOneCard, computeIntent } from './ai.js';
import { duelHtml } from './render.js';
import { endHtml, helpHtml, pauseHtml, titleHtml } from './screens.js';
import { attachClicks, attachKeyboard } from './input.js';
import { confettiRain, emberBurst, floatOver, initFx, shakeTable } from './fx.js';
import { isMuted, setMuted, sounds, unlockAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const FAST = params.get('fast') === '1';
const baseSeed = seedFromText(params.get('seed'), (Date.now() % 2147483647) >>> 0);
let duelCounter = 0;

const ui = {
  screen: 'title', overlay: null,
  progress: loadProgress(),
  selectedRival: 0, difficulty: 1, rivalIndex: 0,
  hint: '', keyboardLane: 1, starsEarned: 0, confettiShown: false,
};
ui.selectedRival = Math.min(ui.progress.unlocked - 1, RIVALS.length - 1);
let state = null;
let busy = false;

const screenElement = document.getElementById('screen');
const stageElement = document.getElementById('stage');

function fitStageToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stageElement.style.setProperty('--stage-transform', `scale(${scale})`);
  stageElement.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStageToWindow);
fitStageToWindow();

function seedAmbientEmbers() {
  const field = document.getElementById('ember-field');
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('div');
    dot.className = 'ember-dot';
    const size = 2.5 + Math.random() * 4;
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;
    dot.style.left = `${Math.random() * 100}%`;
    dot.style.top = `${55 + Math.random() * 45}%`;
    dot.style.animationDuration = `${5 + Math.random() * 7}s`;
    dot.style.animationDelay = `${-Math.random() * 8}s`;
    field.appendChild(dot);
  }
}
seedAmbientEmbers();
initFx(stageElement);

function render() {
  let html = '';
  if (ui.screen === 'title') html = titleHtml(ui);
  else if (ui.screen === 'duel') html = duelHtml(state, ui);
  else if (ui.screen === 'end') html = endHtml(state, ui);
  if (ui.overlay === 'help') html += helpHtml();
  if (ui.overlay === 'pause') html += pauseHtml();
  screenElement.innerHTML = html;
  if (ui.screen === 'end' && state.winner === 'player' && !ui.confettiShown) {
    ui.confettiShown = true;
    confettiRain();
  }
}

const sleep = async (ms) => {
  const step = FAST ? Math.min(ms, 70) : ms;
  await new Promise((resolve) => setTimeout(resolve, step));
  while (ui.overlay === 'pause') {
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
};

function eventTargetElement(event) {
  if (event.hero) return screenElement.querySelector(`[data-hero-orb="${event.side}"]`);
  return screenElement.querySelector(`[data-creature="${event.side}-${event.lane}"]`)
    || screenElement.querySelector(`.lane[data-lane="${event.lane}"]`);
}

// Render the new state, then play the sounds and floating numbers for the
// events that produced it.
async function showEvents(events, pauseMs = 420) {
  for (const event of events) {
    if (event.kind === 'damage' && event.hero && event.side === 'enemy') state.speech = state.rival.hurt;
    if (event.kind === 'damage' && event.hero && event.side === 'player') state.speech = state.rival.taunt;
  }
  render();
  for (const event of events) {
    const element = eventTargetElement(event);
    switch (event.kind) {
      case 'damage':
        floatOver(element, `-${event.amount}`, event.hero ? 'hero-damage' : '');
        if (event.amount >= 5) { sounds.bigHit(); shakeTable(true); }
        else { sounds.hit(); if (event.hero) shakeTable(false); }
        break;
      case 'heal':
        floatOver(element, `+${event.amount}`, 'heal');
        sounds.heal();
        break;
      case 'death': {
        sounds.death();
        const rect = element && element.getBoundingClientRect();
        const stageRect = stageElement.getBoundingClientRect();
        if (rect) {
          const scale = stageRect.width / 1280 || 1;
          emberBurst((rect.left - stageRect.left) / scale + rect.width / scale / 2,
            (rect.top - stageRect.top) / scale + 70, '#ffb52e');
        }
        break;
      }
      case 'play': sounds.play(); break;
      case 'spell': sounds.spell(); break;
      case 'freeze': floatOver(element, '❄', 'heal'); sounds.freeze(); break;
      case 'buff': floatOver(element, '+1/+1', 'heal'); sounds.heal(); break;
      case 'draw': sounds.deal(); break;
      case 'attack': break;
    }
  }
  if (events.length) await sleep(pauseMs);
}

function startDuel(mode, rivalIndex, difficulty = 1, streak = 0) {
  ui.rivalIndex = rivalIndex;
  ui.starsEarned = 0;
  ui.confettiShown = false;
  ui.hint = '';
  ui.overlay = null;
  const rng = createRng(baseSeed + duelCounter * 7919);
  duelCounter += 1;
  state = createDuel({ mode, rival: RIVALS[rivalIndex], difficulty, streak, rng });
  state.intent = computeIntent(state);
  ui.screen = 'duel';
  sounds.deal();
  render();
}

function finishDuel() {
  if (!state.recorded) {
    state.recorded = true;
    if (state.winner === 'player') {
      ui.progress.wins += 1;
      ui.starsEarned = starsForWin(state.player.life, state.player.maxLife);
      if (state.mode === 'campaign') {
        const previous = ui.progress.stars[ui.rivalIndex] || 0;
        ui.progress.stars[ui.rivalIndex] = Math.max(previous, ui.starsEarned);
        ui.progress.unlocked = Math.max(ui.progress.unlocked,
          Math.min(RIVALS.length, ui.rivalIndex + 2));
        ui.selectedRival = Math.min(ui.progress.unlocked - 1, RIVALS.length - 1);
      }
      if (state.mode === 'endless') {
        ui.progress.endlessBest = Math.max(ui.progress.endlessBest, state.streak + 1);
      }
    }
    if (!params.get('scene')) saveProgress(ui.progress); // staged scenes never persist
  }
  ui.screen = 'end';
  if (state.winner === 'player') sounds.win(); else sounds.lose();
  render();
}

async function playerPlayCard(handIndex, laneIndex) {
  const events = [];
  const result = playCard(state, 'player', handIndex, laneIndex, events);
  if (!result.ok) {
    ui.hint = result.reason;
    sounds.error();
    render();
    return false;
  }
  state.selectedCard = -1;
  ui.hint = '';
  await showEvents(events, 380);
  if (state.winner) finishDuel();
  return true;
}

async function resolveCombat(side) {
  for (;;) {
    const events = [];
    if (!resolveNextAttack(state, side, events)) break;
    await showEvents(events, 620);
    if (state.winner) return;
  }
}

async function endTurnSequence() {
  if (busy || !state || state.phase !== 'player') return;
  busy = true;
  state.phase = 'busy';
  state.selectedCard = -1;
  ui.hint = 'Your line strikes!';
  render();
  await sleep(360);
  await resolveCombat('player');
  if (state.winner) { busy = false; finishDuel(); return; }

  // The rival's turn: draw, play by AI judgement, then strike back.
  state.speech = state.rival.taunt;
  ui.hint = `${state.rival.name} is thinking…`;
  const drawEvents = [];
  beginTurn(state, 'enemy', drawEvents);
  await showEvents(drawEvents, 420);
  if (state.winner) { busy = false; finishDuel(); return; }
  for (;;) {
    const events = [];
    if (!aiPlayOneCard(state, events)) break;
    await showEvents(events, 640);
    if (state.winner) { busy = false; finishDuel(); return; }
  }
  ui.hint = `${state.rival.name}'s line strikes!`;
  render();
  await sleep(320);
  await resolveCombat('enemy');
  if (state.winner) { busy = false; finishDuel(); return; }

  state.turn += 1;
  const turnEvents = [];
  beginTurn(state, 'player', turnEvents);
  state.intent = computeIntent(state);
  state.phase = 'player';
  ui.hint = '';
  sounds.turn();
  await showEvents(turnEvents, 300);
  busy = false;
  render();
}

function selectCard(index) {
  if (!state || state.phase !== 'player' || busy) return;
  const cardId = state.player.hand[index];
  if (!cardId) return;
  const card = CARD_BY_ID[cardId];
  if (card.cost > state.player.energy) {
    ui.hint = `${card.name} needs ${card.cost} energy — you have ${state.player.energy}.`;
    sounds.error();
    render();
    return;
  }
  state.selectedCard = state.selectedCard === index ? -1 : index;
  ui.hint = '';
  sounds.select();
  render();
}

async function handleCommand(action, data) {
  unlockAudio();
  switch (action) {
    case 'select-rival':
      ui.selectedRival = Number(data.rival);
      sounds.select();
      render();
      break;
    case 'cycle-difficulty':
      ui.difficulty = (ui.difficulty + 1) % 3;
      sounds.select();
      render();
      break;
    case 'start-campaign':
      startDuel('campaign', ui.selectedRival);
      break;
    case 'start-quick':
      startDuel('quick', ui.selectedRival, ui.difficulty);
      break;
    case 'start-endless':
      startDuel('endless', 0, 1, 0);
      break;
    case 'select-card':
      selectCard(Number(data.index));
      break;
    case 'choose-lane': {
      const lane = Number(data.lane);
      ui.keyboardLane = lane;
      if (state && state.phase === 'player' && state.selectedCard >= 0 && !busy) {
        busy = true;
        await playerPlayCard(state.selectedCard, lane);
        busy = false;
      } else render();
      break;
    }
    case 'confirm':
      if (state && state.phase === 'player' && state.selectedCard >= 0 && !busy) {
        busy = true;
        await playerPlayCard(state.selectedCard, ui.keyboardLane);
        busy = false;
      }
      break;
    case 'lane-left':
      ui.keyboardLane = Math.max(0, ui.keyboardLane - 1);
      if (ui.screen === 'duel') render();
      break;
    case 'lane-right':
      ui.keyboardLane = Math.min(2, ui.keyboardLane + 1);
      if (ui.screen === 'duel') render();
      break;
    case 'end-turn':
      if (ui.screen === 'duel' && !ui.overlay) await endTurnSequence();
      break;
    case 'mulligan':
      if (state && state.phase === 'mulligan' && !state.mulliganUsed) {
        state.mulliganUsed = true;
        state.player.deck.push(...state.player.hand);
        state.player.hand = [];
        state.player.deck = state.rng.shuffle(state.player.deck);
        const events = [];
        for (let i = 0; i < 5; i++) state.player.hand.push(state.player.deck.pop());
        pushLog(state, 'You mulligan for a fresh opening hand.');
        sounds.deal();
        render();
      }
      break;
    case 'begin-duel':
      if (state && state.phase === 'mulligan') {
        state.phase = 'player';
        state.intent = computeIntent(state);
        ui.hint = 'Play a glowing card into a lane, then End Turn to strike.';
        sounds.turn();
        render();
      }
      break;
    case 'help':
      ui.overlay = 'help';
      render();
      break;
    case 'pause':
      if (ui.screen === 'duel') { ui.overlay = 'pause'; render(); }
      break;
    case 'close-overlay':
      ui.overlay = null;
      render();
      break;
    case 'escape':
      if (ui.overlay) { ui.overlay = null; render(); }
      else if (state) { state.selectedCard = -1; render(); }
      break;
    case 'mute':
      setMuted(!isMuted());
      render();
      break;
    case 'concede':
      if (state && !state.winner && !busy) {
        concede(state);
        finishDuel();
      }
      break;
    case 'restart':
      ui.overlay = null;
      startDuel(state.mode, ui.rivalIndex, state.difficulty, state.streak);
      break;
    case 'next-rival':
      startDuel('campaign', Math.min(RIVALS.length - 1, ui.rivalIndex + 1));
      break;
    case 'next-endless': {
      const streak = state.streak + 1;
      startDuel('endless', streak % RIVALS.length, 1, streak);
      break;
    }
    case 'to-title':
      ui.overlay = null;
      ui.screen = 'title';
      render();
      break;
  }
}

attachClicks(screenElement, handleCommand);
attachKeyboard(handleCommand);
window.addEventListener('pointerdown', unlockAudio, { once: true });

// ---- screenshot scenes: real states staged through the engine ----
function stageCoverScene() {
  startDuel('campaign', 4);
  state.phase = 'player';
  state.turn = 7;
  state.player.life = 14;
  state.enemy.life = 11;
  state.player.energy = 6;
  state.player.maxEnergy = 8;
  state.enemy.energy = 2;
  state.enemy.maxEnergy = 8;
  state.player.hand = ['phoenix-herald', 'ignite', 'grove-druid', 'rune-smith', 'shatter', 'spark-imp'];
  state.enemy.hand = ['ignite', 'ember-knight', 'second-wind', 'thorn-lash', 'magma-brute'];
  state.player.deck = state.player.deck.slice(0, 13);
  state.enemy.deck = state.enemy.deck.slice(0, 11);
  state.player.discard = ['thorn-sprout', 'mist-archer', 'second-wind'];
  state.enemy.discard = ['spark-imp', 'cinder-hound'];
  placeCreature(state, 'enemy', 'flame-acolyte', 0, { hp: 2 });
  placeCreature(state, 'enemy', 'wave-serpent', 1);
  placeCreature(state, 'enemy', 'magma-brute', 2, { hp: 4 });
  placeCreature(state, 'player', 'cinder-hound', 0);
  placeCreature(state, 'player', 'coral-guardian', 1, { hp: 4 });
  placeCreature(state, 'player', 'elder-treant', 2, { hp: 7 });
  state.speech = state.rival.taunt;
  state.log = [
    'Vesper plays Magma Brute (5).',
    'Magma Brute strikes you for 6.',
    'You play Elder Treant (6).',
    'Wave Serpent hits Coral Guardian for 5.',
    'Coral Guardian holds the middle lane.',
  ];
  state.stats = { played: 9, spells: 2, kills: 4, lost: 3, damageDealt: 15, damageTaken: 6 };
  state.selectedCard = 1; // Ignite, lanes glowing
  ui.keyboardLane = 2;
  state.intent = computeIntent(state);
  ui.hint = 'Choose a glowing lane for Ignite — blast the Brute, or go for the hero?';
  render();
}

function stageTitleScene() {
  ui.progress = { unlocked: 4, stars: [3, 3, 2, 0, 0], endlessBest: 4, wins: 7 };
  ui.selectedRival = 3;
  ui.screen = 'title';
  render();
}

function stageWinScene() {
  startDuel('campaign', 4);
  state.phase = 'player';
  state.turn = 9;
  state.player.life = 13;
  state.enemy.life = 4;
  placeCreature(state, 'player', 'magma-brute', 1);
  state.stats = { played: 14, spells: 3, kills: 7, lost: 4, damageDealt: 26, damageTaken: 7 };
  const events = [];
  attackWith(state, 'player', 1, events); // the lethal strike, through the rules
  finishDuel();
}

function stageLossScene() {
  startDuel('campaign', 4);
  state.phase = 'busy';
  state.turn = 8;
  state.player.life = 5;
  state.enemy.life = 16;
  placeCreature(state, 'enemy', 'mountain-titan', 0);
  state.stats = { played: 11, spells: 2, kills: 3, lost: 6, damageDealt: 10, damageTaken: 15 };
  const events = [];
  attackWith(state, 'enemy', 0, events); // the titan finishes it
  finishDuel();
}

const scene = params.get('scene');
if (scene === 'cover') stageCoverScene();
else if (scene === 'title') stageTitleScene();
else if (scene === 'win') stageWinScene();
else if (scene === 'loss') stageLossScene();
else render();

// A small handle for automated play-tests (and curious consoles).
window.Emberfall = {
  get state() { return state; },
  get ui() { return ui; },
  get busy() { return busy; },
  command: handleCommand,
  canPlay,
};
