// ---------- falas engraçadas ----------
// Cada fala é um arquivo em static/falas/<id>.mp3. Para incluir outra: pôr o arquivo, somar uma linha em FALAS e chamar Fala.say(id, slot).
// As vozes são gravações da família (nada de voz de computador).
const FALAS = {
  errou: { t: 'Errou!', g: 1.7 },   // usou um poder de ataque com adversário por perto e não pegou ninguém
};
const FALA_MISS = { 1: 3.4, 12: 2, 13: 3.6, 15: 4.2, 18: 5, 19: 1.5, 20: 2.5 };   // poder -> segundos até dar para dizer que errou
const Fala = {
  on: true, buf: {}, raw: {}, last: -1e9, el: null, slot: -1, til: 0, seen: 0, miss: [], cdP: [], nM: 0, tM: -1e9, rn: -1,
  async load() { if (!HOSTED) return; for (const k in FALAS) try { const r = await fetch('falas/' + k + '.mp3'); if (r.ok) this.raw[k] = await r.arrayBuffer(); } catch (e) { } },
  dec(k) { const c = Au.ctx, r = this.raw[k]; if (!c || !r) return; delete this.raw[k]; try { c.decodeAudioData(r, b => { this.buf[k] = b; }, () => { }); } catch (e) { } },
  tick() {
    if (Au.ctx) for (const k in this.raw) this.dec(k);
    const e = this.el; if (!e) return; const c = G.chars[this.slot], ok = performance.now() < this.til && c && c.g.visible && !G.replay && G.inGame;
    if (!ok) { if (performance.now() >= this.til || !G.inGame) { e.remove(); this.el = null; } else e.style.visibility = 'hidden'; return; }
    _v.set(c.g.position.x, 1.9, c.g.position.z).project(cam); const w = e.offsetWidth / 2 + 8, x = clamp((_v.x * 0.5 + 0.5) * G.w, w, Math.max(w, G.w - w)), top = (0.5 - _v.y * 0.5) * G.h, dn = top < 134;   // perto do placar, o balão vai para baixo do boneco
    const y = dn ? (0.5 - _v.set(c.g.position.x, 0, c.g.position.z + 0.75).project(cam).y * 0.5) * G.h : top; e.classList.toggle('dn', dn);
    e.style.visibility = 'visible'; e.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,${dn ? 0 : -100}%)`;
  },
  // uma fala por vez, com intervalo mínimo; o balão sai mesmo com o som desligado
  say(id, slot, wait) {
    const f = FALAS[id], n = performance.now(); if (!f || !this.on || Game.mode === 'attract' || n - this.last < 6000) return false; this.last = n; const rn = V.rnd;
    setTimeout(() => {
      if (Game.mode === 'attract' || V.rnd !== rn || (V.ph !== 'play' && V.ph !== 'rend')) return; this.dec(id); const b = this.buf[id], c = Au.ctx;
      if (b && c && Au.on && c.state === 'running') try { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = f.g; s.connect(g); g.connect(Au.sfx); s.start(); Au.duck(0.3, b.duration); } catch (e) { }
      if (this.el) this.el.remove(); const e = this.el = document.createElement('div'); e.className = 'fala'; e.textContent = f.t; e.style.visibility = 'hidden'; document.body.appendChild(e); this.slot = slot; this.til = performance.now() + 1900; this.seen++;
    }, wait || 0); return true;
  },
  // cada aparelho percebe sozinho que alguém usou o poder (a recarga pulou) e espera para ver se pegou alguém: nada a mais pela rede
  watch(dt) {
    if (V.ph !== 'play' || V.rnd !== this.rn) { this.rn = V.rnd; this.miss.length = 0; this.nM = 0; for (let i = 0; i < NS; i++) this.cdP[i] = 9; if (V.ph !== 'play') return; }
    for (let i = 0; i < NS; i++) {
      const s = V.slots[i], w = FALA_MISS[CHARS[s.ch].k], up = s.al && s.cd > 0.3 && this.cdP[i] <= 0.05; this.cdP[i] = s.cd; if (!w || !up) continue;
      let d = 99; for (const o of V.slots) if (o.al && teamOf(o.i) !== teamOf(i)) d = Math.min(d, Math.abs(o.x - s.x) + Math.abs(o.y - s.y)); if (d <= 5) this.miss.push({ i, t: w });   // longe de todo mundo ele só estava abrindo caminho
    }
    for (let q = this.miss.length - 1; q >= 0; q--) { const m = this.miss[q]; m.t -= dt; if (m.t > 0) continue; this.miss.splice(q, 1); const n = performance.now(); if (this.nM < 3 && n - this.tM > 14000 && this.say('errou', m.i)) { this.nM++; this.tM = n; } }   // no máximo 3 por rodada, para não enjoar
  },
  // chamado uma vez por eliminação, em todos os aparelhos: quem pegou alguém não errou
  kill(id, k, v) { if (k >= 0 && k !== v) this.miss = this.miss.filter(m => m.i !== k); },
};
try { Fala.on = localStorage.getItem('boom.fala') !== '0'; } catch (e) { }
Fala.load();
