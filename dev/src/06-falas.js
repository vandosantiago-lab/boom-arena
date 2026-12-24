// ---------- falas engraçadas ----------
// Cada fala é um arquivo em static/falas/<id>.mp3. Para incluir outra: pôr o arquivo, somar uma linha em FALAS e chamar Fala.say(id, slot).
// As vozes são gravações da família (nada de voz de computador).
const FALAS = {
  errou: { t: 'Errou!', g: 1.7 },   // quem fala é quem escapou: o adversário mais perto de um poder de ataque que não pegou ninguém
  especial: { t: 'Você vai morrer!', g: 1.7 },   // ao soltar um poder de ataque, de vez em quando
  grito: { g: 2 },        // eliminado: na maioria das vezes, no lugar do grito de sempre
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
    try { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = FALAS[id].g; s.connect(g); g.connect(Au.sfx); s.start(); Au.duck(duck, b.duration); this.busy = performance.now() + b.duration * 1000; return { s, g }; } catch (e) { return null; }
  },
  busy: 0, seed: 0, uses: [], nE: 0, tE: -1e9, gI: -1, gT: 0, song: null,
  // sorteio igual em todos os aparelhos: sai do desenho da arena no começo da rodada
  luck(a, b) { let h = (this.seed ^ Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return ((h ^ (h >>> 16)) >>> 0) % 100; },
  grito(i) { if (Game.mode === 'attract' || this.luck(i, 50) >= 70 || performance.now() < this.busy || !this.snd('grito', 0.35)) return false; this.gI = i; this.gT = performance.now(); return true; },
  songOn() { return !!this.song && performance.now() < this.song.end; },
  sing() { const q = this.snd('vitoria', 0.05); if (!q) return false; q.end = performance.now() + this.buf.vitoria.duration * 1000; this.song = q; return true; },
  hush() { const q = this.song; if (!q) return; this.song = null; if (performance.now() >= q.end) return; try { const t = Au.ctx.currentTime; q.g.gain.setTargetAtTime(0, t, 0.09); q.s.stop(t + 0.5); Au.duck(1, 0.01); } catch (e) { } },
  // uma fala por vez, com intervalo mínimo; o balão sai mesmo com o som desligado
  say(id, slot, wait) {
    const f = FALAS[id], n = performance.now(); if (!f || !this.on || Game.mode === 'attract' || n - this.last < 6000) return false; this.last = n; const rn = V.rnd;
    setTimeout(() => {
      if (Game.mode === 'attract' || V.rnd !== rn || (V.ph !== 'play' && V.ph !== 'rend')) return; this.snd(id, 0.3);
      if (this.el) this.el.remove(); const e = this.el = document.createElement('div'); e.className = 'fala'; e.textContent = f.t; e.style.visibility = 'hidden'; document.body.appendChild(e); this.slot = slot; this.til = performance.now() + 1900; this.seen++;
    }, wait || 0); return true;
  },
  // cada aparelho percebe sozinho que alguém usou o poder (a recarga pulou) e espera para ver se pegou alguém: nada a mais pela rede
  watch(dt) {
    if (V.ph !== 'play' || V.rnd !== this.rn) { this.rn = V.rnd; this.miss.length = 0; this.nM = this.nE = 0; this.uses.fill(0); let h = V.rnd * 977 + 5; for (let i = 0; i < V.grid.length; i++) h = Math.imul(h ^ V.grid[i], 16777619); this.seed = h >>> 0; for (let i = 0; i < NS; i++) this.cdP[i] = 9; if (V.ph !== 'play') return; }
    for (let i = 0; i < NS; i++) {
      const s = V.slots[i], w = FALA_MISS[CHARS[s.ch].k], up = s.al && s.cd > 0.3 && this.cdP[i] <= 0.05; this.cdP[i] = s.cd; if (!w || !up) continue; const u = this.uses[i] = (this.uses[i] | 0) + 1, n0 = performance.now();
      if (this.nE < 2 && n0 - this.tE > 20000 && n0 > this.busy && this.luck(i, u) < 25 && this.say('especial', i)) { this.nE++; this.tE = n0; }
      let d = 99, e = -1; for (const o of V.slots) if (o.al && teamOf(o.i) !== teamOf(i)) { const q = Math.abs(o.x - s.x) + Math.abs(o.y - s.y); if (q < d) { d = q; e = o.i; } } if (d <= 5) this.miss.push({ i, e, t: w });   // longe de todo mundo ele só estava abrindo caminho
    }
    for (let q = this.miss.length - 1; q >= 0; q--) { const m = this.miss[q]; m.t -= dt; if (m.t > 0) continue; this.miss.splice(q, 1); const n = performance.now(); if (V.slots[m.e].al && this.nM < 3 && n - this.tM > 14000 && this.say('errou', m.e)) { this.nM++; this.tM = n; } }   // no máximo 3 por rodada, para não enjoar
  },
  // chamado uma vez por eliminação, em todos os aparelhos: quem pegou alguém não errou
  kill(id, k, v) { if (k >= 0 && k !== v) this.miss = this.miss.filter(m => m.i !== k); },
};
try { Fala.on = localStorage.getItem('boom.fala') !== '0'; } catch (e) { }
Fala.load();
