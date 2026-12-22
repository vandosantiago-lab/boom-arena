// Simulador sem tela: milhares de partidas só de bots, com regras que nunca podem ser quebradas, e as medidas de equilíbrio e ritmo.
// node dev/test/simtest.mjs [partidas=1500] [semente=1]   (BOOM_SRC=<pasta src> testa outra cópia das fontes)
// Os testes isolados de cada poder, item e combinação ficam em dev/test/simcasos.mjs.
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { load, setup, DT } from './simlib.mjs';

function play(S, o, R) {
  const { V, Sim, LOG, idx, clamp, GW, GH, N, EMPTY, PILLAR, SOLID, CHARS } = S, dead = () => o.chs.length - V.slots.filter(s => s.k !== '-' && s.al).length;
  const bad = (k, m) => { (R.bad[k] = R.bad[k] || { n: 0, ex: [] }).n++; if (R.bad[k].ex.length < 4) R.bad[k].ex.push(m + ' | ' + JSON.stringify(o) + ' rodada ' + V.rnd + ' el=' + V.el.toFixed(2)); };
  S.seed(o.seed); setup(S, o); LOG.deaths.length = 0;
  const limit = (o.time || 120);
  let rnd = 0, born = new Map(), wb = null, still = null, meet = -1, first = -1, seen = new Map(), g = 0, dStart = 0, over = false, lastDeath = 0, pos0 = [];
  const DR = R.diff[o.diff];
  for (; V.ph !== 'mend'; g++) {
    if (g > 60 * (limit + 12) * V.wn * 5) { bad('partida nao termina', V.ph); break; }
    const prePh = V.ph; S.simTick(DT);
    if (V.rnd !== rnd) { rnd = V.rnd; born = new Map(); still = V.slots.map(() => ({ x: 0, y: 0, t: 0 })); pos0 = V.slots.map(s => s.k === '-' ? -1 : S.SPAWNS.findIndex(q => q[0] === Math.round(s.x) && q[1] === Math.round(s.y))); meet = first = -1; wb = V.slots.map(s => s.w); dStart = LOG.deaths.length; over = false; LOG.boom.clear(); LOG.eaten.clear(); }
    const on = V.slots.filter(s => s.k !== '-'), al = on.filter(s => s.al);
    for (const v of [V.t, V.el, V.sh]) if (!Number.isFinite(v)) bad('NaN', 'relogio');
    for (const s of al) {
      if (![s.x, s.y, s.cd, s.maxB, s.range, s.spd].every(Number.isFinite)) { bad('NaN', 'jogador ' + CHARS[s.ch].name); continue; }
      if (s.x < 0 || s.y < 0 || s.x > GW - 1 || s.y > GH - 1) { bad('fora da arena', CHARS[s.ch].name + ' ' + s.x + ',' + s.y); continue; }
      const c = idx(Math.round(s.x), Math.round(s.y));
      if (V.ph === 'play' && V.grid[c] !== EMPTY) bad('dentro de parede', CHARS[s.ch].name + ' em ' + s.x.toFixed(2) + ',' + s.y.toFixed(2) + ' casa=' + V.grid[c]);
      if (V.ph !== 'play') continue;
      const q = still[s.i]; if (Math.abs(s.x - q.x) + Math.abs(s.y - q.y) > 0.02) { q.x = s.x; q.y = s.y; q.t = V.el; }
      // no miolo final, com sete casas abertas, esperar o outro errar é jogo
      if (s.k === 'b' && V.sh < N - 9 && V.el - q.t > 12) { DR.idle += DT; if (V.el - q.t > 25) { q.t = V.el; bad('parado 25 s', CHARS[s.ch].name + ' em ' + s.x + ',' + s.y + ' meta=' + s.bot.goal); } }
    }
    if (V.ph === 'play') {
      const cells = new Set(); for (const b of V.bombs) {
        if (![b.x, b.y, b.fuse].every(Number.isFinite)) bad('NaN', 'bomba ' + b.type);
        if (!born.has(b.id)) born.set(b.id, { t: V.el, type: b.type, o: b.o }); else if (V.el - born.get(b.id).t > 14) { bad('bomba nao explode', 'tipo ' + b.type); born.get(b.id).t = 1e9; }
        if (b.x < -0.01 || b.y < -0.01 || b.x > GW - 0.99 || b.y > GH - 0.99) bad('bomba fora', 'tipo ' + b.type + ' ' + b.x + ',' + b.y);
      }
      const ids = new Set(V.bombs.map(b => b.id));
      for (const [id, q] of born) if (!ids.has(id)) { if (!LOG.boom.has(id) && !LOG.eaten.has(id)) bad('bomba sumiu', 'tipo ' + q.type); born.delete(id); }
      for (const p of V.pus) { const c = idx(p.x, p.y); if (V.grid[c] !== EMPTY) bad('item preso', 'tipo ' + p.type + ' casa=' + V.grid[c]); if (cells.has(c) && p.type !== 13) bad('item empilhado', 'tipo ' + p.type); cells.add(c); }
      if (g % 6 === 0) {
        if (meet < 0) for (const a of al) for (const b of al) if (a.i < b.i && S.teamOf(a.i) !== S.teamOf(b.i) && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 3) meet = V.el;
      }
    }
    if (first < 0 && LOG.deaths.length > dStart) first = LOG.deaths[dStart].t;
    if (V.ph === 'rend' && !over) {
      over = true; R.rounds++; DR.rounds++; DR.len.push(V.el); if (meet >= 0) DR.meet.push(meet); if (first >= 0) DR.first.push(first);
      if (V.el > limit + 0.5) bad('rodada passou do tempo', V.el);
      const sides = new Set(al.map(s => S.teamOf(s.i)));
      if (V.win < 0) { DR.draws++; if (V.t <= 0) DR.timeout++; if (sides.size === 1) bad('empate com um lado so vivo', V.t); }
      else { if (sides.size !== 1 || !sides.has(S.teamOf(V.win))) bad('vencedor errado', V.win + ' vivos=' + al.map(s => s.i)); }
      for (const s of on) { const inc = s.w - wb[s.i], exp = V.win >= 0 && S.teamOf(s.i) === S.teamOf(V.win) ? 1 : 0; if (inc !== exp) bad('contagem de rodadas', s.i + ' +' + inc); }
      const ds = LOG.deaths.slice(dStart); if (ds.length !== on.length - al.length) bad('mortes nao batem', ds.length + ' x ' + (on.length - al.length));
      for (const d of ds) { DR.deaths++; DR.how[d.how === 'fogo' ? d.by === d.v ? 'a propria bomba' : S.teamOf(d.by) === S.teamOf(d.v) ? 'colega de time' : 'adversario' : d.how] = (DR.how[d.how === 'fogo' ? d.by === d.v ? 'a propria bomba' : S.teamOf(d.by) === S.teamOf(d.v) ? 'colega de time' : 'adversario' : d.how] | 0) + 1; if (d.how === 'fogo' && d.by === d.v) DR.self[CHARS[d.ch].name + '/' + d.bt] = (DR.self[CHARS[d.ch].name + '/' + d.bt] | 0) + 1; }
      let prev = 0, gap = 0; for (const d of ds) { gap = Math.max(gap, d.t - prev); prev = d.t; } DR.gap.push(gap); DR.tail.push(V.el > S.SHRINK_AT ? 1 : 0);
      if (!o.tms) for (const s of on) { const h = DR.hero[s.ch]; h.n++; h.exp += 1 / on.length; h.v += (1 / on.length) * (1 - 1 / on.length); if (V.win === s.i) h.w++; { const Q = R.pos[pos0[s.i]], m = R.map[V.map]; if (Q && on.length === 6) { Q.n++; if (V.win === s.i) Q.w++; } m[s.ch].n += 1 / on.length; if (V.win === s.i) m[s.ch].w++; } const D = ds.find(d => d.v === s.i); h.life += D ? D.t / V.el : 1; h.k += ds.filter(d => d.by === s.i && d.v !== s.i).length; h.s += D && D.by === s.i ? 1 : 0; }
    }
  }
  if (V.mwin >= 0) { const top = Math.max(...V.slots.filter(s => s.k !== '-').map(s => s.w)); if (V.slots[V.mwin].w !== top) bad('campeao errado', V.mwin); }
  R.matches++;
}
const newR = n => ({ pos: Array.from({ length: 6 }, () => ({ n: 0, w: 0 })), map: Object.fromEntries([0, 1, 3, 5, 6, 7].map(m => [m, Array.from({ length: n }, () => ({ n: 0, w: 0 }))])), matches: 0, rounds: 0, bad: {}, diff: [0, 1, 2].map(() => ({ rounds: 0, len: [], meet: [], first: [], gap: [], tail: [], draws: 0, timeout: 0, deaths: 0, idle: 0, how: {}, self: {}, hero: Array.from({ length: n }, () => ({ n: 0, w: 0, exp: 0, v: 0, life: 0, k: 0, s: 0 })) })) });
const add = (a, b) => { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else if (Array.isArray(b[k]) && (typeof b[k][0] !== 'object')) a[k] = (a[k] || []).concat(b[k]); else { if (!a[k]) a[k] = Array.isArray(b[k]) ? [] : {}; add(a[k], b[k]); } return a; };

if (!isMainThread) {
  const { from, to, seed, mode, abil } = workerData, S = load(seed), R = newR(S.NCH); if (process.env.BOOM_SEM) S.CHARS[+process.env.BOOM_SEM].k = 99;   // BOOM_SEM=<herói>: mede quanto vale não ter poder
  for (let m = from; m < to; m++) {
    S.seed(seed * 1e6 + m); const rnd = S.rnd, n = mode === 'eq' ? 6 : 2 + m % 5, pool = [...Array(S.NCH).keys()].sort(() => rnd() - 0.5), teams = mode !== 'eq' && m % 4 === 3;
    const o = { seed: seed * 7919 + m, chs: pool.slice(0, n), map: process.env.BOOM_MAP ? +process.env.BOOM_MAP : [0, 1, 3, 5, 6, 7][(m / 3 | 0) % 6], diff: mode === 'eq' ? 1 + m % 2 : m % 3, time: mode === 'eq' ? 120 : [120, 120, 60, 180, 300][(m / 7 | 0) % 5], wins: 2, shuf: 1 };
    if (teams) { o.tms = o.chs.map((_, i) => i & 1); if (n > 3 && rnd() < 0.3) o.tms[1] = 0; }
    play(S, o, R);
  }
  R.abil = S.LOG.abil; parentPort.postMessage(R);
} else {
  const total = +process.argv[2] || 1500, seed = +process.argv[3] || 1, mode = process.argv[4] || 'tudo', W = +process.env.BOOM_W || 5, t0 = Date.now();
  const rs = await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { from: total * i / W | 0, to: total * (i + 1) / W | 0, seed, mode } }).on('message', ok).on('error', no))));
  const R = rs.reduce((a, b) => add(a, b), {}), S = load(1), q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, b.length * p | 0)].toFixed(0) : '-'; }, pc = (a, b) => (100 * a / Math.max(1, b)).toFixed(1) + '%';
  console.log(`${R.matches} partidas, ${R.rounds} rodadas em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  ['Fácil', 'Normal', 'Difícil'].forEach((nm, d) => {
    const D = R.diff[d]; console.log(`\n${nm}: ${D.rounds} rodadas | duração mediana ${q(D.len, .5)} s (10% ${q(D.len, .1)}, 90% ${q(D.len, .9)}) | encontro ${q(D.meet, .5)} s | 1ª eliminação ${q(D.first, .5)} s | maior intervalo sem eliminação ${q(D.gap, .5)} s | chegou ao encolhimento ${pc(D.tail.reduce((a, b) => a + b, 0), D.rounds)} | empates ${pc(D.draws, D.rounds)} (tempo ${pc(D.timeout, D.rounds)}) | bot parado ${(D.idle / D.rounds).toFixed(2)} s/rodada`);
    console.log('  mortes: ' + Object.entries(D.how).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pc(v, D.deaths)).join(', '));
    console.log('  suicídio por herói/tipo: ' + Object.entries(D.self).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + ' ' + v).join(', '));
    console.log('  herói        vitórias/esperado   z    sobrev  abates/rod  suic/rod');
    { const tw = D.hero.reduce((a, h) => a + h.w, 0), te = D.hero.reduce((a, h) => a + h.exp, 0); for (const h of D.hero) h.exp *= tw / te; }   // empates não contam contra ninguém
    D.hero.map((h, i) => ({ h, i })).sort((a, b) => b.h.w / b.h.exp - a.h.w / a.h.exp).forEach(({ h, i }) => console.log('  ' + S.CHARS[i].name.padEnd(12) + (h.w / h.exp).toFixed(2).padStart(8) + ('(' + h.n + ')').padStart(9) + ((h.w - h.exp) / Math.sqrt(h.v)).toFixed(1).padStart(8) + (h.life / h.n).toFixed(2).padStart(8) + (h.k / h.n).toFixed(2).padStart(9) + (h.s / h.n).toFixed(3).padStart(10)));
  });
  { const seat = {}; R.diff.forEach(D => D.hero.forEach((h, i) => { const k = S.CHARS[i].name; seat[k] = (seat[k] || 0) + h.n; })); console.log('\npoder por jogador e rodada: ' + S.CHARS.map(c => c.name + ' ' + ((R.abil[c.name] || 0) / Math.max(1, seat[c.name] || 0)).toFixed(2)).join(', ') + '  (com times, os usos contam e os jogadores não)'); }
  console.log('vitórias por posição inicial (6 jogadores, 1,00 = justo): ' + R.pos.map((q, i) => S.SPAWNS[i] + ' ' + (q.w / Math.max(1, q.n) / (R.pos.reduce((a, z) => a + z.w, 0) / Math.max(1, R.pos.reduce((a, z) => a + z.n, 0)))).toFixed(2)).join(' | '));
  console.log('vitórias/esperado por mapa:'); for (const m in R.map) { const L = R.map[m], t = L.reduce((a, q) => a + q.w, 0) / Math.max(1e-9, L.reduce((a, q) => a + q.n, 0)); console.log('  ' + S.MAPS[m].padEnd(15) + L.map((q, i) => S.CHARS[i].name.slice(0, 6) + ' ' + (q.w / Math.max(1e-9, q.n * t)).toFixed(2)).join('  ')); }
  const bads = Object.entries(R.bad); if (bads.length) { console.log('\nREGRAS QUEBRADAS'); for (const [k, v] of bads) { console.log(`- ${k}: ${v.n}`); v.ex.forEach(e => console.log('    ' + e)); } process.exitCode = 1; } else console.log('\nNenhuma regra quebrada.');
}
