// Cada poder, cada item e as combinações ruins, um a um, sem tela. node dev/test/simcasos.mjs [filtro]
import { load, DT } from './simlib.mjs';
const S = load(7), { V, Sim, CHARS, GW, GH, N, EMPTY, PILLAR, BLOCK, SOLID, idx, LOG } = S;
const H = Object.fromEntries(CHARS.map((c, i) => [c.name, i])), cases = [], T = (n, f) => cases.push([n, f]);
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };
const ok = (c, m) => { if (!c) throw new Error(m); };
// arena vazia (só pilares) já em jogo; P = [herói, x, y, {campos}] e a vaga 0 é o jogador de verdade (localUpdate)
function arena(P, o = {}) {
  for (const s of V.slots) { const p = P[s.i]; s.k = p ? 'h' : '-'; s.ch = p ? H[p[0]] : 0; s.tm = o.tms ? o.tms[s.i] : s.i & 1; s.nm = 'J' + s.i; s.peer = null; }
  S.simSetupMatch(o.map ?? 0, 1, o.time || 120, 2, 0, !!o.tms, !!o.rev); for (let i = 0; i < N; i++) if (V.grid[i] === BLOCK) V.grid[i] = EMPTY;
  while (V.ph === 'count') S.simTick(DT);
  P.forEach((p, i) => { Object.assign(V.slots[i], { x: p[1], y: p[2], d: 3 }, p[3] || {}); }); S.In.x = S.In.y = 0; S.In.bomb = S.In.abil = false; S.Game.dashLock = 0; LOG.deaths.length = 0; LOG.boom.clear();
}
const step = (t, f) => { for (let i = 0, n = Math.round(t / DT); i < n; i++) { S.localUpdate(DT); S.simTick(DT); if (f) f(); } };
const P = i => V.slots[i], cell = i => [Math.round(P(i).x), Math.round(P(i).y)], put = (x, y, v) => { V.grid[idx(x, y)] = v; };
const abil = (i, d) => S.reqAbility(i, 'a', ...cell(i), d ?? P(i).d), item = (x, y, type, o = 0) => V.pus.push({ x, y, type, o, fresh: 0 });
const FAR = ['Detonador', 12, 10];

// ---------- poderes ----------
T('Detonador: remota é extra, detona no 2º toque, recarrega 4 s e explode sozinha em 7 s', () => {
  arena([['Detonador', 0, 0], FAR]); ok(S.reqBomb(0, 0, 0), 'bomba normal'); step(0.1); P(0).x = 2; ok(abil(0), 'remota'); eq(V.bombs.map(b => b.type), [0, 1], 'bombas'); P(0).x = 6; P(0).y = 2; ok(abil(0), 'detona'); step(0.05); ok(P(0).cd > 3.8, 'recarga'); ok(!V.bombs.some(b => b.type === 1), 'explodiu');
  step(4.1); ok(abil(0), '2ª remota'); P(0).x = 0; P(0).y = 10; step(6.9); eq(V.bombs.length, 1, 'ainda lá'); step(0.2); eq(V.bombs.length, 0, 'explodiu sozinha');
});
T('Cometa: cai a 3 casas, dá a volta na borda e passa por cima de bloco', () => {
  arena([['Cometa', 0, 0], FAR]); ok(abil(0, 3), 'lança'); eq([V.bombs[0].x, V.bombs[0].y], [3, 0], 'alvo'); V.bombs.length = 0; P(0)._cdT = 0; ok(abil(0, 1), 'para fora'); eq([V.bombs[0].x, V.bombs[0].y], [10, 0], 'volta'); V.bombs.length = 0; P(0)._cdT = 0; put(3, 0, BLOCK); ok(abil(0, 3), 'bloco'); eq(V.bombs[0].x, 4, 'pula o bloco');
});
T('Cometa: bomba em voo quando o alvo vira parede explode, não some', () => { arena([['Cometa', 0, 0], FAR]); abil(0, 3); put(3, 0, SOLID); step(0.7); eq(V.bombs.length, 0, 'bombas'); eq(LOG.boom.size, 1, 'explosões'); });
T('Cometa: bomba na cabeça deixa tonto e dá tempo de fugir', () => { arena([['Cometa', 0, 0], ['Ás', 3, 0]]); abil(0, 3); step(0.6); eq(P(1).stun, 1, 'tonto'); ok(V.bombs[0].fuse > 1.4, 'pavio ' + V.bombs[0].fuse); step(0.95); eq(P(1).stun, 0, 'passou'); ok(V.bombs[0].fuse > 0.9, 'sobra tempo'); });
T('Guardião: escudo segura uma explosão, acaba em 3 s e não segura queda de bloco', () => {
  arena([['Guardião', 0, 0], FAR]); ok(abil(0), 'escudo'); const b = S.mkBomb(1, 0, 0, 0, 0.1); step(0.3); eq([P(0).al, P(0).shield, P(0).inv], [1, 0, 1], 'sobreviveu'); step(9.2); ok(abil(0), '2º'); step(3.1); eq(P(0).shield, 0, 'acabou');
  P(0)._cdT = 0; ok(abil(0), '3º'); step(0.1); put(0, 0, SOLID); step(0.05); eq(P(0).al, 0, 'esmagado');
});
T('Guardião: escudo de item não some com o poder nem expira', () => { arena([['Guardião', 0, 0], FAR]); abil(0); step(0.2); S.applyPU(P(0), 3); step(4); eq(P(0).shield, 1, 'fica'); P(0)._cdT = 0; eq(abil(0), false, 'não gasta o poder à toa'); });
T('Vulto: atravessa bloco até 3 casas, não sai da arena nem entra em parede', () => {
  arena([['Vulto', 0, 0], FAR]); put(1, 0, BLOCK); put(2, 0, BLOCK); S.In.abil = true; step(DT); eq(cell(0), [3, 0], 'destino'); P(0).d = 2; P(0)._cdT = 0; P(0).cd = 0; step(1); S.In.abil = true; step(DT); eq(cell(0), [3, 0], 'sem destino fica'); eq(P(0).cd, 0, 'e não gasta');
});
T('Vulto: teleporte com a arena fechando para na última casa aberta', () => { arena([['Vulto', 0, 4], FAR]); for (const x of [3, 2]) put(x, 4, SOLID); S.In.abil = true; step(DT); eq(cell(0), [1, 4], 'destino'); step(0.2); eq(P(0).al, 1, 'vivo'); });
T('Camaleoa: mina é extra, uma por vez, e explode', () => { arena([['Camaleoa', 0, 0], FAR]); S.reqBomb(0, 0, 0); P(0).x = 4; ok(abil(0), 'mina'); P(0)._cdT = 0; P(0).x = 8; eq(abil(0), false, 'segunda'); P(0).y = 10; step(3.6); eq(LOG.boom.size, 2, 'explosões'); });
T('Prisma: avisa 1,1 s, alcança 4 casas, quebra só o 1º bloco', () => {
  arena([['Prisma', 0, 0], ['Ás', 4, 0], ['Ás', 0, 10], ['Ás', 5, 0]]); ok(abil(0, 3), 'raio'); step(1.0); eq(P(1).al, 1, 'ainda não'); step(0.2); eq([P(1).al, P(3).al, P(0).al, P(0).kl], [0, 1, 1, 1], 'linha');
  arena([['Prisma', 0, 0], FAR]); put(2, 0, BLOCK); put(3, 0, BLOCK); abil(0, 3); step(1.2); eq([V.grid[idx(2, 0)] !== BLOCK, V.grid[idx(3, 0)]], [true, BLOCK], 'blocos');
});
T('Prisma tonto durante a carga: o raio sai mesmo assim; morto, não sai', () => {
  arena([['Prisma', 0, 0], ['Ás', 3, 0], ['Meteoro', 12, 10]]); abil(0, 3); P(0)._stunT = Sim.time + 2; step(1.2); eq(P(1).al, 0, 'tonto dispara');
  arena([['Prisma', 0, 0], ['Ás', 3, 0], ['Meteoro', 12, 10]]); abil(0, 3); S.killSlot(P(0), 1); step(1.3); eq(P(1).al, 1, 'morto não dispara');
});
T('Ás: três bombas de alcance 2, extras', () => { arena([['Ás', 0, 0, { range: 6 }], FAR]); ok(abil(0, 3), 'lança'); eq(V.bombs.map(b => [b.x, b.range]), [[2, 2], [3, 2], [4, 2]], 'bombas'); ok(S.reqBomb(0, 0, 0), 'ainda solta a normal'); });
T('Relâmpago: gancho passa por cima de bomba e fogo e para encostado na parede', () => {
  arena([['Relâmpago', 0, 0], FAR]); put(5, 0, BLOCK); S.mkBomb(1, 2, 0, 0, 0.1); S.In.abil = true; step(1); eq([P(0).al, P(0).x, P(0).y], [1, 4, 0], 'chegou');
  arena([['Relâmpago', 0, 0], FAR]); eq(S.hookTarget(0, 0, 3), null, 'sem parede em 6 casas'); S.In.abil = true; step(DT); eq(P(0).cd, 0, 'e não gasta');
});
T('Relâmpago: pausa congela o voo do gancho', () => { arena([['Relâmpago', 0, 0], FAR]); put(6, 0, BLOCK); S.In.abil = true; step(0.35); const x = P(0).x; ok(x > 0.5 && x < 5, 'no ar ' + x); S.simTogglePause(0); step(0.5); eq(P(0).x, x, 'parado'); Sim.pzAt = 0; S.simTogglePause(0); step(0.5); eq(P(0).x, 5, 'chegou'); });
T('Relâmpago: destino fechou durante o voo esmaga, sem ficar preso', () => { arena([['Relâmpago', 0, 0], FAR]); put(6, 0, BLOCK); S.In.abil = true; step(0.3); put(5, 0, SOLID); step(0.6); eq(P(0).al, 0, 'esmagado'); });
T('Aurora: engole a da frente, cospe a 4 casas; sozinha em 4 s; bomba comum', () => {
  arena([['Aurora', 0, 0], FAR]); S.mkBomb(1, 1, 0, 0, 2); ok(abil(0, 3), 'engole'); eq([V.bombs.length, P(0).sw], [0, 1], 'na barriga'); ok(abil(0, 3), 'cospe'); eq([V.bombs[0].x, P(0).sw], [4, 0], 'caiu'); P(0).y = 10; step(1.5); eq(LOG.boom.size, 1, 'explodiu');
  arena([['Aurora', 0, 0], FAR]); S.mkBomb(1, 0, 0, 0, 2); ok(abil(0, 3), 'engole a de baixo'); step(4.05); eq([P(0).sw, V.bombs.length], [0, 1], 'cuspiu sozinha');
});
T('Aurora engole a remota: o Detonador pode plantar outra', () => { arena([['Aurora', 0, 0], ['Detonador', 2, 0], FAR]); P(1).x = 1; abil(1); P(1).x = 4; ok(abil(0, 3), 'engole'); ok(abil(1), 'nova remota'); eq(V.bombs.filter(b => b.type === 1).length, 1, 'remotas'); });
T('Aurora engole a atômica: cospe com o alcance dela', () => { arena([['Aurora', 0, 0], ['Ás', 1, 0, { ice: 1 }], FAR]); ok(S.reqBomb(1, 1, 0), 'atômica'); P(1).x = 6; P(1).y = 5; abil(0, 3); abil(0, 3); eq([V.bombs[0].range, V.bombs[0].pierce, V.bombs[0].o], [20, 1, 0], 'bomba'); });
T('Aurora engole clone: volta a andar? não, vira bomba parada', () => { arena([['Aurora', 4, 0], ['Vupt', 0, 0], FAR]); abil(1, 3); step(0.5); const b = V.bombs[0]; P(0).x = Math.round(b.x) + 1; ok(abil(0, 1), 'engole'); ok(abil(0, 3), 'cospe'); eq(V.bombs[0].cl, undefined, 'clone'); });
T('Aurora morre carregando, ou a rodada acaba: nada vaza', () => {
  arena([['Aurora', 0, 0], FAR, ['Ás', 12, 0]]); S.mkBomb(1, 1, 0, 0, 2); abil(0, 3); S.killSlot(P(0), 1); step(5); eq([P(0).sw, V.bombs.length], [0, 0], 'morta');
  arena([['Aurora', 0, 0], FAR]); S.mkBomb(1, 1, 0, 0, 2); abil(0, 3); S.killSlot(P(1), 0); step(0.5); eq(V.ph, 'rend', 'fim'); while (V.ph !== 'play') step(DT); step(0.1); eq([P(0).sw, V.bombs.length, P(0)._sw], [0, 0, null], 'nova rodada');
});
T('Aurora tonta não cospe, mas a bomba sai no prazo', () => { arena([['Aurora', 0, 0], FAR]); S.mkBomb(1, 1, 0, 0, 2); abil(0, 3); P(0)._stunT = Sim.time + 6; step(DT * 2); eq(abil(0, 3), false, 'tonta'); step(4.1); eq(P(0).sw, 0, 'saiu'); });
T('Meteoro: quebra em volta, tonteia adversário colado, poupa o time', () => { arena([['Meteoro', 4, 4], ['Ás', 5, 4], ['Ás', 4, 5], FAR], { tms: [0, 1, 0, 1] }); put(3, 4, BLOCK); ok(abil(0), 'pisa'); step(DT * 2); eq([P(1).stun, P(2).stun, V.grid[idx(3, 4)] !== BLOCK], [1, 0, true], 'efeito'); step(1.45); eq(P(1).stun, 0, 'passou'); });
T('Vupt: clone corre e explode ao bater, e não duplica', () => { arena([['Vupt', 0, 0], ['Ás', 6, 0], FAR]); ok(abil(0, 3), 'clone'); P(0)._cdT = 0; eq(abil(0, 3), false, 'dois'); step(2.2); eq([P(1).al, P(0).al, V.bombs.length], [0, 1, 0], 'efeito'); });
// ---------- itens ----------
T('itens 0 a 9: efeito e teto', () => {
  arena([['Ás', 0, 0], FAR]); const s = P(0); for (let k = 0; k < 9; k++) for (const t of [0, 1, 2]) S.applyPU(s, t); eq([s.maxB, s.range, s.spd], [6, 7, 6], 'tetos'); for (const t of [3, 4, 5, 6, 8, 9]) S.applyPU(s, t); eq([s.shield, s.kick, s.pierce, s.glove, s.punch, s.ice], [1, 1, 1, 1, 1, 1], 'posse');
});
T('todo item que cai tem nome para o aviso na tela', () => { for (let t = 0; t <= 12; t++) ok(typeof S.PU_NAMES[t] === 'string' && S.PU_NAMES[t], 'sem nome: tipo ' + t); ok(!/gelo/i.test(S.PU_NAMES[9]), 'tipo 9 é a atômica, não gelo'); });
T('chute, soco e luva', () => {
  arena([['Ás', 0, 0, { kick: 1 }], FAR]); S.mkBomb(0, 2, 0, 0, 2.5); S.In.x = 1; step(1); ok(V.bombs[0].x > 3, 'chutou ' + V.bombs[0].x);
  arena([['Ás', 0, 0, { punch: 1 }], FAR]); S.mkBomb(1, 1, 0, 0, 2.5); ok(S.reqBomb(0, 0, 0), 'soco'); eq(V.bombs[0].x, 4, 'voou 3'); ok(V.bombs[0].fly, 'no ar');
  arena([['Ás', 11, 0, { glove: 1 }], FAR]); S.reqBomb(0, 11, 0); ok(S.reqBomb(0, 11, 0), 'luva'); eq(V.bombs[0].x, 1, 'deu a volta');
});
T('fogo perfurante e cadeia', () => { arena([['Ás', 0, 10, { pierce: 1, range: 4 }], FAR]); put(1, 0, BLOCK); put(2, 0, BLOCK); const b = S.mkBomb(0, 0, 0, 0, 0.1); S.mkBomb(1, 0, 4, 0, 2.5); step(0.3); eq([V.grid[idx(1, 0)] !== BLOCK, V.grid[idx(2, 0)] !== BLOCK, V.bombs.length], [true, true, 0], 'efeito'); });
T('caveira: 4 maldições, passa no encostão e acaba em 10 s', () => {
  for (const c of [1, 2, 3, 4]) { arena([['Ás', 0, 0], FAR]); P(0).curse = c; P(0)._curT = Sim.time + 10; P(0)._curX = Sim.time + 1; if (c === 3) eq(S.reqBomb(0, 0, 0), false, 'sem bomba'); P(0)._invT = Sim.time + 99; step(0.6); if (c === 4) ok(V.bombs.length >= 1, 'solta sozinho'); step(9.6); eq(P(0).curse, 0, 'acabou'); }
  arena([['Ás', 0, 0], ['Ás', 0, 0]]); P(0).curse = 1; P(0)._curT = Sim.time + 10; P(0)._curX = 0; step(0.05); eq([P(0).curse, P(1).curse], [0, 1], 'passou');
});
T('atômica: cruza a arena, atravessa bloco, para em pilar', () => { arena([['Ás', 6, 5, { ice: 1 }], FAR]); put(6, 2, BLOCK); ok(S.reqBomb(0, 6, 5), 'solta'); eq(P(0).ice, 0, 'gastou'); P(0).x = 12; P(0).y = 0; step(3.3); const f = V.flames[0].cells.map(c => c + ''); ok(f.includes('6,0') && f.includes('6,10') && !f.includes('5,5'), 'alcance ' + f); });
T('ladrão: leva os itens do mais próximo, não do time', () => { arena([['Ás', 0, 0], ['Ás', 1, 0, { maxB: 3, range: 4, spd: 2, kick: 1 }], ['Ás', 4, 0, { maxB: 4, glove: 1, shield: 1 }], FAR], { tms: [0, 0, 1, 1] }); S.applyPU(P(0), 10); eq([P(0).maxB, P(0).glove, P(0).shield, P(1).maxB, P(2).maxB, P(2).glove, P(2).shield], [2, 1, 1, 3, 3, 0, 0], 'roubo'); });
T('tinta: 3 s, só nos adversários', () => { arena([['Ás', 0, 0], ['Ás', 4, 0], FAR], { tms: [0, 0, 1] }); S.applyPU(P(0), 11); step(DT * 2); eq([P(0).ink, P(1).ink, P(2).ink], [0, 0, 1], 'suja'); step(3.1); eq(P(2).ink, 0, 'limpa'); });
T('casca: fica onde foi pega, o dono não escorrega, adversário desliza até bater', () => {
  arena([['Ás', 0, 0], ['Ás', 4, 0], FAR]); item(0, 0, 12); step(DT * 2); eq(V.pus.map(p => [p.type, p.x, p.o]), [[13, 0, 0]], 'no chão'); step(1.2); eq(V.pus.length, 1, 'dono parado em cima');
  arena([['Ás', 0, 0], FAR]); put(8, 0, BLOCK); item(1, 0, 13, 1); S.In.x = 1; step(0.3); S.In.x = 0; eq([P(0).stun, V.pus.length], [1, 0], 'escorregou'); step(2); eq([P(0).x, P(0).y, P(0).stun], [7, 0, 0], 'parou no bloco');
});
T('casca: colega de time não escorrega', () => { arena([['Ás', 0, 0], ['Ás', 4, 0], FAR], { tms: [0, 0, 1] }); item(1, 0, 13, 1); S.In.x = 1; step(0.5); eq([P(0).stun, V.pus.length], [0, 1], 'colega'); });
T('dois escorregões seguidos no mesmo alvo: só o último destino vale', () => { arena([['Ás', 0, 0], FAR]); put(8, 0, BLOCK); const n = P(0).pq; S.slipSlot(P(0)); step(0.2); P(0).d = 1; S.slipSlot(P(0)); step(3); eq([P(0).x, P(0).y, P(0).stun, P(0).pq - n], [0, 0, 0, 2], 'fim'); });
T('deslize no fim da rodada não continua na rodada seguinte', () => { arena([['Ás', 0, 0], FAR]); S.slipSlot(P(0)); S.killSlot(P(1), 0); step(0.35); eq(V.ph, 'rend', 'fim'); while (V.ph !== 'play') step(DT); P(0).x = 0; P(0).y = 0; step(0.5); eq([P(0).x, P(0).y], [0, 0], 'posição inicial'); });
// ---------- regras ----------
T('empate só com dois lados vivos: quem matou no último instante vence', () => { arena([['Ás', 0, 0], FAR]); V.t = 0.1; V.grid.fill(EMPTY); V.sh = N; S.killSlot(P(1), 0); step(0.5); eq([V.ph, V.win], ['rend', 0], 'resultado'); });
T('tempo esgotado com dois vivos é empate; morte dupla também', () => { arena([['Ás', 6, 6], ['Ás', 4, 6]]); V.sh = N; V.t = 0.05; step(0.1); eq([V.ph, V.win, P(0).w], ['rend', -1, 0], 'tempo'); arena([['Ás', 0, 0], ['Ás', 1, 0]]); S.mkBomb(0, 0, 0, 0, 0.05); step(0.5); eq([V.ph, V.win], ['rend', -1], 'dupla'); });
T('abates: cadeia credita a dona da bomba que pegou; suicídio e colega não contam', () => { arena([['Ás', 0, 0], ['Ás', 4, 0], ['Ás', 12, 0], FAR], { tms: [0, 1, 0, 1] }); S.mkBomb(0, 4, 2, 0, 0.1); step(0.2); eq(P(0).kl, 1, 'abate'); S.mkBomb(0, 12, 2, 0, 0.1); step(0.2); eq([P(2).al, P(0).kl], [0, 1], 'colega'); });
T('pausa congela tudo, inclusive recarga', () => { arena([['Guardião', 0, 0], FAR]); S.mkBomb(1, 4, 4, 0, 2); abil(0); step(0.1); const a = [P(0).cd, V.t, V.bombs[0].fuse]; S.simTogglePause(0); ok(V.pz, 'pausou'); step(2); eq([P(0).cd, V.t, V.bombs[0].fuse], a, 'congelado'); });
T('vingança: só até o encolhimento, 1 bomba a cada 4 s, cai dentro da arena', () => { arena([['Ás', 0, 4], FAR, ['Ás', 12, 0]], { rev: 1 }); S.killSlot(P(0), 1); step(1.6); eq([P(0).x, P(0).rev], [-1, 1], 'na borda'); ok(S.reqRevenge(0, -1, 4), 'arremessa'); eq(S.reqRevenge(0, -1, 4), false, 'recarga'); eq(V.bombs[0].x, 2, 'alvo'); V.t = 59; step(0.05); eq(P(0).rev, 0, 'acabou'); });
T('espinhos e areia', () => { arena([['Ás', 2, 2], FAR], { map: 4 }); step(4.6); eq(P(0).al, 0, 'espinho mata'); arena([['Ás', 0, 4], FAR], { map: 1 }); V.tiles.slowAt.fill(1); S.In.x = 1; step(0.5); ok(Math.abs(P(0).x - 0.5 * 3.6 * 0.82) < 0.05, 'areia ' + P(0).x); });
T('portal: leva ao par e não devolve; par fechado não leva', () => { arena([['Ás', 1, 2], FAR], { map: 2 }); S.In.x = 1; step(0.4); ok(P(0).x > 9 && P(0).y === 8, 'foi ' + P(0).x + ',' + P(0).y); arena([['Ás', 1, 2], FAR], { map: 2 }); put(10, 8, SOLID); S.In.x = 1; step(0.4); eq(P(0).y, 2, 'ficou'); });

let bad = 0; const flt = process.argv[2] || '';
for (const [n, f] of cases) { if (!n.toLowerCase().includes(flt.toLowerCase())) continue; try { f(); console.log('ok    ' + n); } catch (e) { bad++; console.log('FALHA ' + n + '\n      ' + (e.message || e)); } }
console.log(`\n${bad ? bad + ' falha(s)' : 'tudo certo'}`); process.exitCode = bad ? 1 : 0;
