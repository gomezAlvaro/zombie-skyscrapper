import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playout } from '../tools/bot.js';
const Z = globalThis.ZS, { T, at, ROOF } = Z;

// Planta vacía para probar una regla aislada.
function arena() {
  const s = Z.newGame(1);
  s.tiles = s.tiles.map((_, i) => { const x = i % Z.W, y = (i - x) / Z.W; return x && y && x < Z.W - 1 && y < Z.H - 1 ? T.FLOOR : T.WALL; });
  Object.assign(s, { zombies: [], items: [], bars: {} });
  Object.assign(s.player, { x: 10, y: 10 });
  Z.act(s, { type: 'wait' });
  return s;
}
const put = (s, type, x, y, extra = {}) => { const z = { id: s.nextId++, type, x, y, hp: 10, max: 10, energy: 0, target: null, ...extra }; s.zombies.push(z); return z; };

test('todas las plantas son transitables y la salida (y la tarjeta) alcanzable', () => {
  for (let seed = 1; seed <= 60; seed++) for (let f = 0; f <= ROOF; f++) {
    const s = Z.newGame(seed);
    Z.enterFloor(s, f);
    const d = Z.bfs(s, s.player.x, s.player.y);
    const goal = s.tiles.indexOf(f === ROOF ? T.PAD : T.UP);
    assert.ok(goal >= 0 && d[goal] > 0, `semilla ${seed}, planta ${f}`);
    s.tiles.forEach((t, i) => assert.ok(!Z.passable(t) || d[i] >= 0, `zona aislada: semilla ${seed}, planta ${f}`));
    if (f === Z.BOSS_FLOOR) assert.ok(s.needCard && s.zombies.some((z) => z.type === 'director'));
    else if (s.needCard) assert.ok(s.items.some((i) => i.kind === 'card' && d[at(i.x, i.y)] > 0));
  }
});

test('la misma semilla produce la misma partida', () => {
  assert.deepEqual(playout(7, 400), playout(7, 400));
});

test('guardar y cargar no altera la partida', () => {
  const a = playout(3, 200), b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 20; i++) { Z.act(a, { type: 'wait' }); Z.act(b, { type: 'wait' }); }
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
});

test('invariantes durante partidas completas', () => {
  for (let seed = 100; seed < 105; seed++) for (const cls of Object.keys(Z.CLASSES)) playout(seed, 8000, (s) => {
    const p = s.player;
    assert.ok(p.hp >= 0 && p.hp <= p.max && p.infection >= 0 && p.infection <= 100);
    assert.ok(p.bullets >= 0 && p.shells >= 0 && p.medkit >= 0);
    const cells = new Set([at(p.x, p.y)]);
    for (const z of s.zombies) {
      assert.ok(Z.passable(s.tiles[at(z.x, z.y)]) && z.hp > 0);
      assert.ok(!cells.has(at(z.x, z.y)), 'dos criaturas en la misma casilla');
      cells.add(at(z.x, z.y));
    }
  }, cls);
});

test('el disparo atrae a zombies que no te ven; el silenciador reduce el alcance', () => {
  for (const [silencer, heard] of [[0, true], [1, false]]) {
    const s = arena();
    if (silencer) s.player.perks.silencer = 1;
    put(s, 'walker', 13, 10, { hp: 99 });
    const far = put(s, 'walker', 22, 10, { energy: -999 });
    assert.ok(Z.act(s, { type: 'shoot' }));
    assert.equal(!!far.target, heard);
  }
});

test('acciones imposibles no gastan turno ni recursos', () => {
  const s = arena(), turn = s.turn;
  s.player.cure = 1;
  for (const type of ['shoot', 'molotov', 'heal', 'cure', 'climb', 'swap', 'constructor']) assert.equal(Z.act(s, { type }), false, type);
  assert.equal(s.turn, turn);
  assert.equal(s.player.medkit, 1);
  assert.equal(s.player.cure, 1);
});

test('la escalera con tarjeta solo se abre al tenerla', () => {
  const s = arena();
  s.tiles[at(10, 10)] = T.UP; s.needCard = true;
  Z.act(s, { type: 'climb' });
  assert.equal(s.phase, 'play');
  s.player.card = true;
  Z.act(s, { type: 'climb' });
  assert.equal(s.phase, 'perk');
  assert.equal(new Set(s.perkChoices).size, 3);
  assert.ok(Z.choosePerk(s, 1));
  assert.equal(s.floor, 1);
});

test('azotea: bengala, espera y rescate', () => {
  const s = Z.newGame(5);
  Z.enterFloor(s, ROOF);
  Object.assign(s.player, { x: 35, y: 14, hp: 9999, max: 9999 });
  s.zombies = [];
  Z.act(s, { type: 'move', dx: 1, dy: 0 });
  assert.equal(s.heli.state, 'coming');
  let boss = false;
  for (let i = 0; i < 40 && s.phase === 'play'; i++) {
    s.player.infection = 0;
    Z.act(s, { type: 'wait' });
    boss ||= s.zombies.some((z) => z.type === 'colossus');
  }
  assert.equal(s.phase, 'won');
  assert.ok(boss, 'aparece el coloso');
  assert.ok(Z.score(s) > 1000);
});

test('los aparatos se usan una vez al chocar con ellos y nadie los pisa', () => {
  const s = arena(), i = at(11, 10), push = () => Z.act(s, { type: 'move', dx: 1, dy: 0 });
  s.tiles[i] = T.VENDING;
  assert.equal(push(), false, 'con la vida llena no se gasta');
  s.player.hp = 10;
  const far = put(s, 'walker', 17, 10, { energy: -9999 });
  assert.equal(push(), true);
  assert.equal(s.player.hp, 20);
  assert.ok(far.target, 'hace ruido');
  assert.equal(push(), false);
  assert.equal(s.player.x, 10);
  s.zombies = [];
  s.tiles[i] = T.CAMERAS; s.used = {};
  push();
  assert.ok(s.seen.every(Boolean));
});

test('el generador devuelve la luz en un apagón', () => {
  const s = arena();
  s.theme = 'blackout'; s.tiles[at(11, 10)] = T.GENERATOR;
  Z.act(s, { type: 'wait' });
  const before = s.vis.filter(Boolean).length;
  Z.act(s, { type: 'move', dx: 1, dy: 0 });
  assert.ok(s.vis.filter(Boolean).length > before * 2);
});

test('el durmiente no se puede fijar como blanco hasta que se levanta', () => {
  const s = arena(), z = put(s, 'lurker', 14, 10, { dormant: true });
  assert.equal(Z.visibleZombies(s).length, 0);
  for (let i = 0; i < 3; i++) Z.act(s, { type: 'move', dx: 1, dy: 0 });
  Z.act(s, { type: 'wait' });
  assert.equal(z.dormant, false);
  assert.equal(Z.visibleZombies(s).length, 1);
});

test('el despertador atrae a la horda hacia donde se dejó', () => {
  const s = arena(), z = put(s, 'walker', 24, 10, { energy: -99999 });
  s.player.lure = 1;
  assert.ok(Z.act(s, { type: 'lure' }));
  for (let i = 0; i < 2; i++) Z.act(s, { type: 'wait' });
  assert.equal(z.target, null);
  for (let i = 0; i < 2; i++) Z.act(s, { type: 'wait' });
  assert.deepEqual(z.target, { x: 10, y: 10 });
  for (let i = 0; i < 10; i++) Z.act(s, { type: 'wait' });
  assert.equal(s.lures.length, 0);
});

test('armas nuevas: fusil gasta dos balas, la katana barre, la ballesta atraviesa blindaje', () => {
  const s = arena(), p = s.player;
  Object.assign(p, { guns: ['rifle'], gun: 'rifle', bullets: 3 });
  put(s, 'walker', 13, 10, { hp: 999, energy: -99999 });
  assert.ok(Z.act(s, { type: 'shoot' }));
  assert.equal(p.bullets, 1);
  assert.equal(Z.act(s, { type: 'shoot' }), false);
  s.zombies = [];
  p.melee = 'katana';
  const pair = [put(s, 'walker', 11, 10, { hp: 99, energy: -9999 }), put(s, 'walker', 9, 10, { hp: 99, energy: -9999 })];
  Z.act(s, { type: 'move', dx: 1, dy: 0 });
  assert.ok(pair.every((z) => z.hp < 99));
  for (const [gun, min, max] of [['pistol', 3, 5], ['crossbow', 7, 11]]) {
    s.zombies = [];
    Object.assign(p, { guns: [gun], gun, bullets: 99, bolts: 99 });
    const z = put(s, 'riot', 12, 10, { hp: 999, energy: -99999 });
    while (z.hp === 999) Z.act(s, { type: 'shoot' });
    assert.ok(999 - z.hp >= min && 999 - z.hp <= max, gun);
  }
});

test('acciones al azar con cada personaje no rompen nada', () => {
  const types = ['move', 'move', 'move', 'move', 'move', 'door', 'door', 'shoot', 'molotov', 'lure', 'heal', 'cure', 'swap', 'wait', 'climb'];
  let seed = 9;
  const r = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (const cls of Object.keys(Z.CLASSES)) for (let g = 0; g < 10; g++) {
    const s = Z.newGame(g, cls), p = s.player;
    Z.enterFloor(s, 1 + (g % 8));
    Object.assign(p, { hp: 500, max: 500, planks: 20, lure: 5, molotov: 5 });
    for (let i = 0; i < 400 && ['play', 'perk', 'reward'].includes(s.phase); i++) {
      if (s.phase !== 'play') { Z.choosePerk(s, r(3)); continue; }
      const step = r(2) ? Z.exploreStep(s) : null;
      Z.act(s, { type: types[r(types.length)], dx: r(3) - 1, dy: r(3) - 1, ...step });
      assert.ok([p.hp, p.bullets, p.bolts, p.shells, p.planks, p.infection].every((n) => Number.isFinite(n) && n >= 0));
      const cells = [p, ...s.zombies].map((c) => at(c.x, c.y));
      assert.equal(new Set(cells).size, cells.length);
      assert.ok(cells.every((c) => Z.passable(s.tiles[c])));
      s.tiles.forEach((t, k) => assert.equal(t === T.BARRED, s.bars[k] > 0));
      if (s.floor > Z.ROOF) break;
    }
  }
});

test('puertas: cerrar, atrancar, aguantar golpes y recuperar las tablas', () => {
  const s = arena(), p = s.player, i = at(11, 10);
  for (let y = 1; y < Z.H - 1; y++) s.tiles[at(11, y)] = T.WALL;
  s.tiles[i] = T.OPEN; p.planks = 1;
  const door = () => Z.act(s, { type: 'door' });
  assert.ok(door()); assert.equal(s.tiles[i], T.DOOR);
  assert.ok(door()); assert.equal(s.tiles[i], T.BARRED); assert.equal(p.planks, 0);
  assert.equal(s.vis[at(13, 10)], 0, 'no se ve a través');
  Z.act(s, { type: 'move', dx: 1, dy: 0 });
  assert.equal(s.tiles[i], T.DOOR); assert.equal(p.planks, 1);
  door();
  put(s, 'walker', 12, 10, { target: { x: 10, y: 10 } });
  let turns = 0;
  while (s.tiles[i] === T.BARRED && turns < 100) { s.zombies[0].target = { x: 10, y: 10 }; Z.act(s, { type: 'wait' }); turns++; }
  assert.ok(turns >= 8 && turns < 60, `aguanta ${turns} turnos`);
});

test('el director avisa, embiste, se aturde contra la pared y da botín', () => {
  const s = arena(), p = s.player;
  const z = put(s, 'director', 14, 10, { hp: 40, max: 40, energy: 0 });
  while (!z.charge) { Object.assign(z, { x: 14, y: 10, energy: 20 }); p.hp = p.max; Z.act(s, { type: 'wait' }); }
  assert.deepEqual(z.charge, { dx: -1, dy: 0 });
  s.tiles[at(8, 10)] = T.WALL;
  z.energy = 20;
  Z.act(s, { type: 'move', dx: 0, dy: 1 });
  assert.equal(p.hp, p.max, 'esquivado');
  assert.equal(z.x, 9); assert.equal(z.stun, 3);
  z.energy = -999; z.hp = 5;
  Z.act(s, { type: 'move', dx: -1, dy: -1 });
  while (s.phase === 'play') Z.act(s, { type: 'move', dx: z.x - p.x, dy: z.y - p.y });
  assert.equal(s.phase, 'reward'); assert.ok(p.card);
  const bullets = p.bullets;
  assert.ok(Z.choosePerk(s, s.perkChoices.indexOf('arsenal')));
  assert.equal(s.phase, 'play'); assert.equal(p.bullets, bullets + 20); assert.equal(p.gun, 'rifle');
});

test('personajes: el bombero no dispara y el conserje ve la escalera', () => {
  const fire = Z.newGame(3, 'fire'), before = fire.turn;
  put(fire, 'walker', fire.player.x + 1, fire.player.y);
  assert.equal(Z.act(fire, { type: 'shoot' }), false);
  assert.equal(fire.turn, before);
  const jan = Z.newGame(3, 'janitor');
  assert.ok(jan.seen[jan.tiles.indexOf(T.UP)]);
  assert.ok(Z.newGame(3, 'janitor').player !== jan.player);
});

test('la horda avisa, sube si te entretienes y deja en paz a quien va rápido', () => {
  const s = Z.newGame(8);
  const calm = () => { s.zombies = []; s.player.hp = s.player.max; Z.act(s, { type: 'wait' }); };
  const start = s.tiles.indexOf(T.DOWN);
  s.tiles[start] = T.FLOOR; s.tiles[s.tiles.indexOf(T.UP)] = T.DOWN; // entrada lejos del jugador
  for (let i = 0; i < Z.HORDE_AFTER - 1; i++) calm();
  assert.equal(s.zombies.length, 0);
  assert.ok(s.log.some((l) => l.text.startsWith('Se oyen pasos')));
  calm();
  assert.equal(s.zombies.length, 1);
  assert.ok(s.zombies[0].target);
});
