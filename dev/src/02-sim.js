// ===================== SIMULAÇÃO (anfitrião / solo) =====================
const Sim = { time: 0, nextId: 1, burn: new Map(), walls: new Map(), beams: [], flameOwn: new Int8Array(N).fill(-1), flameGrid: new Uint8Array(N), phT: 0, shT: 0, endT: 0, mapChoice: -1, order: [0, 1, 2, 3], BG: new Uint8Array(N) };

function rollPU() { if (V.mode >= 2) return rollCoop(); const r = Math.random() * 100; return r < 20 ? 0 : r < 40 ? 1 : r < 64 ? 2 : r < 71 ? 3 : r < 78 ? 4 : r < 83 ? 5 : r < 89 ? 6 : r < 90 ? 7 : r < 93 ? 8 : r < 94 ? 9 : r < 95 ? 10 : r < 97 ? 11 : r < 98.5 ? 12 : 14; }   // velocidade é o item mais comum; bomba de gelo saiu do jogo

function genGrid() {
  if (V.mode) return modeGrid();
  const g = V.grid, keep = new Uint8Array(N);
  for (const s of SPAWNS) for (const d of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = s[0] + d[0], y = s[1] + d[1]; if (inb(x, y)) keep[idx(x, y)] = 1; }
  for (const t of V.tiles.tele) for (const k of [0, 2]) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (Math.abs(x - t[k]) + Math.abs(y - t[k + 1]) <= 2) keep[idx(x, y)] = 1;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const c = idx(x, y);
    if ((x & 1) && (y & 1)) g[c] = PILLAR;
    else if (keep[c] || V.tiles.special[c]) g[c] = EMPTY;
    else g[c] = Math.random() < 0.8 ? BLOCK : EMPTY;
  }
}

function simSetupMatch(mapChoice, diff, time, wins, shuf, teams, rev, mode, soft, pot) {
  V.potT = POTS.includes(pot | 0) ? pot | 0 : POT_T;   // batata quente: segundos até explodir
  V.mode = mode | 0; V.soft = soft ? 1 : 0; V.med = null; V.res = 0;
  Sim.shuf = !!shuf; V.teams = !!teams && !V.mode; V.revOn = !!rev && !V.mode;
  Sim.rt = clamp(time | 0 || ROUND_T, 60, 600); V.wn = clamp(wins | 0 || WINS, 1, 9);
  Sim.mapChoice = mapChoice; V.diff = diff;
  Sim.order = MAPLIST.slice().sort(() => Math.random() - 0.5);
  V.rnd = 0; V.mwin = -1;
  for (const s of V.slots) { s.w = 0; s.kl = 0; s.st = [0, 0, 0]; s.e = [0, 0]; s.md = mkMd(); s.nem = -1; } V.feed = [];
  simStartRound();
}

function simStartRound() {
  V.rnd++; V.epoch++;
  V.map = Sim.mapChoice >= 0 && MAPLIST.includes(Sim.mapChoice) ? Sim.mapChoice : Sim.order[(V.rnd - 1) % Sim.order.length];
  V.tiles = mapTiles(V.map); V.pot = null; V.boss = null; V.door = null; V.mons = []; V.nl = V.mode === 2 ? 1 : V.mode === 3 ? Sim.adv.nl : 0;
  genGrid();
  V.bombs.length = 0; V.flames.length = 0; V.pus.length = 0; Sim.burn.clear(); Sim.walls.clear(); Sim.beams.length = 0; Sim.flameGrid.fill(0);
  const act = V.slots.filter(s => s.k !== '-'), sp = Sim.shuf ? [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5) : null; V.pz = false;
  for (const s of V.slots) {
    const q = SPAWNS[sp && s.k !== '-' ? sp[act.indexOf(s)] : s.i];
    s.al = s.k !== '-' ? 1 : 0; s.x = q[0]; s.y = q[1]; s.d = 0; s.m = 0; s.glove = 0; s.stun = 0; s._stunT = 0; s.curse = 0; s.punch = 0; s.ice = 0; s.rev = 0; s.bnc = 0; s.sw = 0; s._sw = null; s.ink = 0; s._inkT = 0; s._curT = 0; s._shT = 0; s._revT = 0; s._curX = 0; s.tsh = 0; s.rv = 0;
    s.maxB = 1; s.range = 2; s.spd = CHARS[s.ch].k === 1 || CHARS[s.ch].k === 12 ? 1 : 0; s.shield = 0; s.kick = 0; s.pierce = 0; s.inv = 0; s.cd = 0;
    s._cdT = 0; s._invT = 0; s.dashT = 0; s.tl = 0; s.lim = 0; s._gl = null; s.gl = null; s.dn = 0; s.hot = 0; s._pc = -1;   // deslize/gancho da rodada anterior não continua nesta
    s.bot = s.k === 'b' ? { t: Math.random() * 0.4, path: [], goal: -1 } : null;
  }
  V.t = Sim.rt || ROUND_T; V.el = 0; V.sh = 0; V.win = -1; V.ld = null;
  V.ph = 'count'; Sim.phT = 3; V.c = 3; Sim.shT = 0; Sim.endT = 0; Sim.fst = 0;
  modeStart();
}

function burnBlock(c) { const wl = Sim.walls.delete(c); V.grid[c] = BURN; if (Sim.by >= 0 && V.slots[Sim.by]) V.slots[Sim.by].md.blk++; Sim.burn.set(c, { t: 0.62, pu: V.mode === 3 ? advLoot(c) : !wl && Math.random() < 0.5 ? rollPU() : -1 }); }   // muro do poder não solta item
function blastCells(cx, cy, range, pierce, apply) {
  const out = [[cx, cy]];
  for (let d = 0; d < 4; d++) for (let i = 1; i <= range; i++) {
    const x = cx + DX[d] * i, y = cy + DY[d] * i; if (!inb(x, y)) break;
    const c = idx(x, y), g = V.grid[c];
    if (g === PILLAR || g === SOLID) break;
    if (g === BLOCK || g === BURN) {
      if (apply && g === BLOCK) burnBlock(c);
      out.push([x, y]); if (!pierce) break; else continue;
    }
    out.push([x, y]);
    if (apply) {
      for (const b of V.bombs) if (!b.fly && Math.round(b.x) === x && Math.round(b.y) === y && b.fuse > 0.08) b.fuse = 0.08;
      for (let k = V.pus.length - 1; k >= 0; k--) { const p = V.pus[k]; if (p.x === x && p.y === y && !(p.fresh > 0) && p.type !== 16) V.pus.splice(k, 1); }
    }
  }
  return out;
}

function explode(b) {
  const i = V.bombs.indexOf(b); if (i >= 0) V.bombs.splice(i, 1);
  if (b.type === 1 && V.slots[b.o]) V.slots[b.o]._cdT = Math.max(V.slots[b.o]._cdT, Sim.time + CHARS[0].cd);
  const cx = clamp(Math.round(b.x), 0, GW - 1), cy = clamp(Math.round(b.y), 0, GH - 1);
  if (b.type === 2) {   // bomba de gelo: congela, não destrói nem mata
    const ic = blastCells(cx, cy, b.range, false, false); V.flames.push({ id: Sim.nextId++, x: cx, y: cy, cells: ic, ttl: 0.5, ice: 1 });
    for (const s of V.slots) if (s.al && Sim.time >= s._invT && ic.some(q => q[0] === Math.round(s.x) && q[1] === Math.round(s.y))) { s._stunT = Sim.time + 2.2; s.dashT = 0; s.m = 0; }
    return;
  }
  Sim.by = b.o; const cells = blastCells(cx, cy, b.range, b.pierce, true);
  if (b.type === 4) for (const e of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {   // megabomba: pega também as diagonais
    const x = cx + e[0], y = cy + e[1]; if (!inb(x, y)) continue; const c = idx(x, y), g = V.grid[c]; if (g === PILLAR || g === SOLID) continue;
    if (g === BLOCK) burnBlock(c);
    else if (g === EMPTY) { for (const o of V.bombs) if (!o.fly && Math.round(o.x) === x && Math.round(o.y) === y && o.fuse > 0.08) o.fuse = 0.08; for (let k = V.pus.length - 1; k >= 0; k--) { const p = V.pus[k]; if (p.x === x && p.y === y && !(p.fresh > 0) && p.type !== 16) V.pus.splice(k, 1); } }
    V.flames.push({ id: Sim.nextId++, x, y, cells: [[x, y]], ttl: 0.3, o: b.o }); Sim.flameGrid[c] = 1;
  }
  V.flames.push({ id: Sim.nextId++, x: cx, y: cy, cells, ttl: 0.6, o: b.o, bt: b.type }); for (const q of cells) Sim.flameOwn[idx(q[0], q[1])] = b.o;
  for (const c of cells) Sim.flameGrid[idx(c[0], c[1])] = 1; Sim.by = -1;
  for (const s of V.slots) if (s.al && s._pc >= 0 && Sim.time - s._pcT < 0.5) { const here = cells.some(q => q[0] === Math.round(s.x) && q[1] === Math.round(s.y)), was = cells.some(q => idx(q[0], q[1]) === s._pc); if (was && !here) s.md.near++; }   // escapou em cima da hora
  if (V.boss) bossBlast(cells, b.o);
}

function playerAtCell(x, y) { for (const s of V.slots) if (s.al && Math.round(s.x) === x && Math.round(s.y) === y) return s; return null; }

function slideBomb(b, dir, spd, dt) {
  const hz = (dir === 1 || dir === 3), sg = (dir === 0 || dir === 3) ? 1 : -1;
  if (hz) b.y = Math.round(b.y); else b.x = Math.round(b.x);
  let dist = spd * dt, guard = 0;
  while (dist > 1e-5 && guard++ < 6) {
    const a = hz ? b.x : b.y, ca = Math.round(a), rel = (a - ca) * sg;
    if (rel < -1e-5) { const m = Math.min(dist, -rel); if (hz) b.x += sg * m; else b.y += sg * m; dist -= m; continue; }
    const nx = hz ? ca + sg : Math.round(b.x), ny = hz ? Math.round(b.y) : ca + sg;
    if (solidCell(nx, ny) || bombAtCell(nx, ny, b) || playerAtCell(nx, ny)) { if (hz) b.x = ca; else b.y = ca; return false; }
    const m = Math.min(dist, 0.5 - rel + 1e-3); if (hz) b.x += sg * m; else b.y += sg * m; dist -= m;
  }
  return true;
}

function tickBombs(dt) {
  const lane = !!LANES[V.map];
  for (const b of V.bombs.slice()) {
    if (!V.bombs.includes(b)) continue;
    if (b.fly) {
      b.fly.p += dt / 0.55;
      if (b.fly.p >= 1) { b.fly = null; { const hit = playerAtCell(b.x, b.y); if (hit && !b.rvb && Sim.time >= hit._invT) { hit._stunT = Sim.time + 0.9; hit.dashT = 0; hit.m = 0; if (b.type !== 1) b.fuse = Math.max(b.fuse, 2.1); } } if (V.grid[idx(b.x, b.y)] !== EMPTY || Sim.flameGrid[idx(b.x, b.y)] || bombAtCell(b.x, b.y, b)) b.fuse = 0; }
      else continue;
    }
    if (b.hen) henMove(b, dt);
    if (b.type === 3 && b.fuse > 0.32 && !b.fly) { b.ag = (b.ag || 0) + dt; if (b.ag > 0.7) { let hit = 0; for (const o of V.slots) if (o.al && V.mode < 2 && teamOf(o.i) !== teamOf(b.o) && Sim.time >= o._invT && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) < 0.6) hit = 1; for (const o of V.mons) if (o.st !== 4 && o.st !== 7 && Math.abs(o.x - b.x) + Math.abs(o.y - b.y) < 0.7) hit = 1; if (hit) b.fuse = 0.32; } }   // pisou na mina: estoura
    if (b.hop > 0 && !b.fly && (b.hopT -= dt) <= 0) hopBomb(b);
    if (b.sl >= 0) { if (!slideBomb(b, b.sl, b.slSpd, dt)) { if (b.rc > 0) { b.rc--; b.sl = (b.sl + 2) & 3; V.bounceN = (V.bounceN | 0) + 1; continue; } if (b.rc === 0) { b.rc = -1; b.fuse = Math.min(b.fuse, 0.4); } b.sl = -1; if (b.cl) b.fuse = Math.min(b.fuse, Math.max(0.12, 0.7 - (Sim.time - b.born))); } }
    if (b.cl && b.fuse > 0.12) { for (const o of V.slots) if (o.al && o.i !== b.o && V.mode < 2 && Math.abs(o.x - b.x) < 0.75 && Math.abs(o.y - b.y) < 0.75) { b.fuse = 0.12; break; } for (const o of V.mons) if (Math.abs(o.x - b.x) < 0.8 && Math.abs(o.y - b.y) < 0.8) { b.fuse = 0.12; break; } }
    if (b.sl < 0 && !b.hen) { const cd = V.tiles.convAt[idx(clamp(Math.round(b.x), 0, GW - 1), clamp(Math.round(b.y), 0, GH - 1))]; if (cd >= 0) slideBomb(b, cd, 1.5, dt); }
    if (lane && !b.fly && b.fuse > 0.08 && laneHit(b.x, Math.round(b.y), V.el)) b.fuse = 0.08;
    b.fuse -= dt;
    if (b.fuse > 0.08 && Sim.flameGrid[idx(clamp(Math.round(b.x), 0, GW - 1), clamp(Math.round(b.y), 0, GH - 1))]) b.fuse = 0.08;
    if (b.fuse <= 0) explode(b);
  }
}

function henDist(sx, sy, me) {   // galinha: quantos passos ate o adversario alcancavel mais proximo (-1 = nenhum caminho livre). Mesmas regras de henMove; vale no anfitriao e no convidado
  const Q = [idx(sx, sy)], P = new Int16Array(N).fill(-1); P[Q[0]] = 0;
  for (let h = 0; h < Q.length; h++) { const c = Q[h], x = c % GW, y = (c / GW) | 0; if (foeAt(x, y, me)) return P[c]; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (P[n] >= 0 || V.grid[n] !== EMPTY || bombAtCell(nx, ny)) continue; P[n] = P[c] + 1; Q.push(n); } }
  return -1;
}
function henStart(cx, cy, dir, me) {   // casa de onde ela sai: a da frente ou a propria; null = nao da para soltar
  const ax = cx + DX[dir], ay = cy + DY[dir], o = playerAtCell(ax, ay); if (o && teamOf(o.i) !== teamOf(me)) return bombAtCell(cx, cy) ? null : [cx, cy];
  return !solidCell(ax, ay) && !bombAtCell(ax, ay) && !o ? [ax, ay] : bombAtCell(cx, cy) ? null : [cx, cy];
}
function henMove(b, dt) {   // galinha: anda casa a casa pelo caminho mais curto ate o adversario mais proximo
  const bx = Math.round(b.x), by = Math.round(b.y);
  b.ag = (b.ag || 0) + dt; if (b.ag > 0.8) for (const o of foesOf(b.o)) if (Math.abs(o.x - b.x) < 0.7 && Math.abs(o.y - b.y) < 0.7) { b.fuse = Math.min(b.fuse, 0.1); return; }
  if (b.hx == null || (b.x === b.hx && b.y === b.hy)) {   // chegou na casa: decide o proximo passo (antes usava uma folga de 0,05 e, a 60 quadros por segundo, ela nunca saia do lugar)
    b.x = bx; b.y = by; const Q = [idx(bx, by)], P = new Int16Array(N).fill(-1); P[Q[0]] = Q[0]; let goal = -1;
    for (let h = 0; h < Q.length && goal < 0; h++) { const c = Q[h], x = c % GW, y = (c / GW) | 0; for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (P[n] >= 0 || V.grid[n] !== EMPTY || bombAtCell(nx, ny, b)) continue; P[n] = c; if (foeAt(nx, ny, b.o)) { goal = n; break; } Q.push(n); } }
    if (goal < 0) { let bd = 1e9; const w = V.slots[b.o], od = w && w.al ? Math.abs(w.x - bx) + Math.abs(w.y - by) : 99; for (const c of Q) { const x = c % GW, y = (c / GW) | 0; if (od < 99 && c !== Q[0] && Math.abs(w.x - x) + Math.abs(w.y - y) < Math.max(od, 3.5)) continue;   // perdeu o caminho no meio da corrida: nao volta para cima do dono
      for (const o of foesOf(b.o)) { const d = Math.abs(o.x - x) + Math.abs(o.y - y); if (d < bd) { bd = d; goal = c; } } } if (goal < 0 || goal === Q[0]) { b.hx = bx; b.hy = by; return; } } let c = goal; while (P[c] !== Q[0]) c = P[c]; b.hx = c % GW; b.hy = (c / GW) | 0; b.hd = b.hx > bx ? 3 : b.hx < bx ? 1 : b.hy > by ? 0 : 2;
  }
  if (b.hx == null) return; const st = 2.2 * dt, dx = b.hx - b.x, dy = b.hy - b.y; b.x += Math.sign(dx) * Math.min(Math.abs(dx), st); b.y += Math.sign(dy) * Math.min(Math.abs(dy), st);
}
function hopBomb(b) {   // bomba saltitante: pula 2 casas para a frente (ou 1, ou volta) tres vezes
  let L = null; for (const d of [b.hd, (b.hd + 2) & 3]) { for (const k of [2, 1]) { const x = Math.round(b.x) + DX[d] * k, y = Math.round(b.y) + DY[d] * k; if (inb(x, y) && V.grid[idx(x, y)] === EMPTY && !bombAtCell(x, y)) { L = [x, y, k]; b.hd = d; break; } } if (L) break; }
  if (!L) { b.hop = 0; return; } b.hop--; b.hopT = 0.22; b.fly = { fx: Math.round(b.x), fy: Math.round(b.y), p: 0 }; b.x = L[0]; b.y = L[1]; b.fuse = Math.max(b.fuse, b.hop > 0 ? 1.4 : 1.0);
}
function ownBombs(i) { let n = 0; for (const b of V.bombs) if (b.o === i && b.type === 0) n++; return n; }
function punchBomb(b, dir) { if (!b || b.fly) return false; const bx = Math.round(b.x), by = Math.round(b.y), L = findLanding(bx, by, dir); if (!L) return false; b.fly = flyFrom(L, dir); b.x = L[0]; b.y = L[1]; b.sl = -1; b.hx = null; return true; }
function mkBomb(i, x, y, type, fuse) { const s = V.slots[i]; const b = { id: Sim.nextId++, x, y, o: i, fuse, range: s.range, pierce: s.pierce, type, sl: -1, slSpd: 0, fly: null }; V.bombs.push(b); return b; }

function reqBomb(i, cx, cy, auto, dir) {
  const s = V.slots[i]; if (V.ph !== 'play' || !s || !s.al || V.mode === 1) return false; const fd = (dir == null ? s.d : dir) & 3;   // direcao de quem apertou (a do convidado chega junto com o toque)
  cx |= 0; cy |= 0; if (!inb(cx, cy) || Math.abs(cx - s.x) > 1.6 || Math.abs(cy - s.y) > 1.6) return false;
  if (s.stun) return false;
  if (!auto) { const ob = bombAtCell(cx, cy); if (ob && s.glove && ob.type === 0 && !ob.fly && Math.round(s.x) === cx && Math.round(s.y) === cy) { const L = findLanding(cx, cy, fd); if (!L) return false; ob.fly = flyFrom(L, fd); ob.x = L[0]; ob.y = L[1]; ob.sl = -1; return true; } }
  if (s.punch && !auto) { const pb = bombAtCell(cx + DX[fd], cy + DY[fd]); if (pb && !pb.fly && !bombAtCell(cx, cy)) return punchBomb(pb, fd); }
  if (s.curse === 3) return false;
  if (V.grid[idx(cx, cy)] !== EMPTY || bombAtCell(cx, cy)) return false;
  if (s.ice > 0) { s.ice--; const ab = mkBomb(i, cx, cy, 5, FUSE * 1.3); ab.range = 20; ab.pierce = 1; return true; }   // bomba atômica: cruza a arena e atravessa blocos
  if (ownBombs(i) >= s.maxB) return false;
  { const nb = mkBomb(i, cx, cy, 0, FUSE); s.st[0]++; if (s.bnc) { s.bnc = 0; nb.hop = 3; nb.hopT = 0.35; nb.hd = fd; } } return true;
}
function reqRevenge(i, x, y) {
  const s = V.slots[i]; if (V.ph !== 'play' || !s || s.al || !s.rev || Sim.time < s._revT) return false;
  x |= 0; y |= 0; if ((x === -1 || x === GW) && (y === -1 || y === GH)) x = x < 0 ? 0 : GW - 1;   // parado na quina: arremessa da casa ao lado, em vez de o toque nao fazer nada
  if (!((x === -1 || x === GW) !== (y === -1 || y === GH))) return false; if (x < -1 || x > GW || y < -1 || y > GH) return false;
  const dir = y === -1 ? 0 : y === GH ? 2 : x === -1 ? 3 : 1, L = findLanding(x, y, dir); if (!L) return false;
  const b = mkBomb(i, L[0], L[1], 0, FUSE); b.range = 2; b.pierce = 0; b.rvb = 1; b.fly = { fx: x, fy: y, p: 0 }; s._revT = Sim.time + 4; return true;
}

function kickBomb(b, dir) { if (!b || b.fly || b.cl || b.hen) return false;   // clone e galinha nao levam chute: com o item de chute o clone ia de 2 para 8 casas por segundo
  b.sl = dir; b.slSpd = 8; return true; }

function findLanding(cx, cy, dir) {   // devolve [x, y, casas]; passando da borda, continua pelo lado oposto (como no clássico)
  const ok = k => { const x = ((cx + DX[dir] * k) % GW + GW) % GW, y = ((cy + DY[dir] * k) % GH + GH) % GH; return V.grid[idx(x, y)] === EMPTY && !bombAtCell(x, y) ? [x, y, k] : null; };
  for (let k = 3; k <= 3 + Math.max(GW, GH); k++) { const r = ok(k); if (r) return r; }
  for (let k = 2; k >= 1; k--) { const r = ok(k); if (r) return r; }
  return null;
}
function flyFrom(L, dir) { return { fx: L[0] - DX[dir] * L[2], fy: L[1] - DY[dir] * L[2], p: 0 }; }   // origem "virtual": se deu a volta, a bomba entra voando pela borda oposta

function slipSlot(s) {   // escorregou na casca: desliza na direcao em que andava ate bater
  const cx = clamp(Math.round(s.x), 0, GW - 1), cy = clamp(Math.round(s.y), 0, GH - 1), d = s.d & 3; let lx = cx, ly = cy;
  for (let k = 1; k <= 14; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y) || bombAtCell(x, y)) break; const o = playerAtCell(x, y); if (o && o.i !== s.i) break; lx = x; ly = y; }
  const dist = Math.abs(lx - cx) + Math.abs(ly - cy), remote = s.k === 'h' && s.i !== (Game.li | 0) && typeof Game !== 'undefined' && Game.mode === 'host';
  s.m = 0; s.dashT = 0; s.stun = 1; s._stunT = Sim.time + dist / 10 + 0.7; s.pq = (s.pq | 0) + 1; s.px = lx; s.py = ly; if (!remote) s._gl = { x: lx, y: ly, v: 10, t: 2.5 }; if (s.bot) { s.bot.path = []; s.bot.t = 0.4; }
  V.slipFx = { n: (V.slipFx ? V.slipFx.n : 0) + 1, i: s.i };
}
function spitLanding(cx, cy, dir) {
  for (let k = 4; k <= 4 + Math.max(GW, GH); k++) { const x = ((cx + DX[dir] * k) % GW + GW) % GW, y = ((cy + DY[dir] * k) % GH + GH) % GH; if (V.grid[idx(x, y)] === EMPTY && !bombAtCell(x, y)) return [x, y, k]; }
  return findLanding(cx, cy, dir) || [cx, cy, 0];
}
function spitBomb(s, dir) {   // cospe a bomba engolida: voa 4 casas (dando a volta se precisar) e explode logo ao cair
  const cx = clamp(Math.round(s.x), 0, GW - 1), cy = clamp(Math.round(s.y), 0, GH - 1), q = s._sw || { range: 2, pierce: 0 }; s.sw = 0; s._sw = null; s._cdT = Sim.time + CHARS[s.ch].cd;
  const L = spitLanding(cx, cy, dir), b = mkBomb(s.i, L[0], L[1], 6, 0.75); b.range = q.range; b.pierce = q.pierce; if (L[2]) b.fly = flyFrom(L, dir);
}
const RAY_T = 0.85;   // carga do raio
function beamCells(cx, cy, dir, apply) {   // até 6 casas; para em pilar e no primeiro bloco (que quebra)
  const cells = []; for (let k = 1; k <= 5; k++) { const x = cx + DX[dir] * k, y = cy + DY[dir] * k; if (!inb(x, y)) break; const c = idx(x, y), g = V.grid[c]; if (g === PILLAR || g === SOLID || g === BURN) break; cells.push([x, y]); if (g === BLOCK) { if (apply) burnBlock(c); break; } if (apply) { for (const o of V.bombs) if (!o.fly && Math.round(o.x) === x && Math.round(o.y) === y && o.fuse > 0.08) o.fuse = 0.08; for (let q = V.pus.length - 1; q >= 0; q--) if (V.pus[q].x === x && V.pus[q].y === y && !(V.pus[q].fresh > 0) && V.pus[q].type !== 16) V.pus.splice(q, 1); } }
  return cells;
}
function fireCells(cx, cy, dir) {   // sopro: 2 casas a frente + as duas diagonais; virado para pilar ou parede nao sai (o fogo nao da a volta no pilar)
  const out = [], ok = (x, y) => { if (!inb(x, y)) return 0; const g = V.grid[idx(x, y)]; if (g === PILLAR || g === SOLID || g === BURN) return 0; out.push([x, y]); return g === BLOCK ? 1 : 2; }, fx = cx + DX[dir], fy = cy + DY[dir];
  if (!inb(fx, fy) || V.grid[idx(fx, fy)] === PILLAR || V.grid[idx(fx, fy)] === SOLID) return out;
  if (ok(fx, fy) === 2) ok(fx + DX[dir], fy + DY[dir]); ok(fx + DY[dir], fy + DX[dir]); ok(fx - DY[dir], fy - DX[dir]); return out;
}
const FIRE_T = 0.4;
function fireBurst(q) {
  Sim.by = q.o; const cells = fireCells(q.cx, q.cy, q.dir); for (const [x, y] of cells) { const c = idx(x, y); if (V.grid[c] === BLOCK) { burnBlock(c); continue; } for (const o of V.bombs) if (!o.fly && Math.round(o.x) === x && Math.round(o.y) === y && o.fuse > 0.08) o.fuse = 0.08; for (let k = V.pus.length - 1; k >= 0; k--) if (V.pus[k].x === x && V.pus[k].y === y && !(V.pus[k].fresh > 0) && V.pus[k].type !== 16) V.pus.splice(k, 1); }
  for (const c of cells) { V.flames.push({ id: Sim.nextId++, x: c[0], y: c[1], cells: [c], ttl: 0.5, o: q.o, bt: 8 }); Sim.flameGrid[idx(c[0], c[1])] = 2; Sim.flameOwn[idx(c[0], c[1])] = q.o; } Sim.by = -1; if (V.boss) bossBlast(cells, q.o);
}
function tickBeams() { for (let j = Sim.beams.length - 1; j >= 0; j--) { const q = Sim.beams[j]; if (Sim.time < q.t) continue; Sim.beams.splice(j, 1); const s = V.slots[q.o]; if (!s || !s.al) continue; if (q.fire) { fireBurst(q); continue; } Sim.by = q.o; const cells = beamCells(q.cx, q.cy, q.dir, true); Sim.by = -1; if (!cells.length) continue; if (V.boss) bossBlast(cells, q.o); V.flames.push({ id: Sim.nextId++, x: cells[0][0], y: cells[0][1], cells, ttl: 0.4, ice: 2, o: q.o }); for (const c of cells) { Sim.flameGrid[idx(c[0], c[1])] = 1; Sim.flameOwn[idx(c[0], c[1])] = q.o; } } }
function runway(cx, cy, d) { for (let k = 1; k <= 2; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y) || bombAtCell(x, y)) return false; if (k < 2 && playerAtCell(x, y)) return false; } return true; }   // bomba que corre reto precisa de 2 casas livres: menos que isso ela estoura em cima do dono
function reqAbility(i, type, cx, cy, dir) {
  const s = V.slots[i]; if (V.ph !== 'play' || !s || !s.al || s.stun || V.mode === 1) return false;
  cx |= 0; cy |= 0; dir = dir & 3; if (!inb(cx, cy) || Math.abs(cx - s.x) > 1.6 || Math.abs(cy - s.y) > 1.6) return false;
  const ch = CHARS[s.ch].k;
  if (type === 'p') { if (!(s.kick || ch === 3)) return false; return kickBomb(bombAtCell(cx + DX[dir], cy + DY[dir]), dir); }
  if (ch === 0) {
    const rb = V.bombs.find(b => b.o === i && b.type === 1);
    if (rb) { if (rb.fly || rb.fuse > 6.4) return false; rb.fuse = 0; s._cdT = Sim.time + CHARS[0].cd; return true; }
    if (Sim.time < s._cdT || V.grid[idx(cx, cy)] !== EMPTY || bombAtCell(cx, cy)) return false;
    mkBomb(i, cx, cy, 1, 7); return true;
  }
  if (ch === 16 && s.sw) { spitBomb(s, dir); return true; }
  if (Sim.time < s._cdT) return false;
  if (ch === 16) {   // engole a bomba à frente ou embaixo
    const b = bombAtCell(cx + DX[dir], cy + DY[dir]) || bombAtCell(cx, cy); if (!b || b.fly) return false;
    V.bombs.splice(V.bombs.indexOf(b), 1); if (b.type === 1 && V.slots[b.o]) V.slots[b.o]._cdT = Math.max(V.slots[b.o]._cdT, Sim.time + CHARS[0].cd); s.sw = 1; s._sw = { range: Math.max(b.range, 2), pierce: b.pierce }; s._swT = Sim.time + 4; return true;
  }
  if (ch === 1) {
    const L = findLanding(cx, cy, dir); if (!L) return false;
    const b = mkBomb(i, L[0], L[1], 6, FUSE);   // bomba extra: nao gasta a bomba comum
    b.fly = flyFrom(L, dir);
    s._cdT = Sim.time + CHARS[s.ch].cd; return true;
  }
  if (ch === 2) { s._invT = Math.max(s._invT, Sim.time + 0.5); s._cdT = Sim.time + CHARS[2].cd; return true; }
  if (ch === 3) {
    const ax = cx + DX[dir], ay = cy + DY[dir]; const b = bombAtCell(ax, ay);
    if (b) kickBomb(b, dir);
    else if (!solidCell(ax, ay) && !playerAtCell(ax, ay) && ownBombs(i) < s.maxB) { const nb = mkBomb(i, ax, ay, 0, FUSE); nb.sl = dir; nb.slSpd = 8; }
    else return false;
    s._cdT = Sim.time + CHARS[3].cd; return true;
  }
  const cd = CHARS[s.ch].cd;
  if (ch === 4) {   // ímã: puxa para a casa ao lado o adversário que estiver na linha à frente
    for (let k = 1; k <= 7; k++) {
      const x = cx + DX[dir] * k, y = cy + DY[dir] * k; if (solidCell(x, y) || bombAtCell(x, y)) break; const o = playerAtCell(x, y);
      if (o && o.i !== i) {
        if (k === 1 || teamOf(o.i) === teamOf(i) || Sim.time < o._invT) return false;
        o.x = cx + DX[dir]; o.y = cy + DY[dir]; o.m = 0; o.dashT = 0; o._stunT = Sim.time + 0.7; o.pq = (o.pq | 0) + 1; o.px = o.x; o.py = o.y; if (o.bot) { o.bot.path = []; o.bot.t = 0; }
        s._cdT = Sim.time + cd; return true;
      }
    }
    return false;
  }
  if (ch === 5) { if (s.shield && !s.tsh) return false; s.shield = 1; s.tsh = 1; s._shT = Sim.time + 3; s._cdT = Sim.time + cd; return true; }
  if (ch === 6 || ch === 17) { s._invT = Math.max(s._invT, Sim.time + (ch === 17 ? 0.8 : 0.4)); s._cdT = Sim.time + cd; return true; }
  if (ch === 7) {
    const ax = cx + DX[dir], ay = cy + DY[dir]; let b = bombAtCell(ax, ay);
    if (!b) { if (solidCell(ax, ay) || playerAtCell(ax, ay) || ownBombs(i) >= s.maxB) return false; b = mkBomb(i, ax, ay, 0, FUSE); }
    if (!punchBomb(b, dir)) return false; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 12) {   // raio: primeiro mostra a linha (aviso), 0,65 s depois dispara
    const cells = beamCells(cx, cy, dir, false); if (!cells.length) return false;
    V.flames.push({ id: Sim.nextId++, x: cells[0][0], y: cells[0][1], cells, ttl: RAY_T, ice: 3, o: i }); Sim.beams.push({ t: Sim.time + RAY_T, o: i, cx, cy, dir });
    s._cdT = Sim.time + cd; return true;
  }
  if (ch === 14) {   // terremoto: quebra os blocos em volta e atordoa quem está colado
    for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) { const x = cx + ex, y = cy + ey; if (inb(x, y) && V.grid[idx(x, y)] === BLOCK) burnBlock(idx(x, y)); }
    for (const o of V.slots) if (o.al && o.i !== i && teamOf(o.i) !== teamOf(i) && Sim.time >= o._invT && Math.abs(o.x - s.x) <= 1.6 && Math.abs(o.y - s.y) <= 1.6) { o._stunT = Sim.time + 1.4; o.dashT = 0; o.m = 0; }
    s._cdT = Sim.time + cd; return true;
  }
  if (ch === 18) {   // ricochete: bomba disparada em linha reta que quica 2 vezes nas paredes
    const ax = cx + DX[dir], ay = cy + DY[dir]; if (!runway(cx, cy, dir) || V.bombs.some(b => b.o === i && b.rc != null)) return false;
    const b = mkBomb(i, ax, ay, 6, 4.5); b.range = Math.max(2, Math.min(4, s.range)); b.sl = dir; b.slSpd = 7; b.rc = 2; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 19) {   // sopro de fogo: cone curto (2 casas a frente + as duas diagonais)
    const cells = fireCells(cx, cy, dir); if (!cells.length) return false;
    V.flames.push({ id: Sim.nextId++, x: cells[0][0], y: cells[0][1], cells, ttl: FIRE_T, ice: 3, o: i, bt: 8 }); Sim.beams.push({ t: Sim.time + FIRE_T, o: i, cx, cy, dir, fire: 1 });   // puxa o ar: as casas piscam antes de o fogo sair, da tempo de fugir
    s._cdT = Sim.time + cd; return true;
  }
  if (ch === 20) {   // galinha-bomba: persegue o adversario mais proximo por 3 s e explode ao encostar
    if (V.bombs.some(b => b.o === i && b.hen)) return false; const H = henStart(cx, cy, dir, i); if (!H || henDist(H[0], H[1], i) < 0) return false;   // sem caminho livre ate um adversario ela nao sai (e nao gasta a recarga)
    const b = mkBomb(i, H[0], H[1], 9, 2); b.range = 2; b.pierce = 0; b.hen = 1; b.hd = dir; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 21) {   // cartola: os blocos colados (4 lados) viram itens
    let n = 0; for (let d = 0; d < 4; d++) { const x = cx + DX[d], y = cy + DY[d]; if (!inb(x, y)) continue; const c = idx(x, y); if (V.grid[c] !== BLOCK) continue; const wl = Sim.walls.has(c); Sim.by = i; burnBlock(c); Sim.by = -1; const e = Sim.burn.get(c); if (e) { e.t = 0.3; if (e.pu < 0) e.pu = wl || V.mode === 3 ? -1 : rollPU(); e.magic = 1; } n++; }
    if (!n) return false; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 15) {   // clone-bomba: corre reto e explode ao bater
    const ax = cx + DX[dir], ay = cy + DY[dir]; if (!runway(cx, cy, dir) || V.bombs.some(b => b.o === i && b.type === 7)) return false;
    const b = mkBomb(i, ax, ay, 7, 3.6); b.born = Sim.time; b.range = Math.max(2, s.range); b.sl = dir; b.slSpd = 2.0; b.cl = 1; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 13) {   // bombardeio: três bombas extras caem 2, 3 e 4 casas à frente
    let n = 0; for (let k = 2; k <= 4; k++) { const x = cx + DX[dir] * k, y = cy + DY[dir] * k; if (!inb(x, y) || V.grid[idx(x, y)] !== EMPTY || bombAtCell(x, y)) continue; const b = mkBomb(i, x, y, 6, FUSE * 1.15 + n * 0.15); b.range = 2; b.pierce = 0; b.fly = { fx: cx, fy: cy, p: 0 }; n++; }
    if (!n) return false; s._cdT = Sim.time + cd; return true;
  }
  if (ch === 8 || ch === 10) {   // mina invisível / megabomba: bomba extra na própria casa
    const ty = ch === 8 ? 3 : 4; if (V.grid[idx(cx, cy)] !== EMPTY || bombAtCell(cx, cy) || V.bombs.filter(b => b.o === i && b.type === ty).length >= (ch === 8 ? 2 : 1)) return false;
    mkBomb(i, cx, cy, ty, ch === 8 ? 7 : FUSE); s._cdT = Sim.time + cd; return true;
  }
  if (ch === 9) {   // muro temporário na casa à frente
    const ax = cx + DX[dir], ay = cy + DY[dir]; if (!inb(ax, ay)) return false; const c = idx(ax, ay);
    if (V.grid[c] !== EMPTY || bombAtCell(ax, ay) || playerAtCell(ax, ay) || Sim.flameGrid[c]) return false;
    for (let k = V.pus.length - 1; k >= 0; k--) if (V.pus[k].x === ax && V.pus[k].y === ay) return false;
    V.grid[c] = BLOCK; Sim.walls.set(c, Sim.time + 5); s._cdT = Sim.time + cd; return true;
  }
  if (ch === 11) {   // terremoto: atordoa os adversários colados
    for (const o of V.slots) if (o.al && o.i !== i && teamOf(o.i) !== teamOf(i) && Sim.time >= o._invT && Math.abs(o.x - s.x) <= 1.6 && Math.abs(o.y - s.y) <= 1.6) { o._stunT = Sim.time + 1.3; o.dashT = 0; o.m = 0; }
    s._cdT = Sim.time + cd; return true;
  }
  return false;
}

function applyPU(s, t) {
  if (t === 0) s.maxB = Math.min(6, s.maxB + 1); else if (t === 1) s.range = Math.min(7, s.range + 1);
  else if (t === 2) s.spd = Math.min(6, s.spd + 1); else if (t === 3) { s.shield = 1; s.tsh = 0; } else if (t === 4) s.kick = 1; else if (t === 5) s.pierce = 1; else if (t === 6) s.glove = 1; else if (t === 7) { s.curse = 1 + ((Math.random() * 4) | 0); s._curT = Sim.time + 10; s._curX = Sim.time + 1; } else if (t === 8) s.punch = 1; else if (t === 9) s.ice = 1;
  else if (t === 15) { s.star = Sim.time + 8; s._invT = Math.max(s._invT, s.star); }   // estrela (só na missão): nada machuca e encostar elimina
  else if (t === 16) { s.lv = Math.min(Sim.adv.lv, (s.lv | 0) + 1); if (advN() < 2) V.lv = Math.min(Sim.adv.lv, V.lv + 1); }
  else if (t === 14) s.bnc = 1;   // bomba saltitante: a proxima bomba pula 3 vezes
  else if (t === 12) { const px = clamp(Math.round(s.x), 0, GW - 1), py = clamp(Math.round(s.y), 0, GH - 1); if (!V.pus.some(q => q.type === 13 && q.x === px && q.y === py)) V.pus.push({ x: px, y: py, type: 13, o: s.i, fresh: 1.1 }); }   // casca de banana fica no chao, visivel para todos
  else if (t === 11) { for (const q of V.slots) if (q.al && q.i !== s.i && teamOf(q.i) !== teamOf(s.i)) q._inkT = Sim.time + 3; }   // bomba de tinta: suja a tela de todos os adversários
  else if (t === 10) {   // ladrão: rouba os itens do adversário mais próximo
    let o = null, bd = 1e9; for (const q of V.slots) if (q.al && q.i !== s.i && teamOf(q.i) !== teamOf(s.i)) { const d = Math.abs(q.x - s.x) + Math.abs(q.y - s.y) + (q.maxB > 1 || q.range > 2 || q.spd > 0 || q.kick || q.pierce || q.glove || q.punch || q.ice || q.bnc || (q.shield && !q.tsh) ? 0 : 99); if (d < bd) { bd = d; o = q; } }
    if (o) { if (o.maxB > 1) { o.maxB--; s.maxB = Math.min(6, s.maxB + 1); } if (o.range > 2) { o.range--; s.range = Math.min(7, s.range + 1); } if (o.spd > 0) { o.spd--; s.spd = Math.min(6, s.spd + 1); } for (const f of ['kick', 'pierce', 'glove', 'punch', 'ice', 'bnc']) if (o[f]) { o[f] = 0; s[f] = 1; } if (o.shield && !o.tsh) { o.shield = 0; s.shield = 1; s.tsh = 0; } }
  }
}
function killSlot(s, by) { by = by == null ? -1 : by; s.sw = 0; s._sw = null; s.st[1]++; if (by === s.i) { s.st[2]++; s.md.self++; } if (!Sim.fst) { Sim.fst = 1; s.md.first++; } if (by >= 0 && by !== s.i && V.slots[by] && teamOf(by) !== teamOf(s.i)) { if (V.slots[by].nem === s.i) { V.slots[by].md.ven++; V.slots[by].nem = -1; } s.nem = by; } if (V.mode >= 2) { s.md.down++; if (V.mode === 2) s.dn = 0.01; } V.feed.push({ id: Sim.nextId++, k: by, v: s.i }); if (V.feed.length > 6) V.feed.shift(); if (by >= 0 && by !== s.i && V.slots[by] && teamOf(by) !== teamOf(s.i)) V.slots[by].kl = (V.slots[by].kl | 0) + 1; s.al = 0; s.m = 0; s.dashT = 0; s.curse = 0; s.stun = 0; V.ld = [s.x, s.y]; if (V.revOn && s.k === 'h' && s.i === (Game.li | 0) && Game.mode !== 'client') { perimStart(s); s.rv = 1; } s._revT = Sim.time + 1.5; }

function hurtSlot(s, by) { if (Sim.time < s._invT || !s.al) return false; if (s.shield) { const own = s.tsh; s.shield = 0; s.tsh = 0; s._invT = Sim.time + (own ? 0.7 : 1.6); return false; } killSlot(s, by); return true; }
function endRound(w) {
  V.win = w ? w.i : -1;
  if (w) { for (const o of V.slots) if (o.k !== '-' && o !== w && V.teams && teamOf(o.i) === teamOf(w.i)) o.w++; w.w++; if (w.w >= V.wn) V.mwin = w.i; }
  if (V.mwin < 0 && V.rnd >= V.wn * 4) { const o = V.slots.filter(s => s.k !== '-').sort((a, b) => b.w - a.w); const o2 = V.teams ? o.find(q => teamOf(q.i) !== teamOf(o[0].i)) : o[1]; V.mwin = (o2 && o[0].w === o2.w) ? -2 : o[0].i; }
  V.ph = 'rend'; Sim.phT = 8; if (V.mwin !== -1) V.med = medals();
}

function simTogglePause(i) { if (V.ph !== 'play' && V.ph !== 'count') return; const n = performance.now(); if (n - (Sim.pzAt || 0) < 400) return; Sim.pzAt = n; V.pz = !V.pz; V.pzBy = i; }
function simTick(dt) {
  if (V.pz) return;
  Sim.time += dt;
  if (V.ph === 'count') { Sim.phT -= dt; V.c = Math.max(1, Math.ceil(Sim.phT)); if (Sim.phT <= 0) V.ph = 'play'; return; }
  if (V.ph === 'rend') {
    Sim.phT -= dt;
    for (let i = V.flames.length - 1; i >= 0; i--) { V.flames[i].ttl -= dt; if (V.flames[i].ttl <= 0) V.flames.splice(i, 1); }
    tickBurn(dt);
    if (Sim.phT <= 0) { if (V.mwin !== -1) { V.ph = 'mend'; if (typeof rankUpdate === 'function') rankUpdate(); } else simStartRound(); }
    return;
  }
  if (V.ph !== 'play') return;
  V.t = Math.max(0, V.t - dt); V.el += dt;
  for (const s of V.slots) { s.cd = Math.max(0, s._cdT - Sim.time); s.inv = Sim.time < s._invT ? 1 : 0; s.stun = Sim.time < s._stunT ? 1 : 0; if (s.al && s.k === 'b') { if (s.stun) s.m = 0; else botUpdate(s, dt); } }
  if (V.mode) modeTick(dt);
  tickBombs(dt);
  for (let i = V.flames.length - 1; i >= 0; i--) { V.flames[i].ttl -= dt; if (V.flames[i].ttl <= 0) V.flames.splice(i, 1); }
  Sim.flameGrid.fill(0); tickBeams(); for (const f of V.flames) if (!f.ice || f.ice === 2) for (const c of f.cells) { const q = idx(c[0], c[1]); Sim.flameGrid[q] = f.bt === 8 && (!Sim.flameGrid[q] || (Sim.flameGrid[q] === 2 && Sim.flameOwn[q] === f.o)) ? 2 : 1; Sim.flameOwn[q] = f.o == null ? -1 : f.o; }   // 2 = so sopro de um mesmo dono
  tickBurn(dt);
  for (const p of V.pus) if (p.fresh > 0) p.fresh -= dt;
  // encolhimento da arena
  if (!V.mode && V.t <= SHRINK_AT && V.slots.filter(s => s.k !== '-' && s.al).length > 1) {
    Sim.shT -= dt;
    while (Sim.shT <= 0 && V.sh < N - 9) {   // o miolo 3x3 nunca fecha: evita empate por esmagamento duplo
      const c = SPIRAL[V.sh++]; if (V.grid[c] === PILLAR) continue;
      V.grid[c] = SOLID; Sim.burn.delete(c); Sim.shT += 0.36;
      const x = c % GW, y = (c / GW) | 0;
      for (let k = V.pus.length - 1; k >= 0; k--) if (V.pus[k].x === x && V.pus[k].y === y) V.pus.splice(k, 1);
      for (const b of V.bombs) if (!b.fly && Math.round(b.x) === x && Math.round(b.y) === y) b.fuse = 0;
    }
  }
  for (const s of V.slots) {
    s.rev = (!s.al && V.revOn && s.k === 'h' && V.t > SHRINK_AT) ? 1 : 0; if (s.rev) s.cd = Math.max(0, s._revT - Sim.time);
    if (!s.al) { s._gl = null; continue; }
    if (s._gl) { const g = s._gl, dx = g.x - s.x, dy = g.y - s.y, d = Math.abs(dx) + Math.abs(dy), st = g.v * dt; if (d <= st || (g.t -= dt) <= 0) { s.x = g.x; s.y = g.y; s._gl = null; } else { s.x += Math.sign(dx) * Math.min(Math.abs(dx), st); s.y += Math.sign(dy) * Math.min(Math.abs(dy), st); } s.m = 0; }
    const cx = clamp(Math.round(s.x), 0, GW - 1), cy = clamp(Math.round(s.y), 0, GH - 1), c = idx(cx, cy);
    if (s._nc !== c) { s._pc = s._nc == null ? -1 : s._nc; s._pcT = Sim.time; s._nc = c; }
    if (s.curse) {
      if (Sim.time > s._curT) s.curse = 0;
      else { if (s.curse === 4 && Sim.time > (s._autoT || 0)) { s._autoT = Sim.time + 0.45; reqBomb(s.i, cx, cy, true); }
        if (Sim.time > s._curX) for (const o of V.slots) if (o !== s && o.al && !o.curse && Sim.time > o._curX && Math.round(o.x) === cx && Math.round(o.y) === cy) { o.curse = s.curse; o._curT = s._curT; o._curX = Sim.time + 1.5; s.curse = 0; s._curX = Sim.time + 1.5; break; } }
    }
    if (s.tsh && Sim.time > s._shT) { s.tsh = 0; s.shield = 0; }
    if (s.sw && Sim.time > s._swT) spitBomb(s, s.d);
    s.ink = Sim.time < (s._inkT || 0) ? 1 : 0;
    for (let k = V.pus.length - 1; k >= 0; k--) { const p = V.pus[k]; if (p.x !== cx || p.y !== cy) continue;
      if (p.type === 13) { if (teamOf(p.o) !== teamOf(s.i) && !(p.fresh > 0) && Sim.time >= s._invT) { V.pus.splice(k, 1); slipSlot(s); } continue; }
      if (p.type === 16 && (V.mode !== 3 || lvFull(s))) continue; applyPU(s, p.type); V.pus.splice(k, 1); s.md.it++; }
    if (V.grid[c] === SOLID) { killSlot(s); continue; }
    const hitCar = laneHit(s.x, cy, V.el);
    const lethal = (Sim.flameGrid[c] && !(Sim.flameGrid[c] === 2 && Sim.flameOwn[c] === s.i) && !(V.mode >= 2 && Sim.flameOwn[c] >= 0 && Sim.flameOwn[c] !== s.i)) || hitCar || (V.tiles.spkAt[c] && spikeState(cx, cy, V.el) === 2);
    if (lethal && Sim.time >= s._invT && !(V.mode === 1 && !hitCar)) { if (hitCar && !Sim.flameGrid[c] && !s.shield) s.md.run++; hurtSlot(s, Sim.flameGrid[c] ? Sim.flameOwn[c] : -1); }
  }
  if (V.mode) { modeEnd(dt); return; }
  const alive = V.slots.filter(s => s.k !== '-' && s.al), sides = new Set(alive.map(s => teamOf(s.i))).size;
  if (V.t <= 0 && sides > 1) { endRound(null); return; }   // tempo esgotado com mais de um lado vivo: empate
  if (sides <= 1) { Sim.endT += dt; if (Sim.endT > 0.25) endRound(alive[0] || null); } else Sim.endT = 0;
}

function tickBurn(dt) {
  // chuva de itens: a cada 9 s cai um item numa casa livre (no maximo 9 soltos na arena)
  if (V.ph === 'play' && !(V.mode & 1)) { if (!(Sim.dropT > Sim.time - 30)) Sim.dropT = Sim.time + 7; if (Sim.time >= Sim.dropT) { Sim.dropT = Sim.time + 9; if (V.pus.filter(q => q.type !== 13).length < 9) for (let n = 0; n < 30; n++) { const x = (Math.random() * GW) | 0, y = (Math.random() * GH) | 0, c = idx(x, y); if (V.grid[c] !== EMPTY || Sim.flameGrid[c] || bombAtCell(x, y) || playerAtCell(x, y) || V.pus.some(q => q.x === x && q.y === y)) continue; V.pus.push({ x, y, type: rollPU(), fresh: 0.35 }); break; } } }
  for (const [c, t] of Sim.walls) { if (V.grid[c] !== BLOCK) Sim.walls.delete(c); else if (Sim.time >= t) burnBlock(c); }
  for (const [c, o] of Sim.burn) {
    o.t -= dt;
    if (o.t <= 0) { if (V.grid[c] === BURN) { V.grid[c] = EMPTY; if (V.door && V.door.c === c) V.door.on = 1; else if (o.pu >= 0) V.pus.push({ x: c % GW, y: (c / GW) | 0, type: o.pu, fresh: 0.35 }); } Sim.burn.delete(c); }
  }
}

// ---------------- Bots ----------------
const SPI = new Int16Array(N); SPIRAL.forEach((c, i) => { SPI[c] = i; });   // em que ordem cada casa fecha no encolhimento
function botNear(x, y, own) { for (const o of V.slots) if (o.al && o.i !== own && Math.abs(o.x - x) + Math.abs(o.y - y) < 1.8) return true; return false; }
function botRico(b, x, y, me, L) {   // ricochete: onde e quando ela vai parar, com o corredor de agora (eu fora do caminho, ou no caminho)
  const run = (d, self) => { let k = 0; for (;;) { const px = x + DX[d] * (k + 1), py = y + DY[d] * (k + 1); if (solidCell(px, py) || bombAtCell(px, py, b)) return k; const o = playerAtCell(px, py); if (o && (o.i !== me || self)) return k; k++; } };
  for (const self of [0, 1]) { const A = run(b.sl, self), B = run((b.sl + 2) & 3, self), e = b.rc & 1 ? -B : A, f = Math.min(b.fuse, (A + b.rc * (A + B)) / b.slSpd + 0.4); L.push({ x: x + DX[b.sl] * e, y: y + DY[b.sl] * e, f, r: b.range, p: b.pierce, g: 1 }); }
}
function dangerMap(extra, me) {
  const D = new Float32Array(N).fill(Infinity), BG = Sim.BG; BG.fill(0);
  if (LANES[V.map]) LANES[V.map].forEach((l, i) => { const q = carState(V.el, i); if (q.w) for (let x = 0; x < GW; x++) { const a = laneX(q, x); if (!q.on || a > q.x - q.bk - 0.2) D[idx(x, l.y)] = q.on ? Math.max(0, (a - q.x - q.fr) / q.v) : q.eta + (a + 1.5 - q.fr) / q.v; } });   // a faixa fica perigosa quando algo vem vindo
  const L = [];
  for (const b of V.bombs) {
    const x = clamp(Math.round(b.x), 0, GW - 1), y = clamp(Math.round(b.y), 0, GH - 1);
    if (!b.fly) BG[idx(x, y)] = 1;   // a bomba ocupa a casa mesmo quando o bot ainda não percebeu o perigo (antes ele ficava empurrando a bomba)
    if (b.type === 3 && me != null && teamOf(b.o) !== teamOf(me) && b.fuse > [0, 0.8, 0.8][V.diff]) continue;   // mina invisível: o adversário só desconfia no fim do pavio (no fácil, nunca)
    if (V.diff === 0 && me != null && b.o !== me && !b.fly && b.fuse > (V.soft ? 0.85 : 1.1)) continue;   // fácil: o bot só percebe a bomba dos outros quando ela está perto de explodir
    if (b.cl && b.sl >= 0 && (b.o === me || V.diff === 2)) {   // clone em movimento: pode explodir em qualquer casa do corredor
      for (let k = 1; k <= 7; k++) { const px = x + DX[b.sl] * k, py = y + DY[b.sl] * k; if (solidCell(px, py) || bombAtCell(px, py, b)) break; const o = playerAtCell(px, py), nx = px + DX[b.sl], ny = py + DY[b.sl]; if ((o && o.i !== b.o) || (o && o.i !== me) || solidCell(nx, ny) || bombAtCell(nx, ny, b) || botNear(px, py, b.o)) L.push({ x: px, y: py, f: k / b.slSpd + 0.12, r: b.range, p: b.pierce }); if (o && o.i !== me) break; }
      if (botNear(x, y, b.o)) L.push({ x, y, f: 0.35, r: b.range, p: b.pierce });
    }
    if (b.rc >= 0 && b.sl >= 0 && (b.o === me || V.diff === 2)) botRico(b, x, y, me, L);
    if (b.hen && (b.o === me || V.diff > 0)) {   // galinha: explode em cima de quem ela alcancar; quem e perseguido foge dela
      if (b.o === me) { for (const o of V.slots) if (o.al && teamOf(o.i) !== teamOf(me)) { const k = Math.abs(o.x - b.x) + Math.abs(o.y - b.y); if (k <= b.fuse * 2.2 + 0.7) L.push({ x: Math.round(o.x), y: Math.round(o.y), f: Math.max(0.3, (k - 0.7) / 2.2 + 0.1), r: 2, p: 0 }); if (k < 2.2) L.push({ x, y, f: Math.max(0.3, (k - 0.7) / 5 + 0.1), r: 2, p: 0 }); } }
      else L.push({ x, y, f: Math.min(b.fuse, 0.8), r: 2, p: 0 });
    }
    if (!b.fly && b.sl < 0 && V.tiles.convAt[idx(x, y)] >= 0) {
      let px = x, py = y, n = Math.round(Math.min(b.fuse, 3) * 1.5);
      while (n-- > 0) { const d = V.tiles.convAt[idx(px, py)]; if (d < 0) break; const nx = px + DX[d], ny = py + DY[d]; if (solidCell(nx, ny) || bombAtCell(nx, ny, b)) break; px = nx; py = ny; L.push({ x: px, y: py, f: b.fuse, r: b.range, p: b.pierce }); }
    }
    L.push({ x, y, f: b.type === 1 ? Math.min(b.fuse, b.o === me ? 1.5 : 1.0) : b.fuse + (b.fly ? (1 - b.fly.p) * 0.55 : 0), r: b.range, p: b.pierce });
  }
  if (extra) for (const q of [].concat(extra)) { L.push(Object.assign({}, q)); if (!q.g) BG[idx(q.x, q.y)] = 1; }   // g: lugar previsto da explosao, ainda sem bomba no caminho
  const cs = L.map(b => blastCells(b.x, b.y, b.r, b.p, false));
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++)
    if (i !== j && L[j].f > L[i].f + 0.05 && cs[i].some(q => q[0] === L[j].x && q[1] === L[j].y)) L[j].f = L[i].f + 0.05;
  for (let i = 0; i < L.length; i++) for (const q of cs[i]) { const c = idx(q[0], q[1]); if (L[i].f < D[c]) D[c] = L[i].f; }
  for (let c = 0; c < N; c++) if (Sim.flameGrid[c]) D[c] = 0;
  for (const q of Sim.beams) if (q.o === me || V.diff === 2 || (V.diff === 1 && q.t - Sim.time < 0.6)) for (const e of q.fire ? fireCells(q.cx, q.cy, q.dir) : beamCells(q.cx, q.cy, q.dir, false)) { const c = idx(e[0], e[1]); D[c] = Math.min(D[c], Math.max(0, q.t - Sim.time)); }   // raio carregando: sai da linha (inclusive da própria)
  for (const s of V.tiles.spk) { const c = idx(s[0], s[1]), ph = spikePhase(s[0], s[1], V.el), e = ph < 3.5 ? 3.5 - ph : 0; if (e < 1.6) D[c] = Math.min(D[c], e); }
  if (V.mode >= 2) { const Z = Math.floor; for (const m of V.mons) for (const [a, b] of [[m.x, m.y], [m.gx, m.gy], [m.gx + DX[m.d], m.gy + DY[m.d]], [m.gx + 2 * DX[m.d], m.gy + 2 * DY[m.d]]]) for (const x of [Z(a), Math.ceil(a)]) for (const y of [Z(b), Math.ceil(b)]) if (inb(x, y)) D[idx(x, y)] = Math.min(D[idx(x, y)], 0.3); for (const f of V.flames) if (f.ice === 3) for (const c of f.cells) D[idx(c[0], c[1])] = Math.min(D[idx(c[0], c[1])], f.ttl); }   // robô de teste que joga a aventura (dev/test/modos.mjs)
  if (!V.mode && V.t <= SHRINK_AT + 3) { let k = 0, t = Math.max(0, V.t - SHRINK_AT) + Math.max(0, Sim.shT); for (let j = V.sh; j < N - 9 && k < 6; j++) { const c = SPIRAL[j]; if (V.grid[c] === PILLAR) continue; D[c] = Math.min(D[c], t + 0.36 * k); k++; } }
  return D;
}

function bfs(sx, sy, D, sp, mg) {
  if (mg === undefined) mg = 0.4;
  const dist = new Int16Array(N).fill(-1), prev = new Int16Array(N).fill(-1), q = [idx(sx, sy)]; dist[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % GW, y = (c / GW) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue; const n = idx(nx, ny);
      if (dist[n] >= 0 || V.grid[n] !== EMPTY || Sim.BG[n]) continue;
      const arr = (dist[c] + 1) / sp;
      if (D[n] !== Infinity && D[n] <= arr + mg) continue;
      const to = V.tiles.teleTo[n];
      if (to >= 0 && V.grid[to] === EMPTY) {   // portal: quem pisa sai do outro lado (antes o bot caía de volta no próprio fogo)
        if (dist[to] < 0 && !Sim.BG[to] && !(D[to] !== Infinity && D[to] <= arr + mg)) { dist[to] = dist[c] + 1; prev[to] = n; prev[n] = c; q.push(to); }
        continue;
      }
      dist[n] = dist[c] + 1; prev[n] = c; q.push(n);
    }
  }
  return { dist, prev };
}
function pathFrom(R, c0, c) { const p = []; while (c !== c0 && c >= 0) { p.unshift([c % GW, (c / GW) | 0]); c = R.prev[c]; } return p; }
function nearestSafe(R, D) { let best = -1, bd = 1e9; for (let c = 0; c < N; c++) if (R.dist[c] >= 0 && D[c] === Infinity && R.dist[c] < bd) { bd = R.dist[c]; best = c; } return best; }

// depois de soltar estas bombas, dá tempo de fugir? devolve { path, goal } ou null
function botEscape(s, extra, f) {
  const cx = Math.round(s.x), cy = Math.round(s.y), sp = speedOf(s), c0 = idx(cx, cy), D2 = dangerMap(extra, s.i); if (D2[c0] === Infinity) return { path: [], goal: c0 };
  const R2 = bfs(cx, cy, D2, sp), esc = nearestSafe(R2, D2);
  return esc < 0 || R2.dist[esc] / sp > f - 0.55 ? null : { path: pathFrom(R2, c0, esc), goal: esc };
}
// teleporte ou gancho pronto que termina em casa segura: devolve a direção, ou -1
function botJump(s, D) {
  const k = CHARS[s.ch].k, cx = Math.round(s.x), cy = Math.round(s.y); if (s.cd > 0 || (k !== 6 && k !== 17)) return -1;
  let best = -1, bn = 0;
  for (let d = 0; d < 4; d++) { const tg = k === 6 ? blinkTarget(cx, cy, d) : hookTarget(cx, cy, d); if (!tg || D[idx(tg[0], tg[1])] < Infinity) continue; let n = 0; const R = bfs(tg[0], tg[1], D, speedOf(s)); for (let c = 0; c < N; c++) if (R.dist[c] >= 0) n++; if (n > bn) { bn = n; best = d; } }   // o lado com mais espaço para andar
  return best;
}
// a próxima bomba do bot: se ele tem a atômica, é ela que sai
function botNext(s, x, y, remote) { return !remote && s.ice > 0 ? { x, y, f: FUSE * 1.3, r: 20, p: 1 } : { x, y, f: remote ? 1.5 : FUSE, r: s.range, p: s.pierce }; }
function botTryBomb(s, remote, atk) {
  const cx = Math.round(s.x), cy = Math.round(s.y), q = botNext(s, cx, cy, remote), E = botEscape(s, q, q.f);
  const sh = atk && V.diff === 2 && CHARS[s.ch].k === 5 && s.cd <= 0 && !s.shield;   // Guardiao: bomba queima-roupa e escudo na hora da explosao
  if (!E && !sh && !(atk && botJump(s, dangerMap(q, s.i)) >= 0)) return false;   // sem saída a pé, só ataca se puder saltar para longe
  const ok = remote ? reqAbility(s.i, 'a', cx, cy, s.d) : reqBomb(s.i, cx, cy);
  if (ok && E) { s.bot.path = E.path; s.bot.goal = E.goal; } else if (ok && !sh) botLeap(s, dangerMap(null, s.i));
  return ok;
}

function botLeap(s, D) {   // executa o teleporte ou o gancho
  const d = botJump(s, D), cx = Math.round(s.x), cy = Math.round(s.y); if (d < 0) return false; const hk = CHARS[s.ch].k === 17, tg = hk ? hookTarget(cx, cy, d) : blinkTarget(cx, cy, d);
  if (!reqAbility(s.i, 'a', cx, cy, d)) return false; s.bot.path = []; s.d = d;
  if (hk) { s.x = cx; s.y = cy; s._gl = { x: tg[0], y: tg[1], v: 13, t: 1.2 }; s.bot.t = 0.5; } else { s.x = tg[0]; s.y = tg[1]; }
  return true;
}
function botDig(s, idle, D) {   // sem ninguem por perto: gasta o poder pronto abrindo caminho (Cometa, Camaleoa, As e Prisma)
  const k = CHARS[s.ch].k, b = s.bot, cx = Math.round(s.x), cy = Math.round(s.y), blk = C => C.reduce((a, q) => a + (V.grid[idx(q[0], q[1])] === BLOCK ? 1 : 0), 0);
  if (k === 8 && idle > 1 && !Sim.BG[idx(cx, cy)] && blk(blastCells(cx, cy, s.range, s.pierce, false)) >= 1) { const E = botEscape(s, { x: cx, y: cy, f: FUSE * 1.4, r: s.range, p: s.pierce }, FUSE * 1.4); if (E && reqAbility(s.i, 'a', cx, cy, s.d)) { b.path = E.path; b.goal = E.goal; return true; } }
  if (k === 1 && idle > 1) for (let d = 0; d < 4; d++) { const L = findLanding(cx, cy, d); if (!L || blk(blastCells(L[0], L[1], s.range, s.pierce, false)) < 1) continue; const E = botEscape(s, { x: L[0], y: L[1], f: FUSE + 0.5, r: s.range, p: s.pierce }, FUSE + 0.5); if (E && reqAbility(s.i, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return true; } }
  if (k === 13 && idle > 4) for (let d = 0; d < 4; d++) { const X = []; let n = 0; for (let j = 2; j <= 4; j++) { const x = cx + DX[d] * j, y = cy + DY[d] * j; if (inb(x, y) && V.grid[idx(x, y)] === EMPTY) { X.push({ x, y, f: FUSE * 1.15 + 0.5, r: 2, p: 0 }); n += blk(blastCells(x, y, 2, 0, false)); } } if (n < 3) continue; const E = botEscape(s, X, FUSE * 1.15); if (E && reqAbility(s.i, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return true; } }
  if (k === 12 && idle > 6) for (let d = 0; d < 4; d++) if (blk(beamCells(cx, cy, d, false)) && reqAbility(s.i, 'a', cx, cy, d)) { s.d = d; botHold(s); return true; }
  return false;
}
function botHold(s) { s.bot.path = []; s.bot.goal = -1; s.bot.t = 0; }   // usou o poder: larga o caminho antigo (que podia passar pelo proprio fogo) e pensa de novo
function botPlan(s) {
  if (V.mode === 1) return botPotato(s);
  const b = s.bot, me = s.i, cx = Math.round(s.x), cy = Math.round(s.y), c0 = idx(cx, cy), sp = speedOf(s);
  if (V.soft && Math.random() < 0.13) { b.path = []; b.t += 0.5; return; }   // fácil: de vez em quando ele simplesmente se distrai (e às vezes isso custa caro)
  let D, R;
  const enemies = V.mode >= 2 ? foesOf(me) : V.slots.filter(o => o.al && o.i !== me && teamOf(o.i) !== teamOf(me));
  const hitsEnemy = cells => { for (const q of cells) for (const e of enemies) if (Math.round(e.x) === q[0] && Math.round(e.y) === q[1]) return true; return false; };
  const skill = V.diff > 0 || Math.random() < (V.soft ? 0.1 : 0.3);
  // habilidades
  if (CHARS[s.ch].k === 0) {
    const rb = V.bombs.find(q => q.o === me && q.type === 1);
    if (rb && !rb.fly) {
      const cells = blastCells(Math.round(rb.x), Math.round(rb.y), rb.range, rb.pierce, false);
      if (hitsEnemy(cells) || rb.fuse < 5.4) {
        const f0 = rb.fuse; rb.fuse = 0; const Dx = dangerMap(null, me); rb.fuse = f0;
        const ok = (x, y) => Dx[idx(x, y)] > 0.7;
        if (ok(Math.floor(s.x), Math.floor(s.y)) && ok(Math.ceil(s.x), Math.ceil(s.y)) && b.path.slice(0, 3).every(t => ok(t[0], t[1]))) reqAbility(me, 'a', cx, cy, s.d);
      }
    }
  }
  D = dangerMap(null, me); R = bfs(cx, cy, D, sp);
  if (CHARS[s.ch].k === 16 && s.sw) {   // com uma bomba na barriga: cospe quando acerta alguém ou, no fim do prazo, para o lado mais seguro
    const late = s._swT - Sim.time < 0.7; let sd = -1;
    for (let d = 0; d < 4; d++) { const L = spitLanding(cx, cy, d), q = { x: L[0], y: L[1], f: 1.3, r: s._sw.range, p: s._sw.pierce }, hit = V.diff > 0 && hitsEnemy(blastCells(q.x, q.y, q.r, q.p, false)); if (!hit && !late) continue; const E = botEscape(s, q, 1.5); if (E && (sd < 0 || hit)) { sd = d; b.path = E.path; b.goal = E.goal; if (hit) break; } }
    if (sd >= 0) { s.d = sd; reqAbility(me, 'a', cx, cy, sd); return; }
    D = dangerMap(null, me);
  } else if (CHARS[s.ch].k === 16 && s.cd <= 0 && skill) {   // engole a bomba vizinha que ameaça (no difícil, também a que serve de munição)
    for (let d = 0; d < 4; d++) { const q = bombAtCell(cx + DX[d], cy + DY[d]); if (q && q.type !== 3 && teamOf(q.o) !== teamOf(me) && (D[c0] < Infinity || V.diff === 2) && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = []; b.t = 0; return; } }
  }
  if (D[c0] < Infinity) {
    let best = nearestSafe(R, D);
    if (best < 0) { R = bfs(cx, cy, D, sp, 0.5 / sp + 0.03); best = nearestSafe(R, D); }
    if (best < 0) {
      let bt = -1; for (let c = 0; c < N; c++) if (R.dist[c] >= 0 && D[c] > bt) { bt = D[c]; best = c; }
      if (CHARS[s.ch].k === 5 && s.cd <= 0 && D[c0] < 0.6 && skill && Math.random() < 0.6) reqAbility(me, 'a', cx, cy, s.d);
      if (D[c0] < 0.9 && skill && botLeap(s, D)) return;
      if (CHARS[s.ch].k === 2 && s.cd <= 0 && D[c0] < 0.7 && skill) { for (let d = 0; d < 4; d++) { const x = cx + DX[d], y = cy + DY[d]; if (!solidCell(x, y)) { if (reqAbility(me, 'a', cx, cy, d)) { s.dashT = 0.2; s.dashDir = d; } break; } } }
    }
    b.path = best >= 0 ? pathFrom(R, c0, best) : []; b.goal = best; return;
  }
  const idle = Sim.time - Math.max(s._cdT, Sim.time - V.el), far = enemies.reduce((a, e) => Math.min(a, Math.abs(e.x - s.x) + Math.abs(e.y - s.y)), 99);   // ha quanto tempo o poder esta pronto e a que distancia esta o adversario mais proximo
  if (skill && s.cd <= 0 && !V.soft && (V.diff > 0 || Math.random() < 0.12)) {   // no fácil os bots quase não usam o poder para atacar
    if (CHARS[s.ch].k === 8 && !Sim.BG[c0] && enemies.some(e => Math.abs(e.x - s.x) + Math.abs(e.y - s.y) <= 2.2)) { const E = botEscape(s, { x: cx, y: cy, f: FUSE * 1.4, r: s.range, p: s.pierce }, FUSE * 1.4); if (E && reqAbility(me, 'a', cx, cy, s.d)) { b.path = E.path; b.goal = E.goal; return; } }
    if (CHARS[s.ch].k === 12) for (let d = 0; d < 4; d++) for (let k = 1; k <= 5; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y)) break; const e = playerAtCell(x, y); if (e && e.i !== me) { if (teamOf(e.i) !== teamOf(me) && Sim.time >= e._invT) { s.d = d; if (reqAbility(me, 'a', cx, cy, d)) return botHold(s); } break; } }
    if (CHARS[s.ch].k === 18) for (let d = 0; d < 4; d++) for (let k = 1; k <= 8; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y) || bombAtCell(x, y)) break; const e = playerAtCell(x, y); if (e && e.i !== me) { const ax = cx + DX[d], ay = cy + DY[d]; if (k >= 3 && teamOf(e.i) !== teamOf(me) && D[idx(ax, ay)] === Infinity) { const X = []; botRico({ x: ax, y: ay, rc: 2, sl: d, slSpd: 7, fuse: 4.5, range: Math.max(2, Math.min(4, s.range)), pierce: s.pierce }, ax, ay, me, X); const E = botEscape(s, X, Math.min(X[0].f, X[1].f) + 0.2); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } } break; } }
    if (CHARS[s.ch].k === 19) for (let d = 0; d < 4; d++) { const F = fireCells(cx, cy, d), at = F.some(q => { const e = playerAtCell(q[0], q[1]); return e && teamOf(e.i) !== teamOf(me) && Sim.time >= e._invT; }), nb = idle > 2 && far > 5 ? F.filter(q => V.grid[idx(q[0], q[1])] === BLOCK).length : 0; if (at || nb >= 2) { s.d = d; if (reqAbility(me, 'a', cx, cy, d)) return botHold(s); } }
    if (CHARS[s.ch].k === 20) for (let d = 0; d < 4; d++) { const H = henStart(cx, cy, d, me), k = H ? henDist(H[0], H[1], me) : -1; if (k < 3 || k > 4 || D[idx(H[0], H[1])] < Infinity) continue; const f = k / 2.2 + 0.2, X = enemies.filter(e => Math.abs(e.x - H[0]) + Math.abs(e.y - H[1]) <= k + 1).map(e => ({ x: Math.round(e.x), y: Math.round(e.y), f, r: 2, p: 0, g: 1 })), E = botEscape(s, X, f + 0.2); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } }
    if (CHARS[s.ch].k === 21) { let nb = 0; for (let d = 0; d < 4; d++) if (inb(cx + DX[d], cy + DY[d]) && V.grid[idx(cx + DX[d], cy + DY[d])] === BLOCK) nb++; if ((nb >= 2 || (nb === 1 && idle > 5)) && reqAbility(me, 'a', cx, cy, s.d)) return botHold(s); }
    if (far > 4 && V.diff > 0 && V.t > SHRINK_AT && botDig(s, idle, D)) return;
    if (CHARS[s.ch].k === 14) { let nb = 0; for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) if (inb(cx + ex, cy + ey) && V.grid[idx(cx + ex, cy + ey)] === BLOCK) nb++; if (nb >= 3 || enemies.some(e => Math.abs(e.x - s.x) <= 1.5 && Math.abs(e.y - s.y) <= 1.5)) { if (reqAbility(me, 'a', cx, cy, s.d)) return; } }
    if (CHARS[s.ch].k === 15) for (let d = 0; d < 4; d++) if (inb(cx + DX[d], cy + DY[d]) && D[idx(cx + DX[d], cy + DY[d])] === Infinity) for (let k = 1; k <= 7; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y) || bombAtCell(x, y)) break; const e = playerAtCell(x, y); if (!e && k >= 3 && idle > 3 && far > 4 && inb(x + DX[d], y + DY[d]) && V.grid[idx(x + DX[d], y + DY[d])] === BLOCK) { const E = botEscape(s, { x, y, f: k / 2 + 0.1, r: Math.max(2, s.range), p: s.pierce, g: 1 }, 9); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } }   // sem ninguem por perto, o clone abre caminho
      if (e && e.i !== me) { if (k >= 3 && teamOf(e.i) !== teamOf(me)) { const E = botEscape(s, { x: x - DX[d], y: y - DY[d], f: (k - 1) / 2 + 0.1, r: Math.max(2, s.range), p: s.pierce, g: 1 }, 9); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } } break; } }
    if (CHARS[s.ch].k === 13) for (let d = 0; d < 4; d++) for (let k = 2; k <= 4; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (!inb(x, y) || V.grid[idx(x, y)] === PILLAR || V.grid[idx(x, y)] === SOLID) break; const e = playerAtCell(x, y); if (e && e.i !== me && teamOf(e.i) !== teamOf(me)) { const X = []; for (let j = 2; j <= 4; j++) { const ax = cx + DX[d] * j, ay = cy + DY[d] * j; if (inb(ax, ay) && V.grid[idx(ax, ay)] === EMPTY) X.push({ x: ax, y: ay, f: FUSE * 1.15 + 0.5, r: 2, p: 0 }); } const E = botEscape(s, X, FUSE * 1.15); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } } }
    if (CHARS[s.ch].k === 1) for (let d = 0; d < 4; d++) { const L = findLanding(cx, cy, d); if (!L || !hitsEnemy(blastCells(L[0], L[1], s.range, s.pierce, false))) continue; const E = botEscape(s, { x: L[0], y: L[1], f: FUSE + 0.5, r: s.range, p: s.pierce }, FUSE + 0.5); if (E && reqAbility(me, 'a', cx, cy, d)) { s.d = d; b.path = E.path; b.goal = E.goal; return; } }
    if (CHARS[s.ch].k === 3) for (let d = 0; d < 4; d++) { for (let k = 1; k <= 7; k++) { const x = cx + DX[d] * k, y = cy + DY[d] * k; if (solidCell(x, y) || Sim.BG[idx(x, y)]) break; const e = playerAtCell(x, y); if (e && e.i !== me && k >= 3) { s.d = d; if (reqAbility(me, 'a', cx, cy, d)) return; } } }
  }
  const canBomb = (ownBombs(me) < (V.soft ? 1 : s.maxB) || s.ice > 0) && s.curse !== 3 && !bombAtCell(cx, cy);
  const remoteOK = CHARS[s.ch].k === 0 && !(V.soft && ownBombs(me)) && s.cd <= 0 && !V.bombs.some(q => q.o === me && q.type === 1) && !bombAtCell(cx, cy);
  if (canBomb && V.diff > 0 && (V.diff === 2 || Math.random() < 0.5)) for (const e of enemies) {
    const ex = Math.round(e.x), ey = Math.round(e.y), ec = idx(ex, ey);
    if (Math.abs(ex - cx) + Math.abs(ey - cy) > s.range + 2) continue;
    const D2 = dangerMap(botNext(s, cx, cy), me), Re = bfs(ex, ey, D2, speedOf(e), 0.5 / speedOf(e) + Math.max(0, e._stunT - Sim.time));   // quem está tonto demora mais para fugir
    if ((D2[ec] < Infinity || ec === c0) && nearestSafe(Re, D2) < 0 && botTryBomb(s, false, true)) return;
  }
  const sd = V.t <= SHRINK_AT ? 1.4 : 1, eW = V.soft ? (V.t <= SHRINK_AT ? 34 : 0) : [5, 40, 70][V.diff] * sd, cand = [], hat = CHARS[s.ch].k === 21 && s.cd <= 0 && V.diff > 0;
  const nearEnemy = cells => { for (const e of enemies) for (const q of cells) if (Math.abs(q[0] - e.x) + Math.abs(q[1] - e.y) < 1.5) return true; return false; };
  for (let c = 0; c < N; c++) {
    if (R.dist[c] < 0 || D[c] < Infinity) continue; const d = R.dist[c]; if (d > 14) continue;
    const x = c % GW, y = (c / GW) | 0; let v = -d * 2 + Math.random() * 2.5 + (c === b.goal ? 4 : 0), bvx = 0;
    for (const p of V.pus) if (p.x === x && p.y === y && !(p.type === 16 && (V.mode !== 3 || lvFull(s)))) v += p.type === 13 ? (p.o === me ? 0 : -25) : p.type === 7 && V.diff > 0 ? -25 : 55;   // casca no chão não é prêmio (antes o bot ficava plantado em cima dela) e caveira só o fácil pega
    if (V.door && V.door.on && V.door.open && V.door.c === c) v += 900; if (V.boss && V.boss.st === 8 && bossAdj(x, y)) v += 60;
    if (hat && Math.random() < 0.9) { let n = 0; for (let d = 0; d < 4; d++) if (inb(x + DX[d], y + DY[d]) && V.grid[idx(x + DX[d], y + DY[d])] === BLOCK) n++; if (n > 1) v += n * 9; }   // cartola pronta: procura um canto com varios blocos
    if (canBomb || remoteOK) {
      const nx = botNext(s, x, y, !canBomb), cells = blastCells(x, y, nx.r, nx.p, false); let nb = 0;
      for (const q of cells) if (V.grid[idx(q[0], q[1])] === BLOCK) nb++;
      bvx = (V.boss && V.boss.st === 8 && cells.some(q => bossAdj(q[0], q[1])) ? 90 : 0) + nb * 11 + (hitsEnemy(cells) ? eW : V.diff > 0 && nearEnemy(cells) ? eW * 0.4 : 0);
    }
    if (enemies.length) { let md = 99; for (const e of enemies) md = Math.min(md, Math.abs(e.x - x) + Math.abs(e.y - y)); v -= md * (V.soft ? -0.15 : [0.5, 2.5, 3.0][V.diff] * sd); }
    if (V.diff > 0 && V.t <= SHRINK_AT + 4) { const left = Math.max(0, V.t - SHRINK_AT) + Math.max(0, SPI[c] - V.sh) * 0.3; if (SPI[c] < N - 9 && left < 9) v -= (9 - left) * 7; }   // arena fechando: vai para o miolo antes de ficar encurralado
    cand.push({ c, v: v + bvx, bvx });
  }
  let best = c0, bBomb = false;
  for (let tries = 0; tries < 8 && cand.length; tries++) {
    let k = 0; for (let i = 1; i < cand.length; i++) if (cand[i].v > cand[k].v) k = i;
    const q = cand[k];
    if (q.bvx > 0) {
      const x = q.c % GW, y = (q.c / GW) | 0, nx = botNext(s, x, y, !canBomb), f = nx.f;
      const D2 = dangerMap(nx, me), R2 = bfs(x, y, D2, sp), esc = nearestSafe(R2, D2);
      if (esc < 0 || R2.dist[esc] / sp > f - 0.55) { q.v -= q.bvx; q.bvx = 0; continue; }
    }
    best = q.c; bBomb = q.bvx > 0; break;
  }
  if (CHARS[s.ch].k === 17 && s.cd <= 0 && skill && best !== c0 && R.dist[best] >= 5 && !enemies.some(e => Math.abs(e.x - s.x) + Math.abs(e.y - s.y) < 3)) {   // gancho também serve para atravessar a arena
    for (let d = 0; d < 4; d++) { const tg = hookTarget(cx, cy, d); if (!tg || D[idx(tg[0], tg[1])] < Infinity) continue; const q = bfs(tg[0], tg[1], D, sp).dist[best]; if (q >= 0 && q + 3 <= R.dist[best] && reqAbility(me, 'a', cx, cy, d)) { s.d = d; s.x = cx; s.y = cy; s._gl = { x: tg[0], y: tg[1], v: 13, t: 1.2 }; b.path = []; b.goal = best; b.t = 0.5; return; } }
  }
  if (best === c0 && !bBomb && cand.length <= 4 && skill && botLeap(s, D)) return;   // fechado num bolsão de blocos: sai pulando
  if (V.diff === 0 && best === c0 && !bBomb && cand.length > 1 && Math.random() < 0.35) best = cand[(Math.random() * cand.length) | 0].c;   // fácil: sem o que fazer, passeia em vez de virar estátua
  b.goal = best;
  if (best === c0) {
    b.path = [];
    if (b.lc !== c0) { b.lc = c0; b.lt = Sim.time; } if (bBomb && Math.random() > (Sim.time - b.lt > 4 ? 0 : V.soft ? 0.7 : V.diff === 0 ? 0.55 : 0.04)) { if (canBomb) botTryBomb(s, false); else if (remoteOK) botTryBomb(s, true); }
  } else b.path = pathFrom(R, c0, best);
}

function botUpdate(s, dt) {
  const b = s.bot; if (!b) return; if (s._gl) return;
  b.t -= dt;
  if (b.t <= 0) { b.t = ((V.soft && V.mode !== 1 ? 0.95 : V.mode === 1 ? [0.24, 0.14, 0.1][V.diff] : [0.6, 0.2, 0.11][V.diff]) + Math.random() * (V.diff ? 0.05 : 0.25)) * (s.ink ? 3 : 1); botPlan(s); if (s._gl) return; }   // bot com tinta na cara reage 3x mais devagar
  if (s.dashT > 0) { updateMover(s, 0, 0, dt); return; }
  let ix = 0, iy = 0; s.lim = 0;
  while (b.path.length) {
    const t = b.path[0], dx = t[0] - s.x, dy = t[1] - s.y;
    if (Math.abs(dx) + Math.abs(dy) <= 0.03) { s.x = t[0]; s.y = t[1]; b.path.shift(); continue; }
    if (Math.abs(dx) > Math.abs(dy)) ix = Math.sign(dx); else iy = Math.sign(dy);
    s.lim = Math.abs(dx) + Math.abs(dy); break;
  }
  if (!ix && !iy) s.m = 0;   // bot parado nao desliza no gelo (antes escorregava para dentro da trilha da bola de neve)
  const r = updateMover(s, ix, iy, dt); s.lim = 0;
  if (r.tele) { b.path = []; b.t = 0; }
  if (r.hit && (s.kick || CHARS[s.ch].k === 3)) kickBomb(r.hit, s.d);
}
