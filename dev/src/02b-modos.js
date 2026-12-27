// ===================== MODOS: batata quente, família contra o chefão, aventura com bichos, medalhas =====================
Sim.by = -1; Sim.adv = { w: 0, p: 0, nl: 1, pw: null, lv: 3 }; Sim.drops = [];
const POT_T = 15, POTS = [10, 15, 20, 30, 45], REVIVE_T = 3;
const COOP_PU = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 5, 6, 8, 14];   // sem caveira, ladrão, tinta e banana: aqui todo mundo é do mesmo lado
function rollCoop() { return COOP_PU[(Math.random() * COOP_PU.length) | 0]; }
// adversários de um jogador: gente do outro time e bichos (o Fantasminha sumido não conta)
function foesOf(me) { const L = []; for (const o of V.slots) if (o.al && o.k !== '-' && teamOf(o.i) !== teamOf(me)) L.push(o); for (const m of V.mons) if (m.st !== 4 && m.st !== 7) L.push(m); return L; }
function foeAt(x, y, me) { for (const o of V.slots) if (o.al && o.k !== '-' && teamOf(o.i) !== teamOf(me) && Math.round(o.x) === x && Math.round(o.y) === y) return o; for (const m of V.mons) if (m.st !== 4 && Math.round(m.x) === x && Math.round(m.y) === y) return m; return null; }

// ---------- bichos ----------
// 0 Gosminha, 1 Caranguejo, 2 Morcego, 3 Ouriço, 4 Bocão, 5 Gosmona, 6 Fantasminha, 7 Robozinho, 8 Abelhuda, 9 Cogumelo, 10 Dragãozinho
// pt = pontos; pu = item que ele mais costuma deixar cair
const MON = [
  { n: 'Gosminha', N: 'Gosmão', sp: 1.3, pt: 100, pu: 0 }, { n: 'Caranguejo', N: 'Caranguejão', sp: 1.9, pt: 150, pu: 2 }, { n: 'Morcego', N: 'Morcegão', sp: 1.7, pt: 200, pu: 4 }, { n: 'Ouriço', N: 'Ourição', sp: 1.3, pt: 300, pu: 8 },
  { n: 'Bocão', N: 'Bocarrão', sp: 3.2, pt: 300, pu: 6 }, { n: 'Gosmona', N: 'Rainha Gosma', sp: 1.0, pt: 200, pu: 1 }, { n: 'Fantasminha', N: 'Fantasmão', sp: 1.25, pt: 350, pu: 5 }, { n: 'Robozinho', N: 'Robozão', sp: 1.5, pt: 200, pu: 3 },
  { n: 'Abelhuda', N: 'Abelha-rainha', sp: 1.6, pt: 250, pu: 2 }, { n: 'Cogumelo', N: 'Cogumelão', sp: 0.95, pt: 250, pu: 3 }, { n: 'Dragãozinho', N: 'Dragão', sp: 1.2, pt: 400, pu: 5 },
];
const BIG_HP = [3, 3, 4, 4, 5, 5, 5, 5, 4, 5, 5], monFly = t => t === 2 || t === 8;
// mundos da missão: a arena, os bichos do começo (l), os que chegam depois (w) e o bichão da última fase (b); na Cidade é o robô gigante
const ADV = [
  { m: 1, ph: [{ l: [0, 0, 0, 1], w: [0, 0], d: 0.46 }, { l: [0, 0, 1, 1], w: [0, 0, 1] }, { l: [0, 0, 1, 1, 9], w: [1, 0, 9] }, { b: 1, l: [0, 0, 1], w: [0, 9] }], it: 4 },
  { m: 0, ph: [{ l: [2, 2, 0, 0, 9], w: [2, 0] }, { l: [2, 2, 1, 0, 9], w: [2, 1, 1] }, { l: [2, 2, 2, 1, 1], w: [8, 2, 9] }, { b: 2, l: [2, 0], w: [8, 0] }], it: 8 },
  { m: 3, ph: [{ l: [3, 0, 0, 1, 8], w: [3, 0] }, { l: [3, 3, 1, 0, 8], w: [3, 1, 8] }, { l: [3, 3, 2, 1, 9], w: [3, 8, 2] }, { b: 3, l: [3, 1, 8], w: [3, 9] }], it: 5 },
  { m: 5, ph: [{ l: [4, 0, 1, 0, 8], w: [4, 1] }, { l: [4, 4, 1, 2, 9], w: [4, 8, 2] }, { l: [4, 4, 3, 2, 8], w: [4, 3, 9] }, { b: 4, l: [4, 2, 8], w: [4, 3] }], it: 6 },
  { m: 6, ph: [{ l: [5, 0, 1, 1, 10], w: [5, 8] }, { l: [5, 5, 2, 1, 10], w: [3, 8, 10] }, { l: [5, 5, 3, 2, 4], w: [10, 8, 5] }, { b: 5, l: [5, 2, 10], w: [10, 8] }], it: 3 },
  { m: 7, ph: [{ l: [6, 6, 1, 0, 10], w: [6, 8] }, { l: [6, 6, 2, 3, 10], w: [6, 4, 8] }, { l: [6, 6, 6, 4, 3, 5], w: [10, 8, 6] }, { robo: 1, l: [] }], it: 14 },
];
const NW = ADV.length, NP = 4;
// um caminho só: a dificuldade sobe mundo a mundo e um pouco a cada fase. A primeira fase de cada mundo alivia (menos bichos na lista)
// sp passo dos bichos; wi parte deles que desvia de bomba e persegue; l bichos a mais no começo; w bichos a mais depois; hp vida a mais do bichão
const LV0 = 5, HARD = [{ sp: 0.95, wi: 0, l: 0, w: 0, hp: 0 }, { sp: 1.0, wi: 0.1, l: 0, w: 0, hp: 0 }, { sp: 1.1, wi: 0.28, l: 0, w: 1, hp: 1 }, { sp: 1.17, wi: 0.42, l: 1, w: 1, hp: 1 }, { sp: 1.27, wi: 0.58, l: 1, w: 2, hp: 1 }, { sp: 1.38, wi: 0.72, l: 2, w: 3, hp: 1 }];
const advOn = () => V.mode === 3 && !!Sim.adv, advN = () => advOn() ? Math.max(1, Sim.adv.n | 0) : 1, advEz = () => advOn() ? Sim.adv.ez | 0 : 0, advT = () => advOn() ? Math.max(0, Sim.adv.w - 3) * 0.35 : 0;
const advSp = () => advOn() ? HARD[Sim.adv.w].sp + Sim.adv.p * 0.02 + (advN() - 1) * 0.03 - advEz() * 0.08 : 1, advWit = () => advOn() ? Math.min(0.9, (HARD[Sim.adv.w].wi + (advN() - 1) * 0.04) * (advEz() ? 0.5 : 1)) : 0;
const advTime = (w, p) => p === 3 ? 270 : w === 0 && p === 0 ? 250 : 225;
const advPar = (w, p) => ADV[w].ph[p].robo ? 170 : p === 3 ? 135 : 105 + w * 7;
function mkMon(t, x, y, big) { return { id: Sim.nextId++, t, x, y, d: (Math.random() * 4) | 0, hp: big ? BIG_HP[t] : 1, mh: big ? BIG_HP[t] : 1, big: big ? 1 : 0, st: 0, tm: 0, gx: x, gy: y, inv: Sim.time + 0.4, eat: 0 }; }
function monFree(m, x, y) { if (!inb(x, y)) return false; const g = V.grid[idx(x, y)]; if (monFly(m.t)) return g !== PILLAR && g !== SOLID; return g === EMPTY && !bombAtCell(x, y); }
function monBfs(m, goal) {   // próximo passo pelo caminho mais curto até o jogador mais próximo
  const s0 = idx(m.gx, m.gy), P = new Int16Array(N).fill(-1), Q = [s0]; P[s0] = s0;
  for (let h = 0; h < Q.length; h++) { const c = Q[h], x = c % GW, y = (c / GW) | 0; if (c !== s0 && goal(x, y)) { let k = c; while (P[k] !== s0) k = P[k]; return k; } for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (P[n] >= 0 || !monFree(m, nx, ny)) continue; P[n] = c; Q.push(n); } }
  return -1;
}
const heroAt = (x, y) => { for (const s of V.slots) if (s.al && Math.round(s.x) === x && Math.round(s.y) === y) return s; return null; };
function monGo(m, d) { const x = m.gx + DX[d], y = m.gy + DY[d]; if (!monFree(m, x, y)) return false; m.d = d; m.gx = x; m.gy = y; return true; }
function monTurn(m, L) { const o = L.filter(d => monFree(m, m.gx + DX[d], m.gy + DY[d])); return o.length ? monGo(m, o[(Math.random() * o.length) | 0]) : false; }
function monSee(m, far = 8) {   // jogador na mesma linha, sem nada no meio (quem voa enxerga por cima das caixas)
  for (let d = 0; d < 4; d++) for (let k = 1; k <= far; k++) { const x = m.gx + DX[d] * k, y = m.gy + DY[d] * k; if (!monFree(m, x, y)) break; const h = heroAt(x, y); if (h) return Sim.time >= h._invT ? d : -1; }
  return -1;
}
function monSafe(m, c) { if (Sim.dgT !== Sim.time) { Sim.dgT = Sim.time; Sim.dg = dangerMap(); } return !(Sim.dg[c] < 1.7); }
// esperto: percebe a bomba e sai do caminho; se o jogador está perto, vai atrás. Devolve true se já resolveu o passo
function monWit(m) {
  if (m.wi == null) m.wi = !m.big && Math.random() < advWit() ? 1 : 0; if (!m.wi || !V.bombs.length && Math.random() < 0.3) return false;
  const c = idx(m.gx, m.gy), ok = d => monFree(m, m.gx + DX[d], m.gy + DY[d]);
  if (!monSafe(m, c)) { const n = monBfs(m, (x, y) => monSafe(m, idx(x, y))); if (n >= 0) { const x = n % GW, y = (n / GW) | 0; if (monGo(m, x > m.gx ? 3 : x < m.gx ? 1 : y > m.gy ? 0 : 2)) return true; } return false; }
  const L = [0, 1, 2, 3].filter(ok), S = L.filter(d => monSafe(m, idx(m.gx + DX[d], m.gy + DY[d]))); if (L.length && !S.length) { m.tm = 0.25; return true; }   // espera a explosão passar
  let h = null; for (const o of V.slots) if (o.al && Sim.time >= o._invT && Math.abs(o.x - m.x) + Math.abs(o.y - m.y) < 5 + advT() * 3) h = o; if (h && Math.random() < 0.6 + advT() * 0.2) { const n = monBfs(m, (x, y) => !!heroAt(x, y)); if (n >= 0 && monSafe(m, n)) { const x = n % GW, y = (n / GW) | 0; return monGo(m, x > m.gx ? 3 : x < m.gx ? 1 : y > m.gy ? 0 : 2); } }
  if (S.length < L.length) { const f = S.includes(m.d) ? m.d : S[(Math.random() * S.length) | 0]; return monGo(m, f); }
  return false;
}
function monThink(m) {   // chegou no centro da casa: escolhe a próxima
  const back = (m.d + 2) & 3, sides = [(m.d + 1) & 3, (m.d + 3) & 3];
  if (m.t === 3 && m.st === 2) { if (!monGo(m, m.d)) { m.st = 3; m.tm = 1.5; } return; }
  if (m.t === 3 && m.st === 0 && Sim.time > m.eat) { const d = monSee(m); if (d >= 0) { m.st = 1; m.d = d; m.tm = m.big ? 0.65 : 0.55; return; } }
  if (m.t === 8 && m.st === 2) { if (--m.dash <= 0 || !monGo(m, m.d)) { m.st = 0; m.eat = Sim.time + 3.2; m.tm = 0.5; } return; }
  if (m.t === 8 && Sim.time > m.eat) { const d = monSee(m, 5); if (d >= 0) { m.st = 1; m.d = d; m.tm = 0.6; m.dash = 5; return; } }   // para no ar, mira e dá o bote
  if (m.t === 10 && Sim.time > m.eat) { const d = monSee(m, 4); if (d >= 0) { const C = [], n = m.big ? 5 : 3; for (let k = 1; k <= n; k++) { const x = m.gx + DX[d] * k, y = m.gy + DY[d] * k; if (!inb(x, y) || V.grid[idx(x, y)] === PILLAR || V.grid[idx(x, y)] === SOLID) break; C.push([x, y]); if (V.grid[idx(x, y)] === BLOCK) break; } if (C.length) { m.st = 6; m.d = d; m.tm = 0.95; m.fc = C; warn(m.gx, m.gy, C, 0.95, 13); return; } } }
  if (V.mode === 3 && !m.st && monWit(m)) return;
  if (m.t === 6 || m.t === 7 || (m.t === 9 && m.hp < m.mh) || (m.big && Math.random() < 0.55)) { const n = monBfs(m, (x, y) => !!heroAt(x, y)); if (n >= 0 && (m.t !== 7 || Math.random() < 0.85)) { const x = n % GW, y = (n / GW) | 0; if (monGo(m, x > m.gx ? 3 : x < m.gx ? 1 : y > m.gy ? 0 : 2)) return; } }
  if (m.t === 1 && !m.big) { if (!(m.d & 1)) m.d = Math.random() < 0.5 ? 1 : 3; if (!monGo(m, m.d) && !monGo(m, (m.d + 2) & 3)) m.tm = 0.4; return; }
  if (m.t === 0) { if (monGo(m, m.d)) return; if (monGo(m, back)) return; monTurn(m, sides); return; }
  if (Math.random() < (monFly(m.t) ? 0.35 : 0.25) && monTurn(m, sides)) return;
  if (monGo(m, m.d)) return; if (monTurn(m, sides)) return; monGo(m, back);
}
function monTick(dt) {
  for (const m of V.mons.slice()) {
    const D = MON[m.t];
    if (m.t === 6) { const c = (Sim.time + m.id * 1.7) % 6.4; if (!m.big || m.hp < 4) m.st = c > 4.6 ? 4 : 0; }   // fica 1,8 s sumido (nem encosta nem é atingido) e volta
    if (m.t === 4 && !m.eat && Sim.time > (m.full || 0)) for (let d = 0; d < 4 && !m.eat; d++) for (let k = 0; k <= (m.big ? 2 : 1); k++) { const b = bombAtCell(m.gx + DX[d] * k, m.gy + DY[d] * k); if (!b || b.fly || b.type === 1 || b.hen || b.cl || b.fuse < 0.35) continue; V.bombs.splice(V.bombs.indexOf(b), 1); m.eat = 1; m.sw = { o: b.o, r: b.range, p: b.pierce }; m.st = 5; m.tm = 1.5; m.d = d; break; }
    if (m.tm > 0) {
      m.tm -= dt;
      if (m.tm <= 0) {
        if ((m.st === 1 && m.t === 7) || m.st === 7) { m.st = 0; m.inv = Sim.time + 0.15; }
        else if (m.st === 6) { m.st = 0; m.eat = Sim.time + 3; m.tm = 0.45; m.at = Sim.time; if (m.fc) { bossBurn(m.fc); V.flames.push({ id: Sim.nextId++, x: m.fc[0][0], y: m.fc[0][1], cells: m.fc, ttl: 0.5, o: -1 }); for (const c of m.fc) { Sim.flameGrid[idx(c[0], c[1])] = 1; Sim.flameOwn[idx(c[0], c[1])] = -1; } m.fc = null; } }
        else if (m.st === 1 && m.t === 8) { m.st = 2; if (!monGo(m, m.d)) { m.st = 0; m.eat = Sim.time + 2; } }
        else if (m.st === 1) { m.st = 2; if (!monGo(m, m.d)) { m.st = 3; m.tm = 1.5; } }
        else if (m.st === 3) { m.st = 0; m.eat = Sim.time + 1.2; }
        else if (m.st === 5) {   // cospe a bomba 3 ou 4 casas para o lado
          const ds = [0, 1, 2, 3].sort(() => Math.random() - 0.5); let L = null, dd = 0; for (const d of ds) { L = findLanding(m.gx, m.gy, d); if (L) { dd = d; break; } }
          if (L) { const b = mkBomb(m.sw.o, L[0], L[1], 6, 1.5); b.range = m.sw.r; b.pierce = m.sw.p; b.fly = flyFrom(L, dd); m.d = dd; }
          m.st = 0; m.eat = 0; m.full = Sim.time + (m.big ? 3.5 : 6);
         
        }
      }
    }
    if (!(m.tm > 0)) {
      let left = (m.st === 2 ? (m.t === 8 ? 5.2 : 6.5) : (m.t === 9 && m.hp < m.mh ? 2 : D.sp) * (m.big ? (m.hp < 2 ? 1.2 : m.t === 1 ? 0.8 : monFly(m.t) ? 0.68 : 1) : 1)) * (m.st === 2 ? 1 : m.sm ? 1 : advSp()) * dt, g = 0;
      while (left > 1e-6 && g++ < 4) {
        const dx = m.gx - m.x, dy = m.gy - m.y, a = Math.abs(dx) + Math.abs(dy);
        if (a > 1e-4) {
          if (!monFly(m.t) && a > 0.55 && !monFree(m, m.gx, m.gy)) { m.gx = Math.round(m.x); m.gy = Math.round(m.y); if (m.st === 2) { m.st = 3; m.tm = 1.5; } continue; }   // puseram uma bomba na frente dele no meio do passo
          const q = Math.min(a, left); if (Math.abs(dx) > 1e-4) m.x += Math.sign(dx) * q; else m.y += Math.sign(dy) * q; left -= q; if (a - q > 1e-4) break; m.x = m.gx; m.y = m.gy;
          if (m.t === 4) { m.tm = 0.55 / advSp(); break; }
        } else { const gx = m.gx, gy = m.gy; monThink(m); if (m.tm > 0 || (m.gx === gx && m.gy === gy)) break; }
      }
    }
    const c = cellOf(m), car = laneHit(m.x, Math.round(m.y), V.el);
    if (m.st === 7) continue;   // ainda saindo do chão: não encosta nem é atingido
    if (m.st !== 4 && Sim.time >= m.inv && (Sim.flameGrid[c] || car)) { monHit(m, car && !Sim.flameGrid[c] ? -1 : Sim.flameOwn[c]); if (!V.mons.includes(m)) continue; }
    if (m.st !== 4) { let hit = 0; for (const s of V.slots) if (s.al && s.star > Sim.time && Sim.time >= m.inv && Math.abs(s.x - m.x) + Math.abs(s.y - m.y) < (m.big ? 1 : 0.8)) { monHit(m, s.i); hit = 1; break; } if (hit) continue; }   // com a estrela, quem encosta é que perde
    if (m.st !== 4 && m.st !== 3) for (const s of V.slots) if (s.al && Sim.time >= s._invT && Math.abs(s.x - m.x) + Math.abs(s.y - m.y) < (m.big ? 0.85 : 0.6)) { if (hurtSlot(s, -1)) Sim.lastMon = m.t + (m.big ? 10 : 0); }
  }
}
function monHit(m, by) {
  m.hp--; m.inv = Sim.time + (m.big ? 1.3 : 0.5); if (by >= 0 && V.slots[by]) V.slots[by].md.bug++;
  if (m.hp > 0) { scAdd(m.big ? 100 : 50, m.x, m.y); if (m.st === 1 || m.st === 2) { m.st = 0; m.tm = 0; m.gx = Math.round(m.x); m.gy = Math.round(m.y); } if (m.big && m.t === 5 && m.hp % 2 === 0) monSplit(m, 1); return; }
  V.mons.splice(V.mons.indexOf(m), 1); monDrop(m);
  if (m.t === 5) monSplit(m, 2, m.big ? 5 : 0);
}
function monSplit(m, n, t = 0) {
  const x = clamp(Math.round(m.x), 0, GW - 1), y = clamp(Math.round(m.y), 0, GH - 1), F = [[x, y]]; for (let d = 0; d < 4; d++) if (monFree({ t: 0 }, x + DX[d], y + DY[d])) F.push([x + DX[d], y + DY[d]]);
  for (let k = 0; k < n; k++) { const q = F[(k + 1) % F.length], e = mkMon(t, q[0], q[1], 0); e.inv = Sim.time + 0.9; e.sm = 1; e.kid = 1; V.mons.push(e); }
}
// ---------- pontos, combos e itens que os bichos soltam ----------
const COMBO_T = 3.6;   // segundos para emendar a próxima eliminação no combo
function scNew() { return { p: 0, k: 0, kb: 0, cb: 0, bx: 0, it: 0, c: 0, ct: -9, mx: 0, dry: 0, i0: 0, b0: 0 }; }
function scAdd(v, x, y, c) { const S = Sim.sc; if (!S || V.mode !== 3) return; S.p += v; Sim.popN = (Sim.popN | 0) + 1; V.pops.push({ id: Sim.popN, x, y, v, c: c || 0 }); if (V.pops.length > 8) V.pops.shift(); }
function monDrop(m) {
  const S = Sim.sc; if (V.mode !== 3 || !S) return;
  S.c = Sim.time - S.ct < COMBO_T ? S.c + 1 : 1; S.ct = Sim.time; S.mx = Math.max(S.mx, S.c); S.k++;
  const b = MON[m.t].pt * (m.big ? 8 : m.sp || m.kid ? 0.5 : 1), mu = Math.min(S.c, 8); S.kb += b; S.cb += b * (mu - 1); scAdd(b * mu, m.x, m.y, S.c);
  const x = clamp(Math.round(m.x), 0, GW - 1), y = clamp(Math.round(m.y), 0, GH - 1), put = (t, a, c) => { if (!inb(a, c) || V.grid[idx(a, c)] !== EMPTY || V.pus.some(p => p.x === a && p.y === c) || (V.door && V.door.on && V.door.c === idx(a, c))) return 0; V.pus.push({ x: a, y: c, type: t, fresh: 0.75 }); return 1; };
  const pick = () => Math.random() < 0.55 ? MON[m.t].pu : rollCoop();
  if (m.big) { let n = 0; const L = [15, MON[m.t].pu, rollCoop()]; for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) if (n < 3 && put(L[n], x + a, y + c)) n++; return; }
  if (m.sp) return;
  if (S.c === 4) { if (put(15, x, y)) return; }   // quatro seguidos: a estrela
  if (++S.dry >= 3 || Math.random() < (m.kid ? 0.2 : 0.42)) { if (put(pick(), x, y)) S.dry = 0; }
}
// chega do chão: um segundo de aviso antes de valer
function monRise(t, x, y, sp) { const m = mkMon(t, x, y, 0); m.st = 7; m.tm = 1.05; if (sp) m.sp = 1; V.mons.push(m); return m; }
function waveTick() {
  const W = Sim.wv, H = V.slots.filter(s => s.al), n0 = advN(); V.wv = W ? W.length : 0; if (!W || !W.length || V.ph !== 'play' || Sim.time < (Sim.wvT || 0)) return;
  if (V.mons.filter(m => !m.big).length > 1 + n0) return;
  const C = []; for (let c = 0; c < N; c++) { const x = c % GW, y = (c / GW) | 0; if (V.grid[c] !== EMPTY || Sim.flameGrid[c] || bombAtCell(x, y) || (V.door && V.door.on && V.door.c === c) || (!V.nl && isLane(y)) || H.some(h => Math.abs(x - h.x) + Math.abs(y - h.y) < (n0 > 2 ? 4 : 5))) continue; let o = 0; for (let d = 0; d < 4; d++) if (monFree({ t: 0 }, x + DX[d], y + DY[d])) o++; if (o) C.push([x, y]); }
  if (!C.length) { Sim.wvT = Sim.time + 1; return; }
  for (let n = 0; n < 1 + n0 && W.length && C.length; n++) { const q = C.splice((Math.random() * C.length) | 0, 1)[0]; monRise(W.shift(), q[0], q[1]); }
  Sim.wvT = Sim.time + 4; V.wv = W.length;
}
// fogo na porta acorda mais bichos: até três vezes por fase
function doorFire() {
  const D = V.door; if (!D || !D.on || Sim.over) return; if (D.fx == null) D.fx = Sim.time + 0.45; if (Sim.time < D.fx || !Sim.flameGrid[D.c]) return; D.fx = Sim.time + 1.5; if ((D.sp | 0) >= 3) return; D.sp = (D.sp | 0) + 1;
  const F = ADV[Sim.adv.w].ph[Sim.adv.p], L = F.l.filter(t => t !== 9); monRise(L[(Math.random() * L.length) | 0], D.x, D.y, 1); let n = 1; for (let d = 0; d < 4 && n < 2; d++) if (V.grid[idx(clamp(D.x + DX[d], 0, GW - 1), clamp(D.y + DY[d], 0, GH - 1))] === EMPTY && inb(D.x + DX[d], D.y + DY[d])) { monRise(L[(Math.random() * L.length) | 0], D.x + DX[d], D.y + DY[d], 1); n++; }
  D.open = 0; D.hint = 0;
}
function scTick() {
  const S = Sim.sc; if (!S) return; let it = 0, bk = 0; for (const s of V.slots) if (s.k !== '-') { it += s.md.it | 0; bk += s.md.blk | 0; } if (it > (S.i0 | 0)) { S.it += (it - S.i0) * 50; S.p += (it - S.i0) * 50; S.i0 = it; } if (bk > (S.b0 | 0)) { S.bx += (bk - S.b0) * 10; S.p += (bk - S.b0) * 10; S.b0 = bk; }
  if (V.boss) { const h = V.boss.hp; if (S.bh != null && h < S.bh) { const v = (S.bh - h) * 250; S.kb += v; scAdd(v, V.boss.x, V.boss.y); } S.bh = h; } if (S.c && Sim.time - S.ct > COMBO_T) S.c = 0; V.sc = S.p; V.cb = S.c;
}
// conta final: o que fez na arena + tempo que sobrou + não ter caído. A nota compara com o que a fase vale
function advScore() {
  const S = Sim.sc || scNew(), A = Sim.adv, F = ADV[A.w].ph[A.p], win = V.res === 1, par = advPar(A.w, A.p), tb = win ? Math.max(0, Math.round((par * 1.5 - V.el) * 12 / 10) * 10) : 0, nd = win && !A.died ? 1000 : 0, rb = win && F.robo ? 3000 : 0;
  const base = (A.tl || []).reduce((a, t) => a + MON[t].pt * (t === 5 ? 1.5 : 1), 0) + (F.b != null ? MON[F.b].pt * 8 : 0) + (F.robo ? 250 * V.boss.mh + 3000 : 0), full = base * (F.robo ? 1 : 1.75) * (F.robo ? 1 : 1 + (advN() - 1) * 0.25) + 900 + 1000 + par * 0.45 * 12;
  const tot = Math.round((S.p + tb + nd + rb) / 10) * 10, r = tot / full, ok = !A.died || (advN() > 1 && r >= 1.5); let st = !win ? 0 : r >= 1.15 && ok ? 5 : r >= 0.92 ? 4 : r >= 0.68 ? 3 : r >= 0.45 ? 2 : 1; if (win && !A.died) st = Math.max(3, st);   // 5 estrelas; vencer sem cair já vale 3
  return { tot, r, st, full, L: [['Bichos', S.kb + rb], ['Combo x' + Math.min(8, S.mx), S.cb], ['Caixas e itens', S.bx + S.it], ['Tempo', tb], ['Sem cair', nd]].filter(q => q[1] > 0) };
}

// ---------- arenas dos modos ----------
function modeGrid() {
  const g = V.grid, keep = new Uint8Array(N), md = V.mode, robo = md === 2 || (md === 3 && ADV[Sim.adv.w].ph[Sim.adv.p].robo), dens = md === 1 ? 0.3 : robo ? 0.62 : ADV[Sim.adv.w].ph[Sim.adv.p].d || 0.62;
  for (const s of md === 3 && advN() === 1 ? [SPAWNS[0]] : SPAWNS) for (const d of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2]]) { const x = s[0] + d[0], y = s[1] + d[1]; if (inb(x, y) && (md === 3 || Math.abs(d[0]) + Math.abs(d[1]) < 2)) keep[idx(x, y)] = 1; }
  if (robo) { for (let y = 3; y <= 7; y++) for (let x = 4; x <= 8; x++) keep[idx(x, y)] = 1; for (const s of SPAWNS) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (Math.abs(x - s[0]) + Math.abs(y - s[1]) < 4) keep[idx(x, y)] = 1; }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const c = idx(x, y); if ((x & 1) && (y & 1)) g[c] = PILLAR; else g[c] = keep[c] || (V.tiles.special[c] && !V.nl) || (md !== 1 && V.tiles.special[c] && V.tiles.slowAt[c]) ? EMPTY : Math.random() < dens ? BLOCK : EMPTY; }
  if (robo) for (let y = 4; y <= 6; y++) for (let x = 5; x <= 7; x++) g[idx(x, y)] = PILLAR;   // a base do robô
  if (md === 1) {   // sem bomba para abrir caminho: nada de beco sem saída nem canto isolado
    for (let k = 0; k < 40; k++) { let ch = 0; for (let c = 0; c < N; c++) { if (g[c] !== EMPTY) continue; const x = c % GW, y = (c / GW) | 0, W = []; let o = 0; for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (!inb(a, b)) continue; const q = g[idx(a, b)]; if (q === EMPTY) o++; else if (q === BLOCK) W.push(idx(a, b)); } if (o < 2 && W.length) { g[W[(Math.random() * W.length) | 0]] = EMPTY; ch = 1; } } if (!ch) break; }
    for (let k = 0; k < 60; k++) { const S = new Uint8Array(N), Q = [idx(0, 0)]; S[Q[0]] = 1; for (let h = 0; h < Q.length; h++) for (let d = 0; d < 4; d++) { const x = Q[h] % GW + DX[d], y = ((Q[h] / GW) | 0) + DY[d]; if (inb(x, y) && !S[idx(x, y)] && g[idx(x, y)] === EMPTY) { S[idx(x, y)] = 1; Q.push(idx(x, y)); } } if (![...g].some((v, c) => v === EMPTY && !S[c])) break; const E = []; for (let c = 0; c < N; c++) if (g[c] === BLOCK) for (let d = 0; d < 4; d++) { const x = c % GW + DX[d], y = ((c / GW) | 0) + DY[d]; if (inb(x, y) && S[idx(x, y)]) { E.push(c); break; } } if (!E.length) break; g[E[(Math.random() * E.length) | 0]] = EMPTY; }
  }
  if (md === 3) advFill(ADV[Sim.adv.w].ph[Sim.adv.p]);
}
function advFill(F) {
  const g = V.grid, A = Sim.adv, n0 = advN(), SP = V.slots.filter(s => s.k !== '-').map(s => SPAWNS[s.i]), far = n0 === 1 ? c => c % GW + ((c / GW) | 0) : c => Math.min(...SP.map(q => Math.abs(c % GW - q[0]) + Math.abs(((c / GW) | 0) - q[1]))), nf = n0 === 1 ? (A.w ? 6 : 7) : n0 < 3 ? 6 : n0 < 5 ? 5 : 4, used = [];
  const put = (t, big) => {
    let best = -1, bv = -1; for (let n = 0; n < 60; n++) { const x = (Math.random() * GW) | 0, y = ((Math.random() * (GH + 1) / 2) | 0) * 2, c = idx(x, Math.min(y, GH - 1)); if (g[c] === PILLAR || far(c) < nf || used.some(u => u === c)) continue; let v = 99; for (const u of used) v = Math.min(v, Math.abs(u % GW - x) + Math.abs(((u / GW) | 0) - y)); v = Math.min(v, 6) + Math.random() * 2; if (v > bv) { bv = v; best = c; } }
    if (best < 0) return; used.push(best); g[best] = EMPTY; const x = best % GW, y = (best / GW) | 0;
    for (const [dx, dy] of big ? [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]] : [[1, 0], [-1, 0]]) if (inb(x + dx, y + dy) && g[idx(x + dx, y + dy)] === BLOCK && far(idx(x + dx, y + dy)) > 3) g[idx(x + dx, y + dy)] = EMPTY;   // sempre tem para onde andar
    V.mons.push(mkMon(t, x, y, big));
  };
  const H = HARD[A.w], ez = advEz(), all = F.l.concat(F.w || []), any = () => all[(Math.random() * all.length) | 0], L = F.l.slice(), W = (F.w || []).slice(); if (all.length) { for (let k = 0; k < H.l + (n0 - 1); k++) L.push(any()); for (let k = 0; k < H.w + (n0 - 1); k++) W.push(any()); if (ez) { if (L.length > 2) L.splice((Math.random() * L.length) | 0, 1); W.length = Math.floor(W.length * 0.5); } }
  if (F.b != null) put(F.b, 1); for (const t of L) put(t, 0); for (const m of V.mons) if (m.big) m.hp = m.mh = Math.max(2, m.hp + (m.t === 2 ? 0 : H.hp) + (n0 - 1) - ez); Sim.wv = W; A.tl = L.concat(W); Sim.wvT = 0; V.wv = Sim.wv.length;
  Sim.loot = new Map(); const hearts = n0 > 1 ? 2 : 1; if (F.robo) { const B = []; for (let c = 0; c < N; c++) if (g[c] === BLOCK) B.push(c); for (let k = 0; k < hearts && B.length; k++) Sim.loot.set(B.splice((Math.random() * B.length) | 0, 1)[0], 16); return; }
  let B = []; const upd = () => { B = []; for (let c = 0; c < N; c++) if (g[c] === BLOCK) B.push(c); }; upd();
  while (B.length < 14) { const c = (Math.random() * N) | 0; if (g[c] === EMPTY && far(c) > 3 && !V.tiles.special[c] && !used.some(u => Math.abs(u % GW - c % GW) + Math.abs(((u / GW) | 0) - ((c / GW) | 0)) < 2)) { g[c] = BLOCK; } upd(); }
  const D = B.filter(c => far(c) >= (n0 === 1 ? 9 : 4)), dc = (D.length ? D : B)[(Math.random() * (D.length || B.length)) | 0]; V.door = { c: dc, x: dc % GW, y: (dc / GW) | 0, on: 0, open: 0 };
  const near = B.filter(c => c !== dc).sort((a, b) => far(a) - far(b) + (Math.random() - 0.5) * 8), items = A.p === 3 ? [1, 0, 3, ADV[A.w].it] : A.p === 0 ? [1, 0, 2, ADV[A.w].it] : [1, 0, 2];   // itens garantidos: ninguém fica sem poder por azar
  if (n0 > 1) for (let k = 1; k < n0; k++) items.push(k & 1 ? 1 : 0, k % 3 ? 2 : 3);
  items.forEach((t, k) => { if (near[k * 2] != null) Sim.loot.set(near[k * 2], t); });
  const hv = B.filter(c => c !== dc && !Sim.loot.has(c)); for (let k = 0; k < hearts && hv.length; k++) Sim.loot.set(hv.splice((Math.random() * hv.length) | 0, 1)[0], 16);   // corações: recuperam uma vida
}
function advLoot(c) { if (V.door && V.door.c === c) return -1; if (Sim.loot && Sim.loot.has(c)) { const t = Sim.loot.get(c); Sim.loot.delete(c); return t; } return Math.random() < (V.boss ? 0.4 : 0.1) ? rollCoop() : -1; }
const PW0 = { maxB: 1, range: 2, spd: 0, kick: 0, pierce: 0, glove: 0, punch: 0 };
function pwOf(s) { const q = {}; for (const k in PW0) q[k] = s[k] | 0; return q; }
function advSetup(w, p, pw, lv, ez, pws) {   // aventura: o jogador é sempre a vaga 1
  Sim.adv = { w, p, h: 0, ez: ez ? 1 : 0, nl: p === 0 || p === 3 ? 1 : 0, pw: Object.assign({}, PW0, pw || {}), lv: 0, n: V.slots.filter(s => s.k !== '-').length, pws: pws || null, died: 0 }; { const A = Sim.adv; A.lv = clamp(lv | 0 || LV0, 1, LV0); V.adv = { w, p, h: A.h, n: A.n, lv: A.lv }; V.ar = null; }
  simSetupMatch(ADV[w].m, 0, 600, 1, false, false, false, 3, 0); V.advW = w; V.advP = p;
}
function mkBoss(n) { Sim.lvl = V.mode === 3 ? 2 - advEz() : n ? (V.soft ? 0 : V.diff ? 2 : 1) : 1; const h = Math.round((n ? 6 + 3 * n : 8) * [0.7, 1, 1.3][Sim.lvl]); Sim.drops = []; Sim.bq = []; return { x: 6, y: 5, hp: h, mh: h, rg: 0, st: 0, t: -3.5, tx: 6, ty: 5, hit: 0 }; }
function modeStart() {
  const on = V.slots.filter(s => s.k !== '-'); Sim.over = 0; Sim.respT = 0; Sim.sc = V.mode === 3 ? scNew() : null; V.pops = []; V.sc = 0; V.cb = 0; if (V.mode !== 3) { Sim.wv = null; V.wv = 0; } for (const s of V.slots) { s.star = 0; s._rt = 0; s._dw = 0; s.ent = 0; s.lv = V.mode === 3 ? Sim.adv.lv : 0; }
  for (const s of V.slots) { s._pg = 0; s._ph = []; s._hr = 0; } if (V.mode === 1) { V.t = 999; V.pot = { h: -1, t: V.potT || POT_T, n: 2, from: -1, imm: 0, lock: 0, last: -1 }; for (const s of on) s.spd = 2; }
  if (V.mode === 2) { V.t = 360; V.boss = mkBoss(on.length); V.lv = on.length === 1 ? 3 : 0; for (const s of on) { s.maxB = 2; s.range = 3; s.spd = 1; } }
  if (V.mode === 3) { const A = Sim.adv; V.t = advTime(A.w, A.p); V.lv = A.lv; for (const s of on) { const sp0 = s.spd; Object.assign(s, A.pws && A.pws[s.i] || A.pw); s.spd = Math.max(s.spd, sp0); if (A.n > 1) s._invT = Sim.time + 5; } if (ADV[A.w].ph[A.p].robo) { V.boss = mkBoss(A.n > 1 ? A.n : 0); for (const s of on) { s.maxB = Math.max(2, s.maxB); s.range = Math.max(3, s.range); } } }
}
function modeTick(dt) { if (V.mode === 1) potTick(dt); else { if (V.boss) bossTick(dt); monTick(dt); reviveTick(dt); if (V.mode === 3) { for (const s of V.slots) if (s.away && s.k !== '-') s._invT = Math.max(s._invT, Sim.time + 0.5); waveTick(); scTick(); } } }

// ---------- batata quente ----------
const POT_R = 1.02, POT_IMM = 2, POT_LOCK = 0.55, POT_RUN = 0.9;   // alcance da mão, quanto tempo quem passou não pode receber de volta, espera para repassar e embalo de quem acabou de passar
const potNow = () => isSim() ? Sim.time : performance.now() / 1000;
const potHot = (p, i) => p && p.h >= 0 && (p.h === i || (p.from === i && potNow() < p.imm - POT_IMM + POT_RUN)) ? 1 : 0;   // quem passa não freia de repente: guarda o embalo por um instante e consegue fugir
function potTouch(hi, pos, me) {   // quem está ao alcance da mão, o mais perto primeiro
  const p = V.pot; let o = null, bd = POT_R; for (const s of V.slots) { if (s.k === '-' || !s.al || s.i === hi || potNow() < (s._pg || 0)) continue; const q = pos(s), d = Math.abs(q.x - me.x) + Math.abs(q.y - me.y); if (d < bd) { bd = d; o = s; } } return o;
}
function potGive(o) { const p = V.pot, h = V.slots[p.h]; h.md.pass++; p.from = h.i; p.imm = h._pg = Sim.time + POT_IMM; if (p.t < 3) { const e = Math.min(3 - p.t, 4 - (p.ex || 0)); if (e > 0) { p.t += e; p.ex = (p.ex || 0) + e; } } p.lock = Sim.time + POT_LOCK; p.ct = 0; p.h = o.i; o.hot = 1; for (const s of [o, h]) if (s.bot) { s.bot.path = []; s.bot.t = 0; } }
function potHand(i, k) {   // pedido do celular de quem está com ela: na tela dele encostou
  const p = V.pot, s = V.slots[i], o = V.slots[k]; if (V.mode !== 1 || V.ph !== 'play' || V.pz || !p || p.h !== i || !s || !o || i === k || o.k === '-' || !o.al || Sim.time < p.lock - 0.3 || Sim.time < (o._pg || 0) - 0.3 || !(o._ph || []).concat([[0, o.x, o.y]]).some(q => Math.abs(q[1] - s.x) + Math.abs(q[2] - s.y) < 1.7)) return false;   // a tela dele mostra o outro um pouco no passado: vale se encostou em algum ponto do último segundo
  potGive(o); return true;
}
function potTick(dt) {
  const p = V.pot, al = V.slots.filter(s => s.k !== '-' && s.al); if (!p) return;
  if (p.h >= 0 && !V.slots[p.h].al) { p.last = p.h; p.h = -1; p.n = 1.5; }   // quem estava com ela foi atropelado ou saiu
  for (const s of al) { s.hot = potHot(p, s.i); const H = s._ph || (s._ph = []); H.push([Sim.time, s.x, s.y]); while (Sim.time - H[0][0] > 1) H.shift(); }
  if (p.h < 0) { if (al.length < 2) return; p.n -= dt; if (p.n <= 0) { let L = al.filter(s => !s.away && s.i !== p.last); if (!L.length) L = al; const s = L[(Math.random() * L.length) | 0]; p.h = s.i; p.t = V.potT || POT_T; p.from = -1; p.imm = 0; p.ct = 0; p.ex = 0; for (const q of al) q._pg = 0; p.lock = Sim.time + 1.2; } return; }
  const h = V.slots[p.h]; h.md.hold += dt; p.t -= dt;
  if (Sim.time > p.lock) {
    const o = potTouch(p.h, s => s, h);   // celular de convidado: quem decide é a tela dele (chega como pedido). Aqui só vale se o contato durar, para o caso de o pedido se perder
    if (!o) p.ct = 0; else if (h.k === 'h' && h._rm && !h.away) { p.ct = (p.ct || 0) + dt; if (p.ct > 0.35) potGive(o); } else potGive(o);
  }
  if (p.t <= (V.slots[p.h].k === 'h' && V.slots[p.h]._rm && !V.slots[p.h].away ? -0.45 : 0)) {   // (convidado: espera um instante, a passada dele pode estar a caminho) explodiu (o fogo é só enfeite: quem está perto não sofre nada)
    const s = V.slots[p.h], x = clamp(Math.round(s.x), 0, GW - 1), y = clamp(Math.round(s.y), 0, GH - 1), cells = [[x, y]]; for (let d = 0; d < 4; d++) if (inb(x + DX[d], y + DY[d]) && V.grid[idx(x + DX[d], y + DY[d])] === EMPTY) cells.push([x + DX[d], y + DY[d]]);
    V.flames.push({ id: Sim.nextId++, x, y, cells, ttl: 0.6, ice: 4, o: s.i, bt: 0 }); s.md.pop++; s.shield = 0; s.hot = 0; killSlot(s, p.from); p.last = s.i; p.h = -1; p.n = 2.5;
  }
}
function botPotato(s) {
  const b = s.bot, cx = Math.round(s.x), cy = Math.round(s.y), c0 = idx(cx, cy), p = V.pot, sp = speedOf(s), D = dangerMap(null, s.i), R = bfs(cx, cy, D, sp, 0.25); b.path = []; b.goal = -1; if (!p) return;
  if (V.soft && Math.random() < 0.2) { b.t += 0.35; return; }
  if (p.h === s.i) {   // está com ela: corre atrás de quem estiver mais perto
    let best = -1, bd = 1e9; for (const o of V.slots) if (o.al && o.i !== s.i && !(Sim.time < (o._pg || 0))) { const c = cellOf(o), k = R.dist[c]; if (k >= 0 && k + Math.random() * 1.5 < bd) { bd = k; best = c; } }
    if (best >= 0) { b.path = pathFrom(R, c0, best).slice(0, 4); b.goal = best; if (!b.path.length) { const o = V.slots.find(q => q.al && q.i !== s.i && cellOf(q) === c0); if (o) b.path = [[clamp(Math.round(o.x + Math.sign(o.x - s.x) * 0.4), 0, GW - 1), clamp(Math.round(o.y + Math.sign(o.y - s.y) * 0.4), 0, GH - 1)]]; } return; }
  }
  const h = p.h >= 0 ? V.slots[p.h] : null, H = h ? bfs(Math.round(h.x), Math.round(h.y), new Float32Array(N).fill(Infinity), speedOf(h), 0) : null, near = h && h.i !== s.i ? H.dist[c0] : 99;
  if (h && h.i !== s.i && near > (V.diff ? 6 : 4) && D[c0] === Infinity) return;   // longe do perigo: fica quieto
  let best = c0, bv = -1e9; for (let c = 0; c < N; c++) { const k = R.dist[c]; if (k < 0 || k > 9 || D[c] < Infinity) continue; let v = -k * 0.35 + Math.random() * (V.soft ? 4 : V.diff ? 1.5 : 3); if (H) { const q = H.dist[c]; if (q >= 0) { v += Math.min(q, 12); if (q <= k) v -= 12; } let e = 0; for (let d = 0; d < 4; d++) if (!solidCell(c % GW + DX[d], ((c / GW) | 0) + DY[d])) e++; v += e * 0.7; } if (v > bv) { bv = v; best = c; } }
  b.goal = best; if (best !== c0) b.path = pathFrom(R, c0, best);
}

// ---------- chefão ----------
const bossAdj = (x, y) => { const b = V.boss, dx = Math.abs(x - b.x), dy = Math.abs(y - b.y); return (dx === 2 && dy <= 1) || (dy === 2 && dx <= 1); };
function bossBlast(cells, o) {
  const b = V.boss; if (!b || b.st !== 8 || b.hp <= 0 || !cells.some(c => bossAdj(c[0], c[1]))) return;
  b.hp--; b.hit = (b.hit | 0) + 1; if (o >= 0 && V.slots[o]) V.slots[o].md.dmg++;
  const rg = b.hp <= b.mh / 3 ? 2 : b.hp <= b.mh * 2 / 3 ? 1 : 0;
  if (b.hp <= 0) { bossSt(10); V.mons.length = 0; V.flames = V.flames.filter(f => f.ice !== 3); Sim.drops = []; } else if (rg > b.rg) { b.rg = rg; Sim.bq = []; bossSt(9); }
}
function bossSt(n) { V.boss.st = n; V.boss.t = 0; }
function warn(x, y, cells, ttl, bt) { V.flames.push({ id: Sim.nextId++, x, y, cells, ttl, ice: 3, o: -1, bt }); }
function bossBurn(cells) { for (const [x, y] of cells) { const c = idx(x, y); if (V.grid[c] === BLOCK) burnBlock(c); for (const b of V.bombs) if (!b.fly && Math.round(b.x) === x && Math.round(b.y) === y && b.fuse > 0.08) b.fuse = 0.08; } }
function bossPrey() { const L = V.slots.filter(s => s.al); return L.length ? L[(Math.random() * L.length) | 0] : null; }
function bossFuga(C, u) {   // todo mundo que está na mira tem para onde correr a tempo? (sem isso, um canto fechado por caixas era morte certa)
  const K = new Set(C.map(c => idx(c[0], c[1]))); for (const s of V.slots) { if (!s.al || !K.has(cellOf(s))) continue; const mx = Math.floor(speedOf(s) * (u - 0.5)), P = new Int16Array(N).fill(-1), Q = [cellOf(s)]; P[Q[0]] = 0; let ok = 0; for (let h = 0; h < Q.length && !ok; h++) { const c = Q[h]; if (!K.has(c)) { ok = 1; break; } if (P[c] >= mx) continue; for (let d = 0; d < 4; d++) { const x = c % GW + DX[d], y = ((c / GW) | 0) + DY[d]; if (!inb(x, y)) continue; const n = idx(x, y); if (P[n] >= 0 || V.grid[n] !== EMPTY || bombAtCell(x, y)) continue; P[n] = P[c] + 1; Q.push(n); } } if (!ok) return false; }
  return true;
}
function bossMira() { const C = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (V.grid[idx(V.boss.tx + i, V.boss.ty + j)] !== PILLAR) C.push([V.boss.tx + i, V.boss.ty + j]); return C; }
function bossJump() { const b = V.boss, s = bossPrey(); let x = 6, y = 1; if (s) { x = clamp(Math.round(s.x), 1, GW - 2); y = clamp(Math.round(s.y), 1, GH - 2); } b.tx = x; b.ty = y; b.d = [1.7, 1.5, 1.35][b.rg] + [0.3, 0, 0][Sim.lvl]; let C = bossMira(); for (let k = 0; k < 12 && !bossFuga(C, b.d); k++) { b.tx = 1 + ((Math.random() * (GW - 2)) | 0); b.ty = 1 + ((Math.random() * (GH - 2)) | 0); C = bossMira(); } if (!bossFuga(C, b.d)) C = []; Sim.stomp = C; if (C.length) warn(b.tx, b.ty, C, b.d, 11); bossSt(2); }
function bossTick(dt) {
  const b = V.boss, rg = b.rg; b.t += dt;
  for (let i = Sim.drops.length - 1; i >= 0; i--) { const q = Sim.drops[i]; if (Sim.time < q.t) continue; Sim.drops.splice(i, 1);
    if (q.k === 'L') { bossBurn(q.c); V.flames.push({ id: Sim.nextId++, x: q.c[0][0], y: q.c[0][1], cells: q.c, ttl: 0.5, ice: 2, o: -1 }); continue; }
    const C = blastCells(q.x, q.y, 1, 0, true); V.flames.push({ id: Sim.nextId++, x: q.x, y: q.y, cells: C, ttl: 0.5, o: -1, bt: 6 }); }
  if (b.st === 0 && b.t > [1.9, 1.4, 1.0][rg]) {
    if (!Sim.bq.length) { const A = rg ? ['p', 'c', 'l'] : ['p', 'c']; A.sort(() => Math.random() - 0.5); A.splice(1, 0, 'r'); A.push('o'); Sim.bq = A; }
    const a = Sim.bq.shift();
    if (a === 'p') { Sim.jumps = rg === 2 ? 2 : 1; bossSt(1); }
    else if (a === 'c') {
      const n = [4, 6, 8][rg] + (V.slots.filter(s => s.al).length >> 1), T = [], busy = new Set(); for (const s of V.slots) if (s.al) T.push([clamp(Math.round(s.x), 0, GW - 1), clamp(Math.round(s.y), 0, GH - 1)]);
      for (let k = 0; T.length < n && k < 90; k++) { const x = (Math.random() * GW) | 0, y = (Math.random() * GH) | 0; if (V.grid[idx(x, y)] === EMPTY && !T.some(q => Math.abs(q[0] - x) + Math.abs(q[1] - y) < 3)) T.push([x, y]); }
      for (let k = 0; k < 8 && !bossFuga(T.slice(0, n).flatMap(q => blastCells(q[0], q[1], 1, 0, false)), 1.7); k++) T.splice((Math.random() * T.length) | 0, 1);
      T.slice(0, n).forEach((q, k) => { const u = 1.7 + k * 0.14, C = blastCells(q[0], q[1], 1, 0, false).filter(c => !busy.has(idx(c[0], c[1]))); for (const c of C) busy.add(idx(c[0], c[1])); warn(q[0], q[1], C.length ? C : [q], u, 10); Sim.drops.push({ t: Sim.time + u, x: q[0], y: q[1] }); }); b.d = 1.9 + n * 0.14; bossSt(5);
    } else if (a === 'l') {
      const s = bossPrey(), L = []; let hz = Math.random() < 0.5; if (s) for (let k = 0; k <= (rg === 2 ? 1 : 0); k++, hz = !hz) { const C = [], y = clamp(Math.round(s.y), 0, GH - 1), x = clamp(Math.round(s.x), 0, GW - 1); for (let q = 0; q < (hz ? GW : GH); q++) { const c = hz ? [q, y] : [x, q]; if (V.grid[idx(c[0], c[1])] !== PILLAR) C.push(c); } L.push(C); }
      for (const C of L) { warn(C[0][0], C[0][1], C, 1.6, 12); Sim.drops.push({ t: Sim.time + 1.6, k: 'L', c: C }); } b.d = 2.2; bossSt(6);
    } else if (a === 'r') { let n = Math.min(rg ? 2 : 1, [2, 3, 4][rg] - V.mons.length); const E = []; for (let y = 3; y <= 7; y++) for (let x = 4; x <= 8; x++) if (bossAdj(x, y) && V.grid[idx(x, y)] === EMPTY && !heroAt(x, y) && !bombAtCell(x, y)) E.push([x, y]); E.sort(() => Math.random() - 0.5); while (n-- > 0 && E.length) { const e = E.pop(), m = mkMon(7, e[0], e[1], 0); m.inv = Sim.time + 0.8; m.tm = 0.9; m.st = 1; V.mons.push(m); } b.d = 0.4; bossSt(7); }
    else { b.d = [5.6, 5.2, 4.8][rg]; bossSt(8); }
  }
  else if (b.st === 1 && b.t > 0.55) bossJump();
  else if (b.st === 2 && b.t >= b.d) { bossBurn(Sim.stomp); for (const s of V.slots) if (s.al && Sim.stomp.some(c => c[0] === Math.round(s.x) && c[1] === Math.round(s.y))) hurtSlot(s, -1); for (const m of V.mons.slice()) if (Sim.stomp.some(c => c[0] === Math.round(m.x) && c[1] === Math.round(m.y))) monHit(m, -1); bossSt(3); }
  else if (b.st === 3 && b.t > 0.8) { if (--Sim.jumps > 0) bossJump(); else bossSt(4); }
  else if (b.st === 4 && b.t > 0.7) bossSt(0);
  else if ((b.st === 5 || b.st === 6 || b.st === 7 || b.st === 8) && b.t > b.d) bossSt(0);
  else if (b.st === 9 && b.t > 1.8) bossSt(0);
}
function standUp(s, x, y, inv) { s.al = 1; s.dn = 0; s.x = x; s.y = y; s.m = 0; s.d = 0; s._nc = null; s._pc = -1; s._stunT = 0; s.stun = 0; s._invT = Sim.time + inv; s.inv = 1; s._gl = null; s.sw = 0; s.pq = (s.pq | 0) + 1; s.px = x; s.py = y; }
function reviveTick(dt) {
  if (V.mode === 2 && !V.lv) {
    for (const s of V.slots) if (s.k !== '-' && !s.al) {
      const x = clamp(Math.round(s.x), 0, GW - 1), y = clamp(Math.round(s.y), 0, GH - 1); let h = null; for (const o of V.slots) if (o.al && Math.abs(o.x - s.x) + Math.abs(o.y - s.y) < 1.25) h = o;
      if (!(s.dn > 0)) s.dn = 0.01; s.dn = h ? s.dn + dt / REVIVE_T : Math.max(0.01, s.dn - dt / 9);
      if (s.dn >= 1) { h.md.rev++; let q = [x, y]; if (V.grid[idx(x, y)] !== EMPTY || bombAtCell(x, y)) q = [clamp(Math.round(h.x), 0, GW - 1), clamp(Math.round(h.y), 0, GH - 1)]; standUp(s, q[0], q[1], 2.5); }
    }
    return;
  }
  if (V.mode === 3 && advN() > 1) return reviveTeam(dt);
  const s = V.slots.find(q => q.k !== '-'); if (!s || s.al || V.lv <= 0) return;
  if (!Sim.respT) { Sim.respT = Sim.time + 1.9; V.lv--; Sim.adv.died = 1; }
  if (V.lv > 0 && Sim.time >= Sim.respT) {
    let best = [0, 0], bv = -1; for (const q of [[0, 0], [12, 0], [0, 10], [12, 10]]) { if (V.grid[idx(q[0], q[1])] !== EMPTY || Sim.flameGrid[idx(q[0], q[1])]) continue; let v = 99; for (const m of V.mons) v = Math.min(v, Math.abs(m.x - q[0]) + Math.abs(m.y - q[1])); if (q[0] + q[1] === 0) v += 1.5; let o = 0; for (let d = 0; d < 4; d++) if (!solidCell(q[0] + DX[d], q[1] + DY[d])) o++; if (!o) v -= 20; if (v > bv) { bv = v; best = q; } }
    openPocket(best[0], best[1]); standUp(s, best[0], best[1], V.mode === 3 ? 4 : 3); Sim.respT = 0; if (V.mode === 3 && V.t < 45) V.t = 45;
  }
}
// missão em equipe: cada um tem as suas vidas. Quem cai gasta uma e volta; sem vidas, assiste até a próxima fase
function openPocket(x, y) { for (let d = 0; d < 4; d++) for (let k = 1; k <= 2; k++) { const a = x + DX[d] * k, b = y + DY[d] * k; if (!inb(a, b)) break; const c = idx(a, b); if (V.grid[c] === PILLAR || V.grid[c] === SOLID) break; if (V.grid[c] === BLOCK && !(V.door && V.door.c === c)) { if (Sim.loot && Sim.loot.has(c)) break; V.grid[c] = EMPTY; } } }   // volta sempre com espaço para fugir da própria bomba
// coração: só quem está com menos de 5 vidas pega, para sobrar para quem precisa
const lvFull = s => (advN() > 1 ? s.lv : V.lv) >= Sim.adv.lv;
function reviveTeam() {
  for (const s of V.slots) {
    if (s.k === '-' || s.ent) continue; if (s.al) { s._rt = 0; s._dw = 0; continue; }
    if (!s._dw) { s._dw = 1; Sim.adv.died = 1; s.lv = Math.max(0, s.lv - 1); if (s.lv > 0) s._rt = Sim.time + 2.2; }
    if (!s._rt || Sim.time < s._rt) continue;
    let best = null, bv = -99; for (const q of SPAWNS) { if (V.grid[idx(q[0], q[1])] !== EMPTY || Sim.flameGrid[idx(q[0], q[1])] || bombAtCell(q[0], q[1])) continue; let v = 9; for (const m of V.mons) v = Math.min(v, Math.abs(m.x - q[0]) + Math.abs(m.y - q[1])); let o = 0; for (let d = 0; d < 4; d++) if (!solidCell(q[0] + DX[d], q[1] + DY[d])) o++; if (!o) v -= 20; if (v > bv) { bv = v; best = q; } }
    if (best) { openPocket(best[0], best[1]); standUp(s, best[0], best[1], 4); s._rt = 0; if (V.t < 45) V.t = 45; }
  }
  const me = myIdx(); V.lv = me >= 0 ? V.slots[me].lv : Math.max(...V.slots.map(s => s.lv | 0));
}
// em equipe a fase só termina quando todos os que ainda estão no jogo entram na porta
function teamEnd(dt, on) {
  const D = V.door, here = on.filter(s => !s.away), act = here.length ? here : on;
  if (D && D.on && D.open) for (const s of on) if (s.al && Math.abs(s.x - D.x) + Math.abs(s.y - D.y) < 0.4) { s.ent = 1; s.al = 0; s.m = 0; s.star = 0; D.by = s.i; }
  if (V.t <= 0) { for (const s of on) if (s.al) { s.shield = 0; s._invT = 0; killSlot(s, -1); } V.t = 90; Sim.lastMon = 99; }
  const left = act.filter(s => !s.ent && (s.al || s.lv > (s._dw ? 0 : 1))), inn = on.some(s => s.ent);
  if (inn && !left.length) return coopEnd(1);
  if (!inn && !left.length) { Sim.endT += dt; if (Sim.endT > 1.2) coopEnd(2); } else Sim.endT = 0;
}
function modeEnd(dt) {
  const on = V.slots.filter(s => s.k !== '-'), al = on.filter(s => s.al);
  if (V.mode === 1) { if (al.length <= 1) { Sim.endT += dt; if (Sim.endT > 0.25) { if (V.pot) V.pot.h = -1; endRound(al[0] || null); } } else Sim.endT = 0; return; }
  if (V.boss && V.boss.st === 10) { if (V.boss.t > 3.2) coopEnd(1); return; }
  if (V.door) {
    const D = V.door; doorFire(); if (!V.mons.length && !(Sim.wv && Sim.wv.length) && !D.open) { D.open = 1; D.at = Sim.time; }
    if (D.open && !D.on && Sim.time - D.at > 9) D.hint = 1;   // não achou a porta: a caixa certa começa a brilhar
    if (D.on && D.open && advN() < 2) { const h = al.find(s => Math.abs(s.x - D.x) + Math.abs(s.y - D.y) < 0.35); if (h) { D.by = h.i; return coopEnd(1); } }
  }
  if (V.mode === 3 && advN() > 1) return teamEnd(dt, on);
  if (V.t <= 0) { if (V.mode === 2) return coopEnd(2); if (al.length) { al[0].shield = 0; al[0]._invT = 0; killSlot(al[0], -1); V.t = advTime(Sim.adv.w, Sim.adv.p); Sim.lastMon = 99; } }
  if (V.mode === 2 && !V.lv && on.length > 1 ? !al.length : !al.length && V.lv <= 0) { Sim.endT += dt; if (Sim.endT > 1.2) coopEnd(2); } else Sim.endT = 0;
}
function coopEnd(res) { if (Sim.over) return; Sim.over = 1; V.res = res; V.win = -1; V.mwin = -2; V.ph = 'rend'; Sim.phT = V.mode === 3 ? (res === 1 ? 0.95 : 1.9) : res === 1 ? 4.5 : 3.5; V.flames = V.flames.filter(f => f.ice !== 3); if (V.mode === 3) { V.ar = advScore(); Sim.adv.nx = V.slots.map(s => s.k === '-' ? null : pwOf(s)); } if (V.mode === 2) V.med = medals(); }

// ---------- medalhas ----------
const MEDALS = {
  car: { t: 'Ímã de caminhão', d: n => n > 1 ? `Atropelado ${n} vezes` : 'Foi atropelado' }, self: { t: 'Se explodiu sozinho', d: n => n > 1 ? `${n} vezes na própria bomba` : 'Caiu na própria bomba' },
  ven: { t: 'Rei da vingança', d: () => 'Deu o troco em quem o eliminou' }, near: { t: 'Por um triz', d: n => `${n} escapadas em cima da hora` }, kl: { t: 'Carrasco', d: n => `${n} eliminações` },
  blk: { t: 'Demolidor', d: n => `${n} caixas quebradas` }, it: { t: 'Guloso', d: n => `Pegou ${n} itens` }, first: { t: 'Primeiro a cair', d: n => n > 1 ? `Abriu a fila ${n} vezes` : 'Abriu a fila' },
  many: { t: 'Dedo nervoso', d: n => `${n} bombas` }, few: { t: 'Fugiu a partida toda', d: n => n ? `Só ${n} bomba${n > 1 ? 's' : ''}` : 'Nenhuma bomba' }, tour: { t: 'Turista', d: () => 'Veio só passear' },
  pop: { t: 'Batata assada', d: n => n > 1 ? `Explodiu ${n} vezes` : 'Explodiu com ela na mão' }, pass: { t: 'Entregador', d: n => `Passou a batata ${n} vezes` }, hold: { t: 'Apegado à batata', d: n => `${n} s com ela na mão` }, soap: { t: 'Sabonete', d: n => n ? `Só ${n} s com ela na mão` : 'Nem encostou na batata' },
  rev: { t: 'Anjo da guarda', d: n => n > 1 ? `Levantou ${n} amigos` : 'Levantou um amigo' }, dmg: { t: 'Marreteiro', d: n => `${n} pancada${n > 1 ? 's' : ''} no robô` }, down: { t: 'Tapete do robô', d: n => `Caiu ${n} vez${n > 1 ? 'es' : ''}` }, bug: { t: 'Ferro-velho', d: n => `${n} robozinho${n > 1 ? 's' : ''}` },
};
function medals() {
  const on = V.slots.filter(s => s.k !== '-'), out = [], got = new Set();
  const give = (id, val, min, low) => { let L = on.map(s => [s, val(s)]); if (!low && !L.some(q => q[1] >= min)) return; const v = low ? Math.min(...L.map(q => q[1])) : Math.max(...L.map(q => q[1])); L = L.filter(q => q[1] === v && !got.has(q[0].i)); if (!L.length || (low && on.length < 2)) return; const s = L[(Math.random() * L.length) | 0][0]; got.add(s.i); out.push([s.i, id, Math.round(v)]); };
  const M = k => s => s.md[k];
  if (V.mode === 1) { give('car', M('run'), 1); give('pass', M('pass'), 2); give('pop', M('pop'), 1); give('soap', M('hold'), 0, 1); give('hold', M('hold'), 5); }
  else if (V.mode === 2) { give('rev', M('rev'), 1); give('dmg', M('dmg'), 1); give('bug', M('bug'), 2); give('down', M('down'), 2); give('self', M('self'), 1); give('blk', M('blk'), 5); give('it', M('it'), 3); }
  else {
    // as mais raras primeiro; quem já ganhou uma deixa as outras para o resto da família
    give('car', M('run'), 1); give('ven', M('ven'), 1); give('self', M('self'), 1); give('near', M('near'), 3); give('kl', s => s.kl, 2); give('first', M('first'), 2); give('blk', M('blk'), 8); give('it', M('it'), 5); give('many', s => s.st[0], 8); give('few', s => s.st[0], 0, 1); give('first', M('first'), 1);
  }
  for (const s of on) if (!got.has(s.i)) out.push([s.i, 'tour', 0]);
  return out;
}
