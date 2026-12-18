// fx.js — floating damage numbers, screen shake and the victory confetti.
//
// Effects are plain DOM nodes on an overlay layer that never intercepts
// clicks. Damage numbers rise from the card or hero they hit, big hits shake
// the whole table, and a win rains ember-coloured confetti from the top.

let layer = null;
let stage = null;

export function initFx(stageElement) {
  stage = stageElement;
  layer = document.createElement('div');
  layer.className = 'fx-layer';
  stage.appendChild(layer);
}

export function floatText(x, y, text, className) {
  if (!layer) return;
  const node = document.createElement('div');
  node.className = `floater ${className}`;
  node.textContent = text;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  layer.appendChild(node);
  setTimeout(() => node.remove(), 1150);
}

// Float a number over a board element (a creature slot or a hero panel).
export function floatOver(element, text, className) {
  if (!element || !stage) return;
  const stageRect = stage.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const scale = stageRect.width / 1280 || 1;
  const x = (rect.left - stageRect.left) / scale + rect.width / scale / 2;
  const y = (rect.top - stageRect.top) / scale + 6;
  floatText(x, y, text, className);
}

export function shakeTable(big) {
  if (!stage) return;
  stage.classList.remove('shake-small', 'shake-big');
  void stage.offsetWidth; // restart the animation
  stage.classList.add(big ? 'shake-big' : 'shake-small');
  setTimeout(() => stage.classList.remove('shake-small', 'shake-big'), 480);
}

const CONFETTI_COLORS = ['#ff5a3c', '#ffb52e', '#2fb7ff', '#4ade6a', '#f6d7ff', '#ffe9b8'];

export function confettiRain(count = 130) {
  if (!layer) return;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti';
    piece.style.left = `${Math.random() * 1280}px`;
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.animationDelay = `${Math.random() * 0.9}s`;
    piece.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    if (i % 3 === 0) piece.style.borderRadius = '50%';
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 5200);
  }
}

export function emberBurst(x, y, color) {
  if (!layer) return;
  for (let i = 0; i < 14; i++) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.background = color;
    const angle = (i / 14) * Math.PI * 2;
    const distance = 34 + Math.random() * 46;
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance - 18}px`);
    layer.appendChild(spark);
    setTimeout(() => spark.remove(), 720);
  }
}
