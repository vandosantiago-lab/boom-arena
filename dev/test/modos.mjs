// Modos novos sem tela: aventura (24 fases jogadas por um robô de teste), chefão, batata quente, medalhas e casos isolados.
// node dev/test/modos.mjs [partidas por fase=6]
import { load, DT } from './simlib.mjs';
const S = load(1), { V, Sim, GW, GH, N, idx, clamp, EMPTY, BLOCK, PILLAR, SOLID, ADV, MON } = S, NP = +process.argv[2] || 6, HD = +process.argv[3] || 0, NJ = +process.argv[4] || 1;
let bad = 0; const fail = (m) => { bad++; if (bad < 30) console.log('  FALHOU ' + m); }, ok = (c, m) => { if (!c) fail(m); else console.log('  ok ' + m); };
const slots = (n, k) => V.slots.forEach(s => { s.k = s.i < n ? k[s.i] || k[0] : '-'; s.ch = (s.i * 5 + 1) % S.CHARS.length; s.nm = 'J' + s.i; s.away = 0; s.peer = null; });
function sane(tag) {
  for (const m of V.mons) { if (![m.x, m.y].every(Number.isFinite) || m.x < -0.01 || m.y < -0.01 || m.x > GW - 0.99 || m.y > GH - 0.99) return fail(tag + ' bicho fora da arena ' + m.t); const g = V.grid[idx(Math.round(m.x), Math.round(m.y))]; if (m.t !== 2 && m.t !== 8 && (g === PILLAR || g === SOLID || g === BLOCK)) return fail(tag + ' bicho ' + m.t + ' dentro de parede ' + m.x + ',' + m.y); }
  for (const s of V.slots) if (s.al && V.grid[S.cellOf(s)] !== EMPTY && V.ph === 'play') return fail(tag + ' jogador na parede ' + s.x + ',' + s.y);
}
// ---------- aventura ----------
console.log('AVENTURA (robô de teste; mede se a fase tem fim e quanto dura)');
for (let w = 0; w < ADV.length; w++) for (let p = 0; p < 4; p++) {
  let win = 0, T = [], die = 0, kinds = {}, SC = [], mxM = 0;
  for (let g = 0; g < NP; g++) {
    S.seed(w * 1000 + p * 100 + g + 7); slots(NJ, ['b']); const pw = { maxB: Math.min(4, 1 + w), range: Math.min(5, 2 + w), spd: Math.min(3, w) }; Sim.adv = null;
    S.advSetup(w, p, pw, 3, HD); V.diff = 1;
    if (!ADV[w].ph[p].robo && (!V.door || V.grid[V.door.c] !== BLOCK)) fail(`porta ${w + 1}-${p + 1}`);
    const nm = ADV[w].ph[p].l.length + (ADV[w].ph[p].b != null ? 1 : 0); if (V.mons.length < nm) fail(`bichos ${w + 1}-${p + 1}: ${V.mons.length} de ${nm}`);
    let k = 0, d0 = 0; for (; V.ph !== 'mend' && k < 60 * 1500; k++) { const al = V.slots[0].al; S.simTick(DT); if (al && !V.slots[0].al) { die++; const q = S.LOG.deaths[S.LOG.deaths.length - 1]; kinds[q.by === 0 ? 'própria bomba' : 'outro'] = (kinds[q.by === 0 ? 'própria bomba' : 'outro'] | 0) + 1; } if (k % 7 === 0) sane(`${w + 1}-${p + 1}`); }
    if (V.ph !== 'mend') fail(`fase ${w + 1}-${p + 1} não terminou`); if (V.res === 1) { win++; T.push(V.el); const q = S.advScore(); SC.push(q.rk + Math.round(q.r * 100)); }
  }
  console.log(`  ${w + 1}-${p + 1} venceu ${win}/${NP}, ${T.length ? Math.round(T.reduce((a, b) => a + b, 0) / T.length) : '-'} s, ${(die / NP).toFixed(1)} vidas`, JSON.stringify(kinds), SC.join(' '));
}
// ---------- chefão ----------
console.log('CHEFÃO');
for (const n of [1, 2, 4, 6]) { let win = 0, T = [], dn = 0, rv = 0; for (let g = 0; g < NP; g++) { S.seed(n * 77 + g); slots(n, ['b']); S.simSetupMatch([0, 1, 3, 5, 6, 7][g % 6], 1, 120, 2, true, false, false, 2, 0); let k = 0; for (; V.ph !== 'mend' && k < 60 * 400; k++) { S.simTick(DT); if (k % 7 === 0) sane('chefão'); } if (V.ph !== 'mend') fail('chefão não terminou'); if (V.res === 1) { win++; T.push(V.el); } for (const s of V.slots) if (s.k !== '-') { dn += s.md.down; rv += s.md.rev; } if (!V.med || V.med.length !== n) fail('medalhas do chefão'); }
  console.log(`  ${n} jogador(es): venceu ${win}/${NP}, ${T.length ? Math.round(T.reduce((a, b) => a + b, 0) / T.length) : '-'} s, quedas ${(dn / NP).toFixed(1)}, levantadas ${(rv / NP).toFixed(1)}`); }
// ---------- batata ----------
console.log('BATATA QUENTE');
for (const n of [3, 4, 6]) for (const [soft, df] of [[1, 0], [0, 0], [0, 1]]) { let L = [], ps = 0, W = {}; for (let g = 0; g < NP * 2; g++) { S.seed(n * 31 + g + df * 7); slots(n, ['b']); S.simSetupMatch(-1, df, 120, 1, true, false, false, 1, soft); let k = 0; for (; V.ph !== 'mend' && k < 60 * 400; k++) { S.simTick(DT); if (k % 7 === 0) sane('batata'); if (V.bombs.length || V.pus.length) fail('batata com bomba ou item'); } if (V.ph !== 'mend') fail('batata não terminou'); L.push(V.el); for (const s of V.slots) if (s.k !== '-') ps += s.md.pass; W[V.mwin] = 1; if (!V.med || V.med.length !== n) fail('medalhas da batata'); }
  console.log(`  ${n} jogadores, ${soft ? 'fácil' : df ? 'difícil' : 'normal'}: rodada ${Math.round(L.reduce((a, b) => a + b, 0) / L.length)} s, passes por partida ${(ps / L.length).toFixed(1)}`); }
// ---------- casos ----------
console.log('CASOS');
const clear = () => { for (let c = 0; c < N; c++) if (V.grid[c] === BLOCK) V.grid[c] = EMPTY; V.bombs.length = 0; V.flames.length = 0; }, run = t => { for (let k = 0; k < t / DT; k++) S.simTick(DT); };
{ slots(3, ['h']); S.simSetupMatch(1, 0, 120, 1, false, false, false, 1, 0); run(3.1); clear(); V.nl = 1; const [a, b, c] = V.slots; a.x = 2; a.y = 0; b.x = 4; b.y = 0; c.x = 12; c.y = 10; V.pot.h = 0; V.pot.n = 0; V.pot.t = 15; run(0.7); ok(V.pot.h === 0, 'longe não passa'); b.x = 2.6; run(0.05); ok(V.pot.h === 1, 'encostou, passou'); run(0.6); ok(V.pot.h === 1, 'não devolve na hora'); run(1.2); ok(V.pot.h === 0, 'depois de um tempo pode devolver'); a.x = 10; ok(S.reqBomb(0, 10, 0) === false && S.reqAbility(0, 'a', 10, 0, 3) === false, 'sem bomba nem poder'); run(12.8); ok(!a.al && b.al && c.al && a.md.pop === 1, 'explodiu só quem segurava'); run(2.8); ok(V.pot.h >= 1, 'a batata volta com outra pessoa'); const h = V.pot.h; V.slots[h].al = 0; run(0.4); ok(V.ph === 'rend' && V.win === 3 - h, 'último de pé vence'); }
{ slots(2, ['h']); S.simSetupMatch(0, 0, 120, 1, false, false, false, 2, 0); run(3.1); clear(); const [a, b] = V.slots, B = V.boss; const hold = st => { B.st = st; B.t = 0; B.d = 99; }; hold(0); B.t = -99; a.x = 4; a.y = 5; b.x = 12; b.y = 10; const h0 = B.hp; const boom = () => { const q = S.mkBomb(0, 4, 5, 0, 0.05); q.range = 1; a.x = 0; a.y = 0; run(0.1); run(0.7); }; boom(); ok(B.hp === h0, 'peito fechado não machuca'); hold(8); boom(); ok(B.hp === h0 - 1 && a.md.dmg === 1, 'peito aberto machuca'); hold(0); B.t = -99; a.x = 0; a.y = 0; { const q = S.mkBomb(1, 0, 0, 0, 0.05); q.range = 1; run(0.1); ok(a.al, 'bomba de amigo não derruba'); run(1); const z = S.mkBomb(0, 0, 0, 0, 0.05); z.range = 1; run(0.1); ok(!a.al && a.dn > 0, 'a própria bomba derruba'); } run(1); b.x = 1; b.y = 0; run(1.5); ok(!a.al && a.dn > 0.4 && a.dn < 0.6, 'metade do caminho para levantar'); run(1.7); ok(a.al && b.md.rev === 1, 'amigo levantou em 3 s'); a._invT = b._invT = 0; S.killSlot(a, -1); S.killSlot(b, -1); run(1.4); ok(V.ph === 'rend' && V.res === 2, 'todos caídos: o chefão vence'); }
{ slots(2, ['h']); S.simSetupMatch(0, 0, 120, 1, false, false, false, 2, 0); run(3.1); V.boss.st = 8; V.boss.d = 9; V.boss.hp = 1; S.bossBlast([[4, 5]], 0); ok(V.boss.st === 10, 'último golpe'); run(3.4); ok(V.res === 1, 'vitória da família'); }
{ slots(1, ['h']); S.advSetup(3, 0, null, 3); run(3.1); clear(); V.mons.length = 0; const m = S.mkMon(4, 6, 0, 0); m.inv = 0; V.mons.push(m); const a = V.slots[0]; a.x = 5; a.y = 0; S.mkBomb(0, 5, 0, 0, 2.5); a.x = 12; a.y = 10; run(0.1); ok(!V.bombs.length && m.eat === 1, 'sapo engole a bomba'); run(1.6); ok(V.bombs.length === 1, 'e cospe em outro lugar'); }
{ slots(1, ['h']); S.advSetup(4, 0, null, 3); run(3.1); clear(); V.mons.length = 0; const m = S.mkMon(5, 6, 4, 0); m.inv = 0; V.mons.push(m); V.slots[0]._invT = 1e9; S.monHit(m, 0); ok(V.mons.length === 2 && V.mons.every(q => q.t === 0), 'gosmona vira duas'); }
{ slots(1, ['h']); S.advSetup(2, 0, { maxB: 3, range: 4, spd: 2, kick: 1 }, 3); run(3.1); clear(); V.mons.length = 0; const a = V.slots[0]; ok(a.maxB === 3 && a.kick === 1, 'poderes vêm da fase anterior'); const m = S.mkMon(3, 8, 0, 0); V.mons.push(m); a.x = 2; a.y = 0; run(1.4); ok(m.st >= 2 || !a.al, 'tatu viu e disparou'); run(2); ok(V.lv === 2 && a.maxB === 2 && a.range === 3, 'perde uma vida e parte dos poderes'); run(2.2); ok(a.al && a.inv, 'volta protegido'); V.mons.length = 0; const D = V.door; D.on = 1; run(0.1); ok(D.open, 'sem bichos a porta abre'); a.x = D.x; a.y = D.y; V.grid[D.c] = EMPTY; run(0.05); ok(V.res === 1 && V.ph === 'rend', 'entrou na porta: fase vencida'); }
console.log(bad ? `\n${bad} PROBLEMAS` : '\ntudo certo'); process.exit(bad ? 1 : 0);
