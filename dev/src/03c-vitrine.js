// ===================== VITRINE: na escolha de herói, o poder acontece de verdade =====================
// Uma arena vazia à parte (cópia própria de V e Sim) onde o herói escolhido usa o poder com as mesmas regras e os mesmos efeitos da partida.
// Só dura o desenho do quadro: depois dele o estado da sala ou da demonstração volta exatamente como estava.
const Vit = { on: false, run: 0, v: null, s: null, sv: null, ch: -1, T: 0, ph: 0, n: 0, go: [], ev: [], z: 0, ep: 0, end: 0 };
const VIT_Y = 5, VIT_END = { 0: 5.2, 1: 5.4, 5: 4.2, 6: 3.2, 8: 5.4, 12: 5.0, 13: 5.6, 18: 6.2, 16: 5.6, 15: 5.6, 20: 5.6 };
function vitBlank(o) { const r = {}; for (const k in o) { const v = o[k]; r[k] = Array.isArray(v) ? [] : ArrayBuffer.isView(v) ? new v.constructor(v.length) : v instanceof Map ? new Map() : v instanceof Set ? new Set() : v; } return r; }
function vitOpen() {
  const v = Vit.v = vitBlank(V), s = Vit.s = vitBlank(Sim); s.flameOwn.fill(-1); s.time = 10; s.nextId = 5e6; s.rt = 600; v.slots = [0, 1, 2, 3, 4, 5].map(mkSlot); const q = mapTiles(0); v.tiles = vitBlank(q); v.tiles.convAt.fill(-1); v.tiles.teleTo.fill(-1);
  Object.assign(v, { ph: 'play', rnd: 1, epoch: 9e6 + (++Vit.ep), t: 600, el: 0, ld: null, wn: 9, pz: false, teams: false, revOn: false, win: -1, mwin: -1, sh: 0, mode: 0, soft: 0, nl: 1, pot: null, boss: null, door: null, lv: 0, res: 0, med: null, diff: 0 });
  v.grid.fill(EMPTY); for (const o of v.slots) { o.k = o.i < 2 ? 'h' : '-'; o.range = 2; o.maxB = 3; } v.slots[1].al = 0; v.slots[5].k = 'h'; v.slots[5].al = 1; v.slots[5].x = 0; v.slots[5].y = 0; Vit.ch = -1; Vit.on = true;
}
function vitReset(ch) {   // herói no centro, arena limpa
  const h = V.slots[0]; Vit.ch = ch; Vit.T = 0; Vit.ph = 0; Vit.n = 0; Vit.go.length = 0; Vit.ev = []; h.ch = ch; h.al = 1; h.x = 6; h.y = VIT_Y; h.d = 0; h.m = 0; vitClear();
}
function vitClear() { const h = V.slots[0]; h.sw = 0; h._sw = null; h.shield = 0; h.tsh = 0; h._cdT = 0; h.cd = 0; V.bombs.length = 0; V.flames.length = 0; V.pus.length = 0; Sim.beams.length = 0; Sim.burn.clear(); for (let c = 0; c < N; c++) V.grid[c] = EMPTY; V.slots[1].al = 0; V.ph = 'play'; }
function vitScript() {
  const h = V.slots[0], f = V.slots[1], k = CHARS[h.ch].k, L = [], at = (t, fn) => L.push([t, fn]), go = (i, x, d, v) => { Vit.go[i] = { x, d, v: v || 3.6 }; }, ab = () => { h.d = 3; h.m = 0; Vit.go[0] = null; h._cdT = 0; h.cd = 0; reqAbility(0, 'a', Math.round(h.x), VIT_Y, 3); }, crate = x => { V.grid[idx(x, VIT_Y)] = BLOCK; }, foe = (x, to, v) => { f.ch = (h.ch + 4) % NCH; f.al = 1; f.x = x; f.y = VIT_Y; f.d = 1; f.stun = 0; f._stunT = 0; f.inv = 0; go(1, to, 1, v); }, fuse = v => { for (const b of V.bombs) b.fuse = Math.min(b.fuse, v); };
  switch (k) {
    case 0: at(0.1, ab); at(0.55, () => go(0, 3, 3, 4)); at(0.9, () => foe(10.5, 7.1, 2.6)); at(2.45, ab); break;
    case 1: at(0, () => { go(0, 4, 3); crate(5); }); at(1.0, ab); at(1.2, () => { go(0, 3, 3); foe(10.5, 8, 2.4); }); at(1.7, () => fuse(1.1)); break;
    case 5: at(0, () => go(0, 5, 3)); at(0.5, () => { const b = mkBomb(1, 6, VIT_Y, 0, 1.7); b.range = 2; }); at(1.15, ab); break;
    case 6: at(0, () => { go(0, 4, 3); crate(5); crate(6); }); at(1.45, () => { const q = blinkTarget(4, VIT_Y, 3); ab(); if (q && Math.abs(h.x - 4) < 0.6) { h.x = q[0]; h.y = q[1]; } }); break;
    case 8: at(0.2, ab); at(1.0, () => go(0, 3, 3, 4)); at(1.3, () => foe(10.5, 5.2, 2.6)); break;
    case 12: at(0, () => go(0, 4, 3)); at(0.8, () => foe(10.5, 7, 3)); at(1.0, ab); break;
    case 13: at(0, () => go(0, 3, 3)); at(1.2, ab); at(1.4, () => foe(10.5, 6, 2.6)); at(1.9, () => fuse(1.3)); break;
    case 18: at(0, () => { go(0, 5, 3); crate(9); }); at(1.0, ab); at(1.3, () => { go(0, 3, 3, 4.4); }); at(1.75, () => crate(4)); at(1.9, () => foe(8, 7, 2)); break;
    case 16: at(0, () => { go(0, 4, 3); const b = mkBomb(1, 5, VIT_Y, 0, 4); b.range = 2; }); at(1.0, ab); at(1.8, () => foe(10.5, 7.6, 2.4)); at(2.6, ab); break;
    case 15: at(0, () => go(0, 3, 3)); at(1.1, ab); at(1.3, () => foe(10.5, 7, 2.6)); break;
    case 20: at(0, () => go(0, 3, 3)); at(1.1, ab); at(1.0, () => foe(10.5, 7.5, 2.6)); break;
  }
  return L.sort((a, b) => a[0] - b[0]);
}
// piso próprio, limpo e fosco: some nas bordas e deixa ver a arena em volta
function vitFloor() {
  if (Vit.fl) return Vit.fl; const c = cv(1024, 1024), x = c.getContext('2d'), u = 1024 / 14; x.fillStyle = '#5b6272'; x.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) if ((i + j) & 1) { x.fillStyle = '#525968'; x.fillRect(i * u, j * u, u, u); } x.strokeStyle = 'rgba(12,14,20,.22)'; x.lineWidth = 2; for (let i = 0; i <= 14; i++) { x.beginPath(); x.moveTo(i * u, 0); x.lineTo(i * u, 1024); x.moveTo(0, i * u); x.lineTo(1024, i * u); x.stroke(); }
  x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(512, 512, 250, 512, 512, 505); g.addColorStop(0, '#fff'); g.addColorStop(0.55, 'rgba(255,255,255,.96)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshLambertMaterial({ map: ctex(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.014; m.receiveShadow = true; m.renderOrder = -2; scene.add(m); return Vit.fl = m;
}
function vitTick(dt) {
  if (Vit.ch !== Game.ch) { vitReset(Game.ch); Vit.T = AB.still ? -9 : 0; }
  const h = V.slots[0]; Vit.T += dt;
  if (Vit.ph === 0 && Vit.T > (Vit.n ? 4.2 : 1.7)) { Vit.ph = 1; Vit.T = 0; Vit.ev = vitScript(); Vit.end = VIT_END[CHARS[h.ch].k] || 5; }
  else if (Vit.ph === 1) { while (Vit.ev.length && Vit.T >= Vit.ev[0][0]) Vit.ev.shift()[1](); if (Vit.T > Vit.end) { Vit.ph = 2; Vit.T = 0; Vit.go[1] = null; Vit.go[0] = { x: 6, d: 0, v: 4.6 }; if (h.sw) { h.sw = 0; h._sw = null; } } }
  else if (Vit.ph === 2 && !Vit.go[0]) { vitClear(); Vit.ph = 0; Vit.T = 0; Vit.n++; }
  for (let i = 0; i < 2; i++) { const g = Vit.go[i], s = V.slots[i]; if (!g || !s.al) { if (i === 1 && !s.al) Vit.go[1] = null; s.m = 0; continue; } const d = g.x - s.x, st = g.v * dt; if (Math.abs(d) <= st) { s.x = g.x; s.m = 0; s.d = g.d; Vit.go[i] = null; } else { s.x += Math.sign(d) * st; s.m = 1; s.d = d > 0 ? 3 : 1; } }
  h.al = 1; V.t = 600; simTick(dt); V.pus.length = 0; if (V.ph !== 'play') V.ph = 'play'; Vit.z += ((Vit.ph === 1 ? 1 : 0) - Vit.z) * (1 - Math.exp(-dt * 5));
}
function vitAgain() { if (Vit.on && Vit.ph === 0) { Vit.T = 9; Vit.n = 0; } }   /* um toque no herói repete o poder na hora */
// troca o estado, roda a vitrine e desenha; devolve true se o quadro foi dela
function vitFrame(dt, draw) {
  if (abStageId() !== 'hs-pic' || !MD.ready || AB.still) { if (Vit.on) { Vit.on = false; if (Vit.fl) Vit.fl.visible = false; Vit.v = Vit.s = null; Vit.z = 0; } return false; }
  const v0 = Object.assign({}, V), s0 = Object.assign({}, Sim), md = Game.mode, li = Game.li, fo = Fala.on, ao = Au.on; if (!Vit.on) vitOpen(); Vit.v.map = v0.map; Object.assign(V, Vit.v); Object.assign(Sim, Vit.s); Game.mode = 'vit'; Game.li = 0; Fala.on = false; Vit.run = 1; if (Vit.n) Au.on = false;
  vitFloor().visible = true;
  try { for (let q = Math.max(1, Math.ceil(dt / 0.035)), k = 0; k < q; k++) vitTick(dt / q); draw(); }
  finally { Vit.v = Object.assign({}, V); Vit.s = Object.assign({}, Sim); Object.assign(V, v0); Object.assign(Sim, s0); Game.mode = md; Game.li = li; Fala.on = fo; Au.on = ao; Vit.run = 0; }
  return true;
}
