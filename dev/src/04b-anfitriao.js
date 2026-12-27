// ===================== TROCA AUTOMÁTICA DE ANFITRIÃO =====================
// O celular do anfitrião bloqueou, caiu ou saiu: o próximo da fila assume com a última foto da partida e abre a "geração" seguinte da sala; os outros entram nela sozinhos.
async function probe(code, from, to) {   // qual a geração mais nova que está viva? -1 = nenhuma
  return new Promise(res => {
    let best = -1, left = to - from + 1, done = false, p; const fin = () => { if (done) return; done = true; try { p.destroy(); } catch (e) { } res(best); }, one = () => { if (--left <= 0) fin(); };
    try { p = new Peer(Object.assign({ config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }], sdpSemantics: 'unified-plan' } }, window.__peerOpts || {})); } catch (e) { return res(-1); }
    p.on('open', () => { for (let g = from; g <= to; g++) { const c = p.connect(roomId(code, g), { serialization: 'json', reliable: false }); let hit = 0; c.on('data', d => { if (hit || !d || d.t !== 'all') return; hit = 1; if (g > best) best = g; if (g === to) return fin(); one(); }); } });
    p.on('error', e => { if (e && e.type === 'peer-unavailable') one(); else fin(); });
    setTimeout(fin, 4500);
  });
}
async function joinChan(code, g0) {   // entra na sala; se a porta conhecida não responde, procura para onde a sala foi
  let late = false; const main = openChan(code, false, g0); let ch = await Promise.race([main, sleep(5000).then(() => 'late')]);
  if (ch && ch !== 'late') return ch; if (!HOSTED) return ch === 'late' ? main : null;
  const err = Net.lastErr, g = await probe(code, 0, Math.max(4, g0 + 3)); if (g >= 0 && g !== g0) { main.then(c => { if (c) c.leave(); }); return openChan(code, false, g); }
  if (ch === 'late') return main; Net.lastErr = err; return null;
}
function migRank() { const L = V.slots.filter(s => s.k === 'h' && s.peer && s.peer !== Net.hpid && (!s.away || s.peer === Net.gid)); return L.findIndex(s => s.peer === Net.gid); }
function migTick() {   // convidado: o anfitrião sumiu? devolve true enquanto a troca estiver acontecendo
  const ch = Net.chan, n = performance.now(), sil = n - (Net.seenT || n);
  if (!Net.mig) {
    const go = ch.hostLeft ? n - ch.hostLeft > 250 && sil > 250 : ch.softAt ? n - ch.softAt > 600 && sil > 600 : ch.hidAt ? n - ch.hidAt > 2600 && sil > 2400 : (ch.unav && n - ch.unav < 8000 && sil > 6000) || (sil > 20000 && ch.fails >= 2 && ch.sigOk());
    if (!go) return false; if (!Net.seenT || migRank() < 0 && !ch.hostLeft && sil < 4000) return false;
    Net.mig = { g: Net.gen + 1, t0: n, r: migRank(), at: 0, busy: false, k: 0, seen: Net.seenT };
  }
  const M = Net.mig;
  if (!ch.hostLeft) { const g = ch.take ? ch.take() : []; if (g.length && !M.busy) { const q = g[g.length - 1]; if (q && q.n !== Net.lastN && q.n !== Net.seenN) { Net.mig = null; Net.seenT = n; ch.hidAt = 0; show('recon', false); return false; } } }   // ele voltou a tempo: segue como estava
  if (n - M.t0 > 40000) { Net.mig = null; if (ch.hostLeft) { goHome('O anfitrião encerrou a sala.'); return true; } Net.seenT = n; return false; }
  Net.frozen = true; if (V.ph !== 'mend' && n - M.t0 > 500) { show('recon', true); UI.recon(3); }
  if (M.busy || n < M.at) return true; M.busy = true;
  (async () => {
    const mine = M.r >= 0 && n - M.t0 > M.r * 3500; let c = null;
    if (mine) { c = await openChan(Net.code, true, M.g); if (Net.mig !== M || Game.mode !== 'client') { if (c) c.leave(); return; } if (c) return migHost(c, M.g); if (Net.lastErr === 'unavailable-id') M.r = -1; }
    else { let g = M.g; if (++M.k % 4 === 0) { const q = await probe(Net.code, Net.gen, Net.gen + 4); if (q > Net.gen) g = q; } c = await openChan(Net.code, false, g); if (Net.mig !== M || Game.mode !== 'client') { if (c) c.leave(); return; } if (c) return migJoin(c, g); }
    M.busy = false; M.at = performance.now() + 700;
  })();
  return true;
}
function migJoin(c, g) {   // convidado: passa para o novo anfitrião, no mesmo lugar em que estava
  const old = Net.chan; Net.chan = c; Net.gen = g; Net.mig = null; Net.lastN = -1; Net.keyOk = null; Net.seenT = performance.now(); Net.lostS = 0; Net.lastSent = ''; Net.frozen = false;
  c.presence({ v: 1, nm: Game.name, ch: Game.ch, jt: Net.jt, r: Net.ackEp, pid: Net.gid }); if (old) old.leave(); show('recon', false); Last.save();
}
function migHost(c, g) {   // eu assumo: monto a simulação a partir da última foto recebida e continuo de onde estava
  const old = Net.chan, hp = Net.hpid, me = Net.myI; Net.mig = null; Net.chan = c; Net.gen = g; Net.n = (Net.lastN > 0 ? Net.lastN : 0) + 100; Net.keyN = 0; Net.sig = ''; Net.sendT = 0; Net.req = []; Net.deny = {}; Net.frozen = false; Net.hpid = Net.gid;
  if (old) { if (old.hostLeft) old.leave(); else { if (Net.old) Net.old.leave(); Net.old = old; Net.oldT = performance.now(); } }
  const o = Net.opt; if (o) { const K = ['map', 'bots', 'size', 'time', 'wins', 'shuf', 'teams', 'rev', 'mode', 'soft', 'fase', 'pot']; K.forEach((k, i) => { if (o[i] != null && k !== 'soft') Game.opt[k] = o[i]; }); }
  Game.rank = {}; for (const r of Net.rk || []) if (Array.isArray(r) && typeof r[5] === 'string') Game.rank[r[5]] = { nm: cleanName(r[0]), ch: clamp(r[1] | 0, 0, NCH - 1), mw: r[2] | 0, rw: r[3] | 0, mp: r[4] | 0 };
  Game.mode = 'host'; Game.li = V.ph === 'lobby' || me < 0 ? 0 : me; UI.mode = 'host'; if (V.ph !== 'lobby') migSim(me, hp); else UI.sig.lobby = UI.sig.head = '';
  c.presence({ v: 1, host: 1, nm: Game.name, ch: Game.ch, jt: Net.jt, pid: Net.gid }); show('recon', false); UI.sig.chips = ''; Last.save();
  toast(V.ph === 'lobby' ? 'Agora você é o anfitrião da sala.' : 'Agora você é o anfitrião. A partida continua!', 3400); Au.play('spark'); if (V.ph === 'mend') { if (V.mode === 3) arBtn(); else UI.renderEnd(); }
}
function migSim(me, hp) {
  const T = Sim.time += 5, o = Net.opt || []; let id = 1;
  for (const L of [V.bombs, V.flames, V.feed, V.mons]) for (const q of L) id = Math.max(id, (q.id | 0) + 1); Sim.nextId = id + 1000; Sim.evId = 0; UI.fSeen = UI.fSeen || new Set();
  Sim.rt = clamp(o[3] | 0 || ROUND_T, 60, 600); Sim.mapChoice = o[0] == null ? -1 : o[0]; Sim.shuf = !!o[5]; Sim.order = MAPLIST.slice().sort(() => Math.random() - 0.5); Sim.shT = 0.36; Sim.endT = 0; Sim.fst = 1; Sim.dropT = T + 6; Sim.over = 0; Sim.respT = 0; Sim.by = -1;
  Sim.burn.clear(); Sim.walls.clear(); Sim.beams.length = 0; Sim.flameGrid.fill(0); for (let c = 0; c < N; c++) if (V.grid[c] === BURN) Sim.burn.set(c, { t: 0.4, pu: V.mode !== 1 && Math.random() < 0.5 ? rollPU() : -1 });
  const mk = Object.keys(mkMd());
  for (const s of V.slots) {
    if (s.k === '-') continue; if (s.i === me) { const m = Game.me; s.x = m.x; s.y = m.y; s.d = m.d; s.m = 0; s.away = 0; } if (s.peer === hp && s.i !== me) s.away = 1;
    if (s.al) { s.x = clamp(s.x, 0, GW - 1); s.y = clamp(s.y, 0, GH - 1); if (V.grid[cellOf(s)] !== EMPTY && s.i !== me) { s.x = Math.round(s.x); s.y = Math.round(s.y); } }
    s._cdT = T + (s.cd || 0); s._invT = s.inv ? T + 0.8 : 0; s._stunT = s.stun ? T + 0.5 : 0; s._curT = s.curse ? T + 6 : 0; s._curX = T + 1; s.tsh = CHARS[s.ch].k === 5 && s.shield ? 1 : 0; s._shT = T + 2; s._sw = s.sw ? { range: Math.max(2, s.range), pierce: s.pierce } : null; s._swT = T + 2; s._inkT = s.ink ? T + 1.5 : 0; s._revT = T + (s.rev ? s.cd || 0 : 1.5); s._gl = null; s.gl = null; s.dashT = 0; s.tl = 0; s.lim = 0; s._ack = -1; s._awT = 0; s._eSeq = -1; s._pc = -1; s._nc = null; s.nem = -1; s.rv = s.rev ? 1 : 0;
    s.bot = s.k === 'b' ? { t: Math.random() * 0.4, path: [], goal: -1 } : null; s.md = mkMd(); const q = Net.mz && Net.mz[s.i]; if (Array.isArray(q)) mk.forEach((k, j) => { s.md[k] = num(q[j]); });
  }
  for (const b of V.bombs) { const k = b.pk | 0, sl = (k & 7) - 1; b.pierce = k & 8 ? 1 : 0; b.range = Math.max(1, k >> 4); b.sl = sl; b.slSpd = b.type === 7 ? 2 : sl >= 0 ? (b.type === 6 ? 7 : 8) : 0; if (b.type === 7) { b.cl = 1; b.born = T; } if (b.type === 9) { b.hen = 1; b.hd = 0; } if (b.type === 6 && sl >= 0) b.rc = 1; }
  V.flames = V.flames.filter(f => f.ice !== 3 || (V.boss && f.bt >= 10 && f.bt < 13)); Sim.drops = []; Sim.bq = []; Sim.jumps = 1; Sim.stomp = []; Sim.lvl = V.soft ? 0 : V.diff ? 2 : 1;
  if (V.boss) { for (const f of V.flames) if (f.ice === 3) { if (f.bt === 10) Sim.drops.push({ t: T + f.ttl, x: f.x, y: f.y }); if (f.bt === 12) Sim.drops.push({ t: T + f.ttl, k: 'L', c: f.cells }); if (f.bt === 11) Sim.stomp = f.cells; } }
  for (const m of V.mons) { m.gx = Math.round(m.x); m.gy = Math.round(m.y); m.inv = T + 0.4; m.eat = 0; m.tm = m.st === 1 || m.st === 7 ? 0.5 : 0; if (m.st === 6 || m.st === 5 || m.st === 2 || m.st === 3) m.st = 0; }
  if (V.mode === 3 && V.adv) {   // missão: refaz o que o convidado não conhece (quem ainda vai chegar e o que as caixas guardam)
    const A = V.adv, F = ADV[A.w].ph[A.p], all = F.l.concat(F.w || []); Sim.adv = { w: A.w, p: A.p, h: A.h, n: Math.max(1, A.n), lv: A.lv, nl: A.p === 0 || A.p === 3 ? 1 : 0, pw: Object.assign({}, PW0), pws: null, nx: null, died: 1, tl: all.concat(all) }; Sim.sc = scNew(); Sim.sc.p = V.sc | 0; for (const s of V.slots) if (s.k !== '-') { Sim.sc.i0 += s.md.it | 0; Sim.sc.b0 += s.md.blk | 0; }
    Sim.wv = []; for (let k = 0; k < (V.wv | 0) && all.length; k++) Sim.wv.push(all[(Math.random() * all.length) | 0]); Sim.wvT = T + 2; Sim.loot = new Map(); Sim.popN = Math.max(0, ...(V.pops || []).map(q => q.id)); if (V.door && V.door.open) V.door.at = T; for (const s of V.slots) { s.star = s.stL > 0 ? T + s.stL : 0; if (s.star) s._invT = s.star; s._dw = s.al ? 0 : 1; s._rt = !s.al && s._rt ? T + 1.5 : 0; }
  }
  if (V.pot) { V.pot.lock = T + 0.5; V.pot.imm = T; for (const s of V.slots) s._pg = 0; }
  Sim.phT = V.ph === 'count' ? Math.max(0.6, V.c) : V.ph === 'rend' ? (V.mode === 3 ? 0.5 : 3) : 0;
}
function hostWatch() {   // anfitrião: outro celular assumiu enquanto eu estava fora? E, se fui eu que assumi, avisa o antigo quando ele aparecer
  const n = performance.now(), ch = Net.chan; if (!HOSTED || !ch) return;
  if (Net.old) { if (n - (Net.oldS || 0) > 800) { Net.oldS = n; Net.old.say({ t: 'moved', g: Net.gen }); } if (Net.old.stay && !ch.live(4000)) { const g = Net.gen - 1; Net.old.leave(); Net.old = null; return demote(g); } if (n - Net.oldT > 90000 || Net.old.hostLeft) { Net.old.leave(); Net.old = null; } }
  if (ch.moved > Net.gen && !Net.demo) demote(ch.moved);
}
async function hostBack() {   // voltei para o jogo depois de um tempo fora: antes de continuar, confere se a partida já tem outro anfitrião
  if (Net.hold || Net.demo) return; const code = Net.code, g0 = Net.gen, ch = Net.chan; Net.hold = true; Net.holdT = performance.now();
  const g = await probe(code, g0 + 1, g0 + 3); Net.hold = false; if (Game.mode !== 'host' || Net.chan !== ch) return; if (g > g0) demote(g);
}
async function demote(g) {   // deixo de ser o anfitrião e continuo na partida como jogador comum
  if (Net.demo) return; Net.demo = true; Net.hold = true; const code = Net.code, was = Net.chan; let c = null;
  for (let k = 0; k < 5 && !c && Net.chan === was; k++) { c = await openChan(code, false, g); if (!c) await sleep(700); }
  Net.demo = false; Net.hold = false; if (Game.mode !== 'host' || Net.chan !== was) { if (c) c.leave(); return; } if (!c) { was.moved = 0; return; }
  const li = Game.li, s = V.slots[li], m = Game.me; m.x = s.x; m.y = s.y; m.d = s.d; m.m = 0; m.dashT = 0; m.gl = null; m.tl = 0; Net.myI = V.ph === 'lobby' ? -1 : li; Net.pk = s.pq | 0; Net.ackEp = V.epoch; Net.lastN = -1; Net.keyOk = null; Net.seenT = performance.now(); Net.seenN = -1; Net.q = []; Net.em = [0, 0]; Net.lastSent = ''; Net.hpid = ''; Net.gen = g; Net.chan = c; Net.jt = Net.jt || Date.now(); if (V.ph === 'lobby') V.epoch = -1;
  if (Net.old) { Net.old.leave(); Net.old = null; } Game.mode = 'client'; Game.li = 0; Game.ready = false; UI.mode = 'client'; UI.sig.lobby = UI.sig.head = UI.sig.chips = ''; was.leave(); Last.save();
  c.presence({ v: 1, nm: Game.name, ch: Game.ch, jt: Net.jt, r: Net.ackEp, pid: Net.gid }); if (V.ph === 'mend') { if (V.mode === 3) arBtn(); else UI.renderEnd(); } toast('Outro celular assumiu a sala. Você continua no seu lugar.', 3600);
}
{ let at = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { at = Date.now(); return; } const d = at ? Date.now() - at : 0; at = 0; if (Game.mode === 'client') { Net.seenT = performance.now(); if (Net.chan) Net.chan.hidAt = 0; } if (HOSTED && Game.mode === 'host' && d > 1800 && V.slots.some(s => s.k === 'h' && s.i !== Game.li)) hostBack(); }); }
