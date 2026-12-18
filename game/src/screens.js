// screens.js — title, help, pause and the win / loss verdicts.
//
// The title screen is the whole front door: three modes (Campaign ladder of
// five rivals, Quick Duel at a chosen difficulty, Endless streak), the rival
// ladder with earned stars, a how-to-play panel with the suit legend, and a
// fan of real cards. The end screens show stars, the duel's numbers, what
// beat you (or what you won), and the next step.

import { CARD_BY_ID, SUITS } from './cards.js';
import { portraitSvg, suitBadge } from './art.js';
import { handCardHtml } from './render.js';
import { RIVALS } from './rivals.js';
import { isMuted } from './audio.js';

const DIFFICULTY_NAMES = ['Gentle', 'Sharp', 'Ruthless'];

function starRow(earned) {
  let row = '';
  for (let i = 0; i < 3; i++) row += i < earned ? '★' : '<span class="dim">★</span>';
  return row;
}

export function titleHtml(ui) {
  const { progress, selectedRival, difficulty } = ui;
  const ladder = RIVALS.map((rival, index) => {
    const unlocked = index < progress.unlocked;
    const stars = progress.stars[index] || 0;
    return `<button class="rival-chip ${index === selectedRival ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
        data-action="select-rival" data-rival="${index}" ${unlocked ? '' : 'disabled'}
        title="${unlocked ? `${rival.name}, ${rival.title} — ${rival.life} life` : 'Beat the previous rival to unlock'}">
      ${portraitSvg(rival.face, 72)}
      <span class="rival-name">${unlocked ? rival.name : '???'}</span>
      <span class="rival-title">${unlocked ? rival.title : 'locked'}</span>
      <span class="stars">${unlocked ? starRow(stars) : '🔒'}</span>
    </button>`;
  }).join('');

  const fan = ['phoenix-herald', 'abyss-leviathan', 'elder-treant', 'mountain-titan']
    .map((id) => handCardHtml(CARD_BY_ID[id], { playable: true })).join('');
  const legend = Object.entries(SUITS).map(([key, suit]) =>
    `<div>${suitBadge(key, 30)}<span style="color:${suit.color}">${suit.name} ${suit.shape}</span></div>`).join('');
  const totalStars = progress.stars.reduce((sum, s) => sum + (s || 0), 0);

  return `<div class="title-screen">
    <section class="title-left">
      <h1 class="game-logo">EMBER<span class="fall">FALL</span><br>DUELS</h1>
      <p class="tagline">A lane card battler at dusk. Three lanes, four suits,
        one rival whose <b>intent you can read</b> — counter it, or fall.</p>
      <div class="mode-row">
        <button class="mode-card" data-action="start-campaign">
          <h2>⚔ Campaign</h2>
          <p>Climb the ladder of five duelists, from Pip the Sprout to Vesper,
             the Emberfall Queen. Earn up to 3 stars per rival.</p>
          <div class="mode-cta">Duel ${RIVALS[selectedRival].name} →</div>
        </button>
        <button class="mode-card" data-action="start-quick">
          <h2>➤ Quick Duel</h2>
          <p>One duel, right now, against a rival of your chosen sharpness.
             Tap the difficulty to change it.</p>
          <div class="mode-cta" data-action="cycle-difficulty">Difficulty: ${DIFFICULTY_NAMES[difficulty]} ↻</div>
        </button>
        <button class="mode-card" data-action="start-endless">
          <h2>∞ Endless</h2>
          <p>Win and the next rival stands stronger — more life, more energy.
             How long can your streak burn? Best: ${progress.endlessBest}</p>
          <div class="mode-cta">Start the streak →</div>
        </button>
      </div>
      <div class="ladder-title">Campaign ladder · ${totalStars} / 15 stars · ${progress.wins} wins</div>
      <div class="ladder-row">${ladder}</div>
      <p class="title-footer"><b>28 cards</b> · 4 suits · 5 rivals · 3 modes —
        plays fully offline, mouse + keyboard, progress saved on this device.</p>
    </section>
    <aside class="title-side">
      <div class="title-fan">${fan}</div>
      <div class="howto panel">
        <h3>How to duel</h3>
        <ul>
          <li>Play creatures and spells into <b>3 lanes</b>, paying energy. Energy grows every round.</li>
          <li><b>End your turn</b> and your ready creatures strike: the foe opposite, else the rival hero.</li>
          <li><b>Guard</b> must be struck first. <b>Swift</b> strikes at once. <b>Drain</b> heals you.</li>
          <li>Two creatures of one suit <b>resonate</b>: +1 attack each. Mix suits or commit?</li>
          <li>Read the rival's <b>intent banner</b> — it never lies.</li>
        </ul>
        <div class="suit-legend">${legend}</div>
        <p class="keys-line"><kbd>1</kbd>–<kbd>8</kbd> pick card · <kbd>←</kbd><kbd>→</kbd> lane ·
          <kbd>Enter</kbd> play · <kbd>E</kbd> end turn · <kbd>H</kbd> help · <kbd>P</kbd> pause · <kbd>M</kbd> mute</p>
        <div class="overlay-actions" style="margin-top:14px">
          <button class="btn btn-small" data-action="help">? Full rules</button>
          <button class="btn btn-small" data-action="mute">${isMuted() ? '♪ Unmute' : '♪ Mute'}</button>
        </div>
      </div>
    </aside>
  </div>`;
}

export function helpHtml() {
  return `<div class="overlay"><div class="overlay-card panel">
    <h2>How Emberfall Duels works</h2>
    <ul>
      <li><b>The table:</b> three lanes. Your creatures stand in the near row, the rival's in the far row. Each hero starts with 20 life (rivals vary).</li>
      <li><b>Your turn:</b> energy refills and its cap grows by 1 each round (3 → 8). Draw a card, then play any cards you can afford: creatures into empty lanes, spells aimed at a lane.</li>
      <li><b>Combat:</b> press End Turn and every ready creature attacks, lane by lane. It strikes the creature opposite it — which fights back — or the rival hero if that lane is empty. A <b>Guard</b> anywhere on the far side intercepts every attack first.</li>
      <li><b>Keywords:</b> <b>Swift</b> attacks the moment it is played. <b>Drain</b> heals your hero for damage dealt. <b>Blast N</b> deals N damage in its lane when played. <b>Insight</b> draws. <b>Bloom</b> heals. <b>Forge</b> buffs your whole line. Frozen creatures skip one strike.</li>
      <li><b>Resonance:</b> two or more of your creatures sharing a suit each gain +1 attack — committing to a suit hits harder, spreading suits covers more answers.</li>
      <li><b>Intent:</b> the banner under the rival's hand telegraphs their next move from their real hand and board. Hold your blast for their Guard; race their lethal.</li>
      <li><b>Modes:</b> Campaign is a five-rival ladder with stars. Quick Duel picks a difficulty. Endless raises the rival's life and energy every win.</li>
      <li><b>Controls:</b> click a card then a glowing lane, or keys 1–8, ←/→, Enter. E ends the turn, H help, P pause, M mute.</li>
    </ul>
    <div class="overlay-actions"><button class="btn btn-primary" data-action="close-overlay">Back to the table</button></div>
  </div></div>`;
}

export function pauseHtml() {
  return `<div class="overlay"><div class="overlay-card panel" style="width:480px;text-align:center">
    <h2>Paused</h2>
    <p>The embers hold their breath.</p>
    <div class="overlay-actions" style="justify-content:center">
      <button class="btn btn-primary" data-action="close-overlay">Resume</button>
      <button class="btn" data-action="restart">↻ Restart duel</button>
      <button class="btn" data-action="to-title">Title screen</button>
    </div>
  </div></div>`;
}

export function endHtml(state, ui) {
  const rival = state.rival;
  const won = state.winner === 'player';
  const drew = state.winner === 'draw';
  const stats = state.stats;
  const word = won ? 'VICTORY' : drew ? 'DRAW' : 'DEFEAT';
  const quote = won ? rival.lose : rival.win;
  let reward = '';
  let actions = '';
  if (won && state.mode === 'campaign') {
    const next = RIVALS[ui.rivalIndex + 1];
    reward = `★ ${ui.starsEarned} star${ui.starsEarned > 1 ? 's' : ''} earned${next ? ` · ${next.name} unlocked` : ' · the ladder is yours!'}`;
    actions = `${next ? `<button class="btn btn-primary" data-action="next-rival">Next rival: ${next.name} ⚔</button>` : ''}
      <button class="btn" data-action="restart">↻ Duel again</button>
      <button class="btn" data-action="to-title">Title</button>`;
  } else if (won && state.mode === 'endless') {
    reward = `Streak ${state.streak + 1} · best ${ui.progress.endlessBest} · the next rival stands stronger`;
    actions = `<button class="btn btn-primary" data-action="next-endless">Next duel ∞</button>
      <button class="btn" data-action="to-title">Bank the streak</button>`;
  } else if (won) {
    reward = 'The table is yours. Another?';
    actions = `<button class="btn btn-primary" data-action="restart">↻ Duel again</button>
      <button class="btn" data-action="to-title">Title</button>`;
  } else {
    reward = drew ? 'Both heroes fell together.' : `What beat you: ${state.lastHitBy}.`;
    actions = `<button class="btn btn-primary" data-action="restart">↻ Retry duel</button>
      <button class="btn" data-action="to-title">Title</button>`;
  }
  return `<div class="end-screen"><div class="end-card panel">
    <div class="end-portrait">${portraitSvg(rival.face, 104)}</div>
    <div class="end-word ${won ? '' : 'defeat'}">${word}</div>
    ${won ? `<div class="end-stars">${starRow(ui.starsEarned)}</div>` : ''}
    <p class="end-quote">“${quote}” — ${rival.name}, ${rival.title}</p>
    <p class="end-reward">${reward}</p>
    <div class="end-stats">
      <div class="end-stat"><div class="num">${state.turn}</div><div class="lab">Rounds</div></div>
      <div class="end-stat"><div class="num">${stats.damageDealt}</div><div class="lab">Damage dealt</div></div>
      <div class="end-stat"><div class="num">${stats.kills}</div><div class="lab">Creatures felled</div></div>
      <div class="end-stat"><div class="num">${Math.max(0, state.player.life)}</div><div class="lab">Life left</div></div>
    </div>
    <div class="end-actions">${actions}</div>
  </div></div>`;
}
