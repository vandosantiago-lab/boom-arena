// ===================== JOGO, ENTRADA E INTERFACE =====================
const Game = { li: 0, mode: 'attract', me: { x: 0, y: 0, d: 0, m: 0, dashT: 0, dashDir: 0, tl: 0, lim: 0, spd: 0 }, name: 'Jogador', ch: 0, opt: { map: -1, bots: 2, size: 4, time: 120, wins: 2, shuf: 0, teams: 0, rev: 0, mode: 0 }, joy: 0, sens: 1, tmMap: {}, tmSeen: {}, tmReq: [0, 0], rank: {}, cam: 0, dashLock: 0, kickT: 0, qLock: false, fpsT: 0, fpsN: 0 };
const In = { x: 0, y: 0, bomb: false, abil: false, keys: {}, jid: null, jon: false, ox: 0, oy: 0, jx: 0, jy: 0, bT: 0, aT: 0 };
const UI = { ph: '', ep: -1, phT: 0, c: -1, labs: [], sig: {}, bannerT: 0, toastT: 0, cdWas: 0 };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const show = (id, on) => $(id).classList.toggle('hide', !on);

const isSim = () => Game.mode !== 'client';
function myIdx() { if (Game.mode === 'attract') return -1; if (Game.mode === 'client') return Net.myI; return V.slots[Game.li].k === 'h' ? Game.li : -1; }
// ---------- bomba de tinta: manchas coloridas que batem na tela e escorrem ----------
const Ink = {
  sp: null, t0: 0, raf: 0, endT: 0,
  start() {
    const cv = $('ink'), W = cv.width = Math.round(innerWidth), H = cv.height = Math.round(innerHeight), m = Math.min(W, H), cols = [[255, 42, 150], [0, 190, 255], [255, 214, 0], [118, 230, 40], [255, 112, 20], [150, 70, 255]], R = Math.random, off = (R() * 6) | 0;
    this.sp = []; for (let i = 0; i < 7; i++) {
      const c = cols[(i + off) % 6], r = m * (0.11 + R() * 0.1), x = W * (0.12 + R() * 0.76), y = H * (0.1 + R() * 0.55), lobes = [], drips = [], spray = [];
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + R() * 0.4, d = r * (0.45 + R() * 0.5); lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.9, r * (0.32 + R() * 0.3)]); }
      for (let k = 0; k < 9; k++) { const a = R() * 6.283, d = r * (1.25 + R() * 1.1); spray.push([Math.cos(a) * d, Math.sin(a) * d, r * (0.04 + R() * 0.09)]); }
      for (let k = 0, n = 3 + ((R() * 3) | 0); k < n; k++) drips.push({ dx: (R() - 0.5) * r * 1.5, w: r * (0.07 + R() * 0.1), sp: m * (0.1 + R() * 0.28), max: m * (0.25 + R() * 0.75), dl: R() * 0.5 });
      this.sp.push({ x, y, r, c, lobes, drips, spray, dl: i * 0.05 });
    }
    this.t0 = performance.now(); this.endT = 0; if (!this.raf) this.raf = requestAnimationFrame(() => this.draw());
  },
  end() { this.endT = performance.now(); },
  clear() { this.sp = null; UI.inkOn = 0; $('ink').classList.remove('on'); },   // saiu da partida com a tela suja
  draw() {
    this.raf = 0; const cv = $('ink'), x = cv.getContext('2d'), now = performance.now(), t = (now - this.t0) / 1000; if (!this.sp || (this.endT && now - this.endT > 800)) { x.clearRect(0, 0, cv.width, cv.height); this.sp = null; return; }
    x.clearRect(0, 0, cv.width, cv.height);
    for (const s of this.sp) {
      const tt = t - s.dl; if (tt <= 0) continue; const pop = Math.min(1, tt / 0.12), k = pop * (1 + 0.12 * Math.sin(Math.min(1, tt / 0.3) * 3.14)), [cr, cg, cb] = s.c, fill = `rgb(${cr},${cg},${cb})`, dark = `rgb(${cr * 0.72 | 0},${cg * 0.72 | 0},${cb * 0.72 | 0})`;
      x.fillStyle = fill; x.beginPath(); x.arc(s.x, s.y, s.r * 0.75 * k, 0, 7); for (const l of s.lobes) { x.moveTo(s.x + l[0] * k + l[2] * k, s.y + l[1] * k); x.arc(s.x + l[0] * k, s.y + l[1] * k, l[2] * k, 0, 7); } for (const l of s.spray) { x.moveTo(s.x + l[0] * k + l[2], s.y + l[1] * k); x.arc(s.x + l[0] * k, s.y + l[1] * k, l[2], 0, 7); } x.fill();
      for (const d of s.drips) {   // escorrido: começa rápido, vai freando, com gota grossa na ponta
        const dt = tt - 0.15 - d.dl; if (dt <= 0) continue; const len = d.max * (1 - Math.exp(-dt * d.sp / d.max * 1.6)), X = s.x + d.dx, Y0 = s.y + s.r * 0.3, Y1 = Y0 + len, w = d.w;
        x.fillStyle = fill; x.beginPath(); x.moveTo(X - w, Y0); x.lineTo(X - w * 0.62, Y1); x.arc(X, Y1, w * 0.95, Math.PI, 0, true); x.lineTo(X + w, Y0); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(X - w * 0.3, Y1 - w * 0.2, w * 0.22, w * 0.4, 0, 0, 7); x.fill();
      }
      x.fillStyle = dark; x.globalAlpha = 0.35; x.beginPath(); x.ellipse(s.x + s.r * 0.12, s.y + s.r * 0.22, s.r * 0.62 * k, s.r * 0.5 * k, 0, 0, 7); x.fill(); x.globalAlpha = 1;   // volume: sombra embaixo
      x.fillStyle = 'rgba(255,255,255,.42)'; x.beginPath(); x.ellipse(s.x - s.r * 0.28, s.y - s.r * 0.32, s.r * 0.26 * k, s.r * 0.13 * k, -0.6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(s.x - s.r * 0.05, s.y - s.r * 0.42, s.r * 0.05 * k, 0, 7); x.fill();   // brilho de tinta molhada
    }
    this.raf = requestAnimationFrame(() => this.draw());
  },
};
// ---------- replay em câmera lenta da jogada final ----------
// Grava ~2 s do que está na tela; no fim da rodada troca o estado visível pelos quadros gravados só enquanto desenha.
const Replay = {
  buf: [], fr: null, on: false, pt: 0, t0: 0, t1: 0, sv: null, n: 0, after: null,
  rec() {
    if ((this.n++ & 1) || Game.mode === 'attract') return;
    this.buf.push({ pt: V.pot ? { h: V.pot.h, t: V.pot.t } : null, t: G.time, el: V.el, grid: V.grid.slice(), sl: V.slots.map((s, i) => { const p = rpos(i); return [s.al, p.x, p.y, p.d, p.m, s.stun, s.inv, s.shield, p.dash ? 1 : 0, s.sw]; }), b: V.bombs.map(b => Object.assign({}, b, { fly: b.fly ? Object.assign({}, b.fly) : null })), f: V.flames.map(f => Object.assign({}, f)), p: V.pus.map(q => Object.assign({}, q)) });
    while (this.buf.length && G.time - this.buf[0].t > 2.3) this.buf.shift();
  },
  start() {
    const B = this.buf; this.buf = []; if (V.mode >= 2 || B.length < 6 || Game.mode === 'attract' || V.win < 0 && !V.ld) return false;
    this.fr = B; this.t1 = B[B.length - 1].t; this.t0 = Math.max(B[0].t, this.t1 - 1.6); this.pt = this.t0; this.on = true; G.replay = true; G.replayP = 0; G.dropFx = -1; document.body.classList.add('rp'); return true;
  },
  stop() { if (!this.on) return; this.on = false; this.fr = null; G.replay = false; document.body.classList.remove('rp'); const a = this.after; this.after = null; if (a) a(); },
  step(dt) { if (!this.on) return; if (V.ph !== 'rend') { this.after = null; this.stop(); return; } this.pt += dt * 0.4; G.replayP = clamp((this.pt - this.t0) / Math.max(0.01, this.t1 - this.t0), 0, 1); if (this.pt >= this.t1) this.stop(); },
  apply() {
    if (!this.on) return; const F = this.fr; let k = 0; while (k < F.length - 1 && F[k + 1].t <= this.pt) k++; const f = F[k], me = Game.mode === 'client' ? Game.me : null;
    this.sv = { pt: V.pot, el: V.el, grid: V.grid.slice(), sl: V.slots.map(s => [s.al, s.x, s.y, s.d, s.m, s.stun, s.inv, s.shield, s.dash]), b: V.bombs, f: V.flames, p: V.pus, me: me ? [me.x, me.y, me.d, me.m, me.dashT] : null };
    const f2 = F[k + 1], u = f2 && f2.t > f.t ? clamp((this.pt - f.t) / (f2.t - f.t), 0, 1) : 0; V.el = f2 && f2.el != null ? f.el + (f2.el - f.el) * u : f.el; V.grid.set(f.grid); V.pot = f.pt; V.bombs = f.b; V.flames = f.f; V.pus = f.p;
    for (let i = 0; i < V.slots.length; i++) { const s = V.slots[i], a = f.sl[i]; if (!a) continue; s.al = a[0]; s.x = a[1]; s.y = a[2]; s.d = a[3]; s.m = a[4]; s.stun = a[5]; s.inv = a[6]; s.shield = a[7]; s.dash = a[8]; s.sw = a[9]; { const b = f2 && f2.sl[i]; if (b && a[0] && b[0] && Math.abs(b[1] - a[1]) + Math.abs(b[2] - a[2]) < 1.2) { s.x = a[1] + (b[1] - a[1]) * u; s.y = a[2] + (b[2] - a[2]) * u; } } if (me && i === Net.myI) { me.x = s.x; me.y = s.y; me.d = a[3]; me.m = a[4]; me.dashT = a[8] ? 0.1 : 0; } }
  },
  restore() {
    const v = this.sv; if (!v) return; this.sv = null; V.el = v.el; V.pot = v.pt; V.grid.set(v.grid); V.bombs = v.b; V.flames = v.f; V.pus = v.p;
    for (let i = 0; i < V.slots.length; i++) { const s = V.slots[i], a = v.sl[i]; s.al = a[0]; s.x = a[1]; s.y = a[2]; s.d = a[3]; s.m = a[4]; s.stun = a[5]; s.inv = a[6]; s.shield = a[7]; s.dash = a[8]; s.sw = a[9]; }
    if (v.me) { const m = Game.me; m.x = v.me[0]; m.y = v.me[1]; m.d = v.me[2]; m.m = v.me[3]; m.dashT = v.me[4]; }
  },
};
function rpos(i) { if (Game.mode === 'client' && i === Net.myI) { const m = Game.me; m.dash = m.dashT > 0 ? 1 : 0; return m; } return V.slots[i]; }

function request(type, cx, cy, dir) {
  if (isSim()) return type === 'v' ? reqRevenge(Game.li, cx, cy) : type === 'b' ? reqBomb(Game.li, cx, cy, false, dir) : reqAbility(Game.li, type, cx, cy, dir);
  Net.q.push([++Net.qseq, type, cx, cy, dir | 0]); if (Net.q.length > 5) Net.q.shift(); return true;
}
// ---------- toque adiantado e motivo de não dar para usar agora ----------
const BUF_MS = 180, HERE = 'aqui';   // quem aperta um instante antes de ser possível não perde o toque
const fresh = t => performance.now() - t < BUF_MS;
function dropIn(keep) { if (!keep || !fresh(In.bT)) In.bomb = false; if (!keep || !fresh(In.aT)) In.abil = false; }
const cdOver = s => s.cd <= (isSim() ? 0 : 0.05);
function bombWhy(s, p) {   // mesmas condições de reqBomb; '' = dá para usar
  const cx = Math.round(p.x), cy = Math.round(p.y), here = bombAtCell(cx, cy), front = bombAtCell(cx + DX[p.d], cy + DY[p.d]);
  if (here && s.glove && here.type === 0) return findLanding(cx, cy, p.d) ? '' : 'Sem espaço para arremessar';
  if (here || V.grid[idx(clamp(cx, 0, GW - 1), clamp(cy, 0, GH - 1))] !== EMPTY) return HERE;
  if (s.punch && front) return findLanding(Math.round(front.x), Math.round(front.y), p.d) ? '' : 'Sem espaço para o soco';
  if (s.curse === 3) return 'Maldição: você está sem bombas';
  return s.ice || ownBombs(s.i) < s.maxB ? '' : s.maxB > 1 ? 'Suas bombas já estão todas na arena' : 'Espere sua bomba explodir';
}
function abilWhy(s, p) {   // mesmas condições de reqAbility; 'cd' = recarregando
  const k = CHARS[s.ch].k, cx = Math.round(p.x), cy = Math.round(p.y), d = p.d & 3, ax = cx + DX[d], ay = cy + DY[d];
  if (k === 0) { const rb = V.bombs.find(b => b.o === s.i && b.type === 1); if (rb) return rb.fly ? 'cd' : ''; }
  if (k === 16 && s.sw) return '';
  if (!cdOver(s)) return 'cd';
  if (k === 0 || k === 8) return solidCell(cx, cy) || bombAtCell(cx, cy) ? 'Já tem uma bomba nesta casa' : '';
  if (k === 16) return bombAtCell(ax, ay) || bombAtCell(cx, cy) ? '' : 'Fique de frente para uma bomba';
  if (k === 1) return findLanding(cx, cy, d) ? '' : 'Sem espaço para lançar';
  if (k === 5) return s.shield ? 'Você já tem um escudo' : '';
  if (k === 6) return blinkTarget(cx, cy, d) ? '' : 'Sem casa livre à frente';
  if (k === 18) return V.bombs.some(b => b.o === s.i && (b.rc != null || b.type === 6)) ? 'Sua bomba ainda está quicando' : solidCell(ax, ay) || bombAtCell(ax, ay) || playerAtCell(ax, ay) ? 'Vire para um lado livre' : '';
  if (k === 20) { if (V.bombs.some(b => b.o === s.i && (b.hen || b.type === 9))) return 'Sua galinha ainda está correndo'; const H = henStart(cx, cy, d, s.i); return !H ? 'Vire para um lado livre' : henDist(H[0], H[1], s.i) < 0 ? 'Sem caminho livre até um adversário' : ''; }
  if (k === 19) return fireCells(cx, cy, d).length ? '' : 'Vire para um lado livre';
  if (k === 21) { for (let q = 0; q < 4; q++) if (inb(cx + DX[q], cy + DY[q]) && V.grid[idx(cx + DX[q], cy + DY[q])] === BLOCK) return ''; return 'Encoste num bloco para a mágica'; }
  if (k === 17) return hookTarget(cx, cy, d) ? '' : 'Mire num corredor livre com parede no fim';
  if (k === 12) return beamCells(cx, cy, d, false).length ? '' : 'Vire para um lado livre';
  if (k === 15) return V.bombs.some(b => b.o === s.i && b.type === 7) ? 'Seu clone ainda está correndo' : solidCell(ax, ay) || bombAtCell(ax, ay) || playerAtCell(ax, ay) ? 'Vire para um lado livre' : '';
  if (k === 13) { for (let q = 2; q <= 4; q++) if (!solidCell(cx + DX[d] * q, cy + DY[d] * q) && !bombAtCell(cx + DX[d] * q, cy + DY[d] * q)) return ''; return 'Sem casa livre à frente'; }
  return '';
}
function localUpdate(dt) {
  const mi = myIdx(); if (mi < 0) return;
  const s = V.slots[mi], p = rpos(mi);
  if (s.al) p.rv = 0;
  if (V.ph === 'play' && !s.al && s.rev && !V.pz && !Net.frozen) {   // vingança: anda pela borda e arremessa
    let ix = In.x, iy = In.y; if (!In.jon) { const k = In.keys; ix = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); iy = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0); }
    if (!p.rv) { perimStart(p); p.rv = 1; }
    perimMove(p, ix, iy, dt);
    if (In.bomb) { if (cdOver(s)) { In.bomb = false; request('v', Math.round(p.x), Math.round(p.y), p.d); } else if (!fresh(In.bT)) { In.bomb = false; UI.nope('bt-bomb'); } }
    In.abil = false; return;
  }
  if (p.gl && V.ph === 'play' && s.al) { if (V.pz || Net.frozen) { dropIn(false); return; } const g = p.gl; g.w = (g.w || 0) - dt; if (g.w <= 0) { const dx = g.x - p.x, dy = g.y - p.y, d = Math.abs(dx) + Math.abs(dy), st = g.v * dt; if (d <= st || (g.t -= dt) <= 0) { p.x = g.x; p.y = g.y; p.gl = null; } else { p.x += Math.sign(dx) * Math.min(Math.abs(dx), st); p.y += Math.sign(dy) * Math.min(Math.abs(dy), st); } } p.m = 0; p.dashT = 0; p.pdT = 0; p.tc = 0; dropIn(!V.pz); return; } else if (p.gl) p.gl = null;
  if (V.ph !== 'play' || !s.al || V.pz || s.stun || Net.frozen) { p.m = 0; p.dashT = 0; p.pdT = 0; p.tc = 0; dropIn((V.ph === 'play' || V.ph === 'count') && s.al && !V.pz && !Net.frozen); return; }
  if (Game.mode === 'client') { p.spd = s.spd; p.curse = s.curse; }
  let ix = In.x, iy = In.y;
  if (!In.jon) { const k = In.keys; ix = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); iy = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0); }
  if (Game.mode === 'client') p.hot = s.hot; if (V.mode === 1) In.bomb = In.abil = false;
  const r = updateMover(p, ix, iy, dt);
  if (p.m) { Game.stepT = (Game.stepT || 0) - dt; if (Game.stepT <= 0) { Game.stepT = 0.26; Au.play('step'); } }
  const cx = Math.round(p.x), cy = Math.round(p.y);
  Game.kickT -= dt;
  if (r.hit && V.mode !== 1 && (s.kick || CHARS[s.ch].k === 3) && Game.kickT <= 0) { Game.kickT = 0.25; request('p', cx, cy, p.d); Au.play('place', 0.8); }
  if (In.bomb) {
    const why = bombWhy(s, p);
    if (!why) { In.bomb = false; Game.bombAt = performance.now(); UI.obDid('b'); request('b', cx, cy, p.d); }
    else if (why === HERE && fresh(In.bT) && p.m && performance.now() - (Game.bombAt || 0) > 250 && ownBombs(s.i) < s.maxB) { }   // saindo da casa que ja tem bomba: o toque vale para a proxima casa (toque duplo parado, nao)
    else if (why === HERE || !fresh(In.bT)) { In.bomb = false; if (why !== HERE) UI.nope('bt-bomb', why); else if (performance.now() - (Game.bombAt || 0) > 400) UI.nope('bt-bomb'); }
  }
  const aw = In.abil ? abilWhy(s, p) : '';
  if (aw) { if (!fresh(In.aT)) { In.abil = false; UI.nope('bt-ab', aw === 'cd' ? '' : aw); } }
  else if (In.abil) {
    In.abil = false; UI.obDid('a');
    if (CHARS[s.ch].k === 6) { if (s.cd <= 0.05 && performance.now() > Game.dashLock) { const tg = blinkTarget(cx, cy, p.d); if (tg) { Game.dashLock = performance.now() + 900; if (request('a', cx, cy, p.d) !== false) { p.x = tg[0]; p.y = tg[1]; p.pdT = 0; Au.play('tele', 0.7); } } } }
    else if (CHARS[s.ch].k === 17) { if (s.cd <= 0.05 && performance.now() > Game.dashLock) { const tg = hookTarget(cx, cy, p.d); if (tg) { Game.dashLock = performance.now() + 900; if (request('a', cx, cy, p.d) !== false) { p.x = cx; p.y = cy; p.gl = { x: tg[0], y: tg[1], v: 13, t: 1.4, w: 0.16 }; p.pdT = 0; } } } }   // 0,16 s lancando a corda, depois e puxado
    else if (CHARS[s.ch].k === 2) { if (s.cd <= 0.05 && performance.now() > Game.dashLock) { Game.dashLock = performance.now() + 900; if (request('a', cx, cy, p.d) !== false) { p.dashT = 0.2; p.dashDir = p.d; } } }
    else request('a', cx, cy, p.d);
  }
}

// ---------- direcional: [raio, distância para começar, folga em graus para trocar de direção] do mais firme ao mais rápido ----------
const SENS = [[62, 17, 17], [50, 13, 14], [40, 10, 11], [31, 8, 8], [23, 6, 5]];
function stickDir(st, dx, dy, m, Q, D) {   // st.ax: 0 parado, 1 horizontal, 2 vertical
  if (m <= (st.ax ? D * 0.6 : D)) { st.x = st.y = 0; st.ax = 0; return; }   // para soltar é preciso voltar mais perto do centro: o dedo tremendo não anda e para
  let ux = dx / Math.min(m, Q[0]), uy = dy / Math.min(m, Q[0]); const ax = Math.abs(ux), ay = Math.abs(uy), g = Math.tan((45 + Q[2]) * Math.PI / 180);
  st.ax = st.ax === 1 ? (ay > ax * g ? 2 : 1) : st.ax === 2 ? (ax > ay * g ? 1 : 2) : ax >= ay ? 1 : 2;   // só troca quando o dedo passa claramente para o outro lado
  if (st.ax === 1 && ay > ax * 0.8) uy *= ax * 0.8 / ay; else if (st.ax === 2 && ax > ay * 0.8) ux *= ay * 0.8 / ax;
  st.x = ux; st.y = uy;
}
// área de teste nas configurações: a bolinha anda como o herói anda
const JT = { id: null, ox: 0, oy: 0, x: 0, y: 0, ax: 0, px: 50, py: 50, last: 0,
  move(e) { const Q = SENS[Game.sens] || SENS[1], dx = e.clientX - this.ox, dy = e.clientY - this.oy, m = Math.hypot(dx, dy); stickDir(this, dx, dy, m, Q, Q[1]); if (m > Q[0]) { this.ox += dx * (1 - Q[0] / m); this.oy += dy * (1 - Q[0] / m); } },
  loop(n) { if (JT.id == null) return; const el = $('joytest'); if (!el) { JT.id = null; return; } const dt = Math.min(0.05, (n - JT.last) / 1000); JT.last = n; const w = el.clientWidth - 26, h = el.clientHeight - 26; if (JT.ax === 1) JT.px = clamp(JT.px + Math.sign(JT.x) * 150 * dt, 0, w); if (JT.ax === 2) JT.py = clamp(JT.py + Math.sign(JT.y) * 150 * dt, 0, h); el.firstChild.style.transform = `translate(${JT.px}px,${JT.py}px)`; requestAnimationFrame(JT.loop); },
  init(box) { box.addEventListener('pointerdown', e => { const el = e.target.closest('#joytest'); if (!el) return; e.preventDefault(); el.classList.add('on'); this.id = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; this.ax = this.x = this.y = 0; this.last = performance.now(); try { el.setPointerCapture(e.pointerId); } catch (x) { } requestAnimationFrame(this.loop); }); box.addEventListener('pointermove', e => { if (e.pointerId === this.id) this.move(e); }); for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, e => { if (e.pointerId === this.id) this.id = null; }); box.addEventListener('touchmove', e => { if (e.target.closest('#joytest')) e.preventDefault(); }, { passive: false }); },
};

// ---------- última sala: quem caiu, fechou o jogo ou teve a página reiniciada pelo celular volta para o mesmo lugar ----------
const Last = {
  t: 0, save() { if (!Net.code || (Game.mode !== 'host' && Game.mode !== 'client')) return; const o = JSON.stringify({ c: Net.code, g: Net.gen, m: V.slots.filter(s => s.k === 'h').length, h: Game.mode === 'host' ? 1 : 0, t: Date.now(), o: Game.mode === 'host' ? Game.opt : 0, k: Game.mode === 'host' ? Game.rank : 0 }); try { localStorage.setItem('boom.room', o); sessionStorage.setItem('boom.tab', o); } catch (e) { } },
  tick(dt) { if ((this.t -= dt) > 0) return; this.t = 4; this.save(); },
  read(tab) { try { const o = JSON.parse((tab ? sessionStorage : localStorage).getItem(tab ? 'boom.tab' : 'boom.room') || 'null'); if (o && /^\d{3}$/.test(o.c) && Date.now() - o.t < (o.h ? 10 : 30) * 60000) return o; } catch (e) { } return null; },
  drop(all) { try { sessionStorage.removeItem('boom.tab'); if (all) localStorage.removeItem('boom.room'); } catch (e) { } },
  async back(o) {
    if (!o || Game.mode !== 'attract') return; if (!o.h) return joinRoom(o.c, 1, o.g | 0);
    if (HOSTED) { busy(true); toast('Procurando a sala ' + o.c + '…', 9000); let g = -1; for (let k = 0; k < (o.m > 1 && Date.now() - o.t < 60000 ? 4 : 1) && g < 0 && Game.mode === 'attract'; k++) { if (k) await sleep(1300); g = await probe(o.c, o.g | 0, (o.g | 0) + 3); } busy(false); if (Game.mode !== 'attract') return; if (g >= 0) return joinRoom(o.c, 1, g); }   // enquanto eu estava fora outro celular assumiu a sala: volto como jogador
    busy(true); toast('Reabrindo a sala ' + o.c + '…', 9000); let ch = null; for (let k = 0; k < 12 && !(ch = await openChan(o.c, true, o.g | 0)) && Net.lastErr === 'unavailable-id'; k++) await sleep(1500);   // o servidor de salas leva um instante para soltar o número
    busy(false); if (!ch) { this.drop(1); UI.backBtn(); return toast('Não deu para reabrir a sala ' + o.c + '. Crie uma nova.', 4000); }
    if (o.o) for (const k in Game.opt) if (typeof o.o[k] === 'number') Game.opt[k] = o.o[k]; if (o.k && typeof o.k === 'object') Game.rank = o.k; hostOn(ch, o.c, o.g | 0); toast('Sala ' + o.c + ' reaberta. Quem estava nela volta sozinho.', 4500);
  },
};
UI.backBtn = function () { const b = $('b-back'); if (!b) return; const o = Game.mode === 'attract' ? Last.read() : null; b.classList.toggle('hide', !o); if (o) { const t = $('b-back-t') || b; t.textContent = (o.h && !(o.m > 1) ? 'Reabrir a sala ' : 'Voltar para a sala ') + o.c; } };
UI.recon = function (k) { const p = $('rc-t'); if (!p || UI.rcK === k) return; UI.rcK = k; p.textContent = k === 3 ? 'O celular do anfitrião saiu do jogo. Passando a partida para outro celular, sem perder nada…' : k === 2 ? 'O jogo do anfitrião foi fechado. Se ele abrir de novo e reabrir a sala, você volta sozinho.' : 'Estamos ligando você de volta na sala. Se demorar, peça para o anfitrião deixar o jogo aberto na tela: se o celular dele bloqueia, a partida para para todos.'; };
// pedidos de volta, para o anfitrião: na partida, na pausa e na sala
UI.reqs = function () {
  const L = Game.mode === 'host' && V.ph !== 'lobby' ? (Net.req || []) : [], ask = L.filter(q => q.slot >= 0), sig = JSON.stringify([ask, V.pz ? 1 : 0]);
  for (const q of L) if (q.slot < 0 && !(UI.reqSeen = UI.reqSeen || {})[q.pid]) { UI.reqSeen[q.pid] = 1; if (!Net.deny[q.pid]) toast(q.nm + ' entrou na sala e joga na próxima partida.', 3400); }
  if (sig === UI.reqSig) return; const more = ask.length > (UI.reqN || 0); UI.reqSig = sig; UI.reqN = ask.length; if (more) { Au.play('pick'); Au.buzz(30); }
  const h = ask.map(q => { const was = V.slots[q.slot].nm; return `<div class="reqcard">${avatar(q.ch, colOf(q.slot), 'sm')}<div><b>${esc(q.nm)} quer voltar</b><small>${was.toLowerCase() === q.nm.toLowerCase() ? 'Continua do lugar onde caiu' : 'No lugar de ' + esc(was)}</small></div><button class="btn rq-n" data-p="${esc(q.pid)}" data-y="0">Recusar</button><button class="btn pri rq-y" data-p="${esc(q.pid)}" data-y="1">Aceitar</button></div>`; }).join('');
  const pz = $('pz-req'), hr = $('hreq'); if (pz) pz.innerHTML = V.pz ? h : ''; if (hr) hr.innerHTML = V.pz ? '' : h.replace(/>Recusar</g, ' aria-label="Recusar">✕<');
};
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.reqcard button'); if (!b) return; e.preventDefault(); e.stopPropagation(); Au.play('click'); netAccept(b.dataset.p, b.dataset.y === '1'); }, true);

// ---------- fluxo ----------
function clearWorld() { for (const s of V.slots) { s.al = 0; s.w = 0; } V.bombs.length = 0; V.flames.length = 0; V.pus.length = 0; V.win = -1; V.mwin = -1; V.mode = 0; V.mons = []; V.boss = null; V.pot = null; V.door = null; V.nl = 0; V.res = 0; }
function startAttract() { Game.mode = 'attract'; for (const s of V.slots) { s.k = s.i < 4 ? 'b' : '-'; s.peer = null; s.ch = s.i; s.nm = CHARS[s.i].name; } simSetupMatch(Game.abMap == null ? (Game.abMap = abHomeMap()) : Game.abMap, 1); }
function goHome(msg) { Last.save(); Last.drop(Game.mode === 'host'); netLeave(); startAttract(); UI.backBtn(); UI.reqSeen = {}; UI.reqSig = ''; UI.reqN = 0; { const q = $('hreq'); if (q) q.innerHTML = ''; } G.inGame = false; Ink.clear(); evilSet(false); UI.setPz = false; show('emos', false); fitCamera(); show('home', true); show('lobby', false); show('hud', false); show('end', false); show('banner', false); show('settings', false); show('heroes', false); show('joinbox', false); show('adj', false); show('pause', false); show('adv', false); show('advr', false); show('mintro', false); UI.miT = 0; document.body.classList.remove('hotp'); UI.pzWas = false; UI.obOn = false; show('ob', false); $('hud').classList.remove('obon', 'ob-j', 'ob-b', 'ob-a'); document.body.classList.remove('ing'); confetti(false); if (msg) toast(msg); }
function goSolo() { Game.mode = 'solo'; if (Game.opt.bots < 1) Game.opt.bots = 2; if (uiNovato()) Game.opt.bots = 1; /* quem nunca jogou começa contra bots fáceis */ clearWorld(); V.ph = 'lobby'; }
async function createRoom() {
  if (!Net.room) return toast('Multiplayer indisponível nesta visualização.');
  busy(true);
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code, ch;
  for (let k = 0; k < 10; k++) { code = String((Math.random() * 1000) | 0).padStart(3, '0'); ch = await openChan(code, true); if (ch || Net.lastErr !== 'unavailable-id') break; }   // código já em uso por outra sala: sorteia outro
  busy(false);
  if (!ch) return toast('Não foi possível criar a sala agora. Confira a internet e tente de novo.');
  hostOn(ch, code);
}
function hostOn(ch, code, g) {
  Net.gen = g | 0; Game.li = 0; Net.chan = ch; Net.code = code; Net.jt = Date.now(); Net.n = 0; Net.sendT = 0; Net.req = []; Net.deny = {};
  ch.presence({ v: 1, host: 1, nm: Game.name, ch: Game.ch, jt: Net.jt, pid: Net.gid });
  Game.mode = 'host'; clearWorld(); V.ph = 'lobby'; Last.save();
}
async function joinRoom(code, again, g0) {
  code = String(code || '').replace(/[^0-9]/g, '');
  if (code.length !== 3) return toast('Digite o número de 3 dígitos da sala.');
  if (!Net.room) return toast('Multiplayer indisponível nesta visualização.');
  busy(true);
  if (again) toast('Voltando para a sala ' + code + '…', 9000);
  let ch = null; for (let k = 0, n = again ? 8 : 3; k < n && !(ch = await joinChan(code, g0 | 0)) && Net.lastErr === 'peer-unavailable'; k++) if (k < n - 1) await sleep(1200);   // o celular do anfitrião pode estar voltando neste instante: insiste antes de dizer que a sala não existe
  if (!ch) { busy(false); UI.backBtn(); return toast(Net.lastErr === 'peer-unavailable' ? (again ? 'A sala ' + code + ' não está aberta agora. O anfitrião precisa estar com o jogo aberto na tela.' : 'Sala não encontrada. Confira o código e veja se o anfitrião está com o jogo aberto.') : Net.lastErr === 'timeout' ? 'A sala não respondeu. Peça para o anfitrião deixar o jogo aberto na tela e tente de novo.' : 'Não foi possível conectar agora. Confira a internet e tente de novo.', 5000); }
  Net.jt = Date.now(); Net.ackEp = -1; Net.em = [0, 0]; Net.q = [];
  ch.presence({ v: 1, nm: Game.name, ch: Game.ch, jt: Net.jt, r: -1, pid: Net.gid });
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) { await sleep(200); for (const p of ch.peers()) if (!(p.isMe && p.sameTab) && p.presence && p.presence.host && p.presence.g) ok = true; }
  busy(false);
  if (!ok) { ch.leave(); return toast('A sala não respondeu. Peça para o anfitrião deixar o jogo aberto na tela e tente de novo.', 5000); }
  Net.chan = ch; Net.code = code; Net.gen = ch.gen | 0; Net.mig = null; Net.hpid = ''; Net.seenT = performance.now(); Net.lastN = -1; Net.lostT = 0; Net.myI = -1; V.epoch = -1; clearWorld(); V.ph = 'lobby'; Game.mode = 'client'; Last.save(); show('joinbox', false); toast('Você está na sala ' + code + '.');
}
function startMatch() {
  const md = Game.opt.mode | 0; if (V.slots.filter(s => s.k !== '-').length < (md === 2 ? 1 : 2)) return toast('É preciso pelo menos 2 participantes.');
  for (const s of V.slots) { s._ack = -1; s.away = 0; }
  simSetupMatch(Game.opt.map, Math.max(0, Game.opt.bots - 2), Game.opt.time, Game.opt.wins, Game.opt.shuf, Game.opt.teams, Game.opt.rev, md, Game.opt.bots === 1);
}
function lobbyBuild() {
  Game.li = 0; const hs = [{ peer: Net.gid, nm: Game.name, ch: Game.ch, jt: -1 }];
  if (Game.mode === 'host') { for (const p of Net.chan.peers()) { if (p.isMe && p.sameTab) continue; const pr = p.presence; if (!pr || pr.v !== 1 || pr.host || p.stale) continue; hs.push({ peer: pidOf(p), nm: cleanName(pr.nm), ch: clamp(pr.ch | 0, 0, NCH - 1), jt: +pr.jt || 0, rd: pr.rd ? 1 : 0, tm: Array.isArray(pr.tm) ? pr.tm : null }); } hs.sort((a, b) => a.jt - b.jt); }
  const size = clamp(Game.opt.size | 0, 2, NS), used = hs.slice(0, size).map(h => h.ch), free = CHARS.map((c, i) => i).filter(c => !used.includes(c)); let fi = 0;
  for (let i = 0; i < NS; i++) {
    const s = V.slots[i], h = i < size ? hs[i] : null;
    if (h) { s.k = 'h'; s.peer = h.peer; s.nm = h.nm; s.ch = h.ch; }
    else if (i < size && Game.opt.bots > 0 && Game.opt.mode !== 2) { s.k = 'b'; s.peer = null; s.ch = free.length ? free[fi++ % free.length] : i; s.nm = CHARS[s.ch].name; }
    else { s.k = '-'; s.peer = null; s.nm = ''; }
    s.rd = h ? (h.rd ? 1 : 0) : 1;
    if (h && h.tm && h.tm[0] > 0 && Game.tmSeen[h.peer] !== h.tm[0]) { Game.tmSeen[h.peer] = h.tm[0]; Game.tmMap['h:' + h.peer] = h.tm[1] & 1; }   // o jogador pediu para trocar de time
    { const tk = s.k === 'h' ? 'h:' + s.peer : 'b:' + i; s.tm = Game.tmMap[tk] != null ? Game.tmMap[tk] : i & 1; }
    s.al = 0;
  }
}

// ---------- ranking da sala (torneio) ----------
function rankUpdate() {
  if (V.mode >= 2) return;   // aventura e chefão não contam para o ranking da sala
  const win = V.mwin >= 0 ? V.slots[V.mwin] : null;
  for (const s of V.slots) { if (s.k === '-') continue; const key = s.k === 'h' ? 'h:' + s.peer : 'b:' + s.nm, r = Game.rank[key] || (Game.rank[key] = { nm: s.nm, ch: s.ch, mw: 0, rw: 0, mp: 0 }); r.key = key; r.nm = s.nm; r.ch = s.ch; r.mp++; r.rw += s.w; if (win && (s === win || (V.teams && teamOf(s.i) === teamOf(win.i)))) r.mw++; }
}
function rankList() { return Object.values(Game.rank).sort((a, b) => b.mw - a.mw || b.rw - a.rw).slice(0, 8).map(r => [r.nm, r.ch, r.mw, r.rw, r.mp, r.key || '']); }
function rankHtml() {
  const L = isSim() ? rankList() : (Net.rk || []); if (!L.length) return '';
  return '<div class="rank"><span>Ranking da sala</span>' + L.map((r, i) => `<div><b>${i + 1}º</b>${avatar(clamp(r[1] | 0, 0, NCH - 1), 'transparent', 'sm')}<em>${esc(cleanName(r[0]))}</em><u>${r[2] | 0} ${(r[2] | 0) === 1 ? 'partida ganha' : 'partidas ganhas'} · ${r[3] | 0} ${(r[3] | 0) === 1 ? 'rodada' : 'rodadas'}</u></div>`).join('') + '</div>';
}

// ---------- eventos do jogo ----------
function distToMe(x, y) { const i = myIdx(); if (i < 0) return 99; const p = rpos(i); return Math.abs(p.x - x) + Math.abs(p.y - y); }
function onBoom(f) { const d = distToMe(f.x, f.y), bt = f.bt | 0, at = bt === 5; Au.play(bt === 1 ? 'boomR' : bt === 3 ? 'boomM' : at ? 'boomA' : bt === 6 ? 'boomS' : 'boom', at ? 1 : clamp(1.1 - d * 0.06, 0.35, 1)); if (at) G.shake = Math.max(G.shake, 0.9); if ((d < 5 || at) && Game.mode !== 'attract') Au.buzz(at ? [90, 40, 160] : d < 2.5 ? 70 : 35); }
function onPickup(i, type) { if (i === myIdx()) { Au.play('pick'); if (type !== 7) toast(PU_NAMES[type] || 'Item', type > 8 ? 1500 : 900); Au.buzz(20); } }   // a maldição é anunciada em syncPlayers, com o efeito sorteado
function onDeath(i) { const nr = i === myIdx() ? 1 : clamp(1.15 - distToMe(V.slots[i].x, V.slots[i].y) * 0.12, 0.2, 1); if (nr > 0.6) G.hs = 0.16; G.shake = Math.max(G.shake, 0.4 * nr); const fl = $('flash'); if (fl && i === myIdx()) { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); } if (Fala.gI !== i || performance.now() - Fala.gT > 80) Au.play('die'); if (i === myIdx()) Au.buzz([120, 60, 180]); }
function evilSet(on) { Game.evilT = on ? performance.now() + 5000 : 0; const b = $('bt-emo'); if (b) { b.textContent = on ? '😈' : '😀'; b.classList.toggle('evil', !!on); } show('bt-ri', !!on); }
// só quem venceu vê as duas risadas (replay, dança e pódio), fora da área do aviso; vale um toque por vitória: escolheu uma, somem as duas
function provSet() {
  const mi = myIdx(), w = V.ph === 'mend' ? V.mwin : V.win, fim = V.ph === 'rend' || V.ph === 'mend'; if (!fim) UI.pvU = false;
  show('prov', fim && !UI.pvU && mi >= 0 && Game.mode !== 'attract' && w >= 0 && teamOf(w) === teamOf(mi)); $('prov').classList.toggle('fim', V.ph === 'mend'); if (fim) evilSet(false);
}
function provHit(id) { if (UI.pvU) return; UI.pvU = true; show('prov', false); emote(id, true); }
function emote(id, win) { if (id >= 4) { if (!win && !(Game.evilT > performance.now())) return; evilSet(false); } else Au.play('emo'); const i = myIdx(); if (i < 0) return; if (isSim()) { const s = V.slots[i]; s.e = [s.e[0] + 1, id]; } else { Net.em = [Net.em[0] + 1, id]; const s = V.slots[i]; G.eSeen[i] = s.e[0]; G.emoT[i] = 2.4; UI.labs[i].textContent = EMOTES[id]; UI.labs[i].className = 'lab emo'; } }

function togglePause() { const i = myIdx(); if (i < 0) return; if (isSim()) simTogglePause(i); else { Net.q.push([++Net.qseq, 'z', 0, 0, 0]); if (Net.q.length > 5) Net.q.shift(); } }

// ---------- tela cheia ----------
function toggleFull() {
  const d = document, el = d.documentElement, cur = d.fullscreenElement || d.webkitFullscreenElement;
  try {
    if (cur) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return toast('No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início" para jogar em tela cheia.', 6000);
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && p.then) p.then(() => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => toast('Este navegador não liberou a tela cheia.'));
  } catch (e) { toast('Este navegador não liberou a tela cheia.'); }
}

// ---------- interface ----------
let toastTimer = 0, bannerTimer = 0;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }
function bannerSet(html, ms, cls = '') { const b = $('banner'); b.innerHTML = html; b.className = cls; void b.offsetWidth; b.classList.add('pop'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => show('banner', false), ms); }
function banner(msg, ms = 900, small = '', cls = '') { bannerSet(`<b>${esc(msg)}</b>${small ? `<span>${esc(small)}</span>` : ''}`, ms, cls); }
function busy(on) { for (const id of ['b-solo', 'b-create', 'b-join', 'b-go']) $(id).disabled = on; }
function avatar(ch, col, cls = '') { const src = G.portraits[ch]; return `<span class="av ${cls}" style="border-color:${col};background:${CHARS[ch].col}">${src ? `<img src="${src}" alt="">` : esc(CHARS[ch].name[0])}</span>`; }

UI.init = function () {
  const L = $('labels'); for (let i = 0; i < NS; i++) { const d = document.createElement('div'); d.className = 'lab'; d.style.display = 'none'; d.style.color = colOf(i); L.appendChild(d); UI.labs.push(d); }
  try { Game.name = cleanName(localStorage.getItem('boom.nm') || 'Jogador'); Game.ch = clamp(parseInt(localStorage.getItem('boom.ch')) || 0, 0, NCH - 1); Au.on = localStorage.getItem('boom.snd') !== '0'; Au.vib = localStorage.getItem('boom.vib') !== '0'; Mu.on = localStorage.getItem('boom.mus') !== '0'; Game.cam = clamp(parseInt(localStorage.getItem('boom.cam')) || 0, 0, 2); Game.joy = clamp(parseInt(localStorage.getItem('boom.joy2')) || 0, 0, 1); { const sv = parseInt(localStorage.getItem('boom.sens3')), old = parseInt(localStorage.getItem('boom.sens2')); Game.sens = clamp(isNaN(sv) ? (isNaN(old) ? 1 : old) : sv, 0, 4); Game.qLock = localStorage.getItem('boom.q') !== null; }   /* quem escolheu a qualidade fica com ela */ } catch (e) { }
  $('nm').value = Game.name === 'Jogador' ? '' : Game.name;
  $('nm').addEventListener('input', () => { Game.name = cleanName($('nm').value); try { localStorage.setItem('boom.nm', Game.name); } catch (e) { } });
  uiOptLoad(); UI.renderChars();
  const tap = (id, fn) => $(id).addEventListener('click', e => { Au.init(); Au.play('click'); fn(e); });
  tap('b-solo', () => goSolo());
  tap('b-create', () => { if (Game.name === 'Jogador') UI.askName(); else createRoom(); });
  tap('b-join', () => { UI.openJoin(); try { $('code').focus(); } catch (e) { } }); tap('b-joinx', () => show('joinbox', false));
  $('code').addEventListener('input', () => { const el = $('code'), v = el.value.replace(/[^0-9]/g, '').slice(0, 3); if (v !== el.value) el.value = v; UI.codeDraw(); if (v.length === 3) { try { el.blur(); } catch (e) { } } });
  UI.initDesign(tap); modeUiInit(tap);
  tap('b-go', () => joinRoom($('code').value));
  $('code').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('b-go').disabled) joinRoom($('code').value); });
  tap('b-full', () => toggleFull());
  tap('b-how', () => show('how', true)); tap('b-howx', () => show('how', false)); tap('b-howx2', () => show('how', false));
  tap('b-start', () => startMatch());
  tap('b-ready', () => { Game.ready = !Game.ready; UI.sig.lobby = ''; });
  tap('b-leave', () => goHome()); tap('b-back', () => Last.back(Last.read())); tap('rc-try', () => { if (Net.chan && Net.chan.retry) Net.chan.retry(); toast('Tentando de novo…'); }); tap('rc-out', () => goHome());
  tap('b-pause', () => togglePause()); tap('b-resume', () => togglePause());
  tap('b-set', () => UI.openSettings()); tap('b-opts', () => { if (isSim()) { clearWorld(); V.ph = 'lobby'; } }); tap('b-hset', () => UI.openSettings()); tap('b-lset', () => UI.openSettings()); tap('pz-set', () => UI.openSettings()); tap('pz-quit', () => { if (V.mode === 3) advQuit(); else goHome(); });
  tap('b-hero', () => UI.openHeroes()); tap('b-hback', () => UI.openHeroes(false)); tap('b-hok', () => UI.openHeroes(false)); tap('hs-prev', () => UI.pickChar(Game.ch - 1)); tap('hs-next', () => UI.pickChar(Game.ch + 1));
  { let sx = null; const st = $('hs-pic'); st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); st.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 36) { Au.play('click'); UI.pickChar(Game.ch + (dx < 0 ? 1 : -1)); } }, { passive: true }); }
  $('nm').addEventListener('keydown', e => { if (e.key === 'Enter') $('nm').blur(); });
  // toque duplo: o segundo toque cairia num botão da tela que acabou de abrir embaixo do dedo
  { let l = null; const key = e => { const b = e.target.closest && e.target.closest('button'); return b ? b.id || b.className + (b.dataset.k || '') + (b.dataset.v || b.dataset.c || '') : ''; };
    document.addEventListener('click', e => { if (!e.isTrusted || !e.detail) return; const n = performance.now(); if (n < (UI.eat || 0)) { e.stopPropagation(); e.preventDefault(); return; } const k = key(e), dup = l && n - l.t < 350 && Math.abs(e.clientX - l.x) < 30 && Math.abs(e.clientY - l.y) < 30 && l.k && k && k !== l.k; if (dup) { e.stopPropagation(); e.preventDefault(); } else l = { t: n, x: e.clientX, y: e.clientY, k }; }, true); }
  document.addEventListener('pointerdown', e => { if (V.ph === 'rend' && !e.target.closest('button,.modal,#prov') && UI.skip()) UI.eat = performance.now() + 400; }, { capture: true, passive: true });
  tap('b-again', () => { if (!isSim()) return; clearWorld(); V.ph = 'lobby'; if (Game.mode === 'solo') { lobbyBuild(); startMatch(); } });   // solo: revanche na hora, com as mesmas opções
  tap('b-exit', () => goHome());
  $('bt-bomb').innerHTML = `<img src="${G.icons[0]}" alt=""><b id="bb-n"></b>`;
  $('how-list').innerHTML = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14, 7].map((t, j) => `<div class="pu"><img src="${G.icons[t]}" style="background:${PU_BG[t]}" alt=""><span>${['Mais uma bomba ao mesmo tempo', 'Explosão alcança mais longe', 'Você anda mais rápido', 'Aguenta uma explosão', 'Chuta bombas ao encostar nelas', 'Explosão atravessa blocos', 'Aperte bomba de novo em cima dela para arremessar', 'Aperte bomba de frente para uma bomba e ela voa longe', 'Raro: sua próxima bomba é atômica, cruza a arena inteira e atravessa blocos', 'Raro: rouba itens do adversário mais próximo', 'Bomba de tinta: suja a tela de todos os adversários por 3 segundos', 'Casca de banana: fica no chão onde você pegou; quem pisar escorrega até bater', 'Bomba saltitante: sua próxima bomba sai pulando três vezes para a frente antes de explodir', 'Maldição por 10 segundos (lento, rápido demais, sem bombas ou soltando sem parar); passa para quem você encostar'][j]}</span></div>`).join('');
  $('how-maps').innerHTML = MAPLIST.map(m => `<s class="m${m}"></s><span><b>${MAPS[m]}</b>${ABHZ[m]}</span>`).join('');
  // controles
  const jz = $('joyzone'), joy = $('joy'), knob = $('joyk');
  const hasTouch = 'ontouchstart' in window;
  // direção sai do ângulo do dedo em relação ao centro. SENS: raio do direcional, quanto o dedo precisa andar para começar, e a folga (graus) para trocar de direção
  const jset = (x, y) => {
    const Q = SENS[Game.sens] || SENS[1], R = Q[0], D = Q[1] + (In.fix ? 2 : 0); let dx = x - In.ox, dy = y - In.oy; const m = Math.hypot(dx, dy);
    if (m > R) { if (!In.fix) { In.ox += dx * (1 - R / m); In.oy += dy * (1 - R / m); joy.style.left = In.ox + 'px'; joy.style.top = In.oy + 'px'; } dx *= R / m; dy *= R / m; }
    const k = 40 / R; knob.style.transform = `translate(calc(-50% + ${dx * k}px),calc(-50% + ${dy * k}px))`;
    stickDir(In, dx, dy, m, Q, D);
  };
  // tocar em cima do direcional parado usa o centro dele (responde na hora, como um controle físico); tocar longe cria o direcional sob o dedo
  const jstart = (id, x, y) => { Au.init(); let cx = x, cy = y, fix = false; if (!In.jon) { const r = joy.getBoundingClientRect(), bx = r.left + r.width / 2, by = r.top + r.height / 2; fix = Game.joy === 1; if (fix) { cx = bx; cy = by; } } In.jid = id; In.jon = true; In.fix = fix; In.ax = 0; In.ox = cx; In.oy = cy; In.x = In.y = 0; joy.style.left = cx + 'px'; joy.style.top = cy + 'px'; joy.classList.add('on'); knob.style.transform = 'translate(-50%,-50%)'; if (fix) jset(x, y); };
  const jend = () => { In.jon = false; In.fix = false; In.jid = null; In.x = In.y = 0; joy.classList.remove('on'); joy.style.left = ''; joy.style.top = ''; knob.style.transform = ''; };
  // toque (iPhone e Android): eventos de toque diretos, os mais confiáveis
  const held = e => In.jon && [...e.touches].some(t => t.identifier === In.jid);
  // a 2nd finger in the zone must not steal the stick from a finger that is still down
  jz.addEventListener('touchstart', e => { e.preventDefault(); if (held(e)) return; const t = e.changedTouches[0]; if (t) jstart(t.identifier, t.clientX, t.clientY); }, { passive: false });
  // a finger that is still down after jend() (HUD hidden, blur, rotation) takes the stick back as soon as it moves
  jz.addEventListener('touchmove', e => { e.preventDefault(); if (!In.jon) { const t = e.changedTouches[0]; if (t && !$('controls').classList.contains('hide')) jstart(t.identifier, t.clientX, t.clientY); return; } for (const t of e.changedTouches) if (t.identifier === In.jid) jset(t.clientX, t.clientY); }, { passive: false });
  const tend = e => { if (!In.jon) return; for (const t of e.changedTouches) if (t.identifier === In.jid) jend(); };
  jz.addEventListener('touchend', tend); jz.addEventListener('touchcancel', tend);
  // safety net: if the stick's finger is no longer on the screen (lost touchend), release it on the next touch event anywhere
  const sane = e => { if (In.jon && typeof In.jid === 'number' && ![...e.touches].some(t => t.identifier === In.jid)) jend(); };
  for (const t of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(t, sane, { capture: true, passive: true });
  // mouse (computador)
  const isT = e => hasTouch && e.pointerType === 'touch';
  jz.addEventListener('pointerdown', e => { if (isT(e)) return; jstart('m' + e.pointerId, e.clientX, e.clientY); try { jz.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); });
  jz.addEventListener('pointermove', e => { if (isT(e) || !In.jon || In.jid !== 'm' + e.pointerId) return; jset(e.clientX, e.clientY); });
  const pend = e => { if (isT(e) || In.jid !== 'm' + e.pointerId) return; jend(); };
  addEventListener('pointerup', pend); addEventListener('pointercancel', pend);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) return; jend(); In.keys = {}; In.bomb = In.abil = false; Mu.stop(); if (Game.mode === 'solo' && !V.pz && (V.ph === 'play' || V.ph === 'count')) { V.pz = true; V.pzBy = 0; } });   // o laço para em segundo plano: a música tem de parar aqui, e o solo volta pausado
  UI.jend = jend;
  // :active não acende para o segundo dedo: a resposta do botão é uma classe própria
  const press = (id, fn) => { const b = $(id), off = () => b.classList.remove('dn'); b.addEventListener('pointerdown', e => { Au.init(); fn(); b.classList.add('dn'); e.preventDefault(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off); addEventListener('blur', off); };
  const hitB = () => { In.bomb = true; In.bT = performance.now(); }, hitA = () => { In.abil = true; In.aT = performance.now(); };
  press('bt-bomb', hitB); press('bt-ab', hitA);
  // com o polegar no direcional o navegador não gera clique para o segundo dedo: pausa e configurações respondem ao próprio toque
  for (const id of ['b-pause', 'b-set']) $(id).addEventListener('touchend', e => { const t = e.changedTouches[0], r = $(id).getBoundingClientRect(); if (!t || !e.cancelable || t.clientX < r.left - 12 || t.clientX > r.right + 12 || t.clientY < r.top - 12 || t.clientY > r.bottom + 12) return; e.preventDefault(); $(id).click(); }, { passive: false });
  press('bt-emo', () => { if (Game.evilT > performance.now()) { emote(4); show('emos', false); return; } if (Game.evilT) evilSet(false); show('emos', $('emos').classList.contains('hide')); });
  press('pv-ev', () => provHit(4)); press('pv-ri', () => provHit(5));
  press('bt-ri', () => { emote(5); show('emos', false); });
  $('emos').innerHTML = EMOTES.slice(0, 4).map((e, i) => `<button data-e="${i}">${e}</button>`).join('');
  $('emos').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; emote(+b.dataset.e); show('emos', false); e.preventDefault(); });
  addEventListener('keydown', e => {
    const open = ['settings', 'how', 'joinbox', 'namebox', 'adj', 'heroes'].find(id => !$(id).classList.contains('hide'));
    if (e.code === 'Escape' && open) { if (open === 'settings') UI.closeSettings(); else show(open, false); return; }
    if (e.key === 'Enter' && open === 'joinbox' && e.target.id !== 'code' && !e.target.closest('button') && !$('b-go').disabled) { joinRoom($('code').value); return; }
    if (e.target.tagName === 'INPUT' || open) return; In.keys[e.code] = true; if (!Au.ctx) Au.init(); if (e.code.startsWith('Arrow')) e.preventDefault();
    const onBtn = !!e.target.closest('button'), game = G.inGame && !V.pz; if (e.code === 'Space' && game) e.preventDefault();
    if (e.repeat) return;   // tecla segurada não repete: o Detonador plantava e detonava em cima de si mesmo
    if (V.ph === 'rend' && (e.code === 'Space' || e.code === 'Enter')) return UI.skip();
    if (e.code === 'Enter' && !onBtn && Game.mode === 'solo') { if (V.ph === 'mend') $('b-again').click(); else if (V.ph === 'lobby') $('b-start').click(); return; }
    if (e.code === 'Space' && game) hitB(); if ((e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && game) hitA(); if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 4) emote(n - 1); }
  });
  addEventListener('keyup', e => { In.keys[e.code] = false; });
  addEventListener('blur', () => { In.keys = {}; jend(); });
  addEventListener('pagehide', jend); addEventListener('orientationchange', jend);
  document.addEventListener('contextmenu', e => e.preventDefault());
  for (const t of ['touchend', 'click']) document.addEventListener(t, () => Au.init(), { passive: true });
  const hashJoin = () => { const m = /^#sala-([0-9]{3})$/i.exec(location.hash || ''); if (m && Game.mode === 'attract' && !Last.read(1)) { $('code').value = m[1]; UI.openJoin(true); } }; hashJoin(); addEventListener('hashchange', hashJoin);
};
UI.netReady = function () { const ok = !!Net.room; UI.backBtn(); if (ok && HOSTED) { const o = Last.read(1); if (o && Game.mode === 'attract') setTimeout(() => Last.back(o), 300); } $('b-create').disabled = !ok; $('b-join').disabled = !ok; $('netmsg').textContent = ok ? 'Crie uma sala e chame até 5 pessoas' : 'Não funciona nesta visualização'; };
// ---------- ícones e pequenos componentes ----------
const AB_ICONS = {
  0: '<circle cx="10" cy="15" r="6"/><path d="M13.6 10.4l2.2-2.2" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M17 3.2a5.4 5.4 0 0 1 3.8 3.8M16.4 6.4a2.2 2.2 0 0 1 1.3 1.3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
  1: '<circle cx="18" cy="16.5" r="4"/><path d="M3.5 18C4 9.5 9 5 15 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 4.4"/><path d="M12.6 2.8l4.2 3.2-3.8 3.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  5: '<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.400-8-5-8-10v-6z"/><path d="M8.4 12l2.6 2.6 4.8-5.200" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
  6: '<path d="M12 3c-3.600 0-6 2.600-6 6v11.500l2.400-2 1.800 2 1.800-2 1.800 2 1.800-2 2.400 2V9c0-3.400-2.400-6-6-6z"/><circle cx="9.700" cy="9.800" r="1.400" fill="rgba(0,0,0,.55)"/><circle cx="14.300" cy="9.800" r="1.400" fill="rgba(0,0,0,.55)"/>',
  8: '<circle cx="12" cy="13.500" r="6.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-dasharray="2.700 2.400"/><circle cx="12" cy="13.500" r="2.800"/><path d="M12 2.500v3" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>',
  14: '<path d="M12 2v8M8 6.500l4 4 4-4" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 15h5l2 3 3-5 3 6 2-4h5" fill="none" stroke="#fff" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/>',
  15: '<circle cx="8" cy="6.500" r="3.300" opacity=".5"/><path d="M2.500 20c0-5 2-8 5.500-8s5.500 3 5.500 8z" opacity=".5"/><circle cx="15" cy="6.500" r="3.300"/><path d="M9.500 20c0-5 2-8 5.500-8s5.500 3 5.500 8z"/>',
  16: '<path d="M20 6.500A9.500 9.500 0 1 0 20 17.500L12.500 12z"/><circle cx="20" cy="12" r="2.600"/>',
  17: '<path d="M12 2.500v12" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/><path d="M4.500 12.500c0 5 3.200 8 7.500 8s7.500-3 7.500-8" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/><path d="M2 14.500l2.500-4.500 3.500 3.700zM22 14.500L19.500 10 16 13.700z"/>',
  12: '<path d="M13.500 2L5 13.500h5.500L9 22l9.500-12.500H13z"/>',
  18: '<path d="M2.500 6l6 12 5-10.500 4.500 8" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3.200 3.400"/><circle cx="19" cy="17.500" r="3.700"/><path d="M2 21.500h12" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  19: '<path d="M12.500 2c1 3.500 6.500 6 6.500 12a7 7 0 0 1-14 0c0-3 1.500-4.800 2.800-6.200.3 1.700 1 2.700 2 3.200C9.500 7.500 10.500 4 12.500 2z"/><path d="M12 12.500c1.600 1.500 3 2.800 3 4.800a3 3 0 0 1-6 0c0-1.900 1.600-3 3-4.800z" fill="rgba(0,0,0,.35)"/>',
  20: '<circle cx="15.500" cy="7.500" r="3.800"/><path d="M19 6.800l3.500 1.200-3.500 1.400z"/><path d="M3 8.500c1.500 1.800 4 2.600 7 2.600h9c.6 4.400-2.300 8.400-7 8.400-5.400 0-9-4-9-11z"/><path d="M10 19v3M14 19v3" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/><path d="M13.500 3.800l.7-2 1.300 1.400L17 1.800l.4 2z"/><circle cx="16.400" cy="7" r=".9" fill="rgba(0,0,0,.6)"/>',
  21: '<path d="M6.500 4h11l-1 12.500h-9z"/><rect x="2" y="16" width="20" height="3.600" rx="1.800"/><path d="M7.200 12.300h9.600" stroke="rgba(0,0,0,.4)" stroke-width="2.200"/>',
  13: '<circle cx="6.300" cy="16.500" r="3.700"/><circle cx="12.400" cy="8.500" r="3.700"/><circle cx="18.200" cy="16.800" r="3.300"/>',
};
const abIcon = k => `<svg viewBox="0 0 24 24" fill="#fff">${AB_ICONS[k] || '<path d="M12 2.5l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.900z"/>'}</svg>`;
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const pips = (w, wn) => wn > 3 ? `<u class="pn">${w}/${wn}</u>` : '<u class="pp">' + '<s class="on"></s>'.repeat(Math.min(w, wn)) + '<s></s>'.repeat(Math.max(0, wn - w)) + '</u>';
const pimg = i => G.portraits[i] ? `<img src="${G.portraits[i]}" alt="">` : '';
function copyText(txt, okMsg) {
  const fb = () => { let ok = false; try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) { } toast(ok ? okMsg : txt, ok ? 2600 : 7000); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast(okMsg), fb); else fb(); } catch (e) { fb(); }
}
UI.share = function () {
  const base = artUrl(), url = base ? base + '#sala-' + Net.code.toLowerCase() : '', text = 'Vem jogar Boom Arena 3D comigo! Código da sala: ' + Net.code;
  if (navigator.share) { try { const d = { title: 'Boom Arena 3D', text }; if (url) d.url = url; navigator.share(d).catch(() => { }); return; } catch (e) { } }
  copyText(url || Net.code, url ? 'Link da sala copiado' : 'Código copiado');
};
// ---------- heróis ----------
UI.renderChars = function () {
  const c = CHARS[Game.ch], key = MD.ver + ':' + G.portraits.filter(Boolean).length;
  if (key !== UI.sig.chars) {
    UI.sig.chars = key;
    const th = cls => CHARS.map((h, i) => `<button class="${cls}" data-c="${i}" style="--c:${h.col}" aria-label="${h.name}">${pimg(i)}</button>`).join('');
    $('hgrid').innerHTML = th('ch hch') + `<button class="ch hch rnd" data-c="-1" aria-label="Sortear um herói">${DADO}</button>`; UI.sig.hc = -1;
  }
  for (const id of ['hgrid']) { const box = $(id); for (const b of box.children) { const on = +b.dataset.c === Game.ch; b.classList.toggle('sel', on); if (on && box.clientWidth && box.scrollWidth > box.clientWidth) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; } }
  $('b-hero').style.setProperty('--c', c.col); $('hc-pic').innerHTML = abIcon(c.k); $('hc-n').textContent = c.name; $('hc-p').textContent = c.tag;
  $('hs-info').style.setProperty('--c', c.col); UI.abDt = performance.now();
  $('hs-name').textContent = c.name; $('hs-tag').style.setProperty('--c', c.col); $('hs-tag').innerHTML = abIcon(c.k) + esc(c.tag); $('chdesc').textContent = c.desc;
  $('hs-meta').innerHTML = `<span>Botão <b>${c.btn}</b></span><span>Pode usar a cada <b>${String(c.cd).replace('.', ',')} s</b></span>`; $('b-hok').textContent = 'Escolher ' + c.name; $('hs-n').textContent = (Game.ch + 1) + '/' + NCH;
  UI.sig.lobby = '';
  if (!UI.charsBound) { UI.charsBound = true; for (const id of ['hgrid']) $(id).addEventListener('click', e => { const b = e.target.closest('.ch'); if (!b) return; Au.init(); Au.play('click'); const c = +b.dataset.c; UI.pickChar(c < 0 ? Game.ch + 1 + (Math.random() * (NCH - 1) | 0) : c); }); }
};
UI.pickChar = function (c) { Game.ch = (c + NCH) % NCH; try { localStorage.setItem('boom.ch', Game.ch); } catch (e) { } UI.renderChars(); if (Game.mode === 'host' && Net.chan) Net.chan.presence({ ch: Game.ch, nm: Game.name }); };
UI.openHeroes = function (on = true) { show('heroes', on); if (on) { UI.renderChars(); UI.abDt = performance.now(); if (!UI.abDr) UI.abDr = requestAnimationFrame(UI.abDemo); } };
// ---------- demonstração animada do poder (mini-arena de 7 x 2,5 casas) ----------
UI.abDemo = function () {
  UI.abDr = 0; if ($('heroes').classList.contains('hide')) return; UI.abDr = requestAnimationFrame(UI.abDemo);
  const now = performance.now(); if (now - (UI.abDl || 0) < 28) return; UI.abDl = now;
  const cvs = $('hs-demo'), x = cvs.getContext('2d'), S = 90, c = CHARS[Game.ch], k = c.k, p = abCalm() ? 0.6 : ((now - UI.abDt) / 3400) % 1, Y = 1;
  const seg = (a, b) => clamp((p - a) / (b - a), 0, 1), on = (a, b) => p >= a && p < b, ez = u => u * u * (3 - 2 * u);
  if (!UI.abIm) UI.abIm = {}; const im = q => { const u = G.portraits[q]; if (!u) return null; let o = UI.abIm[q]; if (!o || o.u !== u) { o = UI.abIm[q] = new Image(); o.u = u; o.src = u; } return o.complete && o.width ? o : null; };
  x.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) & 1 ? '#2b3160' : '#333a70'; x.fillRect(i * S, j * S - 22, S, S); } x.translate(0, -22);
  const C = v => (v + 0.5) * S;
  const face = (q, X, Yy, sc, al, col) => { x.save(); x.globalAlpha *= al; x.translate(C(X), C(Yy)); x.scale(sc, sc); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 36, 30, 8, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, 0, 35, 0, 7); x.fillStyle = col; x.fill(); x.save(); x.beginPath(); x.arc(0, 0, 30, 0, 7); x.clip(); const m = im(q); if (m) x.drawImage(m, 24, 14, 240, 240, -31, -31, 62, 62); x.restore(); x.restore(); };
  const H = (X, Yy = Y, sc = 1, al = 1) => face(Game.ch, X, Yy, sc, al, '#fff'), foe = (Game.ch + 3) % NCH;
  const E = (X, Yy, tk) => { if (tk && p > tk) { const u = Math.min(1, (p - tk) / 0.16); x.save(); x.globalAlpha = 1 - u; x.translate(0, -50 * u); face(foe, X, Yy, 1 + u * 0.3, 1, '#ff4d4d'); x.restore(); if (u < 1) { x.font = '900 44px system-ui'; x.textAlign = 'center'; x.fillStyle = '#ffe45c'; x.fillText('✕', C(X), C(Yy) + 16); } } else face(foe, X, Yy, 1, 1, '#ff4d4d'); };
  const B = (X, Yy = Y, al = 1, col = '#14162c', r = 25) => { x.save(); x.globalAlpha = al; const b = 1 + Math.sin(now / 70) * 0.05; x.fillStyle = col; x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(C(X), C(Yy) + 5, r * b, 0, 7); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(C(X) - r * 0.35, C(Yy) - r * 0.3, r * 0.26, r * 0.15, -0.6, 0, 7); x.fill(); x.fillStyle = now % 160 < 80 ? '#fff6cf' : '#ff9d1c'; x.beginPath(); x.arc(C(X) + r * 0.6, C(Yy) - r * 0.95, 8, 0, 7); x.fill(); x.restore(); };
  const K = (X, Yy = Y) => { x.fillStyle = '#8a5a2c'; x.fillRect(X * S + 7, Yy * S + 7, S - 14, S - 14); x.fillStyle = '#c98f4c'; x.fillRect(X * S + 13, Yy * S + 13, S - 26, S - 26); x.strokeStyle = '#8a5a2c'; x.lineWidth = 8; x.beginPath(); x.moveTo(X * S + 16, Yy * S + 16); x.lineTo(X * S + S - 16, Yy * S + S - 16); x.stroke(); };
  const F = (L, a, b, col = ['#ff5a1f', '#ffb21e', '#fff3b0']) => { if (!on(a, b)) return; const u = seg(a, b), z = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.5 + 0.5; x.save(); x.globalAlpha = Math.min(1, (1 - u) * 3); for (let q = 0; q < 3; q++) { x.fillStyle = col[q]; for (const g of L) { const w = S * z * [1, 0.7, 0.36][q], j = Math.sin(now / 40 + g[0] * 3 + q) * 3; x.beginPath(); x.arc(C(g[0]) + j, C(g[1]) - j, w * 0.56, 0, 7); x.fill(); } } x.restore(); };
  const X4 = (X, n = 1) => { const L = [[X, Y], [X, 0], [X, 2]]; for (let q = 1; q <= n; q++) L.push([X - q, Y], [X + q, Y]); return L; };
  const arc = (a, b, X0, X1, h = 1) => { const u = seg(a, b); B(X0 + (X1 - X0) * u, Y - Math.sin(u * Math.PI) * h); }, tap = (a, X, Yy = Y) => { const u = seg(a, a + 0.12); if (u > 0 && u < 1) { x.strokeStyle = c.col; x.globalAlpha = 1 - u; x.lineWidth = 8; x.beginPath(); x.arc(C(X), C(Yy), 34 + 26 * u, 0, 7); x.stroke(); x.globalAlpha = 1; } };
  if (k === 0) { if (on(0.1, 0.6)) B(3); H(3 - 2.6 * ez(seg(0.14, 0.4))); tap(0.56, 0.4); E(6 - 2 * ez(seg(0.2, 0.55)), Y, 0.62); F(X4(3, 2).filter(g => g[0] > 0.9), 0.6, 0.86); }
  else if (k === 1) { K(1); if (p < 0.64) K(2); H(0); tap(0.14, 0); if (on(0.16, 0.42)) arc(0.16, 0.42, 0, 4, 1.1); if (on(0.42, 0.62)) B(4); E(5, Y, 0.65); F(X4(4, 1), 0.62, 0.88); }
  else if (k === 5) { if (p < 0.5) B(1); F(X4(1, 2).filter(g => g[0] >= 0), 0.5, 0.78); H(3); tap(0.24, 3); if (on(0.26, 0.92)) { x.strokeStyle = '#6fd6ff'; x.fillStyle = 'rgba(90,200,255,.25)'; x.lineWidth = 7; x.beginPath(); x.arc(C(3), C(Y), 45 + Math.sin(now / 90) * 2, 0, 7); x.fill(); x.stroke(); } }
  else if (k === 6) { K(2); K(3); E(0, Y); const a = p < 0.4 ? 1 - seg(0.32, 0.4) : 0, b = seg(0.44, 0.52); if (a > 0) H(1, Y, a, a); if (b > 0) H(4, Y, b, b); tap(0.3, 1); tap(0.44, 4); if (on(0.36, 0.5)) { x.fillStyle = 'rgba(255,110,190,.8)'; for (let q = 0; q < 9; q++) { x.beginPath(); x.arc(C(1 + 3 * seg(0.34, 0.48) - q * 0.12), C(Y) + Math.sin(q * 9) * 20, 8 - q * 0.7, 0, 7); x.fill(); } } }
  else if (k === 8) { if (on(0.12, 0.64)) B(3, Y, 0.38, '#2f9e5f'); H(3 - 3 * ez(seg(0.16, 0.42))); tap(0.12, 3); E(6 - 2.4 * ez(seg(0.3, 0.62)), Y, 0.66); F(X4(3, 1), 0.64, 0.88); }
  else if (k === 12) { if (p < 0.56) K(5); H(0); if (on(0.12, 0.46)) { x.fillStyle = `rgba(255,79,216,${0.16 + 0.14 * Math.sin(now / 45)})`; x.fillRect(S, S * 1.2, S * 4, S * 0.6); tap(0.12, 0); } if (on(0.46, 0.72)) { const w = Math.sin(seg(0.46, 0.72) * Math.PI) * 30; for (const [q, l] of [[1, '#ff4fd8'], [0.45, '#fff']]) { x.fillStyle = l; x.fillRect(C(0) + 30, C(Y) - w * q, S * 4.6, w * 2 * q); } } E(3, Y, 0.5); }
  else if (k === 13) { H(0); tap(0.14, 0); for (let q = 0; q < 3; q++) { const X = 2 + q; if (on(0.15, 0.4)) { const u = seg(0.15, 0.4); B(X * u, Y - Math.sin(u * Math.PI) * 1.1, 1, '#14162c', 18); } else if (on(0.4, 0.58 + q * 0.04)) B(X, Y, 1, '#14162c', 18); F([[X, Y], [X, 0], [X, 2]], 0.58 + q * 0.04, 0.84 + q * 0.04); } E(4, 0, 0.68); }
  else if (k === 18) { H(0); tap(0.1, 0); const u = seg(0.12, 0.62), q = u < 0.42 ? 1 + 5 * u / 0.42 : u < 0.8 ? 6 - 5 * (u - 0.42) / 0.38 : 1 + 3 * (u - 0.8) / 0.2; if (on(0.12, 0.66)) B(q); E(4, 0, 0.68); F(X4(4, 1), 0.66, 0.9); }
  else if (k === 16) { const u = seg(0.2, 0.32); if (p < 0.32) B(1 - u, Y, 1, '#14162c', 25 * (1 - u) + 2); H(0, Y, on(0.3, 0.54) ? 1.28 + Math.sin(now / 60) * 0.04 : 1); tap(0.2, 0); tap(0.54, 0); if (on(0.54, 0.7)) arc(0.54, 0.7, 0, 4, 0.4); E(5, Y, 0.72); F(X4(4, 1), 0.7, 0.92); }
  else if (k === 19) { if (p < 0.42) K(3, 2); H(1); tap(0.26, 1); F([[2, 1], [3, 1], [2, 0], [2, 2]], 0.3, 0.74); E(3, Y, 0.38); }
  else if (k === 15) { H(0); tap(0.12, 0); if (on(0.14, 0.66)) H(0.9 + 3.1 * seg(0.14, 0.66), Y, 0.86, 0.55 + 0.25 * Math.sin(now / 60)); E(5, Y, 0.68); F(X4(4, 1), 0.66, 0.9); }
  else if (k === 20) { H(0); tap(0.12, 0); const u = ez(seg(0.14, 0.62)); if (on(0.14, 0.64)) { x.font = '56px system-ui'; x.textAlign = 'center'; x.save(); x.translate(C(1 + 3.4 * u), C(Y) + 18 - Math.abs(Math.sin(now / 60)) * 14); x.scale(-1, 1); x.fillText('🐔', 0, 0); x.restore(); } E(4 + 1.4 * ez(seg(0.2, 0.6)), Y, 0.66); F(X4(4.6, 1), 0.64, 0.88); }
  else if (k === 21) { const L = [[2, 1], [4, 1], [3, 0], [3, 2]], u = seg(0.38, 0.5); L.forEach((g, q) => { if (p < 0.38) K(g[0], g[1]); else { const o = G.abIc || (G.abIc = {}), t = [0, 1, 2, 3][q]; let m = o[t]; if (!m) { m = o[t] = new Image(); m.src = G.icons[t]; } const w = 60 * u * (1 + Math.sin(u * 3.14) * 0.4); x.fillStyle = PU_BG[t]; x.fillRect(C(g[0]) - w / 2, C(g[1]) - w / 2, w, w); if (m.complete) x.drawImage(m, C(g[0]) - w * 0.42, C(g[1]) - w * 0.42, w * 0.84, w * 0.84); } }); H(3, Y); tap(0.34, 3); if (on(0.36, 0.6)) { x.fillStyle = '#ffe45c'; for (let q = 0; q < 12; q++) { const a = q * 0.524 + p * 6, r = 40 + 90 * seg(0.36, 0.6); x.beginPath(); x.arc(C(3) + Math.cos(a) * r, C(Y) + Math.sin(a) * r, 6 * (1 - seg(0.36, 0.6)), 0, 7); x.fill(); } } }
  else { H(1); }
};
// ---------- configurações ----------
UI.renderSettings = function () {
  const row = (label, opts, cur, key, why) => `<div class="srow c"><span>${label}</span>${why ? `<i>${why}</i>` : ''}<div class="chips">${opts.map((o, i) => `<button class="chip${i === cur ? ' sel' : ''}" data-k="${key}" data-v="${i}">${o}</button>`).join('')}</div></div>`;
  const swt = (label, on, key, why) => `<div class="srow"><span>${label}</span><i>${why}</i><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${label}" data-k="${key}" data-v="${on ? 0 : 1}"></button></div>`;
  const grp = (t, rows) => `<div class="sgrp"><h4>${t}</h4>${rows}</div>`, ing = !!G.inGame;
  $('set-body').innerHTML = '<div class="sgrid">' + grp('Som', swt('Efeitos', Au.on, 'snd', 'Explosões, itens e avisos') + swt('Música', Mu.on, 'mus', 'Toca durante a partida') + swt('Falas', Fala.on, 'fala', 'As vozes gravadas da família'))
    + grp('Controles', row('Direcional', ['Solto', 'Fixo'], Game.joy, 'joy', Game.joy ? 'Fica sempre no mesmo lugar da tela.' : 'Aparece onde você encostar o dedo.') + row('Sensibilidade', ['1', '2', '3', '4', '5'], Game.sens, 'sens', '1 é o mais firme, 5 o mais rápido. Teste abaixo.') + '<div id="joytest"><i></i><b>Arraste o dedo aqui</b></div>' + swt('Vibração', Au.vib, 'vib', 'O celular treme nas explosões'))
    + grp('Imagem', row('Gráficos', ['Leve', 'Médio', 'Máximo'], G.q, 'q', 'Se o jogo estiver travando, use Leve.') + row('Câmera', ['Auto', 'Arena toda', 'Perto'], Game.cam, 'cam', 'O quanto da arena aparece na tela.')) + '</div>'
    + `<div class="sact"><button class="btn" id="set-full">Tela cheia</button>${ing ? '<button class="btn dng" id="set-quit">Sair da partida</button>' : ''}<button class="btn pri" id="set-close">${ing ? 'Voltar ao jogo' : 'Fechar'}</button></div>`;
  if (!UI.setBound) {
    UI.setBound = true; JT.init($('settings')); $('settings').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; Au.init(); Au.play('click');
      if (b.id === 'set-close' || b.id === 'set-x') return UI.closeSettings(); if (b.id === 'set-quit') return V.mode === 3 ? advQuit() : goHome(); if (b.id === 'set-full') return toggleFull();
      const k = b.dataset.k, v = +b.dataset.v; const save = (n, x) => { try { localStorage.setItem(n, x); } catch (e) { } };
      if (k === 'q') { Game.qLock = true; setQuality(v); save('boom.q', v); } if (k === 'snd') { Au.on = !!v; save('boom.snd', v); } if (k === 'mus') { Mu.on = !!v; save('boom.mus', v); } if (k === 'fala') { Fala.on = !!v; save('boom.fala', v); } if (k === 'cam') { Game.cam = v; save('boom.cam', v); } if (k === 'joy') { Game.joy = v; save('boom.joy2', v); } if (k === 'sens') { Game.sens = v; save('boom.sens3', v); } if (k === 'vib') { Au.vib = !!v; save('boom.vib', v); if (v) Au.buzz(40); }
      UI.renderSettings();
    });
  }
};
UI.openSettings = function () { UI.renderSettings(); show('settings', true); UI.holdSet(); };
UI.holdSet = function () { if (Game.mode === 'solo' && !V.pz && (V.ph === 'play' || V.ph === 'count')) { V.pz = true; V.pzBy = 0; UI.setPz = true; } };   // solo: ninguém morre enquanto ajusta a câmera
UI.closeSettings = function () { show('settings', false); if (UI.setPz) { UI.setPz = false; V.pz = false; } };
// ---------- sala ----------
const DADO = '<svg viewBox="0 0 30 30"><rect x="3" y="3" width="24" height="24" rx="6" fill="#fff1d3" transform="rotate(-10 15 15)"/><g fill="#3d1878"><circle cx="10" cy="11" r="2.4"/><circle cx="15" cy="15" r="2.4"/><circle cx="20" cy="19" r="2.4"/><circle cx="19" cy="9.5" r="2.4"/><circle cx="11" cy="20.5" r="2.4"/></g></svg>';
const UIC = {   // ícones de traço das telas
  conv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6.5 6.5-6.5s6.5 2.500 6.500 6.500M19 7v6M16 10h6"/></svg>',
  adj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/></svg>',
};
const uiDigs = (c, n) => '<div class="digs">' + [0, 1, 2].map(i => `<span class="dig${c[i] ? '' : ' no'}${i === c.length ? ' at' : ''}">${c[i] ? esc(c[i]) : '0'}</span>`).join('') + '</div>';
const uiLista = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1];
const uiNovato = () => { try { return !localStorage.getItem('boom.ob'); } catch (e) { return false; } };
// a última partida que a pessoa montou volta pronta na próxima visita
const OPT0 = { map: -1, bots: 2, size: 4, time: 120, wins: 2, shuf: 0, teams: 0, rev: 0, mode: 0 }, OPTV = { mode: [0, 1, 2], map: [-1, ...MAPLIST], bots: [0, 1, 2, 3], size: [2, 3, 4, 5, 6], time: [120, 180, 300, 480], wins: [1, 2, 3, 5], shuf: [0, 1], teams: [0, 1], rev: [0, 1] };
function uiOptLoad() { try { const o = JSON.parse(localStorage.getItem('boom.opt') || '{}'); for (const k in OPTV) if (OPTV[k].includes(o[k])) Game.opt[k] = o[k]; } catch (e) { } }
function uiOptSave() { try { localStorage.setItem('boom.opt', JSON.stringify(Game.opt)); } catch (e) { } }
const ABHZ = { 0: 'Uma empilhadeira cruza o corredor de setas amarelas.', 1: 'Um bugue passa voando pela trilha de pneus.', 3: 'Areia fofa deixa lento e a boiada atravessa a trilha.', 5: 'Uma bola gigante cruza o campo, uma vez de cada lado.', 6: 'Dois carrinhos de compras desgovernados, um para cada lado.', 7: 'Carro e caminhão passam pela rua.' };   // o perigo de cada mapa, em uma frase
UI.initDesign = function (tap) {
  tap('hm-prev', () => UI.pickChar(Game.ch - 1)); tap('hm-next', () => UI.pickChar(Game.ch + 1));
  { let sx = null; const st = $('ab-hero'); st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); st.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 36) { Au.play('click'); UI.pickChar(Game.ch + (dx < 0 ? 1 : -1)); } }, { passive: true }); }
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) show('b-full', false);   // iPhone não tem tela cheia no navegador; a explicação fica nas configurações
  tap('b-adjx', () => UI.openAdjust(false)); tap('b-adjok', () => UI.openAdjust(false)); tap('b-adjdef', () => { if (!isSim()) return; Object.assign(Game.opt, OPT0); uiOptSave(); UI.sig.lobby = ''; toast('Tudo de volta ao padrão', 1400); });
  tap('ob-x', () => UI.obEnd()); $('ob-x').addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); UI.obEnd(); }, { passive: false });   // responde mesmo com o outro polegar no direcional
  $('adj').addEventListener('click', e => { if (e.target === $('adj')) UI.openAdjust(false); });
  const nome = v => { Game.name = cleanName(v); $('nm').value = Game.name === 'Jogador' ? '' : Game.name; try { localStorage.setItem('boom.nm', Game.name); } catch (e) { } };
  $('nm2').addEventListener('input', () => nome($('nm2').value)); $('nm3').addEventListener('input', () => nome($('nm3').value));
  $('nm2').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('b-go').disabled) joinRoom($('code').value); });
  const criar = () => { show('namebox', false); createRoom(); };
  tap('b-nmok', criar); tap('b-nmx', () => show('namebox', false)); $('nm3').addEventListener('keydown', e => { if (e.key === 'Enter') { $('nm3').blur(); criar(); } });
};
UI.codeDraw = function () { $('code-t').innerHTML = uiDigs($('code').value).replace(/^<div[^>]*>|<\/div>$/g, ''); };
UI.openJoin = function (keep) { if (!keep) $('code').value = ''; const sem = Game.name === 'Jogador'; show('nm2-w', sem); if (sem) $('nm2').value = ''; UI.codeDraw(); show('joinbox', true); };
UI.askName = function () { $('nm3').value = ''; show('namebox', true); try { $('nm3').focus(); } catch (e) { } };
UI.openAdjust = function (on) { if (on && !isSim()) return; show('adj', on); if (on) $('adj').querySelector('.adj-b').scrollTop = 0; };
// quem está na sala: você primeiro, com o herói à mão; os outros em duas colunas
UI.slotsHtml = function (mi, size, host, online, teams) {
  let h = '', free = 0;
  for (let i = 0; i < size; i++) {
    const s = V.slots[i]; if (s.k === '-') { free++; continue; }
    const me = i === mi, gst = online && s.k === 'h' && i !== 0;
    const st = teams ? `<button class="tmb" data-i="${i}" style="background:${TEAMCOL[s.tm]}" ${host || me ? '' : 'disabled'}>${s.tm ? 'Azul' : 'Vermelho'}${host || me ? ' ⇄' : ''}</button>` : me ? `<i>${esc(CHARS[s.ch].name)}, ${esc(CHARS[s.ch].tag.toLowerCase())}</i>` : gst ? `<i class="${s.rd ? 'ok' : 'wt'}">${s.rd ? 'Pronto' : 'Escolhendo…'}</i>` : `<i>${s.k === 'b' ? 'Bot' : 'Criou a sala'}</i>`;
    h += `<div class="slot${me ? ' me' : ''}" style="--sc:${colOf(i)}">${avatar(s.ch, colOf(i))}<div><b>${esc(s.nm)}${me ? ' (você)' : ''}</b>${st}</div>${me ? '<button class="btn" data-k="hero">Trocar<span> herói</span></button>' : ''}${gst ? `<em class="rdy ${s.rd ? 'ok' : ''}" aria-label="${s.rd ? 'pronto' : 'escolhendo'}">${s.rd ? '✓' : '…'}</em>` : ''}</div>`;
  }
  if (h.split('class="slot').length % 2 === (free && online ? 0 : 1)) { const k = h.lastIndexOf('class="slot"'); if (k >= 0 && !(free && online)) h = h.slice(0, k) + 'class="slot wide"' + h.slice(k + 12); }   // sobrou um sozinho na linha: ocupa a linha toda
  if (free && online) h += `<button class="slot inv" data-k="inv">${UIC.conv}<span>${free === 1 ? 'Chamar mais 1' : 'Chamar até ' + free}</span></button>`;
  return h;
};
// a partida contada em frases curtas; quem é convidado lê a mesma coisa, sem botões
UI.sumHtml = function (opt, size, host, online, n) {
  const m = opt[0] | 0, bots = opt[1] | 0, time = (opt[3] || 120) / 60, wins = opt[4] || 2, md = opt[8] | 0, teams = md ? 0 : opt[6] | 0, ex = [];
  if (opt[7] | 0 && !md) ex.push('quem sai se vinga pela borda'); if (opt[5] | 0 && md < 2) ex.push('lugares sorteados a cada rodada');
  const nb = V.slots.filter(s => s.k === 'b').length, cap = s => s[0].toUpperCase() + s.slice(1);
  const who = !online || md === 2 ? '' : bots < 1 ? 'Sem bots. ' : nb ? `<b>${nb} ${nb === 1 ? 'bot' : 'bots'}</b> no nível ${DIFFS[bots - 1].toLowerCase()} ${nb === 1 ? 'completa' : 'completam'} a arena. ` : '';
  const say = md === 1 ? `<b>Batata quente.</b> Encoste em alguém para passar: em 15 segundos ela explode. Ganha quem vencer <b>${wins} ${wins === 1 ? 'rodada' : 'rodadas'}</b>. ` : md === 2 ? `<b>Todos contra o robô gigante.</b> De 1 a 6 pessoas, sem bots. Quem cai é levantado por um amigo. Força do robô: <b>${DIFFS[Math.max(0, bots - 1)].toLowerCase()}</b>. ` : `${teams ? '<b>Vermelho contra azul.</b>' : '<b>Todos contra todos.</b>'} Ganha quem vencer <b>${wins} ${wins === 1 ? 'rodada' : 'rodadas'}</b> de ${time} minutos. `;
  return `<div class="sum${online ? '' : ' solo'}"><div class="sum-m${m < 0 ? '' : ' one'}">${(m < 0 ? MAPLIST : [m]).map(v => `<s class="m${v}"></s>`).join('')}<b>${m < 0 ? 'Arena surpresa' : MAPS[m]}</b></div><div class="sum-t">
    ${host ? `<div class="mdp">${MODE_TX.map((q, i) => `<button class="${i === md ? 'sel' : ''}" data-k="mode" data-v="${i}"><i>${q.i}</i><b>${q.n}</b></button>`).join('')}</div>` : ''}
    <p>${say}${who}${ex.length ? cap(uiLista(ex)) + '.' : ''}</p>
    ${!online ? `<div class="lv"><span>${md === 2 ? 'Robô' : 'Bots'}</span><div class="chips">${DIFFS.map((d, i) => `<button class="chip${bots === i + 1 ? ' sel' : ''}" data-k="bots" data-v="${i + 1}">${d}</button>`).join('')}</div></div>` : ''}
    ${host ? `<button class="btn" id="b-adj" data-k="adj">${UIC.adj}Ajustar partida</button>` : ''}</div></div>`;
};
// tudo que dá para mudar na partida, em grupos, cada opção com uma frase
UI.renderAdjust = function (opt, size, online) {
  const row = (t, why, key, list, cur) => `<div class="orow"><b>${t}</b><i>${why}</i><div class="chips">${list.map(q => `<button class="chip${q[0] === cur ? ' sel' : ''}" data-k="${key}" data-v="${q[0]}">${q[1]}</button>`).join('')}</div></div>`;
  const m = opt[0] | 0, bots = opt[1] | 0, teams = opt[6] | 0, rev = opt[7] | 0, shuf = opt[5] | 0, md = opt[8] | 0;
  $('lb-opts').innerHTML = `<h4>Modo de jogo</h4><div class="mdg">${MODE_TX.map((q, i) => `<button class="${i === md ? 'sel' : ''}" data-k="mode" data-v="${i}"><i>${q.i}</i><span><b>${q.n}</b><small>${q.s}</small></span></button>`).join('')}</div><h4 class="h2">Arena</h4><div class="maps">${[-1, ...MAPLIST].map(v => `<button class="mapc ${v < 0 ? 'mR' : 'm' + v}${v === m ? ' sel' : ''}" data-k="map" data-v="${v}"><s></s><b>${v < 0 ? 'Surpresa' : MAPS[v]}</b>${v < 0 ? DADO : ''}</button>`).join('')}</div><p class="mhz">${md === 2 ? 'O robô fica no meio da arena. Aqui não passa carro nem bugue.' : m < 0 ? 'Cada rodada acontece em uma arena diferente.' : '<b>Cuidado:</b> ' + (ABHZ[m] || '')}</p>`;
  $('lb-opts2').innerHTML = '<div class="og"><h4>Jogadores</h4>' + (md === 2 && !online ? '' : row('Lugares na arena', 'Contando você.', 'size', [2, 3, 4, 5, 6].map(v => [v, v]), size))
    + (md === 2 ? row('Força do robô', 'Quanta vida ele tem e o tempo que você tem para fugir.', 'bots', DIFFS.map((d, i) => [i + 1, d]), Math.max(1, bots)) : row('Bots', online ? 'O computador ocupa os lugares que sobrarem.' : 'O quanto eles jogam bem.', 'bots', (online ? [[0, 'Sem bots']] : []).concat(DIFFS.map((d, i) => [i + 1, d])), bots))
    + (md ? '' : row('Times', teams ? 'Vermelho contra azul. Troque os lados na lista de jogadores.' : 'Cada um por si.', 'teams', [[0, 'Todos contra todos'], [1, 'Dois times']], teams)) + '</div>'
    + (md === 2 ? '' : '<div class="og"><h4>Duração</h4>' + row('Rodadas para ganhar', 'Quem vencer esse número de rodadas leva a partida.', 'wins', [1, 2, 3, 5].map(v => [v, v]), opt[4] || 2)
    + (md ? '' : row('Tempo da rodada', 'No último minuto a arena começa a fechar.', 'time', [[120, '2 min'], [180, '3 min'], [300, '5 min'], [480, '8 min']], opt[3] || 120)) + '</div>')
    + (md === 2 ? '' : '<div class="og"><h4>Regras extras</h4>' + (md ? '' : row('Vingança', 'Quem foi eliminado anda pela borda e joga bombas na arena.', 'rev', [[0, 'Desligada'], [1, 'Ligada']], rev))
    + row('Lugar onde cada um começa', shuf ? 'Muda a cada rodada.' : 'Sempre o mesmo canto.', 'shuf', [[0, 'Fixo'], [1, 'Sorteado']], shuf) + '</div>');
};
UI.renderLobby = function () {
  const host = isSim(), online = Game.mode !== 'solo', mi = myIdx(), opt = host ? [Game.opt.map, Game.opt.bots, Game.opt.size, Game.opt.time, Game.opt.wins, Game.opt.shuf, Game.opt.teams, Game.opt.rev, Game.opt.mode] : (Net.opt || [-1, 0, 4, 120, 2, 0, 0, 0]), size = clamp(opt[2] | 0 || 4, 2, NS), md = opt[8] | 0, teams = !!(opt[6] | 0) && !md;
  if (isSim()) V.teams = !!Game.opt.teams && !md;
  const sig = JSON.stringify([Game.mode, Net.code, mi, opt, Game.ch, MD.ver, isSim() ? rankList() : Net.rk, V.slots.map(s => [s.k, s.nm, s.ch, s.peer, s.tm, s.rd]), Game.ready ? 1 : 0, UI.rdOver ? 1 : 0]); if (sig === UI.sig.lobby) return; UI.sig.lobby = sig;
  const hs = Game.mode + '|' + Net.code;
  if (hs !== UI.sig.head) {
    UI.sig.head = hs; $('lb-title').textContent = online ? (host ? 'Sua sala' : 'Sala de espera') : 'Jogar sozinho';
    $('lb-head').innerHTML = online ? `<div class="card code"><div><small>Código da sala</small>${uiDigs(Net.code)}</div><canvas id="qr" width="132" height="132" class="hide"></canvas><div class="row"><button class="btn onl" id="b-share">${UIC.conv}Convidar</button><button class="btn" id="b-copy">Copiar<span> código</span></button></div></div>` : '';
    $('lb-hint').textContent = online ? (HOSTED ? 'Quem está perto aponta a câmera para o quadrado. Quem está longe recebe o link pelo botão Convidar.' : 'Para entrar: abrir este mesmo jogo e digitar o código na tela inicial.') : '';
    if (online) {
      $('b-copy').onclick = () => { Au.play('click'); copyText(Net.code, 'Código copiado'); }; $('b-share').onclick = () => { Au.play('click'); UI.share(); };
      if (artUrl()) { try { const q = qrcode(0, 'M'); q.addData(artUrl() + '#sala-' + Net.code.toLowerCase()); q.make(); const cvs = $('qr'), x = cvs.getContext('2d'), nn = q.getModuleCount(), sz = Math.floor(124 / nn), off = (132 - sz * nn) / 2; x.fillStyle = '#fff'; x.fillRect(0, 0, 132, 132); x.fillStyle = '#000'; for (let r = 0; r < nn; r++) for (let c = 0; c < nn; c++) if (q.isDark(r, c)) x.fillRect(off + c * sz, off + r * sz, sz, sz); cvs.classList.remove('hide'); } catch (e) { } }
    }
  }
  const n = V.slots.filter(s => s.k !== '-').length; $('lb-count').textContent = md === 2 && !online ? 'Só você' : n === size ? size + ' jogadores' : n + ' de ' + size + ' lugares'; $('lb-count').classList.toggle('full', n === size && online);
  show('lb-hint', online && host && V.slots.filter(s => s.k === 'h').length < 2);   // a explicação some quando alguém consegue entrar
  $('lb-grid').classList.toggle('gst', !host);
  $('lb-slots').innerHTML = UI.slotsHtml(mi, size, host, online, teams);
  $('lb-slots').classList.toggle('tms', teams);
  $('lb-sum').innerHTML = UI.sumHtml(opt, size, host, online, n); if (host) UI.renderAdjust(opt, size, online);
  $('lb-rank').innerHTML = md === 2 && !online ? '' : rankHtml();
  const act = V.slots.filter(s => s.k !== '-'), oneTeam = teams && n >= 2 && new Set(act.map(s => s.tm)).size < 2;
  // convidados precisam confirmar "pronto" antes de o anfitrião poder começar
  const wait = online ? act.filter(s => s.k === 'h' && s.i !== 0 && !s.rd) : [];
  if (host) { if (!wait.length) { UI.rdT = 0; UI.rdOver = false; } else if (!UI.rdT) UI.rdT = performance.now(); if (wait.length && performance.now() - UI.rdT > 30000) UI.rdOver = true; }
  const hold = host && wait.length > 0 && !UI.rdOver;
  $('b-start').classList.toggle('hide', !host); $('b-start').disabled = n < (md === 2 ? 1 : 2) || oneTeam || hold; $('b-start').textContent = !host ? '' : n < (md === 2 ? 1 : 2) ? 'Falta alguém para jogar' : oneTeam ? 'Falta gente num dos times' : hold ? (wait.length === 1 ? 'Falta 1 ficar pronto' : 'Faltam ' + wait.length + ' ficarem prontos') : wait.length ? 'Começar sem esperar' : 'Começar partida';
  show('lb-guest', !host && mi < 0); if (!host && mi < 0) $('lb-guest').textContent = 'A sala está cheia ou no meio de uma partida. Você entra assim que der.';
  show('b-ready', !host && mi >= 0); if (!host && mi >= 0) { const b = $('b-ready'); b.textContent = Game.ready ? '✓ Você está pronto' : 'ESTOU PRONTO'; b.classList.toggle('on', !!Game.ready); }
  const hn = V.slots[0] && V.slots[0].nm || 'o anfitrião';
  $('lb-wait').textContent = host ? (n < (md === 2 ? 1 : 2) ? (online ? 'Convide alguém ou ligue os bots em Ajustar partida.' : 'Aumente os lugares em Ajustar partida.') : oneTeam ? 'Toque no time de um jogador para trocar de lado.' : wait.length ? 'Esperando ' + uiLista(wait.length > 2 ? wait.slice(0, 1).map(s => s.nm).concat('mais ' + (wait.length - 1)) : wait.map(s => s.nm)) + (UI.rdOver ? '.' : '. Se demorar, dá para começar sem ' + (wait.length > 1 ? 'eles.' : 'essa pessoa.')) : teams ? 'Toque no time de um jogador para trocar de lado.' : '') : mi < 0 ? '' : Game.ready ? 'Agora é só esperar ' + hn + ' começar. Toque de novo se quiser mudar algo.' : teams ? 'Toque no seu time para trocar de lado.' : 'Escolha seu herói e avise que está pronto.';
  if (!UI.lobbyBound) {
    UI.lobbyBound = true;
    $('lb-slots').addEventListener('click', e => {
      const b = e.target.closest('.tmb'); if (!b || b.disabled) return; Au.init(); Au.play('click'); const i = +b.dataset.i, s = V.slots[i]; if (!s || s.k === '-') return;
      if (isSim()) Game.tmMap[s.k === 'h' ? 'h:' + s.peer : 'b:' + i] = 1 - s.tm; else { Game.tmReq = [Game.tmReq[0] + 1, 1 - s.tm]; s.tm = 1 - s.tm; }
      UI.sig.lobby = '';
    });
    const pick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled || !b.dataset.k) return; Au.init(); Au.play('click'); const k = b.dataset.k, v = +b.dataset.v;
      if (k === 'hero') UI.openHeroes(); else if (k === 'adj') UI.openAdjust(true); else if (k === 'inv') UI.share(); else if (isSim() && k in Game.opt) { Game.opt[k] = v; uiOptSave(); } UI.sig.lobby = '';
    };
    $('lb-grid').addEventListener('click', pick); $('adj').addEventListener('click', pick);
  }
};
// ---------- fim de partida ----------
function confetti(on) {
  const el = $('confetti'); if (!on) { if (el.firstChild) el.innerHTML = ''; return; }
  const cols = ['#ffd23d', '#ff4d4d', '#3db8ff', '#5dea8c', '#c77dff', '#ff9f43', '#ffffff']; let h = '';
  for (let i = 0; i < 34; i++) h += `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${cols[i % cols.length]};--dx:${((Math.random() - 0.5) * 140) | 0}px;--rt:${(300 + Math.random() * 700) | 0}deg;animation-duration:${(2.8 + Math.random() * 2.6).toFixed(2)}s;animation-delay:${(-Math.random() * 5).toFixed(2)}s"></i>`;
  el.innerHTML = h;
}
UI.endOrder = function () { const w = V.mwin >= 0 ? V.slots[V.mwin] : null, wt = w && V.teams ? teamOf(w.i) : -1; return V.slots.filter(s => s.k !== '-').sort((a, b) => (V.teams ? (teamOf(b.i) === wt) - (teamOf(a.i) === wt) : (b === w) - (a === w)) || b.w - a.w || (b.kl | 0) - (a.kl | 0)); };
UI.renderEnd = function () {
  const w = V.mwin >= 0 ? V.slots[V.mwin] : null, mi = myIdx(), mine = !!w && (w.i === mi || (V.teams && mi >= 0 && teamOf(mi) === teamOf(w.i)));
  { const h = medalHtml(), el = $('end-hl'); el.innerHTML = h; el.classList.toggle('hide', !h); }
  $('end-top').innerHTML = '<div id="ab-pod"></div>' + (w ? `<small class="${mine || mi < 0 ? '' : 'lost'}">${mine ? 'Vitória!' : 'Fim de partida'}</small><h2>${V.teams ? TEAMNAME[w.tm] : esc(w.nm)}</h2><p>${V.teams ? (mine ? 'Seu time é o campeão da arena.' : 'Campeões da arena.') : w.i === mi ? 'Você é o campeão da arena.' : 'Campeão da arena com ' + CHARS[w.ch].name + '.'}</p>` : `<small class="lost">Fim de partida</small><h2>Empate!</h2><p>Ninguém levou a melhor desta vez.</p>`);
  const wt = w && V.teams ? teamOf(w.i) : -1, L = UI.endOrder();
  $('end-sub').textContent = V.wn + (V.wn === 1 ? ' rodada para vencer' : ' rodadas para vencer');
  $('end-list').innerHTML = L.map((s, j) => { const kl = s.kl | 0, top = w && (s === w || (V.teams && teamOf(s.i) === wt)); return `<div class="erow${top ? ' first' : ''}${s.i === mi ? ' me' : ''}" style="--sc:${colOf(s.i)}"><em>${j + 1}</em>${avatar(s.ch, colOf(s.i))}<div><b>${esc(s.nm)}</b><i>${s.k === 'b' ? 'Bot' : CHARS[s.ch].name}${V.teams ? ' · ' + TEAMNAME[s.tm] : ''}</i></div><span class="st"><strong>${s.w}</strong>${s.w === 1 ? 'rodada' : 'rodadas'}</span><span class="st"><strong>${kl}</strong>${kl === 1 ? 'abate' : 'abates'}</span></div>`; }).join('');
  $('end-rank').innerHTML = rankHtml();
  $('b-again').classList.toggle('hide', !isSim()); $('b-again').textContent = Game.mode === 'solo' ? 'Jogar de novo' : 'Voltar à sala'; show('b-opts', Game.mode === 'solo'); $('end-wait').textContent = isSim() ? '' : 'Aguardando o anfitrião decidir a próxima partida…';
  if (V.mode === 2) modeEndTop(); confetti(false); const sc = $('end').querySelector('.scroll'); if (sc) sc.scrollTop = 0;
};
// ---------- registro de eliminações ----------
UI.feedReset = function () { const el = $('feed'); if (el.firstChild) el.innerHTML = ''; UI.fPend = []; UI.fDone = {}; UI.alWas = []; UI.fLen = -1; UI.fLast = null; UI.fSeen = new Set(); UI.dead = ''; Game.ks = []; G.ks = Game.ks; const F = V.feed; if (Array.isArray(F)) for (const e of F) if (e) UI.fSeen.add(e.id); };
function feedPush(k, v) {
  const el = $('feed'), sv = V.slots[v]; if (!sv || sv.k === '-') return;
  const nm = i => `<b style="color:${colOf(i)}">${esc(V.slots[i].nm)}</b>`, sk = k >= 0 && k < NS && k !== v && V.slots[k].k !== '-' ? V.slots[k] : null;
  const d = document.createElement('div'); d.className = 'kf' + (sk && k === myIdx() ? ' my' : v === myIdx() ? ' me' : '');
  d.innerHTML = sk ? `${avatar(sk.ch, colOf(k))}${nm(k)} eliminou ${nm(v)}` : `${avatar(sv.ch, colOf(v))}${nm(v)} ${V.mode === 1 ? 'saiu' : V.mode >= 2 ? 'caiu' : k === v ? 'se eliminou' : 'foi eliminado'}`;
  el.appendChild(d); while (el.children.length > 2) el.firstChild.remove(); setTimeout(() => d.remove(), 4800);
}
function deathWhy(k, v) {   // o que eliminou o jogador, em palavras
  if (V.mode && (V.mode === 1 || k < 0)) { const q = modeDeath(v); if (q) return q; }
  const s = V.slots[v], at = !inb(Math.round(s.x), Math.round(s.y)) && V.ld ? V.ld : [s.x, s.y], x = Math.round(at[0]), y = Math.round(at[1]), c = idx(clamp(x, 0, GW - 1), clamp(y, 0, GH - 1));
  if (k < 0) return V.grid[c] === SOLID ? 'A arena fechou em cima de você' : V.tiles.spkAt[c] && spikeState(x, y, V.el) === 2 ? 'Os espinhos do chão pegaram você' : isLane(y) ? { 0: 'A empilhadeira passou por cima de você', 1: 'O bugue te atropelou', 3: 'A boiada passou por cima de você', 5: 'A bola gigante passou por cima de você', 6: 'O carrinho de compras te atropelou', 7: 'Você foi atropelado' }[V.map] : 'Você foi eliminado';
  let f = null; for (const q of V.flames) if ((!q.ice || q.ice === 2) && q.cells.some(a => a[0] === x && a[1] === y)) f = q;
  const kk = CHARS[V.slots[k].ch].k, how = !f ? '' : f.ice === 2 ? 'raio' : (f.bt | 0) === 6 ? ({ 1: 'arremesso', 13: 'bombardeio', 16: 'bomba cuspida', 18: 'ricochete' })[kk] || '' : ['', 'bomba remota', '', 'mina invisível', '', 'bomba atômica', '', 'clone', 'sopro de fogo', 'galinha-bomba'][f.bt | 0] || '';
  return (k === v ? 'Você foi pego ' + (/^(raio|clone|arrem|bombard|rico|sopro)/.test(how) ? 'pelo próprio ' : 'pela própria ') + (how || 'bomba') : V.slots[k].nm + ' eliminou você') + (k !== v && how ? ' (' + how + ')' : '');
}
UI.feedTick = function (dt) {
  Fala.tick(); if (!V.pz) Fala.watch(dt);
  if (V.ph !== 'play' && V.ph !== 'rend') return;
  if (!UI.fSeen) UI.feedReset();
  const F = V.feed;
  if (Array.isArray(F) && F.length) { const last = F[F.length - 1], lid = last ? last.id : null; if (F.length !== UI.fLen || lid !== UI.fLast) { UI.fLen = F.length; UI.fLast = lid; for (const e of F) { if (!e || UI.fSeen.has(e.id)) continue; UI.fSeen.add(e.id); const v = e.v | 0; if (v < 0 || v >= NS || UI.fDone[v]) continue; UI.fDone[v] = 1; Fala.kill(e.id, e.k == null ? -1 : e.k | 0, v); feedPush(e.k == null ? -1 : e.k | 0, v); if (v === myIdx()) { UI.dead = deathWhy(e.k == null ? -1 : e.k | 0, v); UI.sig.spec = -1; if (V.revOn && V.t > SHRINK_AT && V.ph === 'play') toast(UI.dead + '. Vingança: ande pela borda e arremesse bombas!', 3400); }
  { const kk = e.k == null ? -1 : e.k | 0; if (!V.mode && kk >= 0 && kk !== v && kk < NS && V.slots[kk].k !== '-' && teamOf(kk) !== teamOf(v)) { Game.ks = Game.ks || []; const n = (Game.ks[kk] = (Game.ks[kk] || 0) + 1); G.ks = Game.ks; if (n >= 2 && V.ph === 'play' && Game.mode !== 'attract') { banner(n === 2 ? 'DUPLO ABATE!' : n === 3 ? 'ABATE TRIPLO!' : 'IMPARÁVEL!', 1600, V.slots[kk].nm, 'ks'); Au.play('streak'); if (kk === myIdx()) Au.buzz([40, 30, 60]); } } }
  if (e.k != null && (e.k | 0) === myIdx() && v !== (e.k | 0) && V.slots[v] && teamOf(v) !== teamOf(e.k | 0)) evilSet(true); } } }
  if (Game.evilT && Game.evilT < performance.now()) evilSet(false);
  if (LANES[V.map] && !V.nl && V.ph === 'play') { const q = carState(V.el), st = q.on ? 2 : q.w ? 1 : 0, m = V.map, old = UI.carSt; if (st !== old) { UI.carSt = st;
    if (st === 1) { toast({ 0: '🚜 Empilhadeira vindo! Saia do corredor!', 1: '🚙 Bugue vindo! Saia da trilha!', 3: '🐂 Boiada vindo! Saia da trilha!', 5: '⚽ Bola gigante vindo da ' + (q.d > 0 ? 'esquerda' : 'direita') + '!', 6: '🛒 Carrinhos desgovernados! Saia dos corredores!', 7: q.k ? '🚚 Caminhão vindo! Saia da rua!' : '🚗 Carro vindo! Saia da rua!' }[m]); Au.play({ 0: 'beeps', 1: 'buggyhorn', 3: 'moo', 5: 'whistle', 6: 'dingdong', 7: q.k ? 'truckhorn' : 'horn' }[m]); }
    if (st === 2) Au.play({ 0: 'forklift', 1: 'car', 3: 'stampede', 5: 'ballroll', 6: 'cart', 7: 'car' }[m]); if (st === 0 && old === 2 && m === 5) Au.play('crowd'); } } else UI.carSt = 0;
  if (V.slipFx && V.slipFx.n !== UI.sfN) { UI.sfN = V.slipFx.n; if (V.ph === 'play' && Game.mode !== 'attract') { Au.play('slip'); G.shake = Math.max(G.shake, 0.25); if (V.slipFx.i === myIdx()) Au.buzz([30, 40, 50]); } }
  { const mi2 = myIdx(), ik = mi2 >= 0 && V.ph === 'play' && V.slots[mi2].al && V.slots[mi2].ink ? 1 : 0; if (ik !== UI.inkOn) { UI.inkOn = ik; $('ink').classList.toggle('on', !!ik); if (ik) { Ink.start(); Au.play('splat'); Au.buzz(60); } else Ink.end(); } }
  for (let i = 0; i < NS; i++) { const q = V.slots[i], al = q.k !== '-' && q.al ? 1 : 0; if (UI.alWas[i] === 1 && !al && q.k !== '-' && V.ph === 'play') UI.fPend.push([i, 0.6]); if (al && V.mode >= 2 && UI.fDone[i]) { UI.fDone[i] = 0; UI.fPend = UI.fPend.filter(q => q[0] !== i); if (i === myIdx()) UI.sig.spec = -1; } UI.alWas[i] = al; }
  for (let j = UI.fPend.length - 1; j >= 0; j--) { const p = UI.fPend[j]; p[1] -= dt; if (p[1] <= 0) { UI.fPend.splice(j, 1); if (!UI.fDone[p[0]]) { UI.fDone[p[0]] = 1; feedPush(-1, p[0]); } } }
};
// ---------- dicas da primeira partida ----------
UI.obStart = function () {
  let seen = '1'; try { seen = localStorage.getItem('boom.ob'); } catch (e) { } const mi = myIdx(); if (seen || mi < 0 || UI.obOn || V.mode === 1) return;
  const touch = 'ontouchstart' in window, c = CHARS[V.slots[mi].ch], T = (id, a, b) => { $(id).firstChild.innerHTML = esc(a) + '<small>' + esc(b) + '</small>'; };
  T('ob-j', touch ? 'Arraste para andar' : 'Ande com as setas', touch ? 'Encoste o dedo aqui e puxe' : 'ou com W, A, S e D'); T('ob-b', touch ? 'Solte uma bomba' : 'Espaço solta a bomba', 'Ela quebra as caixas'); T('ob-a', touch ? 'Este é o seu poder' : 'Tecla E usa seu poder', c.tag);
  UI.obOn = true; UI.obDone = {}; UI.obW = 0; show('ob', true); $('hud').classList.add('obon'); UI.obGo('j');
};
// uma dica por vez: andar, bomba, poder
UI.obGo = function (k) {
  UI.obK = k; UI.obT = 0; for (const q of ['j', 'b', 'a']) { show('ob-' + q, q === k); $('hud').classList.toggle('ob-' + q, q === k); } $('ob').classList.toggle('mv', k !== 'j'); $('ob').classList.toggle('gap', !k);
};
UI.obNext = function () { const k = ['j', 'b', 'a'].find(q => !UI.obDone[q]); if (k) return UI.obGo(k); UI.obEnd(); if (V.ph === 'play') toast('É isso! Pegue os itens que saem das caixas.', 2800); };
UI.obEnd = function () { if (!UI.obOn) return; UI.obOn = false; UI.obGo(''); show('ob', false); $('hud').classList.remove('obon'); try { localStorage.setItem('boom.ob', '1'); } catch (e) { } };
UI.obDid = function (k) {   // a dica some quando o jogador faz o que ela pede, e a próxima espera um instante
  if (!UI.obOn || V.ph !== 'play' || UI.obDone[k]) return; UI.obDone[k] = 1; if (k === 'b') toast('Agora corra! O fogo sai em cruz.', 2600);
  if (k === UI.obK) { UI.obGo(''); UI.obW = k === 'b' ? 3.2 : 0.7; }
};
UI.obTick = function (dt) { if (UI.obW > 0) { UI.obW -= dt; if (UI.obW <= 0) UI.obNext(); return; } UI.obT += dt; if (UI.obT > 10) { UI.obDone[UI.obK] = 1; UI.obNext(); } };
// solo: um toque pula o replay, outro (com o placar na tela) chama a próxima rodada
UI.skip = function () {
  if (V.ph !== 'rend' || UI.phT < 0.8) return false;
  if (Game.mode !== 'solo') { if (!Replay.on) return false; Replay.stop(); return true; }   // online: cada um pula so o proprio replay; a proxima rodada continua no tempo do anfitriao
  if (Replay.on) { Replay.stop(); Sim.phT = Math.min(Sim.phT, V.mwin >= 0 ? 3.6 : 2.6); } else if (UI.phT - UI.cardT > 0.5) Sim.phT = 0; else return false;
  return true;
};
// botão tremendo: o toque chegou, mas não dá para usar agora
UI.nope = function (id, msg) {
  const b = $(id); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); Au.play('thud', 0.2);
  const n = performance.now(); if (msg && n - (UI.npT || 0) > 1800) { UI.npT = n; toast(msg, 1300); }
};
UI.onPhase = function () {
  if (Game.mode === 'attract') return;
  const ph = V.ph, inGame = ph === 'count' || ph === 'play' || ph === 'rend';
  show('home', false); show('ab-skip', false); show('lobby', ph === 'lobby'); show('hud', inGame); show('end', ph === 'mend' && V.mode !== 3); show('adv', false); show('advr', false); show('joinbox', false); if (!inGame) { show('mintro', false); document.body.classList.remove('hotp'); } if (ph !== 'lobby' || !isSim()) show('adj', false); if (ph !== 'lobby') show('heroes', false); if (!inGame) { show('banner', false); show('settings', false); show('emos', false); }
  provSet(); document.body.classList.toggle('ing', inGame); $('hud').classList.toggle('rend', ph === 'rend'); if (ph !== 'mend') confetti(false);
  if (G.inGame !== inGame) { G.inGame = inGame; fitCamera(); }
  if (ph === 'lobby') { UI.sig.lobby = ''; Game.ready = false; UI.rdT = 0; UI.rdOver = false; }
  if (ph === 'count') { introPhase(); UI.potH = -1; UI.drK = 0; UI.dead = ''; if (V.rnd === 1) { const wp = $('ab-wipe'); wp.classList.remove('go'); void wp.offsetWidth; wp.classList.add('go'); clearTimeout(UI.wpT); UI.wpT = setTimeout(() => wp.classList.remove('go'), 1200); } /* o portão nunca fica fechado, nem se o aparelho desligar as animações */ UI.c = -1; UI.sig.chips = ''; UI.sig.stats = ''; UI.sig.ab = ''; UI.sig.abp = -1; UI.sig.tt = -1; UI.feedReset(); UI.obStart(); UI.cdWas = 0; if (!$('settings').classList.contains('hide')) UI.holdSet(); }
  if (ph === 'play') UI.obStart();   // quem entrou sem ver a contagem também recebe as dicas
  if (ph === 'play') { UI.miT = Math.min(UI.miT || 0, 1); banner('VAI!', 700); Au.play('go'); }
  if (ph === 'rend' && V.mode >= 2) return modeRend();
  if (ph === 'rend') {
    const w = V.win >= 0 ? V.slots[V.win] : null, mi = myIdx(), mine = w && (w.i === mi || (V.teams && mi >= 0 && teamOf(mi) === teamOf(w.i))), col = w ? colOf(w.i) : '#9ba5bf';
    const title = w ? (V.teams ? TEAMNAME[w.tm] + ' venceu a rodada!' : w.i === mi ? 'Você venceu a rodada!' : w.nm + ' venceu a rodada!') : 'Empate!';
    const song = !!w && V.mwin >= 0 && Fala.ready('vitoria'), /* vitória da partida: a música começa na dança e continua no pódio */ showCard = () => { if (V.ph !== 'rend') return; UI.cardT = UI.phT;  if (song && isSim()) Sim.phT = Math.max(Sim.phT, 3.6); bannerSet(`<div class="rcard" style="--c:${col}"><div class="rc-h">${w ? avatar(w.ch, col) : ''}<div><small>Rodada ${V.rnd}${V.teams || !w ? '' : ' · ' + CHARS[w.ch].name}</small><b>${esc(title)}</b>${UI.dead && !mine ? `<i>${esc(UI.dead)}</i>` : ''}</div></div><div class="rc-s">${V.slots.filter(q => q.k !== '-').map(q => `<span class="${w && (q === w || (V.teams && teamOf(q.i) === teamOf(w.i))) ? 'w' : ''}">${avatar(q.ch, colOf(q.i))}${pips(q.w, V.wn)}</span>`).join('')}</div></div>${Game.mode === 'solo' ? '<em>Toque para continuar</em>' : ''}`, 9000, 'rc'); };   // fica até a próxima fase
    $('cine-s').textContent = 'Toque para pular';
    if (Replay.start()) { Replay.after = showCard; show('banner', false); } else { showCard(); if (isSim() && !song) Sim.phT = Math.min(Sim.phT, 3.4); }   // sem replay não há por que esperar os 4 s dele
    if (!song) Au.play(mine ? 'win' : 'lose'); UI.obEnd();
  }
  if (ph === 'mend' && V.mode === 3) return advEnd();
  if (ph === 'mend' && V.mode === 2) { UI.renderEnd(); return Au.play(V.res === 1 ? 'win' : 'lose'); }
  if (ph === 'mend') { UI.renderEnd(); const mi = myIdx(); if (!Fala.songOn()) Au.play(V.mwin >= 0 && mi >= 0 && teamOf(V.mwin) === teamOf(mi) ? 'win' : 'lose'); }
};
function hasRemote(mi) { for (const b of V.bombs) if (b.o === mi && b.type === 1) return true; return false; }
function chipsDirty(mi) {
  const c = UI.cc || (UI.cc = []); let d = UI.sig.chips === '';
  const h = V.wn * 4 + (V.teams ? 2 : 0) + MD.ver * 64 + (mi + 1) * 4096; if (c[0] !== h) { c[0] = h; d = true; }
  for (let i = 0; i < NS; i++) { const q = V.slots[i], o = 1 + i * 6, al = (q.al ? 1 : 0) + (q.away ? 2 : 0); if (c[o] !== q.k || c[o + 1] !== q.ch || c[o + 2] !== q.w || c[o + 3] !== al || c[o + 4] !== q.nm || c[o + 5] !== q.tm) { c[o] = q.k; c[o + 1] = q.ch; c[o + 2] = q.w; c[o + 3] = al; c[o + 4] = q.nm; c[o + 5] = q.tm; d = true; } }
  if (d) UI.sig.chips = '1'; return d;
}
// avisa todo mundo quando alguém cai e quando volta
UI.gone = function () { const W = UI.goneW || (UI.goneW = []), n = performance.now(); for (let i = 0; i < NS; i++) { const s = V.slots[i], a = s.k === 'h' && s.away && (V.ph === 'play' || V.ph === 'count') ? 1 : 0, w = W[i] || (W[i] = { t: 0, on: 0, nm: '' }); if (a) { if (!w.t) w.t = n; if (!w.on && n - w.t > 2500) { w.on = 1; w.nm = s.nm; if (i !== myIdx()) toast(s.nm + ' saiu do jogo ou caiu. O lugar fica guardado.', 3200); } } else { if (w.on && s.k === 'h' && s.nm === w.nm && V.ph !== 'lobby') toast(s.nm + ' voltou!'); w.t = 0; w.on = 0; } } };
UI.tick = function (dt) {
  UI.phT += dt;
  if (V.ph !== UI.ph || V.epoch !== UI.ep || Game.mode !== UI.mode) { UI.ph = V.ph; UI.ep = V.epoch; UI.mode = Game.mode; UI.phT = 0; UI.onPhase(); }
  if (Game.mode !== 'attract' && (V.ph === 'count' || V.ph === 'play') && Mu.on && !document.hidden && !V.pz) Mu.start(); else Mu.stop();
  if (Game.mode === 'attract') return;
  UI.reqs(); UI.gone();
  if (V.ph === 'lobby') { UI.lbT = (UI.lbT || 0) - dt; if (UI.sig.lobby === '' || UI.lbT <= 0) { UI.lbT = 0.16; UI.renderLobby(); } return; }
  if (V.ph === 'count' && V.c !== UI.c) { UI.c = V.c; if (UI.miT > 0) show('banner', false); else banner(String(V.c), 1150, V.mode === 3 ? 'Fase ' + Adv.tag(UI.advK | 0) + ' · ' + MAPS[V.map] : V.mode === 2 ? 'Contra o chefão' : 'Rodada ' + V.rnd + ' · ' + MAPS[V.map], 'cnt'); Au.play('beep'); }
  { const pz = !!(V.pz && G.inGame && !UI.setPz); if (pz !== UI.pzWas) { UI.pzWas = pz; show('pause', pz); if (!pz) UI.c = -1; if (pz) { const w = V.slots[V.pzBy | 0]; $('pz-who').textContent = w && w.k === 'h' ? (V.pzBy === myIdx() ? 'Você pausou a partida.' : w.nm + ' pausou a partida.') : ''; } } }
  if (!G.inGame) return;
  const hurry = V.ph === 'play' && !V.mode && V.t <= SHRINK_AT; if (hurry && !UI.hurry) { banner('DEPRESSA!', 1400, 'A arena está fechando'); Au.play('alarm'); } UI.hurry = hurry;
  if (V.ph === 'play' && V.t <= 10) { const sec = Math.ceil(V.t); if (sec !== UI.lastSec) { UI.lastSec = sec; Au.play('tick'); } }
  const mi = myIdx(), s = mi >= 0 ? V.slots[mi] : null, S = UI.sig;
  UI_modeTick(dt, mi); const pt = V.mode === 1 ? (V.pot && V.pot.h >= 0 ? Math.max(0, Math.ceil(V.pot.t)) : 15) : 0, tt = V.mode === 1 ? pt : Math.ceil(V.t), hot = V.mode === 1 ? (pt <= 5 ? 1 : 0) : V.t <= (V.mode ? 30 : SHRINK_AT) ? 1 : 0, hk = hot * 1000 + V.rnd + V.mode * 5000 + (V.mode === 3 ? (UI.advK | 0) * 20000 : 0);
  if (tt !== S.tt) { S.tt = tt; $('tm').textContent = Math.floor(tt / 60) + ':' + String(tt % 60).padStart(2, '0'); }
  if (hk !== S.hk) { S.hk = hk; $('clock').classList.toggle('hot', !!hot); $('rd').textContent = V.mode === 1 ? 'Batata' : V.mode === 2 ? 'Chefão' : V.mode === 3 ? 'Fase ' + Adv.tag(UI.advK | 0) : hot ? 'Morte súbita' : 'Rodada ' + V.rnd; }
  { const x = V.mode >= 2 ? V.lv * 100 + V.mons.length + V.mode * 10000 : 0; if (x !== S.lvx) { S.lvx = x; S.chips = ''; } }
  if (chipsDirty(mi) && V.mode >= 2) { $('chips').classList.toggle('many', V.mode === 2 && V.slots.filter(q => q.k !== '-').length > 4); $('chips').innerHTML = modeChips(mi); }
  else if (S.chips === '1' && V.mode < 2) { S.chips = '2'; const many = V.slots.filter(q => q.k !== '-').length > 4; $('chips').classList.toggle('many', many); $('chips').innerHTML = V.slots.map((q, i) => q.k === '-' ? '' : `<div class="pchip${q.al ? '' : ' dead'}${i === mi ? ' me' : ''}${q.away && q.k === 'h' ? ' off' : ''}">${avatar(q.ch, colOf(i), 'sm')}<span>${pips(q.w, V.wn)}</span></div>`).join(''); }
  UI.feedTick(dt);   // antes do aviso de eliminado, que mostra a causa
  const spec = !s || (!s.al && !s.rev), rv = !!(s && !s.al && s.rev), wt = !s && Game.mode === 'client' && (Net.wt || []).includes(Net.gid), sk = (wt ? 16 : 0) + (spec ? 1 : 0) + (rv ? 2 : 0) + (s ? 4 : 0) + (V.ph === 'play' ? 8 : 0);
  if (spec !== UI.specWas) { UI.specWas = spec; if (V.mode < 2) fitCamera(); }
  if (sk !== S.spec) {
    S.spec = sk; $('bt-ab').style.visibility = rv ? 'hidden' : ''; show('controls', !spec); show('stats', !spec); show('spec', spec && V.ph === 'play');
    if (spec) $('spec').innerHTML = wt ? '<b>Pedido enviado</b>Aguarde: o anfitrião vai liberar a sua volta' : s ? `<b>${esc(UI.dead || (V.mode >= 2 ? 'Você caiu' : 'Você foi eliminado'))}</b>${V.mode >= 2 ? (V.mode === 2 && !V.lv ? 'Um amigo levanta você se encostar por 3 segundos' : V.lv > 0 ? 'Você volta já, sem parte dos poderes' : 'Acabaram as vidas') : 'Assistindo ao resto da rodada'}` : 'Assistindo. Você entra na próxima partida';
  }
  if (spec && In.jon) UI.jend();
  if (s) {
    const ck = CHARS[s.ch], kick = s.kick || ck.k === 3 ? 1 : 0;
    const sh = s.maxB + s.range * 32 + s.spd * 1024 + (s.shield ? 32768 : 0) + kick * 65536 + (s.pierce ? 131072 : 0) + (s.glove ? 262144 : 0) + (s.punch ? 524288 : 0) + (s.curse ? 1048576 : 0) + (s.ice | 0) * 2097152 + (s.bnc ? 8388608 : 0);
    if (sh !== S.sth || S.stats === '') { S.sth = sh; S.stats = '1'; const was = UI.stWas || {}, now = UI.stWas = {}, it = (t, v) => { const q = v === '' ? 1 : v; now[t] = q; return `<span class="${v === '' ? 'f' : ''}${V.ph === 'play' && q > (was[t] || 0) ? ' up' : ''}"><img src="${G.icons[t]}" style="background:${t ? PU_BG[t] : '#7d86a8'}" alt="">${v}</span>`; }; $('stats').innerHTML = it(0, s.maxB) + it(1, s.range) + (s.spd ? it(2, s.spd) : '') + (s.shield ? it(3, '') : '') + (kick ? it(4, '') : '') + (s.pierce ? it(5, '') : '') + (s.glove ? it(6, '') : '') + (s.punch ? it(8, '') : '') + (s.ice ? it(9, '') : '') + (s.bnc ? it(14, '') : '') + (s.curse ? it(7, '') : ''); if (V.ph === 'play' && s.al && V.mode < 2 && UI.phT > 0.5 && [0, 1, 2, 4, 5, 6, 8].some(t => (was[t] || 0) > (now[t] || 0))) { toast('Ladrão! Levaram itens seus', 1800); Au.play('thud', 0.6); Au.buzz([40, 40, 40]); } }   // perder item com a rodada em andamento so acontece por roubo; vale tambem no convidado
    const remote = (ck.k === 0 && hasRemote(mi)) || (ck.k === 16 && s.sw), label = remote ? (ck.k === 16 ? 'CUSPIR' : 'DETONAR') : ck.btn;
    if (label !== S.ab || s.ch !== S.abch) { S.ab = label; S.abch = s.ch; $('ab-l').textContent = label; $('ab-i').innerHTML = abIcon(ck.k); $('bt-ab').style.setProperty('--c', ck.col); $('bt-ab').classList.toggle('arm', remote); S.abp = -1; }
    UI.abT = (UI.abT || 0) - dt;
    if (UI.abT <= 0 || S.abp === -1) { UI.abT = 0.1; const p = clamp(s.cd / ck.cd, 0, 1), pk = Math.round(p * 100) + (remote ? 1000 : 0); if (pk !== S.abp) { S.abp = pk; $('bt-ab').style.setProperty('--p', Math.round(p * 100) + '%'); $('bt-ab').classList.toggle('cool', p > 0.01 && !remote); } }
    const sec = s.cd > 0.05 && !remote ? Math.ceil(s.cd) : 0; if (sec !== S.abs) { S.abs = sec; $('ab-s').textContent = sec ? String(sec) : ''; }
    UI.whyT = (UI.whyT || 0) - dt;
    if (UI.whyT <= 0) {   // botão apagado = não dá para usar daqui
      UI.whyT = 0.1; const pl = V.ph === 'play' && s.al && !s.stun, p = rpos(mi), bw = pl ? bombWhy(s, p) : '', aw = pl ? abilWhy(s, p) : '', n = V.ph !== 'play' ? '' : rv ? (cdOver(s) ? '' : String(Math.ceil(s.cd))) : s.maxB > 1 && !s.ice ? String(Math.max(0, s.maxB - ownBombs(mi))) : '';
      $('bt-bomb').classList.toggle('no', rv ? V.ph === 'play' && !cdOver(s) : !!bw && bw !== HERE); $('bt-ab').classList.toggle('no', !!aw && aw !== 'cd'); if (n !== S.bbn) { S.bbn = n; $('bb-n').textContent = n; }
      if (p.m) UI.obDid('j');
    }
    if (s.cd <= 0.05 && UI.cdWas > 0.05 && s.al) { const el = $('bt-ab'); el.classList.remove('rdy'); void el.offsetWidth; el.classList.add('rdy'); Au.play('spark', 0.6); Au.buzz(15); }
    if (s.cd > 0.05 && UI.cdWas <= 0.05 && s.al) Au.play('abil'); UI.cdWas = s.cd;
  }
  if (UI.obOn && V.ph === 'play') UI.obTick(dt);
};

function autoQuality(dt) {   // aparelho sofrendo: anota durante a rodada e só troca a qualidade entre uma rodada e outra (no meio, as cores da arena inteira mudavam na cara do jogador)
  if (Game.qDown && V.ph === 'count') { Game.qDown = 0; if (!Game.qLock && G.q > 0) { setQuality(G.q - 1); toast('Gráficos ajustados para manter o jogo fluido.'); } }
  if (Game.qLock || G.q === 0 || V.ph !== 'play' || document.hidden || Game.mode === 'attract' || V.el < 2) { Game.fpsT = 0; Game.fpsN = 0; return; }
  Game.fpsT += dt; Game.fpsN++;
  if (Game.fpsT >= 4) { const fps = Game.fpsN / Game.fpsT; Game.fpsT = 0; Game.fpsN = 0; Game.qSlow = fps < 27 ? (Game.qSlow | 0) + 1 : 0; if (Game.qSlow >= 2) Game.qDown = 1; }
}

// ---------- abertura, carregamento e palco das telas ----------
const abCalm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
// arena que aparece atrás da tela inicial: muda a cada visita
function abHomeMap() { let n = 0; try { n = (parseInt(localStorage.getItem('boom.abm')) || 0) + 1; localStorage.setItem('boom.abm', n); } catch (e) { } return [7, 1, 5, 3, 6, 0][n % 6]; }
// abre espaço para o pedestal do herói: a casa do centro vira coluna e as da volta ficam sem blocos
function abClearing() { V.grid[idx(6, 5)] = PILLAR; for (const y of [2, 3, 4, 6, 7, 8]) if (V.grid[idx(6, y)] === BLOCK) V.grid[idx(6, y)] = EMPTY; for (const x of [5, 7]) for (const y of [4, 6]) if (V.grid[idx(x, y)] === BLOCK) V.grid[idx(x, y)] = EMPTY; for (const c of [[5, 6], [6, 6], [7, 6], [6, 7], [6, 8]]) V.grid[idx(c[0], c[1])] = PILLAR; }   // colunas invisíveis: nenhum bot passa na frente do herói
// a sala cobre a tela toda: não há por que desenhar a arena por baixo (poupa bateria do anfitrião enquanto espera)
function abCovered() { return !G.inGame && !AB.id && V.ph === 'lobby' && Game.mode !== 'attract'; }
function abLoad(k) { AB.load = Math.min(1, AB.load + k); const b = $('ab-bar'); if (b) b.style.transform = 'scaleX(' + (0.35 + 0.6 * AB.load).toFixed(3) + ')'; }
function abBootTick(dt) {
  const bo = $('boot'); if (!bo || UI.abOpen) return; UI.abWait = (UI.abWait || 0) + dt; UI.abFr = G.portraits[Game.ch] && AB.ch[0] ? (UI.abFr || 0) + 1 : 0;
  if (!(UI.abFr > 3) && UI.abWait < 6) return;
  UI.abOpen = true; const calm = abCalm(); let first = false; try { first = !localStorage.getItem('boom.intro'); localStorage.setItem('boom.intro', '1'); } catch (e) { }
  if ($('home').classList.contains('hide') || !$('joinbox').classList.contains('hide')) first = false;   // chegou por convite: direto ao assunto
  const b = $('ab-bar'); if (b) b.style.transform = 'none'; document.body.classList.toggle('ab-first', first); abStart(first, calm); bo.classList.add('open'); setTimeout(() => bo.remove(), calm ? 200 : 650);
  if (first && !calm) { const k = $('ab-skip'); k.classList.remove('hide'); const go = e => { e.preventDefault(); UI.eat = performance.now() + 350; abSkip(); }; k.addEventListener('pointerdown', go); addEventListener('keydown', abSkip, { once: true }); }
}
UI.abBang = function () { show('ab-skip', false); const h = document.body.classList; h.remove('ab-wait'); if (!AB.still) h.add('ab-bang'); setTimeout(() => h.remove('ab-bang'), 1300); };
UI.abPic = function (i) { const u = pimg(i); for (const b of document.querySelectorAll('.ch[data-c="' + i + '"]')) b.innerHTML = u; };
// pódio: vencedor (ou o time inteiro) no alto
UI.abRank = function () { const w = V.mwin >= 0 ? V.slots[V.mwin] : null, L = UI.endOrder(); return L.map(s => ({ ch: s.ch, top: V.mode === 2 ? V.res === 1 : !!w && (s === w || (V.teams && teamOf(s.i) === teamOf(w.i))) })); };
// ---------- laço principal ----------
let lastT = performance.now();
function step(dt) {
  if (Game.mode === 'client') { if (V.ph === 'play' && !V.pz && !Net.frozen) V.el += dt; netClientPoll(dt); if (Game.mode !== 'client') return; localUpdate(dt); netClientSend(dt); }
  else {
    if (Game.mode === 'host') { hostWatch(); if (Net.hold) { UI.tick(dt); return; } }
    if (V.ph === 'lobby') lobbyBuild(); else if (Game.mode === 'host') netHostPoll();
    localUpdate(dt);
    const ts = (Game.mode !== 'attract' && V.ph === 'play' && V.mode < 2 && !V.slots.some(s => { s._awT = s.away ? (s._awT || 0) + dt : 0; return s.k === 'h' && (s.al || s.rev) && !(s._awT > 10); })) ? 3 : 1;   // quem saiu ha mais de 10 s nao segura o resto da sala assistindo em velocidade normal
    for (let i = 0; i < ts; i++) simTick(dt);
    for (const s of V.slots) if (s.i === Game.li || s.k !== 'h') s.dash = s.dashT > 0 ? 1 : 0;
    if (Game.mode === 'attract' && V.ph === 'mend') startAttract();
    if (Game.mode === 'attract' && UI.abEp !== V.epoch) { UI.abEp = V.epoch; abClearing(); }
    if (Game.mode === 'host' && Net.chan) netHostSend(dt);
  }
  UI.tick(dt);
}
// tela sempre acesa durante a sala e a partida: se o celular do anfitrião bloqueia sozinho, o jogo de todos para
const Wake = { l: null, t: 0, busy: false, tick(dt) {
  if ((this.t -= dt) > 0) return; this.t = 2; const want = Game.mode !== 'attract' && !document.hidden;
  if (!want) { if (this.l) { const l = this.l; this.l = null; try { l.release().catch(() => { }); } catch (e) { } } return; }
  if ((this.l && !this.l.released) || this.busy || !navigator.wakeLock) return; this.busy = true;
  try { navigator.wakeLock.request('screen').then(l => { this.l = l; this.busy = false; }, () => { this.busy = false; this.t = 10; }); } catch (e) { this.busy = false; this.t = 10; }
} };
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.14, Math.max(0.001, (now - lastT) / 1000)); lastT = now; G.time += real;
  try {
    const t0 = performance.now(), n = Math.ceil(real / 0.035); for (let i = 0; i < n; i++) step(real / n);
    if (V.ph === 'play' && !V.pz) Replay.rec(); else if (V.ph !== 'rend') Replay.buf.length = 0; Replay.step(real);
    G.fx = Replay.on ? 0.4 : 1; if (G.hs > 0 && !Replay.on) { G.hs -= real; G.fx = Math.min(G.fx, 0.12); }
    const t1 = performance.now(); Replay.apply(); try { gfxSync(real); camUpdate(real); } finally { Replay.restore(); } autoQuality(real); const t2 = performance.now(); abPortraitTick(); if (!abCovered()) gfxRender();
    const pf = G.prof; pf[0] += t1 - t0; pf[1] += t2 - t1; pf[2] += performance.now() - t2; pf[3]++;
  } catch (e) { if (!window.__boomErr) { window.__boomErr = String(e && e.stack || e); console.error(e); } }
  Wake.tick(real); Last.tick(real);
  try { abBootTick(real); } catch (e) { }   // fora do bloco acima: um erro no desenho não pode deixar a abertura fechada
}
const BUILD = '/*__BUILD__*/';
// versão web: confere se há versão mais nova publicada (apps salvos na tela inicial guardam cópia antiga)
// só troca de versão na tela inicial ou na sala de espera de um convidado (nunca no meio de uma partida, nem derrubando a sala do anfitrião); o convidado volta com o código da sala preenchido
function verCheck() { if (!HOSTED || verCheck.busy) return; verCheck.busy = 1; try { fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(v => { verCheck.busy = 0; v = (v || '').trim(); const idle = Game.mode === 'attract' || (Game.mode === 'client' && V.ph === 'lobby'); if (v && v !== BUILD && idle && !location.search.includes('v=' + v)) location.replace(location.pathname + '?v=' + v + (Game.mode === 'client' && Net.code ? '#sala-' + Net.code : location.hash)); }).catch(() => { verCheck.busy = 0; }); } catch (e) { verCheck.busy = 0; } }
verCheck(); document.addEventListener('visibilitychange', () => { if (!document.hidden) verCheck(); });
try {
  gfxInit(); UI.init(); startAttract(); netInit(); loadModels();
  { const el = $('ver'); if (el) el.textContent = 'versão ' + BUILD; }
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); try { localStorage.setItem('boom.q', '0'); } catch (x) { } $('loaderr').classList.remove('hide'); $('loaderr').firstElementChild.innerHTML = '<h2>O vídeo do aparelho foi reiniciado</h2><p>Abra a página de novo para continuar. Os gráficos voltarão no modo leve.</p>'; });
  window.__boomReady = true; window.__boom = { V, G, Game, Net, Sim, In, UI, MD, AB, charShot, mdInfo, kill: killSlot, Wake, Fala, Au, advSetup, mkMon, simSetupMatch, MG, bossSt };
  requestAnimationFrame(frame);
} catch (e) { window.__boomErr = String(e && e.stack || e); console.error(e); }
