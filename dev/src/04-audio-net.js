// ===================== ÁUDIO =====================
// caminho do som: cada efeito tem a sua voz (volume, lado) -> efeitos ┐
//                                   música -> abaixa nas explosões -> ┴ limitador -> corte suave -> alto-falante
const AU_TRIM = { boom: 0.91, boomR: 0.79, boomM: 1.06, boomA: 1.5, boomS: 0.42, boomC: 0.92, boomH: 0.93, place: 0.86, land: 0.72, kick: 0.81, ping: 0.85, mine: 1.16, pick: 1, die: 1.64, evil: 3.2, streak: 1.17, splat: 0.87, truckhorn: 1.12, trophy: 0.72, sizzle: 1.16, thud: 0.94, slam: 0.93, moo: 1.55, stampede: 2.09, rumble: 1.27, cannon: 1.04, thunder: 0.9, wave: 1.24, horn: 1.07, car: 1.17, cluck: 0.89, breath: 1.76, magic: 1.15, boing: 1.08, whoosh: 1.17, slip: 0.41, hook: 1.29, charge: 1.48, zap: 1.3, beep: 1.1, go: 0.79, win: 1.15, lose: 1.41, abil: 1.14, tele: 1.05, click: 1, emo: 0.98, crack: 1.15, spark: 0.89, clang: 0.95, shing: 1.15, alarm: 1.23, step: 0.8, freeze: 0.68, curse: 2.32, dizzy: 1.35, tick: 1.16, gulp: 0.84, spit: 1.46, shield: 0.9, shdown: 0.72, fuse: 0.53 };
const AU_PRI = { boom: 3, sizzle: 3, die: 3, alarm: 3, win: 3, lose: 3, trophy: 3, go: 3, beep: 3, streak: 3, horn: 2, truckhorn: 2, moo: 2, cannon: 2, charge: 2, zap: 2, breath: 2, pick: 2, clang: 2, evil: 2, step: 0, cluck: 0, spark: 0, crack: 0, fuse: 0, tick: 2 };
const AU_GATE = { crack: 70, spark: 120, kick: 120, shing: 400, land: 60, ping: 80, thud: 60, slam: 90, fuse: 220, splat: 200, cluck: 90, die: 90, sizzle: 200, clang: 80, zap: 80, whoosh: 60, dizzy: 200, curse: 200 };
const Au = {
  ctx: null, on: true, vib: true, master: null, noise: null, lastBoom: 0, lastBoomV: 0, sfx: null, mus: null, out: null, vs: [], pan: 0, bt: 0, it: -1, off: false, born: 0, _e: 0,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') { try { this.ctx.resume().catch(() => { }); } catch (e) { } } return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    try { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC(); try { this.ctx.resume().catch(() => { }); } catch (e) { } this.build(); } catch (e) { this.ctx = null; }
  },
  build() {
    const c = this.ctx; this.born = performance.now(); this.vs.length = 0;
    this.master = c.createGain(); this.master.gain.value = 0.8; this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(this.master); this.mus.connect(this.master);
    const L = c.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 6; L.ratio.value = 16; L.attack.value = 0.002; L.release.value = 0.16;   // limitador: várias bombas juntas não estouram o alto-falante
    const p = c.createGain(); p.gain.value = 0.72;   // desfaz o ganho que o navegador soma sozinho no compressor
    const w = c.createWaveShaper(); w.curve = this.curve(1); this.master.connect(L); L.connect(p); p.connect(w); w.connect(c.destination);
    this.drv = this.curve(3.2);
    const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
  },
  // k = 1: reto até 0,7 e arredonda até 0,97 (nunca passa de 1); k maior: saturação, que faz o grave aparecer no alto-falante pequeno do celular
  curve(k) { const n = 1025, a = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1, s = Math.sign(x), m = Math.abs(x); a[i] = k === 1 ? s * (m < 0.7 ? m : 0.7 + 0.27 * Math.tanh((m - 0.7) / 0.27)) : Math.tanh(x * k) / Math.tanh(k); } return a; },
  end(t) { if (t > this._e) this._e = t; },
  // abre uma voz; com muitas ao mesmo tempo, apaga (sem estalo) a menos importante e mais antiga
  voice(v, pri) {
    const c = this.ctx, t = c.currentTime, L = this.vs, max = typeof G !== 'undefined' && G.lo ? 11 : 15;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].e < t) { try { L[i].g.disconnect(); if (L[i].p) L[i].p.disconnect(); } catch (e) { } L.splice(i, 1); }
    if (L.length >= max) { let k = 0; for (let i = 1; i < L.length; i++) if (L[i].pri < L[k].pri) k = i; if (L[k].pri > pri) return null; const o = L[k]; try { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.012); } catch (e) { } L.splice(k, 1); setTimeout(() => { try { o.g.disconnect(); if (o.p) o.p.disconnect(); } catch (e) { } }, 90); }
    const g = c.createGain(); g.gain.value = v; let p = null; if (this.pan && c.createStereoPanner) { p = c.createStereoPanner(); p.pan.value = this.pan; g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    const q = { g, p, pri, e: t + 9 }; L.push(q); return q;
  },
  duck(to, hold) { if (!this.mus) return; const g = this.mus.gain, t = this.ctx.currentTime; try { g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.015); g.setTargetAtTime(1, t + hold, 0.28); } catch (e) { } },
  tone(f0, f1, dur, type, vol, delay = 0, to) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.006, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(to || this.out); o.start(t); o.stop(t + dur + 0.02); this.end(t + dur + 0.03); },
  nz(dur, f0, f1, vol, delay = 0, to, ty) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = ty || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.003, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(to || this.out); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02); this.end(t + dur + 0.03); },
  // explosão em camadas: estalo, corpo que despenca, fogo, ronco e estilhaços. s = tamanho, p = altura, br = brilho
  blast(s, p, br, v) {
    const c = this.ctx, k = p * (0.93 + Math.random() * 0.14), ws = c.createWaveShaper(), f = c.createBiquadFilter(); ws.curve = this.drv; f.type = 'lowpass'; f.frequency.value = 700 + 9500 * v * v * br; ws.connect(f); f.connect(this.out);   // longe = abafado
    this.nz(0.05, 9000, 2500, 0.5 * br, 0, ws); this.tone(210 * k, 42 * k, 0.16 + 0.12 * s, 'sine', 0.75, 0, ws); this.tone(330 * k, 70 * k, 0.12 + 0.08 * s, 'triangle', 0.32, 0, ws);
    this.nz(0.3 + 0.3 * s, 3600 * br * k, 160, 0.55, 0.004, ws); this.nz(0.5 + 0.6 * s, 420, 70, 0.34, 0.05, ws); this.tone(62 * k, 30, 0.4 + 0.5 * s, 'sine', 0.4, 0.03, f);
    for (let i = 0, n = 2 + (3 * s | 0); i < n; i++) this.nz(0.03 + Math.random() * 0.05, 2600 + Math.random() * 3500, 900, 0.13 * br, 0.16 + Math.random() * (0.25 + 0.4 * s), f);
  },
  // risada "muahahaha": voz sintetizada com formantes (filtros que imitam a boca aberta em "a")
  // grito de desespero: um "AAAAAAH!" comprido e tremido que sobe, oscila e despenca no fim (cada vez numa altura diferente)
  scream(v = 1) {
    const c = this.ctx, t0 = c.currentTime + 0.02, D = 1.9, k = 0.8 + Math.random() * 0.55, src = c.createOscillator(), sg = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
    src.type = 'sawtooth'; const fr = src.frequency; fr.setValueAtTime(300 * k, t0); fr.exponentialRampToValueAtTime(560 * k, t0 + 0.16); fr.exponentialRampToValueAtTime(470 * k, t0 + 0.6); fr.exponentialRampToValueAtTime(640 * k, t0 + 1.0); fr.exponentialRampToValueAtTime(520 * k, t0 + 1.45); fr.exponentialRampToValueAtTime(210 * k, t0 + D);
    vib.frequency.setValueAtTime(7, t0); vib.frequency.linearRampToValueAtTime(13, t0 + D); vg.gain.value = 34 * k; vib.connect(vg); vg.connect(fr); vib.start(t0); vib.stop(t0 + D);
    sg.gain.setValueAtTime(0.0001, t0); sg.gain.linearRampToValueAtTime(1, t0 + 0.05); sg.gain.setValueAtTime(1, t0 + D * 0.8); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + D);
    for (const [ff, fa, q] of [[860, 1.0, 8], [1250, 0.7, 8], [2750, 0.3, 7], [3600, 0.14, 6]]) { const bp = c.createBiquadFilter(), fg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff * (0.9 + k * 0.1); bp.Q.value = q; fg.gain.value = fa * 0.3 * v; src.connect(bp); bp.connect(fg); fg.connect(sg); }
    sg.connect(this.out); src.start(t0); src.stop(t0 + D + 0.03);
  },
  laugh(v = 1) {
    const c = this.ctx, t0 = c.currentTime + 0.02, F = [[640, 0.9, 11], [1150, 0.5, 9], [2600, 0.22, 7], [3400, 0.1, 6]];
    const syl = [[0.22, 148, 1.0], [0.3, 170, 1.25], [0.2, 138, 1.0], [0.19, 126, 0.9], [0.18, 115, 0.8], [0.26, 100, 0.75], [0.34, 86, 0.6]];
    let t = t0; const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.2; vg.gain.value = 4.5; vib.connect(vg); vib.start(t0); vib.stop(t0 + 2.4);
    for (const [dur, f0, amp] of syl) {
      const src = c.createOscillator(), sg = c.createGain(); src.type = 'sawtooth';
      src.frequency.setValueAtTime(f0 * 1.14, t); src.frequency.exponentialRampToValueAtTime(f0 * 0.88, t + dur); vg.connect(src.frequency);
      // envelope de cada "ha": ataque com um sopro de "h", corpo cheio, queda rápida
      sg.gain.setValueAtTime(0.0001, t); sg.gain.linearRampToValueAtTime(amp, t + 0.035); sg.gain.setValueAtTime(amp, t + dur * 0.55); sg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.96);
      for (const [ff, fa, q] of F) { const bp = c.createBiquadFilter(), fg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff * (0.94 + Math.random() * 0.12); bp.Q.value = q; fg.gain.value = fa * 0.34 * v; src.connect(bp); bp.connect(fg); fg.connect(sg); }
      this.nz(0.05, 3200, 1200, 0.1 * amp * v, t - c.currentTime);
      sg.connect(this.out); src.start(t); src.stop(t + dur + 0.03); t += dur * 1.06;
    }
  },
  play(name, v = 1) {
    if (!this.on || !this.ctx || Game.mode === 'attract' || !(v > 0.01)) return;
    const st = this.ctx.state; if (st !== 'running' && !this.off && (st !== 'suspended' || performance.now() - this.born > 500)) return;   // áudio parado: não empilha sons para estourarem todos juntos na volta
    const bm = name.startsWith('boom'), n = performance.now(); if (bm && name === 'boom') name = { 5: 'boomA', 7: 'boomC', 9: 'boomH' }[this.bt] || name;
    if (bm) { if (n - this.lastBoom < 50 && v < this.lastBoomV + 0.2) return; this.lastBoom = n; this.lastBoomV = v; }
    else if (this.gate(name, AU_GATE[name] || 25)) return;
    try {
    const pri = bm ? 3 : AU_PRI[name] == null ? 1 : AU_PRI[name], q = this.voice(v * (AU_TRIM[name] || 1), pri + Math.min(0.9, v * 0.5)); if (!q) return; this._e = 0; this.out = q.g;
    if (bm && v > 0.45) this.duck(name === 'boomA' ? 0.18 : 1 - 0.55 * v, name === 'boomA' ? 1.1 : 0.22); else if (name === 'die' || name === 'evil' || name === 'win' || name === 'trophy') this.duck(0.35, 0.8);
    this.recipe(name, v); q.e = this._e || this.ctx.currentTime + 2.5; this.out = null;
    } catch (e) { this.out = null; }
  },
  recipe(name, v0) {
    const v = 1;   // o volume e a distância já estão na voz
    try {
      if (name.startsWith('boom')) {   // cada tipo de bomba tem a sua explosão
        if (name === 'boomR') { this.blast(0.35, 1.35, 1.25, v0); this.tone(1900, 420, 0.09, 'square', 0.12); this.tone(2600, 2600, 0.05, 'square', 0.07, 0.02); }                          // remota: estalo seco e elétrico
        else if (name === 'boomM') { this.blast(0.6, 0.72, 0.5, v0); this.nz(0.75, 5200, 2600, 0.12, 0.12); this.tone(95, 34, 0.5, 'triangle', 0.5); }                                          // mina: "fuump" abafado com terra caindo
        else if (name === 'boomA') { this.blast(1.7, 0.62, 1.1, 1); this.nz(1.9, 2600, 60, 0.7, 0.03); this.tone(260, 60, 0.9, 'sawtooth', 0.22, 0.02); this.tone(72, 22, 1.7, 'sine', 0.6); this.tone(150, 30, 1.2, 'triangle', 0.35, 0.02); this.nz(1.6, 420, 60, 0.45, 0.45); }   // atômica: estrondo longo
        else if (name === 'boomS') this.blast(0.15, 1.5, 0.95, v0);                                                                                                                              // bombardeio: estouro curto
        else if (name === 'boomC') { this.blast(0.45, 1.1, 1, v0); [1200, 1600, 2100].forEach((f, i) => this.tone(f, f * 0.7, 0.09, 'triangle', 0.14, 0.12 + i * 0.05)); }                      // clone: estouro com confete
        else if (name === 'boomH') { this.blast(0.55, 1, 1, v0); this.tone(900, 1500, 0.08, 'sawtooth', 0.2, 0.05); this.tone(1500, 500, 0.24, 'sawtooth', 0.17, 0.13); }                       // galinha: "có!" no meio do estrondo
        else this.blast(0.7, 1, 1, v0);
      }
      else if (name === 'place') { this.tone(240, 120, 0.09, 'triangle', 0.4); this.nz(0.04, 2600, 900, 0.14); this.nz(0.22, 7000, 5000, 0.035, 0.05); }   // toque no chão e pavio acendendo
      else if (name === 'pick') {   // o som diz o tipo: comum, especial ou caveira
        if (this.it === 7) { this.tone(420, 180, 0.3, 'sawtooth', 0.14); this.tone(445, 190, 0.3, 'sawtooth', 0.14, 0.01); }
        else if (this.it > 8 && this.it !== 13) [659, 880, 1109, 1319, 1760].forEach((f, i) => { this.tone(f, f, 0.16, 'triangle', 0.2, i * 0.05); this.tone(f * 2, f * 2, 0.1, 'sine', 0.07, i * 0.05); });
        else { this.tone(660, 990, 0.09, 'triangle', 0.3); this.tone(990, 1480, 0.13, 'triangle', 0.3, 0.07); this.tone(1980, 2960, 0.12, 'sine', 0.07, 0.07); }
      }
      else if (name === 'die') {   // sorteia um som engraçado
        const k = (Math.random() * 3) | 0;
        if (k === 0) { this.tone(1500, 170, 0.75, 'sine', 0.32 * v); this.tone(170, 460, 0.13, 'triangle', 0.34 * v, 0.76); this.tone(460, 240, 0.16, 'triangle', 0.26 * v, 0.9); }                       // apito escorregando + "boing"
        else if (k === 1) { [311, 293, 277].forEach((f, j) => this.tone(f, f * 0.94, 0.24, 'sawtooth', 0.2 * v, j * 0.27)); this.tone(262, 200, 0.75, 'sawtooth', 0.22 * v, 0.81); this.tone(131, 100, 0.75, 'triangle', 0.2 * v, 0.81); }   // trombone triste
        else { this.tone(900, 1700, 0.08, 'square', 0.16 * v); this.tone(1700, 520, 0.2, 'square', 0.16 * v, 0.08); this.tone(620, 1300, 0.07, 'square', 0.14 * v, 0.34); this.tone(1300, 380, 0.22, 'square', 0.14 * v, 0.41); this.nz(0.2, 900, 180, 0.3 * v, 0.66); }   // brinquedo de apertar + "ploft"
      }
      else if (name === 'evil') this.laugh(v);
      else if (name === 'streak') { [[392, 0], [523, 0.09], [659, 0.18], [784, 0.27]].forEach(q => { this.tone(q[0], q[0] * 1.01, 0.22, 'square', 0.14 * v, q[1]); this.tone(q[0] / 2, q[0] / 2, 0.22, 'triangle', 0.12 * v, q[1]); }); this.tone(1568, 1200, 0.4, 'sine', 0.1 * v, 0.36); this.nz(0.3, 8000, 3000, 0.08 * v, 0.27); }   // "muahahaha"
      else if (name === 'splat') { this.nz(0.28, 1400, 160, 0.6 * v); this.tone(260, 70, 0.22, 'sine', 0.5 * v); this.nz(0.2, 600, 120, 0.4 * v, 0.12); }
      else if (name === 'truckhorn') { for (const f of [146, 185]) { this.tone(f, f, 0.9, 'sawtooth', 0.2 * v); this.tone(f, f, 0.5, 'sawtooth', 0.2 * v, 1.0); } }
      else if (name === 'trophy') { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone(f, f, 0.3, 'triangle', 0.22 * v, i * 0.11); this.tone(f * 2, f * 2, 0.2, 'sine', 0.08 * v, i * 0.11); }); this.tone(1047, 1047, 0.9, 'triangle', 0.2 * v, 0.75); this.tone(1319, 1319, 0.9, 'triangle', 0.16 * v, 0.75); this.tone(1568, 1568, 0.9, 'triangle', 0.16 * v, 0.75); }
      else if (name === 'sizzle') { if (!this.noScr) this.scream(v); this.nz(2.0, 2600, 900, 0.16 * v); for (let i = 0; i < 12; i++) this.nz(0.03, 5000, 2000, 0.2 * v, Math.random() * 1.9); }
      else if (name === 'thud') { this.nz(0.14, 420, 90, 0.5 * v); this.tone(110, 45, 0.2, 'sine', 0.5 * v); this.nz(0.5, 3000, 600, 0.1 * v, 0.1); }
      else if (name === 'moo') { for (const [d, f] of [[0, 150], [0.75, 135]]) { this.tone(f, f * 1.25, 0.25, 'sawtooth', 0.22 * v, d); this.tone(f * 1.25, f * 0.8, 0.45, 'sawtooth', 0.22 * v, d + 0.25); this.tone(f * 2.5, f * 1.6, 0.6, 'triangle', 0.1 * v, d); } }
      else if (name === 'stampede') { for (let i = 0; i < 22; i++) { this.nz(0.07, 260, 90, 0.34 * v, i * 0.09 + Math.random() * 0.03); this.tone(80, 50, 0.07, 'sine', 0.3 * v, i * 0.09); this.nz(0.035, 1500, 500, 0.22, i * 0.09 + Math.random() * 0.04); } }
      else if (name === 'rumble') { this.nz(2.0, 180, 70, 0.5 * v); this.tone(60, 42, 2.0, 'sine', 0.35 * v); this.nz(1.6, 900, 300, 0.2 * v, 0.2); for (let i = 0; i < 9; i++) this.nz(0.09, 1300 + Math.random() * 900, 300, 0.2, 0.1 + i * 0.2 + Math.random() * 0.08); }
      else if (name === 'beeps') { for (let i = 0; i < 4; i++) this.tone(1180, 1180, 0.16, 'square', 0.11 * v, i * 0.32); }
      else if (name === 'forklift') { this.tone(70, 120, 1.0, 'sawtooth', 0.2 * v); this.tone(120, 80, 0.9, 'sawtooth', 0.18 * v, 1.0); this.tone(420, 560, 1.7, 'triangle', 0.06 * v); this.nz(1.8, 420, 260, 0.2 * v); for (let i = 0; i < 5; i++) this.nz(0.04, 2400, 900, 0.14, i * 0.33); }
      else if (name === 'buggyhorn') { [523, 659, 784, 659, 784].forEach((f, i) => { this.tone(f, f, i === 4 ? 0.34 : 0.13, 'square', 0.1 * v, i * 0.15); this.tone(f * 0.5, f * 0.5, 0.12, 'square', 0.07 * v, i * 0.15); }); }
      else if (name === 'whistle') { for (const d of [0, 0.3]) { for (let i = 0; i < 9; i++) this.tone(i & 1 ? 2350 : 2150, i & 1 ? 2150 : 2350, 0.028, 'sine', 0.16 * v, d + i * 0.024); this.nz(0.22, 5200, 4200, 0.07 * v, d); } }
      else if (name === 'ballroll') { for (let i = 0; i < 4; i++) { this.tone(150, 62, 0.16, 'sine', 0.42 * v, i * 0.5); this.nz(0.06, 900, 300, 0.2 * v, i * 0.5); } this.nz(1.8, 260, 160, 0.2 * v); }
      else if (name === 'crowd') { this.nz(0.5, 700, 1300, 0.22 * v); this.nz(1.7, 1300, 800, 0.3 * v, 0.3); for (let i = 0; i < 7; i++) this.tone(260 + i * 38, 330 + i * 40, 1.1, 'triangle', 0.028 * v, 0.1 + Math.random() * 0.25); }
      else if (name === 'dingdong') { for (const [f, d] of [[784, 0], [659, 0.32], [523, 0.64]]) { this.tone(f, f, 0.6, 'sine', 0.2 * v, d); this.tone(f * 2, f * 2, 0.3, 'sine', 0.06 * v, d); } }
      else if (name === 'cart') { for (let i = 0; i < 26; i++) { this.nz(0.03, 3600 + Math.random() * 2600, 1500, 0.15 * v, i * 0.07 + Math.random() * 0.02); if (i % 3 === 0) this.tone(1500 + Math.random() * 1400, 1300, 0.05, 'triangle', 0.07 * v, i * 0.07); } this.nz(1.7, 500, 320, 0.16 * v); }
      else if (name === 'cannon') { this.nz(0.5, 700, 80, 0.5 * v); this.tone(120, 38, 0.5, 'sine', 0.5 * v); this.tone(1900, 500, 1.5, 'sine', 0.09 * v, 0.45); }
      else if (name === 'thunder') { this.nz(1.8, 500, 60, 0.4 * v, 0.15); this.nz(1.1, 1600, 200, 0.24, 0.12); this.tone(70, 35, 1.6, 'sine', 0.4 * v, 0.15); this.nz(0.12, 4000, 800, 0.3 * v); }
      else if (name === 'wave') { this.nz(1.4, 400, 1800, 0.4 * v); this.nz(1.2, 1800, 300, 0.3 * v, 0.5); }
      else if (name === 'horn') { for (const d of [0, 0.28]) { this.tone(392, 392, 0.2, 'square', 0.16 * v, d); this.tone(494, 494, 0.2, 'square', 0.13 * v, d); } }
      else if (name === 'car') { this.tone(90, 200, 0.7, 'sawtooth', 0.22 * v); this.tone(200, 80, 0.9, 'sawtooth', 0.2 * v, 0.7); this.nz(1.5, 600, 300, 0.25 * v); }
      else if (name === 'cluck') { const f = 620 + Math.random() * 260; this.tone(f, f * 1.5, 0.05, 'square', 0.13 * v); this.tone(f * 1.5, f * 0.8, 0.07, 'sawtooth', 0.11 * v, 0.05); }   // "po!"
      else if (name === 'breath') { this.nz(0.5, 500, 2600, 0.5 * v); this.nz(0.45, 2400, 400, 0.3 * v, 0.05); this.tone(140, 70, 0.4, 'sawtooth', 0.14 * v); }
      else if (name === 'magic') { [784, 988, 1175, 1568, 1976].forEach((f, j) => this.tone(f, f * 1.01, 0.18, 'sine', 0.14 * v, j * 0.06)); this.nz(0.35, 9000, 5000, 0.07 * v, 0.1); }
      else if (name === 'boing') { this.tone(180, 520, 0.14, 'sine', 0.3 * v); this.tone(520, 300, 0.12, 'triangle', 0.16 * v, 0.14); }
      else if (name === 'slip') { this.tone(1500, 320, 0.5, 'sine', 0.3 * v); this.tone(1500, 320, 0.5, 'triangle', 0.14 * v); this.nz(0.14, 900, 200, 0.4 * v, 0.5); this.tone(110, 60, 0.18, 'sine', 0.5 * v, 0.5); }
      else if (name === 'hook') { this.tone(500, 2000, 0.16, 'square', 0.12 * v); this.nz(0.22, 6000, 2500, 0.18 * v, 0.03); this.tone(240, 120, 0.1, 'sine', 0.3 * v, 0.2); }
      else if (name === 'charge') { this.tone(300, 2200, 0.6, 'sawtooth', 0.12 * v); this.tone(150, 1100, 0.6, 'sine', 0.14 * v); }
      else if (name === 'beep') this.tone(520, 520, 0.14, 'square', 0.2 * v);
      else if (name === 'go') this.tone(880, 1040, 0.35, 'square', 0.24 * v);
      else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.22, 'square', 0.2 * v, i * 0.13));
      else if (name === 'lose') [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.97, 0.26, 'triangle', 0.25 * v, i * 0.17));
      else if (name === 'abil') { this.nz(0.22, 600, 4200, 0.3 * v); this.tone(300, 720, 0.16, 'triangle', 0.2 * v); }
      else if (name === 'tele') { this.tone(1400, 260, 0.13, 'sine', 0.24); this.tone(300, 1700, 0.24, 'sine', 0.26, 0.1); this.tone(450, 2550, 0.22, 'triangle', 0.09, 0.11); this.nz(0.32, 1200, 6500, 0.09); }
      else if (name === 'click') this.tone(700, 500, 0.05, 'square', 0.12 * v);
      else if (name === 'emo') this.tone(880, 1320, 0.1, 'sine', 0.2 * v);
      else if (name === 'crack') {   // cada arena quebra com o seu material: madeira, barro, papelão
        const m = V.map, r = 0.9 + Math.random() * 0.2; if (m === 3) { this.nz(0.1, 5200, 1800, 0.3); for (let i = 0; i < 5; i++) this.tone((900 + Math.random() * 1500) * r, 700, 0.05, 'triangle', 0.14, 0.02 + i * 0.035); }
        else if (m === 7) { this.nz(0.2, 1900, 350, 0.42); this.nz(0.07, 3000, 1200, 0.2, 0.1); this.tone(150 * r, 70, 0.1, 'triangle', 0.2); }
        else { this.nz(0.07, 4200, 1200, 0.36); this.nz(0.06, 3000, 900, 0.26, 0.05); this.nz(0.08, 2200, 600, 0.22, 0.11); this.tone(260 * r, 110, 0.09, 'square', 0.12); this.tone(420 * r, 200, 0.05, 'triangle', 0.16, 0.05); }
      }
      else if (name === 'spark') { this.tone(1320, 1980, 0.08, 'sine', 0.14 * v); this.tone(1980, 2640, 0.1, 'sine', 0.1 * v, 0.06); }
      else if (name === 'clang') { this.tone(1240, 1180, 0.3, 'square', 0.13 * v); this.tone(1870, 1800, 0.25, 'square', 0.09 * v); this.nz(0.08, 6000, 2000, 0.2 * v); }
      else if (name === 'kick') { this.tone(190, 60, 0.12, 'sine', 0.5); this.tone(430, 160, 0.06, 'triangle', 0.22); this.nz(0.05, 3200, 900, 0.3); }
      else if (name === 'whoosh') { this.nz(0.32, 500, 3800, 0.3 * v); this.tone(420, 880, 0.3, 'sine', 0.1 * v); }
      else if (name === 'shing') { this.nz(0.14, 9000, 3000, 0.16 * v); this.tone(2400, 1500, 0.12, 'sawtooth', 0.05 * v); }
      else if (name === 'alarm') [0, 0.32, 0.64].forEach(d => { this.tone(880, 880, 0.15, 'square', 0.2 * v, d); this.tone(660, 660, 0.15, 'square', 0.2 * v, d + 0.16); });
      else if (name === 'step') { this.nz(0.04, 1300 + Math.random() * 500, 400, 0.16); this.tone(150, 90, 0.04, 'sine', 0.1); }
      else if (name === 'zap') { this.tone(2400, 300, 0.28, 'sawtooth', 0.16 * v); this.tone(1200, 150, 0.35, 'square', 0.1 * v); this.nz(0.25, 9000, 1200, 0.2 * v); }
      else if (name === 'freeze') { this.tone(1800, 600, 0.35, 'sine', 0.2 * v); this.nz(0.3, 8000, 2500, 0.18 * v); }
      else if (name === 'curse') [0, 0.1, 0.2].forEach((d, i) => this.tone(330 - i * 50, 200 - i * 30, 0.14, 'sawtooth', 0.14 * v, d));
      else if (name === 'dizzy') [0, 0.12, 0.24, 0.36].forEach((d, i) => this.tone(900 - i * 120, 1200 - i * 120, 0.1, 'sine', 0.16 * v, d));
      else if (name === 'tick') { this.tone(1500, 1500, 0.04, 'square', 0.1); this.tone(750, 740, 0.05, 'triangle', 0.16); }
      else if (name === 'land') { this.tone(190, 75, 0.11, 'sine', 0.5); this.tone(380, 150, 0.06, 'triangle', 0.18); this.nz(0.06, 1500, 400, 0.2); }
      else if (name === 'ping') { this.tone(740, 700, 0.22, 'triangle', 0.24); this.tone(1960, 1880, 0.14, 'sine', 0.14); this.nz(0.04, 5000, 1800, 0.2); }
      else if (name === 'mine') { this.tone(520, 260, 0.08, 'triangle', 0.26); this.tone(980, 980, 0.05, 'sine', 0.13, 0.1); this.tone(1310, 1310, 0.07, 'sine', 0.13, 0.17); }
      else if (name === 'slam') { this.nz(0.12, 900, 120, 0.5); this.tone(140, 48, 0.2, 'sine', 0.55); this.tone(620, 590, 0.14, 'square', 0.045); }
      else if (name === 'pop') { this.tone(240, 900, 0.07, 'sine', 0.45); this.nz(0.07, 3000, 900, 0.3, 0.05); this.tone(700, 300, 0.1, 'triangle', 0.2, 0.06); }
      else if (name === 'squish') { this.nz(0.12, 900, 250, 0.4); this.tone(260, 90, 0.14, 'sine', 0.35); this.tone(520, 180, 0.1, 'triangle', 0.15, 0.04); }
      else if (name === 'robo') { [520, 780, 440, 660].forEach((f, i) => this.tone(f, f, 0.06, 'square', 0.09, i * 0.07)); }
      else if (name === 'robojump') { this.nz(0.5, 300, 3200, 0.4); this.tone(70, 300, 0.45, 'sawtooth', 0.16); }
      else if (name === 'hiss') { this.nz(0.7, 7000, 2500, 0.35, 0, null, 'highpass'); this.tone(320, 120, 0.4, 'triangle', 0.2); }
      else if (name === 'roar') { this.tone(130, 60, 0.8, 'sawtooth', 0.32); this.tone(97, 44, 0.9, 'square', 0.16, 0.05); this.nz(0.8, 700, 150, 0.35); }
      else if (name === 'door') { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.24, i * 0.08)); this.nz(0.3, 500, 200, 0.25); }
      else if (name === 'potpass') { this.tone(300, 880, 0.09, 'triangle', 0.35); this.tone(880, 620, 0.09, 'triangle', 0.3, 0.09); }
      else if (name === 'croak') { this.tone(120, 95, 0.07, 'sawtooth', 0.18); this.tone(140, 100, 0.08, 'sawtooth', 0.18, 0.1); }
      else if (name === 'booo') { this.tone(330, 420, 0.25, 'sine', 0.2); this.tone(420, 250, 0.35, 'sine', 0.2, 0.22); }
      else if (name === 'gulp') { this.tone(420, 130, 0.12, 'sine', 0.4); this.tone(150, 330, 0.09, 'sine', 0.36, 0.13); this.tone(300, 110, 0.12, 'triangle', 0.22, 0.22); }
      else if (name === 'spit') { this.nz(0.08, 2600, 900, 0.3); this.tone(170, 640, 0.11, 'triangle', 0.34, 0.02); }
      else if (name === 'shield') { this.tone(330, 660, 0.22, 'triangle', 0.24); this.tone(494, 988, 0.24, 'sine', 0.18, 0.05); this.tone(1976, 1976, 0.3, 'sine', 0.05, 0.12); }
      else if (name === 'shdown') this.tone(660, 300, 0.2, 'triangle', 0.24);
      else if (name === 'fuse') { this.nz(0.5, 6500, 9000, 0.12, 0, null, 'highpass'); this.nz(0.4, 3000, 5200, 0.09, 0.06, null, 'bandpass'); }
    } catch (e) { }
  },
  gate(k, ms) { const n = performance.now(), g = this._g || (this._g = {}); if (n - (g[k] || 0) < ms) return true; g[k] = n; return false; },
  buzz(ms) { if (!this.vib) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } },
};
if (typeof G !== 'undefined' && G) { G.Au = Au; }

// Música: uma trilha original por arena, tocada na hora. Tudo é escrito em graus da escala:
// t = andamento, r = nota base, s = escala, n = passos por compasso, c = acorde de cada compasso, a/b = melodia das duas partes
// ('0'..'9','a','b' = grau, '-' segura a nota, '.' pausa), bs = baixo (r base, o oitava, f quinta), k/n2/h = bumbo, caixa e chimbal, w = timbres
const SONGS = {
  0: { t: 132, r: 62, s: [0, 2, 3, 5, 7, 9, 10], n: 8, c: [0, 0, 2, 3, 0, 6, 3, 0], bs: 'r.r.o.r.', k: 'x...x...', q: '..x...xx', h: 'x.x.x.x.', m: '...m...m', w: ['square', 0.075, 0.55, 'triangle', 2300],   // Fábrica: máquina batendo no tempo
    a: '0.0.4.3. 2.0.2.4. 5.4.2.4. 3.5.4.3. 0.0.4.7. 6.4.3.2. 3.3.5.2. 0..0.4..', b: '7.7-4.5. 7.5.4.2. 9.7.5.4. 5-7.5.3. 4.2.0.2. 6.5.4.6. 3.5.7.9. 7-4.0...' },
  1: { t: 122, r: 72, s: [0, 2, 4, 5, 7, 9, 11], n: 8, c: [0, 3, 4, 0, 5, 3, 4, 0], bs: 'r..f..r.', k: 'x..x..x.', q: '..x..x..', h: 'xxxxxxxx', m: '', w: ['sine', 0.17, 0.5, 'triangle', 6000, 1],   // Praia: marimba e chocalho
    a: '0.24..42 5.53..35 4.64..21 2.4.2.0. 5.74..75 5.3.5.7. 6.4.64.1 0..4.7..', b: '7-.9..75 a.75.3.5 8.6.4.68 7-5.4.2. 5.5.7-9. a-9.7.5. 8.7.6.4. 7..7.0..' },
  3: { t: 116, r: 64, s: [0, 1, 4, 5, 7, 8, 10], n: 8, c: [0, 0, 1, 0, 3, 1, 6, 0], bs: 'r..r.f..', k: 'x..x..x.', q: '..x..x.x', h: '.x.x.x.x', m: '', w: ['sawtooth', 0.085, 0.85, 'triangle', 1500, 0, 1],   // Deserto: flauta de palheta e tambor de mão
    a: '0-12.1.0 2-34.3.2 5-4.3.21 0-.0.1.0 3-45.4.3 5.4.3.1. 6.5.4.6. 0-..4-..', b: '7-87.5.4 7-89.8.7 5.87.5.4 4-.2.1.0 3.5.7.5. 8-7.5.3. 6-5.4.3. 0-1.0-..' },
  5: { t: 130, r: 67, s: [0, 2, 4, 5, 7, 9, 11], n: 8, c: [0, 0, 3, 4, 0, 5, 3, 4], bs: 'r..rf.r.', k: 'x..xx..x', q: '..x..x.x', h: 'xxxxxxxx', m: '', w: ['square', 0.06, 0.5, 'triangle', 2600, 0, 1],   // Estadio: charanga da torcida
    a: '4.4.5.4. 2-.0.2.. 3.3.4.5. 4-.2.1.. 4.4.5.7. 9-.7.5.. 3.5.4.3. 4-..1...', b: '7.7.9.7. 5-.4.2.. 8.8.a.8. 6-.4.6.. 7.9.b.9. 7-.5.4.. 3.4.5.6. 8-7-4...' },
  6: { t: 116, r: 70, s: [0, 2, 4, 5, 7, 9, 11], n: 8, c: [0, 5, 1, 4, 0, 5, 3, 4], bs: 'r..f.r..', k: 'x..x..x.', q: '....x..x', h: 'x.xxx.xx', m: '', w: ['sine', 0.15, 0.7, 'sine', 6000, 1],   // Supermercado: musiquinha de loja
    a: '4.6.7-.6 .4.2.0.. 1.3.5-.3 .4.6.4.. 7-.6.4.2 .5.4.2.. 3.5.4.3. 1-..4...', b: '9-.7.6.7 .9.7.5.. 8-.6.5.6 .8.6.4.. 7.9.b-.9 .7.5.4.. 3.5.7.5. 6-4.1...' },
  7: { t: 126, r: 66, s: [0, 2, 3, 5, 7, 8, 10], n: 8, c: [0, 5, 2, 6, 0, 5, 3, 6], bs: 'rorororo', k: 'x.x.x.x.', q: '..x...x.', h: '.x.x.x.x', m: '', w: ['sawtooth', 0.07, 0.75, 'sawtooth', 2600], pad: 1,   // Cidade à noite: sintetizador e baixo pulsando
    a: '..4-2.4. 5-..4.2. ..4-6.7. 6-..4.1. ..7-4.7. 9-7.5.4. 3-.5.7.. 6.4.1-..', b: '7.4.2.4. 7.5.2.5. 9.6.4.6. 8.6.4.6. b-9.7.9. 7-5.7.9. a-9.7.5. 6-4.6-8.' },
};
const Mu = {
  on: true, playing: false, timer: 0, next: 0, step: 0, g: null, map: -1,
  f: m => 440 * Math.pow(2, (m - 69) / 12),
  start() {
    if (this.playing) { if (this.map !== V.map) this.stop(); else return; } const c = Au.ctx; if (!c || !Au.mus) return;
    this.map = V.map; this.S = SONGS[V.map] || SONGS[0]; if (!this.S.L) { this.S.L = (this.S.a + ' ' + this.S.a + ' ' + this.S.b).replace(/ /g, ''); }
    this.g = c.createGain(); this.g.gain.setValueAtTime(0.0001, c.currentTime); this.g.gain.linearRampToValueAtTime(0.62, c.currentTime + 0.25); this.g.connect(Au.mus);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = this.S.w[4]; this.lp.Q.value = 0.8; this.lp.connect(this.g);
    this.playing = true; this.next = c.currentTime + 0.08; this.step = 0; this.timer = setInterval(() => this.tick(), 70);
  },
  stop() { if (!this.playing) return; this.playing = false; clearInterval(this.timer); const g = this.g; this.g = null; if (g) { try { g.gain.cancelScheduledValues(Au.ctx.currentTime); g.gain.setTargetAtTime(0, Au.ctx.currentTime, 0.02); } catch (e) { } setTimeout(() => g.disconnect(), 400); } },   // cala também as notas já agendadas
  // hold: a nota segura e solta no fim; senão cai como corda ou sino
  voice(type, freq, t, dur, vol, hold, to, det) { const c = Au.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (det) o.detune.setValueAtTime(det, t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (hold ? 0.018 : 0.005)); if (hold) { g.gain.setValueAtTime(vol, t + Math.max(0.02, dur * 0.72)); g.gain.linearRampToValueAtTime(0.0001, t + dur); } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(to || this.g); o.start(t); o.stop(t + dur + 0.02); return o; },
  hit(t, dur, fr, vol, ty) { const c = Au.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = Au.noise; f.type = ty; f.frequency.value = fr; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.g); s.start(t, Math.random() * 0.5, dur + 0.03); },
  deg(d) { const s = this.S.s; return s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); },
  tick() {
    const c = Au.ctx; if (!c || c.state !== 'running' || !this.g) return;
    const S = this.S, hot = V.ph === 'play' && V.t <= SHRINK_AT, d = 60 / (S.t * (hot ? 1.22 : 1)) / 2;   // arena fechando: tudo mais rápido
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.25) { this.note(S, this.step, this.next, d, hot); this.next += d; this.step = (this.step + 1) % S.L.length; }
  },
  note(S, i, t, d, hot) {
    const n = S.n, bar = (i / n) | 0, j = i % n, ch = S.c[bar % 8], w = S.w, L = S.L, x = L[i];
    if (x !== '.' && x !== '-') {
      let len = 1; while (i + len < L.length && L[i + len] === '-') len++;
      const f = this.f(S.r + this.deg(parseInt(x, 16))), dur = w[2] >= 0.9 || len > 1 ? d * len * Math.max(1, w[2]) : d * (0.35 + w[2]), hold = w[5] ? 0 : 1, o = this.voice(w[0], f, t, w[5] ? 0.3 * (w[5] === 2 ? 3 : 1.1) : dur, w[1], hold, this.lp);
      if (w[5]) this.voice('sine', f * (w[5] === 2 ? 2.76 : 4), t, w[5] === 2 ? 0.4 : 0.07, w[1] * 0.3, 0, this.lp);   // batida da marimba / brilho do sino
      if (w[6] === 1) { o.frequency.setValueAtTime(f * 0.955, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); }
      if (w[6] === 2 || S.pad) this.voice(w[0], f, t, dur, w[1] * 0.6, 1, this.lp, w[6] === 2 ? 14 : -11);
    }
    const root = S.r - (S.r > 70 ? 36 : 24) + this.deg(ch), y = S.bs[j]; if (y !== '.') this.voice(w[3], this.f((y === 'f' ? root + this.deg(ch + 4) - this.deg(ch) : root + (y === 'o' ? 12 : 0)) + (root < 38 ? 12 : 0)), t, d * (y === 'r' && S.bs[j + 1] === '.' ? 1.6 : 0.85), w[3] === 'sawtooth' ? 0.06 : 0.1, 1, w[3] === 'sawtooth' ? this.lp : null);
    if (S.ar && (i & 1)) this.voice('triangle', this.f(S.r - 12 + this.deg(ch + [0, 2, 4, 7][(i >> 1) & 3])), t, 0.32, 0.06, 0);
    if (S.ch && S.ch[j] === 'x') for (const q of [0, 2, 4]) this.voice('triangle', this.f(S.r - 12 + this.deg(ch + q)), t, d * 0.55, 0.035, 1);
    if (S.pad && j === 0) for (const q of [0, 2, 4]) this.voice('triangle', this.f(S.r - 12 + this.deg(ch + q)), t, d * 7.6, 0.022, 1);
    if (S.k[j] === 'x') { const o = this.voice('sine', 150, t, 0.13, 0.13, 0); o.frequency.exponentialRampToValueAtTime(46, t + 0.1); }
    if (S.q[j] === 'x') { this.hit(t, S.n === 6 ? 0.05 : 0.09, 1900, 0.075, 'bandpass'); }
    if (S.h[j] === 'x' || hot) this.hit(t, 0.035, 7000, j & 1 ? 0.028 : 0.04, 'highpass');
    if (S.m && S.m[j] === 'm') { this.voice('square', 1180, t, 0.09, 0.012, 0); this.voice('square', 1745, t, 0.07, 0.01, 0); }
  },
};
if (typeof G !== 'undefined' && G) G.Mu = Mu;

// em segundo plano o laço do jogo para e ninguém desligaria a música: cala tudo aqui e religa na volta
document.addEventListener('visibilitychange', () => { const c = Au.ctx; if (document.hidden) Mu.stop(); if (c) try { (document.hidden ? c.suspend() : c.resume()).catch(() => { }); } catch (e) { } });

// ===================== REDE (salas em tempo real) =====================
const ART_URL = 'https://claude.ai/artifact/C2d8SVBCHgbuGeJdBjc5Zd';
const HOSTED = /*__HOSTED__*/false;
const Net = { gid: '', frozen: false, room: null, ready: false, chan: null, code: '', myPeer: null, myI: -1, n: 0, lastN: -1, sendT: 0, q: [], qseq: Date.now() % 1e9, em: [0, 0], lostT: 0, jt: 0, ackEp: -1, lastSent: '', lastSentT: 0, opt: null, aim: [], gen: 0, mig: null, old: null, hold: false };
(() => {
  const mk = () => Math.random().toString(36).slice(2, 12), tab = mk(); let g = '';
  try { g = window.__gid || localStorage.getItem('boom.gid') || ''; if (!g) { g = mk(); localStorage.setItem('boom.gid', g); } } catch (e) { g = mk(); }
  Net.gid = g;
  try { const bc = new BroadcastChannel('boom-gid'); bc.onmessage = e => { const m = e.data || {}; if (m.from === tab) return; if (m.q && m.q === Net.gid) { if (!document.hidden) bc.postMessage({ taken: Net.gid, from: tab }); else if (Game.mode === 'client') { Net.gid = mk(); goHome('O jogo foi aberto em outra aba.'); } else Net.gid = Game.mode === 'host' ? Net.gid : mk(); } if (m.taken && m.taken === Net.gid && !Net.chan) Net.gid = mk(); }; bc.postMessage({ q: g, from: tab }); } catch (e) { }
})();
const pidOf = p => (p.presence && p.presence.pid) || p.peer;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cleanName = n => String(n == null ? '' : n).replace(/[<>&"'`\u0000-\u001f]/g, '').trim().slice(0, 12).replace(/[\ud800-\udbff]$/, '').trim() || 'Jogador';

// o convidado é outra máquina: só entram os campos conhecidos, com tipo e tamanho certos (um valor estranho não pode travar o anfitrião)
const isNum = v => typeof v === 'number' && isFinite(v), num = v => isNum(v) ? v : 0;
function cleanPres(p) {
  return {
    v: num(p.v), nm: typeof p.nm === 'string' ? cleanName(p.nm.slice(0, 60)) : '', ch: num(p.ch), jt: Math.max(1, num(p.jt)), r: isNum(p.r) ? p.r : -1, pid: typeof p.pid === 'string' ? p.pid.replace(/[^\w-]/g, '').slice(0, 40) : '',
    tm: Array.isArray(p.tm) ? [num(p.tm[0]), num(p.tm[1])] : null, e: Array.isArray(p.e) ? [num(p.e[0]), num(p.e[1])] : null, pk: num(p.pk), rd: p.rd ? 1 : 0, p: Array.isArray(p.p) && p.p.length > 4 && p.p.slice(0, 5).every(isNum) ? p.p.slice(0, 5) : null,
    q: Array.isArray(p.q) ? p.q.slice(-8).filter(Array.isArray).map(e => [num(e[0]), typeof e[1] === 'string' ? e[1].slice(0, 1) : '', num(e[2]), num(e[3]), num(e[4])]) : [],
  };
}

async function netInit() {
  if (HOSTED) { Net.room = {}; Net.ready = true; UI.netReady(); return; }
  let c = null; for (let i = 0; i < 50 && !(c = window.claude); i++) await sleep(100);
  try { Net.room = c && c.use ? (await c.use('room')) || null : null; } catch (e) { Net.room = null; }
  Net.ready = true; UI.netReady();
}

function artUrl() { return HOSTED ? location.href.split('#')[0] : ART_URL; }
const roomId = (code, g) => 'boomarena3d-' + code.toLowerCase() + (g ? '-g' + g : '');   // cada troca de anfitrião abre uma "geração" nova da mesma sala; o código que as pessoas veem não muda
function peerChan(code, asHost, gen) {
  Net.lastErr = null;   // o erro de uma tentativa antiga não pode explicar esta
  return new Promise(res => {
    const hid = roomId(code, gen | 0);
    // vários servidores para achar caminho entre redes diferentes (STUN) e, quando não há caminho direto, passar por um relé (TURN)
    const opts = Object.assign({ config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }], sdpSemantics: 'unified-plan' } }, window.__peerOpts || {});
    const others = new Map(), rx = new Map(); let peer = null, done = false, closed = false, mine = {}, conns = [], hc = null, myId = null, hostRx = 0, timer = 0, lastTry = 0, sq = 0, hn = 0, inbox = [], hcT = 0, recT = 0, hidAt = 0, fails = 0, upT = 0, stuck = 0, backAt = performance.now();
    const room = c => { const dc = c.dataChannel; return !dc || !(dc.bufferedAmount > 16000); };   // rede lenta: pula o envio em vez de acumular atraso
    const now = () => performance.now();
    const finish = v => { if (!done) { done = true; res(v); } };
    const flush = () => {
      if (asHost) { const all = {}; all[myId || hid] = mine; sq++; for (const c of conns) if (c.open && room(c)) { try { c.send({ t: 'all', n: sq, all }); } catch (e) { } } }
      else if (hc && hc.open && room(hc)) { try { hc.send({ t: 'p', n: ++sq, p: mine }); } catch (e) { } }
    };
    const bye = soft => { for (const c of asHost ? conns : [hc]) if (c && c.open) { try { c.send(soft && asHost ? { t: 'soft' } : { t: 'bye' }); } catch (e) { } } };   // quem sai avisa, para ninguém esperar à toa; "soft" = a página fechou, mas o anfitrião pode voltar com a mesma sala
    const onHide = e => { if (!e.persisted) bye(true); };
    const kill = () => { if (closed) return; closed = true; clearInterval(timer); document.removeEventListener('visibilitychange', onVis); removeEventListener('pagehide', onHide); bye(); const p = peer; setTimeout(() => { try { if (p) p.destroy(); } catch (e) { } }, done ? 400 : 0); };
    const chan = {
      presence(p) { const n = Object.assign({}, mine); for (const k in p) { if (p[k] === null) delete n[k]; else n[k] = p[k]; } mine = n; flush(); return Promise.resolve(); },
      peers() { const a = [{ peer: myId, isMe: true, sameTab: true, presence: mine }], t = now(); for (const [k, v] of others) a.push({ peer: k, isMe: false, sameTab: false, presence: v, stale: asHost ? t - (rx.get(k) || 0) > 5000 : false }); return a; },
      async stats() { try { const c = asHost ? conns.find(x => x.open) : hc, pc = c && c.peerConnection; if (!pc) return null; const st = await pc.getStats(); let pair = null; st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId) || pair; }); if (!pair) st.forEach(r => { if (!pair && r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; }); if (!pair) return null; const lc = st.get(pair.localCandidateId), rc = st.get(pair.remoteCandidateId); return { relay: !!((lc && lc.candidateType === 'relay') || (rc && rc.candidateType === 'relay')), rtt: Math.round((pair.currentRoundTripTime || 0) * 1000) }; } catch (e) { return null; } },
      take() { return inbox.splice(0); },   // convidado: todos os quadros recebidos desde a última leitura, em ordem
      leave() { kill(); return Promise.resolve(); },
      hostLeft: false, softAt: 0, hidAt: 0, unav: 0, moved: 0, stay: 0, gen: gen | 0, get fails() { return fails; }, sigOk() { return !!(peer && peer.open); },
      live(ms, but) { let n = 0; const t = now(); for (const [k, v] of others) if (k !== but && t - (rx.get(k) || 0) < ms) n++; return n; },
      say(m) { for (const c of asHost ? conns : [hc]) if (c && c.open) { try { c.send(m); } catch (e) { } } },
      retry() { lastTry = 0; hcT = 0; hostRx = Math.min(hostRx, now() - 5001); resig(); heal(); },   // botão "Tentar agora"
    };
    const wireGuest = c => {   // anfitrião: nova conexão de um convidado
      if (closed) { try { c.close(); } catch (e) { } return; } conns.push(c); rx.set(c.peer, now());
      let gn = 0; c.on('data', d => { if (gn === Infinity) return; rx.set(c.peer, now()); if (d && d.n != null) { if (!isNum(d.n) || d.n <= gn) return; gn = d.n; } if (d && d.t === 'moved') { if (!document.hidden && now() - backAt > 12000 && chan.live(4000, c.peer) > 0) { try { c.send({ t: 'stay' }); } catch (e) { } } else chan.moved = Math.max(chan.moved, d.g | 0); return; } if (d && d.t === 'bye') { gn = Infinity; others.delete(c.peer); rx.delete(c.peer); return; } if (d && d.t === 'p' && d.p && typeof d.p === 'object') { const pr = cleanPres(d.p), pid = pr.pid = pr.pid === mine.pid ? c.peer : pr.pid; others.set(c.peer, pr); if (pid) for (const [k, v] of others) if (k !== c.peer && v && v.pid === pid) { others.delete(k); rx.delete(k); } } });
      const drop = () => { conns = conns.filter(x => x !== c); }; c.on('close', drop); c.on('error', drop);
    };
    // o servidor de salas pode ter esquecido o aparelho que ficou em segundo plano sem ninguém avisar: desliga e liga de novo (as conexões diretas continuam)
    const resig = () => { try { if (peer && !peer.destroyed && !peer.disconnected && peer.open) peer.disconnect(); } catch (e) { } };
    const connectHost = () => {   // convidado: liga (ou religa) no anfitrião
      try { if (hc) { try { hc.close(); } catch (e) { } } hn = 0; hcT = now(); const c = hc = peer.connect(hid, { serialization: 'json', reliable: false });   // sem ordem obrigatória: um pacote perdido não trava os seguintes
        c.on('open', () => { if (c !== hc) return; hostRx = now(); fails = 0; chan.softAt = 0; flush(); finish(chan); });
        c.on('data', d => { if (c !== hc) return; hostRx = now(); fails = 0; if (d && d.t === 'bye') { chan.hostLeft = chan.hostLeft || now(); return; } if (d && d.t === 'hid') { chan.hidAt = now(); return; } if (d && d.t === 'vis') { chan.hidAt = 0; return; } if (d && d.t === 'stay') { chan.stay = now(); return; } if (d && d.t === 'soft') { chan.softAt = now(); hostRx = now() - 5001; hcT = 0; others.clear(); return; } if (d && d.n != null) { if (d.n <= hn) return; hn = d.n; } if (d && d.t === 'all' && d.all) { others.clear(); for (const k in d.all) if (k !== myId) { others.set(k, d.all[k]); const hg = d.all[k] && d.all[k].host && d.all[k].g; if (hg) { inbox.push(hg); if (inbox.length > 40) inbox.shift(); } } } });
        c.on('error', () => { if (c === hc) hcT = 0; }); c.on('close', () => { if (c === hc) hcT = 0; });
      } catch (e) { }
    };
    const setup = () => {
      let p; try { p = peer = asHost ? new Peer(hid, opts) : new Peer(opts); } catch (e) { return finish(null); }
      p.on('open', id => { if (p !== peer) return; myId = id; if (asHost) finish(chan); else if (!(hc && hc.open && now() - hostRx < 3000)) connectHost(); });   // voltou ao servidor de salas com a conexão direta de pé: não mexe nela
      p.on('connection', c => { if (asHost && p === peer) wireGuest(c); });
      p.on('error', e => { Net.lastErr = e && e.type; hcT = 0; if (done && Net.lastErr === 'peer-unavailable') chan.unav = now(); if (!done) { kill(); finish(null); } });
      p.on('disconnected', () => { const t = now(); if (p.destroyed || closed || t - recT < 3000) return; recT = t; try { p.reconnect(); } catch (e) { } });   // sem internet cada tentativa falha na hora: heal() insiste com calma
    };
    const heal = () => {   // religa sozinho depois de segundo plano, troca de rede ou queda
      if (closed || !done || !peer || chan.hostLeft) return; const t = now();
      if (peer.open || peer.destroyed || peer.disconnected) { upT = t; if (peer.open) stuck = 0; } else if (t - upT > 8000) { upT = t; if (++stuck % 3 === 0 && !asHost) { try { peer.destroy(); } catch (e) { } return setup(); } try { peer.disconnect(); } catch (e) { } return; }   // religando há muito tempo sem resposta: solta e tenta outra vez
      if (t - lastTry < 2500) return;
      if (asHost) { if (peer.destroyed) { lastTry = t; setup(); } else if (peer.disconnected) { lastTry = t; try { peer.reconnect(); } catch (e) { } } return; }
      if (hostRx && t - hostRx < 5000) return; lastTry = t;
      if (peer.destroyed) return setup();
      if (peer.disconnected) { try { peer.reconnect(); } catch (e) { } }
      if (peer.open && t - hcT > 6500) {   // rede lenta leva alguns segundos para ligar: não cancela a tentativa no meio
        fails++; if (fails % 5 === 0) { try { peer.destroy(); } catch (e) { } return setup(); }   // nada funcionou: começa do zero, com identidade nova na rede (o jogador é reconhecido pelo aparelho)
        if (fails % 2 === 0) { hcT = 0; resig(); } else connectHost();
      }
    };
    const onVis = () => {
      if (asHost && !closed && done) chan.say({ t: document.hidden ? 'hid' : 'vis' });
      if (document.hidden) { hidAt = Date.now(); return; } const away = hidAt ? Date.now() - hidAt : 0; hidAt = 0; lastTry = 0; if (closed || !done) return; backAt = now();
      if (asHost) for (const k of rx.keys()) rx.set(k, now() - 2500);   // quem ficou parado fui eu: não derruba os convidados por isso
      if (away > 8000) resig();
      if (!asHost && away > 2500) { const mark = hostRx; setTimeout(() => { if (closed || hostRx !== mark) return; hostRx = Math.min(hostRx, now() - 5001); hcT = 0; lastTry = 0; heal(); }, 1200); }   // voltei e nada chegou: a conexão morreu enquanto eu estava fora, religa já
      heal();
    };
    document.addEventListener('visibilitychange', onVis); addEventListener('pagehide', onHide);
    timer = setInterval(() => {
      const t = now();
      if (asHost) { for (const [k] of others) if (t - (rx.get(k) || 0) > 600000) { others.delete(k); rx.delete(k); } for (const c of conns.slice()) if (t - (rx.get(c.peer) || t) > 20000) { conns = conns.filter(x => x !== c); try { c.close(); } catch (e) { } } }
      else if (hostRx && t - hostRx > 7000) others.clear();
      heal(); flush();
    }, 1000);
    setup();
    setTimeout(() => { if (!done) { Net.lastErr = Net.lastErr || 'timeout'; kill(); finish(null); } }, 14000);
  });
}
async function openChan(code, asHost, gen) {
  if (HOSTED) return peerChan(code, asHost, gen);
  const R = Net.room; if (!R) return null;
  let nr = null; try { nr = await R.join('boom-' + code.toLowerCase()); } catch (e) { nr = null; }
  if (nr) return { presence: p => nr.presence(p).catch(() => { }), peers: () => nr.peers(), leave: () => nr.leave().catch(() => { }) };
  try { await R.presence({ bc: code }); } catch (e) { return null; }
  return { presence: p => R.presence(p).catch(() => { }), peers: () => R.peers().filter(x => x.presence && x.presence.bc === code), leave: () => R.presence({ bc: null, g: null, p: null, q: null, nm: null, ch: null, host: null, jt: null, r: null, e: null, v: null }).catch(() => { }) };
}
function findSelf() { if (!Net.chan) return; for (const p of Net.chan.peers()) if (p.isMe && p.sameTab) { Net.myPeer = p.peer; return; } }
setInterval(() => {   // indicador discreto da qualidade da conexão
  const el = document.getElementById('netq'); if (!el) return; const ch = Net.chan;
  if (!ch || !ch.stats || (Game.mode !== 'host' && Game.mode !== 'client')) { el.textContent = ''; return; }
  ch.stats().then(r => { el.textContent = r ? (r.relay ? 'conexão por relé' : 'conexão direta') + (r.rtt ? ' · ' + r.rtt + ' ms' : '') : ''; el.style.color = r && (r.relay || r.rtt > 250) ? '#ffb347' : ''; });
}, 3000);
function netLeave() { Net.frozen = false; Net.req = []; Net.deny = {}; Net.wt = []; Net.lostS = 0; Net.keyOk = null; Net.sig = ''; Net.gen = 0; Net.mig = null; Net.hold = false; Net.hpid = ''; if (Net.old) { Net.old.leave(); Net.old = null; } Game.li = 0; try { show('recon', false); } catch (e) { } if (Net.chan) { try { Net.chan.leave(); } catch (e) { } } Net.chan = null; Net.code = ''; Net.myI = -1; Net.lastN = -1; Net.q = []; Net.potP = null; Net.lastSent = ''; }

function snap() {
  let gr = ''; for (let i = 0; i < N; i++) gr += GCH[V.grid[i]];
  const R = Math.round; Net.n++;
  if (gr !== Net.grLast) { Net.grLast = gr; Net.grV = (Net.grV | 0) + 1; Net.grHot = 4; }
  const sig = JSON.stringify([V.ph, V.epoch, V.rnd, V.map, V.win, V.mwin, V.diff, V.wn, V.teams, V.revOn, Game.opt.wins, Game.opt.rev, Game.opt.map, Game.opt.bots, Game.opt.size, Game.opt.time, Game.opt.shuf, Game.opt.mode, Game.opt.fase, Game.opt.pot, V.mode, V.soft, V.res, V.adv, V.ar, V.lv, V.med, (Net.req || []).map(q => q.pid), V.slots.map(s => [s.k, s.peer, s.nm, s.ch, s.w, s.tm, s.maxB, s.range, s.spd, s.shield, s.kick, s.pierce, s.glove, s.curse, s.punch, s.ice, s.bnc, s.rev, s.kl, s.sw, s.ink, s.rd])]);
  if (sig !== Net.sig) Net.keyHot = 3; const key = Net.keyHot > 0 || Net.n - (Net.keyN | 0) >= 8 || HOSTED === false; if (Net.keyHot > 0) Net.keyHot--;
  const bfp = {
    fd: V.feed.slice(-4).map(f => [f.id, f.k, f.v]),
    b: V.bombs.map(b => [b.id, R(b.x * 100), R(b.y * 100), b.o, R(b.fuse * 10), b.type, b.fly ? [b.fly.fx, b.fly.fy, R(b.fly.p * 100)] : 0, ((b.sl | 0) + 1) + (b.pierce ? 8 : 0) + ((b.range | 0) << 4)]),
    f: V.flames.map(f => [f.id, R(f.ttl * 100), f.x, f.y, f.cells.map(c => String.fromCharCode(97 + c[0], 97 + c[1])).join(''), f.ice | 0, f.bt | 0]), x: V.mode ? modeSnap() : undefined,
    p: V.pus.map(p => [p.x, p.y, p.type, p.o | 0, p.fresh > 0 ? 1 : 0]), sf: V.slipFx ? [V.slipFx.n, V.slipFx.i] : 0,
  };
  if (!key) {
    const g = Object.assign({ n: Net.n, l: 1, ph: V.ph, ep: V.epoch, t: R(V.t * 10), el: R(V.el * 10), c: V.c | 0, sh: V.sh, ld: V.ld ? [R(V.ld[0] * 10) / 10, R(V.ld[1] * 10) / 10] : 0, pz: V.pz ? 1 : 0, pb: V.pzBy | 0, gv: Net.grV | 0,
      s: V.slots.map(s => s.k === '-' ? 0 : [s.al, R(s.x * 100), R(s.y * 100), s.d, s.m, s.inv, R(s.cd * 10), s.e[0], s.e[1], s.dash ? 1 : 0, s.stun, s.away ? 1 : 0, s.pq | 0, R(s.px * 100), R(s.py * 100)]) }, bfp);
    if (Net.grHot > 0) { Net.grHot--; g.gr = gr; }
    return g;
  }
  Net.sig = sig; Net.keyN = Net.n; Net.grHot = 0;
  return {
    n: Net.n, wt: (Net.req || []).filter(q => q.slot >= 0).map(q => q.pid), gv: Net.grV | 0, ph: V.ph, rnd: V.rnd, ep: V.epoch, map: V.map, t: R(V.t * 10), el: R(V.el * 10), c: V.c | 0, win: V.win, mw: V.mwin, sh: V.sh, ld: V.ld ? [R(V.ld[0] * 10) / 10, R(V.ld[1] * 10) / 10] : 0, df: V.diff, o: [Game.opt.map, Game.opt.bots, Game.opt.size, Game.opt.time, V.ph === 'lobby' ? Game.opt.wins : V.wn, Game.opt.shuf, V.teams ? 1 : 0, (V.ph === 'lobby' ? Game.opt.rev : V.revOn) ? 1 : 0, V.ph === 'lobby' ? Game.opt.mode | 0 : V.mode, V.soft, Game.opt.fase | 0, V.ph === 'lobby' ? Game.opt.pot | 0 : V.potT || POT_T], bv: V.ph === 'lobby' ? BUILD : undefined, rk: (V.ph === 'lobby' || V.ph === 'mend') ? rankList() : 0, pz: V.pz ? 1 : 0, pb: V.pzBy | 0, gr,
    s: V.slots.map(s => [s.k, s.peer || 0, s.nm, s.ch, s.w, s.al, R(s.x * 100), R(s.y * 100), s.d, s.m, s.maxB, s.range, s.spd, s.shield, s.kick, s.pierce, s.inv, R(s.cd * 10), s.e[0], s.e[1], s.dash ? 1 : 0, s.glove, s.stun, s.away ? 1 : 0, s.curse, s.punch, (s.ice | 0) + (s.bnc ? 8 : 0), s.rev, s.tm, s.pq | 0, R(s.px * 100), R(s.py * 100), s.kl | 0, s.sw ? 1 : 0, s.ink ? 1 : 0, s.rd ? 1 : 0, s.st[0] | 0, s.st[1] | 0, s.st[2] | 0]),
    b: bfp.b, f: bfp.f, fd: bfp.fd, p: bfp.p, sf: bfp.sf, x: bfp.x, md: V.mode, lv: V.lv | 0, rs: V.res | 0, me: V.med || 0, mz: V.ph === 'play' || V.mode >= 2 ? V.slots.map(s => s.k === '-' ? 0 : Object.values(s.md).map(R)) : 0,
  };
}
function modeSnap() {   // o que só existe nos modos: a batata, os bichos, o robô e quem está caído
  const R = Math.round, p = V.pot, b = V.boss;
  return { p: p ? [p.h, R(p.t * 10), R(p.n * 10), p.from, R(Math.max(0, p.imm - Sim.time) * 100), R(Math.max(0, p.lock - Sim.time) * 100), V.slots.map(s => R(Math.max(0, (s._pg || 0) - Sim.time) * 10)), V.slots.map(s => s._hr | 0)] : 0, m: V.mons.map(m => [m.id, m.t, R(m.x * 100), R(m.y * 100), m.d, m.st, m.big, m.hp, m.mh, m.sm ? 1 : 0]), b: b ? [b.hp, b.mh, b.rg, b.st, R(b.t * 100), b.tx, b.ty, R((b.d || 0) * 100), b.hit | 0] : 0, d: V.mode >= 2 ? V.slots.map(s => R((s.dn || 0) * 100)) : 0, a: V.mode === 3 && V.adv ? advSnap() : 0 };
}
function advSnap() {   // missão em equipe: fase, porta, pontos, combo, estrelas e, no fim, o resultado
  const R = Math.round, A = V.adv, D = V.door; return [[A.w, A.p, A.h, A.n, A.lv], V.sc | 0, V.wv | 0, V.cb | 0, D ? [D.x, D.y, D.on | 0, D.open | 0, D.hint | 0, D.sp | 0, D.by | 0] : 0, (V.pops || []).slice(-5).map(q => [q.id, R(q.x * 10), R(q.y * 10), q.v, q.c]), V.slots.map(s => R(Math.max(0, (s.star || 0) - Sim.time) * 10)), V.slots.map(s => (s._rt ? 1 : 0) + (s.ent ? 2 : 0) + (s.lv | 0) * 4), (V.ph === 'rend' || V.ph === 'mend') && V.ar ? V.ar : 0];
}
function advApply(a) {
  const A = a[0] || [], D = a[4], n = v => v | 0; V.adv = { w: clamp(n(A[0]), 0, NW - 1), p: clamp(n(A[1]), 0, NP - 1), h: A[2] ? 1 : 0, n: n(A[3]), lv: n(A[4]) }; V.nl = V.adv.p === 0 || V.adv.p === 3 ? 1 : 0; V.sc = n(a[1]); V.wv = n(a[2]); V.cb = n(a[3]);
  if (Array.isArray(D) && inb(n(D[0]), n(D[1]))) { const o = V.door || {}; V.door = Object.assign(o, { x: n(D[0]), y: n(D[1]), c: idx(n(D[0]), n(D[1])), on: n(D[2]), open: n(D[3]), hint: n(D[4]), sp: n(D[5]), by: n(D[6]) }); } else V.door = null;
  V.pops = Array.isArray(a[5]) ? a[5].filter(Array.isArray).map(q => ({ id: n(q[0]), x: num(q[1]) / 10, y: num(q[2]) / 10, v: n(q[3]), c: n(q[4]) })) : []; for (let i = 0; i < NS; i++) { V.slots[i].stL = Array.isArray(a[6]) ? num(a[6][i]) / 10 : 0; const f = Array.isArray(a[7]) ? n(a[7][i]) : 0; V.slots[i]._rt = f & 1; V.slots[i].ent = f >> 1 & 1; V.slots[i].lv = f >> 2; } { const me = myIdx(); if (me >= 0) V.lv = V.slots[me].lv; }
  const q = a[8]; V.ar = q && typeof q === 'object' ? { tot: num(q.tot), r: num(q.r), st: clamp(n(q.st), 0, 5), L: Array.isArray(q.L) ? q.L.filter(Array.isArray).slice(0, 6).map(v => [String(v[0]).slice(0, 24), num(v[1])]) : [] } : null;
}
function modeApply(x) {
  x = x && typeof x === 'object' ? x : {}; const p = x.p, b = x.b;
  V.pot = Array.isArray(p) ? { h: p[0] | 0, t: num(p[1]) / 10, n: num(p[2]) / 10, from: p[3] == null ? -1 : p[3] | 0, imm: potNow() + num(p[4]) / 100, lock: potNow() + num(p[5]) / 100, last: -1 } : null; if (V.pot && V.pot.h >= NS) V.pot.h = -1;
  if (V.pot) for (const s of V.slots) s._pg = Array.isArray(p[6]) && num(p[6][s.i]) > 0 ? potNow() + num(p[6][s.i]) / 10 : 0;
  { const g = Net.potP, q = V.pot; if (g) { if (!q || q.h !== g.me || potNow() > g.t || (Array.isArray(p[7]) && (p[7][g.me] | 0) === g.q)) Net.potP = null; else { q.h = g.h; q.from = g.me; q.imm = V.slots[g.me]._pg = g.imm; } } }   // já passei na minha tela: espera o anfitrião confirmar sem a batata voltar para a minha mão
  V.mons = Array.isArray(x.m) ? x.m.filter(Array.isArray).map(m => ({ id: m[0], t: clamp(m[1] | 0, 0, MON.length - 1), x: num(m[2]) / 100, y: num(m[3]) / 100, d: m[4] & 3, st: m[5] | 0, big: m[6] | 0, hp: m[7] | 0, mh: m[8] | 0, sm: m[9] | 0 })) : [];
  V.boss = Array.isArray(b) ? { x: 6, y: 5, hp: b[0] | 0, mh: Math.max(1, b[1] | 0), rg: clamp(b[2] | 0, 0, 2), st: b[3] | 0, t: num(b[4]) / 100, tx: b[5] | 0, ty: b[6] | 0, d: num(b[7]) / 100, hit: b[8] | 0 } : null;
  for (let i = 0; i < NS; i++) { V.slots[i].dn = Array.isArray(x.d) ? num(x.d[i]) / 100 : 0; V.slots[i].hot = potHot(V.pot, i); }
  if (Array.isArray(x.a)) advApply(x.a); else if (V.mode !== 3) { for (const s of V.slots) s.ent = 0; V.adv = null; V.door = null; V.wv = 0; }
}
function elSync(e) { const d = e - V.el; if (Game.mode !== 'client' || V.ph !== 'play' || Math.abs(d) > 0.25) V.el = e; else V.el += d * 0.08; }   // convidado: o relogio da rodada anda sozinho entre os pacotes (os perigos do mapa saem dele); o pacote so corrige o desvio
function applySnap(g) {
  if (g.l) {   // quadro leve: só o que se mexe; vale apenas depois de um quadro completo da mesma fase
    if (!Net.keyOk || Net.keyOk[0] !== (g.ep | 0) || Net.keyOk[1] !== String(g.ph)) return;
    V.t = g.t / 10; elSync(g.el / 10); V.c = g.c | 0; V.sh = g.sh | 0; V.ld = Array.isArray(g.ld) ? [+g.ld[0], +g.ld[1]] : null; V.pz = !!g.pz; V.pzBy = g.pb | 0;
    if (g.gr) { const gr = String(g.gr); for (let i = 0; i < N; i++) { const k = GCH.indexOf(gr[i]); V.grid[i] = k < 0 ? 0 : k; } }
    for (let i = 0; i < NS; i++) { const a = g.s && g.s[i], s = V.slots[i]; if (!Array.isArray(a) || s.k === '-') continue; s.al = a[0] ? 1 : 0; s.x = a[1] / 100; s.y = a[2] / 100; s.d = a[3] & 3; s.m = a[4] ? 1 : 0; s.inv = a[5] | 0; s.cd = a[6] / 10; s.e = [a[7] | 0, a[8] | 0]; s.dash = a[9] | 0; s.stun = a[10] | 0; s.away = a[11] | 0; s.pq = a[12] | 0; s.px = (a[13] | 0) / 100; s.py = (a[14] | 0) / 100; }
  } else {
  V.ph = String(g.ph); V.rnd = g.rnd | 0; V.t = g.t / 10; elSync(g.el / 10); V.c = g.c | 0; V.win = g.win | 0; V.mwin = g.mw | 0; V.sh = g.sh | 0; V.ld = Array.isArray(g.ld) ? [+g.ld[0], +g.ld[1]] : null; V.diff = clamp(g.df | 0, 0, 2); Net.opt = Array.isArray(g.o) ? g.o.map(v => v | 0) : null; if (V.ph === 'lobby' && g.bv !== BUILD && Net.bvWarn !== Net.code) { Net.bvWarn = Net.code; toast('O anfitrião está com outra versão do jogo. Se algo ficar estranho, fechem e abram o jogo de novo nos dois aparelhos.', 7000); verCheck(); } if (Net.opt) { V.wn = clamp(Net.opt[4] | 0 || WINS, 1, 9); V.teams = !!Net.opt[6]; V.revOn = !!Net.opt[7]; V.soft = Net.opt[9] | 0; V.potT = POTS.includes(Net.opt[11]) ? Net.opt[11] : POT_T; } V.mode = clamp(g.md | 0, 0, 3); V.nl = V.mode === 2 ? 1 : 0; V.lv = g.lv | 0; V.res = g.rs | 0; V.med = Array.isArray(g.me) ? g.me.filter(Array.isArray).map(q => [clamp(q[0] | 0, 0, NS - 1), String(q[1]), q[2] | 0]) : null; if (Array.isArray(g.mz)) { Net.mz = g.mz; const mk = Object.keys(mkMd()); g.mz.slice(0, NS).forEach((q, i) => { if (Array.isArray(q)) mk.forEach((k, j) => { V.slots[i].md[k] = num(q[j]); }); }); } if (Array.isArray(g.rk)) Net.rk = g.rk;
  if ((g.map | 0) !== V.map || !V.tiles) { V.map = clamp(g.map | 0, 0, NMAP - 1); V.tiles = mapTiles(V.map); }
  const gr = String(g.gr); for (let i = 0; i < N; i++) { const k = GCH.indexOf(gr[i]); V.grid[i] = k < 0 ? 0 : k; }
  V.pz = !!g.pz; V.pzBy = g.pb | 0;
  for (let i = 0; i < NS; i++) {
    const a = g.s && g.s[i], s = V.slots[i]; if (!Array.isArray(a)) { s.k = '-'; continue; }
    s.k = a[0] === 'h' || a[0] === 'b' ? a[0] : '-'; s.peer = a[1] || null; s.nm = cleanName(a[2]); s.ch = clamp(a[3] | 0, 0, NCH - 1); s.w = a[4] | 0; s.al = a[5] ? 1 : 0; s.x = a[6] / 100; s.y = a[7] / 100; s.d = a[8] & 3; s.m = a[9] ? 1 : 0;
    s.maxB = a[10] | 0; s.range = a[11] | 0; s.spd = a[12] | 0; s.shield = a[13] | 0; s.kick = a[14] | 0; s.pierce = a[15] | 0; s.inv = a[16] | 0; s.cd = a[17] / 10; s.e = [a[18] | 0, a[19] | 0]; s.glove = a[21] | 0; s.stun = a[22] | 0; s.away = a[23] | 0; s.curse = a[24] | 0; s.punch = a[25] | 0; s.ice = a[26] & 7; s.bnc = a[26] & 8 ? 1 : 0; s.rev = a[27] | 0; s.dash = a[20] | 0; s.tm = a.length > 28 ? a[28] & 1 : i & 1; s.pq = a[29] | 0; s.px = (a[30] | 0) / 100; s.py = (a[31] | 0) / 100; s.kl = a[32] | 0; s.sw = a[33] | 0; s.ink = a[34] | 0; s.rd = a[35] | 0; s.st = [a[36] | 0, a[37] | 0, a[38] | 0];
  }
    Net.wt = Array.isArray(g.wt) ? g.wt : []; Net.keyOk = [g.ep | 0, String(g.ph)];
  }
  if (Array.isArray(g.fd)) V.feed = g.fd.map(f => ({ id: f[0], k: f[1] | 0, v: f[2] | 0 }));
  modeApply(g.x);
  V.bombs = (g.b || []).map(b => ({ pk: b[7] | 0, id: b[0], x: b[1] / 100, y: b[2] / 100, o: b[3], fuse: b[4] / 10, type: b[5], range: 2, pierce: 0, sl: -1, fly: b[6] ? { fx: b[6][0], fy: b[6][1], p: b[6][2] / 100 } : null }));
  V.flames = (g.f || []).map(f => { const cells = [], s = String(f[4]); for (let i = 0; i + 1 < s.length; i += 2) cells.push([s.charCodeAt(i) - 97, s.charCodeAt(i + 1) - 97]); return { id: f[0], ttl: f[1] / 100, x: f[2], y: f[3], cells, ice: f[5] | 0, bt: f[6] | 0 }; });
  V.pus = (g.p || []).map(p => ({ x: p[0], y: p[1], type: p[2], o: p[3] | 0, fresh: p[4] ? 1 : 0 }));
  if (Array.isArray(g.sf)) V.slipFx = { n: g.sf[0], i: g.sf[1] };
  { const was = Net.myI; Net.myI = V.slots.findIndex(s => s.k === 'h' && s.peer === Net.gid); if (was < 0 && Net.myI >= 0 && (g.ep | 0) === V.epoch) { const m = Game.me, s = V.slots[Net.myI]; m.x = s.x; m.y = s.y; m.d = s.d; m.m = 0; m.dashT = 0; m.tl = 0; m.gl = null; Net.q = []; Net.pk = s.pq; if (V.ph === 'play') toast('Você voltou para a partida!'); } }   // o anfitrião me devolveu o lugar no meio da rodada
  if ((g.ep | 0) !== V.epoch) {
    V.epoch = g.ep | 0; const m = Game.me, i = Net.myI;
    if (i >= 0) { m.x = V.slots[i].x; m.y = V.slots[i].y; m.d = 0; m.m = 0; m.dashT = 0; m.tl = 0; }
    Net.ackEp = V.epoch; Net.q = []; Net.pk = i >= 0 ? V.slots[i].pq : 0;
  }
  { const i = Net.myI, m = Game.me; if (i >= 0 && Net.pk != null && V.slots[i].pq !== Net.pk) { Net.pk = V.slots[i].pq; const gx = V.slots[i].px, gy = V.slots[i].py; if ((Math.abs(gx - m.x) < 0.3 || Math.abs(gy - m.y) < 0.3) && Math.abs(gx - m.x) + Math.abs(gy - m.y) > 0.6) m.gl = { x: gx, y: gy, v: 10, t: 2.5 }; else { m.x = gx; m.y = gy; } m.m = 0; m.dashT = 0; m.pdT = 0; m.tc = 0; } }   // fui puxado pelo ímã: o anfitrião manda a nova posição
}

// Entre um pacote e outro o boneco dos outros segue andando na direção em que ia (até 0,15 s), em vez de parar e pular. Só desenho: a simulação não usa.
const netRemote = i => Game.mode === 'client' ? i !== Net.myI : Game.mode === 'host' && i !== Game.li && V.slots[i].k === 'h';
function netAim(i, dt) {
  const s = V.slots[i], a = Net.aim[i] || (Net.aim[i] = { x: 0, y: 0, sx: NaN, sy: 0, t: 0 }); if (G.replay) return s;
  if (s.x !== a.sx || s.y !== a.sy || !s.m) { a.x = a.sx = s.x; a.y = a.sy = s.y; a.t = 0; }
  a.t += dt; if (s.m && s.al && !s.stun && !s.dash && V.ph === 'play' && !V.pz && a.t < 0.15) stepMove(a, s.d, speedOf(s) * (V.tiles.slowAt[cellOf(a)] ? 0.82 : 1) * dt, false);
  return a;
}
function netClientPoll(dt) {
  if (HOSTED && migTick()) return;
  if (HOSTED && Net.chan.hostLeft && V.slots.some(s => s.k === 'h' && s.peer && s.peer !== Net.hpid && !s.away)) return;   // ele saiu: outro celular assume em um instante
  if (Net.chan.hostLeft) { if (V.ph === 'mend') $('end-wait').textContent = 'O anfitrião encerrou a sala.'; else goHome('O anfitrião encerrou a sala.'); return; }   // no placar final, deixa ver o resultado
  const peers = Net.chan.peers(); let host = null;
  for (const p of peers) { if (p.isMe && p.sameTab) { Net.myPeer = p.peer; continue; } const pr = p.presence; if (pr && pr.host && pr.g && (!host || (+pr.jt || 0) < (+host.presence.jt || 0))) host = p; }
  if (!host) {   // conta só o tempo com o jogo aberto: quem saiu para ver uma mensagem não pode voltar e já dar de cara com "conexão perdida"
    Net.lostS = (Net.lostS || 0) + dt; Net.lostT = 1; Net.frozen = Net.lostS > 1.2; show('recon', Net.frozen); if (Net.frozen) UI.recon(Net.chan.softAt ? 2 : 1); const lim = Net.chan.softAt ? 120 : 300;
    if (Net.lostS > lim) goHome('A sala não respondeu. Para tentar de novo, toque em "Voltar para a sala".'); return;
  }
  { const n = performance.now(), g0 = host.presence.g; if (g0.n !== Net.seenN) { Net.seenN = g0.n; Net.seenT = n; if (host.presence.pid !== Net.hpid) { if (Net.hpid && host.presence.pid) toast(cleanName(host.presence.nm) + ' agora é o anfitrião.', 3000); Net.hpid = host.presence.pid || ''; } } const st = V.ph === 'play' && !V.pz && n - (Net.seenT || n) > 2500; if (st !== Net.frozen || Net.frozen) { show('recon', st); if (st) UI.recon(1); } Net.frozen = st; Net.lostT = 0; Net.lostS = 0; }
  const g = host.presence.g;
  for (const q of (Net.chan.take ? Net.chan.take() : [g])) if (q && q.n !== Net.lastN) { Net.lastN = q.n; try { applySnap(q); } catch (e) { Net.snapErr = String(e && e.stack || e).slice(0, 300); } }
  for (const s of V.slots) {
    if (s.k !== 'h' || !s.peer || s.peer === Net.gid || !s.al) continue;
    const pp = peers.find(q => pidOf(q) === s.peer), pr = pp && pp.presence;
    if (pr && pr.r === V.epoch && Array.isArray(pr.p) && (pr.pk | 0) === (s.pq | 0)) { s.x = clamp(pr.p[0] / 100, 0, GW - 1); s.y = clamp(pr.p[1] / 100, 0, GH - 1); s.d = pr.p[2] & 3; s.m = pr.p[3] ? 1 : 0; s.dash = pr.p[4] ? 1 : 0; }
  }
}
function netClientSend(dt) {
  Net.sendT -= dt; Net.lastSentT += dt; if (Net.sendT > 0 && Net.qSent === Net.qseq) return; Net.qSent = Net.qseq;   // apertou um botão: vai já, sem esperar a vez
  Net.sendT = 1 / 15;
  const m = Game.me, o = { v: 1, p: [Math.round(m.x * 100), Math.round(m.y * 100), m.d, m.m, m.dashT > 0 ? 1 : 0], r: Net.ackEp, q: Net.q, e: Net.em, nm: Game.name, ch: Game.ch, jt: Net.jt, pid: Net.gid, tm: Game.tmReq, pk: Net.pk | 0, rd: Game.ready ? 1 : 0 };
  const js = JSON.stringify(o); if (js === Net.lastSent && Net.lastSentT < 1) return; Net.lastSent = js; Net.lastSentT = 0; Net.chan.presence(o);
}
// anfitrião: gente conectada na sala que não está na partida (voltou por outro aparelho, outra aba ou apagou os dados). Se há lugar de alguém que caiu, o anfitrião decide; senão espera a próxima partida
function netReqs(peers) {
  const L = []; Net.deny = Net.deny || {};
  for (const p of peers) { const pr = p.presence, pid = pidOf(p); if ((p.isMe && p.sameTab) || !pr || pr.v !== 1 || pr.host || p.stale || !pid || V.slots.some(s => s.k === 'h' && s.peer === pid)) continue;
    const nm = cleanName(pr.nm), gone = V.slots.filter(s => s.i !== Game.li && s.k === 'h' && s.away), same = gone.find(s => s.nm.toLowerCase() === nm.toLowerCase()), sl = Net.deny[pid] ? null : same || gone[0]; L.push({ pid, nm, ch: clamp(pr.ch | 0, 0, NCH - 1), slot: sl ? sl.i : -1 }); }
  Net.req = L;
}
function netAccept(pid, yes) {
  const q = (Net.req || []).find(r => r.pid === pid); if (!q) return; if (!yes) { Net.deny[pid] = 1; q.slot = -1; return; }
  const s = V.slots[q.slot]; if (!s || s.k !== 'h' || !s.away) return; const a = 'h:' + s.peer, b = 'h:' + pid; if (Game.rank[a] && !Game.rank[b]) { Game.rank[b] = Game.rank[a]; delete Game.rank[a]; } if (Game.tmMap[a] != null) Game.tmMap[b] = Game.tmMap[a];
  s.peer = pid; s.nm = q.nm; s.away = 0; s._awT = 0; s._ack = -1; s._rej = 1; Net.req = Net.req.filter(r => r !== q); toast(q.nm + ' voltou para a partida.');
}
function netHostPoll() {
  const peers = Net.chan.peers(); netReqs(peers);
  for (const s of V.slots) {
    if (s.i === Game.li || s.k !== 'h') continue;
    const pp = peers.find(q => pidOf(q) === s.peer), pr = pp && pp.presence;
    if (!pp || pp.stale || !pr) { s.away = 1; s.m = 0; s.dash = 0; s._rm = 0; if (V.pz && V.pzBy === s.i) V.pz = false; continue; }   // jogador em segundo plano: o boneco espera parado, sem virar bot
    s.away = 0; s._rm = 1;
    if (pr.r !== V.epoch) { s._ack = -1; continue; }
    const q = Array.isArray(pr.q) ? pr.q : [];
    if (s._ack !== V.epoch) { s._ack = V.epoch; s._lastQ = 0; s._eSeq = -1; for (const e of q) if (Array.isArray(e) && e[0] > s._lastQ) s._lastQ = e[0]; }
    if (!s.al && s.rev && Array.isArray(pr.p)) { const x = pr.p[0] / 100, y = pr.p[1] / 100; if (x >= -1 && y >= -1 && x <= GW && y <= GH && (x <= -1 || x >= GW || y <= -1 || y >= GH)) { s.x = x; s.y = y; s.d = pr.p[2] & 3; s.m = pr.p[3] ? 1 : 0; } }
    if (V.mode === 1 && s.al && !s._rej && Array.isArray(pr.p)) { const x = pr.p[0] / 100, y = pr.p[1] / 100; if (x >= 0 && y >= 0 && x <= GW - 1 && y <= GH - 1) { s.x = x; s.y = y; } }   // a posição de agora vale para o pedido que veio junto
    for (const e of q) if (Array.isArray(e) && e[0] > s._lastQ) { s._lastQ = e[0]; if (e[1] === 'z') simTogglePause(s.i); else if (e[1] === 'h') { if (!potHand(s.i, e[2] | 0)) s._hr = e[0]; } else if (e[1] === 'v') reqRevenge(s.i, e[2], e[3]); else if (e[1] === 'b') reqBomb(s.i, e[2], e[3], false, e.length > 4 ? e[4] | 0 : null); else reqAbility(s.i, e[1] === 'p' ? 'p' : 'a', e[2], e[3], e[4] | 0); }
    if (s._rej && Array.isArray(pr.p) && Math.abs(pr.p[0] / 100 - s.x) + Math.abs(pr.p[1] / 100 - s.y) < 1.5) s._rej = 0;   // acabou de receber o lugar: só obedece quando o aparelho dele já sabe onde está
    if (s.al && !s._rej && Array.isArray(pr.p)) { const x = pr.p[0] / 100, y = pr.p[1] / 100; if (x >= 0 && y >= 0 && x <= GW - 1 && y <= GH - 1) { s.x = x; s.y = y; } s.d = pr.p[2] & 3; s.m = pr.p[3] ? 1 : 0; s.dash = pr.p[4] ? 1 : 0; }
    if (Array.isArray(pr.e) && pr.e[0] !== s._eSeq) { if (s._eSeq !== undefined && s._eSeq !== -1) s.e = [s.e[0] + 1, clamp(pr.e[1] | 0, 0, EMOTES.length - 1)]; s._eSeq = pr.e[0]; }
  }
}
function netHostSend(dt) {
  Net.sendT -= dt; Net.sinceT = (Net.sinceT || 0) + dt; if (Net.sendT > 0 && !(Sim.nextId !== Net.evId && Net.sinceT > 0.03)) return; Net.evId = Sim.nextId; Net.sinceT = 0;   // bomba, chama ou abate novo sai na hora
  { const ng = V.slots.filter(s => s.k === 'h').length - 1; Net.sendT = V.ph === 'lobby' || V.ph === 'mend' ? 0.2 : ng >= 5 ? 1 / 10 : ng >= 3 ? 1 / 12 : 1 / 15; }
  const g = snap(); if (!HOSTED && JSON.stringify(g).length > 3500) g.f = g.f.slice(-3);
  Net.chan.presence({ g });
}
