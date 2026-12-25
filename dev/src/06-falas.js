// ---------- falas engraçadas ----------
// Cada fala é um arquivo em static/falas/<id>.mp3. Para incluir outra: pôr o arquivo, somar uma linha em FALAS e chamar Fala.say(id, slot).
// As vozes são gravações da família (nada de voz de computador).
const FALAS = {
  errou: { t: 'Errou!', g: 1.7 },   // quem fala é quem escapou: o adversário mais perto de um poder de ataque que não pegou ninguém
  especial: { t: 'Você vai morrer!', g: 1.7 },   // ao soltar um poder de ataque, de vez em quando
  grito: { g: 2 },        // eliminado: na maioria das vezes, no lugar do grito de sempre
  gritao: { g: 2 },       // grito exagerado, raro: atropelado, bomba atômica, esmagado pela arena ou bala de canhão
  ferrei: { t: 'Me ferrei, amigos e amigas!', g: 2 },   // morreu na própria bomba, ficou encurralado antes de explodir ou (às vezes) foi o primeiro a morrer
  risada: { g: 1.7 },     // botão de provocação, ao lado da risada maléfica
  vitoria: { g: 1.5 },    // música da dança de quem venceu a partida inteira
};
const FALA_MISS = { 1: 3.4, 12: 2, 13: 3.6, 15: 4.2, 18: 5, 19: 1.5, 20: 2.5 };   // poder -> segundos até dar para dizer que errou
const Fala = {
  on: true, buf: {}, raw: {}, last: -1e9, el: null, slot: -1, til: 0, seen: 0, miss: [], cdP: [], nM: 0, tM: -1e9, rn: -1,
  async load() { if (!HOSTED) return; for (const k in FALAS) try { const r = await fetch('falas/' + k + '.mp3'); if (r.ok) this.raw[k] = await r.arrayBuffer(); } catch (e) { } },
  dec(k) { const c = Au.ctx, r = this.raw[k]; if (!c || !r) return; delete this.raw[k]; try { c.decodeAudioData(r, b => { this.buf[k] = b; }, () => { }); } catch (e) { } },
  tick() {
    if (this.song && V.ph !== 'rend' && V.ph !== 'mend') this.hush();
    if (Au.ctx) for (const k in this.raw) this.dec(k);
    const e = this.el; if (!e) return; const c = G.chars[this.slot], ok = performance.now() < this.til && c && c.g.visible && !G.replay && G.inGame;
    if (!ok) { if (performance.now() >= this.til || !G.inGame) { e.remove(); this.el = null; } else e.style.visibility = 'hidden'; return; }
    _v.set(c.g.position.x, 1.9, c.g.position.z).project(cam); const w = e.offsetWidth / 2 + 8, x = clamp((_v.x * 0.5 + 0.5) * G.w, w, Math.max(w, G.w - w)), top = (0.5 - _v.y * 0.5) * G.h, dn = top < 134;   // perto do placar, o balão vai para baixo do boneco
    const y = dn ? (0.5 - _v.set(c.g.position.x, 0, c.g.position.z + 0.75).project(cam).y * 0.5) * G.h : top; e.classList.toggle('dn', dn);
    e.style.visibility = 'visible'; e.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,${dn ? 0 : -100}%)`;
  },
  ready(id) { this.dec(id); return this.on && Au.on && !!this.buf[id] && !!Au.ctx && Au.ctx.state === 'running'; },
  // toca a gravação e abaixa a música enquanto ela dura
  snd(id, duck) {
    if (!this.ready(id)) return null; const c = Au.ctx, b = this.buf[id];
    try { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = FALAS[id].g; s.connect(g); g.connect(Au.sfx); s.start(); Au.duck(duck, b.duration); this.busy = performance.now() + b.duration * 1000; return this.cur = { s, g }; } catch (e) { return null; }
  },
  busy: 0, seed: 0, uses: [], nE: 0, tE: -1e9, gI: -1, gT: 0, song: null,
  // sorteio igual em todos os aparelhos: sai do desenho da arena no começo da rodada
  luck(a, b) { let h = (this.seed ^ Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return ((h ^ (h >>> 16)) >>> 0) % 100; },
  cur: null, nX: 0, nF: 0, fI: -1, fT: -1e9, rp: [], tr: [], trT: 0,
  cut() { const q = this.cur; this.cur = null; if (!q || performance.now() >= this.busy) return; try { const t = Au.ctx.currentTime; q.g.gain.setTargetAtTime(0, t, 0.03); q.s.stop(t + 0.2); } catch (e) { } },
  // morte marcante? decide pelo que cada aparelho já sabe: quem eliminou e o que havia naquela casa
  cause(i) {
    const s = V.slots[i]; let k = -1; for (const e of V.feed || []) if (e && (e.v | 0) === i) k = e.k == null ? -1 : e.k | 0;
    const x = clamp(Math.round(s.x), 0, GW - 1), y = clamp(Math.round(s.y), 0, GH - 1), c = idx(x, y);
    if (k < 0) return V.grid[c] === SOLID || !inb(Math.round(s.x), Math.round(s.y)) || V.map === 6 || (LANE[V.map] != null && y === LANE[V.map]) ? 'gritao' : '';
    for (const f of V.flames) if ((f.bt | 0) === 5 && f.cells.some(a => a[0] === x && a[1] === y)) return 'gritao';
    if (k === i) return 'ferrei';
    let dead = 0; for (const o of V.slots) if (o.k !== '-' && !o.al) dead++; return dead === 1 && this.luck(i, 60) < 35 ? 'ferrei' : '';
  },
  // som da morte, uma vez por eliminação: gritão e "me ferrei" no máximo uma vez por rodada cada (e o "me ferrei" com 45 s de intervalo); no resto, o grito de dor
  grito(i) {
    if (Game.mode === 'attract') return false; const n = performance.now(), ok = () => { this.gI = i; this.gT = performance.now(); return true; };
    if (!G.replay) {
      if (this.fI === i && n - this.fT < 3600) return ok();   // já estava dizendo "me ferrei": não grita por cima
      const q = this.cause(i); this.rp[i] = '';
      if (q === 'gritao' && this.nX < 1 && this.ready('gritao')) { this.cut(); this.snd('gritao', 0.25); this.nX++; this.rp[i] = q; return ok(); }
      if (q === 'ferrei' && this.nF < 1 && n - this.fT > 45000 && this.ready('ferrei')) { this.cut(); this.snd('ferrei', 0.25); this.nF++; this.rp[i] = q; this.fI = i; this.fT = n; this.balloon('ferrei', i, 3300); return ok(); }
    } else if (this.rp[i]) return n >= this.busy && this.snd(this.rp[i], 0.25) ? ok() : false;
    return this.luck(i, 50) < 70 && n >= this.busy && this.snd('grito', 0.35) ? ok() : false;
  },
  // encurralado: a bomba vai pegar esta casa e não há casa segura ao alcance antes de explodir
  stuck(s) {
    if (!s.al || s.shield || s.inv || s.kick || s.glove || (CHARS[s.ch].k === 6 && s.cd <= 0.05)) return false; const T = new Map();
    for (const b of V.bombs) { if (b.fly || (b.type !== 0 && b.type !== 5)) continue; for (const q of blastCells(Math.round(b.x), Math.round(b.y), b.type === 5 ? 4 : V.slots[b.o].range, V.slots[b.o].pierce, false)) { const c = idx(q[0], q[1]); T.set(c, Math.min(T.has(c) ? T.get(c) : 9, b.fuse)); } }
    const sx = clamp(Math.round(s.x), 0, GW - 1), sy = clamp(Math.round(s.y), 0, GH - 1), c0 = idx(sx, sy), t0 = T.get(c0); if (t0 == null || t0 > 2.1 || t0 < 0.7) return false;
    const seen = new Set([c0]), Q = [[sx, sy, 0]], v = 3.4 + (s.spd || 0) * 0.4;
    while (Q.length) { const [x, y, n] = Q.shift(); if (!T.has(idx(x, y))) return false; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue; const c = idx(nx, ny); if (seen.has(c) || V.grid[c] !== EMPTY || bombAtCell(nx, ny)) continue; seen.add(c); if ((n + 1) / v < (T.has(c) ? T.get(c) : 9) + 0.1) Q.push([nx, ny, n + 1]); } }
    return true;
  },
  trapTick(dt) {
    if (this.nF > 0 || performance.now() - this.fT < 45000 || (this.trT += dt) < 0.12) return; const st = this.trT; this.trT = 0;
    for (const s of V.slots) { if (!this.stuck(s)) { this.tr[s.i] = 0; continue; } const a = this.tr[s.i] || 0; this.tr[s.i] = a + st; if (a > 0.24 && a < 90) { this.tr[s.i] = 99; if (this.luck(s.i, 70) < 65 && performance.now() >= this.busy && this.ready('ferrei')) { this.snd('ferrei', 0.3); this.nF++; this.fI = s.i; this.fT = performance.now(); this.balloon('ferrei', s.i, 3300); return; } } }
  },
  songOn() { return !!this.song && performance.now() < this.song.end; },
  sing() { const q = this.snd('vitoria', 0.05); if (!q) return false; q.end = performance.now() + this.buf.vitoria.duration * 1000; this.song = q; return true; },
  hush() { const q = this.song; if (!q) return; this.song = null; if (performance.now() >= q.end) return; try { const t = Au.ctx.currentTime; q.g.gain.setTargetAtTime(0, t, 0.09); q.s.stop(t + 0.5); Au.duck(1, 0.01); } catch (e) { } },
  balloon(id, slot, ms) { if (this.el) this.el.remove(); const e = this.el = document.createElement('div'); e.className = 'fala'; e.textContent = FALAS[id].t; e.style.visibility = 'hidden'; document.body.appendChild(e); this.slot = slot; this.til = performance.now() + ms; this.last = performance.now(); this.seen++; },
  // uma fala por vez, com intervalo mínimo; o balão sai mesmo com o som desligado
  say(id, slot, wait) {
    const f = FALAS[id], n = performance.now(); if (!f || !this.on || Game.mode === 'attract' || n - this.last < 6000) return false; this.last = n; const rn = V.rnd;
    setTimeout(() => {
      if (Game.mode === 'attract' || V.rnd !== rn || (V.ph !== 'play' && V.ph !== 'rend')) return; this.snd(id, 0.3);
      this.balloon(id, slot, 1900);
    }, wait || 0); return true;
  },
  // cada aparelho percebe sozinho que alguém usou o poder (a recarga pulou) e espera para ver se pegou alguém: nada a mais pela rede
  watch(dt) {
    if (V.ph !== 'play' || V.rnd !== this.rn) { this.rn = V.rnd; this.miss.length = 0; this.nM = this.nE = 0; if (V.ph === 'count' || V.ph === 'lobby') { this.nX = this.nF = 0; this.fI = -1; this.tr.length = this.rp.length = 0; } this.uses.fill(0); let h = V.rnd * 977 + 5; for (let i = 0; i < V.grid.length; i++) h = Math.imul(h ^ V.grid[i], 16777619); this.seed = h >>> 0; for (let i = 0; i < NS; i++) this.cdP[i] = 9; if (V.ph !== 'play') return; }
    if (Game.mode !== 'attract') this.trapTick(dt);
    for (let i = 0; i < NS; i++) {
      const s = V.slots[i], w = FALA_MISS[CHARS[s.ch].k], up = s.al && s.cd > 0.3 && this.cdP[i] <= 0.05; this.cdP[i] = s.cd; if (!w || !up) continue; const u = this.uses[i] = (this.uses[i] | 0) + 1, n0 = performance.now();
      if (this.nE < 2 && n0 - this.tE > 20000 && n0 > this.busy && n0 > this.fT + 3400 && this.luck(i, u) < 25 && this.say('especial', i)) { this.nE++; this.tE = n0; }
      let d = 99, e = -1; for (const o of V.slots) if (o.al && teamOf(o.i) !== teamOf(i)) { const q = Math.abs(o.x - s.x) + Math.abs(o.y - s.y); if (q < d) { d = q; e = o.i; } } if (d <= 5) this.miss.push({ i, e, t: w });   // longe de todo mundo ele só estava abrindo caminho
    }
    for (let q = this.miss.length - 1; q >= 0; q--) { const m = this.miss[q]; m.t -= dt; if (m.t > 0) continue; this.miss.splice(q, 1); const n = performance.now(); if (n > this.busy && V.slots[m.e].al && this.nM < 3 && n - this.tM > 14000 && this.say('errou', m.e)) { this.nM++; this.tM = n; } }   // no máximo 3 por rodada, para não enjoar
  },
  // chamado uma vez por eliminação, em todos os aparelhos: quem pegou alguém não errou
  kill(id, k, v) { if (k >= 0 && k !== v) this.miss = this.miss.filter(m => m.i !== k); },
};
try { Fala.on = localStorage.getItem('boom.fala') !== '0'; } catch (e) { }
Fala.load();
