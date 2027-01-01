// Dibujo en canvas. Solo lee el estado; los efectos viven aquí y caducan solos.
(() => {
  'use strict';
  const { W, H, ROOF, T, at, isDark, chargePath, BAR_HP } = globalThis.ZS;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };

  const FLOORS = {
    lobby: '#3a4048', office: '#39424a', clinic: '#3f5054', security: '#383d52',
    kitchen: '#4b4239', blackout: '#2c3036', roof: '#33393f', boss: '#4a3a3a',
  };
  const OUTFIT = { cop: '#2f7fd0', fire: '#d9a21b', nurse: '#e8f1f2', janitor: '#4f8f5b' };
  const SKIN = { walker: '#8fae6a', runner: '#c9a27a', fat: '#a9b04e', screamer: '#c4c9d6', spitter: '#7fc24a', riot: '#93a58a', lurker: '#a39a86', director: '#b3b88f', colossus: '#7d8f5a' };
  const CLOTH = { walker: '#4d5d6b', runner: '#8c3b34', fat: '#6b5a3a', screamer: '#6d4a7d', spitter: '#3f6b3a', riot: '#1f2a3d', lurker: '#5a4b45', director: '#1b1f2b', colossus: '#3a3030' };
  const SIZE = { walker: 0.3, runner: 0.27, fat: 0.42, screamer: 0.28, spitter: 0.32, riot: 0.36, lurker: 0.3, director: 0.46, colossus: 0.5 };

  function createRenderer(canvas) {
    const g = canvas.getContext('2d');
    let fx = [], size = 24, ox = 0, oy = 0, shake = 0;

    function layout(s) {
      const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = Math.max(w < 600 ? 28 : 34, Math.min(48, Math.floor(Math.min(w / W, h / H))));
      const fit = (view, cells, p) => (cells * size <= view ? (view - cells * size) / 2
        : Math.max(view - cells * size, Math.min(0, view / 2 - (p + 0.5) * size)));
      ox = Math.round(fit(w, W, s.player.x)); oy = Math.round(fit(h, H, s.player.y));
      return { w, h };
    }

    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const line = (x0, y0, x1, y1, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

    function tile(s, x, y) {
      const t = s.tiles[at(x, y)], px = ox + x * size, py = oy + y * size, z = size, n = hash(x, y + s.floor * 50);
      const roof = s.floor === ROOF;
      if (t === T.WALL) {
        const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
        rect(px, py, z, z, roof ? (edge ? '#565f66' : '#6a7379') : '#2f3e4a');
        if (roof && !edge) { rect(px + 3, py + 3, z - 6, z - 6, '#4d565c'); for (let i = 1; i < 4; i++) rect(px + 4, py + (i * z) / 4, z - 8, 1.5, '#2c3236'); }
        else if (!roof && edge) rect(px + (x % (W - 1) ? 2 : z * 0.35), py + (y % (H - 1) ? 2 : z * 0.35), x % (W - 1) ? z - 4 : z * 0.3, y % (H - 1) ? z - 4 : z * 0.3, n < 0.25 ? '#8a7440' : '#3c6178');
        else if (!roof) rect(px, py, z, 3, '#4c6070');
        return;
      }
      rect(px, py, z, z, FLOORS[s.theme]);
      g.fillStyle = `rgba(0,0,0,${0.05 + n * 0.1})`; g.fillRect(px, py, z - 1, z - 1);
      if (n > 0.95) { g.globalAlpha = 0.5; disc(px + z * 0.5, py + z * 0.55, z * 0.28, '#5b1f22'); disc(px + z * 0.75, py + z * 0.3, z * 0.1, '#5b1f22'); g.globalAlpha = 1; }
      if (t === T.DOOR) { rect(px + 1, py + 1, z - 2, z - 2, '#8a5a2e'); rect(px + 4, py + 4, z - 8, z - 8, '#a46d3a'); disc(px + z * 0.74, py + z * 0.5, 2, '#f0d9a0'); }
      else if (t === T.BARRED) {
        rect(px + 1, py + 1, z - 2, z - 2, '#6b4423');
        for (const f of [0.22, 0.48, 0.74]) { line(px + 2, py + z * (f + 0.09), px + z - 2, py + z * (f - 0.09), '#d1a566', z * 0.15); disc(px + z * 0.18, py + z * (f + 0.06), 1.5, '#3a2a18'); disc(px + z * 0.82, py + z * (f - 0.06), 1.5, '#3a2a18'); }
        const left = s.bars[at(x, y)] / BAR_HP;
        if (left < 1) { rect(px + 2, py + z - 5, z - 4, 4, '#000'); rect(px + 2, py + z - 5, (z - 4) * left, 4, '#ffb03a'); }
      }
      else if (t === T.OPEN) { rect(px, py, 3, z, '#8a5a2e'); rect(px + z - 3, py, 3, z, '#8a5a2e'); }
      else if (t === T.DESK) {
        rect(px + 1, py + 3, z - 2, z - 6, roof ? '#59636a' : '#75583c');
        rect(px + 1, py + z - 6, z - 2, 3, 'rgba(0,0,0,.35)');
        if (n > 0.4 && !roof) rect(px + z * 0.3, py + z * 0.28, z * 0.4, z * 0.26, '#1a2228');
      } else if (t === T.UP || t === T.DOWN) {
        const up = t === T.UP;
        rect(px, py, z, z, up ? '#ffb03a' : '#20282f');
        for (let i = 1; i < 5; i++) rect(px + 2, py + (i * z) / 5, z - 4, 2, up ? '#8a5410' : '#3d4a54');
        if (up) { g.fillStyle = '#1a1204'; g.beginPath(); g.moveTo(px + z / 2, py + z * 0.18); g.lineTo(px + z * 0.78, py + z * 0.58); g.lineTo(px + z * 0.22, py + z * 0.58); g.fill(); }
      } else if (t === T.PAD) rect(px, py, z, z, '#4a5359');
      else if (t >= T.VENDING) device(t, px, py, z, !!s.used[at(x, y)], s);
    }

    // Aparatos y supervivientes: brillan mientras se puedan usar.
    function device(t, px, py, z, used, s) {
      if (t === T.SURVIVOR) {
        figure(px + z / 2, py + z / 2, z * 0.3, Math.PI / 2, '#e8c39e', used ? '#59636a' : '#d9822b', 'gun');
        if (!used) { g.fillStyle = '#ffe08a'; g.font = `700 ${z * 0.5}px sans-serif`; g.textAlign = 'center'; g.fillText('!', px + z * 0.85, py + z * 0.45); }
        return;
      }
      rect(px + 2, py + z - 5, z - 4, 4, 'rgba(0,0,0,.4)');
      if (t === T.VENDING) {
        rect(px + 3, py + 1, z - 6, z - 4, used ? '#4a3437' : '#b8323a');
        rect(px + 6, py + 4, z * 0.45, z - 13, used ? '#14191d' : '#bfe6f2');
        if (!used) for (let i = 0; i < 6; i++) rect(px + 8 + (i % 2) * z * 0.2, py + 6 + Math.floor(i / 2) * z * 0.2, z * 0.12, z * 0.12, ['#e6bb55', '#4f9a5b', '#e2573c'][i % 3]);
      } else if (t === T.CAMERAS) {
        rect(px + 1, py + z * 0.3, z - 2, z * 0.6, '#3b444c');
        for (let i = 0; i < 3; i++) rect(px + 3 + (i * (z - 5)) / 3, py + z * 0.38, z * 0.24, z * 0.26, used ? '#1a2228' : '#63d0e8');
      } else {
        rect(px + 2, py + 5, z - 4, z - 10, '#c9a227');
        for (let i = 0; i < 3; i++) rect(px + 6 + i * 5, py + 9, 2.5, z - 18, '#3a3010');
        disc(px + z * 0.75, py + z / 2, z * 0.1, s.lit ? '#6fd3a3' : '#e5484d');
      }
    }

    function pad(s, now) {
      const cx = ox + 38.5 * size, cy = oy + 14.5 * size;
      g.strokeStyle = '#ffb03a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, size * 2.2, 0, 7); g.stroke();
      rect(cx - size * 0.8, cy - size, size * 0.3, size * 2, '#f2f2ea');
      rect(cx + size * 0.5, cy - size, size * 0.3, size * 2, '#f2f2ea');
      rect(cx - size * 0.8, cy - size * 0.15, size * 1.6, size * 0.3, '#f2f2ea');
      if (s.heli.state === 'coming') {
        g.globalAlpha = still ? 0.3 : 0.22 + 0.12 * Math.sin(now / 90);
        disc(cx, cy, size * 2.8, '#ff4a3d'); g.globalAlpha = 1;
      }
    }

    function heli(now) {
      const cx = ox + 38.5 * size, cy = oy + 14.5 * size, u = size;
      rect(cx - u * 0.18, cy, u * 0.36, u * 2.6, '#c2452f'); rect(cx - u * 0.6, cy + u * 2.3, u * 1.2, u * 0.25, '#8f2f20');
      rect(cx - u * 1.05, cy - u, u * 0.14, u * 2, '#20282f'); rect(cx + u * 0.9, cy - u, u * 0.14, u * 2, '#20282f');
      g.fillStyle = '#e2573c'; g.beginPath(); g.ellipse(cx, cy, u * 0.75, u * 1.25, 0, 0, 7); g.fill();
      g.fillStyle = '#9fd3ea'; g.beginPath(); g.ellipse(cx, cy - u * 0.65, u * 0.5, u * 0.42, 0, 0, 7); g.fill();
      const a = still ? 0.6 : now / 60;
      for (const k of [a, a + Math.PI / 2]) line(cx - Math.cos(k) * u * 2.4, cy - Math.sin(k) * u * 2.4, cx + Math.cos(k) * u * 2.4, cy + Math.sin(k) * u * 2.4, 'rgba(220,230,235,.75)', 3);
    }

    function figure(x, y, r, angle, skin, cloth, arms) {
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, r * 0.35, r * 1.15, r * 0.95, 0, 0, 7); g.fill();
      g.rotate(angle); g.lineCap = 'round';
      const reach = arms === 'gun' ? 1.1 : 1.5;
      line(0, -r * 0.75, r * reach, -r * (arms === 'gun' ? 0.1 : 0.55), skin, r * 0.42);
      line(0, r * 0.75, r * reach, r * (arms === 'gun' ? 0.1 : 0.55), skin, r * 0.42);
      if (arms === 'gun') line(r * 0.9, 0, r * 1.75, 0, '#14181b', r * 0.3);
      if (arms === 'melee') line(r * 1.1, r * 0.7, r * 1.9, -r * 0.2, '#d5dde0', r * 0.26);
      g.fillStyle = cloth; g.beginPath(); g.ellipse(0, 0, r * 0.68, r * 1.05, 0, 0, 7); g.fill();
      disc(r * 0.1, 0, r * 0.58, skin);
      g.restore();
    }

    function zombie(s, z) {
      const x = ox + (z.x + 0.5) * size, y = oy + (z.y + 0.5) * size, r = size * SIZE[z.type];
      if (z.dormant) { // tendido en el suelo, sobre un charco
        g.globalAlpha = 0.75; disc(x, y, size * 0.4, '#4a1a1d'); g.globalAlpha = 1;
        const b = hash(z.id, 3) * 6.28;
        line(x - Math.cos(b) * r, y - Math.sin(b) * r, x + Math.cos(b) * r * 0.5, y + Math.sin(b) * r * 0.5, CLOTH[z.type], r * 0.9);
        disc(x + Math.cos(b) * r * 1.1, y + Math.sin(b) * r * 1.1, r * 0.45, SKIN[z.type]);
        return;
      }
      const a = z.target ? Math.atan2(s.player.y - z.y, s.player.x - z.x) : hash(z.id, 3) * 6.28;
      figure(x, y, r, a, SKIN[z.type], CLOTH[z.type], 'claws');
      if (z.type === 'screamer') disc(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, r * 0.26, '#2a0d12');
      if (z.type === 'riot') { disc(x, y, r * 0.55, '#2f3d57'); const q = a; line(x + Math.cos(q - 0.9) * r * 1.3, y + Math.sin(q - 0.9) * r * 1.3, x + Math.cos(q + 0.9) * r * 1.3, y + Math.sin(q + 0.9) * r * 1.3, '#a9c4d6', 3); }
      if (z.type === 'director') {
        line(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, '#d8353b', r * 0.2); // la corbata
        if (z.stun > 0) for (let i = 0; i < 3; i++) { const q = (still ? 0 : performance.now() / 300) + i * 2.1; disc(x + Math.cos(q) * r * 0.9, y - r * 0.8 + Math.sin(q) * r * 0.3, 3, '#ffe08a'); }
      }
      if (z.type === 'spitter') disc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.3, '#d6f25c');
      if (z.hp < z.max) { const w = size * 0.8; rect(x - w / 2, oy + z.y * size - 1, w, 3, '#000'); rect(x - w / 2, oy + z.y * size - 1, (w * z.hp) / z.max, 3, '#e5484d'); }
      if (!z.target) { g.fillStyle = '#cfd8dc'; g.font = `600 ${size * 0.4}px sans-serif`; g.textAlign = 'center'; g.fillText('z', x + size * 0.34, oy + z.y * size + size * 0.3); }
    }

    function clock(x, y, u) {
      disc(x - u * 0.16, y - u * 0.18, u * 0.1, '#e6bb55'); disc(x + u * 0.16, y - u * 0.18, u * 0.1, '#e6bb55');
      disc(x, y, u * 0.24, '#e2573c'); disc(x, y, u * 0.17, '#f2f2ea');
      line(x, y, x, y - u * 0.12, '#1a1204', 2); line(x, y, x + u * 0.08, y, '#1a1204', 2);
    }

    function item(it) {
      const x = ox + (it.x + 0.5) * size, y = oy + (it.y + 0.5) * size, u = size;
      disc(x, y, u * 0.42, 'rgba(255,224,160,.16)');
      const k = it.kind;
      if (k === 'medkit') { rect(x - u * 0.28, y - u * 0.22, u * 0.56, u * 0.44, '#f2f2ea'); rect(x - u * 0.05, y - u * 0.16, u * 0.1, u * 0.32, '#e5484d'); rect(x - u * 0.16, y - u * 0.05, u * 0.32, u * 0.1, '#e5484d'); }
      else if (k === 'cure') { line(x - u * 0.24, y + u * 0.24, x + u * 0.2, y - u * 0.2, '#e8f1f2', u * 0.2); line(x - u * 0.14, y + u * 0.14, x + u * 0.1, y - u * 0.1, '#9fca3c', u * 0.13); }
      else if (k === 'molotov') { rect(x - u * 0.12, y - u * 0.08, u * 0.24, u * 0.34, '#4f9a5b'); rect(x - u * 0.05, y - u * 0.24, u * 0.1, u * 0.18, '#4f9a5b'); disc(x, y - u * 0.27, u * 0.1, '#ffb03a'); }
      else if (k === 'bullets' || k === 'shells') for (let i = -1; i < 2; i++) { const c = k === 'shells' ? '#e5484d' : '#e6bb55'; rect(x + i * u * 0.19 - u * 0.06, y - u * 0.16, u * 0.13, u * 0.34, c); rect(x + i * u * 0.19 - u * 0.06, y + u * 0.1, u * 0.13, u * 0.08, '#8f6c22'); }
      else if (k === 'shotgun') { line(x - u * 0.32, y + u * 0.14, x + u * 0.34, y - u * 0.14, '#aab4ba', u * 0.1); line(x - u * 0.34, y + u * 0.16, x - u * 0.1, y + u * 0.06, '#8a5a2e', u * 0.18); }
      else if (k === 'bolts') for (const o of [-0.1, 0.1]) { line(x - u * 0.24, y + u * (0.18 + o), x + u * 0.24, y + u * (-0.18 + o), '#c9b38a', 2.5); disc(x + u * 0.25, y + u * (-0.19 + o), u * 0.06, '#dfe6ea'); }
      else if (k === 'rifle') { line(x - u * 0.34, y + u * 0.1, x + u * 0.36, y - u * 0.12, '#59636a', u * 0.12); line(x, y, x + u * 0.06, y + u * 0.22, '#8f6c22', u * 0.11); }
      else if (k === 'crossbow') { line(x - u * 0.28, y + u * 0.2, x + u * 0.24, y - u * 0.16, '#8a5a2e', u * 0.12); g.strokeStyle = '#d5dde0'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + u * 0.02, y, u * 0.3, -1.6, 0.4); g.stroke(); }
      else if (k === 'lure') clock(x, y, u);
      else if (k === 'pistol') { line(x - u * 0.16, y - u * 0.08, x + u * 0.26, y - u * 0.08, '#aab4ba', u * 0.13); line(x - u * 0.12, y - u * 0.04, x - u * 0.18, y + u * 0.2, '#59636a', u * 0.13); }
      else if (k === 'planks') for (const o of [-0.14, 0, 0.14]) line(x - u * 0.28, y + u * (o + 0.05), x + u * 0.28, y + u * (o - 0.05), '#d1a566', u * 0.1);
      else if (k === 'card') { rect(x - u * 0.27, y - u * 0.18, u * 0.54, u * 0.36, '#4fb0ea'); rect(x - u * 0.27, y - u * 0.1, u * 0.54, u * 0.08, '#12202a'); }
      else {
        line(x - u * 0.26, y + u * 0.26, x + u * 0.05, y - u * 0.05, '#8a5a2e', u * 0.13);
        line(x, y, x + u * 0.26, y - u * 0.26, k === 'bat' ? '#c08a52' : k === 'katana' ? '#f4fbff' : '#d5dde0', u * (k === 'bat' ? 0.19 : k === 'katana' ? 0.07 : 0.11));
        if (k === 'axe') disc(x + u * 0.2, y - u * 0.2, u * 0.15, '#e5484d');
      }
    }

    function addEvents(events) {
      const now = performance.now();
      for (const e of events) {
        const life = { shot: 140, kill: 500, burst: 450, fire: 300, scream: 600, hurt: 700, hit: 700, heal: 800, miss: 600, flare: 900, spit: 260, pound: 200, crash: 500, ring: 450, wake: 500 }[e.type];
        if (life) fx.push({ ...e, t0: now, life });
        if (!still && ['hurt', 'burst', 'fire', 'crash'].includes(e.type)) shake = now + 160;
      }
    }

    function effects(now) {
      fx = fx.filter((e) => now - e.t0 < e.life);
      for (const e of fx) {
        const k = (now - e.t0) / e.life, x = ox + (e.x + 0.5) * size, y = oy + (e.y + 0.5) * size;
        g.globalAlpha = 1 - k;
        if (e.type === 'shot') line(ox + (e.x0 + 0.5) * size, oy + (e.y0 + 0.5) * size, x + (e.hit ? 0 : size * 0.5), y - (e.hit ? 0 : size * 0.5), '#ffe9a8', e.gun === 'shotgun' ? 5 : 2);
        else if (e.type === 'kill') for (let i = 0; i < 7; i++) disc(x + Math.cos(i * 0.9) * size * k * 0.9, y + Math.sin(i * 0.9) * size * k * 0.9, size * 0.1, '#8c2a2e');
        else if (e.type === 'burst' || e.type === 'fire') disc(x, y, size * (0.4 + k * 1.4), e.type === 'fire' ? '#ff8a2a' : '#9fb03c');
        else if (e.type === 'pound') { g.strokeStyle = '#ffb03a'; g.lineWidth = 3; g.strokeRect(x - size / 2, y - size / 2, size, size); }
        else if (e.type === 'spit') { const fx0 = ox + (e.x0 + 0.5) * size, fy0 = oy + (e.y0 + 0.5) * size; disc(fx0 + (x - fx0) * k, fy0 + (y - fy0) * k, size * 0.16, '#b6e34a'); }
        else if (e.type === 'scream' || e.type === 'ring' || e.type === 'wake' || e.type === 'crash') { g.strokeStyle = '#e9d5ff'; g.lineWidth = 2; for (const r of [1, 2, 3]) { g.beginPath(); g.arc(x, y, size * r * (0.4 + k), 0, 7); g.stroke(); } }
        else if (e.n != null || e.type === 'miss') {
          g.font = `700 ${size * 0.62}px Bahnschrift, sans-serif`; g.textAlign = 'center';
          g.fillStyle = e.type === 'heal' ? '#6fd3a3' : e.type === 'hurt' ? '#ff6b6f' : '#ffffff';
          g.strokeStyle = '#0c1218'; g.lineWidth = 3;
          const txt = e.type === 'miss' ? 'esquiva' : (e.type === 'heal' ? '+' : '−') + e.n;
          g.strokeText(txt, x, y - size * (0.3 + k * 0.7)); g.fillText(txt, x, y - size * (0.3 + k * 0.7));
        }
        g.globalAlpha = 1;
      }
    }

    function draw(s, target, now) {
      const { w, h } = layout(s), p = s.player;
      rect(0, 0, w, h, '#0c1218');
      g.save();
      if (now < shake) g.translate(Math.sin(now) * 3, Math.cos(now * 1.3) * 3);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.seen[at(x, y)]) tile(s, x, y);
      if (s.floor === ROOF && s.seen[at(38, 14)]) pad(s, now);
      for (const it of s.items) if (s.seen[at(it.x, it.y)]) item(it);
      const reach = s.floor === ROOF ? 16 : isDark(s) ? 5.5 : 12;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = at(x, y);
        if (!s.seen[i]) continue;
        const d = Math.hypot(x - p.x, y - p.y) / reach;
        const a = s.vis[i] ? Math.min(0.5, d * d * 0.55) : 0.68;
        rect(ox + x * size, oy + y * size, size, size, `rgba(8,13,18,${a})`);
      }
      for (const l of s.lures) if (s.seen[at(l.x, l.y)]) clock(ox + (l.x + 0.5) * size + (l.t <= 6 && !still ? Math.sin(now / 20) * 2 : 0), oy + (l.y + 0.5) * size, size);
      for (const f of s.fire) if (s.vis[at(f.x, f.y)]) {
        const j = still ? 0 : Math.sin(now / 70 + f.x * 3 + f.y) * 0.08;
        disc(ox + (f.x + 0.5) * size, oy + (f.y + 0.55) * size, size * (0.42 + j), 'rgba(255,110,30,.8)');
        disc(ox + (f.x + 0.5) * size, oy + (f.y + 0.62) * size, size * (0.22 + j), '#ffe08a');
      }
      for (const z of s.zombies) if (z.charge && s.vis[at(z.x, z.y)]) for (const c of chargePath(s, z)) rect(ox + c.x * size, oy + c.y * size, size, size, 'rgba(229,72,77,.42)');
      for (const z of s.zombies) if (s.vis[at(z.x, z.y)]) zombie(s, z);
      if (target) { g.strokeStyle = '#ffb03a'; g.lineWidth = 2; g.strokeRect(ox + target.x * size + 1, oy + target.y * size + 1, size - 2, size - 2); }
      const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : (p.face ?? 0);
      figure(ox + (p.x + 0.5) * size, oy + (p.y + 0.5) * size, size * 0.31, aim, '#f0c8a0', OUTFIT[p.cls], p.gun ? 'gun' : 'melee');
      if (s.heli.state === 'landed') heli(now);
      effects(now);
      g.restore();
      const boss = s.zombies.find((z) => z.type === 'director' && s.vis[at(z.x, z.y)]);
      if (boss) {
        const bw = Math.min(420, w * 0.7), bx = (w - bw) / 2;
        rect(bx - 2, 30, bw + 4, 12, '#000'); rect(bx, 32, (bw * boss.hp) / boss.max, 8, boss.stun > 0 ? '#ffe08a' : '#e5484d');
        g.fillStyle = '#f2f2ea'; g.textAlign = 'center'; g.font = '600 16px Bahnschrift, sans-serif';
        g.fillText(boss.stun > 0 ? 'El director: aturdido' : 'El director', w / 2, 24);
      }
    }

    const pickTile = (cx, cy) => { const r = canvas.getBoundingClientRect(); return { x: Math.floor((cx - r.left - ox) / size), y: Math.floor((cy - r.top - oy) / size) }; };
    return { draw, addEvents, pickTile };
  }
  globalThis.ZSRender = createRenderer;
})();
