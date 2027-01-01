import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playout } from '../tools/bot.js';
const Z = globalThis.ZS, { T, at, ROOF } = Z;

// Planta vacía para probar una regla aislada.
function arena() {
  const s = Z.newGame(1);
  s.tiles = s.tiles.map((_, i) => { const x = i % Z.W, y = (i - x) / Z.W; return x && y && x < Z.W - 1 && y < Z.H - 1 ? T.FLOOR : T.WALL; });
  Object.assign(s, { zombies: [], items: [] });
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
    if (s.needCard) assert.ok(s.items.some((i) => i.kind === 'card' && d[at(i.x, i.y)] > 0));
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
  for (let seed = 100; seed < 115; seed++) playout(seed, 8000, (s) => {
    const p = s.player;
    assert.ok(p.hp >= 0 && p.hp <= p.max && p.infection >= 0 && p.infection <= 100);
    assert.ok(p.bullets >= 0 && p.shells >= 0 && p.medkit >= 0);
    const cells = new Set([at(p.x, p.y)]);
    for (const z of s.zombies) {
      assert.ok(Z.passable(s.tiles[at(z.x, z.y)]) && z.hp > 0);
      assert.ok(!cells.has(at(z.x, z.y)), 'dos criaturas en la misma casilla');
      cells.add(at(z.x, z.y));
    }
  });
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
