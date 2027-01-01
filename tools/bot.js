// Bot sencillo que juega con la misma información que un jugador. Sirve para probar y equilibrar.
import '../src/engine.js';
const { act, choosePerk, exploreStep, stepTo, visibleZombies, cheb, canShoot, usable, at, T, W, ROOF } = globalThis.ZS;

export function botStep(s) {
  if (s.phase === 'perk') return choosePerk(s, 0);
  const p = s.player;
  if (p.hp < p.max * 0.5 && p.medkit) return act(s, { type: 'heal' });
  if (p.infection > 45 && p.cure) return act(s, { type: 'cure' });
  const foes = visibleZombies(s).filter((z) => cheb(z, p) <= 8);
  if (foes.length) {
    const z = foes[0], d = cheb(z, p);
    if (foes.length >= 3 && p.molotov && d >= 3) return act(s, { type: 'molotov' });
    for (let i = 0; i < p.guns.length && !canShoot(s); i++) act(s, { type: 'swap' });
    const worth = foes.length > 1 || z.type !== 'walker' || p.hp < p.max * 0.5;
    if (canShoot(s) && d <= 6 && worth) return act(s, { type: 'shoot' });
    if (d <= 1) return act(s, { type: 'move', dx: z.x - p.x, dy: z.y - p.y });
    if (d <= 3) return act(s, { type: 'wait' });
  }
  const i = s.tiles.findIndex((t, k) => usable(t) && s.seen[k] && !s.used[k] && (t !== T.VENDING || p.hp < p.max - 9));
  const toUse = i >= 0 && !foes.length && stepTo(s, i % W, Math.floor(i / W));
  if (toUse) return act(s, { type: 'move', ...toUse });
  const tile = s.tiles[at(p.x, p.y)];
  if (s.floor === ROOF) {
    if (tile === T.PAD) return act(s, { type: 'wait' });
    const step = stepTo(s, 38, 14) || exploreStep(s);
    return act(s, step ? { type: 'move', ...step } : { type: 'wait' });
  }
  const step = exploreStep(s);
  if (step) return act(s, { type: 'move', ...step });
  if (tile === T.UP) return act(s, { type: 'climb' });
  return act(s, { type: 'wait' });
}

export function playout(seed, maxSteps = 8000, check = () => {}) {
  const s = globalThis.ZS.newGame(seed);
  let n = 0;
  while ((s.phase === 'play' || s.phase === 'perk') && n++ < maxSteps) { botStep(s); check(s); }
  return s;
}
