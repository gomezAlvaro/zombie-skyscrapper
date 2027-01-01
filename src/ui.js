// Entrada, paneles, sonido y guardado.
(() => {
  'use strict';
  const Z = globalThis.ZS, { ROOF, T, at } = Z;
  const $ = (id) => document.getElementById(id);
  const SAVE = 'zs-partida', BEST = 'zs-record', MUTE = 'zs-silencio';
  const store = { // localStorage puede no estar disponible
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin guardado */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* sin guardado */ } },
  };

  const renderer = globalThis.ZSRender($('view'));
  const panel = $('panel');
  const saved = store.get(SAVE);
  const canResume = saved?.v === Z.SAVE_VERSION && saved.phase !== 'dead' && saved.phase !== 'won';
  let s = canResume ? saved : Z.newGame();
  let muted = !!store.get(MUTE), auto = null, audio = null;

  // ---------- sonido sintetizado ----------
  function tone(freq, to, dur, type = 'square', vol = 0.06) {
    if (muted) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v).connect(audio.destination); o.start(t); o.stop(t + dur);
    } catch { /* sin audio */ }
  }
  const SOUNDS = {
    shot: () => tone(420, 50, 0.16, 'sawtooth', 0.1), hit: () => tone(160, 70, 0.08), hurt: () => tone(110, 45, 0.2, 'sawtooth', 0.09),
    kill: () => tone(90, 35, 0.25, 'triangle', 0.14), pickup: () => tone(520, 880, 0.1, 'triangle', 0.07), door: () => tone(90, 70, 0.07),
    scream: () => tone(900, 380, 0.5, 'sawtooth', 0.07), fire: () => tone(200, 30, 0.4, 'sawtooth', 0.1), heal: () => tone(330, 660, 0.2, 'sine', 0.08),
    spit: () => tone(240, 90, 0.18, 'triangle', 0.1), ring: () => tone(1500, 1400, 0.25, 'square', 0.04), wake: () => tone(70, 140, 0.35, 'sawtooth', 0.09), use: () => tone(300, 200, 0.12, 'triangle', 0.08), power: () => tone(50, 160, 0.7, 'sawtooth', 0.07),
    pound: () => tone(85, 45, 0.12, 'square', 0.07), crash: () => tone(130, 30, 0.45, 'sawtooth', 0.13),
    horde: () => tone(60, 200, 0.9, 'sawtooth', 0.1),
    climb: () => tone(260, 520, 0.3, 'triangle', 0.08), flare: () => tone(300, 1400, 0.6, 'sine', 0.07), heli: () => tone(70, 60, 0.9, 'square', 0.1),
  };

  // ---------- paneles ----------
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  function open(title, tone, body, choices) {
    stopAuto();
    const box = el('div', null, 'choices');
    for (const c of choices) {
      const b = el('button'); b.type = 'button';
      b.append(el('b', c.label)); if (c.text) b.append(el('span', c.text));
      b.onclick = () => { panel.close(); c.run(); };
      box.append(b);
    }
    panel.className = tone;
    panel.replaceChildren(el('h2', title), ...body, box);
    if (!panel.open) panel.showModal();
    box.firstChild.focus();
  }
  const keysHelp = () => {
    const dl = el('dl', null, 'keys');
    for (const [k, v] of [
      ['WASD / flechas', 'Moverte y golpear. Q E Z C o el teclado numérico para las diagonales.'],
      ['F', 'Disparar al zombie marcado. El ruido atrae a los demás.'], ['G', 'Lanzar un molotov'], ['R', 'Cerrar la puerta de al lado; otra vez para atrancarla con tablas'], ['T', 'Dejar un despertador: suena a los 4 turnos y atrae a la horda'],
      ['H / J', 'Botiquín / antiviral'], ['X', 'Cambiar de arma a distancia. El arma cuerpo a cuerpo se usa sola al golpear.'], ['O', 'Explorar solo hasta ver peligro'], ['Chocar', 'Usa máquinas, cámaras y generadores, o habla con supervivientes.'],
      ['Espacio', 'Esperar un turno'], ['Intro', 'Subir la escalera'], ['M', 'Silenciar'],
      ['Ratón / táctil', 'Toca un sitio para ir, o un zombie para atacarlo.'],
    ]) dl.append(el('dt', k), el('dd', v));
    return dl;
  };
  const begin = (cls) => { s = Z.newGame(undefined, cls); save(); refresh(); };
  const chooseClass = () => open('¿Quién sube?', '', [], Object.entries(Z.CLASSES)
    .map(([cls, c], i) => ({ label: `${i + 1}. ${c.name}`, text: c.text, run: () => begin(cls) })));

  function showTitle() {
    const best = store.get(BEST);
    const body = [el('p', 'Ocho plantas infestadas te separan de la azotea. Arriba hay un helipuerto y una bengala. Aquí no se baja: se sube.')];
    if (best) body.push(el('p', `Récord: ${best.score} puntos (${best.won ? 'rescatado' : best.floor ? 'planta ' + best.floor : 'vestíbulo'}).`));
    body.push(keysHelp());
    const fresh = { label: 'Partida nueva', text: 'Si mueres, empiezas desde la calle.', run: chooseClass };
    open('Zombie Skyscrapper', '', body, canResume
      ? [{ label: 'Continuar', text: `${placeName()}, turno ${s.turn}`, run: refresh }, fresh] : [fresh]);
  }
  const showHelp = () => open('Controles', '', [keysHelp()], [{ label: 'Seguir jugando', run: refresh }]);
  const showPerks = () => open(s.floor + 1 === ROOF ? 'Un tramo más y estás en la azotea' : `Subes a la planta ${s.floor + 1}`, '',
    [el('p', 'Recuperas el aliento en el rellano. Elige una mejora:')],
    s.perkChoices.map((k, i) => ({ label: `${i + 1}. ${Z.PERKS[k].name}`, text: Z.PERKS[k].text, run: () => { Z.choosePerk(s, i); save(); refresh(); } })));
  const showReward = () => open('El despacho es tuyo', 'good', [el('p', 'El director ya no firma nada más. Elige qué te llevas:')],
    s.perkChoices.map((k, i) => ({ label: `${i + 1}. ${Z.REWARDS[k].name}`, text: Z.REWARDS[k].text, run: () => { Z.choosePerk(s, i); save(); refresh(); } })));
  function showEnd() {
    const won = s.phase === 'won', score = Z.score(s), best = store.get(BEST);
    store.del(SAVE);
    const record = !best || score > best.score;
    if (record) store.set(BEST, { score, floor: s.floor, won });
    open(won ? 'Rescatado' : 'Has muerto', won ? 'good' : 'bad', [
      el('p', won ? 'El edificio se hace pequeño bajo el helicóptero. Lo has conseguido.' : s.cause),
      el('p', `${placeName()}. ${s.kills} bajas en ${s.turn} turnos. ${score} puntos${record ? ', nuevo récord' : ''}.`),
    ], [{ label: won ? 'Volver a la calle' : 'Intentarlo otra vez', run: chooseClass }]);
  }

  // ---------- panel lateral ----------
  const placeName = () => (s.floor === ROOF ? 'Azotea' : s.floor === 0 ? 'Vestíbulo' : `Planta ${s.floor}: ${Z.THEMES[s.theme].name}`);
  const target = () => (s.phase === 'play' ? Z.visibleZombies(s)[0] : null);
  const buttons = {};
  for (const [id, key, label] of [['shoot', 'F', 'Disparar'], ['molotov', 'G', 'Molotov'], ['door', 'R', 'Puerta'], ['lure', 'T', 'Despertador'], ['heal', 'H', 'Botiquín'], ['cure', 'J', 'Antiviral'],
    ['swap', 'X', 'Cambiar arma'], ['explore', 'O', 'Explorar'], ['wait', 'Espacio', 'Esperar'], ['climb', 'Intro', 'Subir'], ['help', '?', 'Ayuda']]) {
    const b = el('button'); b.type = 'button';
    const name = el('span', label);
    b.append(el('kbd', key), name);
    b.onclick = () => { command(id); b.blur(); };
    $('actions').append(b);
    buttons[id] = { set(text, off = false, hot = false) { name.textContent = text; b.setAttribute('aria-disabled', off); b.classList.toggle('hot', hot); } };
  }

  function refresh() {
    const p = s.player, t = target(), ammo = p[Z.ammoKey(p.gun)];
    $('place').textContent = s.heli.state === 'coming' ? `Helicóptero en ${s.heli.t}` : s.heli.state === 'landed' ? '¡Al helicóptero!' : placeName();
    $('hp').textContent = `${p.hp} / ${p.max}`; $('hpBar').style.width = `${(100 * p.hp) / p.max}%`;
    $('inf').textContent = `${p.infection} %`; $('infBar').style.width = `${p.infection}%`;
    const m = Z.MELEE[p.melee], bonus = 2 * (p.perks.strong || 0) - (p.cls === 'nurse' ? 1 : 0);
    $('melee').textContent = `${m.name} ${m.dmg[0] + bonus}–${m.dmg[1] + bonus}`;
    $('gun').textContent = p.gun ? `${Z.GUNS[p.gun].name} (${ammo})` : 'Ninguna';
    const loaded = Z.canShoot(s);
    $('who').textContent = Z.CLASSES[p.cls].name; $('kills').textContent = s.kills; $('turn').textContent = s.turn;
    $('perks').textContent = Object.entries(p.perks).map(([k, n]) => Z.PERKS[k].name + (n > 1 ? ` ×${n}` : '')).join(', ');
    $('tower').replaceChildren(...Array.from({ length: ROOF + 1 }, (_, i) => {
      const f = ROOF - i;
      return el('div', f === ROOF ? 'H' : f === 0 ? 'PB' : f, [f === ROOF && 'roof', f < s.floor && 'done', f === s.floor && 'here'].filter(Boolean).join(' '));
    }));
    $('log').replaceChildren(...s.log.slice(-40).map((l) => el('p', l.text, `${l.tone} ${l.turn >= s.turn - 1 ? 'new' : ''}`)));
    $('log').scrollTop = $('log').scrollHeight;
    const up = s.tiles[at(p.x, p.y)] === T.UP;
    buttons.shoot.set(t && loaded ? `Disparar ${Math.round(Z.hitChance(s, t) * 100)} %` : 'Disparar', !t || !loaded);
    const d = Z.doorNear(s);
    buttons.door.set(d?.open ? 'Cerrar puerta' : `Atrancar ×${p.planks}`, !d || (!d.open && !p.planks));
    buttons.lure.set(`Despertador ×${p.lure}`, !p.lure);
    buttons.molotov.set(`Molotov ×${p.molotov}`, !p.molotov);
    buttons.heal.set(`Botiquín ×${p.medkit}`, !p.medkit || p.hp === p.max, p.medkit > 0 && p.hp < p.max * 0.4);
    buttons.cure.set(`Antiviral ×${p.cure}`, !p.cure || !p.infection, p.cure > 0 && p.infection > 55);
    buttons.swap.set('Cambiar arma', p.guns.length < 2);
    buttons.climb.set(s.needCard && !p.card ? 'Falta tarjeta' : 'Subir', !up, up && (!s.needCard || p.card));
  }
  const save = () => store.set(SAVE, { ...s, events: [] });

  // ---------- turnos ----------
  function perform(action) {
    if (s.phase !== 'play' || panel.open) return false;
    if (action.type === 'move') s.player.face = Math.atan2(action.dy, action.dx);
    const spent = Z.act(s, action);
    renderer.addEvents(s.events);
    for (const type of new Set(s.events.map((e) => e.type))) SOUNDS[type]?.();
    save(); refresh();
    if (s.phase === 'perk') showPerks();
    else if (s.phase === 'reward') showReward();
    else if (s.phase !== 'play') { stopAuto(); setTimeout(showEnd, s.phase === 'won' ? 2200 : 700); }
    return spent;
  }

  function stopAuto() { clearTimeout(auto); auto = null; }
  // Repite pasos hasta llegar, ver un zombie nuevo o recibir daño.
  function travel(next) {
    stopAuto();
    const known = new Set(Z.visibleZombies(s).map((z) => z.id));
    const step = () => {
      const dir = next(), hp = s.player.hp;
      if (!dir || !perform({ type: 'move', ...dir }) || s.phase !== 'play') return stopAuto();
      const seen = Z.visibleZombies(s);
      if (s.player.hp < hp || seen.some((z) => !known.has(z.id) || Z.cheb(z, s.player) <= 2)) return stopAuto();
      auto = setTimeout(step, 45);
    };
    step();
  }

  function command(id) {
    stopAuto();
    if (id === 'help') return showHelp();
    if (id === 'explore') {
      if (target()) { s.log.push({ text: 'Hay zombies a la vista: no es momento de explorar a ciegas.', tone: 'warn', turn: s.turn }); return refresh(); }
      if (!Z.exploreStep(s) && s.tiles[at(s.player.x, s.player.y)] !== T.UP) { s.log.push({ text: 'No queda nada que explorar por aquí.', tone: '', turn: s.turn }); return refresh(); }
      return travel(() => Z.exploreStep(s));
    }
    perform({ type: id });
  }

  const MOVES = {
    KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0], Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
  };
  const KEYS = { KeyF: 'shoot', KeyG: 'molotov', KeyT: 'lure', KeyR: 'door', KeyH: 'heal', KeyJ: 'cure', KeyX: 'swap', KeyO: 'explore', Space: 'wait', Numpad5: 'wait', Enter: 'climb', NumpadEnter: 'climb' };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (panel.open) {
      if (e.repeat && e.key !== 'Tab') return e.preventDefault(); // una tecla mantenida no elige por ti
      const b = panel.querySelectorAll('.choices button')[Number(e.key) - 1];
      if (b) { e.preventDefault(); b.click(); }
      return;
    }
    if (e.key === '?') return showHelp();
    if (e.code === 'KeyM') { muted = !muted; store.set(MUTE, muted); s.log.push({ text: muted ? 'Sonido desactivado.' : 'Sonido activado.', tone: '', turn: s.turn }); return refresh(); }
    if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return;
    const m = MOVES[e.code];
    if (m) { e.preventDefault(); stopAuto(); perform({ type: 'move', dx: m[0], dy: m[1] }); }
    else if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat || e.code === 'Space') command(KEYS[e.code]); }
  });
  panel.addEventListener('cancel', (e) => e.preventDefault()); // las decisiones no se cierran con Esc

  $('view').addEventListener('click', (e) => {
    const c = renderer.pickTile(e.clientX, e.clientY), p = s.player;
    if (c.x < 0 || c.y < 0 || c.x >= Z.W || c.y >= Z.H) return;
    stopAuto();
    if (c.x === p.x && c.y === p.y) return command(s.tiles[at(p.x, p.y)] === T.UP ? 'climb' : 'wait');
    const z = Z.zombieAt(s, c.x, c.y);
    if (z && s.vis[at(c.x, c.y)]) {
      if (Z.cheb(z, p) <= 1) perform({ type: 'move', dx: z.x - p.x, dy: z.y - p.y });
      else perform({ type: 'shoot', id: z.id });
      return;
    }
    travel(() => Z.stepTo(s, c.x, c.y));
  });

  const frame = (now) => { renderer.draw(s, target(), now); requestAnimationFrame(frame); };
  refresh();
  requestAnimationFrame(frame);
  if (s.phase === 'perk') showPerks(); else if (s.phase === 'reward') showReward(); else showTitle();
})();
