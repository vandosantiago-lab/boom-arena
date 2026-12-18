// Varredura sem tela da galinha-bomba: node test/henscan.mjs [mapa] [sementes]
import { load } from './simlib.mjs';
const DT = 1 / +(process.env.FPS || 60);
const MAP = +(process.argv[2] ?? 7), NSEED = +(process.argv[3] ?? 6), VERB = process.argv[4];
const tot = { n: 0, nospawn: 0, kill: 0, reach: 0, suicide: 0, stuck: 0, never: 0, unreachKill: 0 }, ex = { nospawn: [], stuck: [], never: [], miss: [], suicide: [] }, byD = {};
for (let seed = 1; seed <= NSEED; seed++) {
  const S = load(seed), { V, Sim, CHARS, GW, GH, N, EMPTY, BLOCK, idx, DX, DY } = S, H = CHARS.findIndex(c => c.name === 'Seu Pintinho');
  for (const s of V.slots) { s.k = s.i < 2 ? 'h' : '-'; s.ch = s.i === 0 ? H : 0; s.nm = 'J' + s.i; s.peer = null; s.tm = s.i & 1; }
  S.simSetupMatch(MAP, 1, 300, 9, 0, false, false); while (V.ph === 'count') S.simTick(DT);
  const G0 = V.grid.slice(), rows = []; for (let y = 0; y < GH; y++) rows.push([...G0.slice(y * GW, y * GW + GW)].join('')); if (seed === 1 || VERB) console.log('seed', seed, '\n' + rows.join('\n'));
  // distancia real (so casas vazias) e distancia da galinha (vazias + blocos)
  const bfs = (sx, sy, pass) => { const D = new Int16Array(N).fill(-1), Q = [idx(sx, sy)]; D[Q[0]] = 0; for (let h = 0; h < Q.length; h++) { const c = Q[h], x = c % GW, y = (c / GW) | 0; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const n = idx(nx, ny); if (D[n] >= 0 || !pass(G0[n])) continue; D[n] = D[c] + 1; Q.push(n); } } return D; };
  const empties = []; for (let c = 0; c < N; c++) if (G0[c] === EMPTY) empties.push(c);
  for (const pc of empties) for (let dir = 0; dir < 4; dir++) for (const oc of empties) {
    const px = pc % GW, py = (pc / GW) | 0, ox = oc % GW, oy = (oc / GW) | 0; if (pc === oc) continue;
    V.grid.set(G0); V.bombs.length = 0; V.flames.length = 0; V.pus.length = 0; Sim.burn.clear(); Sim.flameGrid.fill(0); V.ph = 'play'; V.el = 0.5; V.t = 250; V.win = -1; V.mwin = -1;
    const a = V.slots[0], o = V.slots[1]; Object.assign(a, { al: 1, x: px, y: py, d: dir, _cdT: 0, _invT: 0, _stunT: 0, stun: 0, shield: 0 }); Object.assign(o, { al: 1, x: ox, y: oy, _invT: 0, _stunT: 0, shield: 0 });
    const ok = S.reqAbility(0, 'a', px, py, dir); tot.n++;
    const hen0 = V.bombs.find(b => b.hen); const setup = `seed${seed} me(${px},${py}) d${dir} opp(${ox},${oy})`;
    if (!ok || !hen0) { tot.nospawn++; if (ex.nospawn.length < 8) ex.nospawn.push(setup + ' ret=' + ok); continue; }
    const sx = hen0.x, sy = hen0.y, dh = bfs(sx, sy, g => g === EMPTY || g === BLOCK)[oc], de = bfs(sx, sy, g => g === EMPTY)[oc];
    const tr = [[+hen0.x.toFixed(2), +hen0.y.toFixed(2)]]; let still = 0, maxStill = 0, lx = hen0.x, ly = hen0.y, moved = 0, tk = 0, boom = null;
    while (V.bombs.includes(hen0) && tk < 400) { S.simTick(DT); if (V.ph !== 'play') V.ph = 'play'; tk++; if (V.bombs.includes(hen0)) { if (hen0.x === lx && hen0.y === ly) { still += DT; maxStill = Math.max(maxStill, still); } else { still = 0; moved += Math.abs(hen0.x - lx) + Math.abs(hen0.y - ly); } lx = hen0.x; ly = hen0.y; boom = [+lx.toFixed(2), +ly.toFixed(2)]; if (tk % 9 === 0) tr.push(boom); } }
    for (let k = 0; k < 40; k++) { S.simTick(DT); if (V.ph !== 'play') V.ph = 'play'; }
    const kill = !o.al, sui = !a.al, key = dh < 0 ? 'x' : dh; const r = byD[key] || (byD[key] = { n: 0, kill: 0, sui: 0 }); r.n++; if (kill) { r.kill++; tot.kill++; } if (sui) { r.sui++; tot.suicide++; if (ex.suicide.length < 6) ex.suicide.push(setup + ' dh=' + dh + ' boom@' + boom); }
    const info = `${setup} spawn(${sx},${sy}) dHen=${dh} dEmpty=${de} life=${(tk * DT).toFixed(2)}s moved=${moved.toFixed(2)} maxStill=${maxStill.toFixed(2)} kill=${kill} traj=${JSON.stringify(tr)}`;
    if (moved < 0.01 && dh > 1) { tot.never++; if (ex.never.length < 10) ex.never.push(info); }
    else if (maxStill > 0.5 && !kill) { tot.stuck++; if (ex.stuck.length < 10) ex.stuck.push(info); }
    else if (!kill && dh > 0 && dh <= 4 && ex.miss.length < 10) ex.miss.push(info);
  }
}
console.log(JSON.stringify(tot)); console.log('por distancia da galinha (casas, passando por blocos) -> n/kill/suicidio'); for (const k of Object.keys(byD)) console.log(' d=' + k, byD[k].n, 'kill', (100 * byD[k].kill / byD[k].n).toFixed(0) + '%', 'sui', (100 * byD[k].sui / byD[k].n).toFixed(0) + '%');
for (const k of Object.keys(ex)) { console.log('--', k); for (const l of ex[k]) console.log('  ', l); }
