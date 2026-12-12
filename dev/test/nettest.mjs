// Teste automatizado do multiplayer: anfitrião e convidados de verdade (WebRTC) no mesmo Chrome, com sinalização local.
// Como rodar, a partir de dev/:
//   python3 build.py
//   PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core node test/nettest.mjs [casos] [pasta do build]
// Sem argumentos roda todos os casos em dist/web (uns 4 minutos). "casos" é uma lista separada por vírgula, ex.: poderes,quedas
// Precisa do Google Chrome instalado (CHROME=/caminho se estiver em outro lugar) e do pacote `peer`, que já está em dev/node_modules.
// playwright-core não entra no package.json de propósito: aponte para qualquer instalação. Sai com código 1 se algo falhar.
import path from 'path'; import { bancada, sleep } from './bancada-rede.mjs';
let fails = 0, total = 0; const ok = (c, name, info = '') => { total++; if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + name + (info !== '' ? '  -> ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); return c; };
const until = async (f, ms = 4000) => { const t = Date.now(); let r; while (Date.now() - t < ms) { r = await f(); if (r) return r; await sleep(40); } return r; };

// ---------- ajudas ----------
async function room(b, n, o = {}) {   // anfitrião + n-1 convidados na sala
  const h = await b.player('anf' + (b.k = (b.k || 0) + 1), { nm: 'Ana', ch: o.ch || 0, peer: o.peer }), gs = []; const code = await h.create();
  for (let i = 1; i < n; i++) { const g = await b.player('conv' + b.k + '_' + i, { nm: 'C' + i, ch: i, peer: o.peer }); await g.join(code); await g.wait(i => __boom.Net.myI === i, i); gs.push(g); }
  if (b.lag) for (const p of [h, ...gs]) await p.ev(l => { window.__lag = l; }, b.lag);
  return { h, gs, g: gs[0], code };
}
async function start(h, gs, opt = {}) {
  await h.ev(o => { Object.assign(__boom.Game.opt, o); __boom.UI.sig.lobby = ''; }, Object.assign({ bots: 0, size: Math.max(2, gs.length + 1), wins: 1, map: 0, time: 300 }, opt));
  for (const g of gs) { if (await g.ev(() => !__boom.Game.ready)) await g.page.click('#b-ready'); }
  await h.wait(() => __boom.V.slots.every(s => s.k !== 'h' || s.rd || s.i === 0) && !document.getElementById('b-start').disabled);
  await h.page.click('#b-start'); await h.ev(() => { __boom.Sim.phT = Math.min(__boom.Sim.phT, 0.3); });
  for (const p of [h, ...gs]) await p.wait(() => __boom.V.ph === 'play');
}
// arena vazia (só pilares) e cada um na sua casa; todos intocáveis até segunda ordem
async function arena(h, gs, pos) {
  await h.ev(pos => { const { V, Sim } = __boom; for (let y = 0; y < 11; y++) for (let x = 0; x < 13; x++) V.grid[y * 13 + x] = (x & 1) && (y & 1) ? 1 : 0; V.bombs.length = V.flames.length = V.pus.length = 0; Sim.burn.clear(); Sim.beams.length = 0; pos.forEach((q, i) => { const s = V.slots[i]; s.x = q[0]; s.y = q[1]; s.d = q[2] || 0; s.maxB = 1; s.range = 2; s.spd = s.shield = s.tsh = s.kick = s.pierce = s.glove = s.punch = s.ice = s.curse = s.sw = 0; s._cdT = s._invT = s._stunT = s._inkT = 0; s._sw = null; }); }, pos);
  for (let i = 0; i < gs.length; i++) await gs[i].ev(q => { const m = __boom.Game.me; m.x = q[0]; m.y = q[1]; m.d = q[2] || 0; m.gl = null; m.dashT = 0; __boom.Game.dashLock = 0; }, pos[i + 1]);
  await sleep(350);
}
const st = p => p.ev(() => { const { V, Game, Net } = __boom, r = v => Math.round(v * 100) / 100; return { ph: V.ph, rnd: V.rnd, win: V.win, mwin: V.mwin, teams: V.teams, grid: Array.from(V.grid).join(''), s: V.slots.filter(s => s.k !== '-').map(s => ({ k: s.k, nm: s.nm, ch: s.ch, w: s.w, al: s.al, x: r(Game.mode === 'client' && s.i === Net.myI ? Game.me.x : s.x), y: r(Game.mode === 'client' && s.i === Net.myI ? Game.me.y : s.y), tm: s.tm, kl: s.kl, maxB: s.maxB, range: s.range, spd: s.spd, shield: s.shield, kick: s.kick, pierce: s.pierce, glove: s.glove, punch: s.punch, ice: s.ice, curse: s.curse, sw: s.sw, ink: s.ink })), b: V.bombs.map(b => [b.id, b.type, b.o, Math.round(b.x), Math.round(b.y)]), p: V.pus.map(p => [p.x, p.y, p.type]) }; });
async function same(h, gs, name) {   // as duas pontas contam a mesma história (com folga para o atraso)
  let d; const r = await until(async () => { const a = await st(h); d = []; for (const g of gs) { const c = await st(g); for (const k in a) if (k === 's') a.s.forEach((s, i) => { for (const f in s) { const v = c.s[i] && c.s[i][f]; if (f === 'x' || f === 'y' ? !(Math.abs(v - s[f]) < 0.15) : v !== s[f]) d.push(i + '.' + f + ' ' + s[f] + '/' + v); } }); else if (JSON.stringify(a[k]) !== JSON.stringify(c[k])) d.push(k + ' ' + JSON.stringify(a[k]).slice(0, 60) + '/' + JSON.stringify(c[k]).slice(0, 60)); } return !d.length; }, 3000);
  ok(r, name, r ? '' : d.slice(0, 6));
}
const clean = (ps, name) => Promise.all(ps.map(async p => { const e = await p.ev(() => [window.__boomErr, __boom.Net.snapErr].filter(Boolean)).catch(() => []); const l = p.logs.filter(x => !/404|favicon|WebSocket connection/.test(x)); ok(!e.length && !l.length, name + ': console limpo em ' + p.gid, [...e, ...l].slice(0, 2).join(' | ').slice(0, 400)); }));
const abil = g => g.ev(() => { __boom.In.abil = true; }), bomb = g => g.ev(() => { __boom.In.bomb = true; });
const both = async (h, g, f, a, name, ms = 3000) => { const x = await until(() => h.ev(f, a), ms), y = await until(() => g.ev(f, a), ms); ok(x && y, name, x && y ? '' : 'anfitrião ' + !!x + ', convidado ' + !!y); };
const closeAll = ps => Promise.all(ps.map(p => p.close()));

// ---------- casos ----------
const T = {
  async sala(b) {
    const { h, gs, g, code } = await room(b, 3);
    await h.ev(() => { Object.assign(__boom.Game.opt, { wins: 3, rev: 1, map: 2, time: 180, shuf: 1 }); __boom.UI.sig.lobby = ''; });
    const o = await until(() => g.ev(() => { const o = __boom.Net.opt; return o && o[4] === 3 && o[7] === 1 && o[0] === 2 && o[3] === 180 && o[5] === 1; })); ok(o, 'convidado vê as opções do anfitrião na sala', await g.ev(() => __boom.Net.opt));
    await g.ev(() => __boom.UI.pickChar(9)); await both(h, gs[1], () => __boom.V.slots[1].ch === 9, 0, 'troca de herói do convidado chega a todos');
    await h.ev(() => __boom.UI.pickChar(4)); await both(h, g, () => __boom.V.slots[0].ch === 4, 0, 'troca de herói do anfitrião chega ao convidado');
    await h.ev(() => { __boom.Game.opt.teams = 1; __boom.UI.sig.lobby = ''; }); await g.wait(() => __boom.V.teams); const t0 = await g.ev(() => __boom.V.slots[1].tm); await g.page.click('.tmb[data-i="1"]'); await both(h, gs[1], t => __boom.V.slots[1].tm === 1 - t, t0, 'convidado troca de time');
    ok(await h.ev(() => document.getElementById('b-start').disabled), 'anfitrião espera o pronto dos convidados'); await h.ev(() => { __boom.Game.opt.teams = 0; __boom.Game.opt.rev = 0; });
    await start(h, gs, { size: 6, bots: 3 }); ok(await h.ev(() => __boom.V.slots.filter(s => s.k === 'b').length) === 3, 'bots completam as vagas'); await sleep(1500); await clean([h, ...gs], 'sala');
    const late = await b.player('tarde' + b.k, { nm: 'Tarde' }); await late.join(code); await sleep(2500); ok(await late.ev(() => __boom.Game.mode === 'client' && __boom.V.ph === 'play' && !document.getElementById('hud').classList.contains('hide')), 'quem entra no meio assiste à partida', await late.ev(() => [__boom.Game.mode, __boom.V.ph, document.getElementById('toast').textContent, document.getElementById('spec').textContent])); await closeAll([h, ...gs, late]);
  },
  async poderes(b) {
    const { h, gs, g } = await room(b, 2); await start(h, gs);
    const put = async (ch, pos, pre) => { await arena(h, gs, pos); await h.ev(c => { __boom.V.slots[1].ch = c; }, ch); await g.wait(c => __boom.V.slots[1].ch === c && __boom.V.slots[1].cd === 0, ch); if (pre) { await h.ev(pre); await sleep(250); } };
    const P = [[0, 0], [2, 4, 3]], B = (t, x, y) => `(()=>__boom.V.bombs.some(b=>b.type===${t}&&b.o===1&&!b.fly&&Math.round(b.x)===${x}&&Math.round(b.y)===${y}))()`;
    const two = async (e, name, ms = 3000) => { const x = await until(() => h.ev(e), ms), y = await until(() => g.ev(e), 800); ok(x && y, name, x && y ? '' : 'anfitrião ' + !!x + ', convidado ' + !!y); };
    await put(0, P); await abil(g); await two(B(1, 2, 4), 'Detonador: bomba remota plantada'); await g.ev(() => { __boom.Game.me.x = 4; __boom.Game.me.y = 6; }); await sleep(300); await abil(g); await two('(()=>!__boom.V.bombs.length&&__boom.V.flames.some(f=>f.bt===1))()', 'Detonador: detonou');
    await put(1, P); await abil(g); await two(B(0, 5, 4), 'Cometa: bomba caiu 3 casas à frente');
    await put(2, P); await abil(g); await two('__boom.V.slots[1].shield===1', 'Guardião: escudo nas duas pontas');
    await put(3, P); await abil(g); await both(h, g, () => { const { V, Game } = __boom, p = Game.mode === 'client' ? Game.me : V.slots[1]; return Math.round(p.x) === 5 && Math.round(p.y) === 4; }, 0, 'Vulto: teleporte');
    await put(4, P); await abil(g); await two(B(3, 2, 4), 'Camaleoa: mina plantada'); await sleep(200); ok(await g.ev(() => [...__boom.G.bombs.values()][0].g.visible) && !await h.ev(() => [...__boom.G.bombs.values()][0].g.visible), 'Camaleoa: só o dono enxerga a mina');
    await put(5, P, () => { __boom.V.grid[4 * 13 + 5] = 2; }); await abil(g); await two('__boom.V.flames.some(f=>f.ice===3)', 'Prisma: aviso do raio'); await two('__boom.V.flames.some(f=>f.ice===2)', 'Prisma: raio disparado'); await two('__boom.V.grid[57]===0', 'Prisma: bloco quebrado');
    await put(6, P); await abil(g); await two(`${B(6, 4, 4)}&&${B(6, 5, 4)}&&${B(6, 6, 4)}`, 'Ás: três bombas');
    await put(7, P, () => { __boom.V.grid[4 * 13 + 7] = 2; }); await abil(g); await both(h, g, () => { const { V, Game } = __boom, p = Game.mode === 'client' ? Game.me : V.slots[1]; return Math.abs(p.x - 6) < 0.05 && Math.round(p.y) === 4; }, 0, 'Relâmpago: gancho puxou até o bloco');
    await put(8, P); await bomb(g); await two(B(0, 2, 4), 'convidado planta bomba'); await abil(g); await two('__boom.V.slots[1].sw===1&&!__boom.V.bombs.length', 'Aurora: engoliu'); await abil(g); await two('__boom.V.slots[1].sw===0&&__boom.V.bombs.some(b=>b.type===6)', 'Aurora: cuspiu');
    await put(9, P, () => { for (const x of [1, 2, 3]) __boom.V.grid[(x === 2 ? 5 : 4) * 13 + x] = 2; }); await abil(g); await two('__boom.V.grid[53]===0&&__boom.V.grid[55]===0&&__boom.V.grid[67]===0', 'Meteoro: quebrou os blocos em volta');
    await put(10, P); await abil(g); await two('__boom.V.bombs.some(b=>b.type===7&&b.x>4.5)', 'Vupt: clone andando');
    await arena(h, gs, P); await same(h, gs, 'estado igual depois dos poderes'); await clean([h, g], 'poderes'); await closeAll([h, g]);
  },
  async itens(b) {
    const { h, gs, g } = await room(b, 3); await start(h, gs); const P = [[0, 0], [2, 4, 3], [12, 10]];
    await arena(h, gs, P); await h.ev(() => { for (const t of [0, 1, 2, 3, 4, 5, 6, 8]) __boom.V.pus.push({ x: 2, y: 4, type: t }); }); await both(h, g, () => { const s = __boom.V.slots[1]; return s.maxB === 2 && s.range === 3 && s.spd === 1 && s.shield && s.kick && s.pierce && s.glove && s.punch; }, 0, 'itens recolhidos pelo convidado'); await same(h, gs, 'itens iguais nas três pontas');
    await arena(h, gs, P); await h.ev(() => { __boom.V.pus.push({ x: 4, y: 4, type: 13, o: 0, fresh: 0 }); }); await g.ev(() => { __boom.In.keys.ArrowRight = true; }); await until(() => g.ev(() => __boom.V.slipFx)); await g.ev(() => { __boom.In.keys = {}; }); await both(h, g, () => { const { V, Game } = __boom, p = Game.mode === 'client' ? Game.me : V.slots[1]; return p.x > 11.9; }, 0, 'casca de banana: escorregou até a parede nas duas pontas');
    await arena(h, gs, P); await h.ev(() => { __boom.V.pus.push({ x: 0, y: 0, type: 11 }); }); await both(h, g, () => __boom.V.slots[1].ink && __boom.V.slots[2].ink && !__boom.V.slots[0].ink, 0, 'tinta suja os dois convidados'); ok(await g.ev(() => document.getElementById('ink').classList.contains('on')), 'tela do convidado manchada');
    await arena(h, gs, P); await g.ev(() => { window.__ev = 0; const a = __boom.G; }); for (const [p, i] of [[g, 1], [h, 0]]) { await p.page.click('#bt-emo'); await p.page.click('#emos button[data-e="2"]'); await both(h, gs[1], i => __boom.UI.labs[i].textContent === '😱' && __boom.G.emoT[i] > 0, i, 'emote do jogador ' + i + ' aparece nos outros'); }
    await g.ev(() => { __boom.Game.evilT = performance.now() + 5000; window.__osc = 0; const A = window.__ac || (document.body.click(), window.__ac); if (A) { const c = A.createOscillator.bind(A); A.createOscillator = () => { __osc++; return c(); }; } }); await g.page.click('#bt-emo'); await sleep(900); const osc = await g.ev(() => __osc); ok(osc >= 8 && osc < 16, 'risada maléfica do convidado toca uma vez só para ele', osc + ' osciladores (8 por risada)');
    // chute: bomba do anfitrião na frente do convidado
    await arena(h, gs, P); await h.ev(() => { const { V, Sim } = __boom; V.slots[1].kick = 1; V.bombs.push({ id: Sim.nextId++, x: 4, y: 4, o: 0, fuse: 3, range: 2, pierce: 0, type: 0, sl: -1, slSpd: 0, fly: null }); }); await sleep(250); await g.ev(() => { __boom.In.keys.ArrowRight = true; }); await both(h, g, () => __boom.V.bombs.some(b => b.x > 9), 0, 'convidado chuta bomba'); await g.ev(() => { __boom.In.keys = {}; });
    // sequência de abates
    await arena(h, gs, P); await h.ev(() => { const { V } = __boom; V.slots[0].al = 1; for (const i of [0, 2]) { V.flames.push({ id: 90000 + i, x: V.slots[i].x, y: V.slots[i].y, cells: [[Math.round(V.slots[i].x), Math.round(V.slots[i].y)]], ttl: 0.4, o: 1, bt: 0 }); } }); await both(h, g, () => __boom.V.slots[1].kl === 2 && (__boom.Game.ks || [])[1] === 2, 0, 'duplo abate do convidado contado nas duas pontas'); await g.wait(() => __boom.V.ph === 'rend'); await same(h, gs, 'fim de rodada igual'); await clean([h, ...gs], 'itens'); await closeAll([h, ...gs]);
  },
  async torneio(b) {
    const { h, gs, g } = await room(b, 2); const win = async i => { await h.wait(() => __boom.V.ph === 'play'); await h.ev(i => { const { V } = __boom, s = V.slots[1 - i]; V.flames.push({ id: 1e6 + V.epoch, x: s.x, y: s.y, cells: [[Math.round(s.x), Math.round(s.y)]], ttl: 0.4, o: i, bt: 0 }); }, i); await h.wait(() => __boom.V.ph === 'rend'); await h.ev(() => { __boom.Sim.phT = 0.5; }); };
    await start(h, gs, { wins: 2 }); await win(1); await h.wait(() => __boom.V.ph === 'count'); await h.ev(() => { __boom.Sim.phT = 0.3; }); await win(0); await h.wait(() => __boom.V.ph === 'count'); await h.ev(() => { __boom.Sim.phT = 0.3; }); await win(1);
    await g.wait(() => __boom.V.ph === 'mend'); await same(h, gs, 'fim do torneio igual'); ok(await g.ev(() => __boom.V.mwin === 1 && /Vitória/.test(document.getElementById('end-top').textContent)), 'convidado vê a própria vitória'); ok(await h.ev(() => document.getElementById('end-rank').textContent) === await g.ev(() => document.getElementById('end-rank').textContent), 'ranking da sala igual');
    await h.page.click('#b-again'); await g.wait(() => __boom.V.ph === 'lobby'); await sleep(400); ok(await h.ev(() => document.getElementById('b-start').disabled), 'revanche exige novo pronto'); await start(h, gs, { wins: 1 }); ok(await g.ev(() => __boom.V.slots.every(s => s.w === 0 && s.kl === 0)), 'revanche zera placar'); await win(0); await g.wait(() => __boom.V.ph === 'mend'); await same(h, gs, 'fim da revanche igual'); await clean([h, g], 'torneio'); await closeAll([h, g]);
  },
  async quedas(b) {
    const { h, gs, g, code } = await room(b, 3); await start(h, gs);
    await arena(h, gs, [[0, 0], [4, 4, 3], [12, 10]]);
    await g.ev(() => { __pcs.forEach(p => p.close()); }); await h.wait(() => __boom.V.slots[1].away, 0, 12000).catch(() => { }); const t0 = Date.now(); const back = await until(() => h.ev(() => !__boom.V.slots[1].away && __boom.V.slots[1].k === 'h'), 15000); ok(back, 'convidado que perde a conexão volta sozinho', ((Date.now() - t0) / 1000).toFixed(1) + ' s após a queda ser notada'); await g.ev(() => { __boom.In.keys.ArrowRight = true; }); await sleep(500); await g.ev(() => { __boom.In.keys = {}; }); await same(h, gs, 'estado igual depois da volta');
    await gs[1].load(); await gs[1].join(code); ok(await until(() => gs[1].ev(() => __boom.V.ph === 'play' && __boom.Net.myI === 2), 8000), 'convidado que recarrega a página retoma o próprio boneco', await gs[1].ev(() => [__boom.V.ph, __boom.Net.myI])); await same(h, gs, 'estado igual depois de recarregar');
    // sinalização cai por um instante: as conexões diretas não podem ser refeitas
    const pcs = await g.ev(() => __pcs.length); b.sig.drop(); await sleep(3500); ok(await g.ev(() => __pcs.length) === pcs, 'queda do servidor de salas não derruba a conexão direta', [pcs, await g.ev(() => __pcs.length)]);
    await b.sig.down(); for (const p of [h, g]) await p.ev(() => { window.__ws = 0; const W = WebSocket; window.WebSocket = function (...a) { __ws++; return new W(...a); }; window.WebSocket.prototype = W.prototype; }); await sleep(4000); const nw = [await h.ev(() => __ws), await g.ev(() => __ws)]; ok(nw.every(n => n <= 4), 'servidor de salas fora do ar não vira enxurrada de tentativas (4 s)', nw); ok(await g.ev(() => __boom.V.ph === 'play' && !__boom.Net.frozen), 'partida segue sem o servidor de salas'); await b.sig.up(); await sleep(4000);
    // anfitrião em segundo plano
    await h.ev(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = f => { window.__pend = f; return 0; }; }); ok(await until(() => g.ev(() => __boom.Net.frozen && !document.getElementById('recon').classList.contains('hide')), 6000), 'anfitrião em segundo plano: convidado é avisado'); await h.ev(() => { window.requestAnimationFrame = window.__raf; window.__raf(window.__pend); }); ok(await until(() => g.ev(() => !__boom.Net.frozen && document.getElementById('recon').classList.contains('hide')), 4000), 'anfitrião volta: aviso some');
    await gs[1].ev(() => { document.getElementById('pz-quit').click(); }); const tl = Date.now(); await until(() => h.ev(() => __boom.V.slots[2].away), 9000); console.log('        saída do convidado notada em ' + (Date.now() - tl) + ' ms');
    await h.ev(() => { document.getElementById('pz-quit').click(); }); const th = Date.now(), home = await until(() => g.ev(() => __boom.Game.mode === 'attract' && !document.getElementById('home').classList.contains('hide')), 6000); ok(home, 'anfitrião sai: convidado volta ao início com aviso', [Date.now() - th + ' ms', await g.toast()]); await clean([h, ...gs], 'quedas');
    // sem recarregar: o mesmo anfitrião cria outra sala, e quem cai nela no meio da partida volta a receber quadros completos
    const c2 = await h.create(); ok(c2 !== code, 'cria outra sala sem recarregar'); if (!home) await g.load(); await g.join(c2); await g.wait(() => __boom.Net.myI === 1); await start(h, [g]); await sleep(600); await g.load(); await g.join(c2); ok(await until(() => g.ev(() => __boom.V.ph === 'play' && __boom.Net.myI === 1), 6000), 'segunda sala: convidado que recarrega volta à partida', await g.ev(() => [__boom.V.ph, __boom.Net.myI])); await closeAll([h, ...gs]);
  },
  async redeRuim(b) {   // 150 a 300 ms de ida e volta, com variação e 3% de perda nos dois sentidos
    b.lag = { ms: 75, jit: 75, loss: 0.03 }; await T.poderes(b); await T.itens(b); b.lag = null;
    // religar com o servidor de salas lento: a tentativa não pode ser cancelada no meio
    const { h, gs, g } = await room(b, 2); await start(h, gs); for (const p of [h, g]) await p.ev(() => { window.__sigLag = 1500; }); await g.ev(() => { __pcs.forEach(p => p.close()); }); const t = Date.now(); await sleep(3000); const r = await until(() => g.ev(() => performance.now() - __boom.Net.seenT < 500 && !__boom.Net.frozen), 22000); ok(r, 'religa com servidor de salas lento', ((Date.now() - t) / 1000).toFixed(1) + ' s'); await closeAll([h, g]);
  },
  async entradas(b) {
    const { h, gs, g, code } = await room(b, 3, {}); const x = await b.player('extra' + b.k, { nm: 'C1' });
    await x.join('ZZ9'); await sleep(200); ok(/4 caracteres/.test(await x.toast()), 'código curto', await x.toast());
    await x.join('0000'); await until(async () => /encontrada/.test(await x.toast()), 16000); ok(/Sala não encontrada/.test(await x.toast()) && !await x.ev(() => document.getElementById('b-go').disabled), 'código errado: mensagem e pode tentar de novo', await x.toast());
    await h.ev(() => { __boom.Game.opt.size = 3; __boom.UI.sig.lobby = ''; }); await x.join(code.toLowerCase()); ok(await until(() => x.ev(() => !document.getElementById('lb-guest').classList.contains('hide') && /cheia/.test(document.getElementById('lb-guest').textContent)), 6000), 'sala cheia: aviso na sala');
    await h.ev(() => { __boom.Game.opt.size = 4; __boom.UI.sig.lobby = ''; }); ok(await until(() => x.ev(() => __boom.Net.myI === 3)), 'abre vaga: entra sozinho, mesmo com nome repetido', await h.ev(() => __boom.V.slots.map(s => s.nm).join()));
    // dois anfitriões sorteiam o mesmo código: o segundo tenta outro em vez de dar erro
    const y = await b.player('anfb' + b.k, {}); await y.page.click('#b-join'); await y.page.click('#b-joinx'); await y.ev(c => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = Math.random; let n = 0; Math.random = () => n < 4 ? (A.indexOf(c[n++]) + 0.5) / A.length : r(); document.getElementById('b-create').click(); }, code); const c2 = await until(() => y.ev(() => __boom.Net.code), 8000); ok(c2 && c2 !== code, 'dois anfitriões com o mesmo código', c2 || await y.toast()); await y.ev(() => document.getElementById('b-leave').click());
    await x.ev(() => { document.getElementById('b-leave').click(); window.__sigLag = 6e4; }); await x.join(code); await until(async () => !await x.ev(() => document.getElementById('b-go').disabled), 20000); ok(/Confira a internet/.test(await x.toast()), 'rede muda depois de um código errado: não repete a mensagem antiga', await x.toast());
    const z = await b.player('velha' + b.k, { nm: 'Zé', sub: 'velha/' }); await h.ev(() => { __boom.Game.opt.size = 6; }); await z.join(code); ok(await until(async () => /outra versão/.test(await z.toast()), 6000) && await z.ev(() => __boom.Net.myI > 0), 'convidado com versão diferente entra e é avisado', await z.toast()); ok(!/outra versão/.test(await g.toast()), 'quem tem a mesma versão não vê o aviso'); await z.close();
    await b.sig.down(); await y.page.click('#b-create'); await until(async () => /Confira/.test(await y.toast()), 16000); ok(/Confira a internet/.test(await y.toast()) && !await y.ev(() => document.getElementById('b-create').disabled), 'sem servidor de salas: mensagem e botões liberados', await y.toast());
    await y.join('0000'); await until(async () => !await y.ev(() => document.getElementById('b-go').disabled), 16000); ok(/Confira a internet/.test(await y.toast()), 'entrar sem internet não diz que a sala não existe', await y.toast()); await b.sig.up(); await clean([h, ...gs, x], 'entradas'); await closeAll([h, ...gs, x, y]);
  },
  async malicia(b) {
    const { h, gs, g } = await room(b, 3); const evil = gs[1]; const raw = o => evil.ev(o => { window.__dc = window.__dc || __boom.Net.chan; __boom.Net.sendT = 1e9; let n = window.__evn || 1e6; const pc = __pcs[__pcs.length - 1]; window.__evn = n + 1; const c = __dcs[__dcs.length - 1]; c.send(new TextEncoder().encode(JSON.stringify({ t: 'p', n, p: JSON.parse(o) }))); }, o);
    const alive = async name => { const a = await h.ev(() => __boom.G.prof[3]); await sleep(500); const r = await h.ev(() => ({ n: __boom.G.prof[3], e: window.__boomErr || '', me: __boom.V.slots[0].peer === __boom.Net.gid })), seen = await g.ev(() => performance.now() - __boom.Net.seenT < 800); ok(r.n > a + 5 && !r.e && r.me && seen, name, r.n > a + 5 && !r.e && r.me && seen ? '' : { quadros: r.n - a, erro: r.e.slice(0, 120), dono: r.me, outroRecebe: seen }); await h.ev(() => { window.__boomErr = null; }); };
    const base = { v: 1, nm: 'X', ch: 1, jt: 5e15, r: -1, pid: 'evil', q: [], p: [0, 0, 0, 0, 0] }; const obj = { toString: 1, valueOf: 1 };
    await raw(JSON.stringify({ ...base, nm: '<img src=x onerror=window.__pwn=1>', pid: '<img src=x onerror=window.__pwn=1>' })); await alive('HTML no nome e no id');
    for (const [k, v] of [['nm', obj], ['jt', obj], ['ch', obj], ['pid', obj], ['tm', [obj, obj]], ['nm', 'a'.repeat(2e4).slice(0, 1e4)], ['pid', 'b'.repeat(1.5e4)], ['jt', -1e9]]) { await raw(JSON.stringify({ ...base, [k]: v })); await alive('sala: campo ' + k + ' absurdo (' + JSON.stringify(v).slice(0, 14) + ')'); }
    for (const m of ['null', '5', '[]', '{"v":1}']) { await raw(m); await alive('sala: mensagem ' + m); }
    const eid = await evil.ev(() => __boom.Net.gid); await raw(JSON.stringify({ ...base, pid: eid, jt: 9e12, rd: 1 })); await g.page.click('#b-ready'); await h.wait(() => __boom.V.slots.filter(s => s.k === 'h' && s.rd).length >= 2 && !document.getElementById('b-start').disabled); await h.ev(() => { __boom.Game.opt.bots = 0; __boom.Game.opt.time = 300; }); await h.page.click('#b-start'); await h.ev(() => { __boom.Sim.phT = 0.2; }); await h.wait(() => __boom.V.ph === 'play'); const ep = await h.ev(() => __boom.V.epoch), B = { ...base, pid: eid, r: ep };
    for (const [n, o] of [['posição objeto', { p: [obj, obj, obj, obj, obj] }], ['posição NaN', { p: ['x', null, 'y'] }], ['posição enorme', { p: [1e300, -1e300, 9e9, 1, 1] }], ['ação objeto', { q: [[5, 'b', obj, obj, obj], [obj, obj], null, 7] }], ['fila gigante', { q: Array.from({ length: 900 }, (_, i) => [i + 10, 'a', 1, 1, 1]) }], ['emote', { e: [obj, obj] }], ['emote HTML', { e: ['<b>', '<img src=x onerror=window.__pwn=1>'] }]]) { await raw(JSON.stringify({ ...B, ...o })); await alive('partida: ' + n); }
    ok(!(await Promise.all([h, g, evil].map(p => p.ev(() => window.__pwn)))).some(Boolean), 'nenhum HTML executado'); await closeAll([h, ...gs]);
  },
};
// ---------- execução ----------
const want = (process.argv[2] || 'todos').split(','), dir = process.argv[3] ? path.resolve(process.argv[3]) : undefined;
for (const k in T) { if (want[0] !== 'todos' && !want.includes(k)) continue; console.log(k); const b = await bancada(dir); const t = Date.now(); try { await T[k](b); } catch (e) { ok(false, k + ' interrompido', String(e && e.stack || e).slice(0, 500)); } await b.close(); console.log('  (' + ((Date.now() - t) / 1000).toFixed(0) + ' s)'); }
console.log(`${total - fails} de ${total} verificações passaram`); process.exit(fails ? 1 : 0);
