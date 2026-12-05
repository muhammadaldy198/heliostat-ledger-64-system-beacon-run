// random.js — seeded randomness and name forging. The same seed always
// builds the same 64-system ledger, so screenshot modes are deterministic.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

const ONSETS = ['Vel', 'Ost', 'Mar', 'Kel', 'Thren', 'Is', 'Aur', 'Bel', 'Cor', 'Fen',
  'Gal', 'Hes', 'Ilm', 'Jor', 'Kas', 'Lor', 'Mir', 'Nol', 'Or', 'Pel',
  'Quel', 'Ras', 'Sel', 'Tor', 'Ul', 'Var', 'Wen', 'Yar', 'Zel', 'An'];
const CODAS = ['ara', 'ion', 'eth', 'ora', 'is', 'une', 'ath', 'or', 'ia', 'ek',
  'ova', 'an', 'ir', 'essa', 'um', 'ai', 'oth', 'en', 'ur', 'is'];
const EPITHETS = ['Prime', 'Minor', 'the Patient', 'the Loud', 'Verge', 'Hollow',
  'the Ninth', 'Reach', 'the Kind', 'Anchor'];

export function forgeName(rng, used) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const base = rng.pick(ONSETS) + rng.pick(CODAS);
    const name = rng.chance(0.28) ? `${base} ${rng.pick(EPITHETS)}` : base;
    if (!used.has(name)) { used.add(name); return name; }
  }
  const fallback = `Ledger-${used.size + 1}`;
  used.add(fallback);
  return fallback;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;
