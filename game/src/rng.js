// rng.js — seeded pseudo-random numbers for Emberfall Duels.
//
// Every shuffle and AI tie-break draws from one seeded generator so a duel can
// be replayed exactly from its seed (the screenshot scenes and the play-tests
// rely on that). The generator is a small xorshift32: fast, dependency-free,
// and good enough for shuffling a 30-card deck.

export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  // Warm the state up so nearby seeds (1, 2, 3…) diverge immediately.
  for (let i = 0; i < 8; i++) state = xorshift(state);
  return {
    nextFloat() {
      state = xorshift(state);
      return (state >>> 0) / 4294967296;
    },
    nextInt(maxExclusive) {
      return Math.floor(this.nextFloat() * maxExclusive);
    },
    pick(items) {
      return items[this.nextInt(items.length)];
    },
    shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = this.nextInt(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function xorshift(value) {
  let x = value >>> 0;
  x ^= (x << 13) >>> 0;
  x ^= x >>> 17;
  x ^= (x << 5) >>> 0;
  return x >>> 0;
}

// Turn any seed text from the URL (?seed=ember) into a 32-bit number.
export function seedFromText(text, fallback) {
  if (text === null || text === undefined || text === '') return fallback;
  const numeric = Number(text);
  if (Number.isFinite(numeric)) return numeric >>> 0;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
