// Motor del juego: reglas puras, sin DOM. Expone globalThis.ZS.
// Todo el estado es un objeto plano serializable con JSON (así funciona el guardado).
(() => {
  'use strict';

  const W = 48, H = 28;
  const ROOF = 8; // plantas 0..7 son interiores; la 8 es la azotea
  const SAVE_VERSION = 3;
  const BOSS_FLOOR = 4;
  const HORDE_AFTER = 210, HORDE_EVERY = 14; // turnos en una planta antes de que suba la horda, y su ritmo

  const T = { FLOOR: 0, WALL: 1, DOOR: 2, OPEN: 3, DESK: 4, UP: 5, DOWN: 6, PAD: 7, VENDING: 8, CAMERAS: 9, GENERATOR: 10, SURVIVOR: 11, BARRED: 12 };

  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

  const ZOMBIES = {
    walker:   { name: 'caminante', hp: 9,  dmg: [2, 4],  speed: 65 },
    runner:   { name: 'corredor',  hp: 7,  dmg: [2, 3],  speed: 125 },
    fat:      { name: 'hinchado',  hp: 18, dmg: [3, 5],  speed: 50 },
    screamer: { name: 'gritón',    hp: 8,  dmg: [1, 3],  speed: 80 },
    spitter:  { name: 'escupidor', hp: 9,  dmg: [1, 3],  speed: 70 },
    riot:     { name: 'antidisturbios', hp: 16, dmg: [3, 5], speed: 60, armor: true },
    lurker:   { name: 'durmiente', hp: 9,  dmg: [3, 5],  speed: 100 },
    director: { name: 'director',  hp: 50, dmg: [3, 6],  speed: 80 },
    colossus: { name: 'coloso',    hp: 55, dmg: [6, 10], speed: 60 },
  };

  const MELEE = {
    fists:   { name: 'Puños',    dmg: [1, 4] },
    knife:   { name: 'Cuchillo', dmg: [3, 6] },
    bat:     { name: 'Bate',     dmg: [3, 7], stun: 0.35 },
    machete: { name: 'Machete',  dmg: [5, 8] },
    axe:     { name: 'Hacha',    dmg: [6, 11] },
    katana:  { name: 'Katana',   dmg: [7, 11], sweep: true },
  };
  const MELEE_USE = { fists: 'los puños', knife: 'el cuchillo', bat: 'el bate', machete: 'el machete', axe: 'el hacha', katana: 'la katana' };
  const MELEE_RANK = ['fists', 'knife', 'bat', 'machete', 'axe', 'katana'];

  const GUNS = {
    pistol:  { name: 'Pistola',  dmg: [5, 9],   noise: 13, hit: 0.95, falloff: 0.04 },
    shotgun: { name: 'Escopeta', dmg: [11, 17], noise: 20, hit: 1.05, falloff: 0.11 },
    crossbow: { name: 'Ballesta', dmg: [7, 11],  noise: 2,  hit: 0.95, falloff: 0.05, ammo: 'bolts' },
    rifle:    { name: 'Fusil',    dmg: [11, 16], noise: 18, hit: 1.0,  falloff: 0.02, cost: 2 },
  };

  const ITEMS = {
    medkit:  { name: 'un botiquín' },
    cure:    { name: 'un antiviral' },
    molotov: { name: 'un cóctel molotov' },
    bullets: { name: 'balas' },
    shells:  { name: 'cartuchos' },
    pistol:  { name: 'una pistola' },
    planks:  { name: 'unas tablas' },
    shotgun: { name: 'una escopeta' },
    crossbow: { name: 'una ballesta' },
    rifle:   { name: 'un fusil' },
    bolts:   { name: 'virotes' },
    lure:    { name: 'un despertador' },
    katana:  { name: 'una katana' },
    card:    { name: 'la tarjeta de acceso' },
    knife:   { name: 'un cuchillo' },
    bat:     { name: 'un bate' },
    machete: { name: 'un machete' },
    axe:     { name: 'un hacha de incendios' },
  };

  const THEMES = {
    lobby:    { name: 'Vestíbulo' },
    office:   { name: 'Oficinas' },
    clinic:   { name: 'Clínica',      loot: { medkit: 6, cure: 5 } },
    security: { name: 'Seguridad',    loot: { bullets: 7, shells: 4, shotgun: 2, rifle: 2 } },
    kitchen:  { name: 'Restaurante',  loot: { molotov: 5, knife: 2, machete: 3 } },
    blackout: { name: 'Apagón',       dark: true },
    boss:     { name: 'Dirección' },
    roof:     { name: 'Azotea' },
  };

  const PERKS = {
    strong:    { name: 'Músculo',       text: '+2 de daño cuerpo a cuerpo' },
    aim:       { name: 'Puntería',      text: '+12 % de acierto y +1 de daño con armas de fuego' },
    tough:     { name: 'Aguante',       text: '+8 de vida máxima y te cura 8' },
    silencer:  { name: 'Silenciador',   text: 'Tus disparos hacen la mitad de ruido', once: true },
    immune:    { name: 'Inmunidad',     text: 'Los mordiscos infectan la mitad de veces', once: true },
    stealth:   { name: 'Pies ligeros',  text: 'Los zombies te ven desde más cerca', once: true },
    scavenger: { name: 'Carroñero',     text: 'Encuentras el doble de munición', once: true },
    dodge:     { name: 'Reflejos',      text: 'Esquivas más golpes cuerpo a cuerpo', once: true },
    adrenaline: { name: 'Adrenalina',   text: 'Matar cuerpo a cuerpo te cura 2', once: true },
    medic:     { name: 'Enfermería',    text: 'Los botiquines curan 8 más', once: true },
  };

  const CLASSES = {
    cop:     { name: 'Policía', text: 'Pistola, 24 balas y mejor puntería. Sus disparos hacen más ruido.', stats: { bullets: 24, melee: 'knife' } },
    fire:    { name: 'Bombero', text: 'Hacha y mucha más vida. Empieza sin arma a distancia.', stats: { melee: 'axe', guns: [], gun: null, bullets: 0, hp: 38, max: 38 } },
    nurse:   { name: 'Enfermera', text: 'Tres botiquines, dos antivirales y resiste mejor la infección. Golpea más flojo.', stats: { medkit: 3, cure: 2, bullets: 12, melee: 'knife' } },
    janitor: { name: 'Conserje', text: 'Conoce el edificio: ve siempre la escalera. Lleva tablas y despertadores.', stats: { planks: 3, lure: 2, bullets: 12, melee: 'bat' } },
  };

  // Botín a elegir al derrotar al director.
  const REWARDS = {
    rest:    { name: 'Botiquín de dirección', text: 'Te cura del todo, quita la infección y suma 6 de vida máxima' },
    arsenal: { name: 'Caja fuerte', text: 'Un fusil, 20 balas y 2 molotovs' },
    blade:   { name: 'Katana de la pared', text: 'Golpea a todos los zombies que tengas pegados' },
  };

  const ROOMS = {
    armory:   { name: 'armería' },
    nest:     { name: 'nido' },
    cameras:  { name: 'sala de cámaras', tile: T.CAMERAS },
    vending:  { name: 'sala de descanso', tile: T.VENDING },
    survivor: { name: 'refugio', tile: T.SURVIVOR },
    power:    { name: 'cuarto eléctrico', tile: T.GENERATOR },
  };

  // ---------- azar ----------
  function rnd(s) { // mulberry32 con el estado dentro de la partida
    s.rng = (s.rng + 0x6d2b79f5) | 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (s, a, b) => a + Math.floor(rnd(s) * (b - a + 1));
  const pick = (s, arr) => arr[Math.floor(rnd(s) * arr.length)];
  function weighted(s, table) {
    const entries = Object.entries(table).filter(([, w]) => w > 0);
    let r = rnd(s) * entries.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of entries) if ((r -= w) < 0) return k;
    return entries[entries.length - 1][0];
  }

  // ---------- rejilla ----------
  const at = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const usable = (t) => t >= T.VENDING && t <= T.SURVIVOR;
  const passable = (t) => t !== T.WALL && t !== T.DESK && t !== T.BARRED && !usable(t);
  const isDark = (s) => !!THEMES[s.theme].dark && !s.lit;
  const opaque = (t) => t === T.WALL || t === T.DOOR || t === T.BARRED;
  const zombieAt = (s, x, y) => s.zombies.find((z) => z.x === x && z.y === y);

  function bfs(s, x, y, { max = Infinity, seenOnly = false, barred = false } = {}) {
    const dist = new Array(W * H).fill(-1);
    const queue = [at(x, y)];
    dist[queue[0]] = 0;
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i], cx = c % W, cy = (c - cx) / W;
      if (dist[c] >= max) continue;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (!inside(nx, ny)) continue;
        const n = at(nx, ny);
        if (dist[n] !== -1 || !(passable(s.tiles[n]) || (barred && s.tiles[n] === T.BARRED)) || (seenOnly && !s.seen[n])) continue;
        dist[n] = dist[c] + 1;
        queue.push(n);
      }
    }
    return dist;
  }

  // ---------- visión (shadowcasting recursivo) ----------
  const OCT = [[1, 0, 0, 1], [0, 1, 1, 0], [0, -1, 1, 0], [-1, 0, 0, 1],
    [-1, 0, 0, -1], [0, -1, -1, 0], [0, 1, -1, 0], [1, 0, 0, -1]];
  function computeFov(s) {
    s.vis.fill(0);
    const { x: px, y: py } = s.player;
    const radius = s.floor === ROOF ? 14 : isDark(s) ? 4 : 10;
    const light = (x, y) => { s.vis[at(x, y)] = 1; s.seen[at(x, y)] = 1; };
    light(px, py);
    const cast = (row, start, end, [xx, xy, yx, yy]) => {
      if (start < end) return;
      for (let j = row; j <= radius; j++) {
        let blocked = false, next = start;
        for (let dx = -j; dx <= 0; dx++) {
          const x = px + dx * xx - j * xy, y = py + dx * yx - j * yy;
          const l = (dx - 0.5) / (-j + 0.5), r = (dx + 0.5) / (-j - 0.5);
          if (start < r) continue;
          if (end > l) break;
          const wall = !inside(x, y) || opaque(s.tiles[at(x, y)]);
          if (inside(x, y) && dx * dx + j * j <= (radius + 0.5) ** 2) light(x, y);
          if (blocked) {
            if (wall) { next = r; continue; }
            blocked = false; start = next;
          } else if (wall && j < radius) {
            blocked = true;
            cast(j + 1, start, l, [xx, xy, yx, yy]);
            next = r;
          }
        }
        if (blocked) return;
      }
    };
    for (const o of OCT) cast(1, 1, 0, o);
  }

  // ---------- generación ----------
  function buildInterior(s) {
    const t = s.tiles = new Array(W * H).fill(T.FLOOR);
    const set = (x, y, v) => { t[at(x, y)] = v; };
    const get = (x, y) => t[at(x, y)];
    for (let x = 0; x < W; x++) { set(x, 0, T.WALL); set(x, H - 1, T.WALL); }
    for (let y = 0; y < H; y++) { set(0, y, T.WALL); set(W - 1, y, T.WALL); }

    const rooms = [];
    const divide = (x0, y0, x1, y1) => {
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const canV = w >= 9, canH = h >= 9;
      if ((!canV && !canH) || (w < 13 && h < 13 && rnd(s) < 0.35)) {
        rooms.push({ x0, y0, x1, y1 });
        return;
      }
      const vertical = canV && (!canH || w > h * 1.2 || rnd(s) < 0.3);
      for (let tries = 0; tries < 12; tries++) {
        if (vertical) {
          const x = int(s, x0 + 4, x1 - 4);
          if (get(x, y0 - 1) === T.DOOR || get(x, y1 + 1) === T.DOOR) continue;
          for (let y = y0; y <= y1; y++) set(x, y, T.WALL);
          set(x, int(s, y0, y1), T.DOOR);
          divide(x0, y0, x - 1, y1); divide(x + 1, y0, x1, y1);
        } else {
          const y = int(s, y0 + 4, y1 - 4);
          if (get(x0 - 1, y) === T.DOOR || get(x1 + 1, y) === T.DOOR) continue;
          for (let x = x0; x <= x1; x++) set(x, y, T.WALL);
          set(int(s, x0, x1), y, T.DOOR);
          divide(x0, y0, x1, y - 1); divide(x0, y + 1, x1, y1);
        }
        return;
      }
      rooms.push({ x0, y0, x1, y1 });
    };

    // Un pasillo central cruza la planta; las oficinas quedan a ambos lados.
    const c = int(s, 11, 13);
    for (let x = 0; x < W; x++) { set(x, c - 1, T.WALL); set(x, c + 3, T.WALL); }
    let hall = null;
    if (s.floor === BOSS_FLOOR) { // el despacho del director ocupa casi toda la mitad superior
      const x = int(s, 14, 18);
      hall = { x0: x + 1, y0: 1, x1: W - 2, y1: c - 2 };
      for (let y = 1; y <= c - 2; y++) set(x, y, T.WALL);
      divide(1, 1, x - 1, c - 2);
    } else divide(1, 1, W - 2, c - 2);
    divide(1, c + 4, W - 2, H - 2);

    const openDoors = (ys, n) => {
      for (let tries = 0; tries < 200 && n > 0; tries++) {
        const x = int(s, 1, W - 2), y = ys ? pick(s, ys) : int(s, 1, H - 2);
        if (get(x, y) !== T.WALL) continue;
        const near = DIRS.some(([dx, dy]) => inside(x + dx, y + dy) && get(x + dx, y + dy) === T.DOOR);
        const ns = get(x, y - 1) === T.FLOOR && get(x, y + 1) === T.FLOOR && get(x - 1, y) === T.WALL && get(x + 1, y) === T.WALL;
        const ew = y > 0 && get(x - 1, y) === T.FLOOR && get(x + 1, y) === T.FLOOR && get(x, y - 1) === T.WALL && get(x, y + 1) === T.WALL;
        if (near || !(ns || ew)) continue;
        set(x, y, T.DOOR); n--;
      }
    };
    openDoors([c - 1], 4);
    openDoors([c + 3], 4);
    openDoors(null, 5);

    const mid = (r) => ({ x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 });
    const start = mid(pick(s, rooms));
    if (hall) rooms.push(hall);
    const dist = bfs(s, start.x, start.y);
    if (t.some((v, i) => passable(v) && dist[i] < 0)) return null;
    const far = rooms.map(mid).sort((a, b) => dist[at(b.x, b.y)] - dist[at(a.x, a.y)]);
    const exit = hall ? mid(hall) : pick(s, far.slice(0, 2));
    if (dist[at(exit.x, exit.y)] < 18) return null;
    set(start.x, start.y, T.DOWN);
    set(exit.x, exit.y, T.UP);
    const specials = placeSpecials(s, rooms.filter((q) => ![start, exit].some((p) => inRoom(q, p))));
    scatter(s, T.DESK, 26, 3, 1);
    return { ...start, specials, hall };
  }

  const inRoom = (q, p) => p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1;

  // Una o dos salas especiales por planta. Su aparato queda en el interior, sin tocar paredes ni puertas.
  function placeSpecials(s, rooms) {
    if (s.floor === 0) return [];
    const kinds = { armory: s.floor > 1 ? 2 : 0, nest: 2, cameras: 2, vending: 3, survivor: 2 };
    const wanted = s.theme === 'blackout' ? ['power'] : [];
    for (let n = int(s, 1, 2); n > 0; n--) { const k = weighted(s, kinds); kinds[k] = 0; wanted.push(k); }
    const out = [];
    for (const kind of wanted) {
      if (!rooms.length) break;
      const room = rooms.splice(int(s, 0, rooms.length - 1), 1)[0];
      if (ROOMS[kind].tile) s.tiles[at(int(s, room.x0 + 1, room.x1 - 1), int(s, room.y0 + 1, room.y1 - 1))] = ROOMS[kind].tile;
      out.push({ kind, room });
    }
    return out;
  }

  // Coloca muebles como islas rodeadas de suelo: nunca pueden cortar el paso.
  function scatter(s, tile, n, maxW, maxH) {
    for (let i = 0; i < n * 4 && n > 0; i++) {
      const w = int(s, 1, maxW), h = int(s, 1, maxH);
      const x = int(s, 2, W - 3 - w), y = int(s, 2, H - 3 - h);
      let free = true;
      for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) {
        if (s.tiles[at(xx, yy)] !== T.FLOOR) free = false;
      }
      if (!free) continue;
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) s.tiles[at(xx, yy)] = tile;
      n--;
    }
  }

  function buildRoof(s) {
    s.tiles = new Array(W * H).fill(T.FLOOR);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) s.tiles[at(x, y)] = T.WALL;
      else if (Math.abs(x - 38) <= 2 && Math.abs(y - 14) <= 2) s.tiles[at(x, y)] = T.PAD;
    }
    s.tiles[at(4, 14)] = T.DOWN;
    scatter(s, T.WALL, 12, 4, 3);
    scatter(s, T.DESK, 10, 2, 1);
    return { x: 4, y: 14 };
  }

  function addZombie(s, type, x, y) {
    const d = ZOMBIES[type];
    const hp = d.hp + s.floor;
    const z = { id: s.nextId++, type, x, y, hp, max: hp, energy: int(s, 0, 60), target: null };
    if (type === 'lurker') z.dormant = true; // se hace pasar por un cadáver
    s.zombies.push(z);
    return z;
  }

  const zombieTable = (f) => ({ walker: 10, runner: f < 1 ? 0 : 1 + f, fat: f < 2 ? 0 : f * 0.8, screamer: f < 2 ? 0 : 2,
    spitter: f < 3 ? 0 : f * 0.5, riot: f < 4 ? 0 : 2, lurker: f < 1 ? 0 : 2 });

  function enterFloor(s, floor) {
    s.floor = floor;
    s.theme = floor === ROOF ? 'roof' : floor === BOSS_FLOOR ? 'boss' : floor === 0 ? 'lobby'
      : weighted(s, { office: 4, clinic: 2, security: 2, kitchen: 2, blackout: floor < 2 ? 0 : 2 });
    Object.assign(s, { zombies: [], items: [], fire: [], needCard: false, lit: false, used: {}, lures: [], bars: {}, arrived: s.turn, heli: { state: 'none', t: 0 } });
    s.seen = new Array(W * H).fill(0);
    s.vis = new Array(W * H).fill(0);
    let start = null;
    while (!start) start = floor === ROOF ? buildRoof(s) : buildInterior(s);
    s.player.x = start.x; s.player.y = start.y;

    const dist = bfs(s, start.x, start.y);
    const free = [];
    dist.forEach((d, i) => { if (d > 3 && s.tiles[i] === T.FLOOR) free.push({ x: i % W, y: Math.floor(i / W), d }); });
    const take = (ok) => {
      for (let i = 0; i < 300; i++) {
        const c = pick(s, free);
        if (ok(c) && !zombieAt(s, c.x, c.y) && !s.items.some((o) => o.x === c.x && o.y === c.y)) return c;
      }
      return null;
    };
    const drop = (kind, ok = () => true) => { const c = take(ok); if (c) s.items.push({ kind, x: c.x, y: c.y }); return c; };

    const n = floor === ROOF ? 5 : floor === BOSS_FLOOR ? 8 : 8 + Math.floor(floor * 2.5) + int(s, 0, 2);
    for (let i = 0; i < n; i++) {
      const c = take((p) => p.d > 9);
      if (c) addZombie(s, weighted(s, zombieTable(floor)), c.x, c.y);
    }

    if (start.hall) {
      const c = take((p) => inRoom(start.hall, p) && p.d > 9);
      addZombie(s, 'director', c.x, c.y);
      s.needCard = true; // la lleva él
    }
    for (const { kind, room } of start.specials || []) {
      const here = (p) => inRoom(room, p);
      if (kind === 'armory') {
        drop('bullets', here); drop('bullets', here);
        drop(weighted(s, { shells: s.player.guns.includes('shotgun') ? 3 : 0, shotgun: s.player.guns.includes('shotgun') ? 0 : 2, crossbow: 2, rifle: floor > 2 ? 2 : 0 }), here);
        for (let i = 0; i < 2; i++) { const c = take(here); if (c) addZombie(s, 'riot', c.x, c.y); }
      } else if (kind === 'nest') {
        drop('medkit', here); drop('cure', here); drop(floor > 3 ? 'katana' : 'molotov', here);
        for (let i = 0; i < 4; i++) { const c = take((p) => here(p) && p.d > 6); if (c) addZombie(s, 'walker', c.x, c.y); }
      }
    }

    if (floor === ROOF) {
      drop('medkit'); drop('molotov'); drop('bullets'); drop('bullets');
      say(s, 'Aire fresco. Llega al helipuerto (H) y enciende la bengala.', 'good');
    } else {
      const loot = {
        bullets: 6, shells: s.player.guns.includes('shotgun') ? 4 : 0, medkit: 3, cure: 2.5, molotov: 2,
        knife: floor < 2 ? 3 : 0, bat: floor < 4 ? 2 : 0, machete: floor > 1 ? 1.5 : 0, axe: floor > 3 ? 2 : 0,
        katana: floor > 4 ? 1 : 0, crossbow: floor > 0 ? 1.5 : 0, rifle: floor > 3 ? 1 : 0, bolts: 0, lure: 2, planks: 2.5, pistol: 3,
        shotgun: floor > 1 ? 1.5 : 0,
      };
      for (const [k, v] of Object.entries(THEMES[s.theme].loot || {})) loot[k] = (loot[k] || 0) + v;
      for (const g of s.player.guns) loot[g] = 0;
      if (s.player.guns.includes('crossbow')) loot.bolts = 3;
      if (floor === 0) drop('knife', (p) => p.d < 14);
      for (let i = int(s, 4, 5); i > 0; i--) drop(weighted(s, loot));
      if (floor > 1 && !s.needCard && rnd(s) < 0.35 && drop('card', (p) => p.d > 12)) s.needCard = true;
      say(s, floor === 0
        ? 'La calle está perdida. Sube: dicen por radio que hay un helicóptero en la azotea.'
        : `Planta ${floor}: ${THEMES[s.theme].name}.${THEMES[s.theme].dark ? ' No hay luz.' : ''}`, 'info');
      if (start.hall) say(s, 'El director sigue en su despacho, y lleva encima la tarjeta de la escalera.', 'warn');
      else if (s.needCard) say(s, 'La escalera de esta planta pide una tarjeta de acceso.', 'warn');
    }
    if (s.player.cls === 'janitor' && floor !== ROOF) revealExit(s);
    computeFov(s);
  }

  function revealExit(s) {
    const up = s.tiles.indexOf(T.UP), x = up % W, y = (up - x) / W;
    for (const [dx, dy] of [[0, 0], ...DIRS]) s.seen[at(x + dx, y + dy)] = 1;
  }

  function newGame(seed = (Math.random() * 2 ** 31) | 0, cls = 'cop') {
    const s = {
      v: SAVE_VERSION, seed, rng: seed | 0, turn: 0, kills: 0, nextId: 1, phase: 'play',
      log: [], events: [], perkChoices: [], cause: '',
      player: {
        x: 0, y: 0, hp: 32, max: 32, infection: 0, melee: 'fists', guns: ['pistol'], gun: 'pistol',
        bullets: 10, shells: 0, bolts: 0, lure: 0, medkit: 1, cure: 0, molotov: 0, planks: 1, card: false, perks: {},
        cls, ...structuredClone(CLASSES[cls].stats),
      },
    };
    enterFloor(s, 0);
    return s;
  }

  // ---------- efectos ----------
  function say(s, text, tone = '') {
    s.log.push({ text, tone, turn: s.turn });
    if (s.log.length > 60) s.log.shift();
  }
  const emit = (s, e) => s.events.push(e);
  const perk = (s, k) => s.player.perks[k] || 0;

  function wake(s, z) {
    if (!z.dormant) return;
    z.dormant = false;
    if (s.vis[at(z.x, z.y)]) { emit(s, { type: 'wake', x: z.x, y: z.y }); say(s, '¡Ese cadáver se levanta!', 'bad'); }
  }

  function noise(s, x, y, r) {
    const d = bfs(s, x, y, { max: r, barred: true });
    for (const z of s.zombies) if (d[at(z.x, z.y)] >= 0) { z.target = { x, y }; wake(s, z); }
  }

  function hurtPlayer(s, n, cause) {
    if (s.phase !== 'play') return;
    s.player.hp -= n;
    emit(s, { type: 'hurt', x: s.player.x, y: s.player.y, n });
    if (s.player.hp <= 0) { s.player.hp = 0; die(s, cause); }
  }
  function die(s, cause) {
    s.phase = 'dead'; s.cause = cause;
    say(s, cause, 'bad');
  }
  function infect(s, n) {
    if (s.player.cls === 'nurse' && n > 1) n = Math.ceil(n * 0.6);
    s.player.infection = Math.min(100, s.player.infection + n);
    if (s.player.infection >= 100 && s.phase === 'play') die(s, 'La infección te ha vencido. Ahora eres uno de ellos.');
  }

  function hurtZombie(s, z, n) {
    if (z.hp <= 0) return;
    if (z.stun > 0) n *= 2;
    z.hp -= n;
    z.dormant = false;
    z.target = { x: s.player.x, y: s.player.y };
    emit(s, { type: 'hit', x: z.x, y: z.y, n });
    if (z.hp > 0) return;
    s.zombies = s.zombies.filter((o) => o !== z);
    s.kills++;
    emit(s, { type: 'kill', x: z.x, y: z.y });
    if (z.type === 'director') {
      s.player.card = true;
      s.perkChoices = Object.keys(REWARDS);
      if (s.phase === 'play') s.phase = 'reward';
      say(s, 'El director cae. Le quitas la tarjeta de la escalera.', 'good');
    } else if (z.type === 'fat') {
      say(s, 'El hinchado revienta.', 'warn');
      emit(s, { type: 'burst', x: z.x, y: z.y });
      for (const o of s.zombies.filter((o) => cheb(o, z) <= 1)) hurtZombie(s, o, 5);
      if (cheb(s.player, z) <= 1) {
        infect(s, 6);
        hurtPlayer(s, 4, 'Te ha reventado un hinchado encima.');
      }
    } else if (rnd(s) < 0.15 && s.tiles[at(z.x, z.y)] === T.FLOOR && !s.items.some((i) => i.x === z.x && i.y === z.y)) {
      s.items.push({ kind: 'bullets', x: z.x, y: z.y });
    }
  }

  function pickup(s) {
    const p = s.player;
    const i = s.items.findIndex((o) => o.x === p.x && o.y === p.y);
    if (i < 0) return;
    const { kind } = s.items[i];
    const mult = perk(s, 'scavenger') ? 2 : 1;
    let text = `Recoges ${ITEMS[kind].name}.`;
    if (MELEE[kind]) {
      if (MELEE_RANK.indexOf(kind) > MELEE_RANK.indexOf(p.melee)) { p.melee = kind; text = `Empuñas ${ITEMS[kind].name}. Muévete contra un zombie para golpear.`; }
      else text = `Hay ${ITEMS[kind].name}, pero lo que llevas es mejor.`;
    } else if (kind === 'bullets') { const n = int(s, 4, 7) * mult; p.bullets += n; text = `Recoges ${n} balas.`; }
    else if (kind === 'shells') { const n = int(s, 2, 4) * mult; p.shells += n; text = `Recoges ${n} cartuchos.`; }
    else if (kind === 'bolts') { const n = s.items[i].n || int(s, 2, 4) * mult; p.bolts += n; text = n === 1 ? 'Recuperas un virote.' : `Recoges ${n} virotes.`; }
    else if (GUNS[kind]) {
      p[ammoKey(kind)] += (kind === 'rifle' ? 6 : 4) * mult;
      if (!p.guns.includes(kind)) { p.guns.push(kind); p.gun = kind; }
    } else if (kind === 'card') p.card = true;
    else p[kind]++;
    s.items.splice(i, 1);
    emit(s, { type: 'pickup', x: p.x, y: p.y });
    say(s, text, 'good');
  }

  // ---------- acciones del jugador: devuelven true si gastan turno ----------
  function melee(s, z) {
    const w = MELEE[s.player.melee];
    const foes = w.sweep ? s.zombies.filter((o) => o === z || (!o.dormant && cheb(o, s.player) <= 1)) : [z];
    const weak = s.player.cls === 'nurse' ? 1 : 0;
    const before = s.kills;
    for (const o of foes) hurtZombie(s, o, Math.max(1, int(s, ...w.dmg) + 2 * perk(s, 'strong') - weak));
    if (perk(s, 'adrenaline') && s.kills > before && s.phase !== 'dead') s.player.hp = Math.min(s.player.max, s.player.hp + 2);
    if (w.stun && z.hp > 0 && rnd(s) < w.stun) { z.energy -= 100; say(s, `El ${ZOMBIES[z.type].name} se tambalea.`); }
    noise(s, s.player.x, s.player.y, 4);
  }

  const ammoKey = (gun) => GUNS[gun]?.ammo || (gun === 'shotgun' ? 'shells' : 'bullets');
  const canShoot = (s, gun = s.player.gun) => !!gun && s.player[ammoKey(gun)] >= (GUNS[gun].cost || 1);
  const visibleZombies = (s) => s.zombies.filter((z) => !z.dormant && s.vis[at(z.x, z.y)])
    .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y));
  const findTarget = (s, id) => { const v = visibleZombies(s); return id == null ? v[0] : s.zombies.find((z) => z.id === id && s.vis[at(z.x, z.y)]); };

  function hitChance(s, z) {
    const g = GUNS[s.player.gun];
    return Math.max(0.15, Math.min(0.98, g.hit - g.falloff * cheb(s.player, z) + 0.12 * perk(s, 'aim') + (s.player.cls === 'cop' ? 0.06 : 0)));
  }

  // Chocar con un aparato o con alguien a salvo lo activa. Cada uno sirve una vez.
  function use(s, x, y) {
    const p = s.player, i = at(x, y), t = s.tiles[i];
    if (s.used[i]) { say(s, t === T.SURVIVOR ? '«Suerte ahí arriba».' : 'Ya no sirve para nada más.'); return false; }
    if (t === T.VENDING) {
      if (p.hp >= p.max) { say(s, 'Una máquina expendedora. Te vendrá bien cuando estés herido.'); return false; }
      const n = Math.min(10, p.max - p.hp);
      p.hp += n;
      emit(s, { type: 'heal', x: p.x, y: p.y, n });
      say(s, `Revientas la máquina y comes algo: +${n} de vida. Menudo estruendo.`, 'good');
      noise(s, p.x, p.y, 11);
    } else if (t === T.CAMERAS) {
      s.seen.fill(1);
      say(s, 'Las cámaras siguen grabando: ves el plano de toda la planta.', 'good');
    } else if (t === T.GENERATOR) {
      s.lit = true;
      emit(s, { type: 'power' });
      say(s, 'El generador arranca y vuelve la luz. Lo ha oído todo el mundo.', 'warn');
      noise(s, p.x, p.y, 16);
    } else {
      const gift = pick(s, ['meds', 'ammo', 'tools']);
      if (gift === 'meds') { p.medkit++; p.cure++; }
      else if (gift === 'ammo') p.bullets += 10;
      else { p.lure++; p.molotov++; }
      revealExit(s);
      say(s, `«Yo me quedo. Llévate ${{ meds: 'un botiquín y un antiviral', ammo: 'estas diez balas', tools: 'un despertador y un molotov' }[gift]}». Te marca la escalera en el plano.`, 'good');
    }
    emit(s, { type: 'use' });
    s.used[i] = 1;
    return true;
  }

  const BAR_HP = 16;
  function doorNear(s) {
    const near = DIRS.map(([dx, dy]) => ({ x: s.player.x + dx, y: s.player.y + dy }))
      .filter((d) => inside(d.x, d.y) && !zombieAt(s, d.x, d.y));
    const open = near.find((d) => s.tiles[at(d.x, d.y)] === T.OPEN);
    if (open) return { ...open, open: true };
    const shut = near.find((d) => s.tiles[at(d.x, d.y)] === T.DOOR);
    return shut ? { ...shut, open: false } : null;
  }

  const ACTIONS = {
    move(s, { dx, dy }) {
      const p = s.player, x = p.x + dx, y = p.y + dy;
      if ((!dx && !dy) || Math.abs(dx) > 1 || Math.abs(dy) > 1 || !inside(x, y)) return false;
      const z = zombieAt(s, x, y);
      if (z) { melee(s, z); return true; }
      const i = at(x, y);
      if (usable(s.tiles[i])) return use(s, x, y);
      if (s.tiles[i] === T.BARRED) {
        s.tiles[i] = T.DOOR; delete s.bars[i]; p.planks++;
        say(s, 'Quitas las tablas y te las guardas.');
        emit(s, { type: 'door' });
        return true;
      }
      if (!passable(s.tiles[i])) return false;
      if (s.tiles[i] === T.DOOR) { s.tiles[i] = T.OPEN; emit(s, { type: 'door' }); }
      p.x = x; p.y = y;
      pickup(s);
      if (s.tiles[i] === T.UP) say(s, s.needCard && !p.card ? 'Escalera bloqueada: falta la tarjeta.' : 'La escalera. Pulsa Intro para subir.', 'info');
      if (s.tiles[i] === T.PAD && s.heli.state === 'none') {
        s.heli = { state: 'coming', t: 25 };
        emit(s, { type: 'flare' });
        say(s, '¡Bengala encendida! El helicóptero llega en 25 turnos. Aguanta.', 'warn');
        noise(s, x, y, 999);
      }
      return true;
    },
    wait() { return true; },
    // Cierra la puerta contigua; si ya está cerrada, la atranca con tablas.
    door(s) {
      const p = s.player, d = doorNear(s);
      if (!d) { say(s, 'No hay ninguna puerta libre al lado.'); return false; }
      const i = at(d.x, d.y);
      if (d.open) { s.tiles[i] = T.DOOR; say(s, 'Cierras la puerta.'); }
      else {
        if (p.planks < 1) { say(s, 'La puerta ya está cerrada. Para atrancarla necesitas tablas.'); return false; }
        p.planks--;
        s.tiles[i] = T.BARRED; s.bars[i] = BAR_HP;
        say(s, 'Atrancas la puerta. Muévete contra ella para quitar las tablas.', 'good');
        noise(s, p.x, p.y, 5);
      }
      emit(s, { type: 'door' });
      return true;
    },
    shoot(s, { id }) {
      const p = s.player, key = ammoKey(p.gun), g = GUNS[p.gun];
      if (!g) { say(s, `No llevas arma a distancia. Pelea con ${MELEE_USE[p.melee]}: muévete contra el zombie.`, 'warn'); return false; }
      const z = findTarget(s, id);
      if (!z) { say(s, 'No hay ningún zombie a la vista.'); return false; }
      if (!canShoot(s)) { say(s, `Clic. ${g.name} sin munición. Pelea con ${MELEE_USE[p.melee]}: muévete contra el zombie.`, 'warn'); return false; }
      p[key] -= g.cost || 1;
      const hit = rnd(s) < hitChance(s, z);
      emit(s, { type: 'shot', gun: p.gun, x0: p.x, y0: p.y, x: z.x, y: z.y, hit });
      if (hit) {
        const dmg = int(s, ...g.dmg) + perk(s, 'aim');
        hurtZombie(s, z, ZOMBIES[z.type].armor && p.gun !== 'crossbow' ? Math.ceil(dmg / 2) : dmg);
      }
      else say(s, 'Fallas el disparo.');
      if (p.gun === 'crossbow' && rnd(s) < 0.65 && s.tiles[at(z.x, z.y)] === T.FLOOR && !s.items.some((i) => i.x === z.x && i.y === z.y)) {
        s.items.push({ kind: 'bolts', n: 1, x: z.x, y: z.y });
      }
      noise(s, p.x, p.y, Math.ceil(g.noise * (perk(s, 'silencer') ? 0.5 : 1) * (p.cls === 'cop' && p.gun !== 'crossbow' ? 1.25 : 1)));
      return true;
    },
    molotov(s, { id }) {
      const p = s.player;
      if (p.molotov < 1) { say(s, 'No te quedan molotovs.'); return false; }
      const near = visibleZombies(s).filter((z) => cheb(z, p) <= 8);
      const z = id == null ? near.find((o) => cheb(o, p) >= 2) : near.find((o) => o.id === id);
      if (!z) { say(s, 'No hay un blanco seguro para el molotov (entre 2 y 8 casillas).'); return false; }
      p.molotov--;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = z.x + dx, y = z.y + dy;
        if (inside(x, y) && passable(s.tiles[at(x, y)])) s.fire.push({ x, y, t: 5 });
      }
      emit(s, { type: 'fire', x: z.x, y: z.y });
      say(s, 'El molotov estalla en llamas.', 'warn');
      noise(s, z.x, z.y, 10);
      return true;
    },
    lure(s) {
      const p = s.player;
      if (p.lure < 1) { say(s, 'No llevas despertadores.'); return false; }
      p.lure--;
      s.lures.push({ x: p.x, y: p.y, t: 10 });
      say(s, 'Dejas un despertador. Sonará en 4 turnos: aléjate.', 'warn');
      return true;
    },
    heal(s) {
      const p = s.player;
      if (p.medkit < 1) { say(s, 'No te quedan botiquines.'); return false; }
      if (p.hp >= p.max) { say(s, 'Estás ileso: guarda el botiquín.'); return false; }
      p.medkit--;
      const n = Math.min(p.max - p.hp, 16 + 8 * perk(s, 'medic'));
      p.hp += n;
      emit(s, { type: 'heal', x: p.x, y: p.y, n });
      say(s, `Te curas ${n} de vida.`, 'good');
      return true;
    },
    cure(s) {
      const p = s.player;
      if (p.cure < 1) { say(s, 'No te quedan antivirales.'); return false; }
      if (p.infection <= 0) { say(s, 'No estás infectado.'); return false; }
      p.cure--;
      p.infection = Math.max(0, p.infection - 45);
      say(s, 'El antiviral frena la infección.', 'good');
      return true;
    },
    swap(s) {
      const p = s.player;
      if (p.guns.length < 2) { say(s, `${p.guns.length ? 'Solo llevas un' : 'No llevas ningún'} arma a distancia. Para usar ${MELEE_USE[p.melee]}, muévete contra un zombie que tengas al lado.`, 'info'); return false; }
      p.gun = p.guns[(p.guns.indexOf(p.gun) + 1) % p.guns.length];
      say(s, `Arma a distancia: ${GUNS[p.gun].name.toLowerCase()}.`);
      return false; // cambiar de arma es gratis
    },
    climb(s) {
      const p = s.player;
      if (s.tiles[at(p.x, p.y)] !== T.UP) { say(s, 'Aquí no hay escalera de subida.'); return false; }
      if (s.needCard && !p.card) { say(s, 'Escalera bloqueada: falta la tarjeta.', 'warn'); return false; }
      p.card = false;
      const pool = Object.keys(PERKS).filter((k) => !(PERKS[k].once && perk(s, k)));
      s.perkChoices = [];
      while (s.perkChoices.length < 3) s.perkChoices.push(pool.splice(int(s, 0, pool.length - 1), 1)[0]);
      s.phase = 'perk';
      emit(s, { type: 'climb' });
      return false; // el turno se retoma en la planta nueva
    },
  };

  function choosePerk(s, i) {
    const k = s.perkChoices[i];
    if (s.phase === 'reward' && k) {
      const p = s.player;
      if (k === 'rest') { p.max += 6; p.hp = p.max; p.infection = 0; }
      else if (k === 'blade') p.melee = 'katana';
      else { p.bullets += 20; p.molotov += 2; if (!p.guns.includes('rifle')) p.guns.push('rifle'); p.gun = 'rifle'; }
      s.perkChoices = [];
      s.phase = 'play';
      say(s, `Te llevas: ${REWARDS[k].name.toLowerCase()}.`, 'good');
      return true;
    }
    if (s.phase !== 'perk' || !k) return false;
    const p = s.player;
    p.perks[k] = perk(s, k) + 1;
    if (k === 'tough') { p.max += 8; p.hp += 8; }
    p.hp = Math.min(p.max, p.hp + 3); // un respiro en el rellano
    s.perkChoices = [];
    s.phase = 'play';
    enterFloor(s, s.floor + 1);
    return true;
  }

  // ---------- turno del mundo ----------
  function stepToward(s, z, dist) {
    let best = null, bd = dist[at(z.x, z.y)];
    if (bd < 0) return false;
    for (const [dx, dy] of DIRS) {
      const x = z.x + dx, y = z.y + dy;
      if (!inside(x, y)) continue;
      const d = dist[at(x, y)];
      if (d < 0 || d > bd || !(passable(s.tiles[at(x, y)]) || s.tiles[at(x, y)] === T.BARRED) || (best && d >= bd)) continue;
      if (zombieAt(s, x, y) || (x === s.player.x && y === s.player.y)) continue;
      best = { x, y }; bd = d;
    }
    if (!best) return false;
    const i = at(best.x, best.y);
    if (s.tiles[i] === T.BARRED) {
      s.bars[i] -= z.type === 'director' || z.type === 'colossus' ? 8 : int(s, 1, 2);
      emit(s, { type: 'pound', x: best.x, y: best.y });
      if (s.bars[i] <= 0) breakBar(s, i);
      return true;
    }
    if (s.tiles[i] === T.DOOR) {
      if (rnd(s) < 0.5) return true; // aporrea la puerta
      s.tiles[i] = T.OPEN;
      emit(s, { type: 'door' });
    }
    z.x = best.x; z.y = best.y;
    return true;
  }

  function breakBar(s, i) {
    s.tiles[i] = T.OPEN;
    delete s.bars[i];
    say(s, '¡Revientan la barricada!', 'bad');
  }

  // Casillas que recorrerá la embestida, hasta topar con algo.
  function chargePath(s, z) {
    const out = [];
    for (let n = 1; n <= 7; n++) {
      const x = z.x + z.charge.dx * n, y = z.y + z.charge.dy * n;
      if (!inside(x, y) || !passable(s.tiles[at(x, y)])) break;
      out.push({ x, y });
    }
    return out;
  }

  // El director avisa un turno antes de embestir. Si se estampa, queda aturdido y recibe el doble.
  function directorTurn(s, z, sees, near) {
    const p = s.player;
    if (z.stun > 0) { z.stun--; return true; }
    if (z.charge) {
      const path = chargePath(s, z), { dx, dy } = z.charge;
      z.charge = null;
      for (const c of path) {
        if (c.x === p.x && c.y === p.y) {
          say(s, '¡El director te embiste!', 'bad');
          hurtPlayer(s, int(s, 8, 11), 'El director te ha despedido. Definitivamente.');
          return true;
        }
        if (zombieAt(s, c.x, c.y)) return true;
        if (s.tiles[at(c.x, c.y)] === T.DOOR) s.tiles[at(c.x, c.y)] = T.OPEN;
        z.x = c.x; z.y = c.y;
      }
      const i = at(z.x + dx, z.y + dy);
      if (!passable(s.tiles[i])) {
        if (s.tiles[i] === T.BARRED) breakBar(s, i);
        z.stun = 3;
        emit(s, { type: 'crash', x: z.x, y: z.y });
        say(s, 'El director se estampa y queda aturdido. ¡Ahora recibe el doble de daño!', 'good');
      }
      return true;
    }
    if (!z.called && z.hp <= z.max / 2) {
      z.called = true;
      let n = 2;
      for (const [dx, dy] of DIRS) {
        const x = z.x + dx, y = z.y + dy;
        if (!n || !passable(s.tiles[at(x, y)]) || zombieAt(s, x, y) || (x === p.x && y === p.y)) continue;
        addZombie(s, 'runner', x, y).target = { x: p.x, y: p.y };
        n--;
      }
      emit(s, { type: 'scream', x: z.x, y: z.y });
      say(s, '«¡REUNIÓN URGENTE!» El director llama a su equipo.', 'bad');
      return true;
    }
    const dx = p.x - z.x, dy = p.y - z.y;
    if (sees && near >= 2 && near <= 6 && (!dx || !dy || Math.abs(dx) === Math.abs(dy)) && rnd(s) < 0.7) {
      z.charge = { dx: Math.sign(dx), dy: Math.sign(dy) };
      if (chargePath(s, z).some((c) => c.x === p.x && c.y === p.y)) {
        emit(s, { type: 'wake', x: z.x, y: z.y });
        say(s, 'El director baja la cabeza y escarba. ¡Apártate de la línea roja!', 'bad');
        return true;
      }
      z.charge = null;
    }
    return false;
  }

  function zombieTurn(s, z, paths) {
    const p = s.player, def = ZOMBIES[z.type];
    const sight = s.floor === ROOF ? 14 : isDark(s) ? 4 : 8 - 3 * perk(s, 'stealth');
    const near = cheb(z, p);
    if (z.dormant) {
      if (near <= 1) { wake(s, z); z.target = { x: p.x, y: p.y }; }
      return;
    }
    const sees = near <= Math.max(1, sight) && !!s.vis[at(z.x, z.y)];
    if (z.type === 'director' && directorTurn(s, z, sees, near)) return;
    if (sees) {
      if (z.type === 'screamer' && !z.screamed) {
        z.screamed = true;
        emit(s, { type: 'scream', x: z.x, y: z.y });
        say(s, '¡Un gritón da la alarma! Te han oído.', 'bad');
        noise(s, p.x, p.y, 22);
        return;
      }
      z.target = { x: p.x, y: p.y };
      if (z.type === 'spitter' && near >= 2 && near <= 5 && rnd(s) < 0.45) {
        const hit = rnd(s) < 0.7;
        emit(s, { type: 'spit', x0: z.x, y0: z.y, x: p.x, y: p.y, hit });
        say(s, hit ? 'El escupidor te alcanza con su bilis.' : 'La bilis del escupidor te pasa rozando.', hit ? 'bad' : '');
        if (hit) { infect(s, 3); hurtPlayer(s, int(s, 2, 4), 'Te ha disuelto la bilis de un escupidor.'); }
        return;
      }
    }
    if (near <= 1 && z.target) {
      if (rnd(s) < (perk(s, 'dodge') ? 0.32 : 0.15)) { emit(s, { type: 'miss', x: p.x, y: p.y }); return; }
      if (rnd(s) < (perk(s, 'immune') ? 0.09 : 0.18)) {
        infect(s, int(s, 6, 11));
        say(s, `El ${def.name} te muerde. Notas la fiebre.`, 'bad');
      } else say(s, `El ${def.name} te golpea.`);
      hurtPlayer(s, int(s, ...def.dmg) + Math.floor(s.floor / 2), `Te ha devorado un ${def.name}.`);
      return;
    }
    if (z.target) {
      if (z.x === z.target.x && z.y === z.target.y) { z.target = null; return; }
      const key = at(z.target.x, z.target.y);
      const path = (k, opts) => { if (!paths.has(k)) paths.set(k, bfs(s, z.target.x, z.target.y, opts)); return paths.get(k); };
      let dist = path(key);
      if (dist[at(z.x, z.y)] < 0) dist = path(`${key}b`, { barred: true }); // sin otro camino, a por la barricada
      stepToward(s, z, dist);
    } else if (rnd(s) < 0.2) {
      const [dx, dy] = pick(s, DIRS), x = z.x + dx, y = z.y + dy;
      const t = s.tiles[at(x, y)];
      if (passable(t) && t !== T.DOOR && !zombieAt(s, x, y) && !(x === p.x && y === p.y)) { z.x = x; z.y = y; }
    }
  }

  function heliTurn(s) {
    const p = s.player, h = s.heli;
    if (h.state === 'none') return;
    if (h.state === 'coming') {
      h.t--;
      if (h.t <= 0) {
        h.state = 'landed';
        emit(s, { type: 'heli' });
        say(s, '¡El helicóptero ha llegado! Sube al helipuerto.', 'good');
      } else if (h.t === 10) say(s, 'Oyes las aspas. Quedan 10 turnos.', 'info');
    }
    if (h.state === 'landed' && s.tiles[at(p.x, p.y)] === T.PAD) {
      s.phase = 'won';
      say(s, 'Te agarras al patín y el edificio queda atrás. Estás a salvo.', 'good');
      return;
    }
    // La horda trepa por la fachada y sale por la escalera.
    const boss = h.t === 12 && h.state === 'coming';
    if (boss || s.turn % 2 === 0) {
      for (let i = 0; i < 30; i++) {
        const side = int(s, 0, 3);
        const x = side === 0 ? 1 : side === 1 ? W - 2 : int(s, 1, W - 2);
        const y = side === 2 ? 1 : side === 3 ? H - 2 : int(s, 1, H - 2);
        if (!passable(s.tiles[at(x, y)]) || zombieAt(s, x, y) || cheb({ x, y }, p) < 6) continue;
        const z = addZombie(s, boss ? 'colossus' : weighted(s, { walker: 8, runner: 4, fat: 1 }), x, y);
        z.target = { x: p.x, y: p.y };
        if (boss) say(s, 'Algo enorme trepa por la fachada: ¡un coloso!', 'bad');
        break;
      }
    }
  }

  // Quien se entretiene tiene compañía: la horda sube por la escalera de la que vienes.
  function hordeTurn(s) {
    const t = s.turn - s.arrived - HORDE_AFTER, p = s.player;
    if (s.floor === ROOF || !(t >= -30)) return;
    if (t === -30) say(s, 'Se oyen pasos subiendo por la escalera. No te queda mucho tiempo.', 'warn');
    if (t === 0) { say(s, '¡La horda ha llegado a tu planta!', 'bad'); emit(s, { type: 'horde' }); }
    if (t < 0 || t % HORDE_EVERY) return;
    const i = s.tiles.indexOf(T.DOWN), x = i % W, y = (i - x) / W;
    if (i < 0 || zombieAt(s, x, y) || cheb({ x, y }, p) < 2) return;
    const type = weighted(s, { ...zombieTable(s.floor), lurker: 0, screamer: 0, runner: 3 + s.floor });
    addZombie(s, type, x, y).target = { x: p.x, y: p.y };
  }

  function endTurn(s) {
    const p = s.player;
    s.turn++;
    const paths = new Map();
    for (const z of [...s.zombies]) {
      z.energy += ZOMBIES[z.type].speed;
      while (z.energy >= 100 && z.hp > 0 && s.phase === 'play') { z.energy -= 100; zombieTurn(s, z, paths); }
    }
    for (const l of s.lures) {
      l.t--;
      if (l.t <= 6) { noise(s, l.x, l.y, 18); emit(s, { type: 'ring', x: l.x, y: l.y }); }
    }
    s.lures = s.lures.filter((l) => l.t > 0);
    for (const f of s.fire) {
      const z = zombieAt(s, f.x, f.y);
      if (z) hurtZombie(s, z, 5);
      if (f.x === p.x && f.y === p.y) hurtPlayer(s, 4, 'Has ardido en tu propio fuego.');
      f.t--;
    }
    s.fire = s.fire.filter((f) => f.t > 0);
    if (p.infection > 0 && s.turn % 12 === 0) infect(s, 1);
    if (s.phase === 'play') { hordeTurn(s); if (s.floor === ROOF) heliTurn(s); }
  }

  function act(s, action) {
    s.events = [];
    if (s.phase !== 'play') return false;
    const fn = Object.hasOwn(ACTIONS, action.type) ? ACTIONS[action.type] : null;
    if (!fn) return false;
    const spent = fn(s, action);
    if (spent) {
      computeFov(s);
      if (s.phase === 'play') endTurn(s);
      computeFov(s);
    }
    return spent;
  }

  // ---------- ayudas de movimiento (clic y autoexplorar) ----------
  // Devuelve {dx, dy} hacia el destino usando solo lo que el jugador ya ha visto.
  function stepTo(s, x, y) {
    const p = s.player;
    if (!inside(x, y) || !s.seen[at(x, y)] || !(passable(s.tiles[at(x, y)]) || s.tiles[at(x, y)] === T.BARRED || usable(s.tiles[at(x, y)]))) return null;
    const d = bfs(s, x, y, { seenOnly: true });
    const here = d[at(p.x, p.y)];
    if (here <= 0) return null;
    const dir = DIRS.find(([dx, dy]) => inside(p.x + dx, p.y + dy) && d[at(p.x + dx, p.y + dy)] === here - 1);
    return dir ? { dx: dir[0], dy: dir[1] } : null;
  }

  // Prioridad: objetos vistos, zonas sin explorar y, al final, la salida.
  function exploreStep(s) {
    const p = s.player;
    const d = bfs(s, p.x, p.y, { seenOnly: true });
    let best = null;
    const consider = (x, y, cost) => { if (!best || cost < best.cost) best = { x, y, cost }; };
    for (const it of s.items) {
      const i = at(it.x, it.y);
      if (s.seen[i] && d[i] > 0) consider(it.x, it.y, d[i] - 6);
    }
    for (let i = 0; i < d.length; i++) {
      if (d[i] <= 0) continue;
      const x = i % W, y = (i - x) / W;
      if (DIRS.some(([dx, dy]) => inside(x + dx, y + dy) && !s.seen[at(x + dx, y + dy)])) consider(x, y, d[i]);
    }
    if (!best) {
      const goal = s.floor === ROOF ? T.PAD : T.UP;
      s.tiles.forEach((t, i) => { if (t === goal && d[i] > 0) consider(i % W, Math.floor(i / W), d[i]); });
    }
    return best && stepTo(s, best.x, best.y);
  }

  const score = (s) => s.floor * 100 + s.kills * 10 + (s.phase === 'won' ? 1000 + Math.max(0, 1500 - s.turn) : 0);

  globalThis.ZS = {
    W, H, ROOF, SAVE_VERSION, T, ZOMBIES, MELEE, GUNS, ITEMS, THEMES, PERKS, ROOMS, CLASSES, REWARDS, BAR_HP, BOSS_FLOOR, HORDE_AFTER, HORDE_EVERY, doorNear, chargePath,
    at, cheb, passable, usable, isDark, canShoot, bfs, newGame, enterFloor, act, choosePerk, stepTo, exploreStep,
    visibleZombies, zombieAt, hitChance, ammoKey, score,
  };
})();
