// rivals.js — the five campaign duelists of Emberfall Duels.
//
// Each rival has a face (drawn procedurally from these colours and shapes), a
// deck that leans into their suits, a personality line for every beat of the
// duel, and rising life / AI sharpness. Campaign progress and stars live in
// localStorage; nothing here touches the network.

export const RIVALS = [
  {
    id: 'pip', name: 'Pip', title: 'the Sprout', life: 18, sharpness: 0,
    suits: ['thorn', 'ember'], face: { skin: '#ffd9a0', hair: '#4ade6a', accent: '#14532d', shape: 'leaf' },
    intro: 'First duel? I brought snacks and thorns.',
    taunt: 'My sprouts are braver than they look!',
    hurt: 'Ow. Okay, that one stung.',
    win: 'See? Small cards, big heart!',
    lose: 'You win! Teach me that trick sometime?',
  },
  {
    id: 'sable', name: 'Sable', title: 'the Cinder Fox', life: 20, sharpness: 1,
    suits: ['ember', 'thorn'], face: { skin: '#f2b183', hair: '#ff5a3c', accent: '#7c1d0e', shape: 'triangle' },
    intro: 'Blink and my whole hand is already burning.',
    taunt: 'Too slow. The fire waits for no one.',
    hurt: 'Tch. Lucky spark.',
    win: 'Ashes. That is all anyone leaves me.',
    lose: 'Outrun by my own fire. Fine. Fine!',
  },
  {
    id: 'maren', name: 'Maren', title: 'the Tidekeeper', life: 22, sharpness: 1,
    suits: ['tide', 'stone'], face: { skin: '#c9e7ff', hair: '#2fb7ff', accent: '#0b3d63', shape: 'drop' },
    intro: 'The tide always comes back. So do I.',
    taunt: 'You are fighting the whole ocean, dear.',
    hurt: 'A wave can be pushed. Once.',
    win: 'The deep keeps what it catches.',
    lose: 'Even the tide turns. Well played.',
  },
  {
    id: 'bram', name: 'Bram', title: 'the Quarry Wall', life: 24, sharpness: 2,
    suits: ['stone', 'thorn'], face: { skin: '#e8c39a', hair: '#ffb52e', accent: '#6b4305', shape: 'square' },
    intro: 'Hit the wall. The wall does not mind.',
    taunt: 'That tickled the mountain.',
    hurt: 'Hm. A crack. I will remember it.',
    win: 'Mountains do not move for duelists.',
    lose: 'The wall… bows. Good duel.',
  },
  {
    id: 'vesper', name: 'Vesper', title: 'the Emberfall Queen', life: 26, sharpness: 2,
    suits: ['ember', 'tide'], face: { skin: '#f6d7ff', hair: '#b26bff', accent: '#3b1163', shape: 'star' },
    intro: 'Every suit kneels at dusk. Begin.',
    taunt: 'The fall of embers is still a fall.',
    hurt: 'Impressive. Now watch the sky.',
    win: 'Dusk wins. It always has.',
    lose: 'Dawn, then. You have earned the crown.',
  },
];

const PROGRESS_KEY = 'emberfall-duels-progress-v1';

export function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlocked: Math.min(RIVALS.length, Math.max(1, parsed.unlocked || 1)),
        stars: Array.isArray(parsed.stars) ? parsed.stars.slice(0, RIVALS.length) : [],
        endlessBest: parsed.endlessBest || 0,
        wins: parsed.wins || 0,
      };
    }
  } catch { /* private mode etc. — progress just will not persist */ }
  return { unlocked: 1, stars: [], endlessBest: 0, wins: 0 };
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch { /* see loadProgress */ }
}

// Stars reward a clean win: 3 for finishing above half life, 2 above a
// quarter, 1 for any victory at all.
export function starsForWin(lifeLeft, maxLife) {
  if (lifeLeft > maxLife / 2) return 3;
  if (lifeLeft > maxLife / 4) return 2;
  return 1;
}
