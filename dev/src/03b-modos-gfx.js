// ===================== DESENHO DOS MODOS: bichos, robô gigante, batata, porta de saída =====================
const MG = { mons: new Map(), boss: null, pot: null, door: null, drops: [], sp: null, cap: null, bx: null };
const _ry = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
function mgMat(rough) { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough == null ? 0.5 : rough, metalness: 0.02 }); }
// grupo com ajudante para juntar peças simples; bake() transforma tudo numa malha só
function mgGroup(par, x = 0, y = 0, z = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); if (par) par.add(g);
  g.p = (geo, col, px = 0, py = 0, pz = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col })); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); g.add(m); return g; };
  g.bake = mat => { const m = bakeGroup(g, mat); m.castShadow = !G.lo; g.mesh = m; return g; }; return g;
}
const GM = {}; const gm = (k, f) => GM[k] || (GM[k] = f());
const gS = () => gm('s', () => new THREE.SphereGeometry(1, 18, 12)), gs = () => gm('s2', () => new THREE.SphereGeometry(1, 10, 7)), gC = () => gm('c', () => new THREE.CylinderGeometry(1, 1, 1, 14)), gK = () => gm('k', () => new THREE.ConeGeometry(1, 1, 12)), gB = () => gm('b', () => new RoundedBoxGeometry(1, 1, 1, 2, 0.12)), gT = () => gm('t', () => new THREE.TorusGeometry(1, 0.22, 6, 18)), gH = () => gm('h', () => new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, Math.PI / 2));
const gArc = () => gm('a', () => new THREE.TorusGeometry(1, 0.16, 5, 12, Math.PI));
function mgEyes(g, dx, y, z, r, lid) {   // olhões com pupila e brilho; lid = pálpebra (cor) para cara de bravo ou de sono
  for (const s of [-1, 1]) { g.p(gS(), 0xffffff, dx * s, y, z, r, r * 1.12, r * 0.8); g.p(gs(), 0x14121f, dx * s * 0.9, y - r * 0.05, z + r * 0.62, r * 0.52, r * 0.6, r * 0.3); g.p(gs(), 0xffffff, dx * s * 0.9 + r * 0.2, y + r * 0.26, z + r * 0.88, r * 0.17); if (lid != null) g.p(gS(), lid, dx * s, y + r * 0.42, z + r * 0.05, r * 1.08, r * 0.62, r * 0.95, 0, 0, s * 0.38); }
}
function mgCrown(g, y, r) { g.p(gm('cr', () => new THREE.CylinderGeometry(1, 0.9, 1, 14, 1, true)), 0xffc42e, 0, y, 0, r, r * 0.55, r); g.p(gC(), 0xb87a10, 0, y - r * 0.2, 0, r * 0.88, r * 0.1, r * 0.88); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.5236; g.p(gK(), 0xffc42e, Math.sin(a) * r * 0.95, y + r * 0.5, Math.cos(a) * r * 0.95, r * 0.24, r * 0.6, r * 0.24); g.p(gs(), i & 1 ? 0xff3d5a : 0x3dc8ff, Math.sin(a) * r * 0.95, y + r * 0.86, Math.cos(a) * r * 0.95, r * 0.13); } }
const MONCOL = [0x6fe04a, 0xff6a2b, 0x8f5cf5, 0xd08a4a, 0x2fbf73, 0xff5db4, 0x9fe8ff, 0xaeb9cf, 0xffc21f, 0xf0392f, 0x1fb8d0];
// modelos dos bichos (domínio público, Quaternius): arquivo, altura e largura na casa, altura do voo e a cor de cada parte
const MBT = [
  ['gosminha', 0.86, 0.98, 0, { Pink_Main: 0x6fe04a, Pink_Secondary: 0x35a822 }], ['caranguejo', 0.86, 1.16, 0, { Main: 0xff6a2b, Main_Dark: 0xc9380f, Black: 0x1a1622, White: 0xffffff }], ['morcego', 1.05, 1.95, 0.55, { Goleling_Main: 0x8f5cf5, Goleling_Secondary: 0xd9c2ff }],
  ['ourico', 0.98, 1.02, 0, { Green_Main: 0xd08a4a }], ['bocao', 1.06, 1.14, 0, { Yeti_Main: 0x2fbf73, Yeti_Secondary: 0xd8f59a, Teeth: 0xffffff, Tongue: 0xff6b8a }], ['gosmona', 1.06, 1.14, 0, { Main: 0xff5db4, Main_Dark: 0xc42a80, Horns: 0xffe45c, Eyes: 0x1a1622, Teeth: 0xffffff, Tongue: 0xb3123f }],
  ['fantasma', 1.05, 1.05, 0.12, { Ghost_Main: 0xa8ecff }], ['robozinho', 0.98, 1.0, 0, { Main: 0xb9c4da, Main2: 0xffb51f, Edge: 0x5a6484, Dark: 0x23273a, Eye: 0xff3b30 }], ['abelha', 0.98, 1.35, 0.5, { Armabee_Main: 0xffc21f, Armabee_Secondary: 0x35283a, Wings: 0xe4f6ff }],
  ['cogumelo', 0.98, 1.0, 0, { MushroomKing_Secondary: 0xf0392f, MushroomKing_Main: 0xffe9c9 }], ['dragao', 1.04, 1.24, 0.1, { Dragon_Main: 0x1fb8d0, Dragon_Secondary: 0xffd98a, Dragon_Horn: 0xffb02e }],
];
const MB = { src: [], st: [], pool: [], q: null, dead: [] };
const MB_X = { Eye_White: 0xffffff, Eye_Black: 0x17131f };
function monLoad(L) {   // carrega em fila, um por vez, só quando a missão ou o chefão vão precisar
  if (!HOSTED) return; if (!MB.ld) { MB.ld = new GLTFLoader(); MB.ld.setMeshoptDecoder(MeshoptDecoder); }
  for (const t of L) if (!MB.st[t]) { MB.st[t] = 1; MB.q = (MB.q || Promise.resolve()).then(() => new Promise(r => MB.ld.load('models/b_' + MBT[t][0] + '.glb', g => { try { monPrep(t, g); } catch (e) { console.warn(e); } r(); }, undefined, () => { MB.st[t] = 0; r(); }))); }
}
function monPrep(t, g) {   // junta as partes numa malha só, com a cor no vértice: cada bicho é um desenho só
  const sc = g.scene, T = MBT[t], M = []; sc.updateMatrixWorld(true); sc.traverse(o => { if (o.isSkinnedMesh) M.push(o); }); const S0 = M[0].skeleton, P = [], N = [], C = [], SI = [], SW = [], I = [], m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const o of M) {
    const map = o.skeleton.bones.map(b => S0.bones.indexOf(b)), j0 = map.findIndex(k => k >= 0), base = P.length / 3, G0 = o.geometry, A = G0.attributes; m4.copy(S0.boneInverses[map[j0]]).invert().multiply(o.skeleton.boneInverses[j0]); n3.getNormalMatrix(m4); const col = _bc.set(T[4][o.material.name] != null ? T[4][o.material.name] : MB_X[o.material.name] != null ? MB_X[o.material.name] : 0xffffff);
    for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(col.r, col.g, col.b); for (let k = 0; k < 4; k++) { SI.push(Math.max(0, map[A.skinIndex.getComponent(i, k)])); SW.push(A.skinWeight.getComponent(i, k)); } }
    for (let i = 0; i < G0.index.count; i++) I.push(base + G0.index.getX(i));
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); q.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); q.setIndex(I);
  for (const o of M) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  const m = new THREE.SkinnedMesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: t === 0 || t === 5 ? 0.3 : 0.55, metalness: t === 7 ? 0.25 : 0.02 })); m.name = 'MB'; m.frustumCulled = false; sc.add(m); sc.updateMatrixWorld(true); m.bind(new THREE.Skeleton(S0.bones, S0.boneInverses), new THREE.Matrix4());
  const clips = {}; for (const a of g.animations) clips[a.name] = a; const mx = new THREE.AnimationMixer(sc); mx.clipAction(clips.i).play(); mx.update(0.01); sc.updateMatrixWorld(true); m.skeleton.update(); const bb = new THREE.Box3(); for (let i = 0; i < P.length / 3; i += 2) { m.getVertexPosition(i, v); bb.expandByPoint(v); } mx.stopAllAction(); mx.uncacheRoot(sc);
  const h = bb.max.y - bb.min.y, w = Math.max(bb.max.x - bb.min.x, (bb.max.z - bb.min.z) * 0.8), k = Math.min(T[1] / h, T[2] / w); MB.src[t] = { sc, clips, k, y0: -bb.min.y * k, z0: -(bb.max.z + bb.min.z) / 2 * k, h: h * k }; MB.st[t] = 2; MB.ver = (MB.ver | 0) + 1;
}
function monAct(U, n, once, sp = 1) {   // troca de animação com passagem suave
  const a = U.acts[n] || U.acts.i; if (!a) return; if (U.one > 0 && !once) return; if (U.cur === a && !once) { a.timeScale = sp; return; } a.reset(); a.timeScale = sp; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = !!once; a.setEffectiveWeight(1).play(); if (U.cur && U.cur !== a) a.crossFadeFrom(U.cur, 0.12, false); U.cur = a; U.one = once ? a.getClip().duration / sp : 0;
}
function mgMon(t, big, sm) {
  const s = MB.src[t], pl = MB.pool[t] || (MB.pool[t] = []); let U = null; for (let i = 0; i < pl.length; i++) if (pl[i].big === big && pl[i].real === !!s) { U = pl.splice(i, 1)[0]; break; }
  if (!U) {
    const root = new THREE.Group(), tilt = new THREE.Group(), B = new THREE.Group(), O = new THREE.Group(); root.add(tilt); tilt.add(B); B.add(O); U = { root, tilt, B, O, t, big, real: !!s, acts: {}, mx: null, ball: null, top: 0.8 };
    if (s) { const o = SkeletonUtils.clone(s.sc); o.scale.setScalar(s.k); o.position.set(0, s.y0, s.z0); O.add(o); o.traverse(q => { if (q.isMesh) { U.mesh = q; q.material = q.material.clone(); q.castShadow = !G.lo; q.frustumCulled = false; } }); U.mat = U.mesh.material; if (t === 6) U.mat.transparent = true; U.mx = new THREE.AnimationMixer(o); for (const n in s.clips) U.acts[n] = U.mx.clipAction(s.clips[n]); U.top = s.h; }
    else { const mat = U.mat = mgMat(0.35), g = mgGroup(O); if (t === 6) mat.transparent = true; g.p(gH(), MONCOL[t], 0, 0.02, 0, 0.42, 0.62, 0.4); g.p(gS(), MONCOL[t], 0, 0.06, 0, 0.45, 0.1, 0.43); mgEyes(g, 0.15, 0.4, 0.28, 0.13); U.mesh = g.bake(mat).mesh; U.top = 0.68; }
    if (t === 3) { const g = U.ball = mgGroup(tilt, 0, 0.42, 0); g.p(gS(), 0xb87434, 0, 0, 0, 0.35); for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4, m = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), m)); g.p(gK(), i % 3 ? 0xf2c78c : 0xffe9c9, m.x * 0.4, m.y * 0.4, m.z * 0.4, 0.085, 0.22, 0.085, e.x, e.y, e.z); } g.bake(mgMat(0.55)); g.visible = false; }
    if (big && t !== 7) { const c = mgGroup(O); mgCrown(c, U.top + 0.05, 0.2); c.bake(mgMat(0.3)); }
    scene.add(root);
  }
  U.sc = (big ? 1.8 : 1) * (sm ? 0.76 : 1); U.root.visible = true; U.cur = null; U.one = 0; U.dead = 0; U.mat.color.setRGB(1, 1, 1); U.mat.emissive.setRGB(0, 0, 0); U.mat.opacity = 1; if (U.mx) { U.mx.stopAllAction(); monAct(U, 'i'); U.mx.setTime(Math.random()); } return U;
}
function mgFree(U) { U.root.visible = false; const p = MB.pool[U.t]; if (p.length < 8 && (U.real || !MB.src[U.t])) return void p.push(U); scene.remove(U.root); U.mat.dispose(); }
const mgCol = t => { P.C.set(MONCOL[t]); return [P.C.r, P.C.g, P.C.b, 0.95]; };
function mgPuff(x, z, t, big) {   // sumiu num estouro de gosma e fumaça
  const c = mgCol(t); for (let k = fxN(big ? 34 : 16); k > 0; k--) pSpawn(0, x + rnd(0.2), 0.4, z + rnd(0.2), rnd(big ? 3.4 : 2.6), 1.6 + Math.random() * 3, rnd(big ? 3.4 : 2.6), 0.55 + Math.random() * 0.35, big ? 0.17 : 0.13, 0.03, c.map(v => v * 1.8)); for (let k = 0; k < (big ? 12 : 6); k++) pSpawn(1, x + rnd(0.4), 0.3, z + rnd(0.4), rnd(1.5), 0.9, rnd(1.5), 0.7, 0.25, 0.6, 0.85); fxRing(x, z, big ? 3.4 : 1.9, 5, c[0], c[1], c[2]); fxSnd('pop', x + 6, z + 5); if (big) { fxShake(0.4); fxSnd('trophy', x + 6, z + 5, 0.6); }
}
const mgAng = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d; }, _rm = [0, -1.2, 2.75, 1.2];   // nunca mostra só o perfil: a cara aparece sempre
function mgMons(dt, fdt, t) {
  const seen = MG.sn || (MG.sn = new Set()), live = t - G.arenaT > 0.5; seen.clear(); { let n = 0; for (const m of V.mons) n |= !MB.st[m.t]; if (n) monLoad([...new Set(V.mons.map(m => m.t))]); }
  for (const m of V.mons) {
    seen.add(m.id); let U = MG.mons.get(m.id); const nw = !U;
    if (!U || U.t !== m.t || U.big !== m.big || (!U.real && MB.src[m.t])) { const o = U; if (o) mgFree(o); U = mgMon(m.t, m.big, m.sm); if (o) { U.x = o.x; U.y = o.y; U.born = o.born; } else { U.x = m.x; U.y = m.y; U.born = t; } U.rot = 0; U.hp = m.hp; U.st = m.st === 7 ? -1 : m.st; U.al = 1; U.hit = 0; U.dip = m.st === 7 ? 1 : 0; MG.mons.set(m.id, U); if (nw && live && m.st !== 7) { fxSnd(m.t === 7 ? 'robo' : 'boing', m.x, m.y, 0.7); for (let k = 0; k < 6; k++) pSpawn(1, wx(m.x) + rnd(0.3), 0.2, wz(m.y) + rnd(0.3), rnd(1), 0.5, rnd(1), 0.5, 0.15, 0.35, 0.8); } }
    const T = MBT[m.t], S = U.sc, k = 1 - Math.exp(-dt * (Game.mode === 'client' ? 14 : 30)), px = U.x, py = U.y; U.x += (m.x - U.x) * k; U.y += (m.y - U.y) * k; const mv = Math.abs(U.x - px) + Math.abs(U.y - py) > dt * 0.25, X = wx(U.x), Z = wz(U.y), ph = t * 8 + m.id * 1.7, chg = U.st !== m.st;
    U.mv = mv ? 0.16 : (U.mv || 0) - dt; const go = U.mv > 0; if (m.hp < U.hp) { U.hit = 0.5; fxSnd('squish', m.x, m.y); fxBurst(X, Z, mgCol(m.t).map(v => v * 3), 12); monAct(U, 'h', 1, 1.2); } U.hp = m.hp; if (U.hit > 0) U.hit -= fdt; if (U.one > 0) U.one -= dt;
    let y = T[3], sx = 1, sy = 1, tr = m.t === 1 && m.st !== 6 ? 0 : _rm[m.d & 3], rz = 0, tw = 0, em = 0;
    if (m.st === 7) {   // saindo do chão: a terra treme antes
      if (chg) { fxSnd('charge', m.x, m.y, 0.6); fxDust(X, Z); } U.dip = Math.max(0, U.dip - dt / 0.95); qN(X, 0.028, Z, 1.5 + Math.sin(t * 14) * 0.12, 1, 0.3, 0.12, 0.9, 0, 1, 0); qN(X, 0.024, Z, 1.15, 0.12, 0.07, 0.05, 0.85, 0, 0, 0); if (fxRate(fdt, 30)) pSpawn(1, X + rnd(0.4), 0.05, Z + rnd(0.4), rnd(0.7), 1.4 + Math.random(), rnd(0.7), 0.5, 0.1, 0.28, [0.5, 0.36, 0.22, 0.7]); tw = Math.sin(t * 34) * 0.06; if (m.t !== 1) tr = 0;
    } else if (U.dip > 0) { U.dip = 0; fxSnd('boing', m.x, m.y, 0.8); U.pop = 1; }
    if (U.pop > 0) { U.pop = Math.max(0, U.pop - dt * 2.6); y += Math.sin(U.pop * Math.PI) * 0.45; }
    if (m.t === 0 || m.t === 5) { if (mv && fxRate(fdt, 2.5)) pSpawn(4, X + rnd(0.2), 0.05, Z + rnd(0.2), 0, 0.02, 0, 0.9, 0.22, 0.1, mgCol(m.t).slice(0, 3).concat(0.4)); }
    else if (m.t === 2 || m.t === 8) y += Math.sin(t * 3 + m.id) * 0.09;
    if (m.t === 8) { if (m.st === 1) { if (chg) { fxSnd('charge', m.x, m.y, 0.6); monAct(U, 'a', 1, 1); } tw = Math.sin(t * 60) * 0.05; em = 0.35 + 0.35 * Math.sin(t * 30); y += 0.12; } if (m.st === 2) { if (chg) fxSnd('ballroll', m.x, m.y, 0.6); sx = 0.9; if (fxRate(fdt, 30)) pSpawn(0, X + rnd(0.2), 0.7, Z + rnd(0.2), 0, 0, 0, 0.3, 0.14, 0.02, [3, 2, 0.3]); } }
    else if (m.t === 3) { const ball = m.st === 1 || m.st === 2; U.O.visible = !ball; U.ball.visible = ball; if (ball) { U.ball.rotation.y = U.rot; U.ball.rotateX((m.st === 2 ? 17 : 26) * t % 6.2832); y = m.st === 1 ? Math.abs(Math.sin(t * 26)) * 0.07 : 0; if (fxRate(fdt, m.st === 2 ? 26 : 12)) pSpawn(1, X + rnd(0.2) - DX[m.d & 3] * 0.35, 0.12, Z + rnd(0.2) - DY[m.d & 3] * 0.35, rnd(0.6) - DX[m.d & 3], 0.6, rnd(0.6) - DY[m.d & 3], 0.5, 0.14, 0.34, [0.85, 0.68, 0.45, 0.4]); } if (m.st === 1 && chg) fxSnd('charge', m.x, m.y, 0.8); if (m.st === 2 && chg) fxSnd('ballroll', m.x, m.y, 0.6); if (m.st === 3) { if (chg) { fxSnd('thud', m.x, m.y); fxDust(X, Z); } rz = Math.sin(t * 7) * 0.24; if (fxRate(fdt, 14)) pSpawn(0, X + Math.cos(t * 9) * 0.35, 1.15 * S, Z + Math.sin(t * 9) * 0.35, 0, 0.2, 0, 0.35, 0.09, 0.02, CP.stun); } }
    else if (m.t === 4) { const f = m.st === 5; if (f) { sx = 1.24 + Math.sin(t * 22) * 0.05; sy = 1.1; em = 0.15 + 0.15 * Math.sin(t * 22); if (fxRate(fdt, 8)) pSpawn(1, X + rnd(0.1), 1.1 * S, Z + 0.1, rnd(0.2), 0.7, 0, 0.6, 0.08, 0.2, 0.3); } if (f && chg) { fxSnd('gulp', m.x, m.y, 1); monAct(U, 'a', 1, 1.6); } if (!f && U.st === 5) { fxSnd('spit', m.x, m.y, 1); monAct(U, 'a', 1, 1.8); } if (mv && !U.up) { U.up = 1; fxSnd('croak', m.x, m.y, 0.3); } if (!mv) U.up = 0; }
    else if (m.t === 6) { y += Math.sin(t * 2.6 + m.id) * 0.09; const hid = m.st === 4; em = -1; U.al += ((hid ? 0.16 : 0.95) - U.al) * Math.min(1, dt * 5); U.mat.opacity = U.al; U.mat.depthWrite = U.al > 0.5; U.mesh.castShadow = U.al > 0.5 && !G.lo; if (hid !== (U.st === 4)) fxSnd('booo', m.x, m.y, 0.5); }
    else if (m.t === 7) { if (m.st === 1) y += Math.max(0, 1 - (t - U.born) * 1.4) * 1.6; }
    else if (m.t === 9) { if (m.hp < m.mh && !m.big) { em = 0.12 + 0.1 * Math.sin(t * 12); if (fxRate(fdt, 5)) pSpawn(1, X + rnd(0.2), 1.05 * S, Z, rnd(0.2), 0.8, 0, 0.5, 0.08, 0.2, 0.9); } }   // ficou bravo: vermelho e correndo
    else if (m.t === 10) { y += Math.sin(t * 4 + m.id) * 0.05; if (m.st === 6) { if (chg) fxSnd('charge', m.x, m.y, 1); em = 0.3 + 0.3 * Math.sin(t * 26); tw = Math.sin(t * 50) * 0.04; if (fxRate(fdt, 30)) pSpawn(0, X + DX[m.d & 3] * 0.45 * S + rnd(0.12), 0.75 * S, Z + DY[m.d & 3] * 0.45 * S + 0.1, 0, 0.8, 0, 0.35, 0.12, 0.02, CP.ember); } if (m.st !== 6 && U.st === 6) { monAct(U, 'a', 1, 1.6); fxSnd('roar', m.x, m.y, 0.5); } }
    if (U.mx) { if (UI.fcs && UI.fcs.id === m.id) { monAct(U, U.acts.c ? 'c' : 'w'); tr = 0; } else if (m.st === 3) monAct(U, 'i', 0, 0.5); else if (go || (T[3] >= 0.5)) monAct(U, 'w', 0, m.t === 2 ? 1.6 : m.t === 8 ? 1.8 : clamp(MON[m.t].sp * 0.95, 0.9, 1.8)); else monAct(U, 'i'); if (!U.mesh || U.O.visible) U.mx.update(dt); }
    else { const q = Math.sin(ph) * (go ? 0.13 : 0.05); sy *= 1 + q; sx *= 1 - q * 0.6; y += go ? Math.abs(Math.sin(ph)) * 0.05 : 0; }
    U.rot += mgAng(tr, U.rot) * Math.min(1, dt * 10); const fl = U.hit > 0 && Math.sin(t * 50) > 0 ? 1 : 0; if (em < 0) U.mat.emissive.setRGB(Math.max(fl, 0.05), Math.max(fl * 0.9, 0.3 + 0.08 * Math.sin(t * 4)), Math.max(fl * 0.8, 0.42)); else U.mat.emissive.setRGB(Math.max(fl, em), Math.max(fl * 0.9, em * 0.12), fl * 0.8);
    const born = Math.min(1, (t - U.born) * 4); U.st = m.st; U.root.position.set(X + tw, y * S - U.dip * U.top * S * 1.1, Z); U.tilt.rotation.set(-0.3, 0, rz); U.B.rotation.y = U.rot; U.B.scale.set(sx, sy, sx); U.root.scale.setScalar(S * (m.st === 7 ? 1 : born) * (U.hit > 0 ? 1 + Math.sin(U.hit * 25) * 0.08 : 1));
    if (m.st !== 7) qN(X, 0.02, Z, (m.big ? 2.1 : 1.05) * (1 - y * 0.12), 0, 0, 0, 0.6 * (m.t === 6 ? U.al : 1) * Math.max(0.45, 1 - y * 0.25), 0, 0, 0);
    if (m.big) qN(X, 0.026, Z, 2.3 + Math.sin(t * 5) * 0.1, 1, 0.2, 0.1, 0.8, 0, 1, 0);
  }
  for (const [id, U] of MG.mons) if (!seen.has(id)) { MG.mons.delete(id); if (V.ph !== 'count' && live && !U.gone) { U.dead = 0.0001; if (U.ball) { U.ball.visible = false; U.O.visible = true; } monAct(U, 'd', 1, U.mx ? 1.5 : 1); fxSnd('squish', U.x, U.y, 0.8); fxBurst(wx(U.x), wz(U.y), mgCol(U.t).map(v => v * 3), 10); MB.dead.push(U); } else mgFree(U); }
  for (let i = MB.dead.length - 1; i >= 0; i--) {   // cai tostado e estoura
    const U = MB.dead[i]; U.dead += dt; const L = U.big ? 0.95 : 0.55, u = Math.min(1, U.dead / 0.18), g = 1 - 0.82 * u; U.mat.color.setRGB(g, g, g); U.mat.emissive.setRGB(0.25 * (1 - U.dead / L), 0.05 * (1 - U.dead / L), 0); U.mat.opacity = 1; if (U.mx) U.mx.update(dt); else U.B.scale.y = Math.max(0.2, 1 - U.dead * 1.4); U.root.position.y *= Math.exp(-dt * 6); if (fxRate(fdt, 16)) pSpawn(1, wx(U.x) + rnd(0.25), 0.4 * U.sc, wz(U.y) + rnd(0.25), rnd(0.3), 1.2, rnd(0.3), 0.6, 0.12, 0.35, 0.18);
    if (U.dead > L || !live) { if (live) mgPuff(wx(U.x), wz(U.y), U.t, U.big); MB.dead.splice(i, 1); mgFree(U); }
  }
}
// ---------- robô gigante ----------
function mgBoss() {
  const mat = mgMat(0.36), root = new THREE.Group(), B = mgGroup(root), U = { root, B, mat }; mat.metalness = 0.35; const M = 0xc3cad9, D = 0x2b3150, Y = 0xff9a1f, L = 0xf0f3f8;
  // pés e pernas
  U.F = []; for (const s of [-1, 1]) { const f = mgGroup(B, 0.62 * s, 0, 0); f.p(gB(), D, 0, 0.2, 0.12, 0.85, 0.4, 1.25); f.p(gB(), Y, 0, 0.12, 0.7, 0.86, 0.16, 0.14); f.p(gC(), L, 0, 0.6, 0, 0.22, 0.6, 0.22); f.p(gB(), M, 0, 0.62, 0.16, 0.5, 0.36, 0.3); f.bake(mat); U.F.push(f); }
  const T = U.T = mgGroup(B, 0, 0.9, 0); T.p(gB(), M, 0, 0.75, -0.08, 2.1, 1.45, 1.35); T.p(gB(), D, 0, 0.12, 0, 1.7, 0.3, 1.2); T.p(gB(), L, 0, 1.5, -0.05, 1.85, 0.16, 1.2); T.p(gB(), D, 0, 0.78, 0.52, 1.24, 1.16, 0.3);
  for (let i = 0; i < 5; i++) T.p(gB(), i & 1 ? D : Y, -0.64 + i * 0.32, 0.07, 0.6, 0.3, 0.16, 0.08); for (const s of [-1, 1]) { T.p(gC(), D, 0.7 * s, 1.72, -0.42, 0.16, 0.5, 0.16); T.p(gC(), Y, 0.7 * s, 1.99, -0.42, 0.19, 0.08, 0.19); T.p(gs(), Y, 0.88 * s, 1.36, 0.6, 0.07); T.p(gs(), Y, 0.88 * s, 0.24, 0.6, 0.07); } T.bake(mat);
  // peito: núcleo e as duas portas
  U.core = new THREE.Mesh(gS(), new THREE.MeshBasicMaterial({ color: 0xff5a1f })); U.core.scale.set(0.42, 0.42, 0.2); U.core.position.set(0, 0.78, 0.66); T.add(U.core);
  U.dL = mgGroup(T, -0.6, 0.78, 0.7); U.dL.p(gB(), L, 0.3, 0, 0, 0.6, 1.12, 0.1); U.dL.p(gB(), Y, 0.3, 0.34, 0.05, 0.46, 0.09, 0.04); U.dL.p(gB(), Y, 0.3, -0.34, 0.05, 0.46, 0.09, 0.04); U.dL.bake(mat); U.dR = mgGroup(T, 0.6, 0.78, 0.7); U.dR.p(gB(), L, -0.3, 0, 0, 0.6, 1.12, 0.1); U.dR.p(gB(), Y, -0.3, 0.34, 0.05, 0.46, 0.09, 0.04); U.dR.p(gB(), Y, -0.3, -0.34, 0.05, 0.46, 0.09, 0.04); U.dR.bake(mat);
  // cabeça
  const H = U.H = mgGroup(T, 0, 1.62, 0.12); H.p(gC(), D, 0, 0.05, 0, 0.3, 0.2, 0.3); H.p(gB(), M, 0, 0.46, 0, 1.15, 0.72, 0.9); H.p(gB(), 0x12152a, 0, 0.5, 0.42, 0.95, 0.36, 0.14); H.p(gB(), Y, 0, 0.17, 0.42, 0.62, 0.14, 0.12); for (let i = 0; i < 4; i++) H.p(gB(), D, -0.21 + i * 0.14, 0.17, 0.49, 0.05, 0.13, 0.02); H.p(gB(), Y, 0, 0.84, -0.05, 0.2, 0.1, 0.8); for (const s of [-1, 1]) { H.p(gC(), D, 0.62 * s, 0.45, 0, 0.2, 0.16, 0.2, 0, 0, Math.PI / 2); H.p(gC(), L, 0.72 * s, 0.75, 0, 0.03, 0.6, 0.03, 0, 0, s * -0.2); H.p(gs(), 0xff3b30, 0.785 * s, 1.06, 0, 0.09); } H.bake(mat);
  U.eM = new THREE.MeshBasicMaterial({ color: 0x46e0ff }); U.E = [-1, 1].map(s => { const e = new THREE.Mesh(gm('eye', () => new RoundedBoxGeometry(0.26, 0.17, 0.05, 2, 0.03)), U.eM); e.position.set(0.24 * s, 0.5, 0.51); H.add(e); return e; });
  // braços
  U.A = []; for (const s of [-1, 1]) { const a = mgGroup(T, 1.18 * s, 1.18, 0); a.p(gS(), Y, 0.08 * s, 0, 0, 0.34); a.p(gC(), L, 0.14 * s, -0.42, 0.04, 0.16, 0.6, 0.16); a.p(gB(), M, 0.16 * s, -0.8, 0.1, 0.42, 0.5, 0.46); a.p(gB(), D, 0.16 * s, -1.16, 0.14, 0.6, 0.42, 0.62); for (let i = 0; i < 3; i++) a.p(gB(), L, (0.16 + (i - 1) * 0.18) * s, -1.22, 0.46, 0.15, 0.22, 0.12); a.bake(mat); U.A.push(a); }
  // base de metal na arena
  const P0 = U.pad = mgGroup(scene, 0, 0, 0); P0.p(gB(), 0x3a4160, 0, 0.13, 0, 2.94, 0.26, 2.94); P0.p(gB(), 0x565f86, 0, 0.27, 0, 2.5, 0.06, 2.5); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { P0.p(gB(), i & 1 ? 0x1c2036 : Y, -1.24 + i * 0.31, 0.27, 1.36 * s, 0.3, 0.05, 0.16); P0.p(gB(), i & 1 ? 0x1c2036 : Y, 1.36 * s, 0.271, -1.24 + i * 0.31, 0.16, 0.05, 0.3); } P0.p(gC(), 0x1c2036, 0, 0.29, 0, 0.9, 0.05, 0.9); P0.bake(mgMat(0.6)); P0.mesh.receiveShadow = true;
  scene.add(root); return U;
}
function mgBossDraw(dt, fdt, t) {
  const b = V.boss; let U = MG.boss; if (!b) { if (U) U.root.visible = U.pad.visible = false; if (MG.bx) MG.bx.ep = -1; return; }
  if (!U) U = MG.boss = mgBoss(); const Q = MG.bx || (MG.bx = {}); if (Q.ep !== V.epoch) { Q.ep = V.epoch; Q.st = -1; Q.x = 6; Q.y = 5; Q.hp = b.hp; Q.open = 0; Q.hit = 0; Q.dead = 0; Q.t = 0; }
  if (b.st !== Q.st || (b.st === 2 && b.t < Q.t - 0.3)) { if (b.st === 2) { Q.fx = Q.st === 3 ? Q.x : 6; Q.fy = Q.st === 3 ? Q.y : 5; fxSnd('robojump', 6, 5); fxDust(wx(Q.fx), wz(Q.fy)); } if (b.st === 3) { fxShake(0.55); fxSnd('slam', b.tx, b.ty, 1.3); fxSnd('boomS', b.tx, b.ty); Au.buzz(80); for (let a = 0; a < 16; a++) pSpawn(1, wx(b.tx) + Math.cos(a * 0.393) * 1.2, 0.2, wz(b.ty) + Math.sin(a * 0.393) * 1.2, Math.cos(a * 0.393) * 3.2, 0.7, Math.sin(a * 0.393) * 3.2, 0.7, 0.3, 0.8, 0.8); fxRing(wx(b.tx), wz(b.ty), 5, 7, 1, 0.8, 0.5); } if (b.st === 5) fxSnd('alarm', 6, 5, 0.6); if (b.st === 6) fxSnd('charge', 6, 5, 1); if (b.st === 7) fxSnd('robo', 6, 5); if (b.st === 8) { fxSnd('hiss', 6, 5, 1); fxSnd('shdown', 6, 5, 0.8); } if (Q.st === 8 && b.st !== 8) fxSnd('clang', 6, 5, 0.9); if (b.st === 9) { fxSnd('roar', 6, 5, 1.2); fxShake(0.5); } if (b.st === 10) { fxSnd('roar', 6, 5, 1); Q.dead = 0; } Q.st = b.st; Q.t = b.t; }
  if (Math.abs(b.t - Q.t) > 0.25) Q.t = b.t; else Q.t += V.pz || V.ph !== 'play' ? 0 : fdt + (b.t - Q.t) * 0.1; const T = Q.t;
  if (b.hp < Q.hp) { Q.hit = 0.45; fxSnd('clang', 6, 5, 1); fxSnd('robo', 6, 5); fxBurst(0, 0.9, CP.stun, 16); fxShake(0.25); } Q.hp = b.hp; if (Q.hit > 0) Q.hit -= fdt;
  let x = 6, y = 5, h = 0.3, sq = 1, sh = 0; const rg = b.rg, bob = Math.sin(t * (2.2 + rg)) * 0.04;
  if (b.st === 1) sq = 1 - Math.min(1, T / 0.5) * 0.24;
  else if (b.st === 2) { const u = clamp(T / Math.max(0.3, b.d || 1.5), 0, 1), k = clamp(u / 0.55, 0, 1), e = k * k * (3 - 2 * k); x = lerp(Q.fx, b.tx, e); y = lerp(Q.fy, b.ty, e); h = u < 0.82 ? 7.2 * Math.sin(Math.min(1, u / 0.45) * 1.571) : 7.2 * (1 - (u - 0.82) / 0.18) ** 1.4; sq = u < 0.12 ? 1.22 : u > 0.82 ? 1.16 : 1.05; }
  else if (b.st === 3) { x = b.tx; y = b.ty; h = 0; sq = 1 - 0.3 * Math.exp(-T * 7) * Math.cos(T * 18); }
  else if (b.st === 4) { const u = clamp(T / 0.7, 0, 1); x = lerp(b.tx, 6, u); y = lerp(b.ty, 5, u); h = 0.3 * u + Math.sin(u * Math.PI) * 2.6; }
  else if (b.st === 9) sh = 0.09; else if (b.st === 10) { sh = 0.12; if (V.ph === 'play' || V.ph === 'rend') UI.fcs = { x: 6, y: 5.4, k: 0.52, bs: 1 }; }
  Q.x = x; Q.y = y; const X = wx(x) + (sh ? rnd(sh) : 0) + (Q.hit > 0 ? rnd(0.08) : 0), Z = wz(y) + (sh ? rnd(sh) : 0);
  U.root.visible = !(b.st === 10 && T > 3); U.pad.visible = true; U.root.position.set(X, h, Z); U.B.scale.set(1 / Math.sqrt(sq) * 1.06, sq * 1.0, 1 / Math.sqrt(sq) * 1.06);
  const op = b.st === 8 ? 1 : 0; Q.open += (op - Q.open) * Math.min(1, dt * 7); U.dL.rotation.y = -Q.open * 2.1; U.dR.rotation.y = Q.open * 2.1; const pu = 0.75 + 0.25 * Math.sin(t * 12); U.core.material.color.setRGB(3.4 * pu * (0.2 + Q.open), 0.9 * pu * (0.2 + Q.open), 0.25); U.core.scale.set(0.42 * (0.9 + 0.12 * pu), 0.42 * (0.9 + 0.12 * pu), 0.12 + Q.open * 0.16);
  const tired = op ? 1 : 0; U.H.rotation.x += ((tired ? 0.3 : 0) - U.H.rotation.x) * Math.min(1, dt * 6); U.H.rotation.z = tired ? Math.sin(t * 5) * 0.13 : Math.sin(t * 1.3) * 0.05; U.H.rotation.y = tired ? 0 : Math.sin(t * 0.9) * 0.35; U.T.position.y = 0.9 + bob; const up = b.st === 5 ? 1 : 0, am = b.st === 2 ? 0.8 : 0; for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, a = U.A[i], tx = up ? -2.6 : am ? -0.7 : tired ? 0.12 : Math.sin(t * 1.8 + i * 3) * 0.12, tz = up ? s * 0.2 : am ? s * 1.1 : b.st === 9 ? s * 0.9 : s * 0.1; a.rotation.x += (tx - a.rotation.x) * Math.min(1, dt * 9); a.rotation.z += (tz - a.rotation.z) * Math.min(1, dt * 9); }
  const ec = b.st === 6 ? [5, 0.3, 3] : op ? [0.6, 0.6, 0.7] : rg === 2 ? [4, 0.4, 0.2] : rg === 1 ? [4, 2, 0.3] : [0.6, 3, 4]; U.eM.color.setRGB(...ec); for (const e of U.E) e.scale.set(b.st === 6 ? 1.3 : 1, op ? 0.35 : rg && b.st !== 6 ? 0.7 : 1, 1); for (let i = 0; i < 2; i++) U.E[i].rotation.z = rg ? (i ? 0.3 : -0.3) : 0;
  const f = Q.hit > 0 && Math.sin(t * 60) > 0 ? 0.8 : 0, red = rg === 2 ? 0.12 + 0.08 * Math.sin(t * 6) : rg ? 0.04 : 0; U.mat.emissive.setRGB(f + red, f * 0.9, f * 0.8);
  if (rg && fxRate(fdt, rg * 7)) pSpawn(1, X + (Math.random() < 0.5 ? -0.75 : 0.75), h + 3, Z - 0.4, rnd(0.3), 1.6, rnd(0.2), 0.9, 0.16, 0.5, rg === 2 ? 0.15 : 0.5); if (op && fxRate(fdt, 24)) pSpawn(1, X + rnd(0.6), h + 1.7, Z + 0.85, rnd(1.6), 0.7, 1 + Math.random(), 0.7, 0.14, 0.45, 0.9);
  if (op) { const q = (t * 1.6) % 1; for (const e of [0, 0.5]) qN(X, 0.32, Z, 3.4 + ((q + e) % 1) * 1.6, 0.4, 1, 0.45, 0.85 * (1 - (q + e) % 1), 0, 1, 0); for (let i = 0; i < 12; i++) { const S = [[4, 4], [4, 5], [4, 6], [8, 4], [8, 5], [8, 6], [5, 3], [6, 3], [7, 3], [5, 7], [6, 7], [7, 7]][i]; if (V.grid[idx(S[0], S[1])] === EMPTY) qA(wx(S[0]), 0.03, wz(S[1]), 0.9, 0.2, 1, 0.35, 0.3 + 0.2 * Math.sin(t * 8 + i), 0, 3, 0); } }   // casas em que a bomba acerta
  qN(wx(x), 0.32 * (b.st === 2 || b.st === 3 ? 0.1 : 1), wz(y), 3.8 - Math.min(2, h * 0.25), 0, 0, 0, 0.6, 0, 0, 0);
  if (b.st === 10) { if (T < 3 && fxRate(fdt, 7)) { const a = rnd(1.1), c = Math.random() * 2.6; pSpawn(0, X + a, c + 0.5, Z + 0.7, rnd(2), 2, rnd(2), 0.5, 0.25, 0.04, CP.ember); fxLight(X + a, Z, 0xff8833, 60); fxSnd('boomS', 6, 5, 0.7); fxShake(0.18); } U.B.rotation.z = Math.sin(T * 9) * 0.06 * T; U.B.scale.y *= 1 - Math.max(0, T - 2) * 0.35; if (T > 3 && !Q.dead) { Q.dead = 1; G.hs = 0.3; mgScrap(X, Z); fxSnd('boomA', 6, 5, 1.2); fxShake(0.9); Au.buzz([90, 40, 160]); for (let k = 0; k < 60; k++) pSpawn(0, X + rnd(0.8), 0.6 + Math.random() * 2, Z + rnd(0.8), rnd(6), 2 + Math.random() * 6, rnd(6), 0.8 + Math.random() * 0.6, 0.22, 0.03, [CP.ember, CP.stun, CP.dash][k % 3]); for (let k = 0; k < 16; k++) pSpawn(1, X + rnd(1), 0.6 + Math.random() * 1.6, Z + rnd(1), rnd(2.5), 1.4, rnd(2.5), 1.3, 0.5, 1.4, 0.25); fxRing(X, Z, 8, 8, 1, 0.6, 0.2); } } else U.B.rotation.z = b.st === 9 ? Math.sin(t * 40) * 0.03 : 0;
}
// pedaços grandes voando e quicando quando o robô estoura
function mgScrap(x, z) {
  if (!MG.scrap) { const mat = mgMat(0.4); MG.scrap = [[0xc3cad9, 1.0, 0.6, 0.7], [0xff9a1f, 0.7, 0.3, 0.7], [0x2b3150, 0.6, 0.6, 0.5], [0xf0f3f8, 0.9, 0.2, 0.5], [0xc3cad9, 0.4, 0.8, 0.4], [0x2b3150, 0.8, 0.35, 0.8], [0xff9a1f, 0.3, 0.3, 0.9], [0xf0f3f8, 0.5, 0.5, 0.5]].map(q => { const g = mgGroup(scene); g.p(gB(), q[0], 0, 0, 0, q[1], q[2], q[3]); g.bake(mat); return { g, h: q[2] / 2 }; }); }
  MG.scrap.forEach((o, i) => { const a = i * 0.785 + 0.3, v = 2.4 + Math.random() * 2; o.g.visible = true; o.g.position.set(x + Math.cos(a) * 0.5, 1 + Math.random() * 1.2, z + Math.sin(a) * 0.5); o.v = [Math.cos(a) * v, 5 + Math.random() * 4, Math.sin(a) * v]; o.w = [rnd(9), rnd(9), rnd(9)]; o.ep = V.epoch; });
}
function mgScrapTick(dt) {
  if (!MG.scrap) return; for (const o of MG.scrap) { if (!o.g.visible) continue; if (o.ep !== V.epoch || (V.ph !== 'play' && V.ph !== 'rend')) { o.g.visible = false; continue; } const p = o.g.position, v = o.v; v[1] -= 15 * dt; p.x += v[0] * dt; p.y += v[1] * dt; p.z += v[2] * dt; o.g.rotation.x += o.w[0] * dt; o.g.rotation.y += o.w[1] * dt; o.g.rotation.z += o.w[2] * dt; if (p.y < o.h + 0.05) { p.y = o.h + 0.05; if (v[1] < -1.5) { fxDust(p.x, p.z); fxSnd('clang', p.x + 6, p.z + 5, 0.4); } v[1] = Math.abs(v[1]) * 0.36; v[0] *= 0.6; v[2] *= 0.6; o.w = o.w.map(q => q * 0.5); } }
}
// ---------- avisos no chão ----------
function modeAim(f, o, t) {
  if (f.bt === 13) { const u = clamp(1 - o.tt / 0.95, 0, 1), bl = 0.6 + 0.4 * Math.sin(t * 30); for (const c of f.cells) { const X = wx(c[0]), Z = wz(c[1]), y0 = V.grid[idx(c[0], c[1])] === BLOCK ? 0.84 : 0; qN(X, y0 + 0.022, Z, 0.98, 0.75, 0.12, 0, 0.5, 0, 3, 0); qA(X, y0 + 0.03, Z, 0.94 * (0.3 + 0.7 * u), 1, 0.45, 0.06, (0.35 + 0.5 * u) * bl, 0, 3, 0); } return; }   // casas marcadas: o quadro vermelho enche até a hora do golpe
  const u = clamp(1 - o.tt / Math.max(0.3, o.life), 0, 1), bl = u > 0.7 ? (Math.sin(t * 40) > 0 ? 1 : 0.45) : 0.75, L = f.bt === 12;
  for (const c of f.cells) { const X = wx(c[0]), Z = wz(c[1]), y0 = V.grid[idx(c[0], c[1])] === BLOCK ? 0.84 : 0; qN(X, y0 + 0.024, Z, 0.98, L ? 0.55 : 0.75, 0, L ? 0.4 : 0.02, 0.5 * bl, 0, 3, 0); qA(X, y0 + 0.03, Z, 0.96 * (0.25 + 0.75 * u), 1, L ? 0.15 : 0.2, L ? 0.75 : 0.08, 0.55 * bl, 0, 3, 0); }
  const X = wx(f.x), Z = wz(f.y); if (f.bt === 10) { qN(X, 0.05, Z, 2.2 - 1.2 * u, 1, 0.9, 0.3, 0.9, 0, 1, 0); MG.dn.push([X, Z, o.tt]); } else if (f.bt === 11) { qN(X, 0.05, Z, 4.6 - 1.6 * u, 1, 0.9, 0.3, 0.9, 0, 1, 0); qN(X, 0.04, Z, 0.6 + 2.8 * u, 0, 0, 0, 0.55, 0, 0, 0); }
}
function mgDrops(t) {   // bombas caindo do céu
  const L = MG.dn; if (!MG.drops.length && !L.length) return; for (let i = 0; i < L.length; i++) { let g = MG.drops[i]; if (!g) { g = mgGroup(scene); g.p(gS(), 0x23273a, 0, 0, 0, 0.3, 0.38, 0.3); g.p(gT(), 0xffb51f, 0, 0.02, 0, 0.29, 0.29, 0.3, Math.PI / 2); g.p(gC(), 0xd4343a, 0, 0.38, 0, 0.13, 0.2, 0.13); for (let k = 0; k < 4; k++) g.p(gB(), 0xd4343a, Math.sin(k * 1.571) * 0.15, 0.48, Math.cos(k * 1.571) * 0.15, 0.05 + (k & 1) * 0.2, 0.26, 0.25 - (k & 1) * 0.2); g.bake(G.hazMat || (G.hazMat = mgMat(0.42))); MG.drops[i] = g; } const h = L[i][2] * 9.5; g.visible = h < 14; g.position.set(L[i][0], 0.35 + h, L[i][1]); g.rotation.y = t * 6; if (g.visible) qN(L[i][0], 0.045, L[i][1], 0.9 * clamp(1 - h / 14, 0.2, 1), 0, 0, 0, 0.6, 0, 0, 0); }
  for (let i = L.length; i < MG.drops.length; i++) MG.drops[i].visible = false;
}
// ---------- batata ----------
function mgPot(dt, fdt, t) {
  const p = V.pot; let U = MG.pot; if (!p || p.h < 0 || V.ph !== 'play' && V.ph !== 'rend') { if (U) U.g.visible = false; if (U) U.h = -1; return; }
  if (!U) { const mat = mgMat(0.75), g = mgGroup(scene); g.p(gS(), 0xd9a45a, 0, 0, 0, 0.34, 0.27, 0.28); g.p(gS(), 0xd9a45a, 0.13, 0.05, 0.02, 0.25, 0.24, 0.25); g.p(gS(), 0xd9a45a, -0.15, -0.03, 0.01, 0.23, 0.22, 0.24); for (const q of [[-0.24, 0.12, 0.17], [0.27, 0.16, 0.14], [0.05, -0.17, 0.2], [-0.05, 0.23, 0.08], [0.18, -0.1, 0.22]]) g.p(gs(), 0x9a6a30, q[0], q[1], q[2], 0.035, 0.028, 0.025); mgEyes(g, 0.1, 0.06, 0.23, 0.08); g.p(gS(), 0x5a2508, 0, -0.08, 0.265, 0.07, 0.05, 0.03); g.p(gC(), 0xc98d3a, 0.05, 0.3, 0, 0.025, 0.16, 0.025, 0, 0, -0.3); g.bake(mat); U = MG.pot = { g, mat, h: -1, k: 1, x: 0, y: 0 }; }
  const c = G.chars[p.h], q = c || rpos(p.h), hx = wx(q.x), hz = wz(q.y); if (U.h !== p.h) { U.fx = U.h >= 0 ? U.x : hx; U.fy = U.h >= 0 ? U.y : hz - 3; U.k = 0; U.h = p.h; if (V.ph === 'play' && t - G.arenaT > 0.5) { fxSnd('potpass', q.x, q.y, 1); fxRing(hx, hz, 2.2, 5, 1, 0.5, 0.1); if (p.h === myIdx()) { Au.buzz([50, 30, 50]); } } }
  U.k = Math.min(1, U.k + dt * 4.5); if (U.t0 == null || Math.abs(p.t - U.t0) > 0.3) U.t0 = p.t; else if (!V.pz) U.t0 -= dt; const left = Math.max(0, U.t0), hot = clamp(1 - left / POT_T, 0, 1), sp = 5 + hot * hot * 26; U.ph = (U.ph || 0) + dt * sp; const pu = 1 + Math.sin(U.ph) * (0.05 + hot * 0.16);
  U.x = lerp(U.fx, hx, U.k); U.y = lerp(U.fy, hz, U.k); const y = 2.25 + Math.sin(U.k * Math.PI) * 1.2 + Math.abs(Math.sin(t * 7)) * 0.08; U.g.visible = V.ph === 'play'; U.g.position.set(U.x, y, U.y); U.g.scale.setScalar(1.25 * pu); U.g.rotation.set(-0.5, Math.sin(t * 3) * 0.3, Math.sin(U.ph * 0.5) * 0.18); U.mat.emissive.setRGB(hot * 0.75 * (0.5 + 0.5 * Math.sin(U.ph)), hot * 0.1, 0);
  if (fxRate(fdt, 26)) pSpawn(0, U.x + 0.1, y + 0.45, U.y - 0.1, rnd(0.8), 0.8 + Math.random(), rnd(0.8), 0.35, 0.09, 0.02, CP.ember); qA(U.x + 0.1, y + 0.48, U.y - 0.1, 0.5 + Math.random() * 0.25, 1, 0.75, 0.3, 1, t * 9, 7, 1);
  qA(hx, 0.035, hz, 2.1 + Math.sin(U.ph) * 0.2, 1, 0.25, 0.05, 0.55, 0, 0, 0); qN(hx, 0.032, hz, 1.7 + Math.sin(U.ph) * 0.12, 1, 0.3, 0.05, 1, 0, 1, 0);
  if (V.ph === 'play' && !V.pz) { U.tk = (U.tk || 0) - dt; if (U.tk <= 0) { U.tk = left < 3 ? 0.16 : left < 6 ? 0.32 : left < 10 ? 0.55 : 0.9; fxSnd('tick', q.x, q.y, p.h === myIdx() ? 1 : 0.6); } }
}
// ---------- porta de saída ----------
function mgDoor(dt, fdt, t) {
  const D = V.door; let U = MG.door; if (!D || V.ph === 'mend') { if (U) U.root.visible = false; return; }
  if (!U) { const mat = mgMat(0.6), root = new THREE.Group(), F = mgGroup(root); F.p(gB(), 0x8f98b8, -0.4, 0.55, 0, 0.16, 1.1, 0.24); F.p(gB(), 0x8f98b8, 0.4, 0.55, 0, 0.16, 1.1, 0.24); F.p(gm('arch', () => new THREE.TorusGeometry(0.4, 0.09, 6, 14, Math.PI)), 0x8f98b8, 0, 1.08, 0, 1, 1, 1.3); F.p(gB(), 0x6a7396, 0, 0.04, 0.08, 1, 0.08, 0.5); F.bake(mat); const d = mgGroup(root, -0.32, 0, 0.02); d.p(gB(), 0xb8692c, 0.32, 0.56, 0, 0.64, 1.1, 0.1); d.p(gS(), 0xb8692c, 0.32, 1.1, 0, 0.32, 0.3, 0.05); for (const y of [0.3, 0.85]) d.p(gB(), 0x5d3210, 0.32, y, 0.03, 0.66, 0.09, 0.1); d.p(gs(), 0xffc42e, 0.54, 0.56, 0.08, 0.05); d.bake(mat); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.34), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); gl.position.set(0, 0.68, -0.06); root.add(gl); scene.add(root); U = MG.door = { root, d, gl, k: 0 }; }
  const X = wx(D.x), Z = wz(D.y); U.root.visible = !!D.on; U.root.position.set(X, 0, Z - 0.2); if (!D.on) { U.k = 0; U.shown = 0; if (D.hint && V.grid[D.c] === BLOCK) { qA(X, 0.9, Z, 1.5 + Math.sin(t * 6) * 0.3, 1, 0.85, 0.3, 0.8, t, 7, 1); qN(X, 0.03, Z, 1.5 + Math.sin(t * 6) * 0.15, 1, 0.85, 0.2, 1, 0, 1, 0); if (fxRate(fdt, 12)) pSpawn(0, X + rnd(0.5), 0.9, Z + rnd(0.5), 0, 1.4, 0, 0.7, 0.1, 0.02, CP.stun); } return; }
  if (!U.shown) { U.shown = 1; fxSnd('spark', D.x, D.y); fxRing(X, Z, 2, 4, 1, 0.8, 0.3); } const op = D.open ? 1 : 0; if (op && U.k < 0.02 && !U.op) { U.op = 1; fxSnd('door', D.x, D.y, 1.2); } if (!op) U.op = 0; U.k += (op - U.k) * Math.min(1, dt * 5); U.d.rotation.y = -U.k * 1.9; const c = 1.2 + Math.sin(t * 5) * 0.3; U.gl.material.color.setRGB(op ? c * 1.6 : 0.04, op ? c * 1.3 : 0.04, op ? c * 0.5 : 0.08);
  if (op) { qA(X, 0.03, Z, 1.9 + Math.sin(t * 4) * 0.2, 1, 0.8, 0.3, 0.8, 0, 0, 0); const b = Math.abs(Math.sin(t * 3.2)) * 0.2; qN(X, 2.0 + b, Z, 0.6, 1, 1, 1, 1, 0, 2, 1); qN(X, 2.01 + b, Z, 0.44, 0.2, 1, 0.4, 1, 0, 2, 1); if (fxRate(fdt, 10)) pSpawn(0, X + rnd(0.4), 0.2, Z + rnd(0.3), 0, 1.3, 0, 0.8, 0.08, 0.02, CP.stun); }
}
// ---------- quem está caído, esperando ajuda ----------
function mgDown(t) {
  if (V.mode < 2 || V.ph !== 'play') return; for (const s of V.slots) { if (s.k === '-' || s.al || !(s.dn > 0)) continue; const p = rpos(s.i), X = wx(p.x), Z = wz(p.y), pr = clamp(s.dn, 0, 1), k = 1 + Math.sin(t * 6) * 0.06; qN(X, 0.03, Z, 1.9 * k, 1, 0.25, 0.2, 0.9, 0, 1, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832 - 1.571, on = i / 16 < pr; qN(X + Math.cos(a) * 0.95, 0.05, Z + Math.sin(a) * 0.95, on ? 0.3 : 0.16, on ? 0.25 : 1, on ? 1 : 1, on ? 0.4 : 1, on ? 1 : 0.5, 0, 0, 0); } qA(X, 1.25 + Math.sin(t * 4) * 0.08, Z, 0.7, 1, 0.3, 0.3, 0.9, 0, 7, 1); }
}
function mgStar(fdt, t) {   // estrela: brilho colorido em volta do herói
  if (V.mode !== 3 || V.ph !== 'play') return; for (const s of V.slots) { const c = G.chars[s.i], L = isSim() ? (s.star || 0) - Sim.time : s.stL || 0; if (s.k === '-' || !s.al || !c || !(L > 0)) continue; const a = L < 2 ? 0.5 + 0.5 * Math.sin(t * 24) : 1, X = c.g.position.x, Z = c.g.position.z, q = _c1.setHSL(t * 1.3 % 1, 1, 0.55);
  qA(X, 0.05, Z, 2.1 + Math.sin(t * 12) * 0.2, q.r, q.g, q.b, 0.9 * a, 0, 1, 0); qA(X, 0.6, Z, 2.2, q.r, q.g, q.b, 0.4 * a, 0, 0, 1); for (let k = fxRate(fdt, 40); k > 0; k--) pSpawn(0, X + rnd(0.45), 0.2 + Math.random() * 0.9, Z + rnd(0.45), rnd(0.4), 1.2, rnd(0.4), 0.5, 0.1, 0.02, [q.r * 4, q.g * 4, q.b * 4]); }
}
function mgWin(fdt, t) {   // entrou na porta: clarão dourado puxando para dentro
  const D = V.door; if (!D || V.ph !== 'rend' || V.res !== 1) return; const X = wx(D.x), Z = wz(D.y), c = G.chars[D.by | 0]; for (let k = fxRate(fdt, 90); k > 0; k--) { const a = Math.random() * 6.283; pSpawn(0, X + Math.cos(a) * 1.3, 0.3 + Math.random() * 1.3, Z + Math.sin(a) * 1.1, -Math.cos(a) * 2.6, 0.5, -Math.sin(a) * 2.4, 0.45, 0.12, 0.02, CP.stun); } qA(X, 0.8, Z - 0.1, 2.6 + Math.sin(t * 20) * 0.3, 1, 0.8, 0.35, 0.9, t, 7, 1); if (c && c.g.visible) { const u = clamp(UI.phT / 0.55, 0, 1); c.g.position.set(X, Math.sin(u * Math.PI) * 0.7, Z - 0.25 * u); c.g.rotation.y = t * 14; c.g.scale.setScalar(Math.max(0.01, 1 - u)); }
}
function modeDraw(dt, fdt, t) {
  if (!V.mode && !MG.mons.size && !MB.dead.length && !(MG.boss && MG.boss.root.visible) && !(MG.door && MG.door.root.visible) && !(MG.pot && MG.pot.g.visible) && !MG.dn.length) return;
  mgMons(dt, fdt, t); mgBossDraw(dt, fdt, t); mgDrops(t); mgPot(dt, fdt, t); mgDoor(dt, fdt, t); mgDown(t); mgStar(fdt, t); mgWin(fdt, t); mgScrapTick(dt); MG.dn.length = 0;
}
MG.dn = [];
