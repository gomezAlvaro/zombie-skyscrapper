// Bot sencillo que juega con la misma información que un jugador. Sirve para probar y equilibrar.
import '../src/engine.js';
const { act, choosePerk, exploreStep, stepTo, visibleZombies, cheb, canShoot, usable, at, T, W, ROOF } = globalThis.ZS;

const ZS = globalThis.ZS;

export function botStep(s) {
  if (s.phase === 'perk' || s.phase === 'reward') return choosePerk(s, 0);
  const p = s.player;
  const boss = visibleZombies(s).find((z) => z.charge);
  if (boss && ZS.chargePath(s, boss).some((c) => c.x === p.x && c.y === p.y)) { // esquiva hacia un lado
    const { dx, dy } = boss.charge;
    for (const [mx, my] of [[-dy, dx], [dy, -dx]]) {
      if (ZS.passable(s.tiles[at(p.x + mx, p.y + my)]) && !ZS.zombieAt(s, p.x + mx, p.y + my)) return act(s, { type: 'move', dx: mx, dy: my });
    }
  }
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
  // Con la horda encima deja de saquear y va a la escalera, si ya sabe dónde está.
  const late = s.turn - s.arrived > ZS.HORDE_AFTER - 30 && (!s.needCard || p.card);
  const up = s.tiles.indexOf(T.UP);
  const flee = late && stepTo(s, up % W, Math.floor(up / W));
  if (late && tile === T.UP) return act(s, { type: 'climb' });
  const step = flee || exploreStep(s);
  if (step) return act(s, { type: 'move', ...step });
  if (tile === T.UP && s.needCard && !p.card) { // a por quien tiene la tarjeta
    const z = s.zombies.find((o) => o.type === 'director');
    const go = z && stepTo(s, z.x, z.y);
    return act(s, go ? { type: 'move', ...go } : { type: 'wait' });
  }
  if (tile === T.UP) return act(s, { type: 'climb' });
  return act(s, { type: 'wait' });
}

export function playout(seed, maxSteps = 8000, check = () => {}, cls = 'cop') {
  const s = globalThis.ZS.newGame(seed, cls);
  let n = 0;
  while (['play', 'perk', 'reward'].includes(s.phase) && n++ < maxSteps) { botStep(s); check(s); }
  return s;
}
