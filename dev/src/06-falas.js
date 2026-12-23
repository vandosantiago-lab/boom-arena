// ---------- falas engraçadas ----------
// Cada fala é um arquivo em static/falas/<id>.mp3. Para incluir outra: pôr o arquivo, somar uma linha em FALAS e chamar Fala.say(id, slot).
const FALAS = {
  querer: { t: 'Foi sem querer querendo!', g: 1.5 },          // morreu na própria bomba
  paciencia: { t: 'Ninguém tem paciência comigo!', g: 1.5 },   // primeiro a cair na rodada
};
const Fala = {
  on: true, buf: {}, raw: {}, last: -1e9, el: null, slot: -1, til: 0, seen: 0,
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
  // chamado uma vez por eliminação, em todos os aparelhos; o sorteio usa o número do evento para todos ouvirem a mesma fala
  kill(id, k, v) {
    if (V.ph !== 'play' && V.ph !== 'rend') return; const h = (Math.imul((id | 0) + 11, 2654435761) >>> 0) % 100, first = Object.keys(UI.fDone).length === 1;
    if (k === v) this.say('querer', v, 900); else if (first && h < 65) this.say('paciencia', v, 900);
  },
};
try { Fala.on = localStorage.getItem('boom.fala') !== '0'; } catch (e) { }
Fala.load();
