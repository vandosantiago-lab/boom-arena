// ===================== GRÁFICOS 3D =====================
const G = { q: 2, lo: true, w: 1, h: 1, inGame: false, shake: 0, epoch: -1, map: -1, rGrid: new Uint8Array(N), blocks: new Array(N).fill(null), burning: [], solids: [], bombs: new Map(), flames: new Map(), pus: new Map(), chars: [null, null, null, null, null, null], eSeen: [0, 0, 0, 0, 0, 0], emoT: [0, 0, 0, 0, 0, 0], time: 0, camT: new THREE.Vector3(), camD: 22, elev: 1.08, zoom: 0, portraits: [], icons: [], fx: 1, lights: [], decals: [], rings: [], tiles: [], TC: [], trash: [], youT: 0, comp: null, fz: 1, fx0: 0, fy0: 0, prof: [0, 0, 0, 0], seen: new Set(), dpr: 1, dprNow: 1, arenaT: 0, shT: 0, shUntil: 0 };
let ren, scene, cam, sun, hemi;
const wx = x => x - 6, wz = y => y - 5;
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const U = { t: { value: 0 }, b: { value: 1 } };   // relógio compartilhado pelos shaders (vento, fogo)

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = G.lo ? 2 : 4; return t; }
function speck(x, w, h, n, r, a0, a1, s0, s1, X0 = 0, Y0 = 0) { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${a0 + r() * (a1 - a0)})`; const s = s0 + r() * (s1 - s0); x.fillRect(X0 + r() * w, Y0 + r() * h, s, s); } }
function normalFrom(c, k) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, o = cv(w, h), ox = o.getContext('2d'), img = ox.createImageData(w, h), d = img.data;
  const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = L[y * w + ((x + w - 1) % w)], xr = L[y * w + ((x + 1) % w)], yu = L[((y + h - 1) % h) * w + x], yd = L[((y + 1) % h) * w + x];
    const nx = (xl - xr) * k, ny = (yd - yu) * k, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ox.putImageData(img, 0, 0); return ctex(o, false);
}
// material barato (Lambert, sem normal map) nas qualidades Leve/Médio; PBR com relevo só no Máximo
function mkMat(tr, o) {
  const p = {};
  if (o.tex) p.map = o.tex; else if (o.c) { p.map = ctex(o.c); if (o.rep) p.map.repeat.set(o.rep[0], o.rep[1]); if (o.clamp) p.map.wrapS = p.map.wrapT = THREE.ClampToEdgeWrapping; tr.push(p.map); }
  if (o.color != null) p.color = o.color; if (o.vc) p.vertexColors = true; if (o.side) p.side = o.side; if (o.at) p.alphaTest = o.at;
  let m;
  if (G.lo) m = new THREE.MeshLambertMaterial(p);
  else {
    p.roughness = o.rough == null ? 0.88 : o.rough; p.metalness = o.metal || 0;
    if (o.c && o.nk) { p.normalMap = normalFrom(o.c, o.nk); p.normalMap.repeat.copy(p.map.repeat); p.normalMap.wrapS = p.map.wrapS; p.normalMap.wrapT = p.map.wrapT; tr.push(p.normalMap); }
    m = new THREE.MeshStandardMaterial(p);
  }
  tr.push(m); return m;
}
// vento: balança os vértices com peso "sway" (folhas de palmeira, capim, flores)
function swayPatch(m) {
  m.onBeforeCompile = sh => { sh.uniforms.uT = U.t; sh.vertexShader = 'attribute float sway;\nuniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(uT * 1.6 + position.x * 1.3 + position.z * 0.7) * sway * 0.16; transformed.z += cos(uT * 1.25 + position.x * 0.8 + position.z * 1.1) * sway * 0.1;'); };
  m.customProgramCacheKey = () => 'sway'; return m;
}

// ---------- construtor de malhas estáticas unidas (1 draw call por material) ----------
const _m4 = new THREE.Matrix4(), _mI = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _p3 = new THREE.Vector3(), _q4 = new THREE.Quaternion(), _e3 = new THREE.Euler(), _s3 = new THREE.Vector3(), _c1 = new THREE.Color(), _c2 = new THREE.Color();
function TM(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return _m4.compose(_p3.set(x, y, z), _q4.setFromEuler(_e3.set(rx, ry, rz, 'YXZ')), _s3.set(sx, sy, sz)); }
class GB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.g = []; }
  // o: c (cor), c2 (cor no topo: degradê pela altura), uv/top [u0,v0,u1,v1] (região do atlas; top = face de cima de caixas),
  //    dims+uvS (UV em escala de mundo para caixas), sw (peso do vento), swU (peso pelo v do UV), up (normais para cima), two (dupla face), glow
  add(geo, M, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Nn = g.attributes.normal, Uv = g.attributes.uv, Cv = g.attributes.color, n = P.count, m = M || _mI;
    _n3.getNormalMatrix(m);
    let y0 = 0, y1 = 1; if (o.c2 != null || (o.sw && !o.swU)) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = Math.max(y0 + 1e-4, g.boundingBox.max.y); }
    if (o.c != null) _c1.set(o.c); else _c1.setRGB(1, 1, 1); if (o.c2 != null) _c2.set(o.c2);
    const per = n / 6, fd = o.dims, s = o.uvS || 1, uo = o.uvO, gl = o.glow ? 1 : 0;
    for (let pass = 0; pass < (o.two ? 2 : 1); pass++) for (let t = 0; t < n; t += 3) for (let q = 0; q < 3; q++) {
      const i = t + (pass ? (q === 1 ? 2 : q === 2 ? 1 : 0) : q);
      _p3.fromBufferAttribute(P, i); const ly = (_p3.y - y0) / (y1 - y0); _p3.applyMatrix4(m); this.p.push(_p3.x, _p3.y, _p3.z);
      if (o.up) this.n.push(0, 1, 0); else { _s3.fromBufferAttribute(Nn, i).applyMatrix3(_n3).normalize(); this.n.push(_s3.x, _s3.y, _s3.z); }
      let u = Uv ? Uv.getX(i) : 0, v = Uv ? Uv.getY(i) : 0; const f = (i / per) | 0, v0 = v;
      if (fd) { if (f < 2) { u *= fd[2] * s; v *= fd[1] * s; } else if (f < 4) { u *= fd[0] * s; v *= fd[2] * s; } else { u *= fd[0] * s; v *= fd[1] * s; } if (uo) { u += uo[0]; v += uo[1]; } }
      else { const R = (o.top && f === 2) ? o.top : o.uv; if (R) { u = R[0] + u * (R[2] - R[0]); v = R[1] + v * (R[3] - R[1]); } }
      this.u.push(u, v);
      if (Cv) this.c.push(Cv.getX(i), Cv.getY(i), Cv.getZ(i)); else if (o.c2 != null) this.c.push(lerp(_c1.r, _c2.r, ly), lerp(_c1.g, _c2.g, ly), lerp(_c1.b, _c2.b, ly)); else this.c.push(_c1.r, _c1.g, _c1.b);
      this.s.push(o.sw ? o.sw * (o.swU ? v0 : ly) : 0); this.g.push(gl);
    }
    return this;
  }
  get count() { return this.p.length / 3; }
  build(o = {}) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (o.uv !== false) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (o.color !== false) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (o.sway) g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 1)); if (o.glow) g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    return g;
  }
}
// bolha orgânica (copas de árvore, arbustos, pedras): esfera deformada com normais suaves
function blobGeo(r, det, amp, flat = 1) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, nn = g.attributes.normal, a = r() * 6, b = r() * 6, c = r() * 6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (Math.sin(x * 3.1 + a) * Math.sin(y * 2.7 + b) + 0.6 * Math.sin(z * 4.3 + c) * Math.cos(x * 2.2 + b) + 0.4 * Math.sin(y * 5.1 + a + z * 3.3));
    let Y = y * k * flat; if (flat < 1 && Y < -0.55 * flat) Y = -0.55 * flat - (-(Y) - 0.55 * flat) * 0.25;
    p.setXYZ(i, x * k, Y, z * k); const l = Math.hypot(x * k, Y / (flat * flat), z * k) || 1; nn.setXYZ(i, x * k / l, Y / (flat * flat) / l, z * k / l);
  }
  return g;
}

const THEMES = [
  { sky: [0x2b2620, 0x6a5540, 0x1d1b19], fog: 0x4a3f33, sun: 0xffe6bd, sunI: 2.7, sunPos: [-6, 13, 4], hemi: [0xffe3c0, 0x5a544c, 0.78], exp: 1.0 },
  { sky: [0x2f8fe8, 0xd8f2ff, 0xd9c08a], fog: 0xbfe6f5, sun: 0xfff1d0, sunI: 2.8, sunPos: [7, 12, 3.6], hemi: [0xbfe3ff, 0xd9c08a, 0.34], exp: 0.86 },
  { sky: [0x3f9be8, 0xd0f0ff, 0x4fae45], fog: 0xb8e4f0, sun: 0xfff6e0, sunI: 2.9, sunPos: [6, 13, -6], hemi: [0xd8f0ff, 0x4f9a3f, 0.38], exp: 0.92 },
  { sky: [0x5aa6e0, 0xffd9a0, 0xe0a860], fog: 0xf2c594, sun: 0xffcf94, sunI: 3.1, sunPos: [-8, 11, 3.4], hemi: [0xffeed6, 0xc99860, 0.42], exp: 0.9 },
  { sky: [0x27406e, 0x8fa3c4, 0x3a4a44], fog: 0x6d7f9c, sun: 0xe6e9ff, sunI: 2.5, sunPos: [-6, 11, -7], hemi: [0xb4c0e0, 0x454a52, 0.46], exp: 0.94 },
  { sky: [0x0a1430, 0x223a66, 0x122218], fog: 0x172744, sun: 0xf2f6ff, sunI: 2.3, sunPos: [-5, 13, 5], hemi: [0x9db4e0, 0x3a5a40, 0.62], exp: 1.0 },      // Estadio: noite de jogo, campo claro e arquibancada na penumbra
  { sky: [0xcfd6d4, 0xf0ece2, 0xb8b0a0], fog: 0xcac6ba, sun: 0xfff0d8, sunI: 1.9, sunPos: [-5, 13, 5], hemi: [0xf6f0e4, 0xb8a68c, 0.52], exp: 0.84 },     // Supermercado: luz morna de fim de tarde
  { sky: [0x0a1030, 0x263262, 0x161a28], fog: 0x1c2444, sun: 0xc4d2ff, sunI: 1.9, sunPos: [-5, 12, 4.5], hemi: [0x8a9ae0, 0x5a4a48, 0.98], exp: 1.24 },  // Cidade: noite, luar frio e luz quente dos postes
];

// ---------- pintura procedural ----------
function rr(x, a, b, w, h, rad) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, rad); else x.rect(a, b, w, h); }
function blotch(x, W, H, r, n, cols, r0, r1, X0 = 0, Y0 = 0) { for (let i = 0; i < n; i++) { const px = X0 + r() * W, py = Y0 + r() * H, q = r0 + r() * (r1 - r0), g = x.createRadialGradient(px, py, q * 0.1, px, py, q), c = cols[(r() * cols.length) | 0]; g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(px - q, py - q, q * 2, q * 2); } }
function crack(x, r, px, py, n, st, col, lw) { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); let a = r() * 6.28; for (let k = 0; k < n; k++) { a += (r() - 0.5) * 1.6; px += Math.cos(a) * st; py += Math.sin(a) * st; x.lineTo(px, py); } x.stroke(); }
// fiadas de pedras/tijolos (emenda na horizontal): cor variada, chanfro claro em cima e sombra embaixo
function stones(x, X0, Y0, W, H, r, o) {
  x.save(); x.beginPath(); x.rect(X0, Y0, W, H); x.clip(); x.fillStyle = o.mortar; x.fillRect(X0, Y0, W, H);
  const rh = H / o.rows, g = o.gap, b = o.base;
  for (let j = 0; j < o.rows; j++) {
    const cols = o.cols + (o.alt && (j & 1) ? 1 : 0), cw = W / cols, off = ((j & 1) ? cw / 2 : 0) + (o.jit ? (r() - 0.5) * cw * o.jit : 0), vs = []; for (let i = 0; i < cols; i++) vs.push([(r() - 0.5) * 2 * o.vary, (r() - 0.5) * o.vary * 0.6]);
    for (let i = -1; i <= cols; i++) {
      const v = vs[(i + cols) % cols], bx = X0 + i * cw + off + g / 2, by = Y0 + j * rh + g / 2, w = cw - g, h = rh - g;
      x.fillStyle = `rgb(${(b[0] + v[0] + v[1]) | 0},${(b[1] + v[0]) | 0},${(b[2] + v[0] - v[1]) | 0})`; rr(x, bx, by, w, h, o.round || 3); x.fill();
      x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(bx + 2, by + 1, w - 4, Math.max(1.5, h * 0.09)); x.fillStyle = 'rgba(0,0,0,.24)'; x.fillRect(bx + 2, by + h - Math.max(2, h * 0.11), w - 4, Math.max(2, h * 0.11));
    }
  }
  x.restore();
}
// tábuas de madeira com veios, frestas e pregos
function planks(x, X0, Y0, W, H, r, n, b, vert, nails) {
  x.save(); x.beginPath(); x.rect(X0, Y0, W, H); x.clip();
  const L = vert ? H : W, T = (vert ? W : H) / n;
  for (let i = 0; i < n; i++) {
    const v = (r() - 0.5) * 34, a = vert ? X0 + i * T : Y0 + i * T; x.fillStyle = `rgb(${(b[0] + v) | 0},${(b[1] + v * 0.8) | 0},${(b[2] + v * 0.6) | 0})`; if (vert) x.fillRect(a, Y0, T, H); else x.fillRect(X0, a, W, T);
    for (let k = 0; k < 9; k++) { const q = a + 2 + r() * (T - 4), s = r() * L * 0.5, e = s + L * (0.2 + r() * 0.5); x.strokeStyle = r() < 0.6 ? `rgba(40,20,5,${0.08 + r() * 0.14})` : `rgba(255,230,180,${0.06 + r() * 0.1})`; x.lineWidth = 0.8 + r(); x.beginPath(); if (vert) { x.moveTo(q, Y0 + s); x.lineTo(q + (r() - 0.5) * 2, Y0 + e); } else { x.moveTo(X0 + s, q); x.lineTo(X0 + e, q + (r() - 0.5) * 2); } x.stroke(); }
    if (r() < 0.4) { const kx = vert ? a + T / 2 : X0 + r() * W, ky = vert ? Y0 + r() * H : a + T / 2; x.fillStyle = 'rgba(50,25,8,.45)'; x.beginPath(); x.ellipse(kx, ky, vert ? T * 0.16 : T * 0.3, vert ? T * 0.3 : T * 0.16, 0, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.5)'; if (vert) x.fillRect(a, Y0, 2, H); else x.fillRect(X0, a, W, 2); x.fillStyle = 'rgba(255,240,200,.16)'; if (vert) x.fillRect(a + 2, Y0, 1.5, H); else x.fillRect(X0, a + 2, W, 1.5);
    if (nails) for (const e of [0.06, 0.94]) { x.fillStyle = 'rgba(25,20,18,.8)'; x.beginPath(); if (vert) x.arc(a + T / 2, Y0 + H * e, 2.2, 0, 7); else x.arc(X0 + W * e, a + T / 2, 2.2, 0, 7); x.fill(); }
  }
  x.restore();
}
function blades(x, W, H, r, n, cols, l0, l1, lean) { x.lineCap = 'round'; for (let i = 0; i < n; i++) { const px = r() * W, py = r() * H, l = l0 + r() * (l1 - l0); x.strokeStyle = cols[(r() * cols.length) | 0]; x.lineWidth = 0.9 + r() * 0.9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * lean, py - l); x.stroke(); } }

// ---------- CENARIO: ferramentas das texturas ----------
// texturas de bloco e pilar: metade esquerda = lateral, metade direita = topo; atlas das pecas do entorno: 4 quadros de 256
const CEN_SIDE = [0.012, 0.025, 0.488, 0.975], CEN_TOP = [0.512, 0.025, 0.988, 0.975];
const CEN_A = [0.004, 0.504, 0.496, 0.996], CEN_B = [0.504, 0.504, 0.996, 0.996], CEN_C = [0.004, 0.004, 0.496, 0.496], CEN_D = [0.504, 0.004, 0.996, 0.496];
// quina gasta: luz em cima/esquerda, sombra embaixo/direita e lascas pela borda
function cenEdge(x, X, Y, W, H, r, w, chip, n) {
  for (const q of [[X, Y, X, Y + w, X, Y, W, w, 'rgba(255,255,255,.34)'], [X, Y, X + w, Y, X, Y, w, H, 'rgba(255,255,255,.2)'], [X, Y + H, X, Y + H - w * 1.6, X, Y + H - w * 1.6, W, w * 1.6, 'rgba(0,0,0,.42)'], [X + W, Y, X + W - w, Y, X + W - w, Y, w, H, 'rgba(0,0,0,.26)']]) { const g = x.createLinearGradient(q[0], q[1], q[2], q[3]); g.addColorStop(0, q[8]); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(q[4], q[5], q[6], q[7]); }
  x.fillStyle = chip; for (let i = 0; i < (n || 0); i++) { const s = (r() * 4) | 0, t = r(), k = 2 + r() * 7, px = s === 0 ? X : s === 1 ? X + W : X + t * W, py = s === 2 ? Y : s === 3 ? Y + H : Y + t * H; x.beginPath(); x.ellipse(px, py, s < 2 ? k * 0.6 : k, s < 2 ? k : k * 0.6, 0, 0, 7); x.fill(); }
}
// escorridos e ferrugem: riscos verticais que nascem numa altura e somem
function cenDrip(x, X, Y, W, H, r, n, col) { for (let i = 0; i < n; i++) { const px = X + r() * W, py = Y + r() * H * 0.4, l = H * (0.2 + r() * 0.5), g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + r() * 6, l); } }
// oclusao por vertice: pe escuro, topo claro
function cenAO(g, lo, y0, y1) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = lo + (1 - lo) * clamp((p.getY(i) - y0) / (y1 - y0), 0, 1); c[i * 3] = k; c[i * 3 + 1] = k; c[i * 3 + 2] = lerp(k, 1, 0.06); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// caixote: miolo de tabuas, moldura, travessa e pregos
function cenCrate(x, X, Y, S, r, b, f, diag) {
  planks(x, X, Y, S, S, r, 5, b, false, false); const w = S * 0.13, F = v => [f[0] + v, f[1] + v, f[2] + v];
  if (diag) { x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip(); x.translate(X + S / 2, Y + S / 2); x.rotate(diag * Math.PI / 4); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-S, -w * 0.5, S * 2, w * 1.35); planks(x, -S, -w * 0.6, S * 2, w * 1.2, r, 1, F(4), false, false); x.restore(); }
  x.fillStyle = 'rgba(0,0,0,.4)'; for (const q of [[0, w, S, 7], [0, S - w - 3, S, 5], [w, 0, 7, S], [S - w - 3, 0, 5, S]]) x.fillRect(X + q[0], Y + q[1], q[2], q[3]);
  planks(x, X, Y, w, S, r, 1, F(-4), true, false); planks(x, X + S - w, Y, w, S, r, 1, F(-10), true, false); planks(x, X, Y, S, w, r, 1, F(6), false, false); planks(x, X, Y + S - w, S, w, r, 1, F(-6), false, false);
  for (const a of [0.065, 0.935]) for (const c of [0.065, 0.36, 0.64, 0.935]) for (const q of [[a, c], [c, a]]) { x.fillStyle = 'rgba(30,24,20,.9)'; x.beginPath(); x.arc(X + q[0] * S, Y + q[1] * S, 3.4, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.arc(X + q[0] * S - 1, Y + q[1] * S - 1, 1.2, 0, 7); x.fill(); }
}
// placa de aco xadrez (piso antiderrapante)
function cenTread(x, X, Y, W, H, st) { x.lineCap = 'round'; x.lineWidth = 3; let k = 0; for (let y = Y + st / 2; y < Y + H; y += st) for (let a = X + st / 2; a < X + W; a += st) { const d = (k++ & 1) ? 1 : -1, q = st * 0.26; x.strokeStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.moveTo(a - q, y - q * d + 1.5); x.lineTo(a + q, y + q * d + 1.5); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(a - q, y - q * d); x.lineTo(a + q, y + q * d); x.stroke(); } }
// faixa zebrada de seguranca
function cenZebra(x, X, Y, W, H, st, a, b) { x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = a; x.fillRect(X, Y, W, H); x.fillStyle = b; for (let p = X - H; p < X + W; p += st * 2) { x.beginPath(); x.moveTo(p, Y + H); x.lineTo(p + H, Y); x.lineTo(p + H + st, Y); x.lineTo(p + st, Y + H); x.fill(); } x.restore(); }
// agua que emenda nos quatro lados: malha de luz (causticas) sobre manchas
function cenWater(base, dark, light, seed) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(seed), n = 7, g = 256 / n, P0 = []; x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const wrap = f => { for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { x.save(); x.translate(a, b); f(); x.restore(); } };
  for (let i = 0; i < 10; i++) { const px = r() * 256, py = r() * 256, q = 30 + r() * 50; wrap(() => { const G0 = x.createRadialGradient(px, py, 2, px, py, q); G0.addColorStop(0, dark); G0.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = G0; x.fillRect(px - q, py - q, q * 2, q * 2); }); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P0.push([(i + 0.1 + r() * 0.8) * g, (j + 0.1 + r() * 0.8) * g]);
  const at = (i, j) => { const q = P0[((j + n) % n) * n + ((i + n) % n)]; return [q[0] + Math.floor(i / n) * 256, q[1] + Math.floor(j / n) * 256]; };
  x.lineCap = 'round'; x.strokeStyle = light; for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const a = at(i, j); for (const b of [at(i + 1, j), at(i, j + 1)]) { const s = ((i + n) % n * 7 + (j + n) % n * 3) % 5; x.globalAlpha = 0.25 + s * 0.13; x.lineWidth = 1 + (s % 3) * 1.1; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2 + 9, (a[1] + b[1]) / 2 - 7, b[0], b[1]); x.stroke(); } } x.globalAlpha = 1;
  return c;
}
// ---------- CENARIO: chao pintado em volta da arena (34 x 28 casas), com sombra de contato das pecas ----------
function cenApron(root, tr, r, ao, paint) {
  const S = 36, W = 34 * S, H = 28 * S, c = cv(W, H), x = c.getContext('2d'); x.save(); x.scale(S, S); x.translate(17, 14); paint(x);
  const bl = (a, b, w, d, ry, k, o) => { x.save(); x.shadowColor = `rgba(0,0,10,${k})`; x.shadowBlur = 20; x.shadowOffsetX = 4000; x.shadowOffsetY = 0; x.fillStyle = '#000'; x.translate(a - 4000 / S + o, b); x.rotate(-ry); x.fillRect(-w / 2, -d / 2, w, d); x.restore(); };   // so a sombra borrada aparece: a peca e pintada fora da tela
  bl(0, 0, 15.5, 13.5, 0, 0.6, 0.1); for (const q of ao) bl(q[0], q[1], q[2], q[3], q[4] || 0, q[5] || 0.55, 0.06);
  x.restore(); speck(x, W, H, 9000, r, 0.02, 0.08, 1, 2.4);
  x.globalCompositeOperation = 'destination-in'; for (const v of [0, 1]) { const g = v ? x.createLinearGradient(0, 0, 0, H) : x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.1, '#000'); g.addColorStop(0.9, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  const m = mkMat(tr, { c, clamp: 1, rough: 0.95 }); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  const g = new THREE.PlaneGeometry(34, 28), o = new THREE.Mesh(g, m); tr.push(g); o.rotation.x = -Math.PI / 2; o.position.y = -0.018; o.receiveShadow = true; o.renderOrder = -2; root.add(o); return o;
}
function cenBlob(x, a, b, q, col, sy = 1) { x.save(); x.translate(a, b); x.scale(1, sy); const g = x.createRadialGradient(0, 0, q * 0.1, 0, 0, q); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); }   // mancha macia em unidades de mundo
function cenSteps(x, a, b, ry, n, col, s = 0.09) { x.fillStyle = col; for (let i = 0; i < n; i++) { const d = i * 0.36, o = (i & 1 ? 1 : -1) * 0.1; x.beginPath(); x.ellipse(a + Math.cos(ry) * d - Math.sin(ry) * o, b + Math.sin(ry) * d + Math.cos(ry) * o, s * 1.5, s * 0.8, ry, 0, 7); x.fill(); } }   // rastro de pegadas
// caixa apoiada no chao (y = base)
function cenBox(gb, w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) { gb.add(new THREE.BoxGeometry(w, h, d), TM(x, y + h / 2, z, rx, ry, rz), o); }
function cenCyl(gb, r0, r1, h, x, y, z, o, n = 10, rx = 0, rz = 0) { gb.add(new THREE.CylinderGeometry(r1, r0, h, n), TM(x, y + h / 2, z, rx, 0, rz), o); }
// muro com capa de pedra/aco/madeira; nos mapas com faixa abre um vao de cada lado para o que passa
const CEN_GATE = 0.72;
function cenRing(gw, gc, m, hb, hs, hf, t, ov) {
  const cap = (w, d, x, y, z) => wallBox(gc, w, t, d, x, y + t / 2, z), gz = LANE[m] != null ? wz(LANE[m]) : null, seg = []; { let z0 = -5.48; for (const l of (LANES[m] || []).slice().sort((a, b) => a.y - b.y)) { seg.push([z0, wz(l.y) - CEN_GATE]); z0 = wz(l.y) + CEN_GATE; } seg.push([z0, 5.48]); }
  wallBox(gw, 15.04, hb, 1.04, 0, hb / 2, -6); wallBox(gw, 15.04, hf, 1.04, 0, hf / 2, 6); cap(15.04 + ov * 2, 1.04 + ov * 2, 0, hb, -6); cap(15.04 + ov * 2, 1.04 + ov * 2, 0, hf, 6);
  for (const sx of [-1, 1]) for (const s of seg) { const l = s[1] - s[0], z = (s[0] + s[1]) / 2; wallBox(gw, 1.04, hs, l, sx * 7, hs / 2, z); cap(1.04 + ov * 2, l, sx * 7, hs, z); }
  return gz;
}
// quem anda pela mureta desce ao passar no vao do portao
function cenBorderY(x, y) { const L = LANES[V.map]; if (!L || (x > -0.4 && x < GW - 0.6)) return 0.62; let k = 1; for (const l of L) k = Math.min(k, clamp((Math.abs(y - l.y) - 0.5) * 4, 0, 1)); return 0.62 * k; }
// engrenagem numa peca so
function cenGear(rad) { const b = new GB(); b.add(new THREE.CylinderGeometry(rad, rad, 0.14, 14), null); for (let k = 0; k < 5; k++) b.add(new THREE.BoxGeometry(rad * 2.36, 0.16, 0.2), TM(0, 0, 0, 0, k * Math.PI / 5)); b.add(new THREE.CylinderGeometry(rad * 0.3, rad * 0.3, 0.26, 10), null, { c: 0x555555 }); return b.build({ uv: false }); }
function cenDyn(root, tr, gb, mat, sh) { const g = gb.build({ uv: false }), o = new THREE.Mesh(g, mat); tr.push(g); o.userData.dyn = 1; o.castShadow = !!sh; o.receiveShadow = true; root.add(o); return o; }   // peca movel, 1 desenho

function paintFloor(m, tiles) {
  const S = 72, c = cv(GW * S, GH * S), x = c.getContext('2d'), r = mulberry(77 + m), W = c.width, H = c.height, h2 = S / 2;
  const chk = (a, b) => { for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { x.fillStyle = (cx + cy) & 1 ? a : b; x.fillRect(cx * S, cy * S, S, S); } };
  const grid = col => { x.strokeStyle = col; x.lineWidth = 1.5; for (let i = 0; i <= GW; i++) { x.beginPath(); x.moveTo(i * S, 0); x.lineTo(i * S, H); x.stroke(); } for (let i = 0; i <= GH; i++) { x.beginPath(); x.moveTo(0, i * S); x.lineTo(W, i * S); x.stroke(); } };
  if (m === 0) {          // FABRICA: placas de concreto, chapas de aco parafusadas, oleo, marcas de pneu e faixas gastas
    x.fillStyle = '#92959a'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 70, ['rgba(255,255,255,.12)', 'rgba(20,22,30,.13)', 'rgba(130,112,84,.12)'], 40, 150); chk('rgba(0,0,0,.085)', 'rgba(255,255,255,.05)');
    for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.18)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) if (cy !== 6 && !((cx & 1) && (cy & 1)) && r() < 0.13) { const a = cx * S + 3, b = cy * S + 3, q = S - 6; x.fillStyle = r() < 0.5 ? '#7d838c' : '#878178'; x.fillRect(a, b, q, q); cenTread(x, a + 3, b + 3, q - 6, q - 6, 11); cenEdge(x, a, b, q, q, r, 5, 'rgba(120,70,35,.5)', 7); for (const u of [7, q - 7]) for (const v of [7, q - 7]) { x.fillStyle = '#3a3d44'; x.beginPath(); x.arc(a + u, b + v, 2.6, 0, 7); x.fill(); } }
    grid('rgba(0,0,0,.24)'); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; for (let i = 1; i < GW; i++) { x.beginPath(); x.moveTo(i * S + 1.6, 0); x.lineTo(i * S + 1.6, H); x.stroke(); }
    for (let i = 0; i < 14; i++) crack(x, r, r() * W, r() * H, 8 + r() * 8, 7, 'rgba(20,20,24,.45)', 1.2);
    for (let i = 0; i < 5; i++) { const y0 = r() * H, d = (r() - 0.5) * 160; for (const o of [0, 26]) { x.strokeStyle = 'rgba(25,25,30,.13)'; x.lineWidth = 9; x.beginPath(); x.moveTo(-10, y0 + o); x.bezierCurveTo(W * 0.3, y0 + o + d, W * 0.6, y0 + o - d, W + 10, y0 + o + d * 0.4); x.stroke(); } }
    for (let i = 0; i < 11; i++) { const px = r() * W, py = r() * H, q = 14 + r() * 24; blotch(x, 1, 1, r, 1, ['rgba(22,18,14,.5)'], q, q + 1, px, py); x.fillStyle = 'rgba(150,170,205,.12)'; x.beginPath(); x.ellipse(px - q * 0.2, py - q * 0.2, q * 0.35, q * 0.16, -0.5, 0, 7); x.fill(); }
    for (const ry of [6]) for (const yy of [ry * S - 6, ry * S + S - 1]) { cenZebra(x, 0, yy, W, 7, 9, '#e8bd10', '#1b1c20'); x.fillStyle = 'rgba(146,149,154,.55)'; for (let k = 0; k < 40; k++) x.fillRect(r() * W, yy, 2 + r() * 9, 1 + r() * 5); }
  } else if (m === 1) {   // PRAIA: areia com ondulacao de vento, areia molhada junto do mar, pegadas, conchas e algas
    x.fillStyle = '#ecd3a0'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(255,246,215,.22)', 'rgba(170,120,60,.12)', 'rgba(215,160,95,.12)'], 40, 140); chk('rgba(140,92,38,.085)', 'rgba(255,255,255,.07)');
    for (let j = 0; j < 62; j++) { const y0 = j / 62 * H + r() * 8, ph = r() * 6, A = 3 + r() * 4, x0 = r() * W * 0.5, x1 = x0 + 150 + r() * W * 0.5; for (const q of [[0, 'rgba(150,104,52,.17)', 2.6], [2.6, 'rgba(255,250,228,.32)', 1.8]]) { x.strokeStyle = q[1]; x.lineWidth = q[2]; x.beginPath(); for (let px = x0; px < x1; px += 10) x.lineTo(px, y0 + q[0] + Math.sin(px * 0.022 + ph) * A + Math.sin(px * 0.051 + ph * 2) * 2); x.stroke(); } }
    for (let i = 0; i < 6200; i++) { const k = r(); x.fillStyle = k < 0.5 ? 'rgba(255,252,232,.34)' : k < 0.93 ? 'rgba(130,90,42,.22)' : 'rgba(90,70,60,.4)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    { const g = x.createLinearGradient(0, 0, 0, S * 2.5); g.addColorStop(0, 'rgba(128,96,62,.62)'); g.addColorStop(0.7, 'rgba(140,104,66,.42)'); g.addColorStop(1, 'rgba(140,104,66,0)'); x.fillStyle = g; x.fillRect(0, 0, W, S * 2.5); }   // areia molhada junto do mar
    for (const y0 of [S * 1.94, S * 2.12]) { x.strokeStyle = y0 < S * 2 ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.28)'; x.lineWidth = 3; x.beginPath(); for (let px = -5; px <= W + 5; px += 9) x.lineTo(px, y0 + Math.sin(px * 0.021 + y0) * 9 + Math.sin(px * 0.067) * 4); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.save(); x.translate(r() * W, r() * H); cenSteps(x, 0, 0, r() * 6.3, 5 + r() * 5, 'rgba(120,82,40,.24)', 7); x.restore(); }
    for (let i = 0; i < 44; i++) { const px = r() * W, py = r() * H, a = r() * 6, q = 2.6 + r() * 2.4, cl = ['#fff6ea', '#f0b8a4', '#e8d2f0', '#f6d9a8'][(r() * 4) | 0]; x.fillStyle = 'rgba(90,60,25,.35)'; x.beginPath(); x.arc(px + 1.4, py + 1.8, q, 0, 7); x.fill(); x.fillStyle = cl; x.beginPath(); x.arc(px, py, q, a, a + 3.5); x.fill(); x.strokeStyle = 'rgba(150,95,70,.55)'; x.lineWidth = 0.8; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a + 0.4 + k * 0.9) * q, py + Math.sin(a + 0.4 + k * 0.9) * q); x.stroke(); } }
    for (let i = 0; i < 9; i++) { let px = r() * W, py = r() * S * 2.6; x.strokeStyle = 'rgba(62,84,40,.6)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) x.lineTo(px += 5 + r() * 6, py += (r() - 0.5) * 12); x.stroke(); }
    grid('rgba(120,78,26,.12)');
  } else if (m === 5) {   // ESTADIO: grama cortada em faixas e as linhas do campo (o meio de campo fica na fileira por onde a bola passa)
    x.fillStyle = '#4a8f48'; x.fillRect(0, 0, W, H); for (let i = 0; i < GW; i++) { x.fillStyle = i & 1 ? '#4f9550' : '#468a48'; x.fillRect(i * S, 0, S, H); } chk('rgba(0,40,10,.07)', 'rgba(255,255,200,.03)');
    blotch(x, W, H, r, 46, ['rgba(180,230,90,.12)', 'rgba(10,60,20,.14)'], 40, 140); blades(x, W, H, r, 9000, ['rgba(120,180,100,.3)', 'rgba(30,86,40,.3)'], 4, 9, 3);
    const cy = LANE[5] * S + h2, cx = W / 2, ln = (w, f) => { x.save(); x.globalAlpha = 0.55; x.strokeStyle = 'rgba(250,255,246,.9)'; x.lineWidth = w; x.lineJoin = 'miter'; f(); x.restore(); };
    ln(5, () => { x.strokeRect(9, 9, W - 18, H - 18); x.beginPath(); x.moveTo(cx, 9); x.lineTo(cx, H - 9); x.stroke(); x.beginPath(); x.arc(cx, cy, S * 1.75, 0, 7); x.stroke(); for (const s of [0, 1]) { x.save(); if (s) { x.translate(W, 0); x.scale(-1, 1); } x.strokeRect(9, cy - S * 2.3, S * 2.15, S * 4.6); x.strokeRect(9, cy - S * 1.2, S * 0.95, S * 2.4); x.beginPath(); x.arc(S * 1.6, cy, S * 1.05, -0.95, 0.95); x.stroke(); x.fillStyle = 'rgba(250,255,246,.9)'; x.beginPath(); x.arc(S * 1.6, cy, 7, 0, 7); x.fill(); x.restore(); } x.fillStyle = 'rgba(250,255,246,.9)'; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill(); for (const a of [9, W - 9]) for (const b of [9, H - 9]) { x.beginPath(); x.arc(a, b, S * 0.42, 0, 7); x.stroke(); } });
    for (let i = 0; i < 2600; i++) { x.fillStyle = 'rgba(52,130,48,.5)'; x.fillRect(r() * W, r() * H, 1 + r() * 3, 2 + r() * 4); }   // a cal falhada pela grama
    for (let i = 0; i < 34; i++) { const a = r() * W, b = r() * H; x.fillStyle = 'rgba(112,82,42,.32)'; x.beginPath(); x.ellipse(a, b, 5 + r() * 12, 3 + r() * 5, r() * 3, 0, 7); x.fill(); }   // marcas de carrinho e chuteira
    grid('rgba(8,50,14,.17)');
  } else if (m === 6) {   // SUPERMERCADO: piso de placas claras e brilhantes, com marcas de rodinha e adesivos
    x.fillStyle = '#d3cab8'; x.fillRect(0, 0, W, H); chk('#cfc6b4', '#d8d0bf'); blotch(x, W, H, r, 40, ['rgba(255,255,255,.28)', 'rgba(150,135,110,.1)'], 40, 140);
    for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(120,105,85,.2)' : 'rgba(255,255,255,.5)'; x.fillRect(r() * W, r() * H, 1.6, 1.6); }
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { const a = cx * S, b = cy * S, g = x.createLinearGradient(a, b, a + S, b + S); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(120,100,70,.1)'); x.fillStyle = g; x.fillRect(a, b, S, S); }
    grid('rgba(110,95,75,.42)');
    for (let i = 0; i < 9; i++) { const y0 = r() * H, d = (r() - 0.5) * 150; for (const o of [0, 20]) { x.strokeStyle = 'rgba(70,60,55,.12)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-10, y0 + o); x.bezierCurveTo(W * 0.3, y0 + o + d, W * 0.6, y0 + o - d, W + 10, y0 + o + d * 0.4); x.stroke(); } }

  } else if (m === 7) {   // CIDADE: asfalto remendado e molhado, faixa central, travessias, bueiros e reflexo dos letreiros nas pocas
    x.fillStyle = '#565d6c'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(150,162,190,.15)', 'rgba(0,0,10,.2)', 'rgba(110,122,155,.14)'], 40, 150); chk('rgba(0,0,12,.13)', 'rgba(255,255,255,.035)');
    for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(215,220,235,.2)' : 'rgba(0,0,8,.28)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    for (let i = 0; i < 9; i++) { const a = r() * W, b = r() * H, w = 40 + r() * 90, h = 24 + r() * 40; x.fillStyle = 'rgba(28,31,40,.42)'; x.fillRect(a, b, w, h); x.strokeStyle = 'rgba(12,13,18,.6)'; x.lineWidth = 2.5; x.strokeRect(a, b, w, h); }   // remendos
    for (let i = 0; i < 20; i++) crack(x, r, r() * W, r() * H, 10 + r() * 10, 7, 'rgba(8,9,14,.6)', 1.4); grid('rgba(0,0,10,.2)');
    for (let i = 0; i < 12; i++) { const px = r() * W, py = r() * H, q = 26 + r() * 30, cl = ['255,70,150', '60,220,255', '255,185,80', '120,255,150'][i & 3], pts = []; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, z = q * (0.7 + r() * 0.5); pts.push([px + Math.cos(a) * z, py + Math.sin(a) * z * 0.6]); } x.save(); x.beginPath(); for (const p of pts) x.lineTo(p[0], p[1]); x.closePath(); x.fillStyle = 'rgba(22,28,48,.62)'; x.fill(); x.clip(); const g = x.createLinearGradient(px - q, 0, px + q, 0); g.addColorStop(0.2, `rgba(${cl},0)`); g.addColorStop(0.5, `rgba(${cl},.42)`); g.addColorStop(0.8, `rgba(${cl},0)`); x.fillStyle = g; x.fillRect(px - q, py - q, q * 2, q * 2); x.fillStyle = 'rgba(230,240,255,.3)'; x.fillRect(px - q, py - q * 0.35, q * 2, 2); x.restore(); }
    const ly = CAR_Y * S; x.fillStyle = '#343843'; x.fillRect(0, ly, W, S); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(200,205,220,.16)' : 'rgba(0,0,0,.3)'; x.fillRect(r() * W, ly + r() * S, 1.6, 1.6); } for (const o of [16, S - 26]) { x.fillStyle = 'rgba(10,11,16,.28)'; x.fillRect(0, ly + o, W, 11); }
    x.fillStyle = '#f0cc3c'; x.fillRect(0, ly + 1, W, 4); x.fillRect(0, ly + S - 5, W, 4); x.fillStyle = 'rgba(245,245,240,.88)'; for (let i = 1; i < GW - 1; i++) x.fillRect(i * S + 14, ly + S / 2 - 3, S - 28, 6);
    for (const cx of [0, GW - 1]) for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(245,245,240,.92)'; x.fillRect(cx * S + 6, ly + 8 + k * 12, S - 12, 7); }
    x.fillStyle = 'rgba(52,56,67,.5)'; for (let i = 0; i < 260; i++) x.fillRect(r() * W, ly + r() * S, 1 + r() * 6, 1 + r() * 2);   // tinta gasta
    for (const q of [[2.5, 2.5], [8.5, 8.5], [10.5, 0.5]]) { const a = q[0] * S, b = q[1] * S; x.fillStyle = '#23262f'; x.beginPath(); x.arc(a, b, 19, 0, 7); x.fill(); x.strokeStyle = '#8a92a4'; x.lineWidth = 2.5; x.stroke(); x.lineWidth = 2; for (let k = -2; k <= 2; k++) { const h = Math.sqrt(1 - k * k / 9) * 14; x.beginPath(); x.moveTo(a + k * 5.5, b - h); x.lineTo(a + k * 5.5, b + h); x.stroke(); } }   // bueiros
    for (const q of [[0, 0], [1, 0], [0, 1], [1, 1]]) blotch(x, 1, 1, r, 1, ['rgba(255,190,100,.26)'], S * 2.6, S * 2.7, q[0] * W, q[1] * H);   // luz dos postes nos cantos
  } else if (m === 3) {   // DESERTO: lajes de arenito de um templo, lascadas e meio enterradas pela areia
    x.fillStyle = '#a87848'; x.fillRect(0, 0, W, H); const ly = LANE[3];
    const st = (a, b, w, h) => { const g = 212 + r() * 24, t = (r() - 0.5) * 16; x.fillStyle = `rgb(${(g + 8 + t) | 0},${(g * 0.79) | 0},${(g * 0.56 - t) | 0})`; rr(x, a + 2, b + 2, w - 4, h - 4, 6); x.fill(); x.fillStyle = 'rgba(255,240,205,.32)'; x.fillRect(a + 7, b + 3, w - 14, 3); x.fillRect(a + 3, b + 7, 3, h - 14); x.fillStyle = 'rgba(80,40,10,.3)'; x.fillRect(a + 7, b + h - 7, w - 14, 4); x.fillRect(a + w - 6, b + 7, 3, h - 14); if (r() < 0.3) crack(x, r, a + w * r(), b + h * r(), 7, 9, 'rgba(80,42,14,.55)', 1.5); if (r() < 0.14 && w === S && h === S) { x.strokeStyle = 'rgba(105,58,22,.42)'; x.lineWidth = 3; x.beginPath(); x.arc(a + h2, b + h2, 13, 0, 7); for (let k = 0; k < 8; k++) { const q = k * 0.785; x.moveTo(a + h2 + Math.cos(q) * 17, b + h2 + Math.sin(q) * 17); x.lineTo(a + h2 + Math.cos(q) * 24, b + h2 + Math.sin(q) * 24); } x.stroke(); } };
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { const k = r(), a = cx * S, b = cy * S; if (k < 0.55) st(a, b, S, S); else if (k < 0.8) { st(a, b, S, h2); st(a, b + h2, S, h2); } else { st(a, b, h2, S); st(a + h2, b, h2, S); } }
    speck(x, W, H, 7000, r, 0.03, 0.09, 1, 3); chk('rgba(110,55,10,.1)', 'rgba(255,240,200,.06)');
    blotch(x, W, H, r, 60, ['rgba(238,200,136,.7)', 'rgba(228,184,118,.6)', 'rgba(246,214,154,.5)'], 22, 78);
    for (let i = 0; i < 70; i++) { const px = r() * W, py = r() * H, l = 30 + r() * 80; x.strokeStyle = 'rgba(250,222,166,.45)'; x.lineWidth = 2 + r() * 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py - 7, px + l, py + 2); x.stroke(); }
    for (let i = 0; i < 3400; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,244,214,.3)' : 'rgba(110,60,25,.2)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    x.fillStyle = 'rgba(206,152,92,.85)'; x.fillRect(0, ly * S, W, S); for (const o of [18, 48]) { x.strokeStyle = 'rgba(120,70,30,.3)'; x.lineWidth = 7; x.beginPath(); for (let px = -5; px < W + 9; px += 14) x.lineTo(px, ly * S + o + Math.sin(px * 0.03 + o) * 4); x.stroke(); }
    for (let i = 0; i < 40; i++) { const px = r() * W, py = r() * H, q = 2 + r() * 3; x.fillStyle = 'rgba(70,35,12,.4)'; x.beginPath(); x.ellipse(px + 1.5, py + 2, q, q * 0.75, 0, 0, 7); x.fill(); x.fillStyle = r() < 0.5 ? '#a67c55' : '#c9a071'; x.beginPath(); x.ellipse(px, py, q, q * 0.75, r() * 3, 0, 7); x.fill(); }
  }
  speck(x, W, H, 6000, r, 0.02, 0.07, 1, 2.5);
  {   // oclusão: escurece o chão colado nos pilares (sombra de contato) e na borda interna da arena
    x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 28; x.shadowOffsetX = 5; x.shadowOffsetY = 8; x.fillStyle = 'rgba(0,0,0,.42)';
    for (let py = 1; py < GH; py += 2) for (let px = 1; px < GW; px += 2) x.fillRect(px * S + 6, py * S + 6, S - 12, S - 12);
    x.restore(); const e = 30; for (const q of [[0, 0, W, e, 0, 1], [0, H - e, W, e, 0, -1], [0, 0, e, H, 1, 0], [W - e, 0, e, H, -1, 0]]) { const g = x.createLinearGradient(q[4] > 0 ? 0 : q[4] < 0 ? W : 0, q[5] > 0 ? 0 : q[5] < 0 ? H : 0, q[4] > 0 ? e : q[4] < 0 ? W - e : 0, q[5] > 0 ? e : q[5] < 0 ? H - e : 0); g.addColorStop(0, 'rgba(0,0,0,.36)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(q[0], q[1], q[2], q[3]); }
  }
  // peças especiais: precisam saltar aos olhos na tela pequena
  for (const s of tiles.slow) {
    const X = s[0] * S + h2, Y = s[1] * S + h2, g = x.createRadialGradient(X, Y, 3, X, Y, S * 0.56);
    if (m === 1) { g.addColorStop(0, 'rgba(40,150,200,.92)'); g.addColorStop(0.55, 'rgba(70,165,195,.8)'); g.addColorStop(0.72, 'rgba(150,120,70,.6)'); g.addColorStop(1, 'rgba(150,120,70,0)'); }
    else { g.addColorStop(0, 'rgba(92,48,14,.92)'); g.addColorStop(0.6, 'rgba(128,74,28,.75)'); g.addColorStop(1, 'rgba(128,74,28,0)'); }
    x.fillStyle = g; x.fillRect(X - S * 0.6, Y - S * 0.6, S * 1.2, S * 1.2);
    if (m === 1) { x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2.2; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(X + (k - 1) * 5, Y + (k - 1) * 4, 7 + k * 6, 3.6 + k * 0.5, 5.2 + k * 0.4); x.stroke(); } }
    else { x.strokeStyle = 'rgba(40,18,4,.7)'; x.lineWidth = 3; x.beginPath(); for (let a = 0; a < 13; a += 0.25) x.lineTo(X + Math.cos(a) * a * S * 0.034, Y + Math.sin(a) * a * S * 0.034); x.stroke(); x.strokeStyle = 'rgba(255,220,160,.35)'; x.lineWidth = 1.2; x.beginPath(); for (let a = 0; a < 13; a += 0.25) x.lineTo(X + 1.5 + Math.cos(a) * a * S * 0.034, Y + 1.5 + Math.sin(a) * a * S * 0.034); x.stroke(); }
  }
  if (m === 3) { const ly = LANE[m] * S; x.fillStyle = 'rgba(110,62,26,.5)'; x.fillRect(0, ly + 3, W, S - 6);
    for (let i = 0; i < 150; i++) { const px = r() * W, py = ly + 8 + r() * (S - 16); x.fillStyle = 'rgba(60,30,10,.55)'; x.beginPath(); x.ellipse(px, py, 4, 2.6, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(px + 7, py + 1, 4, 2.6, 0, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(60,30,10,.6)'; x.fillRect(0, ly + 2, W, 3); x.fillRect(0, ly + S - 5, W, 3); }
  const chev = (y, d, col, n) => { x.strokeStyle = col; x.lineWidth = 9; x.lineJoin = 'miter'; x.lineCap = 'butt'; for (let i = 0; i < n; i++) { const a = (i + 0.5) * W / n; x.beginPath(); x.moveTo(a - 11 * d, y - 17); x.lineTo(a + 11 * d, y); x.lineTo(a - 11 * d, y + 17); x.stroke(); } };   // setas no chao: para que lado o perigo vai
  if (m === 0) { const ly = LANE[0] * S; x.fillStyle = 'rgba(38,41,48,.62)'; x.fillRect(0, ly + 6, W, S - 12); for (const o of [20, S - 20]) { x.fillStyle = 'rgba(12,12,16,.3)'; x.fillRect(0, ly + o - 5, W, 10); } chev(ly + h2, 1, 'rgba(240,198,42,.72)', 7); for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(80,82,88,.6)'; x.fillRect(r() * W, ly + 8 + r() * (S - 16), 2 + r() * 10, 1 + r() * 3); } }   // corredor da empilhadeira
  if (m === 1) { const ly = LANE[1] * S; { const g = x.createLinearGradient(0, ly, 0, ly + S); g.addColorStop(0, 'rgba(150,104,54,0)'); g.addColorStop(0.2, 'rgba(150,104,54,.42)'); g.addColorStop(0.8, 'rgba(150,104,54,.42)'); g.addColorStop(1, 'rgba(150,104,54,0)'); x.fillStyle = g; x.fillRect(0, ly, W, S); }
    for (const o of [17, S - 17]) { x.fillStyle = 'rgba(112,72,32,.5)'; x.fillRect(0, ly + o - 7, W, 14); x.fillStyle = 'rgba(255,240,205,.4)'; x.fillRect(0, ly + o + 7, W, 2.5); x.strokeStyle = 'rgba(70,42,16,.55)'; x.lineWidth = 2.6; for (let i = 0; i < W / 9; i++) { x.beginPath(); x.moveTo(i * 9, ly + o - 6); x.lineTo(i * 9 + 5, ly + o); x.lineTo(i * 9, ly + o + 6); x.stroke(); } } }   // trilha do bugue: dois sulcos de pneu
  if (m === 5) { const ly = LANE[5] * S; x.fillStyle = 'rgba(16,70,26,.3)'; x.fillRect(0, ly + 5, W, S - 10); for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(120,92,48,.12)'; x.beginPath(); x.ellipse(r() * W, ly + h2 + (r() - 0.5) * 30, 14 + r() * 26, 5 + r() * 6, 0, 0, 7); x.fill(); } x.strokeStyle = 'rgba(250,255,246,.4)'; x.lineWidth = 3; x.setLineDash([22, 16]); for (const o of [5, S - 5]) { x.beginPath(); x.moveTo(0, ly + o); x.lineTo(W, ly + o); x.stroke(); } x.setLineDash([]); }   // por onde a bola rola
  if (m === 6) for (const l of LANES[6]) { const ly = l.y * S; x.fillStyle = '#a9a08e'; x.fillRect(0, ly + 4, W, S - 8); x.fillStyle = '#e0a63c'; x.fillRect(0, ly + 6, W, 4); x.fillRect(0, ly + S - 10, W, 4); chev(ly + h2, l.d, 'rgba(255,250,238,.7)', 7); for (let i = 0; i < GW; i++) { x.fillStyle = 'rgba(90,60,30,.35)'; x.fillRect(i * S, ly + 4, 1.5, S - 8); } for (const o of [22, S - 22]) { x.fillStyle = 'rgba(60,40,30,.16)'; x.fillRect(0, ly + o - 2, W, 4); } }   // corredores dos carrinhos: a seta diz o lado
  for (const s of tiles.spk) { const a = s[0] * S, b = s[1] * S; x.fillStyle = '#1d2026'; rr(x, a + 6, b + 6, S - 12, S - 12, 6); x.fill(); x.strokeStyle = '#d32f2f'; x.lineWidth = 3.5; rr(x, a + 8, b + 8, S - 16, S - 16, 5); x.stroke(); x.fillStyle = '#07070a'; for (const q of [[0.29, 0.29], [0.71, 0.29], [0.5, 0.5], [0.29, 0.71], [0.71, 0.71]]) { x.beginPath(); x.arc(a + q[0] * S, b + q[1] * S, S * 0.095, 0, 7); x.fill(); x.strokeStyle = 'rgba(190,200,215,.45)'; x.lineWidth = 1.5; x.stroke(); } }
  for (const s of tiles.tele) for (const q of [[s[0], s[1]], [s[2], s[3]]]) { x.fillStyle = '#12151c'; x.beginPath(); x.arc(q[0] * S + h2, q[1] * S + h2, S * 0.43, 0, 7); x.fill(); x.strokeStyle = '#aeb6c4'; x.lineWidth = 4; x.stroke(); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 2; x.beginPath(); x.arc(q[0] * S + h2, q[1] * S + h2, S * 0.47, 0, 7); x.stroke(); }
  for (const s of tiles.conv) { x.fillStyle = '#17191d'; x.fillRect(s[0] * S + 2, s[1] * S + 2, S - 4, S - 4); }
  return c;
}

// bola de futebol desenhada (gomo no meio e cinco em volta)
function cenBallIcon(x, a, b, q) {
  x.save(); x.beginPath(); x.arc(a, b, q, 0, 7); x.fillStyle = '#ffffff'; x.fill(); x.clip(); x.fillStyle = '#15171c'; const pent = (u, v, s, o) => { x.beginPath(); for (let k = 0; k < 5; k++) x.lineTo(u + Math.cos(o + k * 1.2566) * s, v + Math.sin(o + k * 1.2566) * s); x.fill(); };
  pent(a, b, q * 0.34, -Math.PI / 2); x.strokeStyle = '#15171c'; x.lineWidth = Math.max(1.5, q * 0.055); for (let k = 0; k < 5; k++) { const w = -Math.PI / 2 + k * 1.2566; x.beginPath(); x.moveTo(a + Math.cos(w) * q * 0.32, b + Math.sin(w) * q * 0.32); x.lineTo(a + Math.cos(w) * q * 0.68, b + Math.sin(w) * q * 0.68); x.stroke(); pent(a + Math.cos(w) * q * 0.98, b + Math.sin(w) * q * 0.98, q * 0.34, w + Math.PI); }
  const g = x.createRadialGradient(a - q * 0.35, b - q * 0.4, q * 0.1, a, b, q); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,30,.4)'); x.fillStyle = g; x.fillRect(a - q, b - q, q * 2, q * 2); x.restore();
}
const CEN_GOODS = ['#c8b28a', '#8fa596', '#b98672', '#dcd2bc', '#7a909c', '#a8966e', '#c9a35e', '#93a9a2', '#e6dfcd', '#9c7a5c'];   // tons calmos: a prateleira é fundo, quem tem de aparecer é o jogador
// prateleiras de mercado: caixas, latas e garrafas inventadas, com etiqueta de preco
function cenShelf(x, X, Y, W, H, r, rows, back) {
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = back; x.fillRect(X, Y, W, H); const rh = H / rows;
  for (let j = 0; j < rows; j++) { const b = Y + (j + 1) * rh - 12; { const g = x.createLinearGradient(0, b - rh + 12, 0, b); g.addColorStop(0, 'rgba(20,25,40,.5)'); g.addColorStop(1, 'rgba(20,25,40,.12)'); x.fillStyle = g; x.fillRect(X, b - rh + 12, W, rh - 12); }
    let a = X + 2; while (a < X + W - 8) { const k = (r() * 3) | 0, n = 2 + ((r() * 3) | 0), w = k === 0 ? 20 + r() * 12 : k === 1 ? 17 : 13, h = (rh - 16) * (k === 0 ? 0.7 + r() * 0.22 : k === 1 ? 0.52 : 0.84), c0 = CEN_GOODS[(r() * 10) | 0], c1 = CEN_GOODS[(r() * 10) | 0];
      for (let i = 0; i < n; i++) { x.fillStyle = c0; if (k === 2) { rr(x, a, b - h * 0.72, w, h * 0.72, 3); x.fill(); x.fillRect(a + w * 0.3, b - h, w * 0.4, h * 0.34); x.fillStyle = c1; x.fillRect(a + 1, b - h * 0.5, w - 2, h * 0.24); } else { rr(x, a, b - h, w, h, k ? 4 : 1.5); x.fill(); x.fillStyle = c1; if (k) x.fillRect(a, b - h * 0.68, w, h * 0.36); else { x.beginPath(); x.arc(a + w / 2, b - h * 0.5, w * 0.3, 0, 7); x.fill(); } } x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(a + 2, b - h + 2, 2.5, h - 4); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(a + w - 2.5, b - h, 2.5, h); a += w + 1.5; if (a > X + W) break; } a += 2; }
    x.fillStyle = '#f2f4f6'; x.fillRect(X, b, W, 9); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(X, b + 9, W, 3); for (let i = 0; i < W / 42; i++) { x.fillStyle = i & 1 ? '#f6d23a' : '#ffffff'; x.fillRect(X + 10 + i * 42, b + 0.5, 20, 8); x.fillStyle = '#c02018'; x.fillRect(X + 13 + i * 42, b + 3, 13, 3); } }
  x.restore();
}
// a mesma mercadoria vista de cima (e o que mais aparece, com a camera no alto)
function cenTopGoods(x, X, Y, S, r) {
  x.fillStyle = '#8e99a6'; x.fillRect(X, Y, S, S); const n = 4, p = S / n; for (let j = 0; j < n; j++) { const k = (r() * 2) | 0, c0 = CEN_GOODS[(r() * 10) | 0], c1 = CEN_GOODS[(r() * 10) | 0]; for (let i = 0; i < n; i++) { const a = X + i * p + 5, b = Y + j * p + 5, w = p - 10; x.fillStyle = 'rgba(10,15,30,.4)'; if ((j & 1) === k) { x.beginPath(); x.arc(a + w / 2 + 3, b + w / 2 + 4, w / 2, 0, 7); x.fill(); x.fillStyle = c0; x.beginPath(); x.arc(a + w / 2, b + w / 2, w / 2, 0, 7); x.fill(); x.fillStyle = '#e6eaee'; x.beginPath(); x.arc(a + w / 2, b + w / 2, w * 0.36, 0, 7); x.fill(); x.fillStyle = c1; x.beginPath(); x.arc(a + w / 2, b + w / 2, w * 0.24, 0, 7); x.fill(); } else { x.fillRect(a + 3, b + 4, w, w); x.fillStyle = c0; x.fillRect(a, b, w, w); x.fillStyle = c1; x.fillRect(a, b + w * 0.34, w, w * 0.32); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(a, b, w, 4); } } }
  x.strokeStyle = '#f2f4f6'; x.lineWidth = 12; x.strokeRect(X + 6, Y + 6, S - 12, S - 12); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; x.strokeRect(X + 13, Y + 13, S - 26, S - 26);
}
// --- texturas dos pilares: 512x256 (lateral | topo); a Praia usa 256² corrido na rocha ---
function texPillar(m) {
  const c = cv(m === 1 ? 256 : 512, 256), x = c.getContext('2d'), r = mulberry(31 + m), X = 256;
  if (m === 0) {          // coluna de aco: chapa rebitada, topo antiderrapante com moldura amarela
    x.fillStyle = '#7f90a4'; x.fillRect(0, 0, 512, 256); blotch(x, 512, 256, r, 22, ['rgba(255,255,255,.12)', 'rgba(20,30,50,.2)'], 30, 90); speck(x, 512, 256, 3000, r, 0.03, 0.1, 1, 3);
    x.fillStyle = 'rgba(25,34,50,.5)'; x.fillRect(38, 34, 180, 118); x.fillStyle = '#8fa0b4'; x.fillRect(43, 39, 170, 108); cenEdge(x, 43, 39, 170, 108, r, 7, 'rgba(120,68,34,.6)', 8); for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(20,26,40,.75)'; x.fillRect(70, 60 + k * 15, 116, 7); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(70, 67 + k * 15, 116, 2); }
    cenZebra(x, 0, 176, 256, 40, 26, '#f2c21f', '#1b1d22'); cenDrip(x, 0, 30, 256, 220, r, 12, 'rgba(120,62,26,.45)'); for (const a of [16, 240]) for (const b of [18, 92, 162, 234]) { x.fillStyle = '#4a5566'; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(a - 2, b - 2, 2, 0, 7); x.fill(); }
    x.fillStyle = '#e8b91c'; x.fillRect(X, 0, 256, 256); x.fillStyle = '#6d7d92'; x.fillRect(X + 26, 26, 204, 204); blotch(x, 204, 204, r, 10, ['rgba(255,255,255,.14)', 'rgba(20,30,45,.22)'], 20, 70, X + 26, 26); cenTread(x, X + 34, 34, 188, 188, 23); x.strokeStyle = 'rgba(20,22,28,.6)'; x.lineWidth = 4; x.strokeRect(X + 26, 26, 204, 204);
    for (const a of [13, 243]) for (const b of [13, 243]) { x.fillStyle = '#3c4452'; x.beginPath(); x.arc(X + a, b, 6.5, 0, 7); x.fill(); } cenEdge(x, 0, 0, 256, 256, r, 14, 'rgba(110,60,28,.6)', 14); cenEdge(x, X, 0, 256, 256, r, 9, 'rgba(120,120,124,.85)', 30); return c;
  }
  if (m === 5) {   // bloco acolchoado do gramado: azul-marinho liso, so com um friso claro
    x.fillStyle = '#454e60'; x.fillRect(0, 0, 512, 256); blotch(x, 512, 256, r, 18, ['rgba(130,160,220,.12)', 'rgba(4,10,30,.22)'], 30, 90); x.fillStyle = '#d9dfe8'; x.fillRect(0, 150, 256, 16); x.fillStyle = 'rgba(0,0,20,.28)'; x.fillRect(126, 0, 4, 256);
    x.fillStyle = '#5a6478'; x.fillRect(X, 0, 256, 256); blotch(x, 256, 256, r, 8, ['rgba(150,180,235,.14)', 'rgba(6,12,34,.2)'], 30, 90, X, 0); x.strokeStyle = 'rgba(217,223,232,.7)'; x.lineWidth = 7; rr(x, X + 34, 34, 188, 188, 26); x.stroke();
    cenEdge(x, 0, 0, 256, 256, r, 14, 'rgba(180,200,240,.3)', 5); cenEdge(x, X, 0, 256, 256, r, 14, 'rgba(200,214,246,.35)', 6); speck(x, 512, 256, 1500, r, 0.02, 0.07, 1, 3); return c;
  }
  if (m === 6) {   // freezer de ilha: corpo claro com base escura e tampa de vidro
    x.fillStyle = '#e4e6e4'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 10, ['rgba(255,255,255,.4)', 'rgba(90,100,110,.14)'], 30, 90); x.fillStyle = '#4c6a62'; x.fillRect(0, 60, 256, 30); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 60, 256, 4); x.fillStyle = '#4a5054'; x.fillRect(0, 214, 256, 42); for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(20 + i * 24, 226, 14, 16); }
    x.fillStyle = '#e9ebe9'; x.fillRect(X, 0, 256, 256); { const q = x.createLinearGradient(X, 0, X + 256, 256); q.addColorStop(0, '#9fbcc2'); q.addColorStop(0.5, '#7fa2ab'); q.addColorStop(1, '#6a8d98'); x.fillStyle = q; rr(x, X + 26, 26, 204, 204, 12); x.fill(); } x.save(); rr(x, X + 26, 26, 204, 204, 12); x.clip(); x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.moveTo(X + 60, 230); x.lineTo(X + 150, 26); x.lineTo(X + 190, 26); x.lineTo(X + 100, 230); x.fill(); x.restore(); x.fillStyle = '#e9ebe9'; x.fillRect(X + 122, 26, 12, 204); x.strokeStyle = 'rgba(40,60,66,.45)'; x.lineWidth = 4; rr(x, X + 26, 26, 204, 204, 12); x.stroke();
    cenEdge(x, 0, 0, 256, 256, r, 9, 'rgba(120,126,130,.4)', 5); cenEdge(x, X, 0, 256, 256, r, 9, 'rgba(120,126,130,.4)', 6); return c;
  }
  if (m === 7) {   // bloco de concreto: faixa refletiva na lateral, topo com cantoneiras amarelas e olhal de icamento
    x.fillStyle = '#a4a9b4'; x.fillRect(0, 0, 512, 256); blotch(x, 512, 256, r, 26, ['rgba(255,255,255,.13)', 'rgba(20,25,45,.18)'], 30, 90); speck(x, 512, 256, 5200, r, 0.04, 0.14, 1, 3); for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(40,44,58,.4)'; x.beginPath(); x.arc(r() * 512, r() * 256, 1.5 + r() * 3, 0, 7); x.fill(); }
    cenDrip(x, 0, 0, 256, 256, r, 12, 'rgba(30,34,48,.35)'); cenZebra(x, 0, 150, 256, 62, 30, '#ffc928', '#1a1b20'); x.fillStyle = 'rgba(160,165,176,.85)'; for (let i = 0; i < 34; i++) x.fillRect(r() * 256, 150 + r() * 58, 2 + r() * 9, 2 + r() * 5);
    x.fillStyle = '#ffc928'; for (const a of [0, 1]) for (const b of [0, 1]) { x.save(); x.translate(X + a * 256, b * 256); x.scale(a ? -1 : 1, b ? -1 : 1); x.fillRect(12, 12, 66, 18); x.fillRect(12, 12, 18, 66); x.restore(); } x.fillStyle = 'rgba(20,24,36,.4)'; x.beginPath(); x.arc(X + 131, 131, 30, 0, 7); x.fill(); x.strokeStyle = '#5c6474'; x.lineWidth = 10; x.beginPath(); x.arc(X + 128, 128, 20, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 3; x.beginPath(); x.arc(X + 126, 126, 22, 2.8, 5); x.stroke();
    for (let i = 0; i < 4; i++) crack(x, r, r() * 512, r() * 256, 6, 12, 'rgba(24,27,38,.5)', 1.8); cenEdge(x, 0, 0, 256, 256, r, 14, 'rgba(70,74,88,.7)', 12); cenEdge(x, X, 0, 256, 256, r, 12, 'rgba(205,208,216,.7)', 18); return c;
  }
  if (m === 1) {   // granito: graos, veios, liquens e craca de mare
    x.fillStyle = '#a39d93'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 18, ['rgba(255,245,230,.2)', 'rgba(50,48,50,.2)', 'rgba(150,120,90,.16)'], 30, 90);
    for (let i = 0; i < 2800; i++) { const k = r(); x.fillStyle = k < 0.45 ? `rgba(44,42,44,${0.2 + r() * 0.36})` : k < 0.85 ? `rgba(246,242,232,${0.25 + r() * 0.4})` : `rgba(178,120,100,${0.3 + r() * 0.3})`; x.beginPath(); x.arc(r() * 256, r() * 256, 0.7 + r() * 1.9, 0, 7); x.fill(); }
    for (let i = 0; i < 6; i++) { const px = r() * 256, py = r() * 256; crack(x, r, px, py, 9, 16, 'rgba(40,38,42,.5)', 2.4); crack(x, r, px + 2, py + 2, 9, 16, 'rgba(250,245,235,.28)', 1.5); }
    blotch(x, 256, 256, r, 16, ['rgba(120,140,70,.4)', 'rgba(205,190,110,.35)'], 6, 20); return c;
  }
  // DESERTO: pedra de templo com friso entalhado e sol no topo
  x.fillStyle = '#e0b47a'; x.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 3 + r() * 9) { x.fillStyle = r() < 0.5 ? `rgba(255,240,200,${0.06 + r() * 0.14})` : `rgba(130,70,28,${0.05 + r() * 0.1})`; x.fillRect(0, y, 256, 2 + r() * 5); } blotch(x, 512, 256, r, 20, ['rgba(255,244,212,.2)', 'rgba(130,72,30,.15)'], 20, 70); speck(x, 512, 256, 4200, r, 0.03, 0.12, 1, 3);
  x.fillStyle = 'rgba(120,64,26,.34)'; x.fillRect(0, 84, 256, 74); x.lineWidth = 7; x.lineJoin = 'miter'; for (const q of [['rgba(255,240,200,.5)', 2.5], ['rgba(92,46,16,.8)', 0]]) { x.strokeStyle = q[0]; x.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 51.2 + q[1], b = q[1]; x.moveTo(a + 2, 150 + b); x.lineTo(a + 2, 94 + b); x.lineTo(a + 40, 94 + b); x.lineTo(a + 40, 134 + b); x.lineTo(a + 20, 134 + b); x.lineTo(a + 20, 114 + b); } x.stroke(); }   // meandro
  x.fillStyle = 'rgba(80,40,12,.5)'; for (const y of [78, 160]) x.fillRect(0, y, 256, 5); x.fillStyle = 'rgba(255,244,210,.4)'; for (const y of [83, 165]) x.fillRect(0, y, 256, 3);
  x.strokeStyle = 'rgba(96,50,18,.7)'; x.lineWidth = 6; x.strokeRect(X + 30, 30, 196, 196); x.strokeStyle = 'rgba(255,246,214,.55)'; x.lineWidth = 3; x.strokeRect(X + 34, 34, 196, 196);
  for (const q of [['rgba(255,246,214,.6)', 3], ['rgba(100,50,18,.75)', 0]]) { const cx = X + 128 + q[1], cy = 128 + q[1]; x.strokeStyle = q[0]; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, 32, 0, 7); x.moveTo(cx + 12, cy); x.arc(cx, cy, 12, 0, 7); for (let k = 0; k < 8; k++) { const a = k * 0.785; x.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); x.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66); } x.stroke(); }
  for (let i = 0; i < 5; i++) crack(x, r, r() * 512, r() * 256, 6, 12, 'rgba(80,40,12,.5)', 1.8); blotch(x, 256, 60, r, 6, ['rgba(248,216,156,.6)'], 14, 34, X, 196); cenEdge(x, 0, 0, 256, 256, r, 12, 'rgba(150,92,44,.7)', 12); cenEdge(x, X, 0, 256, 256, r, 12, 'rgba(168,108,58,.7)', 18); return c;
}
// --- texturas dos blocos destrutiveis: 512x256 (lateral | topo); o jarro do Deserto usa 256² corrido ---
function texBlock(m) {
  const c = cv(m === 3 ? 256 : 512, 256), x = c.getContext('2d'), r = mulberry(13 + m), X = 256;
  if (m === 3) {   // jarro de barro pintado: friso escuro, ziguezague creme e pontos turquesa
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#d06a38'); g.addColorStop(0.5, '#de7c46'); g.addColorStop(1, '#a84c26'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2 + r() * 5) { x.fillStyle = r() < 0.5 ? `rgba(255,210,160,${0.05 + r() * 0.12})` : `rgba(90,32,12,${0.05 + r() * 0.1})`; x.fillRect(0, y, 256, 1 + r() * 3); }
    x.fillStyle = '#f6e3b8'; x.fillRect(0, 54, 256, 10); x.fillRect(0, 118, 256, 10); x.fillStyle = '#54240f'; x.fillRect(0, 64, 256, 54); x.strokeStyle = '#f6e3b8'; x.lineWidth = 7; x.lineJoin = 'miter'; x.beginPath(); for (let i = 0; i <= 8; i++) { x.lineTo(i * 32, 108); x.lineTo(i * 32 + 16, 74); } x.stroke();
    x.fillStyle = '#35b0a4'; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 16 + 8, 143, 4.4, 0, 7); x.fill(); } x.fillStyle = '#54240f'; x.fillRect(0, 158, 256, 5); x.fillRect(0, 200, 256, 7);
    x.fillStyle = '#ecc592'; x.fillRect(0, 14, 256, 15); x.fillStyle = '#2a130a'; x.fillRect(0, 0, 256, 13);
    blotch(x, 256, 256, r, 14, ['rgba(70,28,10,.2)', 'rgba(255,226,186,.2)'], 12, 46); speck(x, 256, 230, 1500, r, 0.03, 0.12, 1, 3, 0, 26); for (let i = 0; i < 4; i++) crack(x, r, r() * 256, 110 + r() * 130, 6, 10, 'rgba(50,20,8,.55)', 1.5); for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(240,190,145,.6)'; x.beginPath(); x.ellipse(r() * 256, 60 + r() * 180, 2 + r() * 5, 2 + r() * 3, r() * 3, 0, 7); x.fill(); } return c;
  }
  if (m === 7) {   // caixa de papelao: abas, fita, carimbo e cantos amassados
    x.fillStyle = '#cf9f66'; x.fillRect(0, 0, 512, 256); blotch(x, 512, 256, r, 26, ['rgba(255,238,205,.2)', 'rgba(95,58,20,.2)'], 30, 90); x.fillStyle = 'rgba(110,70,30,.13)'; for (let i = 0; i < 64; i++) x.fillRect(i * 8, 0, 3, 256);
    x.fillStyle = '#e8dcc2'; x.fillRect(104, 0, 48, 78); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(104, 78, 48, 3); x.fillStyle = 'rgba(150,34,26,.82)'; for (const a of [40, 78]) { x.beginPath(); x.moveTo(a, 118); x.lineTo(a + 15, 144); x.lineTo(a - 15, 144); x.fill(); x.fillRect(a - 4, 142, 8, 26); } x.fillRect(24, 176, 72, 6); x.fillStyle = 'rgba(60,35,14,.7)'; for (let k = 0; k < 15; k++) x.fillRect(158 + k * 5, 150, 1 + (k * 7 % 4), 40); x.fillRect(158, 198, 70, 5);
    x.fillStyle = 'rgba(70,40,14,.55)'; x.fillRect(X, 126, 256, 5); x.fillStyle = '#eadfc8'; x.fillRect(X, 102, 256, 52); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X, 105, 256, 6); x.fillStyle = 'rgba(90,60,25,.25)'; x.fillRect(X, 128, 256, 3); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(X, 154, 256, 5); x.strokeStyle = 'rgba(178,38,30,.8)'; x.lineWidth = 6; x.strokeRect(X + 156, 30, 66, 46); x.fillStyle = 'rgba(178,38,30,.8)'; x.fillRect(X + 168, 42, 42, 6); x.fillRect(X + 168, 56, 28, 6);
    for (let i = 0; i < 9; i++) { const px = r() * 512, py = r() * 256; x.strokeStyle = 'rgba(100,62,24,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 60, py + (r() - 0.5) * 60); x.stroke(); } speck(x, 512, 256, 2200, r, 0.03, 0.09, 1, 3); cenEdge(x, 0, 0, 256, 256, r, 9, 'rgba(236,206,160,.8)', 14); cenEdge(x, X, 0, 256, 256, r, 9, 'rgba(240,212,168,.8)', 18); x.strokeStyle = 'rgba(94,56,20,.75)'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 252); x.strokeRect(X + 2, 2, 252, 252); return c;
  }
  if (m === 5) {   // bau de material esportivo: couro caramelo, cinta e fecho
    x.fillStyle = '#b98a58'; x.fillRect(0, 0, 512, 256); blotch(x, 512, 256, r, 26, ['rgba(255,226,180,.16)', 'rgba(70,38,12,.2)'], 30, 90); for (const O of [0, X]) { x.fillStyle = 'rgba(50,26,8,.35)'; x.fillRect(O + 108, 0, 46, 256); x.fillStyle = '#7c5630'; x.fillRect(O + 108, 0, 40, 256); x.strokeStyle = 'rgba(240,214,170,.55)'; x.lineWidth = 2; x.setLineDash([9, 7]); for (const q of [114, 142]) { x.beginPath(); x.moveTo(O + q, 0); x.lineTo(O + q, 256); x.stroke(); } x.setLineDash([]); } x.fillStyle = '#d8dde2'; rr(x, 112, 44, 32, 40, 5); x.fill(); x.fillStyle = '#6a7078'; x.fillRect(120, 58, 16, 12); x.fillStyle = 'rgba(40,20,6,.45)'; x.fillRect(0, 34, 256, 5);
    cenEdge(x, 0, 0, 256, 256, r, 11, 'rgba(245,216,170,.55)', 10); cenEdge(x, X, 0, 256, 256, r, 11, 'rgba(245,216,170,.55)', 12); speck(x, 512, 256, 1800, r, 0.02, 0.07, 1, 3); x.strokeStyle = 'rgba(60,32,10,.6)'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 252); x.strokeRect(X + 2, 2, 252, 252); return c;
  }
  if (m === 6) {   // caixote de feira fechado: ripas claras e uma etiqueta verde
    cenCrate(x, 0, 0, 256, r, [206, 168, 116], [172, 128, 78], 0); cenCrate(x, X, 0, 256, r, [212, 174, 122], [178, 134, 84], 0); x.fillStyle = 'rgba(40,24,8,.3)'; x.fillRect(X + 87, 101, 88, 60); x.fillStyle = '#5b7f60'; x.fillRect(X + 84, 97, 88, 60); x.fillStyle = 'rgba(244,240,226,.85)'; x.fillRect(X + 94, 112, 68, 6); x.fillRect(X + 94, 126, 46, 6);
    cenEdge(x, 0, 0, 256, 256, r, 9, 'rgba(240,206,150,.5)', 9); cenEdge(x, X, 0, 256, 256, r, 9, 'rgba(240,206,150,.5)', 9); speck(x, 512, 256, 1300, r, 0.03, 0.08, 1, 3); return c;
  }
  // caixotes de madeira: cada mapa com sua madeira, sua moldura e o que vem por cima
  const o = { 0: [[206, 150, 84], [158, 104, 52]], 1: [[222, 196, 154], [58, 158, 166]] }[m];
  cenCrate(x, 0, 0, 256, r, o[0], o[1], m === 0 ? 1 : m === 1 ? -1 : 0); cenCrate(x, X, 0, 256, r, o[0], o[1], m === 1 || m === 0 ? 1 : 0);
  if (m === 0) { x.fillStyle = 'rgba(40,24,12,.72)'; x.font = '900 34px sans-serif'; x.textAlign = 'center'; x.save(); x.translate(X + 128, 128); x.rotate(-Math.PI / 4 + Math.PI / 2); x.fillText('FRÁGIL', 0, 12); x.restore(); }
  if (m === 1) { for (const O of [0, X]) { x.fillStyle = 'rgba(226,204,166,.9)'; for (let i = 0; i < 46; i++) { const s = (r() * 4) | 0, t = r() * 250, w = r() * 26; x.fillRect(O + (s === 0 ? w : s === 1 ? 228 + w : t), s < 2 ? t : s === 2 ? w : 228 + w, s < 2 ? 2 + r() * 5 : 5 + r() * 20, s < 2 ? 5 + r() * 20 : 2 + r() * 5); } } blotch(x, 256, 60, r, 9, ['rgba(242,216,166,.85)'], 14, 34, 0, 226); blotch(x, 256, 256, r, 5, ['rgba(246,222,176,.7)'], 14, 34, X, 0); }   // tinta descascada e areia
  cenEdge(x, 0, 0, 256, 256, r, 9, 'rgba(236,196,136,.5)', 9); cenEdge(x, X, 0, 256, 256, r, 9, 'rgba(240,204,148,.55)', 12); speck(x, 512, 256, 1500, r, 0.03, 0.09, 1, 3); x.strokeStyle = 'rgba(30,14,4,.6)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 253); x.strokeRect(X + 1.5, 1.5, 253, 253); return c;
}
// --- texturas dos muros (256², 1 repetição = 1 unidade de mundo, emenda na horizontal) ---
function texWall(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(55 + m);
  if (m === 0) { for (let i = 0; i < 8; i++) { const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, '#5f7482'); g.addColorStop(0.35, '#a9bcc8'); g.addColorStop(0.6, '#8599a6'); g.addColorStop(1, '#52656f'); x.fillStyle = g; x.fillRect(i * 32, 0, 32, 256); } cenDrip(x, 0, 0, 256, 200, r, 16, 'rgba(140,72,30,.5)'); x.fillStyle = 'rgba(30,38,46,.6)'; x.fillRect(0, 128, 256, 5); for (let i = 0; i < 8; i++) { x.fillStyle = '#39454e'; x.beginPath(); x.arc(i * 32 + 14, 118, 4, 0, 7); x.fill(); } speck(x, 256, 256, 2000, r, 0.03, 0.1, 1, 3); }   // telha de aco corrugada com ferrugem
  else if (m === 5) { x.fillStyle = '#434c5e'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 12, ['rgba(150,180,235,.12)', 'rgba(0,8,30,.22)'], 20, 70); x.fillStyle = '#dfe4ec'; x.fillRect(0, 118, 256, 12); x.fillStyle = 'rgba(0,0,20,.35)'; x.fillRect(0, 0, 4, 256); speck(x, 256, 256, 900, r, 0.02, 0.07, 1, 3); }   // mureta azul-marinho com friso
  else if (m === 6) { x.fillStyle = '#58766c'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 12, ['rgba(200,230,215,.12)', 'rgba(10,30,24,.2)'], 20, 70); x.fillStyle = 'rgba(10,26,20,.4)'; x.fillRect(0, 0, 5, 256); x.fillRect(128, 0, 3, 256); x.fillStyle = '#e6dcc4'; x.fillRect(0, 150, 256, 9); speck(x, 256, 256, 900, r, 0.02, 0.07, 1, 3); }   // balcao verde-salvia
  else if (m === 7) { stones(x, 0, 0, 256, 256, r, { rows: 7, cols: 3, base: [178, 88, 68], vary: 30, gap: 5, mortar: '#6f6462', round: 2 }); speck(x, 256, 256, 2400, r, 0.03, 0.12, 1, 3); blotch(x, 256, 256, r, 10, ['rgba(20,10,20,.24)', 'rgba(255,220,190,.12)'], 20, 70); cenDrip(x, 0, 0, 256, 256, r, 7, 'rgba(20,18,26,.3)'); }
  else if (m === 1) { for (let i = 0; i < 6; i++) { const w = 256 / 6, a = i * w, g = x.createLinearGradient(a, 0, a + w, 0), v = (r() - 0.5) * 26; g.addColorStop(0, '#6d4e2c'); g.addColorStop(0.35, `rgb(${222 + v | 0},${186 + v | 0},${132 + v | 0})`); g.addColorStop(1, '#7a5832'); x.fillStyle = g; x.fillRect(a, 0, w, 256); for (let k = 0; k < 8; k++) { x.strokeStyle = 'rgba(90,58,24,.3)'; x.lineWidth = 1 + r(); const q = a + 5 + r() * (w - 10), y = r() * 200; x.beginPath(); x.moveTo(q, y); x.lineTo(q + 1, y + 20 + r() * 60); x.stroke(); } } for (const y of [70, 82, 94]) { x.strokeStyle = '#efe0b8'; x.lineWidth = 9; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); x.strokeStyle = 'rgba(120,88,40,.6)'; x.lineWidth = 1.6; for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(i * 10, y - 4); x.lineTo(i * 10 + 6, y + 4); x.stroke(); } } speck(x, 256, 256, 1200, r, 0.03, 0.1, 1, 3); }   // estacas roliças amarradas com corda
  else { stones(x, 0, 0, 256, 256, r, { rows: 3, cols: 2, base: [220, 168, 108], vary: 22, gap: 5, mortar: '#94643a', round: 9, jit: 0.25 }); for (let y = 0; y < 256; y += 3 + r() * 8) { x.fillStyle = r() < 0.5 ? `rgba(255,235,190,${0.04 + r() * 0.1})` : `rgba(120,65,25,${0.04 + r() * 0.08})`; x.fillRect(0, y, 256, 2 + r() * 4); } speck(x, 256, 256, 2000, r, 0.03, 0.1, 1, 3); for (let i = 0; i < 5; i++) crack(x, r, r() * 256, r() * 256, 6, 12, 'rgba(90,48,16,.5)', 1.6); }
  return c;
}
// --- capa dos muros: e o que mais aparece vista de cima (256² = 1 casa) ---
function texCap(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(155 + m);
  if (m === 0) { x.fillStyle = '#8d9aa6'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 10, ['rgba(255,255,255,.14)', 'rgba(20,30,45,.2)'], 20, 70); cenTread(x, 0, 0, 256, 256, 32); for (const a of [0, 128]) { x.fillStyle = 'rgba(20,26,34,.55)'; x.fillRect(a, 0, 4, 256); x.fillRect(0, a, 256, 4); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(a + 4, 0, 2, 256); x.fillRect(0, a + 4, 256, 2); for (const b of [0, 128]) for (const q of [[16, 16], [112, 16], [16, 112], [112, 112]]) { x.fillStyle = '#39434e'; x.beginPath(); x.arc(a + q[0], b + q[1], 5, 0, 7); x.fill(); } } blotch(x, 256, 256, r, 9, ['rgba(140,76,34,.35)'], 8, 26); }
  else if (m === 1) { planks(x, 0, 0, 256, 256, r, 5, [214, 184, 138], false, true); blotch(x, 256, 256, r, 8, ['rgba(255,244,214,.22)', 'rgba(110,74,36,.16)'], 20, 60); blotch(x, 256, 256, r, 5, ['rgba(242,216,166,.75)'], 10, 30); }
  else if (m === 3) { stones(x, 0, 0, 256, 256, r, { rows: 2, cols: 2, base: [236, 192, 132], vary: 18, gap: 5, mortar: '#a3713f', round: 8 }); blotch(x, 256, 256, r, 10, ['rgba(255,236,190,.4)', 'rgba(140,82,36,.14)'], 16, 50); for (let i = 0; i < 3; i++) crack(x, r, r() * 256, r() * 256, 6, 12, 'rgba(90,48,16,.5)', 1.6); }
  else if (m === 5) { x.fillStyle = '#59637a'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 9, ['rgba(170,195,245,.13)', 'rgba(0,10,40,.18)'], 20, 70); x.fillStyle = 'rgba(0,0,20,.3)'; x.fillRect(0, 0, 4, 256); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(4, 0, 3, 256); }   // espuma de protecao lisa
  else if (m === 6) { x.fillStyle = '#e2dccb'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 10, ['rgba(255,255,255,.25)', 'rgba(120,104,76,.14)'], 20, 70); x.fillStyle = 'rgba(90,76,52,.24)'; x.fillRect(0, 0, 4, 256); x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(4, 0, 3, 256); }   // tampo de pedra clara
  else { x.fillStyle = '#8a8480'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 12, ['rgba(255,255,255,.14)', 'rgba(20,24,44,.2)'], 20, 70); speck(x, 256, 256, 3200, r, 0.04, 0.13, 1, 3); for (const a of [0, 128]) { x.fillStyle = 'rgba(24,26,38,.6)'; x.fillRect(a, 0, 5, 256); x.fillRect(0, a, 256, 5); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(a + 5, 0, 2, 256); } for (let i = 0; i < 3; i++) crack(x, r, r() * 256, r() * 256, 6, 12, 'rgba(24,27,38,.5)', 1.6); }
  speck(x, 256, 256, 900, r, 0.03, 0.08, 1, 3); return c;
}
function texGround(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(91 + m); x.fillStyle = { 0: '#7c7f84', 1: '#e6ca94', 3: '#d9a565', 5: '#22402a', 6: '#c4bcaa', 7: '#3a3f4e' }[m]; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1700; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(60,40,30,.12)'; x.fillRect(r() * 256, r() * 256, 1.6, 1.6); }
  if (m === 0 || m === 6) { x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256); } speck(x, 256, 256, 1500, r, 0.02, 0.06, 1, 3); return c;
}
// --- atlas de folhagem com transparência (claro e neutro: a cor vem dos vértices) ---
const FA = (a, b, c, d) => [a / 512, 1 - d / 256, c / 512, 1 - b / 256];
const FOL = { frond: [FA(0, 0, 96, 256), FA(96, 0, 192, 256)], tuft: FA(192, 0, 320, 128), flower: FA(320, 0, 448, 128), dry: FA(192, 128, 320, 256), leaf: FA(320, 128, 448, 256) };
function folAtlas() {
  if (G.folTex) return G.folTex;
  const c = cv(512, 256), x = c.getContext('2d'), r = mulberry(606); x.lineCap = 'round';
  for (let k = 0; k < 2; k++) {   // folhas de palmeira: base embaixo, ponta em cima
    const X = k * 96 + 48; for (let t = 0.05; t < 1; t += 0.03) { const y = 250 - t * 238, len = 43 * Math.pow(Math.sin(Math.PI * (0.12 + 0.86 * t)), 0.7) * (0.9 + r() * 0.2), g = 205 + r() * 45; for (const sx of [-1, 1]) { x.strokeStyle = `rgb(${(g * 0.82) | 0},${g | 0},${(g * 0.62) | 0})`; x.lineWidth = 5.4 - t * 2.4; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + sx * len * 0.6, y - len * 0.1, X + sx * len, y + len * (k ? 0.1 : -0.25)); x.stroke(); } }
    x.strokeStyle = '#b9c98a'; x.lineWidth = 4; x.beginPath(); x.moveTo(X, 254); x.lineTo(X, 10); x.stroke();
  }
  for (let i = 0; i < 30; i++) { const bx = 256 + (r() - 0.5) * 44, tx = 256 + (r() - 0.5) * 112, ty = 6 + r() * 60, g = 200 + r() * 55; x.strokeStyle = `rgb(${(g * 0.8) | 0},${g | 0},${(g * 0.6) | 0})`; x.lineWidth = 3.5 + r() * 3; x.beginPath(); x.moveTo(bx, 127); x.quadraticCurveTo(bx, 70, tx, ty); x.stroke(); }
  for (let i = 0; i < 8; i++) { const px = 336 + r() * 96, py = 18 + r() * 92, s = 9 + r() * 5; x.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(px + Math.cos(k * 1.257) * s, py + Math.sin(k * 1.257) * s, s * 0.75, s * 0.55, k * 1.257, 0, 7); x.fill(); } x.fillStyle = '#ffe9a0'; x.beginPath(); x.arc(px, py, s * 0.45, 0, 7); x.fill(); }
  for (let i = 0; i < 16; i++) { let px = 256 + (r() - 0.5) * 20, py = 254, a = -1.57 + (r() - 0.5) * 1.5; x.strokeStyle = `rgb(${225 + r() * 30},${205 + r() * 30},${165 + r() * 30})`; x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 0.7; px = clamp(px + Math.cos(a) * 19, 198, 314); py = Math.max(134, py + Math.sin(a) * 19); x.lineTo(px, py); } x.stroke(); }
  for (let i = 0; i < 9; i++) { const a = -Math.PI + (i + 0.5) / 9 * Math.PI, L = 92 + r() * 22, g = 205 + r() * 50; x.save(); x.translate(384, 254); x.rotate(a + Math.PI / 2); x.fillStyle = `rgb(${(g * 0.8) | 0},${g | 0},${(g * 0.62) | 0})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-13, -L * 0.5, 0, -L); x.quadraticCurveTo(13, -L * 0.5, 0, 0); x.fill(); x.strokeStyle = 'rgba(120,140,80,.8)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return G.folTex = t;
}

function makeEnv(T) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 24, 14), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(T.sky[0]), hor = new THREE.Color(T.sky[1]), bot = new THREE.Color(T.sky[2]), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(bot, Math.min(1, -y * 3)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m1 = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }), g2 = new THREE.SphereGeometry(6, 12, 8), m2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(T.sun).multiplyScalar(7) });
  s.add(new THREE.Mesh(geo, m1)); const sm = new THREE.Mesh(g2, m2); sm.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]).normalize().multiplyScalar(40); s.add(sm);
  const rt = G.pmrem.fromScene(s, 0.03); geo.dispose(); g2.dispose(); m1.dispose(); m2.dispose(); return rt;
}

const GEO = {};
function geos() {
  if (GEO.plane) return GEO;
  GEO.plane = new THREE.PlaneGeometry(1, 1);
  GEO.floor = new THREE.PlaneGeometry(GW, GH);
  GEO.solid = new RoundedBoxGeometry(0.98, 0.9, 0.98, 1, 0.06);
  GEO.sph = new THREE.SphereGeometry(1, 20, 14); GEO.sphLo = new THREE.SphereGeometry(1, 10, 8); GEO.ball = new THREE.IcosahedronGeometry(1, 1);
  GEO.cube = new THREE.BoxGeometry(1, 1, 1);
  GEO.torus = new THREE.TorusGeometry(0.36, 0.05, 6, 22);
  GEO.pu = new RoundedBoxGeometry(0.58, 0.58, 0.16, 2, 0.07);
  { const b = new GB(); for (const q of [[-0.19, -0.19], [0.19, -0.19], [0, 0], [-0.19, 0.19], [0.19, 0.19]]) b.add(new THREE.ConeGeometry(0.075, 0.5, 7), TM(q[0], 0.25, q[1])); GEO.spk5 = b.build({ uv: false, color: false }); }
  return GEO;
}

// ---------- peças de cada tema ----------
function pillarGeo(m, r) {
  if (m === 1) {   // rocha arredondada: pe escuro e molhado, topo seco com areia
    const g = blobGeo(r, 2, 0.085, 0.84); g.scale(0.57, 0.57, 0.57); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = clamp((p.getY(i) + 0.4) / 0.75, 0, 1), s = 0.42 + 0.66 * k, t = clamp((k - 0.72) * 3, 0, 1); c[i * 3] = s * (0.9 + 0.2 * t); c[i * 3 + 1] = s * (0.97 + 0.07 * t); c[i * 3 + 2] = s * (1 - 0.1 * t); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  const b = new GB(), sd = { uv: CEN_SIDE, top: CEN_TOP };
  if (m === 3) { b.add(new RoundedBoxGeometry(0.98, 0.13, 0.98, 1, 0.04), TM(0, -0.355, 0), { uv: [0.02, 0.72, 0.48, 0.9] }); b.add(new RoundedBoxGeometry(0.88, 0.6, 0.88, 1, 0.04), TM(0, 0, 0), { uv: CEN_SIDE }); b.add(new RoundedBoxGeometry(0.98, 0.16, 0.98, 1, 0.045), TM(0, 0.35, 0), { uv: [0.02, 0.72, 0.48, 0.9], top: CEN_TOP }); }
  else b.add(new RoundedBoxGeometry(0.96, 0.84, 0.96, 1, m === 5 ? 0.12 : m === 6 ? 0.03 : 0.06), null, sd);
  return cenAO(b.build({ color: false }), 0.5, -0.42, 0.12);
}
function blockGeo(m) {
  const b = new GB(), V2 = (a, c) => new THREE.Vector2(a, c);
  if (m === 3) { b.add(new THREE.LatheGeometry([V2(0.17, -0.4), V2(0.31, -0.31), V2(0.41, -0.1), V2(0.42, 0.05), V2(0.35, 0.21), V2(0.22, 0.29), V2(0.2, 0.33), V2(0.28, 0.4), V2(0.22, 0.41), V2(0.17, 0.33)], 11)); b.add(new THREE.CircleGeometry(0.2, 12), TM(0, 0.33, 0, -Math.PI / 2), { uv: [0.1, 0.96, 0.2, 0.99] }); for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.1, 0.034, 4, 5, Math.PI * 1.1), TM(s * 0.3, 0.25, 0, 0, 0, s < 0 ? 1.2 : -1.5), { uv: [0.1, 0.4, 0.3, 0.5] }); }
  else b.add(new RoundedBoxGeometry(0.88, 0.8, 0.88, 1, 0.05), null, { uv: CEN_SIDE, top: CEN_TOP });
  return cenAO(b.build({ color: false }), 0.5, -0.4, 0.1);
}
function wallBox(gb, w, h, d, x, y, z, o) { gb.add(new THREE.BoxGeometry(w, h, d), TM(x, y, z), Object.assign({ dims: [w, h, d], uvO: [((x * 7.3 + z * 3.1) % 1 + 1) % 1, ((y * 5.7 + x * 1.3) % 1 + 1) % 1] }, o)); }
function ringWalls(gb, hb, hs, hf, o) { wallBox(gb, 15.04, hb, 1.04, 0, hb / 2, -6, o); wallBox(gb, 1.04, hs, 10.96, -7, hs / 2, 0, o); wallBox(gb, 1.04, hs, 10.96, 7, hs / 2, 0, o); wallBox(gb, 15.04, hf, 1.04, 0, hf / 2, 6, o); }
function tree(pv, r, x, z, s, c0, c1) {
  const h = (0.8 + r() * 0.5) * s; pv.add(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, h, 6), TM(x, h / 2, z), { c: 0x5f422a, c2: 0x8a6240 });
  const n = 3 + ((r() * 2) | 0); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = i ? 0.46 * s : 0, q = (i ? 0.5 + r() * 0.18 : 0.8) * s; pv.add(blobGeo(r, i ? 1 : 2, 0.07), TM(x + Math.cos(a) * d, h + (i ? 0.25 + r() * 0.5 : 0.5) * s, z + Math.sin(a) * d, 0, r() * 6, 0, q, q * 0.86, q), { c: c0, c2: c1 }); }
}
function pine(pv, r, x, z, s) { const h = 0.5 * s; pv.add(new THREE.CylinderGeometry(0.09 * s, 0.14 * s, h, 6), TM(x, h / 2, z), { c: 0x4a3524 }); for (let i = 0; i < 3; i++) pv.add(new THREE.ConeGeometry((0.85 - i * 0.2) * s, (1.1 - i * 0.12) * s, 8), TM(x, h + (0.45 + i * 0.62) * s, z, 0, r() * 3, 0), { c: 0x163f2a, c2: i === 2 ? 0x3f7f55 : 0x2a6040 }); }
function bush(pv, r, x, z, s, c0, c1) { pv.add(blobGeo(r, 1, 0.1), TM(x, s * 0.38, z, 0, r() * 6, 0, s, s * 0.72, s), { c: c0, c2: c1 }); }
function rock(pv, r, x, z, s, c0 = 0x6f6a64, c1 = 0xb5b0a8) { pv.add(blobGeo(r, 1, 0.12, 0.75), TM(x, s * 0.3, z, 0, r() * 6, 0, s, s, s * (0.8 + r() * 0.4)), { c: c0, c2: c1 }); }
function tuft(pa, r, x, z, s, col, cell, n = 2) { const y0 = r() * 3; for (let k = 0; k < n; k++) { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); pa.add(g, TM(x, 0, z, -0.35, y0 + k * Math.PI / n, 0, s, s * 0.85, s), { c: col, uv: cell, sw: 0.5 + r() * 0.5, up: 1, two: 1 }); } }
function frondGeo(L, W, droop) {
  const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const t = u.getY(i), s = u.getX(i) - 0.5, tp = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)); p.setXYZ(i, t * L * (1 - 0.12 * droop * t), L * (0.3 * t - 0.62 * droop * t * t) - Math.abs(s) * W * 0.34, s * W * tp); }
  return g;
}
function palm(pv, pa, r, x, z, h, lean) {
  const dir = r() * 6.28, n = 7, seg = h / n; let px = x, py = 0, pz = z;
  for (let i = 0; i < n; i++) { const t = i / n, a = lean * (0.25 + t * 1.2), dx = Math.cos(dir) * Math.sin(a), dy = Math.cos(a), dz = Math.sin(dir) * Math.sin(a); pv.add(new THREE.CylinderGeometry(0.105 - t * 0.035, 0.15 - t * 0.04, seg * 1.08, 7), TM(px + dx * seg / 2, py + dy * seg / 2, pz + dz * seg / 2, Math.acos(dy), Math.atan2(dx, dz), 0), { c: i & 1 ? 0x8a6a45 : 0x76583a, c2: i & 1 ? 0xa5825a : 0x8f6d48 }); px += dx * seg; py += dy * seg; pz += dz * seg; }
  for (let k = 0; k < 3; k++) pv.add(new THREE.IcosahedronGeometry(0.11, 0), TM(px + Math.cos(k * 2.1) * 0.13, py - 0.1, pz + Math.sin(k * 2.1) * 0.13), { c: 0x5a3d22 });
  const nf = 10; for (let k = 0; k < nf; k++) { const a = k / nf * 6.283 + r() * 0.3, L = 1.7 + r() * 0.5, low = k & 1; pa.add(frondGeo(L, 0.72, low ? 1.15 : 0.7), TM(px, py + 0.02, pz, 0, a, low ? -0.1 : 0.32), { c: low ? 0x2e8a36 : 0x49ad42, uv: FOL.frond[k & 1], sw: 1.3, swU: 1, two: 1 }); }
}
function cactus(pv, r, x, z, s) {
  const c0 = 0x3f7a35, c1 = 0x77b458, h = (1.0 + r() * 0.6) * s, ry = r() * 6; pv.add(new THREE.CapsuleGeometry(0.2 * s, h, 3, 8), TM(x, h / 2 + 0.1 * s, z), { c: c0, c2: c1 });
  for (const sd of [-1, 1]) if (r() < 0.8) { const ah = (0.3 + r() * 0.4) * s, ay = (0.45 + r() * 0.3) * h, ox = Math.cos(ry) * sd, oz = Math.sin(ry) * sd; pv.add(new THREE.CapsuleGeometry(0.12 * s, 0.3 * s, 3, 6), TM(x + ox * 0.3 * s, ay, z + oz * 0.3 * s, Math.PI / 2, Math.atan2(ox, oz), 0), { c: c0 }); pv.add(new THREE.CapsuleGeometry(0.12 * s, ah, 3, 6), TM(x + ox * 0.48 * s, ay + ah / 2, z + oz * 0.48 * s), { c: c0, c2: c1 }); }
  if (r() < 0.6) pv.add(new THREE.IcosahedronGeometry(0.09 * s, 0), TM(x, h + 0.34 * s, z), { c: 0xff5fa2 });
}
function fan(pv, x, y, z, rad, h, n, ca, cb) { for (let k = 0; k < n; k++) { const a0 = k / n * 6.283, a1 = (k + 1) / n * 6.283, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, h, 0, Math.cos(a1) * rad, 0, Math.sin(a1) * rad, Math.cos(a0) * rad, 0, Math.sin(a0) * rad], 3)); g.computeVertexNormals(); pv.add(g, TM(x, y, z), { c: k & 1 ? ca : cb, two: 1 }); } }

// carroceria: perfil lateral extrudado com chanfro (frente em +x); usada nos carros estacionados, no transito e no carro que cruza a arena
function cenProfile(pts, w, bv) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const q = pts[i]; if (q.length > 2) s.quadraticCurveTo(q[0], q[1], q[2], q[3]); else s.lineTo(q[0], q[1]); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - bv * 2, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -w / 2 + bv); return g; }
function cenCarBody() { return cenProfile([[-1.04, 0.2], [-0.92, 0.2], [-0.9, 0.34, -0.7, 0.36], [-0.5, 0.34, -0.48, 0.2], [0.48, 0.2], [0.5, 0.34, 0.7, 0.36], [0.9, 0.34, 0.92, 0.2], [1.04, 0.2], [1.1, 0.36, 1.0, 0.44], [0.8, 0.53, 0.46, 0.55], [-0.72, 0.56], [-1.0, 0.56, -1.06, 0.46]], 0.94, 0.06); }
function cenCarGlass() { return cenProfile([[0.5, 0.52], [0.3, 0.8, 0.12, 0.84], [-0.42, 0.85], [-0.66, 0.82, -0.8, 0.54]], 0.78, 0.07); }

// atlas do entorno (512²; quadros A|B em cima, C|D embaixo) e o mapa de luz das janelas da Cidade
function cenAtlas(m) {
  const c = cv(512, 512), x = c.getContext('2d'), r = mulberry(700 + m), e = m === 7 || m === 5 || m === 6 ? cv(512, 512) : null, y = e && e.getContext('2d'); if (y) { y.fillStyle = '#000'; y.fillRect(0, 0, 512, 512); }
  const lit = (a, b, w, h, col, k) => { x.fillStyle = col; x.fillRect(a, b, w, h); y.globalAlpha = k; y.fillStyle = col; y.fillRect(a, b, w, h); y.globalAlpha = 1; };
  const box = (X, Y, col, cols, n, q0, q1) => { x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip(); x.fillStyle = col; x.fillRect(X, Y, 256, 256); blotch(x, 256, 256, r, n, cols, q0, q1, X, Y); speck(x, 256, 256, 1600, r, 0.03, 0.12, 1, 3, X, Y); x.restore(); };
  if (m === 7) {
    for (const X of [0, 256]) {   // fachadas: tijolo com janelas quentes | predio de escritorios
      if (X) box(X, 0, '#5d6a8a', ['rgba(0,0,20,.2)', 'rgba(255,255,255,.08)'], 10, 30, 80); else { stones(x, 0, 0, 256, 256, r, { rows: 20, cols: 9, base: [150, 88, 80], vary: 26, gap: 2, mortar: '#6a5a60', round: 1 }); blotch(x, 256, 256, r, 10, ['rgba(0,0,20,.25)'], 30, 80); }
      const nx = X ? 5 : 4, ny = X ? 6 : 5, w = 256 / nx, h = 256 / ny; for (let j = 0; j < ny; j++) { x.fillStyle = X ? '#7f8cac' : '#b8a8a0'; x.fillRect(X, j * h + h - 6, 256, 5); for (let i = 0; i < nx; i++) { const a = X + i * w + w * 0.18, b = j * h + h * 0.16, ww = w * 0.64, hh = h * 0.6; x.fillStyle = X ? '#2b3350' : '#d8cabe'; x.fillRect(a - 3, b - 3, ww + 6, hh + 6); const k = r(); if (k < 0.6) { lit(a, b, ww, hh, X ? (k < 0.4 ? '#bfe6ff' : '#fff0c0') : k < 0.42 ? '#ffcf7a' : k < 0.5 ? '#ff9ec8' : '#ffe9b8', 0.72 + r() * 0.28); if (r() < 0.4) { x.fillStyle = y.fillStyle = 'rgba(20,16,30,.75)'; const f = a + ww * r() * 0.6; x.fillRect(f, b + hh * 0.35, ww * 0.26, hh * 0.65); y.fillRect(f, b + hh * 0.35, ww * 0.26, hh * 0.65); } } else { x.fillStyle = '#18203a'; x.fillRect(a, b, ww, hh); x.fillStyle = 'rgba(150,180,240,.25)'; x.beginPath(); x.moveTo(a, b + hh); x.lineTo(a + ww * 0.6, b); x.lineTo(a + ww, b); x.lineTo(a + ww * 0.4, b + hh); x.fill(); } x.fillStyle = y.fillStyle = '#20243a'; x.fillRect(a + ww / 2 - 1.5, b, 3, hh); y.fillRect(a + ww / 2 - 1.5, b, 3, hh); x.fillRect(a, b + hh * 0.45, ww, 3); y.fillRect(a, b + hh * 0.45, ww, 3); } }
    }
    box(0, 256, '#6d7180', ['rgba(0,0,20,.22)', 'rgba(255,255,255,.1)'], 14, 30, 90); x.strokeStyle = '#a4a9b8'; x.lineWidth = 18; x.strokeRect(9, 265, 238, 238); x.strokeStyle = 'rgba(10,12,24,.5)'; x.lineWidth = 6; x.strokeRect(21, 277, 214, 214); for (let i = 0; i < 4; i++) crack(x, r, 40 + r() * 170, 300 + r() * 170, 6, 14, 'rgba(20,22,36,.5)', 2);   // laje de cobertura com platibanda
    x.fillStyle = '#5a3a44'; x.fillRect(256, 256, 256, 256); for (let i = 0; i < 9; i++) { x.fillStyle = i & 1 ? '#f4efe4' : '#d6334a'; x.fillRect(256 + i * 28.5, 296, 28.5, 52); y.globalAlpha = 0.25; y.fillStyle = x.fillStyle; y.fillRect(256 + i * 28.5, 296, 28.5, 52); y.globalAlpha = 1; } lit(268, 262, 232, 28, '#ffd98a', 0.9); x.fillStyle = y.fillStyle = '#3a1a24'; for (let i = 0; i < 9; i++) { x.fillRect(284 + i * 23, 268, 14, 16); y.fillRect(284 + i * 23, 268, 14, 16); } lit(268, 360, 150, 112, '#ffe2a8', 0.95); lit(434, 360, 62, 146, '#a8e8ff', 0.7); x.fillStyle = y.fillStyle = '#6a3c2a'; for (let i = 0; i < 6; i++) { const h = 20 + r() * 40; x.fillRect(278 + i * 23, 472 - h, 15, h); y.fillRect(278 + i * 23, 472 - h, 15, h); }   // loja: letreiro, toldo e vitrine
  } else if (m === 0) {
    box(0, 0, '#5f8fae', ['rgba(255,255,255,.12)', 'rgba(10,30,50,.2)'], 12, 30, 80); x.fillStyle = '#28333f'; x.fillRect(22, 30, 104, 78); x.fillStyle = '#7fe0c0'; x.fillRect(30, 38, 88, 44); x.strokeStyle = '#0c5a48'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 12; i++) x.lineTo(32 + i * 7.6, 60 + Math.sin(i * 1.4) * 14); x.stroke(); for (let i = 0; i < 5; i++) { x.fillStyle = ['#ff4b3a', '#ffcf3a', '#4be07a', '#e8e8ea', '#ff4b3a'][i]; x.beginPath(); x.arc(38 + i * 18, 95, 6, 0, 7); x.fill(); } for (const a of [160, 212]) { x.fillStyle = '#28333f'; x.beginPath(); x.arc(a, 62, 24, 0, 7); x.fill(); x.fillStyle = '#f2f0e4'; x.beginPath(); x.arc(a, 62, 19, 0, 7); x.fill(); x.strokeStyle = '#d6281e'; x.lineWidth = 4; x.beginPath(); x.moveTo(a, 62); x.lineTo(a + 10, 50); x.stroke(); } for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(15,28,42,.7)'; x.fillRect(26, 130 + k * 12, 204, 6); } cenZebra(x, 0, 226, 256, 30, 20, '#f2c21f', '#1b1d22'); cenEdge(x, 0, 0, 256, 256, r, 10, 'rgba(120,70,36,.6)', 14); cenDrip(x, 0, 110, 256, 120, r, 8, 'rgba(120,64,28,.4)');   // painel de maquina
    box(256, 0, '#87a4b8', ['rgba(255,255,255,.14)', 'rgba(10,30,50,.18)'], 12, 30, 80); cenEdge(x, 256, 0, 256, 256, r, 14, 'rgba(120,70,36,.6)', 18); x.fillStyle = '#33404c'; x.beginPath(); x.arc(340, 90, 52, 0, 7); x.fill(); x.strokeStyle = '#b8c8d4'; x.lineWidth = 6; x.stroke(); for (let k = 0; k < 6; k++) { x.save(); x.translate(340, 90); x.rotate(k * 1.047); x.fillStyle = '#8197a8'; x.beginPath(); x.ellipse(24, 0, 20, 8, 0.5, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#2a343e'; x.fillRect(416, 34, 74, 110); for (let k = 0; k < 8; k++) { x.fillStyle = '#6d8292'; x.fillRect(420, 40 + k * 13, 66, 6); } cenTread(x, 276, 164, 216, 72, 18); for (const a of [274, 494]) for (const b of [18, 238]) { x.fillStyle = '#39464f'; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); }   // tampo com ventoinha
    for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, '#5c5348'); g.addColorStop(0.5, '#a1937f'); g.addColorStop(1, '#5c5348'); x.fillStyle = g; x.fillRect(i * 16, 256, 16, 256); } for (let i = 0; i < 3; i++) { x.fillStyle = '#3a3a3e'; x.fillRect(12 + i * 82, 290, 68, 72); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { x.fillStyle = r() < 0.2 ? '#6a8494' : '#ffe9b0'; x.fillRect(16 + i * 82 + a * 21, 294 + b * 22, 18, 19); } } cenDrip(x, 0, 360, 256, 150, r, 16, 'rgba(110,56,22,.5)');   // parede do galpao com vidracas
    cenCrate(x, 256, 256, 256, r, [212, 160, 96], [160, 108, 56], 1);
  } else if (m === 1) {
    box(0, 0, '#c9a262', ['rgba(255,235,180,.2)', 'rgba(90,60,20,.2)'], 14, 20, 60); for (let i = 0; i < 900; i++) { const a = r() * 256, b = r() * 256; x.strokeStyle = r() < 0.5 ? 'rgba(90,60,20,.45)' : 'rgba(255,232,170,.5)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(a, b); x.lineTo(clamp(a + (r() - 0.5) * 12, 0, 256), Math.min(256, b + 14 + r() * 18)); x.stroke(); }   // palha do quiosque
    planks(x, 256, 0, 256, 256, r, 6, [226, 200, 158], false, true);
    for (let i = 0; i < 8; i++) { x.fillStyle = ['#ff6b5a', '#fff3dc', '#28b8b0', '#fff3dc'][i & 3]; x.fillRect(0, 256 + i * 32, 256, 32); } for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(r() * 256, 256 + r() * 256, 5, 1.5); }   // canga listrada
    planks(x, 256, 256, 256, 256, r, 5, [60, 150, 190], false, false); x.fillStyle = '#fff3dc'; x.fillRect(256, 330, 256, 26); x.fillStyle = '#e8503a'; x.fillRect(256, 356, 256, 12); cenDrip(x, 256, 256, 256, 256, r, 12, 'rgba(230,220,190,.4)');   // casco de barco pintado
  } else if (m === 3) {
    box(0, 0, '#dcae78', ['rgba(255,238,200,.25)', 'rgba(130,76,34,.18)'], 16, 26, 80); x.fillStyle = '#4a2a18'; rr(x, 98, 104, 62, 152, 28); x.fill(); x.fillStyle = '#7a4c28'; x.fillRect(104, 140, 50, 116); for (let i = 1; i < 4; i++) { x.fillStyle = 'rgba(30,14,6,.6)'; x.fillRect(104 + i * 12.5, 140, 2, 116); } for (const a of [22, 190]) { x.fillStyle = '#3a2014'; x.fillRect(a, 100, 44, 52); x.fillStyle = '#2fa39a'; x.fillRect(a - 8, 100, 10, 52); x.fillRect(a + 42, 100, 10, 52); } for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(70,34,12,.5)'; x.beginPath(); x.arc(24 + i * 42, 34, 10, 0, 7); x.fill(); x.fillStyle = '#8a5a32'; x.beginPath(); x.arc(22 + i * 42, 31, 9, 0, 7); x.fill(); } cenEdge(x, 0, 0, 256, 256, r, 10, 'rgba(160,100,54,.6)', 12); for (let i = 0; i < 4; i++) crack(x, r, r() * 256, r() * 256, 6, 13, 'rgba(90,50,20,.5)', 1.8);   // casa de adobe
    box(256, 0, '#e2ba84', ['rgba(255,240,205,.3)', 'rgba(130,76,34,.2)'], 16, 26, 80); x.strokeStyle = '#c4925a'; x.lineWidth = 20; x.strokeRect(266, 10, 236, 236); x.strokeStyle = 'rgba(80,40,14,.4)'; x.lineWidth = 6; x.strokeRect(279, 23, 210, 210); for (let i = 0; i < 3; i++) crack(x, r, 290 + r() * 180, 40 + r() * 170, 6, 14, 'rgba(90,50,20,.45)', 2);   // telhado plano
    for (let i = 0; i < 8; i++) { x.fillStyle = i & 1 ? '#f2dcae' : ['#c23c2e', '#2a8f8a'][(i >> 1) & 1]; x.fillRect(i * 32, 256, 32, 256); } blotch(x, 256, 256, r, 10, ['rgba(120,70,30,.2)'], 20, 60, 0, 256);   // toldo de feira
    planks(x, 256, 256, 256, 256, r, 6, [156, 108, 64], false, true);
  } else if (m === 5) {   // Estadio: concreto da arquibancada | placas de propaganda inventadas | placar aceso | cadeiras
    box(0, 0, '#5a6680', ['rgba(255,255,255,.06)', 'rgba(8,14,36,.25)'], 14, 30, 90); x.fillStyle = 'rgba(20,30,60,.35)'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, 256, 3); cenDrip(x, 0, 0, 256, 256, r, 9, 'rgba(30,40,70,.3)');
    [['#1c2a4a', '#ffffff', 'BOOM ARENA'], ['#1c2a4a', '#ffd88a', 'GOOOL!'], ['#1c2a4a', '#ffffff', 'BOLA PRA FRENTE'], ['#1c2a4a', '#ffd88a', 'VAI, TIME!']].forEach((q, i) => { lit(256, i * 64, 256, 64, q[0], 0.4); x.fillStyle = y.fillStyle = q[1]; for (const c2 of [x, y]) { c2.font = '900 ' + (q[2].length > 12 ? 24 : 34) + 'px sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(q[2], 384, i * 64 + 33); } x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(256, i * 64 + 60, 256, 4); });
    box(0, 256, '#0d1220', ['rgba(80,110,180,.15)'], 6, 40, 90); x.strokeStyle = '#6a7690'; x.lineWidth = 10; x.strokeRect(5, 261, 246, 246); for (const c2 of [x, y]) { c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillStyle = '#ffd23a'; c2.font = '900 92px sans-serif'; c2.fillText('2', 62, 400); c2.fillText('2', 194, 400); c2.fillStyle = '#ffffff'; c2.font = '900 46px sans-serif'; c2.fillText('x', 128, 400); c2.font = '900 26px sans-serif'; c2.fillText('CASA', 62, 318); c2.fillText('VISITA', 190, 318); c2.fillStyle = '#ff4a3a'; c2.font = '900 30px sans-serif'; c2.fillText("45'", 128, 472); }
    box(256, 256, '#7f8aa0', ['rgba(255,255,255,.1)', 'rgba(10,20,50,.2)'], 8, 30, 80); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(10,16,40,.4)'; rr(x, 261 + i * 32, 268 + j * 64, 25, 40, 6); x.fill(); x.fillStyle = (i + j) & 1 ? '#2a56b8' : '#e9edf4'; rr(x, 259 + i * 32, 264 + j * 64, 25, 38, 6); x.fill(); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(262 + i * 32, 266 + j * 64, 19, 4); }
  } else {   // Supermercado: prateleira | geladeira acesa | mercadoria vista de cima | placas de secao
    cenShelf(x, 0, 0, 256, 256, r, 4, '#cbd4dc');
    box(256, 0, '#dfe8ee', ['rgba(255,255,255,.2)'], 4, 40, 90); for (let i = 0; i < 2; i++) { const a = 266 + i * 122; lit(a, 26, 114, 206, '#dff6ff', 0.5); x.save(); x.beginPath(); x.rect(a, 26, 114, 206); x.clip(); for (let j = 0; j < 4; j++) { const b = 26 + (j + 1) * 51; for (let k = 0; k < 7; k++) { const c0 = CEN_GOODS[(j * 3 + i * 2 + (k >> 1)) % 10]; x.fillStyle = c0; rr(x, a + 5 + k * 15.4, b - 36, 12, 32, 4); x.fill(); x.fillRect(a + 8.5 + k * 15.4, b - 44, 5, 10); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(a + 5 + k * 15.4, b - 25, 12, 10); } x.fillStyle = '#9fb0bc'; x.fillRect(a, b - 4, 114, 4); } x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.moveTo(a + 10, 232); x.lineTo(a + 60, 26); x.lineTo(a + 84, 26); x.lineTo(a + 34, 232); x.fill(); x.restore(); x.strokeStyle = '#55626e'; x.lineWidth = 6; x.strokeRect(a, 26, 114, 206); x.fillStyle = '#2a343e'; x.fillRect(i ? a + 6 : a + 102, 110, 6, 50); } lit(256, 0, 256, 18, '#bfeaff', 0.8);
    cenTopGoods(x, 0, 256, 256, r);
    [['#3f5f54', '#f6efdc', 'MERCEARIA'], ['#3f5f54', '#f6efdc', 'FRUTAS'], ['#3f5f54', '#f6efdc', 'PADARIA'], ['#3f5f54', '#f6efdc', 'CAIXAS']].forEach((q, i) => { lit(256, 256 + i * 64, 256, 64, q[0], 0.35); for (const c2 of [x, y]) { c2.fillStyle = q[1]; c2.font = '800 36px sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(q[2], 384, 256 + i * 64 + 34); } });
  }
  return [c, e];
}

// ---------- frente dos mapas: o que aparece embaixo da arena, ao lado dos controles, e o chão que escurece até o preto ----------
function cenTint(c, col, mode = 'multiply') { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = mode; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; return c; }
function cenFlat(gb, w, d, x, z, o, y = 0.012, ry = 0) { gb.add(new THREE.PlaneGeometry(w, d), TM(x, y, z, -Math.PI / 2, 0, ry), o); }
function cenDisc(gb, q, x, z, o, y = 0.014, n = 28) { gb.add(new THREE.CircleGeometry(q, n), TM(x, y, z, -Math.PI / 2), o); }
function cenFade(root, tr) {
  const c = cv(4, 128), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(11,12,16,0)'); g.addColorStop(0.5, 'rgba(11,12,16,.5)'); g.addColorStop(1, 'rgba(11,12,16,.96)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); const t = ctex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; tr.push(t);
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }), p = new THREE.PlaneGeometry(150, 14), o = new THREE.Mesh(p, m); tr.push(m); tr.push(p); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.03, 16.5); o.renderOrder = -1; root.add(o);
  const p2 = new THREE.PlaneGeometry(150, 60), m2 = new THREE.MeshBasicMaterial({ color: 0x0b0c10, transparent: true, opacity: 0.96, depthWrite: false, fog: false, toneMapped: false }), o2 = new THREE.Mesh(p2, m2); tr.push(m2); tr.push(p2); o2.rotation.x = -Math.PI / 2; o2.position.set(0, 0.03, 53.5); o2.renderOrder = -1; root.add(o2);
}
function cenSouth(m, pv, px, pa, r, sh, boat) {
  const wh = { c: 0xe6e2d6, c2: 0xffffff };
  if (m === 0) {   // esteira comprida com caixas, tanques e pilhas
    const yl = { c: 0xd9a800, c2: 0xffdb4a }, dk = { c: 0x2f343c, c2: 0x59616c }; cenBox(pv, 15, 0.5, 1.5, 0, 0.12, 12.3, { c: 0x3c434d, c2: 0x6c7682 }); cenBox(pv, 15.1, 0.06, 1.2, 0, 0.62, 12.3, { c: 0x17191e }); for (const e of [-0.68, 0.68]) cenBox(pv, 15.2, 0.16, 0.12, 0, 0.6, 12.3 + e, yl);
    for (let k = -7; k <= 7; k++) { cenBox(pv, 0.05, 0.02, 1.16, k, 0.68, 12.3, { c: 0x3a3f48 }); if (k % 2 === 0) cenBox(pv, 0.16, 0.62, 1.6, k, 0, 12.3, dk); } for (const k of [-6.2, -4.1, -1.6, 0.9, 3.0, 5.6]) px.add(new THREE.BoxGeometry(0.95, 0.85, 0.95), TM(k, 1.12, 12.3, 0, (r() - 0.5) * 0.3), { uv: CEN_D, c: [0xffffff, 0xffe0b0, 0xc8e4ff][(r() * 3) | 0] }); sh(0, 12.3, 15, 1.4, 0, 0.7);
    for (const q of [[-5.6, 15.6, 1.15, 0xb3261e, 0xf05440], [5.4, 15.9, 1.15, 0x1f5fbf, 0x5f9ff0], [2.6, 16.6, 0.8, 0x2c8a4a, 0x62cf86]]) { cenCyl(pv, q[2], q[2], 1.7, q[0], 0, q[1], { c: 0x9aa8b4, c2: 0xf2f6f8 }, 20); cenCyl(pv, q[2] + 0.03, q[2] + 0.03, 0.42, q[0], 0.75, q[1], { c: q[3], c2: q[4] }, 20); pv.add(new THREE.SphereGeometry(q[2], 20, 6, 0, 6.3, 0, 1.57), TM(q[0], 1.7, q[1], 0, 0, 0, 1, 0.4, 1), { c: 0xd8e0e6, c2: 0xffffff }); cenCyl(pv, 0.2, 0.2, 0.2, q[0], 2.08, q[1], yl, 10); }
    for (const q of [[-1.9, 15.4, 0], [-0.8, 15.6, 0], [-1.3, 15.5, 1]]) px.add(new THREE.BoxGeometry(1, 1, 1), TM(q[0], 0.5 + q[2], q[1], 0, 0.15 - q[2] * 0.3), { uv: CEN_D });
  } else if (m === 1) {   // barco na areia, castelo com bandeiras e guarda-sóis grandes
    boat(-4.7, 13.2, 0.5, 1.5); for (const s of [[5.6, 14.6, 3.4, 0.24], [-7.2, 16.2, 3.6, 0.28], [1.4, 18.2, 3.2, 0.22]]) palm(pv, pa, r, s[0], s[1], s[2], s[3]);
    const X = 0.9, Z = 12.2, sd = { c: 0xc9964e, c2: 0xf6d596 }; cenBox(pv, 1.9, 0.5, 1.9, X, 0, Z, sd); cenBox(pv, 1.1, 0.95, 1.1, X, 0, Z, sd); for (const a of [-0.95, 0.95]) for (const b of [-0.95, 0.95]) { cenCyl(pv, 0.36, 0.3, 0.95, X + a, 0, Z + b, sd, 12); pv.add(new THREE.ConeGeometry(0.36, 0.42, 12), TM(X + a, 1.16, Z + b), { c: 0xd8433a, c2: 0xff8a6a }); } cenCyl(pv, 0.03, 0.03, 0.9, X, 0.95, Z, wh, 5); pv.add(new THREE.BoxGeometry(0.5, 0.28, 0.03), TM(X + 0.26, 1.68, Z), { c: 0x26c6da }); sh(X, Z, 2.2, 2.2, 0, 0.5);
    for (const s of [[4.9, 11.4, 0xe53935], [-1.9, 15.9, 0x1e88e5]]) { cenCyl(pv, 0.05, 0.045, 1.9, s[0], 0, s[1], wh, 6); fan(pv, s[0], 1.7, s[1], 1.6, 0.55, 16, s[2], 0xffffff); cenFlat(pv, 0.95, 1.9, s[0] - 1.5, s[1] + 0.7, { c: s[2] }, 0.02, 0.3); cenFlat(pv, 0.3, 1.9, s[0] - 1.5, s[1] + 0.7, { c: 0xffffff }, 0.024, 0.3); sh(s[0], s[1], 2.2, 2.2, 0, 0.42); }
    pv.add(new THREE.SphereGeometry(0.42, 16, 10), TM(3.2, 0.42, 13.4, 0.5, 0.4), { c: 0xffca28, c2: 0xffffff }); cenDisc(pv, 0.2, 2.7, 10.2, { c: 0xff7043 }, 0.03, 5);
  } else if (m === 3) {   // tendas coloridas em volta do oásis
    const tent = (x, z, q, c, c2) => { cenCyl(pv, q, q * 0.96, 0.95, x, 0, z, { c: 0xf0e4c8, c2: 0xfffaf0 }, 14); for (let k = 0; k < 7; k++) pv.add(new THREE.CylinderGeometry(q * 0.965, q * 1.005, 0.95, 3, 1, true, k * 0.898, 0.449), TM(x, 0.475, z), { c, two: 1 }); fan(pv, x, 0.93, z, q * 1.16, q * 0.95, 14, c, c2); pv.add(new THREE.SphereGeometry(0.11, 8, 6), TM(x, 0.93 + q * 0.95, z), { c: 0xffd23d }); cenBox(pv, 0.62, 0.72, 0.1, x, 0, z + q * 0.95, { c: 0x4a2a1a }); sh(x, z, q * 1.9, q * 1.9, 0, 0.6); };
    tent(-4.8, 11.9, 1.55, 0xc4362a, 0xfff0d0); tent(4.9, 12.7, 1.7, 0x16808c, 0xfff0d0); tent(-6.2, 16.2, 1.5, 0xd98a1c, 0xfff0d0);
    cenDisc(pv, 2.35, 0.3, 14.9, { c: 0x7d9a45 }, 0.013); cenDisc(pv, 1.95, 0.3, 14.9, { c: 0x6b4a26 }, 0.016); cenDisc(pv, 1.8, 0.3, 14.9, { c: 0x27a0b4 }, 0.019); cenDisc(pv, 1.2, 0.2, 14.8, { c: 0x14788f }, 0.022); for (const s of [[-1.9, 13.6, 2.6, 0.3], [2.5, 16.0, 3.0, 0.25], [-1.6, 16.6, 2.4, 0.3]]) palm(pv, pa, r, s[0], s[1], s[2], s[3]); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; tuft(pa, r, 0.3 + Math.cos(a) * 2.15, 14.9 + Math.sin(a) * 2.1, 0.6 + r() * 0.3, 0x74b04a, FOL.tuft); }
    for (const q of [[-1.6, 11.0, 0xc4362a, 0.2], [2.0, 11.3, 0x16808c, -0.15]]) { cenFlat(pv, 1.9, 1.1, q[0], q[1], { c: q[2] }, 0.02, q[3]); cenFlat(pv, 1.6, 0.8, q[0], q[1], { c: 0xf2d9a0 }, 0.024, q[3]); cenFlat(pv, 1.2, 0.45, q[0], q[1], { c: q[2] }, 0.028, q[3]); } for (const q of [[-0.5, 11.5, 0.3], [0.5, 10.9, 0.24], [3.4, 10.7, 0.28]]) { pv.add(new THREE.SphereGeometry(q[2], 12, 8), TM(q[0], q[2] * 0.9, q[1], 0, 0, 0, 1, 1.05, 1), { c: 0xb8562e, c2: 0xe0804a }); cenCyl(pv, q[2] * 0.4, q[2] * 0.55, 0.16, q[0], q[2] * 1.75, q[1], { c: 0x8a3a1c }, 10); }
  } else if (m === 5) {   // gramado do aquecimento com bolas gigantes, cones e a taça
    for (let k = 0; k < 9; k++) cenFlat(pv, 24, 1.4, 0, 11.5 + k * 1.4, { c: k & 1 ? 0x3f7f45 : 0x346e3b }, 0.012); const ln = { c: 0xe8f2ea }; for (const e of [10.85]) cenFlat(pv, 24, 0.1, 0, e, ln, 0.02); pv.add(new THREE.RingGeometry(2.3, 2.42, 40), TM(0, 0.021, 14.6, -Math.PI / 2), ln); cenFlat(pv, 0.1, 13, 0, 17.3, ln, 0.02);
    const ball = (x, z, q) => { pv.add(new THREE.SphereGeometry(q, 20, 14), TM(x, q, z), { c: 0xdfe4ea, c2: 0xffffff }); const P = [[0, 1, 0]]; for (let k = 0; k < 5; k++) { const a = k * 1.257; P.push([Math.cos(a) * 0.894, 0.447, Math.sin(a) * 0.894]); P.push([Math.cos(a + 0.628) * 0.894, -0.447, Math.sin(a + 0.628) * 0.894]); } for (const v of P) { const n = new THREE.Vector3(...v), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)); pv.add(new THREE.CylinderGeometry(q * 0.36, q * 0.42, q * 0.08, 5), TM(x + n.x * q * 0.93, q + n.y * q * 0.93, z + n.z * q * 0.93, e.x, e.y, e.z), { c: 0x1c2028 }); } }; ball(-4.6, 13.4, 1.05); ball(-2.6, 11.9, 0.5); ball(6.4, 16.2, 0.7);
    { const X = 4.2, Z = 13.2, au = { c: 0xc98a14, c2: 0xffe27a }; cenBox(pv, 1.5, 0.55, 1.5, X, 0, Z, { c: 0x20242e, c2: 0x4a5264 }); cenBox(pv, 1.1, 0.35, 1.1, X, 0.55, Z, { c: 0x2c3240, c2: 0x5c6680 }); cenCyl(pv, 0.42, 0.14, 0.4, X, 0.9, Z, au, 14); cenCyl(pv, 0.12, 0.12, 0.3, X, 1.3, Z, au, 10); pv.add(new THREE.LatheGeometry([[0.1, 0], [0.42, 0.2], [0.58, 0.55], [0.62, 0.95]].map(q => new THREE.Vector2(q[0], q[1])), 18), TM(X, 1.6, Z), Object.assign({ two: 1 }, au)); for (const e of [-1, 1]) pv.add(new THREE.TorusGeometry(0.27, 0.06, 6, 14), TM(X + e * 0.72, 2.15, Z), au); cenDisc(pv, 0.58, X, Z, { c: 0xffd75a }, 2.42, 18); }
    for (const q of [[-1.4, 13.2], [0, 12.6], [1.4, 13.2], [-6.6, 11.4], [2.2, 16.4], [-3, 16.8]]) { pv.add(new THREE.ConeGeometry(0.24, 0.55, 12), TM(q[0], 0.3, q[1]), { c: 0xff7a1a, c2: 0xffa04a }); cenBox(pv, 0.5, 0.06, 0.5, q[0], 0, q[1], { c: 0xff7a1a }); }
  } else if (m === 6) {   // entrada da loja: gôndolas baixas, tapete, plantas e a pilha da promoção
    const gr = { c: 0x4c6a62, c2: 0x6c8c82 }; cenFlat(pv, 5.2, 9, 0, 16.5, { c: 0x3f6d60 }, 0.014); for (const e of [-2.35, 2.35]) cenFlat(pv, 0.14, 9, e, 16.5, { c: 0xe8c86a }, 0.018);
    for (const q of [[-5.5, 12.9], [5.5, 12.9], [-5.5, 15.9], [5.5, 15.9]]) { for (let k = 0; k < 2; k++) px.add(new THREE.BoxGeometry(2.0, 1.15, 1.1), TM(q[0] - 1 + k * 2, 0.68, q[1]), { uv: CEN_A, top: CEN_C }); cenBox(pv, 4.12, 0.16, 1.22, q[0], 0, q[1], { c: 0x3a424c, c2: 0x78828e }); for (const e of [-2.04, 2.04]) cenBox(pv, 0.1, 1.36, 1.2, q[0] + e, 0, q[1], gr); }
    for (let y = 0; y < 5; y++) for (let k = 0; k < 5 - y; k++) for (let j = 0; j < (y < 3 ? 2 : 1); j++) cenCyl(pv, 0.2, 0.2, 0.42, (k - (4 - y) / 2) * 0.44, y * 0.43, 12.4 + j * 0.42, (k + y) & 1 ? { c: 0xc8372c, c2: 0xf47a62 } : { c: 0xe0a024, c2: 0xffd76a }, 12);
    for (const q of [[-2.0, 11.4], [2.0, 11.4], [-2.0, 14.6], [2.0, 14.6]]) { cenBox(pv, 0.7, 0.55, 0.7, q[0], 0, q[1], { c: 0x9a6a3c, c2: 0xd0a06a }); for (let k = 0; k < 3; k++) pv.add(blobGeo(r, 1, 0.12), TM(q[0] + (k - 1) * 0.18, 0.82 + (k & 1) * 0.24, q[1] + (k - 1) * 0.08, 0, k, 0, 0.36), { c: 0x2f7a42, c2: 0x7cc46a }); sh(q[0], q[1], 0.7, 0.7); }
    sh(-5.5, 12.9, 4.1, 1.1, 0, 0.6); sh(5.5, 12.9, 4.1, 1.1, 0, 0.6);
  } else if (m === 7) {   // avenida da frente: ônibus, carros, faixa de pedestre e árvores
    cenFlat(pv, 34, 3.8, 0, 17.8, { c: 0x2a2e3a }, 0.012); for (let k = -8; k <= 8; k++) cenFlat(pv, 1, 0.1, k * 1.7, 17.8, { c: 0xf0cc3c }, 0.018); for (let k = 0; k < 7; k++) cenFlat(pv, 0.28, 3.4, -0.9 + k * 0.5, 17.8, { c: 0xe4e6ea }, 0.02);
    { const X = -4.6, Z = 17.0; pv.add(new RoundedBoxGeometry(4.6, 1.5, 1.3, 2, 0.16), TM(X, 0.98, Z), { c: 0xe8a818, c2: 0xffd75a }); cenBox(pv, 4.2, 0.5, 1.34, X, 1.02, Z, { c: 0x18202e, c2: 0x4f74a0 }); for (let k = 0; k < 6; k++) cenBox(pv, 0.09, 0.54, 1.38, X - 2 + k * 0.8, 1.0, Z, { c: 0xe8a818 }); cenBox(pv, 4.62, 0.12, 1.34, X, 0.52, Z, { c: 0xc4362a }); for (const e of [-1.5, 1.5]) for (const f of [-0.6, 0.6]) pv.add(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14), TM(X + e, 0.32, Z + f, Math.PI / 2), { c: 0x14161c }); cenBox(pv, 0.06, 0.16, 0.9, X + 2.3, 0.62, Z, { c: 0xfff2b0 }); }
    for (const s of [[4.2, 17.0, 0xd8392e, 0], [7.2, 18.7, 0x2f7fd6, Math.PI], [3.4, 18.7, 0xe9e4d8, Math.PI]]) { pv.add(cenCarBody(), TM(s[0], 0, s[1], 0, s[3], 0, 1.05), { c: s[2], c2: s[2] }); pv.add(cenCarGlass(), TM(s[0], 0, s[1], 0, s[3], 0, 1.05), { c: 0x141c2c, c2: 0x5f7ea6 }); }
  }
}
function buildScenery(m, C, tr, r) {
  const root = C.root = new THREE.Group(), gw = new GB(), pv = new GB(), pa = new GB(), gc = new GB(), px = new GB(), ao = []; let paint = () => { };
  const gmat = mkMat(tr, { c: texGround(m), rep: m === 6 ? [75, 75] : [38, 38], rough: 0.95, nk: 1.2 }), gp = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), gmat); tr.push(gp.geometry); gp.rotation.x = -Math.PI / 2; gp.position.y = -0.03; gp.receiveShadow = true; root.add(gp);
  const rim = (n, fn, d0 = 7.9, d1 = 12.5) => { for (let i = 0; i < n; i++) { const s = (r() * 4) | 0, t = r() * 2 - 1, d = d0 + r() * (d1 - d0); let x, z; if (s === 0) { x = t * (d + 1); z = -d + 1; } else if (s === 1) { x = t * (d + 1); z = d - 1; } else { x = (s === 2 ? -1 : 1) * d; z = t * d * 0.9; if ((LANES[m] || []).some(l => Math.abs(z - wz(l.y)) < 1.1)) continue; } fn(x, z, i); } };
  const dynM = mkMat(tr, { vc: true, rough: 0.6 }), W1 = { c: 0xffffff }, sh = (x, z, w, d, ry, k) => ao.push([x, z, w, d, ry, k]);
  if (m === 0) {          // FABRICA: galpao com esteiras de caixas, bracos de robo soldando, prensas, tanques e chamines
    cenRing(gw, gc, m, 0.9, 0.72, 0.4, 0.1, 0.1);
    const steel = { c: 0x7d8894, c2: 0xc2ccd6 }, dk = { c: 0x2f343c, c2: 0x59616c }, yl = { c: 0xd9a800, c2: 0xffdb4a }, rd = { c: 0xb3261e, c2: 0xf05440 }, tank = { c: 0x9aa8b4, c2: 0xf2f6f8 };
    const mach = (x, z, w, h, d, ry = 0) => { px.add(new THREE.BoxGeometry(w, h, d), TM(x, h / 2, z, 0, ry), { uv: CEN_A, top: CEN_B }); cenBox(pv, w * 1.06, 0.14, d * 1.06, x, 0, z, dk, ry); sh(x, z, w, d, ry, 0.7); };
    px.add(new THREE.BoxGeometry(36, 7, 1), TM(0, 3.5, -14), { uv: [0.004, 0.004, 0.496, 0.496], c: 0xd8c8b8 }); for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) px.add(new THREE.BoxGeometry(1, 6, 7.4), TM(sx * 17.5, 3, -10 + k * 7.4), { uv: CEN_C, c: 0xd0c0b0 });
    for (let i = -3; i <= 3; i++) cenBox(pv, 0.4, 7.4, 0.5, i * 4.8, 0, -13.4, yl);
    mach(-12.6, -7.6, 2.4, 2.0, 2.2); mach(-5.4, -9.4, 3.4, 2.2, 1.8); mach(0.4, -9.7, 2.6, 2.9, 1.8); mach(5.8, -9.4, 3.2, 1.9, 1.8); mach(12.6, -7.4, 2.4, 2.2, 2.2); mach(-13.4, -2.4, 1.8, 1.8, 3.0); mach(13.4, -2.4, 1.8, 2.0, 3.0); mach(-12.8, 6.6, 2.2, 1.7, 2.0); mach(12.8, 7.2, 2.2, 1.9, 2.0);
    // porta-paletes dos dois lados, com vao por onde a empilhadeira passa
    for (const sx of [-1, 1]) for (const s of [[-6.6, -0.5], [2.6, 7.2]]) { const X = sx * 10.7, l = s[1] - s[0], z = (s[0] + s[1]) / 2, n = Math.round(l / 1.15); for (const e of [-0.55, 0.55]) for (let k = 0; k <= 2; k++) cenBox(pv, 0.1, 2.3, 0.1, X + e, 0, s[0] + k * l / 2, { c: 0x1f55b0, c2: 0x4a86e0 }); for (const y of [0.14, 1.2]) { for (const e of [-0.55, 0.55]) cenBox(pv, 0.08, 0.12, l, X + e, y, z, { c: 0xe86a14, c2: 0xff9a3c }); cenBox(pv, 1.1, 0.05, l, X, y + 0.1, z, { c: 0x8a6a44, c2: 0xc09a68 }); for (let k = 0; k < n; k++) if (r() < 0.86) { const h = 0.5 + r() * 0.3; px.add(new THREE.BoxGeometry(0.86, h, 0.86), TM(X, y + 0.15 + h / 2, s[0] + (k + 0.5) * l / n, 0, (r() - 0.5) * 0.2), { uv: CEN_D, c: [0xffffff, 0xffe0b0, 0xc8e4ff][(r() * 3) | 0] }); } } sh(X, z, 1.3, l, 0, 0.75); }
    for (const q of [[-8.9, -8.4, 0.72, 2.4], [8.9, -8.4, 0.72, 2.6], [-9, 8.2, 0.66, 1.5], [9, 8.4, 0.7, 1.6], [3.2, -8.3, 0.5, 1.7]]) { cenCyl(pv, q[2], q[2], q[3], q[0], 0, q[1], tank, 16); pv.add(new THREE.SphereGeometry(q[2], 16, 5, 0, 6.3, 0, 1.57), TM(q[0], q[3], q[1], 0, 0, 0, 1, 0.5, 1), { c: 0xd8e0e6, c2: 0xffffff }); for (const y of [0.3, q[3] * 0.62]) pv.add(new THREE.TorusGeometry(q[2] + 0.02, 0.05, 5, 16), TM(q[0], y, q[1], Math.PI / 2), rd); cenCyl(pv, 0.13, 0.13, 0.16, q[0], q[3] + q[2] * 0.48, q[1], rd, 8); sh(q[0], q[1], q[2] * 1.7, q[2] * 1.7); }
    for (const z of [-7.7, 7.6]) { pv.add(new THREE.CylinderGeometry(0.13, 0.13, 16.4, 10), TM(0, 0.62, z, 0, 0, Math.PI / 2), z < 0 ? { c: 0xd8641e } : { c: 0x2f8fb4 }); for (let i = -3; i <= 3; i++) { pv.add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), TM(i * 2.5, 0.62, z, 0, 0, Math.PI / 2), steel); cenBox(pv, 0.12, 0.6, 0.12, i * 2.5, 0, z, dk); } sh(0, z, 16.4, 0.2, 0, 0.5); }
    for (const q of [[-8.4, 5.2, 0], [-8.5, 4.5, 1], [8.4, -5.0, 1], [8.5, -4.3, 0], [8.35, 5.6, 0], [-8.4, -4.8, 2]]) { const o = [{ c: 0x1f5fbf, c2: 0x5f9ff0 }, rd, { c: 0x2c8a4a, c2: 0x62cf86 }][q[2]]; cenCyl(pv, 0.3, 0.3, 0.8, q[0], 0, q[1], o, 14); pv.add(new THREE.CircleGeometry(0.27, 14), TM(q[0], 0.805, q[1], -Math.PI / 2), { c: 0x3a3f48 }); for (const y of [0.05, 0.4, 0.78]) pv.add(new THREE.TorusGeometry(0.305, 0.025, 4, 14), TM(q[0], y, q[1], Math.PI / 2), o); sh(q[0], q[1], 0.5, 0.5); }
    for (const q of [[-8.5, 2.7, 0.1], [8.5, 3.0, -0.15], [-4.4, 8.9, 0.2], [4.8, 9.1, -0.1], [5.9, 9.2, 0.1]]) { px.add(new THREE.BoxGeometry(0.8, 0.8, 0.8), TM(q[0], 0.52, q[1], 0, q[2]), { uv: CEN_D }); for (const e of [-0.35, 0, 0.35]) pv.add(new THREE.BoxGeometry(0.12, 0.1, 0.95), TM(q[0] + e, 0.05, q[1], 0, q[2]), { c: 0xb08850 }); sh(q[0], q[1], 0.8, 0.8, q[2]); }
    const chim = [[-5.4, -10.6, 6.4], [6, -10.6, 7.2]]; for (const q of chim) { cenCyl(pv, 0.6, 0.42, q[2], q[0], 0, q[1], { c: 0x8a4232, c2: 0xc9745a }, 14); for (const y of [0.55, 0.8, 0.99]) pv.add(new THREE.TorusGeometry(0.47, 0.07, 5, 14), TM(q[0], q[2] * y, q[1], Math.PI / 2), { c: 0xf2efe6 }); }
    const gm = new THREE.MeshStandardMaterial({ color: 0xd9a03c, roughness: 0.4, metalness: 0.6, vertexColors: true }), gears = []; tr.push(gm); for (const q of [[-5.9, 1.25, -8.45, 0.62, 1], [-4.75, 1.62, -8.45, 0.46, -1.3], [0.4, 2.0, -8.75, 0.6, 1], [6.2, 1.1, -8.45, 0.6, -1]]) { const g = cenGear(q[3]), o = new THREE.Mesh(g, gm); tr.push(g); o.rotation.x = Math.PI / 2; o.position.set(q[0], q[1], q[2]); o.userData.dyn = 1; root.add(o); gears.push([o, q[4]]); }
    const lamps = [[-7.9, -7.0], [7.9, -7.0], [-7.9, 7.0], [7.9, 7.0]]; for (const q of lamps) { cenCyl(pv, 0.06, 0.05, 1.4, q[0], 0, q[1], yl, 6); cenCyl(pv, 0.13, 0.11, 0.2, q[0], 1.4, q[1], { c: 0xff7a1a }, 8); sh(q[0], q[1], 0.2, 0.2); }
    // bracos de robo: base fixa, braco e antebraco que se dobram ate a bancada
    const arms = []; for (const q of [[-8.7, -1.6, -1], [8.7, -1.9, 1]]) {
      cenCyl(pv, 0.42, 0.34, 0.34, q[0], 0, q[1], dk, 14); sh(q[0], q[1], 0.75, 0.75); const a = new GB(), b = new GB(), oc = { c: 0xf07818, c2: 0xffa040 };
      a.add(new THREE.CylinderGeometry(0.27, 0.3, 0.34, 12), TM(0, 0.17, 0), oc); a.add(new THREE.BoxGeometry(0.24, 1.0, 0.26), TM(0.14, 0.72, 0, 0, 0, -0.28), oc); a.add(new THREE.CylinderGeometry(0.19, 0.19, 0.36, 12), TM(0.28, 1.2, 0, Math.PI / 2), { c: 0x34383f });
      b.add(new THREE.BoxGeometry(1.05, 0.2, 0.2), TM(0.5, 0, 0), oc); b.add(new THREE.CylinderGeometry(0.06, 0.09, 0.4, 8), TM(1.02, -0.18, 0), { c: 0x9aa4b0 }); b.add(new THREE.BoxGeometry(0.2, 0.2, 0.26), TM(1.02, 0, 0), { c: 0x34383f });
      const A = cenDyn(root, tr, a, dynM), B = cenDyn(root, tr, b, dynM); root.remove(B); A.add(B); A.position.set(q[0], 0.34, q[1]); B.position.set(0.28, 1.2, 0); arms.push([A, B, q[2]]);
    }
    paint = x => {
      x.fillStyle = '#84878c'; x.fillRect(-17, -14, 34, 28); for (let i = 0; i < 60; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 1 + r() * 3, r() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(30,28,30,.14)');
      x.fillStyle = 'rgba(20,20,26,.35)'; for (let i = -17; i <= 17; i += 2) x.fillRect(i, -14, 0.05, 28); for (let i = -14; i <= 14; i += 2) x.fillRect(-17, i, 34, 0.05); x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = -17; i <= 17; i += 2) x.fillRect(i + 0.05, -14, 0.03, 28);
      x.fillStyle = '#5c7f6a'; for (const q of [[-9.3, -8.1, 18.6, 1.05], [-9.3, 7.05, 18.6, 1.05], [-9.3, -8.1, 1.7, 16.2], [7.6, -8.1, 1.7, 16.2]]) x.fillRect(...q); x.fillStyle = '#f0c62a'; for (const q of [[-9.36, -8.16, 18.72, 0.1], [-9.36, 8.08, 18.72, 0.1], [-9.36, -8.16, 0.1, 16.3], [9.26, -8.16, 0.1, 16.3]]) x.fillRect(...q);   // passarela verde com linha amarela
      for (const q of [[-14.6, -9.2, 4, 3.2], [10.6, -9, 4, 3.2], [-14.7, -4.4, 2.6, 4], [12.1, -4.4, 2.6, 4], [-7.6, -10.6, 4.4, 2.3], [-1.4, -11, 3.6, 2.4], [3.7, -10.6, 4.2, 2.3]]) cenZebra(x, q[0], q[1], q[2], q[3], 0.3, 'rgba(240,198,42,.75)', 'rgba(35,36,42,.75)');
      { const gz = wz(LANE[0]); x.fillStyle = 'rgba(38,41,48,.6)'; for (const s of [-17, 7]) x.fillRect(s, gz - 0.62, 10, 1.24); x.fillStyle = '#f0c62a'; for (const s of [-17, 7]) for (const e of [-0.7, 0.62]) x.fillRect(s, gz + e, 10, 0.08); }   // corredor da empilhadeira
      for (let i = 0; i < 26; i++) { const a = r() * 32 - 16, b = r() * 26 - 13; cenBlob(x, a, b, 0.4 + r() * 0.9, 'rgba(20,16,12,.55)', 0.7); } for (let i = 0; i < 7; i++) { const a = (r() < 0.5 ? -1 : 1) * (7.9 + r() * 1.2), b = r() * 14 - 7; x.strokeStyle = 'rgba(20,20,24,.2)'; x.lineWidth = 0.16; for (const o of [0, 0.6]) { x.beginPath(); x.moveTo(a + o, b); x.quadraticCurveTo(a + o + r(), b + 2, a + o, b + 4); x.stroke(); } }
      for (let i = 0; i < 500; i++) { x.fillStyle = 'rgba(132,135,140,.55)'; x.fillRect(-9.4 + r() * 18.8, r() < 0.5 ? -8.2 + r() * 1.2 : 7 + r() * 1.2, 0.05 + r() * 0.3, 0.04 + r() * 0.1); x.fillRect((r() < 0.5 ? -9.4 : 7.6) + r() * 1.8, r() * 16 - 8, 0.04 + r() * 0.12, 0.05 + r() * 0.3); }
      x.fillStyle = '#2a2d33'; x.fillRect(-14, 9.6, 28, 0.5); x.fillStyle = '#767d86'; for (let i = 0; i < 70; i++) x.fillRect(-14 + i * 0.4, 9.64, 0.24, 0.42);
    };
    C.anim = (t, dt) => {
      for (const g of gears) g[0].rotation.y = t * 0.9 * g[1];
      arms.forEach((a, i) => { const w = t * 0.8 + i * 2, u = smooth(clamp(Math.sin(w) * 1.6 + 0.5, 0, 1)), d = Math.max(0, Math.sin(w * 2 + 1)); a[0].rotation.y = (a[2] < 0 ? Math.PI : 0) + (u - 0.5) * 1.5; a[1].rotation.z = -0.25 - d * 0.42; if (d > 0.9 && Math.random() < dt * 40) { const c = Math.cos(a[0].rotation.y), s = Math.sin(a[0].rotation.y), X = a[0].position.x + c * 1.25, Z = a[0].position.z - s * 1.25; pSpawn(0, X, 0.95, Z, rnd(1.6), 1 + Math.random(), rnd(1.6), 0.35, 0.05, 0.01, 1); qA(X, 0.95, Z, 0.9, 0.6, 0.85, 1, 0.9, 0, 0, 1); } });
    };
    C.amb = (t, dt) => {
      for (const q of chim) if (Math.random() < dt * 5) pSpawn(1, q[0] + rnd(0.2), q[2] + 0.1, q[1], rnd(0.3) + 0.3, 1.1 + Math.random() * 0.5, rnd(0.2), 4.2, 0.5, 1.9, 0.5);
      lamps.forEach((q, i) => { const a = t * 4 + i * 1.6, on = Math.max(0, Math.cos(a)); qA(q[0], 1.52, q[1], 0.5 + on * 0.7, 1.0, 0.5, 0.08, 0.45 + on * 0.5, 0, 0, 1); qA(q[0] + Math.sin(a) * 0.7, 0.04, q[1] + Math.cos(a) * 0.7, 2.2, 1.0, 0.5, 0.1, 0.22, 0, 0, 0); });   // giroflex
      if (Math.random() < dt * 3) pSpawn(1, rnd(6), 0.7, -7.6, rnd(0.2), 0.9, 0, 1.4, 0.2, 0.7, 0.85);
      if (Math.random() < dt * 1.6) pSpawn(1, -12.6 + rnd(0.5), 2.1, -7.6, 0.2, 0.8, 0.1, 2, 0.25, 0.8, 0.9);
    };
  } else if (m === 1) {   // PRAIA: cerca de estacas, mar com ondas, quiosque de palha, barcos, coqueiros e um siri passeando
    cenRing(gw, gc, m, 0.86, 0.7, 0.38, 0.1, 0.06); const wood = { c: 0x8a6238, c2: 0xd2a468 }, wh = { c: 0xe6e2d6, c2: 0xffffff };
    for (const sx of [-1, 1]) for (const q of [[-6, 1.3], [6, 0.74], [-3, 0.96], [0, 0.96], [3, 0.96]]) { cenCyl(pv, 0.25, 0.22, q[1], sx * 7, 0, q[0], wood, 10); pv.add(new THREE.CircleGeometry(0.22, 10), TM(sx * 7, q[1] + 0.003, q[0], -Math.PI / 2), { c: 0xf0d0a0 }); for (const k of [0.1, 0.18]) pv.add(new THREE.TorusGeometry(0.235, 0.035, 5, 12), TM(sx * 7, q[1] - k, q[0], Math.PI / 2), { c: 0xf4e8c8 }); }
    for (const s of [[-10.8, 1.4, 3.3, 0.24], [-9.3, 6.4, 2.9, 0.3], [10.6, 0.4, 3.2, 0.26], [11.2, 5.6, 3.0, 0.32], [-12.6, 8.4, 3.3, 0.3], [13, -3.4, 3.5, 0.22], [-13.4, -2.6, 3.6, 0.2]]) { palm(pv, pa, r, s[0], s[1], s[2], s[3]); sh(s[0], s[1], 0.4, 0.4); }
    { const X = -10.7, Z = -4.2; for (const a of [-1, 1]) for (const b of [-1, 1]) cenCyl(pv, 0.08, 0.07, 1.6, X + a * 1.05, 0, Z + b * 0.85, wood, 6); px.add(new THREE.BoxGeometry(2.3, 0.8, 0.16), TM(X, 0.4, Z + 1), { uv: CEN_B }); px.add(new THREE.BoxGeometry(0.16, 0.8, 2.0), TM(X + 1.15, 0.4, Z), { uv: CEN_B }); cenBox(pv, 2.6, 0.08, 0.42, X, 0.8, Z + 1.05, { c: 0xf2dcae }); px.add(new THREE.ConeGeometry(2.05, 1.0, 14, 1), TM(X, 2.05, Z), { uv: CEN_A }); px.add(new THREE.ConeGeometry(1.2, 0.8, 12, 1), TM(X, 2.5, Z), { uv: CEN_A, c: 0xfff0cc }); for (const k of [-0.7, 0, 0.7]) { cenCyl(pv, 0.05, 0.05, 0.42, X + k, 0, Z + 1.7, wood, 6); cenCyl(pv, 0.2, 0.2, 0.07, X + k, 0.42, Z + 1.7, { c: [0xff6b5a, 0x28b8b0, 0xffc93d][Math.round(k / 0.7) + 1] }, 10); } for (const k of [-0.5, 0.1, 0.5]) pv.add(new THREE.SphereGeometry(0.13, 8, 6), TM(X + k, 0.98, Z + 1.05), { c: 0x3f9a3a, c2: 0x8fd35a }); sh(X, Z, 2.8, 2.6, 0, 0.6); }   // quiosque com cocos
    const boat = (x, z, ry, s) => { const g = new THREE.CylinderGeometry(1, 0.62, 0.62, 16, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i); p.setXYZ(i, a * 1.75, p.getY(i) + Math.abs(a) * Math.abs(a) * 0.16, p.getZ(i) * 0.62 * (1 - 0.35 * a * a * Math.sign(a + 0.2))); } g.computeVertexNormals(); px.add(g, TM(x, 0.31 * s, z, 0, ry, 0.06, s), { uv: CEN_D, two: 1 }); pv.add(new THREE.CircleGeometry(0.62, 14), TM(x, 0.14 * s, z, -Math.PI / 2, 0, 0, s), { c: 0x9a7448 }); for (const k of [-0.75, 0.1, 0.8]) { const o = Math.cos(ry) * k * s, w = -Math.sin(ry) * k * s; cenBox(pv, 0.26 * s, 0.06 * s, 1.05 * s, x + o, 0.44 * s, z + w, { c: 0xe0bc84 }, ry); } sh(x, z, 3 * s, 1 * s, ry, 0.6); };
    boat(9.9, -4.6, 0.9, 1.0); boat(-11.4, 11, -0.3, 0.9); C.boat = boat;
    for (const s of [[-9.0, 1.3, 0xe53935, 0], [9.5, 2.7, 0x1e88e5, 1], [2.4, 8.7, 0xffb300, 2], [-6.4, 8.9, 0x26a69a, 3]]) { cenCyl(pv, 0.04, 0.035, 1.6, s[0], 0, s[1], wh, 6); fan(pv, s[0], 1.42, s[1], 1.2, 0.42, 14, s[2], 0xffffff); pv.add(new THREE.SphereGeometry(0.07, 8, 6), TM(s[0], 1.87, s[1]), wh); px.add(new THREE.BoxGeometry(0.8, 0.03, 1.6), TM(s[0] + (s[0] < 0 ? -0.9 : 1), 0.025, s[1] + 0.7, 0, 0.3), { uv: s[3] & 1 ? [0.004, 0.004, 0.25, 0.496] : CEN_C }); sh(s[0] + 0.15, s[1], 1.7, 1.7, 0, 0.42); }
    { const X = 10.4, Z = 7.6; for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) pv.add(new THREE.BoxGeometry(0.1, 1.5, 0.1), TM(X + a, 0.75, Z + b, b > 0 ? 0.12 : -0.12, 0, a > 0 ? -0.1 : 0.1), wh); cenBox(pv, 1.1, 0.1, 1.1, X, 1.4, Z, { c: 0xe8503a, c2: 0xff7a62 }); cenBox(pv, 1.0, 0.7, 0.1, X, 1.5, Z + 0.5, { c: 0xe8503a, c2: 0xff7a62 }); sh(X, Z, 1.2, 1.2); }   // cadeira do salva-vidas
    for (const q of [[-8.9, 4.2, 0.28, 0xff5252, 0xffffff], [8.7, -7.0, 0.22, 0x42a5f5, 0xfff176], [8.8, 5.0, 0.26, 0xffca28, 0xffffff]]) { pv.add(new THREE.SphereGeometry(q[2], 14, 9), TM(q[0], q[2], q[1], 0.5, 0.4), { c: q[3], c2: q[4] }); sh(q[0], q[1], 0.35, 0.35); }
    for (const q of [[-8.6, -6.6, 0.5, 0x26c6da], [-8.1, -6.8, 0.2, 0xff7a50]]) pv.add(new THREE.CapsuleGeometry(0.2, 1.4, 3, 12), TM(q[0], 0.82, q[1], 0.25, q[2], 0.12, 1, 1, 0.18), { c: q[3], c2: 0xfdfdf6 });
    rim(16, (x, z) => { if (z > -7.2) { const q = 0.14 + r() * 0.24; rock(pv, r, x, z, q, 0x7d766c, 0xd3ccc0); sh(x, z, q * 1.4, q * 1.4); } }); for (const s of [[-4.4, -8.5, 0.62], [-3.5, -8.9, 0.4], [5.8, -8.7, 0.55], [6.6, -9.3, 0.8], [-12, -8.6, 0.9]]) rock(pv, r, s[0], s[1], s[2], 0x5e5a56, 0xb8b2a8);
    for (const q of [[-1.5, 8.2, 0xff7043], [5.0, 7.8, 0xffca28], [-4.2, 7.7, 0xff7043], [8.4, -1.4, 0xff7043]]) for (let k = 0; k < 5; k++) pv.add(new THREE.ConeGeometry(0.07, 0.3, 5), TM(q[0] + Math.cos(k * 1.257) * 0.13, 0.03, q[1] + Math.sin(k * 1.257) * 0.13, Math.PI / 2, -k * 1.257 + Math.PI / 2, 0), { c: q[2] });
    rim(44, (x, z) => { if (z > -7.0) tuft(pa, r, x, z, 0.45 + r() * 0.3, r() < 0.5 ? 0xa8c468 : 0x8fae5a, FOL.tuft); }, 8.2, 12.8);
    paint = x => {
      x.fillStyle = '#ecd09a'; x.fillRect(-17, -14, 34, 28); for (let i = 0; i < 70; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 1 + r() * 3, r() < 0.5 ? 'rgba(255,246,216,.3)' : 'rgba(165,112,54,.17)', 0.6);
      for (let i = 0; i < 150; i++) { const a = r() * 34 - 17, b = r() * 21 - 7, l = 1.5 + r() * 3, h = r() * 0.4 - 0.2; for (const q of [[0, 'rgba(140,96,46,.2)', 0.07], [0.07, 'rgba(255,250,226,.4)', 0.05]]) { x.strokeStyle = q[1]; x.lineWidth = q[2]; x.beginPath(); x.moveTo(a, b + q[0]); x.bezierCurveTo(a + l * 0.3, b + h + q[0], a + l * 0.6, b - h + q[0], a + l, b + q[0]); x.stroke(); } }
      for (const q of [[-9.2, 3.2, 1.2, 11], [-9.8, -2.2, 0.4, 5], [8.2, -5.8, 1.5, 24], [-3, 7.6, 0.15, 24], [10, 3.4, 1.9, 8], [-8.4, -6.2, 1.7, 18]]) cenSteps(x, q[0], q[1], q[2], q[3], 'rgba(120,80,36,.36)');
      const gz = wz(LANE[1]); cenBlob(x, 0, gz, 1, 'rgba(0,0,0,0)'); for (const s of [-17, 6.4]) for (const e of [-0.27, 0.27]) { x.fillStyle = 'rgba(112,72,32,.5)'; x.fillRect(s, gz + e - 0.1, 10.6, 0.2); x.fillStyle = 'rgba(255,240,205,.5)'; x.fillRect(s, gz + e + 0.1, 10.6, 0.04); x.strokeStyle = 'rgba(70,42,16,.5)'; x.lineWidth = 0.035; for (let i = 0; i < 85; i++) { x.beginPath(); x.moveTo(s + i * 0.125, gz + e - 0.08); x.lineTo(s + i * 0.125 + 0.07, gz + e); x.lineTo(s + i * 0.125, gz + e + 0.08); x.stroke(); } }   // sulcos do bugue
      const g = x.createLinearGradient(0, -9.6, 0, -6.4); g.addColorStop(0, 'rgba(110,84,58,.85)'); g.addColorStop(0.6, 'rgba(134,102,66,.6)'); g.addColorStop(1, 'rgba(140,104,66,0)'); x.fillStyle = g; x.fillRect(-17, -14, 34, 7.6);
    };
    // mar: malha de luz rolando, ondas que quebram em espuma e areia que brilha molhada
    const stx = ctex(cenWater('#e2e8ea', 'rgba(60,110,150,.3)', 'rgba(255,255,255,.9)', 41)); stx.repeat.set(26, 10); tr.push(stx);
    const sg = new THREE.PlaneGeometry(150, 56, 1, 14), sp = sg.attributes.position, sc = new Float32Array(sp.count * 3), ca = new THREE.Color(0x7fe6da), cb = new THREE.Color(0x0e78c4), cc = new THREE.Color(); tr.push(sg);
    for (let i = 0; i < sp.count; i++) { const k = clamp((sp.getY(i) + 28) / 20, 0, 1); cc.copy(ca).lerp(cb, Math.pow(k, 0.55)); sc[i * 3] = cc.r; sc[i * 3 + 1] = cc.g; sc[i * 3 + 2] = cc.b; } sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    const smat = new THREE.MeshBasicMaterial({ map: stx, vertexColors: true }); tr.push(smat); const sea = new THREE.Mesh(sg, smat); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.008, -36.3); sea.userData.dyn = 1; root.add(sea);
    const fc = cv(256, 64), fx = fc.getContext('2d'); for (let p = 0; p < 256; p += 2) { const e = 34 + Math.sin(p * 0.0491) * 9 + Math.sin(p * 0.1473 + 1) * 5, g = fx.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(Math.max(0.05, (e - 26) / 64), 'rgba(255,255,255,.12)'); g.addColorStop((e - 4) / 64, 'rgba(255,255,255,.75)'); g.addColorStop(e / 64, 'rgba(255,255,255,1)'); g.addColorStop(Math.min(1, (e + 4) / 64), 'rgba(255,255,255,0)'); fx.fillStyle = g; fx.fillRect(p, 0, 2, 64); } fx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 150; i++) { fx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`; fx.beginPath(); fx.ellipse(r() * 256, r() * 44, 2 + r() * 6, 1 + r() * 3, 0, 0, 7); fx.fill(); }
    const ftx = ctex(fc); ftx.repeat.set(9, 1); tr.push(ftx); const foams = []; for (let k = 0; k < 3; k++) { const fm = new THREE.MeshBasicMaterial({ map: ftx, transparent: true, depthWrite: false }), fg = new THREE.PlaneGeometry(150, 2.2); fg.translate(k * 2.7, 0, 0); tr.push(fm); tr.push(fg); const o = new THREE.Mesh(fg, fm); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.002 + k * 0.004, -8.4); o.renderOrder = 1; o.userData.dyn = 1; root.add(o); foams.push(o); }
    const sail = new GB(); sail.add(new THREE.BoxGeometry(2.4, 0.3, 0.8), TM(0, 0.12, 0), { c: 0xe8e4d8, c2: 0xffffff }); sail.add(new THREE.BoxGeometry(2.44, 0.1, 0.84), TM(0, 0.2, 0), { c: 0xe0402e }); sail.add(new THREE.CylinderGeometry(0.04, 0.05, 2.8, 6), TM(0, 1.5, 0), { c: 0x6a4a2a }); sail.add(new THREE.ConeGeometry(1.0, 2.3, 3), TM(0.45, 1.6, 0, 0, 0.5, 0, 1, 1, 0.1), { c: 0xffd34a, c2: 0xfff4c8 }); const boatM = cenDyn(root, tr, sail, dynM, 1);
    const cr = new GB(), co = { c: 0xd9401e, c2: 0xff8a5a }; cr.add(new THREE.SphereGeometry(0.17, 10, 6), TM(0, 0.12, 0, 0, 0, 0, 1.25, 0.6, 0.9), co); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) cr.add(new THREE.CylinderGeometry(0.016, 0.012, 0.2, 4), TM(s * 0.24, 0.07, -0.1 + k * 0.1, 0, 0, s * 1.1), co); cr.add(new THREE.SphereGeometry(0.07, 7, 5), TM(s * 0.25, 0.12, 0.17, 0, 0, 0, 1, 0.7, 1.2), co); cr.add(new THREE.SphereGeometry(0.03, 6, 5), TM(s * 0.06, 0.25, 0.12), { c: 0x141414 }); } const crab = cenDyn(root, tr, cr, dynM);
    C.anim = t => {
      const back = 0, w = Math.sin(t * 0.7);
      stx.offset.set(t * 0.012 + Math.sin(t * 0.3) * 0.02, -t * 0.03); sea.position.z = -36.5 + w * 0.42 - back;
      foams.forEach((o, k) => { const p = ((t * 0.16 + k / 3) % 1); o.position.z = (k === 0 ? -8.45 + w * 0.42 : -11.6 + p * 3.2) - back; o.material.opacity = k === 0 ? 0.8 + w * 0.2 : Math.sin(p * Math.PI) * 0.75; });
      boatM.position.set(-5 + Math.sin(t * 0.05) * 9, -0.08 + Math.sin(t * 1.1) * 0.06, -13.5); boatM.rotation.set(Math.sin(t * 0.9) * 0.05, Math.cos(t * 0.05) < 0 ? 0 : Math.PI, Math.sin(t * 1.2) * 0.05);
      const cs = Math.sin(t * 0.35) + Math.sin(t * 0.83) * 0.4; crab.position.set(8.55 + Math.sin(t * 0.2) * 0.25, Math.abs(Math.sin(t * 16)) * 0.015, cs * 1.1 + 2.2); crab.rotation.y = Math.PI / 2 + Math.sin(t * 3) * 0.12;
    };
  } else if (m === 3) {   // DESERTO: templo de arenito, casa de adobe, oasis, trilha da boiada com porteira dos dois lados
    const gz = cenRing(gw, gc, m, 0.92, 0.74, 0.4, 0.12, 0.08), log = { c: 0x6a4526, c2: 0xb07c48 }, bone = { c: 0xe8e0cc, c2: 0xffffff };
    for (const sx of [-1, 1]) for (const q of [[-6, 1.25, 1.3], [6, 0.62, 1.24]]) { wallBox(gw, q[2], q[1], q[2], sx * 7, q[1] / 2, q[0]); wallBox(gc, q[2] + 0.12, 0.14, q[2] + 0.12, sx * 7, q[1] + 0.07, q[0]); if (q[0] < 0) { wallBox(gc, 0.8, 0.24, 0.8, sx * 7, 1.5, -6); pv.add(new THREE.SphereGeometry(0.28, 12, 8), TM(sx * 7, 1.84, -6), { c: 0xd9a13a, c2: 0xffe39a }); } }
    for (const sx of [-1, 1]) {   // porteira: mouroes, travessa com caveira de boi e folhas abertas; cerca acompanhando a trilha
      for (const e of [-1, 1]) { cenCyl(pv, 0.15, 0.12, 1.75, sx * 7, 0, gz + e * (CEN_GATE + 0.05), log, 9); pv.add(new THREE.TorusGeometry(0.15, 0.035, 5, 10), TM(sx * 7, 1.45, gz + e * (CEN_GATE + 0.05), Math.PI / 2), { c: 0xead9ac }); for (const y of [0.24, 0.5, 0.76]) pv.add(new THREE.BoxGeometry(1.15, 0.12, 0.07), TM(sx * 8.05, y, gz + e * 1.0, 0, sx * e * -0.28), log); pv.add(new THREE.BoxGeometry(1.2, 0.09, 0.06), TM(sx * 8.05, 0.5, gz + e * 1.0, 0, sx * e * -0.28, 0.5), log);
        for (let k = 0; k < 5; k++) { cenCyl(pv, 0.08, 0.07, 0.85, sx * (8.7 + k * 1.5), 0, gz + e * 1.2, log, 6); sh(sx * (8.7 + k * 1.5), gz + e * 1.2, 0.2, 0.2); if (k < 4) for (const y of [0.36, 0.68]) pv.add(new THREE.BoxGeometry(1.55, 0.08, 0.05), TM(sx * (9.45 + k * 1.5), y, gz + e * 1.2, 0, 0, (r() - 0.5) * 0.06), log); } }
      pv.add(new THREE.CylinderGeometry(0.075, 0.075, 2.1, 8), TM(sx * 7, 1.74, gz, Math.PI / 2), log); pv.add(new THREE.SphereGeometry(0.15, 8, 6), TM(sx * 7, 1.86, gz, 0, 0, 0, 0.8, 1, 1.2), bone); for (const e of [-1, 1]) pv.add(new THREE.ConeGeometry(0.045, 0.42, 6), TM(sx * 7, 1.98, gz + e * 0.3, e * 1.0), bone);
    }
    const house = (x, z, w, h, d, ry) => { px.add(new THREE.BoxGeometry(w, h, d), TM(x, h / 2, z, 0, ry), { uv: CEN_A, top: CEN_B }); sh(x, z, w, d, ry, 0.65); };
    house(-11.4, -4.6, 2.8, 2.0, 2.4, 0.12); house(-13.6, -3.0, 2.2, 2.8, 2.2, 0.05); house(11.8, -6.2, 2.6, 1.9, 2.2, -0.15); house(-4.4, -9.8, 3.0, 2.1, 2.2, 0); house(5.6, -10, 2.6, 2.6, 2.2, 0.05); cenBox(pv, 0.5, 0.4, 0.5, -11.9, 2.0, -5.0, { c: 0xc4925a, c2: 0xecc48c }); cenCyl(pv, 0.3, 0.3, 0.5, -10.8, 2.0, -4.6, { c: 0xb8562e, c2: 0xe0804a }, 10);
    px.add(new THREE.BoxGeometry(2.6, 0.04, 1.7), TM(-9.7, 1.35, -2.5, 0.22, 0.12), { uv: CEN_C }); for (const e of [-1, 1]) cenCyl(pv, 0.05, 0.05, 1.3, -9.7 + e * 1.2, 0, -1.75 - e * 0.1, log, 6); for (const q of [[-10.4, 0xff9a3d], [-9.6, 0x5dbb4a], [-8.9, 0xd8392e]]) { cenBox(px, 0.62, 0.42, 0.5, q[0], 0, -2.2, { uv: CEN_D }); for (let k = 0; k < 6; k++) pv.add(new THREE.IcosahedronGeometry(0.1, 0), TM(q[0] - 0.18 + (k % 3) * 0.18, 0.46, -2.32 + ((k / 3) | 0) * 0.22), { c: q[1] }); } sh(-9.7, -2.3, 2.5, 1.4, 0, 0.5);   // barraca de feira
    { const wd = { c: 0x8a5e38, c2: 0xc08e58 }, X = -10.3, Z = 5.4; px.add(new THREE.BoxGeometry(2.2, 0.5, 1.2), TM(X, 0.75, Z, 0, 0.3), { uv: CEN_D }); for (const q of [[-0.7, 0.72], [0.75, 0.72], [-0.7, -0.72], [0.75, -0.72]]) { const a = X + q[0] * 0.955 + q[1] * 0.296, b = Z - q[0] * 0.296 + q[1] * 0.955; pv.add(new THREE.TorusGeometry(0.42, 0.05, 5, 16), TM(a, 0.42, b, 0, 0.3), wd); for (let k = 0; k < 4; k++) pv.add(new THREE.BoxGeometry(0.82, 0.04, 0.04), TM(a, 0.42, b, 0, 0.3, k * 0.785), wd); } const cl = new THREE.CylinderGeometry(0.66, 0.66, 2.0, 12, 1, true, -1.57, 3.14); pv.add(cl, TM(X, 1.0, Z, 0, 0.3, Math.PI / 2), { c: 0xf0e4c8, c2: 0xfffaf0, two: 1 }); for (const k of [-0.95, 0, 0.95]) pv.add(new THREE.TorusGeometry(0.67, 0.03, 4, 12, 3.14), TM(X + Math.cos(0.3) * k, 1.0, Z - Math.sin(0.3) * k, 0, 0.3 + Math.PI / 2), { c: 0xb8a47c }); sh(X, Z, 2.2, 1.3, 0.3, 0.65); }   // carroca
    for (const s of [[10.7, 5.6, 2.9, 0.3], [12.6, 4.4, 3.2, 0.25], [12.4, 7.2, 2.7, 0.3]]) { palm(pv, pa, r, s[0], s[1], s[2], s[3]); sh(s[0], s[1], 0.4, 0.4); }   // oasis
    for (const s of [[-12, -12, 8, 1.4, 4], [4, -14, 10, 2, 4.5], [14, -10, 6, 1.6, 4], [15.5, 10, 6, 1.1, 4], [-10, 13, 8, 0.8, 3]]) pv.add(new THREE.SphereGeometry(1, 28, 7, 0, Math.PI * 2, 0, Math.PI / 2), TM(s[0], -0.1, s[1], 0, r() * 3, 0, s[2], s[3], s[4]), { c: 0xd9a565, c2: 0xffdc9e });
    for (const s of [[-9.0, -7.6, 1.2], [-8.8, 3.3, 0.8], [9.0, -3.4, 1.1], [9.2, -1.4, 0.7], [8.9, 7.4, 0.9], [-12.4, 8.2, 1.3], [13.4, -3.2, 1.4], [0.6, -8.7, 0.9]]) { cactus(pv, r, s[0], s[1], s[2]); sh(s[0], s[1], 0.5 * s[2], 0.5 * s[2]); }
    for (const s of [[-1.4, -8.4, 1.3, 0], [2.6, -8.5, 0.7, 0], [9.6, -7.8, 1.7, 0], [9.4, 3.6, 0.5, 0], [-8.6, 7.9, 0.6, 0]]) { cenCyl(pv, 0.34, 0.3, s[2], s[0], 0.12, s[1], { c: 0xc4925a, c2: 0xf4d09a }, 12); cenBox(pv, 0.86, 0.14, 0.86, s[0], 0, s[1], { c: 0xc99a62, c2: 0xecc48c }); cenBox(pv, 0.8, 0.16, 0.8, s[0], s[2] + 0.12, s[1], { c: 0xe0b47a, c2: 0xffe0ac }); sh(s[0], s[1], 0.9, 0.9); }
    pv.add(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 12), TM(3.9, 0.28, -8.2, 0, 0.5, Math.PI / 2), { c: 0xc4925a, c2: 0xf0cc94 });
    { const SX = 9.4, SZ = 5.2; pv.add(new THREE.SphereGeometry(0.22, 9, 7), TM(SX, 0.18, SZ, 0, 0, 0, 1, 0.8, 1.3), bone); pv.add(new THREE.BoxGeometry(0.18, 0.14, 0.28), TM(SX, 0.12, SZ + 0.32), bone); for (const sx of [-1, 1]) pv.add(new THREE.ConeGeometry(0.05, 0.5, 6), TM(SX + sx * 0.34, 0.3, SZ - 0.05, 0, 0, -sx * 1.1), bone); for (let k = 0; k < 4; k++) pv.add(new THREE.TorusGeometry(0.24 - k * 0.02, 0.025, 4, 8, 3.14), TM(SX, 0, SZ - 0.5 - k * 0.2), bone); }
    rim(18, (x, z) => { const q = 0.14 + r() * 0.28; rock(pv, r, x, z, q, 0x9a6a42, 0xe8bc88); sh(x, z, q * 1.4, q * 1.4); }); rim(44, (x, z) => tuft(pa, r, x, z, 0.5 + r() * 0.3, 0xd9ba7a, FOL.dry), 7.9, 12.5); rim(14, (x, z) => tuft(pa, r, x, z, 0.6 + r() * 0.3, 0x8fb860, FOL.leaf, 3), 8, 12.5); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; tuft(pa, r, 11.6 + Math.cos(a) * 1.75, 5.9 + Math.sin(a) * 1.3, 0.55 + r() * 0.3, 0x74b04a, FOL.tuft); }
    paint = x => {
      x.fillStyle = '#dca868'; x.fillRect(-17, -14, 34, 28); for (let i = 0; i < 70; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 1 + r() * 3, r() < 0.5 ? 'rgba(255,226,168,.4)' : 'rgba(150,86,34,.2)', 0.6);
      for (let i = 0; i < 150; i++) { const a = r() * 34 - 17, b = r() * 28 - 14, l = 1.5 + r() * 3.5, h = 0.2 + r() * 0.4; for (const q of [[0, 'rgba(140,78,30,.22)', 0.08], [0.08, 'rgba(255,234,184,.45)', 0.06]]) { x.strokeStyle = q[1]; x.lineWidth = q[2]; x.beginPath(); x.moveTo(a, b + q[0]); x.quadraticCurveTo(a + l / 2, b - h + q[0], a + l, b + q[0]); x.stroke(); } }
      for (let i = 0; i < 26; i++) { const a = r() * 32 - 16, b = r() * 26 - 13, w = 0.6 + r() * 0.7; x.save(); x.translate(a, b); x.rotate(r() * 0.5); x.fillStyle = 'rgba(110,62,24,.4)'; x.fillRect(0.04, 0.05, w, w * 0.7); x.fillStyle = '#d6aa74'; x.fillRect(0, 0, w, w * 0.7); x.restore(); cenBlob(x, a + w * 0.2, b + w * 0.6, w * 0.8, 'rgba(224,176,112,.9)'); }   // lajes soltas meio enterradas
      const gz = wz(LANE[3]); x.fillStyle = 'rgba(158,102,54,.6)'; x.beginPath(); x.moveTo(-17, gz - 0.9); for (let a = -17; a <= 17; a++) x.lineTo(a, gz - 0.78 + r() * 0.2); for (let a = 17; a >= -17; a--) x.lineTo(a, gz + 0.62 + r() * 0.2); x.fill(); for (let i = 0; i < 420; i++) { const a = r() * 34 - 17, b = gz - 0.6 + r() * 1.2; x.fillStyle = 'rgba(84,46,18,.5)'; x.beginPath(); x.ellipse(a, b, 0.07, 0.045, r(), 0, 7); x.fill(); }   // trilha pisoteada
      cenBlob(x, 11.6, 5.9, 2.9, 'rgba(110,150,60,.75)', 0.8); x.fillStyle = '#6b4a26'; x.beginPath(); x.ellipse(11.6, 5.9, 1.62, 1.2, 0, 0, 7); x.fill(); const g = x.createRadialGradient(11.6, 5.9, 0.1, 11.6, 5.9, 1.5); g.addColorStop(0, '#1b7f9c'); g.addColorStop(0.75, '#3fb8c0'); g.addColorStop(1, '#a8e8dc'); x.fillStyle = g; x.beginPath(); x.ellipse(11.6, 5.9, 1.5, 1.08, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 0.05; for (const q of [[11.2, 5.6, 0.4], [12, 6.2, 0.3], [11.7, 5.3, 0.25]]) { x.beginPath(); x.ellipse(q[0], q[1], q[2], q[2] * 0.3, 0, 0, 5); x.stroke(); }
      cenSteps(x, -9.4, -1, 1.4, 16, 'rgba(110,62,24,.4)'); cenSteps(x, 9.6, -1.6, 1.2, 4, 'rgba(110,62,24,.4)');
    };
    const tw = new GB(); for (let k = 0; k < 7; k++) tw.add(new THREE.TorusGeometry(0.3 - (k % 3) * 0.05, 0.016, 3, 10), TM(0, 0, 0, k * 0.9, k * 1.7, k * 0.5), { c: 0x9a7038, c2: 0xd8b070 }); const weed = cenDyn(root, tr, tw, dynM, 0);
    C.anim = t => { const p = (t * 0.055) % 1, z = -8.2 + Math.sin(Math.floor(t * 0.055) * 2.4) * 0.5, x = -16 + p * 32; weed.position.set(x, 0.3 + Math.abs(Math.sin(p * 40)) * 0.35, z); weed.rotation.z = -x * 2.6; weed.rotation.y = p * 3; };
    C.amb = (t, dt) => {
      if (Math.random() < dt * 4) pSpawn(1, -8 + rnd(1), 0.15 + Math.random() * 0.5, rnd(6), 2.2 + Math.random() * 1.5, 0.1, rnd(0.4), 3.2, 0.25, 0.7, CP.dust);
      const a = t * 0.5, X = 12.5 + Math.sin(t * 0.13) * 1.2, Z = -9 + Math.cos(t * 0.17) * 1.5; if (Math.random() < dt * 22) { const h = Math.random(), an = a * 7 + h * 9; pSpawn(1, X + Math.cos(an) * (0.15 + h * 0.6), h * 2.4, Z + Math.sin(an) * (0.15 + h * 0.6), -Math.sin(an) * 1.6, 0.9, Math.cos(an) * 1.6, 0.9, 0.12, 0.3, CP.dust); }   // redemoinho
      for (let i = 0; i < 2; i++) { const b = t * 0.22 + i * 3.1; qN(Math.cos(b) * 8, 0.95, Math.sin(b) * 6 - 1, 1.1, 0.12, 0.05, 0, 0.16, b, 0, 0); }   // sombra dos urubus que rodeiam
      if (Math.random() < dt * 2) qA(11.6 + rnd(1), 0.05, 5.9 + rnd(0.7), 0.5, 1, 1, 0.9, 0.9, 0, 0, 1);
    };
  } else if (m === 5) {   // ESTADIO: arquibancada com torcida que pula, gols nos dois portoes, refletores, placar e bandeiras
    const gz = cenRing(gw, gc, m, 0.8, 0.62, 0.36, 0.1, 0.05), wh = { c: 0xd8dde6, c2: 0xffffff }, iron = { c: 0x3a4254, c2: 0x7d889c }, seats = [], AD = i => [0.504, 1 - (i + 1) / 8 + 0.008, 0.996, 1 - i / 8 - 0.004];
    for (let k = -2; k <= 2; k++) px.add(new THREE.BoxGeometry(2.36, 0.58, 0.05), TM(k * 2.44, 0.36, -5.46), { uv: AD((k + 6) & 3) });   // placas na mureta do fundo
    for (const sx of [-1, 1]) for (const q of [[-3.6, 1], [2.1, 3], [4.3, 0]]) px.add(new THREE.BoxGeometry(1.9, 0.44, 0.05), TM(sx * 6.46, 0.3, q[0], 0, -sx * Math.PI / 2), { uv: AD(q[1]) });
    // arquibancada: degraus de concreto com cadeiras; as posicoes da torcida saem daqui
    const tier = (w, d, x, y, z, ry, face) => { const h = y; px.add(new THREE.BoxGeometry(w, h, d), TM(x, h / 2, z, 0, ry), { uv: [0.004, 0.504, 0.496, 0.62], c: 0xaab4cc }); const n = Math.max(2, Math.round(w / 0.66)); for (let i = 0; i < n; i++) { const o = (i + 0.5) * w / n - w / 2, X = x + Math.cos(ry) * o, Z = z - Math.sin(ry) * o; cenBox(pv, 0.5, 0.06, 0.36, X, y + 0.1, Z, { c: 0x3a4456, c2: 0x4a566c }, ry); if (r() < 0.9) seats.push([X + (r() - 0.5) * 0.12, y + 0.12, Z, face]); } };
    for (let k = 0; k < 6; k++) tier(27 + k * 1.2, 1.0, 0, 0.55 + k * 0.52, -8.7 - k * 1.0, 0, 0);
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) for (const s of [[-7.9, gz - 1.5], [gz + 1.5, 7.2]]) tier(s[1] - s[0], 1.0, sx * (9.3 + k * 1.0), 0.4 + k * 0.46, (s[0] + s[1]) / 2, sx * Math.PI / 2, sx);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) tier(8.4, 0.9, s * 4.8, 0.22 + k * 0.24, 8.9 + k * 0.9, 0, 2);
    cenBox(pv, 34, 0.5, 0.3, 0, 3.7, -14.4, iron); for (let k = -6; k <= 6; k++) cenBox(pv, 0.12, 5.6, 0.12, k * 2.6, 0, -14.6, iron); px.add(new THREE.BoxGeometry(33, 0.18, 3.4), TM(0, 5.7, -14.0, 0.12), { uv: [0.004, 0.504, 0.496, 0.62], c: 0x6a7694 });   // cobertura do fundo
    for (const sx of [-1, 1]) for (const e of [-1, 1]) cenBox(pv, 6.2, 0.95, 0.12, sx * 12.0, 0, gz + e * 1.42, { c: 0x3a4456, c2: 0x606c84 });   // tunel por onde a bola sai
    px.add(new THREE.BoxGeometry(5.4, 3.0, 0.3), TM(0, 5.4, -13.2, 0.1), { uv: CEN_C }); for (const e of [-1, 1]) cenBox(pv, 0.2, 4, 0.2, e * 2.2, 0.2, -13.6, iron);
    // gols: a bola cruza o campo e entra
    const net = cv(64, 64), nx = net.getContext('2d'); nx.strokeStyle = 'rgba(255,255,255,.95)'; nx.lineWidth = 5; nx.strokeRect(0, 0, 64, 64); const nt = ctex(net); nt.repeat.set(1, 1); tr.push(nt); const nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.8 }), nb = new GB(); tr.push(nm);
    const netP = (w, h, M) => { const p = new THREE.PlaneGeometry(w, h), u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 5, u.getY(i) * h * 5); nb.add(p, M); };
    for (const sx of [-1, 1]) { const X = sx * 7.62; for (const e of [-1, 1]) { cenCyl(pv, 0.075, 0.075, 1.5, X, 0, gz + e * 1.0, wh, 10); cenCyl(pv, 0.05, 0.05, 1.5, X + sx * 0.95, 0, gz + e * 1.0, wh, 8); netP(0.95, 1.46, TM(X + sx * 0.475, 0.75, gz + e * 1.0)); cenBox(pv, 0.95, 0.06, 0.06, X + sx * 0.475, 1.45, gz + e * 1.0, wh); } cenBox(pv, 0.15, 0.15, 2.15, X, 1.42, gz, wh); cenBox(pv, 0.08, 0.08, 2.05, X + sx * 0.95, 1.44, gz, wh); netP(0.95, 2.0, TM(X + sx * 0.475, 1.5, gz, -Math.PI / 2)); sh(X + sx * 0.4, gz, 1.2, 2.2, 0, 0.4); }
    { const ng = nb.build({ color: false }), o = new THREE.Mesh(ng, nm); tr.push(ng); o.renderOrder = 2; root.add(o); }
    for (const sx of [-1, 1]) for (const z of [-6, 6]) { cenCyl(pv, 0.04, 0.03, 1.5, sx * 7, z < 0 ? 0.85 : 0.4, z, { c: 0xffd23a, c2: 0xfff0a0 }, 6); }   // bandeirinhas de escanteio (o pano e a malha que balanca)
    // bancos de reservas na frente e bolas espalhadas
    for (const sx of [-1, 1]) { const X = sx * 2.6, Z = 7.55; cenBox(pv, 2.0, 0.24, 0.4, X, 0.06, Z, { c: 0xe8e8ee, c2: 0xffffff }); cenBox(pv, 2.1, 0.4, 0.08, X, 0.1, Z + 0.3, { c: 0x3a4456, c2: 0x606c84 }); sh(X, Z, 2.1, 0.6); }
    // refletores
    C.lights = []; for (const q of [[-14.2, -9.6, 7.6], [14.2, -9.6, 7.6], [-14.6, 6.6, 5.6], [14.6, 6.6, 5.6]]) { cenCyl(pv, 0.2, 0.12, q[2], q[0], 0, q[1], iron, 8); const ry = -Math.atan2(q[0], -q[1] + 3) ; cenBox(pv, 2.5, 1.3, 0.2, q[0], q[2] - 0.3, q[1], iron, 0, 0.3); for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) { const X = q[0] - 0.9 + a * 0.6, Y = q[2] + 0.08 + b * 0.56; pv.add(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 12), TM(X, Y, q[1] + 0.14 + b * 0.1, Math.PI / 2 + 0.3), { c: 0xffffff }); C.lights.push([X, Y, q[1] + 0.3]); } }
    // torcida: corpo e cabeca em duas malhas instanciadas
    const N0 = seats.length, bg = new THREE.CylinderGeometry(0.13, 0.19, 0.46, 6, 1), hg = new THREE.SphereGeometry(0.13, 6, 4), bm = new THREE.MeshLambertMaterial({ color: 0xa8b0c4 }), hm = new THREE.MeshLambertMaterial({ color: 0xb4b4bc });   // na penumbra: a torcida e fundo
    bg.translate(0, 0.3, 0); hg.translate(0, 0.68, 0); const cb = new THREE.InstancedMesh(bg, bm, N0), ch = new THREE.InstancedMesh(hg, hm, N0); for (const o of [bg, hg, bm, hm, cb, ch]) tr.push(o); for (const o of [cb, ch]) { o.userData.dyn = 1; o.frustumCulled = false; root.add(o); }
    const shirt = [0x9aa8c4, 0xc4ccda, 0x5a7098, 0xd6dae2, 0x7f90b0, 0xc9a24e, 0x5a7098, 0x9aa8c4], skin = [0xf0a874, 0xc98a5a, 0x8a5634, 0xe0a878, 0x6a4028]; seats.forEach((s, i) => { cb.setColorAt(i, P.C.setHex(shirt[(r() * 8) | 0])); ch.setColorAt(i, P.C.setHex(skin[(r() * 5) | 0])); s.push(r() * 6.28, 0.7 + r() * 0.6); });
    const put = (t, hype) => { const D = P.O; for (let i = 0; i < N0; i++) { const s = seats[i], w = Math.max(0, Math.sin(s[0] * 0.2 + (s[3] === 0 ? 0 : s[2] * 0.2 * s[3]) - t * 0.9)), ola = Math.pow(w, 14) * 0.26, hop = hype > 0.02 ? Math.abs(Math.sin(t * 8 * s[5] + s[4])) * hype * 0.3 : 0; D.position.set(s[0], s[1] + ola + hop, s[2]); D.rotation.set(0, Math.sin(t * 0.5 + s[4]) * 0.25, Math.sin(t * 0.9 + s[4]) * 0.04); D.scale.setScalar(1); D.updateMatrix(); cb.setMatrixAt(i, D.matrix); ch.setMatrixAt(i, D.matrix); } cb.instanceMatrix.needsUpdate = ch.instanceMatrix.needsUpdate = true; }; put(0, 0);
    // bandeiras: escanteio e as grandes na arquibancada
    const flags = []; for (const q of [[-7, 2.2, -6, 0xe0b452, 0.5], [7, 2.2, -6, 0xe0b452, 0.5], [-7, 1.75, 6, 0xe0b452, 0.5], [7, 1.75, 6, 0xe0b452, 0.5], [-8.5, 5.1, -12, 0xd6dae2, 1.5], [8.5, 5.1, -12, 0xd6dae2, 1.5]]) { const g = new THREE.PlaneGeometry(q[4], q[4] * 0.62, 6, 1), mt = new THREE.MeshLambertMaterial({ color: q[3], side: THREE.DoubleSide }); g.translate(q[4] / 2, 0, 0); const o = new THREE.Mesh(g, mt); tr.push(g); tr.push(mt); o.position.set(q[0], q[1], q[2]); o.userData.dyn = 1; root.add(o); flags.push([o, g.attributes.position, q[4]]); if (q[4] > 1) cenCyl(pv, 0.05, 0.04, 2.4, q[0], q[1] - 2, q[2], wh, 6); }
    paint = x => {
      x.fillStyle = '#25422c'; x.fillRect(-17, -14, 34, 28); for (let i = 0; i < 60; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 1 + r() * 3, r() < 0.5 ? 'rgba(120,200,90,.14)' : 'rgba(6,30,20,.2)');
      x.fillStyle = '#3a4a44'; x.fillRect(-8.75, -8.15, 17.5, 16.3); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 0.05; for (const o of [0.35, 0.75]) x.strokeRect(-8.75 + o, -8.15 + o, 17.5 - o * 2, 16.3 - o * 2); for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(220,240,225,.1)' : 'rgba(0,10,8,.2)'; x.fillRect(r() * 17.4 - 8.7, r() * 16.2 - 8.1, 0.06, 0.06); }   // pista de atletismo em volta
      x.fillStyle = '#3b7440'; for (const s of [-17, 7]) x.fillRect(s, gz - 1.05, 10, 2.1); x.strokeStyle = 'rgba(250,255,246,.45)'; x.lineWidth = 0.05; for (const s of [-1, 1]) for (const e of [-1, 1]) { x.beginPath(); x.moveTo(s * 7, gz + e * 1.05); x.lineTo(s * 17, gz + e * 1.05); x.stroke(); }
    };
    let hy = 0, sk = 0; C.anim = (t, dt) => {
      const p = V.el % CAR_T, goal = V.ph === 'play' && V.el >= CAR_T && p < 2.4 ? 1 : V.ph === 'rend' || V.ph === 'mend' ? 0.8 : 0; hy += (goal - hy) * Math.min(1, dt * 5); if (!G.lo || !(sk++ & 1)) put(t, hy);
      for (const f of flags) { const a = f[1]; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / f[2]; a.setZ(i, Math.sin(u * 5 - t * 6 + f[2]) * 0.12 * u * f[2]); } a.needsUpdate = true; }
    };
    C.amb = (t, dt) => {
      C.lights.forEach((q, i) => { qA(q[0], q[1], q[2], 0.95, 1.0, 1.0, 0.94, 0.9, 0, 0, 1); if (i % 8 === 3) qA(q[0] + 0.3, q[1] + 0.2, q[2] + 0.1, 5.5, 0.7, 0.85, 1.0, 0.22, 0, 0, 1); });
      if (Math.random() < dt * 1.5) { const s = seats[(Math.random() * N0) | 0]; qA(s[0], s[1] + 0.8, s[2] + 0.2, 1.1, 1, 1, 1, 1, 0, 0, 1); }   // flash de foto
      if (hy > 0.4 && Math.random() < dt * 60) { const s = seats[(Math.random() * N0) | 0]; pSpawn(2, s[0], s[1] + 1, s[2], rnd(1.4), 3 + Math.random() * 2, rnd(1.4) + 1, 2.2, 0.09, 0.07, [0xffd88a, 0xffffff][(Math.random() * 2) | 0]); }
    };
  } else if (m === 6) {   // SUPERMERCADO: gondolas, geladeiras acesas, banca de frutas, caixas, pilhas de latas e placas de secao
    cenRing(gw, gc, m, 0.86, 0.7, 0.36, 0.1, 0.05); const lz = LANES[6].map(l => wz(l.y)), wh = { c: 0xd4dae0, c2: 0xffffff }, dk = { c: 0x3a424c, c2: 0x78828e }, red = { c: 0x4c6a62, c2: 0x6c8c82 }, SG = i => [0.504, 0.5 - (i + 1) / 8 + 0.006, 0.996, 0.5 - i / 8 - 0.004];
    const gond = (x, z, w, h, d) => { const nz = Math.max(1, Math.round(d / 1.7)), nx = Math.max(1, Math.round(w / 1.7)); for (let i = 0; i < nz; i++) for (let k = 0; k < nx; k++) px.add(new THREE.BoxGeometry(w / nx, h, d / nz), TM(x + (k + 0.5) * w / nx - w / 2, h / 2 + 0.1, z + (i + 0.5) * d / nz - d / 2), { uv: CEN_A, top: CEN_C }); cenBox(pv, w + 0.12, 0.16, d + 0.12, x, 0, z, dk); for (const e of [-1, 1]) { cenBox(pv, d > w ? w + 0.1 : 0.08, h + 0.2, d > w ? 0.08 : d + 0.1, x + (d > w ? 0 : e * w / 2), 0.02, z + (d > w ? e * d / 2 : 0), red); } sh(x, z, w, d, 0, 0.75); };
    const sign = (x, y, z, i, w = 2.2) => { px.add(new THREE.BoxGeometry(w, w * 0.27, 0.1), TM(x, y, z, -0.18), { uv: SG(i) }); for (const e of [-1, 1]) cenBox(pv, 0.05, y, 0.05, x + e * w * 0.42, 0, z - 0.08, dk); };
    // corredores laterais, sempre com vao na saida dos carrinhos
    for (const sx of [-1, 1]) { gond(sx * 9.7, 0, 1.1, 1.5, 3.8); gond(sx * 9.7, -5.7, 1.1, 1.5, 3.4); gond(sx * 9.7, 5.6, 1.1, 1.2, 3.2); gond(sx * 12.5, 0, 1.1, 1.8, 3.8); gond(sx * 12.5, -5.7, 1.1, 1.8, 3.4); gond(sx * 12.5, 5.6, 1.1, 1.5, 3.2); gond(sx * 15.2, 0, 1.1, 1.9, 3.8); gond(sx * 15.2, -5.7, 1.1, 1.9, 3.4); }
    for (let k = 0; k < 11; k++) { const x = -15 + k * 3; px.add(new THREE.BoxGeometry(2.96, 2.9, 1.1), TM(x, 1.55, -12.4), { uv: CEN_B, c: 0xffffff }); cenBox(pv, 2.98, 0.14, 1.2, x, 0, -12.4, dk); } cenBox(pv, 33, 0.5, 1.3, 0, 3.0, -12.4, { c: 0x4c6a62, c2: 0x7a988e }); cenBox(pv, 40, 6.4, 0.4, 0, 0, -13.7, { c: 0xb8ae9a, c2: 0xcfc6b2 }); cenBox(pv, 40, 0.5, 0.5, 0, 4.4, -13.6, red); sh(0, -12.4, 33, 1.2, 0, 0.7);   // parede de geladeiras
    for (const q of [[-9, 5.2, 0], [-3, 5.2, 2], [3, 5.2, 1], [9, 5.2, 3]]) px.add(new THREE.BoxGeometry(3.6, 0.98, 0.16), TM(q[0], q[1], -13.3), { uv: SG(q[2]) });
    // banca de frutas no fundo: mesas inclinadas com montes de cores
    [[-5.7, 0xc9853c, 0xe6b070], [-3.4, 0xa8483a, 0xcf7a66], [-1.1, 0x7f9a4c, 0xb0c67e], [1.2, 0xc9853c, 0xe6b070], [3.5, 0x7f9a4c, 0xb0c67e], [5.8, 0xa8483a, 0xcf7a66]].forEach(([x, c, c2]) => { px.add(new THREE.BoxGeometry(2.1, 0.6, 1.3), TM(x, 0.3, -8.6), { uv: [0.004, 0.27, 0.12, 0.3], c: 0xc99a5c }); cenBox(pv, 2.16, 0.12, 1.36, x, 0.56, -8.6, { c: 0x4c6a62, c2: 0x6c8c82 }, 0, 0.12); for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) if (j < 3 || i % 2) pv.add(new THREE.SphereGeometry(0.155, 7, 5), TM(x - 0.87 + i * 0.29 + (j & 1 ? 0.07 : -0.05), 0.82 + (3 - j) * 0.035 + r() * 0.05, -9.02 + j * 0.29), { c, c2 }); sh(x, -8.6, 2.1, 1.3); }); sign(-3.4, 2.1, -9.7, 1, 2.6); sign(3.5, 2.1, -9.7, 0, 2.6);
    // caixas na frente: balcao, esteira preta de compras, registradora e luz com numero
    C.till = []; for (let k = 0; k < 5; k++) { const x = -6.4 + k * 3.2, z = 9.3; cenBox(pv, 0.9, 0.62, 2.4, x, 0, z, { c: 0x4c6a62, c2: 0x6c8c82 }); cenBox(pv, 0.94, 0.06, 2.44, x, 0.62, z, wh); cenBox(pv, 0.6, 0.03, 1.4, x, 0.68, z - 0.4, { c: 0x23262c, c2: 0x3a3f48 }); cenBox(pv, 0.42, 0.3, 0.34, x, 0.68, z + 0.8, dk, 0.2); cenBox(pv, 0.34, 0.2, 0.04, x, 0.98, z + 0.72, { c: 0x58c8e8, c2: 0xbff2ff }, 0.2, -0.3); for (let i = 0; i < 4; i++) cenBox(pv, 0.12 + r() * 0.14, 0.1 + r() * 0.2, 0.14, x + (r() - 0.5) * 0.3, 0.71, z - 0.95 + i * 0.3, { c: parseInt(CEN_GOODS[(r() * 10) | 0].slice(1), 16) }, r()); C.till.push([x, 1.0, z - 1.1]); cenCyl(pv, 0.03, 0.03, 0.5, x, 0.66, z - 1.1, dk, 6); pv.add(new THREE.SphereGeometry(0.12, 10, 7), TM(x, 1.2, z - 1.1), { c: k & 1 ? 0xff5a4a : 0x5fe08a }); sh(x, z, 0.9, 2.4); }
    // carrinhos guardados, um dentro do outro
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const X = sx * (11.2 + k * 0.42), Z = 8.9; cenBox(pv, 0.72, 0.04, 0.5, X, 0.36, Z, wh); for (const e of [-1, 1]) { cenBox(pv, 0.78, 0.34, 0.03, X, 0.38, Z + e * 0.26, { c: 0x98a4b0, c2: 0xe8eef2 }); } cenBox(pv, 0.03, 0.34, 0.5, X + sx * 0.38, 0.38, Z, { c: 0x98a4b0, c2: 0xe8eef2 }); cenBox(pv, 0.06, 0.06, 0.56, X + sx * 0.46, 0.74, Z, red); }
    // clientes passeando com calma no corredor do fundo e nos laterais
    const ppl = []; [[0x6f8797, 0x3a2a20], [0xb98672, 0x20180f], [0xc9a35e, 0x6a4a2c], [0x8fa596, 0x2a1c14], [0xdcd2bc, 0x8a8a8a]].forEach((q, i) => { const b = new GB(); b.add(new THREE.CapsuleGeometry(0.19, 0.42, 3, 10), TM(0, 0.62, 0), { c: q[0], c2: q[0] }); for (const s of [-0.08, 0.08]) b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 7), TM(0, 0.18, s), { c: 0x3a4048 }); b.add(new THREE.SphereGeometry(0.16, 12, 9), TM(0, 1.14, 0), { c: [0xd9a27a, 0x9c6a48, 0xe0b48c][i % 3] }); b.add(new THREE.SphereGeometry(0.17, 12, 6, 0, 6.3, 0, 1.5), TM(-0.02, 1.17, 0), { c: q[1] }); b.add(new THREE.BoxGeometry(0.34, 0.26, 0.3), TM(0.42, 0.5, 0), { c: 0x9aa39c, c2: 0xd2d6cc }); b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6), TM(0.22, 0.68, 0, Math.PI / 2), { c: 0x4c6a62 }); const o = cenDyn(root, tr, b, dynM, 1); ppl.push([o, i < 3 ? 0 : i === 3 ? -1 : 1, 0.35 + i * 0.06, i * 7.3]); });
    paint = x => {
      x.fillStyle = '#c2b9a6'; x.fillRect(-17, -14, 34, 28); for (let i = -17; i < 17; i++) for (let j = -14; j < 14; j++) if ((i + j) & 1) { x.fillStyle = '#cac2b0'; x.fillRect(i, j, 1, 1); } for (let i = 0; i < 40; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 1 + r() * 3, r() < 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(140,120,90,.1)'); x.fillStyle = 'rgba(110,95,75,.3)'; for (let i = -17; i <= 17; i++) x.fillRect(i, -14, 0.03, 28); for (let i = -14; i <= 14; i++) x.fillRect(-17, i, 34, 0.03);
      LANES[6].forEach((l, i) => { for (const s of [-17, 7]) { x.fillStyle = '#a0977f'; x.fillRect(s, lz[i] - 0.46, 10, 0.92); x.fillStyle = '#e0a63c'; for (const e of [-0.44, 0.38]) x.fillRect(s, lz[i] + e, 10, 0.06); x.strokeStyle = 'rgba(255,250,238,.6)'; x.lineWidth = 0.12; for (let k = 0; k < 5; k++) { const a = s + 1 + k * 2; x.beginPath(); x.moveTo(a - 0.15 * l.d, lz[i] - 0.24); x.lineTo(a + 0.15 * l.d, lz[i]); x.lineTo(a - 0.15 * l.d, lz[i] + 0.24); x.stroke(); } } });

    };
    C.anim = t => { for (const q of ppl) { const L = q[1] ? 13 : 26, u = (t * q[2] + q[3]) % (L * 2), f = u < L ? 1 : -1, d = (f > 0 ? u : L * 2 - u) - L / 2; if (q[1]) { q[0].position.set(q[1] * 11.1, 0, d); q[0].rotation.y = f > 0 ? -Math.PI / 2 : Math.PI / 2; } else { q[0].position.set(d, 0, -10.6 + (q[3] % 3) * 0.12); q[0].rotation.y = f > 0 ? 0 : Math.PI; } q[0].position.y = Math.abs(Math.sin(t * 5 * q[2] / 0.4 + q[3])) * 0.03; } };
    C.amb = t => { C.till.forEach((q, i) => { const g = !(i & 1); qA(q[0], 1.2, q[2], 0.7, g ? 0.3 : 1, g ? 1 : 0.3, 0.35, 0.35 + 0.15 * Math.sin(t * 2 + i), 0, 0, 1); }); };
  } else if (m === 7) {   // CIDADE A NOITE: quarteirao com calcadas, lojas, predios de janelas acesas, letreiros de neon, avenida movimentada e cancela na rua que cruza a arena
    const gz = cenRing(gw, gc, m, 0.84, 0.66, 0.38, 0.1, 0.07), iron = { c: 0x2c313d, c2: 0x6a7384 };
    C.lamp = []; C.gate = []; C.top = []; C.neon = [];
    // predio: corpo com janelas (o tamanho da janela fica igual em todos), laje com caixa d'agua, ar-condicionado e antena; as lojas ficam no terreo
    const bld = (x, z, w, h, d, k, shop, tint) => {
      const U0 = k ? 0.504 : 0.004, nw = v => Math.min(0.492, v * (k ? 0.098 : 0.115)), nh = Math.min(0.492, h * (k ? 0.079 : 0.094)), g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const f = (i / 4) | 0; if (f === 2 || f === 3) u.setXY(i, 0.004 + u.getX(i) * 0.492, 0.004 + u.getY(i) * 0.492); else u.setXY(i, U0 + u.getX(i) * nw(f < 2 ? d : w), 0.996 - (1 - u.getY(i)) * nh); }
      px.add(g, TM(x, h / 2, z), { c: tint || 0xffffff }); sh(x, z, w, d, 0, 0.7); cenBox(pv, w + 0.16, 0.16, 0.14, x, h - 0.02, z + d / 2, iron); cenBox(pv, w + 0.16, 0.16, 0.14, x, h - 0.02, z - d / 2, iron); for (const e of [-1, 1]) cenBox(pv, 0.14, 0.16, d, x + e * w / 2, h - 0.02, z, iron);
      for (let i = 0; i < 2; i++) { const a = x + (r() - 0.5) * w * 0.55, b = z + (r() - 0.5) * d * 0.55; cenBox(pv, 0.6, 0.4, 0.5, a, h, b, { c: 0x7a8294, c2: 0xb4bccc }, r()); pv.add(new THREE.CircleGeometry(0.17, 10), TM(a, h + 0.405, b, -Math.PI / 2), { c: 0x2a2f3c }); }
      if (r() < 0.6) { const a = x - w * 0.24, b = z - d * 0.2; cenCyl(pv, 0.42, 0.42, 0.7, a, h + 0.3, b, { c: 0x3f6f9a, c2: 0x7fb4dc }, 12); pv.add(new THREE.ConeGeometry(0.46, 0.24, 12), TM(a, h + 1.12, b), { c: 0x4a7aa6 }); for (const e of [-0.25, 0.25]) for (const f of [-0.25, 0.25]) cenBox(pv, 0.06, 0.32, 0.06, a + e, h, b + f, iron); } else { cenCyl(pv, 0.03, 0.02, 1.4, x + w * 0.3, h, z, iron, 5); C.top.push([x + w * 0.3, h + 1.42, z, r() * 6]); }
      if (shop) { const [f, n] = shop, X = f === 0 ? x : x + f * (w / 2 + 0.03), Z = f === 0 ? z + d / 2 + 0.03 : z, ry = f === 0 ? 0 : f * Math.PI / 2, L = f === 0 ? w : d; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * L / n; px.add(new THREE.BoxGeometry(L / n - 0.12, 1.25, 0.06), TM(X + (f ? 0 : o), 0.63, Z + (f ? o : 0), 0, ry), { uv: CEN_D }); const aw = new THREE.BoxGeometry(L / n - 0.2, 0.05, 0.62), c0 = [0xd6334a, 0x2a9d8f, 0xe9a23b][(i + n + (f + 1)) % 3]; pv.add(aw, TM(X + (f ? f * 0.3 : o), 1.12, Z + (f ? o : 0.3), 0.32, ry), { c: c0, c2: c0 }); C.lamp.push([X + (f ? f * 0.7 : o), 0.8, Z + (f ? o : 0.7), 2.6, 1, 0.75, 0.42, 0.26]); } }
    };
    bld(-13.0, -11.2, 4.6, 6.4, 4, 0, [0, 2]); bld(-8.0, -11.6, 4.2, 8.6, 3.6, 1, 0, 0xd8e0ff); bld(-3.6, -11.4, 3.8, 5.6, 3.6, 0, [0, 1], 0xffe0d0); bld(0.8, -11.8, 4.0, 9.6, 3.6, 1); bld(5.4, -11.4, 4.2, 6.2, 3.6, 0, [0, 2], 0xe8d8ff); bld(10.0, -11.6, 4.2, 8.0, 3.6, 1, 0, 0xffe8d8); bld(14.8, -10.6, 4.2, 5.4, 4, 0);
    bld(-13.4, -5.4, 3.6, 3.6, 4.6, 0, [1, 2]); bld(-13.4, 3.2, 3.6, 3.0, 5.4, 0, [1, 2], 0xffe6d0); bld(-13.4, 9.2, 3.6, 3.8, 4.6, 1, [1, 2]); bld(13.4, -5.4, 3.6, 3.2, 4.6, 0, [-1, 2], 0xe8e0ff); bld(13.4, 3.2, 3.6, 3.8, 5.4, 1, [-1, 2]); bld(13.4, 9.2, 3.6, 2.8, 4.6, 0, [-1, 2], 0xffe0e0); bld(-6.5, 13.4, 7, 1.6, 3, 0); bld(3.5, 13.4, 8, 1.4, 3, 1);
    for (const s of [[-8.35, -4.6, 1, 0], [-8.35, 4.4, 1, 0], [8.35, -4.6, -1, 0], [8.35, 4.4, -1, 0], [-3.6, -7.3, 0, 1], [3.6, -7.3, 0, 1], [-4.6, 7.4, 0, -1], [4.6, 7.4, 0, -1]]) {   // postes com luz no chao
      const h = s[3] < 0 ? 1.5 : 2.5; cenCyl(pv, 0.13, 0.1, 0.25, s[0], 0, s[1], iron, 8); cenCyl(pv, 0.06, 0.045, h, s[0], 0, s[1], iron, 7); pv.add(new THREE.BoxGeometry(s[2] ? 0.62 : 0.07, 0.06, s[2] ? 0.07 : 0.62), TM(s[0] - s[2] * 0.24, h, s[1] - s[3] * 0.24), iron); const X = s[0] - s[2] * 0.5, Z = s[1] - s[3] * 0.5; cenBox(pv, 0.28, 0.07, 0.28, X, h - 0.09, Z, { c: 0xffe8b8 }); C.lamp.push([X, h - 0.1, Z, 1.0, 1, 0.86, 0.55, 0.9], [X, 0, Z, 5.4, 1.0, 0.72, 0.38, 0.3]); sh(s[0], s[1], 0.2, 0.2);
    }
    for (const s of [[-9.3, 2.6, 0, 0x2f7fd6], [9.3, -3.6, 0, 0xe9e4d8], [9.3, 1.9, 0, 0xf0b429], [-9.3, -6.6, 0, 0x8d3fc0], [-1.6, -8.35, 1, 0x3aa86a], [6.6, -8.35, 1, 0xd8dde6]]) {   // carros estacionados junto ao meio-fio
      const ry = s[2] ? 0 : Math.PI / 2, o = { c: s[3], c2: s[3] }, at = (d, w) => [s[0] + Math.cos(ry) * d + Math.sin(ry) * w, s[1] - Math.sin(ry) * d + Math.cos(ry) * w]; pv.add(cenCarBody(), TM(s[0], 0, s[1], 0, ry, 0, 0.86), o); pv.add(cenCarGlass(), TM(s[0], 0, s[1], 0, ry, 0, 0.86), { c: 0x141c2c, c2: 0x5f7ea6 }); pv.add(new RoundedBoxGeometry(0.72, 0.05, 0.6, 1, 0.02), TM(...(() => { const q = at(-0.1, 0); return [q[0], 0.8, q[1]]; })(), 0, ry), o); for (const a of [-0.6, 0.6]) for (const b of [-0.38, 0.38]) { const q = at(a, b); pv.add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), TM(q[0], 0.17, q[1], 0, ry + Math.PI / 2, Math.PI / 2), { c: 0x14161c }); } sh(s[0], s[1], s[2] ? 1.9 : 0.8, s[2] ? 0.8 : 1.9, 0, 0.75);
    }
    for (const s of [[-8.4, -2.9], [8.5, 2.9], [8.5, -6.4], [-8.5, 6.4]]) { cenCyl(pv, 0.17, 0.21, 0.5, s[0], 0, s[1], { c: 0x2f7a4a, c2: 0x5fc284 }, 10); pv.add(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 10), TM(s[0], 0.53, s[1]), { c: 0x1f4a30 }); sh(s[0], s[1], 0.36, 0.36); } for (const s of [[-8.4, 1.2], [8.4, 0.7]]) { cenCyl(pv, 0.13, 0.11, 0.42, s[0], 0, s[1], { c: 0xc62828, c2: 0xff6a58 }, 9); pv.add(GEO.sph, TM(s[0], 0.46, s[1], 0, 0, 0, 0.12), { c: 0xff5a4a }); for (const e of [-1, 1]) pv.add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 7), TM(s[0], 0.3, s[1] + e * 0.14, Math.PI / 2), { c: 0xffd34a }); sh(s[0], s[1], 0.25, 0.25); }
    for (const s of [[-8.5, -5.8, 0], [8.5, 5.6, 0], [-6.2, 8, 1]]) { const w = s[2] ? 1.3 : 0.4, d = s[2] ? 0.4 : 1.3; for (let k = -1; k < 2; k++) cenBox(pv, s[2] ? w : 0.11, 0.05, s[2] ? 0.11 : d, s[0] + (s[2] ? 0 : k * 0.14), 0.32, s[1] + (s[2] ? k * 0.14 : 0), { c: 0x8a5a32, c2: 0xc48a54 }); for (const e of [-1, 1]) cenBox(pv, s[2] ? 0.08 : 0.36, 0.32, s[2] ? 0.36 : 0.08, s[0] + (s[2] ? e * 0.5 : 0), 0, s[1] + (s[2] ? 0 : e * 0.5), iron); sh(s[0], s[1], w, d); }   // bancos
    for (const s of [[-10.4, -8.2], [-6, -8.2], [2.2, -8.1], [9.6, -7.9], [-10.8, 7.3], [10.8, 7.3], [-1, 8.5], [8.2, 8.9]]) { cenBox(pv, 0.7, 0.16, 0.7, s[0], 0, s[1], { c: 0x6f7686, c2: 0xa8b0c0 }); cenCyl(pv, 0.07, 0.05, 0.8, s[0], 0.1, s[1], { c: 0x5a4030 }, 6); for (let k = 0; k < 3; k++) pv.add(blobGeo(r, 1, 0.1), TM(s[0] + (k - 1) * 0.2, 1.05 + (k & 1) * 0.26, s[1] + (k - 1) * 0.1, 0, k, 0, 0.42), { c: 0x1f5a3c, c2: 0x5fae6a }); sh(s[0], s[1], 0.9, 0.9); }   // arvores em canteiros
    for (const sx of [-1, 1]) {   // cancela aberta, pilares zebrados e semaforo: a rua entra de um lado e sai do outro
      for (const e of [-1, 1]) { const Z = gz + e * (CEN_GATE + 0.14); for (let k = 0; k < 5; k++) cenBox(pv, 1.16, 0.22, 0.28, sx * 7, k * 0.22, Z, { c: k & 1 ? 0x1c1d24 : 0xffc928 }); cenBox(pv, 1.24, 0.08, 0.36, sx * 7, 1.1, Z, { c: 0xb8bcc8 }); C.gate.push([sx * 7, 1.26, Z]); cenCyl(pv, 0.09, 0.08, 0.14, sx * 7, 1.18, Z, { c: 0xff4a3a }, 8); }
      for (let k = 0; k < 6; k++) { const a = 1.12, q = 0.16 + k * 0.27; pv.add(new THREE.BoxGeometry(0.08, 0.27, 0.1), TM(sx * 7.72, 0.45 + Math.sin(a) * q, gz - CEN_GATE - 0.2 - Math.cos(a) * q, -(Math.PI / 2 - a)), { c: k & 1 ? 0xf4f0e6 : 0xd6281e }); } cenBox(pv, 0.3, 0.62, 0.3, sx * 7.72, 0, gz - CEN_GATE - 0.16, { c: 0xffc928, c2: 0xffe07a });
      cenCyl(pv, 0.055, 0.05, 1.7, sx * 7.85, 0, gz + 1.2, iron, 7); cenBox(pv, 0.24, 0.66, 0.2, sx * 7.85, 1.45, gz + 1.2, { c: 0x181a22 }); C.sem = C.sem || []; C.sem.push([sx * 7.85, gz + 1.34]);
    }
    for (const q of [[-10.95, 2.05, -4.6, 1.0, 0.2, 0.62, 1], [-10.95, 2.0, 2.4, 0.15, 0.9, 1.0, 1], [10.95, 2.0, -5, 1.0, 0.75, 0.15, 1], [10.95, 2.05, 3.4, 0.4, 1.0, 0.4, 1], [-13, 4.4, -9.1, 0.2, 0.85, 1.0, 0], [-3.6, 3.9, -9.5, 1.0, 0.25, 0.55, 0], [5.4, 4.2, -9.5, 1.0, 0.8, 0.2, 0], [0.8, 6.2, -9.9, 0.5, 0.5, 1.0, 0]]) C.neon.push(q.concat(r() * 6));
    for (const q of C.neon) { const c = new THREE.Color(q[3], q[4], q[5]).getHex(), v = q[6], w = v ? 0.12 : 1.9, d = v ? 1.2 : 0.12; cenBox(pv, w, 0.62, d, q[0], q[1] - 0.31, q[2], { c: 0x14161f }); for (let k = 0; k < 4; k++) cenBox(pv, v ? 0.16 : 0.3, 0.3 + (k & 1) * 0.1, v ? 0.18 : 0.16, q[0] + (v ? 0 : (k - 1.5) * 0.44), q[1] - 0.18, q[2] + (v ? (k - 1.5) * 0.28 : 0), { c }); }   // letreiros
    paint = x => {
      x.fillStyle = '#3b4152'; x.fillRect(-17, -14, 34, 28); for (let i = 0; i < 60; i++) cenBlob(x, r() * 34 - 17, r() * 28 - 14, 0.8 + r() * 2.4, r() < 0.5 ? 'rgba(130,145,180,.16)' : 'rgba(0,0,14,.26)');
      const walk = (a, b, w, h) => { x.fillStyle = 'rgba(10,12,24,.7)'; x.fillRect(a - 0.08, b - 0.04, w + 0.16, h + 0.16); x.fillStyle = '#9aa0b2'; x.fillRect(a - 0.05, b - 0.05, w + 0.1, h + 0.1); x.fillStyle = '#5c6378'; x.fillRect(a + 0.08, b + 0.08, w - 0.16, h - 0.16); x.save(); x.beginPath(); x.rect(a + 0.08, b + 0.08, w - 0.16, h - 0.16); x.clip(); for (let j = 0; j < h / 0.6; j++) for (let i = 0; i < w / 0.6; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '16,20,44'},${r() * 0.09})`; x.fillRect(a + i * 0.6, b + j * 0.6, 0.6, 0.6); } x.fillStyle = 'rgba(28,32,52,.5)'; for (let i = 0; i < w / 0.6; i++) x.fillRect(a + i * 0.6, b, 0.035, h); for (let i = 0; i < h / 0.6; i++) x.fillRect(a, b + i * 0.6, w, 0.035); x.restore(); };
      const gz = wz(CAR_Y); walk(-8.7, -7.7, 17.4, 15.6);   // calcada do quarteirao
      for (const s of [-1, 1]) { const a = s < 0 ? -17 : 10.6; walk(a, -14, 6.4, 5.9 + 1.0 + 0.0); walk(a, gz + 1.0, 6.4, 13.8); walk(a, -8.2, 6.4, gz - 1.0 + 8.2); } walk(-17, -14, 34, 4.6); walk(-17, 9.7, 34, 4.3);
      x.fillStyle = '#343946'; x.fillRect(-17, gz - 0.62, 34, 1.24); x.fillStyle = '#f0cc3c'; for (const e of [-0.6, 0.54]) x.fillRect(-17, gz + e, 34, 0.06); x.fillStyle = 'rgba(245,245,240,.85)'; for (let a = -17; a < 17; a++) x.fillRect(a + 0.2, gz - 0.04, 0.6, 0.08); x.fillStyle = 'rgba(10,11,18,.3)'; for (const e of [-0.36, 0.22]) x.fillRect(-17, gz + e, 34, 0.15);
      x.fillStyle = 'rgba(240,204,60,.85)'; for (const s of [-9.68, 9.64]) for (let b = -9; b < 9.6; b += 0.9) if (Math.abs(b + 0.2 - gz) > 1) x.fillRect(s, b, 0.07, 0.5); for (let a = -16; a < 16; a += 0.9) { x.fillRect(a, -8.75, 0.5, 0.07); x.fillRect(a, 8.75, 0.5, 0.07); }
      x.fillStyle = 'rgba(244,244,240,.85)'; for (const s of [-10.45, 8.85]) for (const b of [gz - 1.75, gz + 1.0]) for (let k = 0; k < 5; k++) x.fillRect(s + k * 0.36, b, 0.2, 0.7);   // travessias
      for (let i = 0; i < 26; i++) { const s = r() < 0.5 ? -1 : 1, a = r() < 0.6 ? s * (8.9 + r() * 1.5) : r() * 24 - 12, b = Math.abs(a) > 8.8 ? r() * 20 - 10 : (r() < 0.5 ? -8.8 : 8.9), q = 0.3 + r() * 0.5, cl = ['255,70,150', '60,220,255', '255,185,80', '120,255,150'][i & 3]; x.fillStyle = 'rgba(16,22,44,.75)'; x.beginPath(); for (let k = 0; k < 12; k++) { const an = k / 12 * 6.283, z = q * (0.7 + r() * 0.5); x.lineTo(a + Math.cos(an) * z, b + Math.sin(an) * z * 0.6); } x.fill(); cenBlob(x, a, b, q * 0.8, `rgba(${cl},.6)`, 0.45); }   // pocas com neon
      for (const q of [[-9.7, -3.8], [9.7, 5], [0, -8.7]]) { x.fillStyle = '#20242e'; x.beginPath(); x.arc(q[0], q[1], 0.3, 0, 7); x.fill(); x.strokeStyle = '#8a92a4'; x.lineWidth = 0.05; x.stroke(); }
    };
    // transito da avenida em volta do quarteirao: 4 carros dando a volta, cada um no seu sentido
    const tb = new GB(); tb.add(cenCarBody(), TM(0, 0, 0, 0, 0, 0, 0.86), { c: 0xffffff }); tb.add(cenCarGlass(), TM(0, 0, 0, 0, 0, 0, 0.86), { c: 0x141c2c, c2: 0x5f7ea6 }); tb.add(new RoundedBoxGeometry(0.72, 0.05, 0.6, 1, 0.02), TM(-0.1, 0.8, 0), { c: 0xffffff }); const tg = tb.build({ uv: false }), tm = new THREE.InstancedMesh(tg, dynM, 4); tr.push(tg); tr.push(tm); tm.frustumCulled = false; tm.userData.dyn = 1; root.add(tm); [0xffb020, 0xe8ecf4, 0x3aa0ff, 0xff5a6a].forEach((c, i) => tm.setColorAt(i, P.C.setHex(c)));
    const lap = (s, o) => { const A = 20.4, B = 17.8; s = ((s % (2 * (A + B))) + 2 * (A + B)) % (2 * (A + B)); const X = A / 2 + o, Z = B / 2 + o * 0.6; return s < A ? [lerp(-X, X, s / A), -Z, 0] : s < A + B ? [X, lerp(-Z, Z, (s - A) / B), -Math.PI / 2] : s < 2 * A + B ? [lerp(X, -X, (s - A - B) / A), Z, Math.PI] : [-X, lerp(Z, -Z, (s - 2 * A - B) / B), Math.PI / 2]; };
    C.anim = t => { for (let i = 0; i < 4; i++) { const k = i & 1 ? -1 : 1, q = lap(t * 2.6 * k + i * 19.1, k * 0.36 - 0.02), D = P.O; D.position.set(q[0], 0, q[1]); D.rotation.set(0, q[2] + (k < 0 ? Math.PI : 0), 0); D.scale.setScalar(1); D.updateMatrix(); tm.setMatrixAt(i, D.matrix); const c = Math.cos(D.rotation.y), s = -Math.sin(D.rotation.y); qA(q[0] + c * 1.9, 0.05, q[1] + s * 1.9, 2.6, 1, 0.92, 0.66, 0.4, 0, 0, 0); for (const e of [-0.28, 0.28]) { qA(q[0] + c * 0.98 - s * e, 0.34, q[1] + s * 0.98 + c * e, 0.6, 1, 0.95, 0.75, 1, 0, 0, 1); qA(q[0] - c * 0.98 - s * e, 0.36, q[1] - s * 0.98 + c * e, 0.42, 1, 0.1, 0.08, 0.9, 0, 0, 1); } } tm.instanceMatrix.needsUpdate = true; };
    C.amb = (t, dt) => {   // tudo com brilho falso, sem luzes de verdade
      for (const q of C.lamp) qA(q[0], q[1] || 0.05, q[2], q[3], q[4], q[5], q[6], q[7], 0, 0, q[1] ? 1 : 0);
      for (const q of C.top) if (Math.sin(t * 2.4 + q[3]) > 0) qA(q[0], q[1], q[2], 0.9, 1, 0.1, 0.08, 0.95, 0, 0, 1);
      const cs = V.ph === 'play' ? carState(V.el) : { w: 0 }; for (const q of C.sem) { const y = cs.w ? (cs.on ? 1.98 : 1.78) : 1.57, c = cs.w ? (cs.on ? [1, 0.12, 0.08] : [1, 0.7, 0.1]) : [0.2, 1, 0.4]; qA(q[0], y, q[1], 0.55, c[0], c[1], c[2], 1, 0, 0, 1); qA(q[0], 0.05, q[1] + 0.5, 1.8, c[0], c[1], c[2], 0.22, 0, 0, 0); }   // semaforo: amarelo avisa, vermelho quando o carro passa
      if (cs.w && Math.sin(t * 14) > 0) for (const q of C.gate) qA(q[0], q[1], q[2], 1.3, 1, 0.12, 0.06, 1, 0, 0, 1);
      for (const q of [[-9.7, -3.8], [9.7, 5]]) if (Math.random() < dt * 4) pSpawn(1, q[0] + rnd(0.15), 0.05, q[1] + rnd(0.15), 0.25, 0.7, rnd(0.1), 2.2, 0.16, 0.6, 0.75);   // vapor do bueiro
      if (!G.lo && Math.random() < dt * 90) pSpawn(1, rnd(11), 6, rnd(8), 0.6, -9, 0.3, 0.7, 0.035, 0.03, [1.6, 1.8, 2.2, 0.55]);   // chuva fina
      qA(-9, 13, -22, 5, 0.9, 0.95, 1.0, 0.95, 0, 0, 1); qA(-9, 13, -22, 12, 0.5, 0.6, 1.0, 0.18, 0, 0, 1);
    };
  }
  cenSouth(m, pv, px, pa, r, sh, C.boat); cenFade(root, tr); cenApron(root, tr, r, ao, paint);
  const wm = mkMat(tr, { c: m === 3 ? cenTint(texWall(m), '#d4886a') : texWall(m), vc: true, rough: 0.9, nk: 2 }), wg = gw.build(); tr.push(wg); const wall = new THREE.Mesh(wg, wm); wall.castShadow = wall.receiveShadow = true; root.add(wall);
  { const g = gc.build(); tr.push(g); const o = new THREE.Mesh(g, mkMat(tr, { c: m === 3 ? cenTint(texCap(m), '#dc8f70') : texCap(m), vc: true, rough: 0.85, nk: 1.6 })); o.castShadow = o.receiveShadow = true; root.add(o); }
  if (px.count) { const [c, e] = cenAtlas(m), g = px.build(), mt = mkMat(tr, { c, clamp: 1, vc: true, rough: 0.85 }); tr.push(g); mt.map.repeat.set(1, 1); if (e) { const et = ctex(e); tr.push(et); mt.emissiveMap = et; mt.emissive.set(0xffffff); mt.emissiveIntensity = m === 7 ? 1.0 : 0.7; } const o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; root.add(o); }
  if (pv.count) { const g = pv.build({ uv: false }); tr.push(g); const o = new THREE.Mesh(g, mkMat(tr, { vc: true, rough: 0.85 })); o.castShadow = o.receiveShadow = true; root.add(o); }
  if (pa.count) { const g = pa.build({ sway: true }); tr.push(g); const o = new THREE.Mesh(g, swayPatch(mkMat(tr, { tex: folAtlas(), vc: true, at: 0.42, rough: 0.9 }))); o.receiveShadow = true; root.add(o); }
  root.traverse(o => { if (!o.userData.dyn) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
}

function themeFree(C) { for (const o of C.trash) o.dispose(); if (C.envRT) C.envRT.dispose(); }
function themeCache(m) {
  let C = G.TC[m]; if (C && C.lo === G.lo) return C;
  for (let i = 0; i < G.TC.length; i++) if (G.TC[i]) { themeFree(G.TC[i]); G.TC[i] = null; }   // só um tema fica na GPU
  geos(); const T = THEMES[m], tr = [], r = mulberry(400 + m); C = { T, lo: G.lo, trash: tr, anim: null, amb: null };
  C.envRT = makeEnv(T); C.env = C.envRT.texture;
  C.floorMat = mkMat(tr, { c: m === 3 ? cenTint(paintFloor(m, mapTiles(m)), '#d8b48c') : paintFloor(m, mapTiles(m)), clamp: 1, rough: [0.92, 0.95, 0.9, 0.92, 0.72, 0.94, 0.5, 0.55][m], nk: [1.1, 1.3, 0.9, 1.7, 2.2, 0.9, 0.5, 1.4][m] });
  C.pillarMat = mkMat(tr, { c: m === 3 ? cenTint(texPillar(m), 'rgba(255,240,205,.22)', 'screen') : texPillar(m), vc: true, rough: [0.85, 0.9, 0.95, 0.9, 0.8, 0.7, 0.7, 0.9][m], nk: 2 }); C.pillarGeo = pillarGeo(m, r); tr.push(C.pillarGeo);
  C.blockMat = mkMat(tr, { c: texBlock(m), vc: true, rough: [0.85, 0.8, 0.85, 0.7, 0.75, 0.7, 0.8, 0.9][m], nk: 2 }); C.blockGeo = blockGeo(m); tr.push(C.blockGeo); C.blockRound = m === 3;
  C.debris = [0xb9854a, 0xb9854a, 0xe8e4da, 0xc0623a, 0x8a5a30, 0xb98a58, 0xcea874, 0xc89a62][m];
  buildScenery(m, C, tr, r);
  G.TC[m] = C; return C;
}

function arenaFree() {
  if (!G.arena) return;
  for (const C of G.TC) if (C && C.root.parent) C.root.parent.remove(C.root);
  G.arena.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); scene.remove(G.arena); G.arena = null;
  for (const o of G.trash) o.dispose(); G.trash.length = 0;
}
function buildArena() {
  const m = V.map; arenaFree(); const C = themeCache(m), T = C.T;
  for (const o of G.bombs.values()) bombFree(o); G.bombs.clear();
  for (const o of G.pus.values()) puFree(o); G.pus.clear();
  G.flames.clear(); G.blocks.fill(null); G.burning.length = 0; G.solids.length = 0; G.tiles.length = 0;
  for (const d of G.decals) d.t = 0; for (const q of G.rings) q.t = 1; for (const q of G.flashes) q.t = 0; P.n = 0; G.stars.length = 0; for (const q of G.puFly) puFree(q.m); G.puFly.length = 0; P.chk.geometry = fxChunkGeo(m); P.chk.material.map = C.blockMat.map || P.chk.material.map;
  for (const c of G.chars) if (c) { c.alive = false; c.dead = 0; c.g.visible = false; } if (G.trophy) G.trophy.visible = false;
  if (G.hk) for (const h of G.hk) if (h) h.on = h.rope.visible = h.head.visible = false;
  const A = G.arena = new THREE.Group(); scene.add(A);
  scene.background = new THREE.Color(T.sky[1]).lerp(new THREE.Color(T.sky[0]), 0.55); scene.fog = new THREE.Fog(T.fog, 34, 90); scene.environment = C.env;
  sun.color.set(T.sun); sun.intensity = T.sunI * (G.lo ? 1.06 : 1); sun.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]).normalize().multiplyScalar(19); hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2] * (G.lo ? 3.3 : 1); ren.toneMappingExposure = T.exp;
  A.add(C.root);
  const floor = new THREE.Mesh(GEO.floor, C.floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; A.add(floor);
  const D = P.O, r = mulberry(V.epoch * 7 + 3);
  const pil = G.pil = new THREE.InstancedMesh(C.pillarGeo, C.pillarMat, 30); pil.visible = !Vit.run; let k = 0;
  for (let y = 1; y < GH; y += 2) for (let x = 1; x < GW; x += 2) { D.position.set(wx(x), 0.42, wz(y)); D.rotation.set(0, m === 1 ? r() * 6 : m === 6 ? ((r() * 4) | 0) * Math.PI / 2 : m === 2 ? ((r() * 4) | 0) * Math.PI / 2 : 0, 0); const s = V.boss && x > 3 && x < 9 && y > 3 && y < 7 ? 0.001 : m === 1 ? 0.92 + r() * 0.16 : 1; D.scale.set(s, s, s); D.updateMatrix(); pil.setMatrixAt(k++, D.matrix); }
  pil.castShadow = pil.receiveShadow = true; A.add(pil);
  const bim = G.blockIM = new THREE.InstancedMesh(C.blockGeo, C.blockMat, N); bim.castShadow = bim.receiveShadow = true; bim.frustumCulled = false; bim.setColorAt(0, P.C.setRGB(1, 1, 1)); bim.count = 0; A.add(bim); if (!G.blockRot) { G.blockRot = new Float32Array(N); G.bSlot = new Int16Array(N); G.bCell = new Int16Array(N); } G.bSlot.fill(-1);
  for (let c = 0; c < N; c++) if (V.grid[c] === BLOCK || V.grid[c] === BURN) addBlock(c, C, r);
  if (!G.solidMat) { const sc = cv(128, 128), x = sc.getContext('2d'); x.fillStyle = '#2a2d35'; x.fillRect(0, 0, 128, 128); speck(x, 128, 128, 500, mulberry(9), 0.03, 0.1, 1, 3); x.strokeStyle = '#ff3b30'; x.lineWidth = 8; x.strokeRect(10, 10, 108, 108); x.fillStyle = '#ff3b30'; x.beginPath(); x.moveTo(64, 34); x.lineTo(94, 90); x.lineTo(34, 90); x.fill(); G.solidMat = new THREE.MeshStandardMaterial({ map: ctex(sc), roughness: 0.4, metalness: 0.6 }); }
  const sim = G.solidIM = new THREE.InstancedMesh(GEO.solid, G.solidMat, N); sim.castShadow = sim.receiveShadow = true; sim.frustumCulled = false; sim.count = 0; sim.visible = false; A.add(sim);
  for (let c = 0; c < N; c++) if (V.grid[c] === SOLID) addSolid(c, false);
  // peças especiais
  const tl = V.tiles;
  if (tl.conv.length) {
    if (!G.convTex) { const cc = cv(64, 64), x = cc.getContext('2d'); x.fillStyle = '#1d2026'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#f5c400'; x.lineWidth = 7; x.lineJoin = 'miter'; for (const y of [26, 58]) { x.beginPath(); x.moveTo(12, y); x.lineTo(32, y - 18); x.lineTo(52, y); x.stroke(); } G.convTex = ctex(cc); G.convMat = new THREE.MeshLambertMaterial({ map: G.convTex }); }
    for (const c of tl.conv) { const p = new THREE.Mesh(GEO.plane, G.convMat); p.rotation.set(-Math.PI / 2, 0, [Math.PI, Math.PI / 2, 0, -Math.PI / 2][c[2]]); p.scale.set(0.92, 0.92, 1); p.receiveShadow = true; p.position.set(wx(c[0]), 0.012, wz(c[1])); A.add(p); }
  }
  if (!G.teleMat) G.teleMat = [0x29d3ff, 0xff4dd2].map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), toneMapped: false }));
  for (const s of tl.tele) for (const q of [[s[0], s[1]], [s[2], s[3]]]) { const k2 = s[0] === 0 || s[0] === 2 ? 0 : 1, t = new THREE.Mesh(GEO.torus, G.teleMat[k2]); t.rotation.x = Math.PI / 2; t.position.set(wx(q[0]), 0.07, wz(q[1])); A.add(t); G.tiles.push({ k: 't', t, c: k2, x: wx(q[0]), z: wz(q[1]) }); }
  if (tl.spk.length) {
    if (!G.spkMat) G.spkMat = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: 0.3, metalness: 0.85 });
    for (const s of tl.spk) { const h = new THREE.Mesh(GEO.spk5, G.spkMat); h.castShadow = true; h.position.set(wx(s[0]), -0.52, wz(s[1])); A.add(h); G.tiles.push({ k: 's', h, x: s[0], y: s[1], st: 0 }); }
  }
  G.rGrid.set(V.grid); G.epoch = V.epoch; G.map = V.map; G.youT = 4; G.arenaT = G.time; G.sclT = 0; G.sclN = 0; shadowDirty(0.3);
  gfxWarm();
}
// blocos e blocos de aço em InstancedMesh compactado: só as instâncias que existem são desenhadas
function setBlock(c, s, rot) { const k = G.bSlot[c]; if (k < 0) return; const D = P.O; D.position.set(wx(c % GW), 0.41, wz((c / GW) | 0)); D.rotation.set(0, rot, 0); D.scale.set(s, s, s); D.updateMatrix(); G.blockIM.setMatrixAt(k, D.matrix); G.blockIM.instanceMatrix.needsUpdate = true; }
function addBlock(c, C, r) { const im = G.blockIM; let k = G.bSlot[c]; if (k < 0) { k = im.count++; G.bSlot[c] = k; G.bCell[k] = c; } const rot = G.blockRot[c] = ((r() * 4) | 0) * Math.PI / 2 + (C.blockRound ? r() * 6 : 0), v = 0.84 + r() * 0.24, w = (r() - 0.5) * 0.09; im.setColorAt(k, P.C.setRGB(v + w, v, v - w)); im.instanceColor.needsUpdate = true; setBlock(c, 1, rot); G.blocks[c] = 1; }
function blkDel(c) { const im = G.blockIM, k = G.bSlot[c]; if (k < 0) return; const l = --im.count; if (k !== l) { im.instanceMatrix.array.copyWithin(k * 16, l * 16, l * 16 + 16); im.instanceColor.array.copyWithin(k * 3, l * 3, l * 3 + 3); const cl = G.bCell[l]; G.bSlot[cl] = k; G.bCell[k] = cl; } G.bSlot[c] = -1; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
function setSolid(k, c, y) { P.M.makeTranslation(wx(c % GW), y, wz((c / GW) | 0)); G.solidIM.setMatrixAt(k, P.M); G.solidIM.instanceMatrix.needsUpdate = true; }
function addSolid(c, drop) { const im = G.solidIM, k = im.count++; im.visible = true; setSolid(k, c, drop ? 9 : 0.45); if (drop) G.solids.push({ s: k, c, y: 9, v: 0 }); }
// sombra do sol só dos objetos parados: o mapa de sombra é redesenhado quando a grade muda (no máx. 10x por segundo)
function shadowDirty(dur) { G.shUntil = Math.max(G.shUntil, G.time + dur); G.shPend = true; }
// primeira explosão sem engasgo: compila os shaders e desenha 1 quadro com tudo o que pode aparecer na partida
function gfxWarm() {
  const L = [Q.A.mesh, Q.N.mesh, FL.mesh, P.deb, P.chk, G.solidIM, Q.S.mesh].concat(G.warm), st = L.map(o => o.visible), ic = [Q.A.g.instanceCount, Q.N.g.instanceCount, FL.g.instanceCount, P.deb.count, P.chk.count, G.solidIM.count, Q.S.g.instanceCount];
  for (const o of L) o.visible = true; Q.A.g.instanceCount = Math.max(1, ic[0]); Q.N.g.instanceCount = Math.max(1, ic[1]); FL.g.instanceCount = Math.max(1, ic[2]); P.deb.count = Math.max(1, ic[3]); P.chk.count = Math.max(1, ic[4]); G.solidIM.count = Math.max(1, ic[5]); Q.S.g.instanceCount = Math.max(1, ic[6]);
  try { ren.compile(scene, cam); ren.shadowMap.needsUpdate = true; gfxRender(); } catch (e) { console.warn('warm-up', e); }
  L.forEach((o, i) => { o.visible = st[i]; }); Q.A.g.instanceCount = ic[0]; Q.N.g.instanceCount = ic[1]; FL.g.instanceCount = ic[2]; P.deb.count = ic[3]; P.chk.count = ic[4]; G.solidIM.count = ic[5]; Q.S.g.instanceCount = ic[6]; ren.shadowMap.needsUpdate = true;
}

let _fxTex = null;
// atlas dos efeitos (8 células): brilho radial, anel, seta, quadrado arredondado, tufo de fumaça, clarão em estrela, fuligem, brilho de 4 pontas
function fxAtlas() {
  if (_fxTex) return _fxTex; const c = cv(1024, 128), x = c.getContext('2d'); x.scale(2, 2); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 64);
  let g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#8a8a8a'); g.addColorStop(0.7, '#2a2a2a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(96, 32, 24, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 11; x.beginPath(); x.arc(96, 32, 24, 0, 7); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(160, 56); x.lineTo(138, 14); x.lineTo(160, 22); x.lineTo(182, 14); x.closePath(); x.fill();
  x.fillStyle = '#fff'; rr(x, 198, 6, 52, 52, 9); x.fill(); fxAtlas2(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return _fxTex = t;
}

function fxAtlas2(x) {
  const r = mulberry(77), cell = (i, f) => { x.save(); x.beginPath(); x.rect(i * 64 + 1, 1, 62, 62); x.clip(); x.translate(i * 64 + 32, 32); f(); x.restore(); };
  const dot = (a, b, rad, v, soft) => { const g = x.createRadialGradient(a, b, rad * soft, a, b, rad); g.addColorStop(0, `rgba(255,255,255,${v})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(a, b, rad, 0, 7); x.fill(); };
  cell(4, () => { dot(0, 0, 25, 0.75, 0.2); for (let k = 0; k < 13; k++) { const a = k * 0.483 * 2, d = 9 + r() * 7; dot(Math.cos(a) * d, Math.sin(a) * d, 9 + r() * 6, 0.55, 0.35); } for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = r() * 15; x.globalCompositeOperation = 'destination-out'; dot(Math.cos(a) * d, Math.sin(a) * d, 4 + r() * 5, 0.2, 0.1); x.globalCompositeOperation = 'source-over'; } });
  cell(5, () => { for (let k = 0; k < 15; k++) { const a = k / 15 * 6.283 + rnd2(r) * 0.16, L = k & 1 ? 17 + r() * 6 : 25 + r() * 6, w = 0.13 + r() * 0.07, g = x.createRadialGradient(0, 0, 2, 0, 0, L); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(Math.cos(a - w) * 6, Math.sin(a - w) * 6); x.lineTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + w) * 6, Math.sin(a + w) * 6); x.fill(); } dot(0, 0, 18, 1, 0.3); });
  cell(6, () => { dot(0, 0, 25, 0.9, 0.35); for (let k = 0; k < 22; k++) { const a = r() * 6.283, d = 12 + r() * 13; dot(Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 5, 0.5, 0.2); } });
  cell(7, () => { for (const q of [0, 1.5708]) { x.save(); x.rotate(q); const g = x.createLinearGradient(-29, 0, 29, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-29, 0); x.quadraticCurveTo(-4, -1, 0, -6); x.quadraticCurveTo(4, -1, 29, 0); x.quadraticCurveTo(4, 1, 0, 6); x.quadraticCurveTo(-4, 1, -29, 0); x.fill(); x.restore(); } dot(0, 0, 11, 0.9, 0.1); });
}
const rnd2 = r => (r() - 0.5) * 2;
// ---------- ícones ----------
const PU_BG = ['#3a3f4f', '#c0271d', '#b08a00', '#0e5ea8', '#1f7a3c', '#7a22b5', '#c2185b', '#2a1a3a', '#d9541e', '#3a4a00', '#3b2a6b', '#0d6b7a', '#7a5a00', '#7a5a00', '#1f6b3a', '#5a2a8a', '#8f1230'];
function drawIcon(x, t) {
  x.lineJoin = 'round'; x.lineCap = 'round';
  const circ = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  if (t === 0) { x.fillStyle = '#14151b'; circ(0, 8, 30); x.fillStyle = '#5b606d'; x.fillRect(-8, -32, 16, 13); x.strokeStyle = '#d9b06f'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -32); x.quadraticCurveTo(10, -48, 24, -40); x.stroke(); x.fillStyle = '#ffb300'; circ(26, -40, 7); x.fillStyle = 'rgba(255,255,255,.35)'; circ(-11, -3, 8); }
  if (t === 1 || t === 5) { x.fillStyle = '#ff6a1f'; x.beginPath(); x.moveTo(0, -44); x.bezierCurveTo(28, -14, 36, 8, 22, 28); x.bezierCurveTo(12, 44, -12, 44, -22, 28); x.bezierCurveTo(-36, 6, -14, -6, -12, -24); x.bezierCurveTo(-4, -14, 0, -22, 0, -44); x.fill(); x.fillStyle = '#ffe14d'; x.beginPath(); x.moveTo(0, -10); x.bezierCurveTo(14, 4, 16, 18, 8, 28); x.bezierCurveTo(2, 36, -8, 34, -11, 26); x.bezierCurveTo(-16, 14, -4, 6, 0, -10); x.fill(); }
  if (t === 5) { x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.moveTo(-42, 0); x.lineTo(40, 0); x.stroke(); x.beginPath(); x.moveTo(24, -14); x.lineTo(42, 0); x.lineTo(24, 14); x.stroke(); }
  if (t === 2) { x.fillStyle = '#ffe14d'; x.strokeStyle = '#7a5b00'; x.lineWidth = 4; x.beginPath(); x.moveTo(10, -46); x.lineTo(-24, 6); x.lineTo(-3, 6); x.lineTo(-12, 46); x.lineTo(26, -10); x.lineTo(5, -10); x.closePath(); x.fill(); x.stroke(); }
  if (t === 3) { x.fillStyle = '#4fc3ff'; x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, -42); x.lineTo(32, -28); x.lineTo(32, 2); x.bezierCurveTo(32, 24, 16, 38, 0, 44); x.bezierCurveTo(-16, 38, -32, 24, -32, 2); x.lineTo(-32, -28); x.closePath(); x.fill(); x.stroke(); }
  if (t === 7) { x.fillStyle = '#f2efe6'; x.strokeStyle = '#1a1020'; x.lineWidth = 5; x.beginPath(); x.arc(0, -8, 32, 0, 7); x.fill(); x.stroke(); x.beginPath(); if (x.roundRect) x.roundRect(-18, 14, 36, 24, 6); else x.rect(-18, 14, 36, 24); x.fill(); x.stroke(); x.fillStyle = '#1a1020'; circ(-13, -8, 9); circ(13, -8, 9); x.beginPath(); x.moveTo(0, 4); x.lineTo(-5, 13); x.lineTo(5, 13); x.fill(); for (const q of [-8, 0, 8]) { x.beginPath(); x.moveTo(q, 18); x.lineTo(q, 34); x.stroke(); } }
  if (t === 8) { x.fillStyle = '#ffd9b0'; x.strokeStyle = '#5a2a10'; x.lineWidth = 5; const rr = (a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); x.fill(); x.stroke(); }; rr(-34, -6, 30, 34, 8); for (let k = 0; k < 4; k++) rr(-30 + k * 16, -32, 15, 34, 7); rr(-36, 2, 62, 30, 10); x.strokeStyle = '#fff'; x.lineWidth = 6; for (const q of [-30, -12, 6]) { x.beginPath(); x.moveTo(34, q); x.lineTo(46, q - 4); x.stroke(); } }
  if (t === 9) { x.fillStyle = '#d8ff3a'; for (let k = 0; k < 3; k++) { const a0 = -Math.PI / 2 + k * 2 * Math.PI / 3 - 0.52; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 44, a0, a0 + 1.04); x.closePath(); x.fill(); } x.globalCompositeOperation = 'destination-out'; circ(0, 0, 15); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#d8ff3a'; circ(0, 0, 9); }
  if (t === 11) { x.fillStyle = '#0a0a12'; circ(0, 2, 27); for (let k = 0; k < 9; k++) { const a = k * 0.698 + 0.2, r = 30 + (k % 3) * 9; circ(Math.cos(a) * r, 2 + Math.sin(a) * r, 8 - (k % 3) * 1.6); x.lineWidth = 9; x.strokeStyle = '#0a0a12'; x.beginPath(); x.moveTo(0, 2); x.lineTo(Math.cos(a) * r, 2 + Math.sin(a) * r); x.stroke(); } x.fillStyle = 'rgba(255,255,255,.55)'; circ(-9, -8, 6); }
  if (t === 12) { x.save(); x.rotate(-0.5); x.fillStyle = '#ffd23d'; x.beginPath(); x.arc(0, -8, 36, 0.35, Math.PI - 0.35); x.arc(0, 4, 48, Math.PI - 0.5, 0.5, true); x.closePath(); x.fill(); x.fillStyle = '#b8860b'; x.beginPath(); x.arc(33, -16, 6, 0, 7); x.fill(); x.beginPath(); x.arc(-33, -16, 6, 0, 7); x.fill(); x.strokeStyle = '#9a7a1a'; x.lineWidth = 3; x.beginPath(); x.arc(0, -4, 40, 0.6, Math.PI - 0.6); x.stroke(); x.restore(); }
  if (t === 14) { x.strokeStyle = '#d8dde8'; x.lineWidth = 6; x.beginPath(); for (let k = 0; k <= 12; k++) { const yy = 44 - k * 3.2, xx = (k & 1 ? 1 : -1) * 16; x[k ? 'lineTo' : 'moveTo'](k === 0 || k === 12 ? 0 : xx, yy); } x.stroke(); x.fillStyle = '#14161c'; circ(0, -16, 24); x.fillStyle = 'rgba(255,255,255,.6)'; circ(-9, -25, 6); x.fillStyle = '#ffd23d'; circ(14, -40, 6); x.strokeStyle = '#ffffff'; x.lineWidth = 4; for (const sx of [-1, 1]) { x.beginPath(); x.arc(sx * 40, 20, 10, sx > 0 ? -1.2 : Math.PI - 0.4, sx > 0 ? 0.4 : Math.PI + 1.2); x.stroke(); } }
  if (t === 15) { x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k & 1 ? 21 : 46; x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, 3 + Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#ffd23d'; x.stroke(); x.fillStyle = '#ffd23d'; x.fill(); x.fillStyle = '#fff3b8'; x.beginPath(); x.ellipse(-9, -10, 8, 13, 0.5, 0, 7); x.fill(); }
  if (t === 16) { x.beginPath(); x.moveTo(0, 42); x.bezierCurveTo(-34, 16, -46, 0, -46, -16); x.bezierCurveTo(-46, -46, -10, -46, 0, -20); x.bezierCurveTo(10, -46, 46, -46, 46, -16); x.bezierCurveTo(46, 0, 34, 16, 0, 42); x.fillStyle = '#ff3d5a'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(-22, -20, 7, 11, 0.6, 0, 7); x.fill(); }
  if (t === 13) { x.fillStyle = '#ffe275'; for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a - 0.5) * 34, Math.sin(a - 0.5) * 34, Math.cos(a) * 46, Math.sin(a) * 46); x.quadraticCurveTo(Math.cos(a + 0.5) * 34, Math.sin(a + 0.5) * 34, 0, 0); x.fill(); } x.fillStyle = '#f7f3d0'; x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill(); x.fillStyle = '#c9a22a'; for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78; x.beginPath(); x.arc(Math.cos(a) * 42, Math.sin(a) * 42, 4.5, 0, 7); x.fill(); } }
  if (t === 10) { x.fillStyle = '#14151b'; x.beginPath(); x.moveTo(-44, -14); x.quadraticCurveTo(0, -30, 44, -14); x.quadraticCurveTo(40, 14, 14, 12); x.quadraticCurveTo(0, 2, -14, 12); x.quadraticCurveTo(-40, 14, -44, -14); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(-22, -5, 11, 7, 0.15, 0, 7); x.fill(); x.beginPath(); x.ellipse(22, -5, 11, 7, -0.15, 0, 7); x.fill(); x.strokeStyle = '#ffd23d'; x.lineWidth = 7; x.beginPath(); x.moveTo(-18, 34); x.lineTo(18, 34); x.moveTo(8, 24); x.lineTo(20, 34); x.lineTo(8, 44); x.stroke(); }
  if (t === 6) { x.fillStyle = '#fff'; x.strokeStyle = '#3a2030'; x.lineWidth = 5; const rr = (a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); x.fill(); x.stroke(); }; rr(-26, 14, 52, 26, 8); rr(-30, -30, 60, 52, 18); rr(-46, -8, 24, 34, 11); x.beginPath(); for (const q of [-10, 6]) { x.moveTo(q, -26); x.lineTo(q, -6); } x.stroke(); }
  if (t === 4) { x.fillStyle = '#fff'; circ(0, 0, 36); x.fillStyle = '#16171c'; x.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; x.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); } x.fill(); x.strokeStyle = '#16171c'; x.lineWidth = 4; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; x.beginPath(); x.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); x.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); x.stroke(); } x.beginPath(); x.arc(0, 0, 36, 0, 7); x.stroke(); }
}
function iconCanvas(t, size, bg) { const c = cv(size, size), x = c.getContext('2d'); if (bg) { x.fillStyle = PU_BG[t]; x.beginPath(); if (x.roundRect) x.roundRect(4, 4, size - 8, size - 8, size * 0.2); else x.rect(4, 4, size - 8, size - 8); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = size * 0.05; x.stroke(); } x.translate(size / 2, size / 2); x.scale(size / 128, size / 128); drawIcon(x, t); return c; }

// ---------- personagens ----------
function buildCharProc(ch, slot) {
  geos();
  const D = [{ skin: 0x5c3a26, top: 0xff7a1a, bot: 0x1f2a44, shoe: 0xf4f4f4, hair: 0x120d0a, sc: 1, shorts: 0, st: 0 },
  { skin: 0xf0c6a2, top: 0x12b5a4, bot: 0x20212b, shoe: 0xff5fa2, hair: 0xf2cf63, sc: 0.96, shorts: 0, st: 1 },
  { skin: 0xc48a5c, top: 0x7c4dff, bot: 0x2f3440, shoe: 0xe53935, hair: 0x24160f, sc: 0.88, shorts: 1, st: 2, acc: 0xc6ff00 },
  { skin: 0xa56d47, top: 0xffd400, bot: 0x1546c4, shoe: 0x151515, hair: 0x150e09, sc: 0.88, shorts: 1, st: 3, num: '10', numCol: '#0d3a9e' },
  { skin: 0x8a5a3c, top: 0xe0409a, bot: 0x2a2140, shoe: 0xf4f4f4, hair: 0x2a1810, sc: 0.96, shorts: 0, st: 1 },
  { skin: 0xf2c9a5, top: 0x2e9a4a, bot: 0x3a3f4a, shoe: 0xffb300, hair: 0xc8501a, sc: 1, shorts: 0, st: 0 },
  { skin: 0x6b4530, top: 0xff5a7a, bot: 0x1f2a44, shoe: 0x29d3ff, hair: 0x1a120c, sc: 0.88, shorts: 1, st: 2, acc: 0x29d3ff },
  { skin: 0xe0b088, top: 0xd12a2a, bot: 0xf5f5f5, shoe: 0x1546c4, hair: 0x4a3018, sc: 0.9, shorts: 1, st: 3, num: '7', numCol: '#ffffff' }][ch % 8], st = D.st; if (ch >= 8) D.top = parseInt(CHARS[ch].col.slice(1), 16);
  const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); rig.scale.setScalar(D.sc * 1.2);
  const M = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const skin = M(D.skin, 0.55), top = M(D.top, 0.85), bot = M(D.bot, 0.85), shoe = M(D.shoe, 0.45), hair = M(D.hair, 0.95), white = M(0xffffff, 0.4), dark = M(0x17120f, 0.5);
  const add = (geo, mat, x, y, z, par = rig, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); par.add(m); return m; };
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.24, 4, 10), armGeo = new THREE.CapsuleGeometry(0.05, 0.2, 4, 8);
  const mkLeg = sx => { const p = new THREE.Group(); p.position.set(sx * 0.085, 0.42, 0); rig.add(p); add(legGeo, D.shorts ? skin : bot, 0, -0.2, 0, p); if (D.shorts) add(new THREE.CylinderGeometry(0.086, 0.098, 0.17, 12), bot, 0, -0.06, 0, p); if (st === 3) add(new THREE.CylinderGeometry(0.073, 0.07, 0.16, 10), white, 0, -0.27, 0, p); add(new RoundedBoxGeometry(0.125, 0.085, 0.22, 2, 0.035), shoe, 0, -0.385, 0.035, p); return p; };
  const legL = mkLeg(-1), legR = mkLeg(1);
  add(new THREE.CapsuleGeometry(0.15, 0.17, 6, 14), top, 0, 0.6, 0, rig, 1, 1, 0.72);
  add(new THREE.CylinderGeometry(0.15, 0.14, 0.1, 14), bot, 0, 0.45, 0, rig, 1, 1, 0.74);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), skin, 0, 0.84, 0);
  const mkArm = sx => { const p = new THREE.Group(); p.position.set(sx * 0.2, 0.75, 0); rig.add(p); add(armGeo, (st === 0 || st === 1) ? top : skin, 0, -0.15, 0, p); if (st >= 2) add(new THREE.CapsuleGeometry(0.058, 0.07, 4, 8), top, 0, -0.06, 0, p); add(GEO.sphLo, skin, 0, -0.31, 0, p, 0.052, 0.052, 0.052); p.rotation.z = sx * 0.1; return p; };
  const armL = mkArm(-1), armR = mkArm(1);
  const head = new THREE.Group(); head.position.set(0, 1.035, 0); head.scale.setScalar(1.3); rig.add(head);
  add(GEO.sph, skin, 0, 0, 0, head, 0.16, 0.168, 0.158);
  for (const sx of [-1, 1]) { add(GEO.sphLo, white, sx * 0.058, 0.012, 0.137, head, 0.03, 0.034, 0.02).castShadow = false; add(GEO.sphLo, dark, sx * 0.058, 0.012, 0.153, head, 0.016, 0.019, 0.01).castShadow = false; add(GEO.sphLo, skin, sx * 0.158, -0.005, 0, head, 0.022, 0.035, 0.03); }
  add(GEO.sphLo, skin, 0, -0.03, 0.158, head, 0.02, 0.02, 0.02).castShadow = false;
  add(GEO.sphLo, M(0x7a2e2a, 0.5), 0, -0.082, 0.14, head, 0.042, 0.011, 0.012).castShadow = false;
  const cap = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  let board = null;
  if (st === 0) {
    const c0 = add(cap, hair, 0, 0.012, -0.008, head, 0.166, 0.172, 0.166); c0.rotation.x = -0.18;
    const tw = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.019, 0.034, 3, 6), hair, 64), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(); let k = 0;
    for (let i = 0; i < 150 && k < 64; i++) { const y = 1 - (i / 149) * 0.82, rr = Math.sqrt(1 - y * y), a = i * 2.39996; n.set(Math.cos(a) * rr, y, Math.sin(a) * rr); if (n.z > 0.55 && n.y < 0.62) continue; if (n.y < 0.3) continue; o.position.copy(n).multiplyScalar(0.18); o.position.y *= 1.04; o.quaternion.setFromUnitVectors(up, n); o.rotateY(i); o.rotateX(0.5); o.updateMatrix(); tw.setMatrixAt(k++, o.matrix); }
    tw.count = k; tw.geometry.userData.own = 1; hair.userData.own = 1; head.add(tw);
    add(new THREE.TorusGeometry(0.105, 0.05, 8, 16, Math.PI), top, 0, 0.83, -0.05, rig).rotation.set(Math.PI / 2 + 0.5, 0, Math.PI);
    add(new RoundedBoxGeometry(0.2, 0.09, 0.03, 2, 0.012), M(new THREE.Color(D.top).multiplyScalar(0.8), 0.85), 0, 0.53, 0.105);
  } else if (st === 1) {
    add(cap, hair, 0, 0.01, -0.006, head, 0.172, 0.178, 0.172).rotation.x = -0.25;
    add(GEO.sph, hair, 0, -0.14, -0.085, head, 0.165, 0.27, 0.105);
    for (const sx of [-1, 1]) add(new THREE.CapsuleGeometry(0.036, 0.2, 4, 8), hair, sx * 0.145, -0.1, 0.005, head).rotation.z = sx * 0.1;
    add(GEO.sphLo, hair, -0.05, 0.115, 0.1, head, 0.12, 0.05, 0.075).rotation.z = 0.35;
    add(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 14), M(0xf5f5f5, 0.6), 0, 0.5, 0, rig, 1, 1, 0.74);
  } else if (st === 2) {
    const cm = M(0x1c1f27, 0.7);
    add(cap, cm, 0, 0.025, 0, head, 0.17, 0.165, 0.17);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.016, 16, 1, false, 0, Math.PI), M(D.acc, 0.6), 0, 0.045, -0.13, head).rotation.y = Math.PI / 2 + Math.PI;
    add(GEO.sphLo, hair, 0, 0.055, 0.125, head, 0.085, 0.04, 0.05);
    add(new THREE.TorusGeometry(0.115, 0.024, 8, 18), M(D.acc, 0.4, 0.3), 0, 0.845, 0, rig).rotation.x = Math.PI / 2;
    board = new THREE.Group(); const deck = add(new RoundedBoxGeometry(0.17, 0.03, 0.56, 2, 0.014), M(D.acc, 0.5), 0, 0, 0, board); for (const q of [[-0.06, 0.18], [0.06, 0.18], [-0.06, -0.18], [0.06, -0.18]]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), white, q[0], -0.035, q[1], board).rotation.z = Math.PI / 2; rig.add(board);
  } else {
    add(cap, hair, 0, 0.012, -0.004, head, 0.167, 0.172, 0.167).rotation.x = -0.2;
    const nc = cv(64, 64), x = nc.getContext('2d'); x.fillStyle = '#' + D.top.toString(16).padStart(6, '0'); x.fillRect(0, 0, 64, 64); x.fillStyle = D.numCol; x.font = 'bold 46px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(D.num, 32, 35);
    const nm = new THREE.MeshStandardMaterial({ map: ctex(nc), roughness: 0.85 }); nm.userData.own = 1;
    add(GEO.plane, nm, 0, 0.62, 0.111, rig, 0.15, 0.15, 1); const bk = add(GEO.plane, nm, 0, 0.63, -0.111, rig, 0.17, 0.17, 1); bk.rotation.y = Math.PI;
    add(new THREE.CylinderGeometry(0.153, 0.153, 0.025, 14), M(D.bot, 0.7), 0, 0.5, 0, rig, 1, 1, 0.74);
  }
  head.scale.setScalar(1.75); head.position.y = 0.98;
  const ant = add(GEO.sphLo, new THREE.MeshBasicMaterial({ color: colOf(slot) }), 0, 0.27, 0, head, 0.07, 0.07, 0.07); ant.material.transparent = true; ant.material.userData.own = 1;
  if (!G.charMat) G.charMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  for (const part of [legL, legR, armL, armR, head, board, rig]) if (part) bakeGroup(part, G.charMat);
  const shield = mkShield(g, 0.62, 0.62);
  return { g, rig, legL, legR, armL, armR, head, board, shield, ch, ph: Math.random() * 6, x: 0, y: 0, rot: 0, alive: false, dead: 0, sc: D.sc * 1.2, col: D.top };
}
const _bm = new THREE.Matrix4(), _bi = new THREE.Matrix4(), _bc = new THREE.Color();
function bakeGroup(root, mat) {
  // junta todas as malhas simples de um grupo (sem descer em sub-grupos) em UMA malha com cor por vértice
  root.updateMatrixWorld(true); _bi.copy(root.matrixWorld).invert();
  const P = [], Nn = [], Cc = [], kill = [];
  for (const o of root.children) {
    if (!o.isMesh || o.isInstancedMesh || o.material.map || o.material.transparent) continue;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(_bm.multiplyMatrices(_bi, o.matrixWorld));
    const p = g.attributes.position.array, n = g.attributes.normal.array; _bc.copy(o.material.color);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); Nn.push(n[i], n[i + 1], n[i + 2]); Cc.push(_bc.r, _bc.g, _bc.b); }
    g.dispose(); kill.push(o);
  }
  for (const o of kill) { root.remove(o); o.material.dispose(); }
  const G2 = new THREE.BufferGeometry(); G2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G2.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); G2.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  G2.userData.own = 1; const m = new THREE.Mesh(G2, mat); root.add(m); return m;
}
// ---------- personagens com modelo 3D e animação por esqueleto (KayKit, CC0) ----------
const MODELS = ['knight', 'mage', 'rogue', 'barbarian'];
// Heróis originais: corpo base (0 cavaleiro, 1 maga, 2 ladino, 3 bárbaro) + uniforme, máscara, capa e emblema próprios
const SKIN = 0xe8b48c;
// partes do uniforme: glove (luva), boot (bota), belt (cinto), trim (gola e barras), buck (fivela), scarf (lenço); sem cor própria, derivam do corpo
const LOOKS = [
  { base: 0, body: 0xff7a1a, arm: 0x2b2f3a, leg: 0x2b2f3a, glove: 0xffd23d, boot: 0xb8480a, belt: 0x23262f, trim: 0xffb52e, buck: 0xffe14a, mask: 'visor', mc: 0xffe14a, top: 'antenna', tc: 0x23262f, hc: 0xb5481c, emb: 'bolt', ec: 0xffe14a, fc: { t: 'led', c: 0x7dfcff }, ht: 1.95 },                       // Detonador
  { base: 1, body: 0x12b5a4, arm: 0xf4f7fa, leg: 0xf4f7fa, glove: 0xffd23d, boot: 0xffc21f, belt: 0xffd23d, trim: 0xf4f7fa, buck: 0xffffff, cape: 0xffd23d, mask: 'band', mc: 0xf4f7fa, top: 'star', tc: 0xffd23d, emb: 'star', ec: 0xffd23d, fc: { t: 'gog', i: 0x0c7568, b: 0x0c5a50 }, ht: 1.8 },                                    // Cometa
  { base: 0, body: 0x8f9bb3, arm: 0x5d6880, leg: 0x3a4a72, glove: 0x3f62b8, boot: 0x4a5878, belt: 0x24407a, trim: 0xc8d4ea, buck: 0xffd23d, cape: 0x24407a, mask: 'helm', mc: 0xaab4c8, top: 'plume', tc: 0x2f6bff, emb: 'shield', ec: 0x4d8dff, metal: 0.55, sc: 1.03, wide: 1.1, fc: { i: 0x2f6bff, b: 0x3a4a72, m: 0 }, ht: 1.95 },                        // Guardião
  { base: 2, body: 0x2c2838, arm: 0x2c2838, leg: 0x24212e, glove: 0x4a4360, boot: 0x4a4360, belt: 0xc2185b, trim: 0xc2185b, scarf: 0xc2185b, buck: 0xe8e8f4, cape: 0xc2185b, mask: 'ninja', mc: 0x2c2838, eye: 'head', vc: 0xe01e6b, emb: 'star4', ec: 0xff5fa2, sc: 0.97, fc: { i: 0xe01e6b, b: 0x14121c, m: 0 }, ht: 1.85 },    // Vulto
  { base: 1, body: 0x3ddc84, arm: 0x1f9a58, leg: 0x1f9a58, glove: 0xfff06a, boot: 0x12683b, belt: 0x12683b, trim: 0xb6ff5a, buck: 0xfff06a, mask: 'cowl', mc: 0x4fe08f, eye: 'turret', vc: 0xfff06a, top: 'spines', tc: 0xffc93d, emb: 'swirl', ec: 0xfff06a, tail: 0x23ad63, fc: { t: 'tur' }, ht: 1.8 },  // Camaleoa
  { base: 1, body: 0xf2f4ff, arm: 0xff4fd8, leg: 0x35c8ff, glove: 0xffe14a, boot: 0x7a5cff, belt: 0x7a5cff, trim: 0x5ff2ff, buck: 0xffe14a, mask: 'cowl', mc: 0xf2f4ff, eye: 'prism', vc: 0xff4fd8, top: 'halo', tc: 0x5ff2ff, emb: 'prism', ec: 0xffe14a, fc: { t: 'led', c: 0xffffff }, ht: 1.95 },   // Prisma
  { base: 2, body: 0x9a6532, arm: 0x9a6532, leg: 0x4a5a3a, glove: 0x3f2614, boot: 0x3f2614, belt: 0x3f2614, trim: 0xf0d9ac, scarf: 0xd9281e, buck: 0xffd23d, cape: 0xd9281e, mask: 'cowl', mc: 0x6b4522, eye: 'gog', vc: 0xbfe9ff, top: 'pilot', tc: 0xf0d9ac, emb: 'wings', ec: 0xffd23d, sc: 1.02, fc: { t: 'gog', i: 0x3a78c8, b: 0x3f2614 }, ht: 1.95 },     // Ás
  // família: bonecos inspirados nas fotos (cabelo, barba, roupa e porte)
  { base: 3, body: 0x1c1f2a, arm: 0xb5794f, leg: 0x2a3550, skin: 0xc89f86, hair: 'afro', hc: 0x17120f, sc: 1.04, fc: { i: 0x4a2a16, b: 0x17120f, bw: 1.25 }, top: 'pick', tc: 0xffd21f, emb: 'bolt', ec: 0xffe14a, cuff: 0xffd21f, ht: 1.95 },                              // Paizão
  { base: 2, body: 0xd9281e, arm: 0xe2b08a, leg: 0x2a3550, skin: 0xfff4ea, hair: 'long', hc: 0x8f7446, hc2: 0xd2b77c, sc: 0.98, fc: { i: 0x4a7a3a, b: 0x8f7446, bw: 0.8, l: 1 }, top: 'bow', tc: 0xff5fa8, ht: 1.8 },             // Mamãe
  { base: 0, body: 0x9db0cf, arm: 0x9db0cf, leg: 0x15171c, skin: 0xd8b6a2, hair: 'curly', hc: 0x1a1410, sc: 0.88, fc: { i: 0x4a2a16, b: 0x1a1410 }, top: 'speed', tc: 0x19c8ff, trim: 0x19c8ff, ht: 1.7 },                           // Maninho
  // comicos: o granjeiro com um pintinho no chapeu de palha e o magico de cartola torta
  { base: 3, body: 0xd9342b, arm: 0xe2b08a, leg: 0x2f5fb8, skin: 0xe6b894, hair: 'short', hc: 0xf2f2ee, top: 'straw', tc: 0xe9c765, stache: 0xf2f2ee, nose: 0xe2574c, sc: 1.02, wide: 1.1, fc: { i: 0x3a78c8, b: 0xf2f2ee, my: -0.06 }, ht: 2.2 },   // Zé Pintinho
];
// cada peça da roupa do modelo base ocupa uma casa do atlas de cores (u em 8, v em 4): é por ela que cada vértice sabe que parte é
const ROLE = [
  { A: { '3,0': 'arm', '4,0': 'elbow', '7,0': 'cuff', '6,0': 'strap' }, B: { '6,0': 'belt', '3,0': 'body', '7,0': 'trim', '7,1': 'under', '2,1': 'buck', '0,1': 'body', '1,1': 'body' }, L: { '3,0': 'boot', '7,0': 'toe', '7,1': 'leg', '6,0': 'garter' } },
  { A: { '0,1': 'arm', '7,2': 'glove', '4,0': 'cuff' }, B: { '2,2': 'belt', '0,2': 'trim', '3,0': 'buck', '5,0': 'belt', '7,1': 'under', '0,1': 'body', '4,0': 'trim' }, L: { '3,2': 'boot', '7,1': 'leg' } },
  { A: { '0,1': 'arm', '5,2': 'glove', '5,0': 'strap', '1,1': 'cuff' }, B: { '7,1': 'under', '0,1': 'body', '5,0': 'belt', '6,0': 'belt', '3,0': 'buck', '1,1': 'scarf' }, L: { '3,2': 'boot', '0,0': 'leg', '7,1': 'leg' } },
  { A: { '1,1': 'arm', '7,2': 'glove', '6,0': 'arm', '2,1': 'arm', '3,0': 'arm' }, B: { '0,1': 'body', '6,0': 'belt', '2,1': 'body', '7,1': 'under', '3,0': 'buck', '7,0': 'trim' }, L: { '3,2': 'boot', '2,1': 'leg', '7,1': 'leg', '6,0': 'leg' } },
];
function partCol(L, k, out) {
  if (L[k] != null) return out.set(L[k]);
  if (k === 'glove') return L.skin != null ? out.copy(_skin).multiply(_c2.set(L.skin)) : out.set(L.arm);
  if (k === 'boot') return out.set(L.leg).multiplyScalar(0.55); if (k === 'toe') return partCol(L, 'boot', out).multiplyScalar(1.35);
  if (k === 'cuff') return out.set(L.trim != null ? L.trim : L.arm); if (k === 'strap') return out.set(L.belt != null ? L.belt : L.arm); if (k === 'garter') return out.set(L.belt != null ? L.belt : L.leg); if (k === 'elbow') return out.set(L.arm).multiplyScalar(0.75);
  if (k === 'belt') return out.set(L.body).multiplyScalar(0.6); if (k === 'under') return L.skin != null ? out.set(L.body).multiplyScalar(0.7) : out.set(L.leg); if (k === 'buck') return out.set(L.skin != null ? L.body : 0xb9b2a4).multiplyScalar(L.skin != null ? 1.5 : 1);
  return out.set(L.body);   // trim, scarf
}
const _skin = new THREE.Color().setRGB(245 / 255, 190 / 255, 153 / 255, THREE.SRGBColorSpace);
const HMAT = new Map(), ACC = new Map(), SKG = new Map();
const _bSph = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2.6);
// materiais compartilhados entre todos os heróis (por cor); Lambert nas qualidades Leve/Médio
function heroMat(c, o) {
  const k = (G.lo ? 'L' : 'H') + c + JSON.stringify(o || 0); let m = HMAT.get(k);
  if (!m) { const p = Object.assign({ color: c }, o || {}); if (G.lo) { delete p.metalness; delete p.roughness; m = new THREE.MeshLambertMaterial(p); } else m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.62, metalness: 0.04 }, p)); HMAT.set(k, m); }
  return m;
}
// um único material para TODOS os acessórios: cor por vértice + atributo "glow" (viseiras e emblemas acesos)
function accMat() {
  const k = G.lo ? 'accL' : 'accH'; let m = HMAT.get(k);
  if (!m) {
    m = G.lo ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.04 });
    m.onBeforeCompile = sh => { rimPatch(sh); sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;'); sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb, step(0.01, vGlow));').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * (0.8 + 2.4 * diffuseColor.rgb), vGlow);\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'acc'; HMAT.set(k, m);
  }
  return m;
}
// luz de contorno: clareia a borda da silhueta para o boneco (mesmo de roupa escura) se separar do chão em qualquer arena
function rimPatch(sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimK = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += (diffuseColor.rgb * 0.75 + 0.07) * rimK * rimK * rimK;\n#include <opaque_fragment>'); }
function bodyMat() { const k = G.lo ? 'bodyL' : 'bodyH'; let m = HMAT.get(k); if (!m) { m = G.lo ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 }); m.onBeforeCompile = rimPatch; m.customProgramCacheKey = () => 'rim'; HMAT.set(k, m); } return m; }
function headMat(src, skin) { const k = (G.lo ? 'hdL' : 'hdH') + src.uuid + (skin == null ? '' : skin); let m = HMAT.get(k); if (!m) { m = G.lo ? new THREE.MeshLambertMaterial({ map: src.map, color: src.color }) : src.clone(); if (skin != null) m.color.set(skin); HMAT.set(k, m); } return m; }
const HA = (c, o) => ({ c, glow: o && o.glow ? +o.glow : 0 });
// cada malha do modelo vem quantizada no seu próprio espaço (a diferença está embutida nas matrizes inversas dos ossos):
// devolve a matriz que leva os vértices de "o" para o espaço do esqueleto sk, ou null se os esqueletos não forem equivalentes
const _mA = new THREE.Matrix4(), _mv = new THREE.Vector3();
function skinXf(o, sk) {
  const b = o.skeleton, n = sk.bones.length; if (b.bones.length !== n) return null; for (let i = 0; i < n; i++) if (b.bones[i] !== sk.bones[i]) return null;
  const M = new THREE.Matrix4().copy(sk.boneInverses[0]).invert().multiply(b.boneInverses[0]); let mx = 0; for (let k = 0; k < 16; k++) mx = Math.max(mx, Math.abs(M.elements[k]));
  for (const j of [1, n >> 1, n - 1]) { _mA.copy(sk.boneInverses[j]).invert().multiply(b.boneInverses[j]); for (let k = 0; k < 16; k++) if (Math.abs(_mA.elements[k] - M.elements[k]) > 2e-3 * mx) return null; }
  return M;
}
// cores do atlas do modelo base, lidas uma vez por imagem
const TXD = new Map();
function texData(t) { if (!t || !t.image) return { w: 1, h: 1, d: new Uint8ClampedArray([200, 200, 200, 255]) }; let d = TXD.get(t.uuid); if (!d) { const im = t.image, c = cv(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); d = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; TXD.set(t.uuid, d); } return d; }
// olhos e sobrancelhas pintados no modelo base são ilhas soltas da malha da cabeça: marca os vértices delas para não entrarem (o rosto animado fica no lugar)
function heroFaceParts(ge) {
  const p = ge.attributes.position, u = ge.attributes.uv, n = p.count, ids = new Map(), par = [], fd = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, w = [], cnt = {}, eye = {}, brow = {}, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const k = p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4); if (!ids.has(k)) { ids.set(k, par.length); par.push(par.length); } w.push(ids.get(k)); }
  const ic = ge.index ? ge.index.count : n, ix = k => ge.index ? ge.index.getX(k) : k; for (let k = 0; k < ic; k += 3) { const a = fd(w[ix(k)]); par[fd(w[ix(k + 1)])] = a; par[fd(w[ix(k + 2)])] = fd(a); }
  for (let i = 0; i < n; i++) { const r = fd(w[i]), c = ((u.getX(i) * 8) | 0) + ',' + ((u.getY(i) * 4) | 0); cnt[r] = (cnt[r] || 0) + 1; if (c === '2,0') eye[r] = 1; if (c !== '1,0') brow[r] = 1; }
  for (let i = 0; i < n; i++) { const r = fd(w[i]); if (eye[r] || (cnt[r] < 90 && !brow[r])) out[i] = 1; }
  return out;
}
// junta cabeça, corpo, braços e pernas (6 malhas com esqueleto) em UMA malha com cor por vértice: um draw call e um esqueleto por herói
function mergeSkin(m, L, hi) {
  const parts = []; let head = null, drop = null; m.traverse(o => { if (o.isSkinnedMesh && o.name !== 'HeroAcc') { if (/Head$/.test(o.name)) head = o; else parts.push(o); } });
  if (!parts.length) return; if (head) parts.push(head);
  const sk = parts[0].skeleton, xf = parts.map(o => o.geometry.attributes.skinIndex && o.geometry.attributes.normal && o.geometry.attributes.uv && o.bindMatrix.equals(parts[0].bindMatrix) ? skinXf(o, sk) : null);
  if (xf.some(q => !q)) { for (const o of parts) { o.material = o === head ? headMat(head.material, L.skin) : heroMat(/Body$/.test(o.name) ? L.body : /Arm/.test(o.name) ? L.arm : L.leg); o.boundingSphere = _bSph; } return; }
  let g = SKG.get(hi);
  if (!g) {
    const Pp = [], Nn = [], Cc = [], SI = [], SW = [], I = [], R = ROLE[L.base], hood = L.mask === 'cowl' || L.mask === 'ninja' || L.hair === 'long', hat = L.top === 'antenna' || L.top === 'star' || L.top === 'straw' || L.top === 'tophat', MO = new THREE.Matrix4().copy(m.matrixWorld).invert().multiply(sk.bones[0].matrixWorld).multiply(sk.boneInverses[0]).multiply(parts[0].bindMatrix), MI = new THREE.Matrix4().copy(MO).invert(); let base = 0;   // MO: do espaço do esqueleto para as unidades do modelo
    for (let q = 0; q < parts.length; q++) {
      const o = parts[q], ge = o.geometry, p = ge.attributes.position, n = ge.attributes.normal, u = ge.attributes.uv, si = ge.attributes.skinIndex, sw = ge.attributes.skinWeight, T = texData(o.material.map), tab = o === head ? null : /Body$/.test(o.name) ? R.B : /Arm/.test(o.name) ? R.A : R.L, gl = new Uint8Array(p.count); _n3.getNormalMatrix(xf[q]);
      for (let i = 0; i < p.count; i++) {
        const U0 = u.getX(i), V0 = u.getY(i), cell = ((U0 * 8) | 0) + ',' + ((V0 * 4) | 0), j = (Math.min(T.h - 1, (V0 * T.h) | 0) * T.w + Math.min(T.w - 1, (U0 * T.w) | 0)) * 4;
        _p3.fromBufferAttribute(p, i).applyMatrix4(xf[q]);
        _c1.setRGB(T.d[j] / 255, T.d[j + 1] / 255, T.d[j + 2] / 255, THREE.SRGBColorSpace);
        if (tab) {
          let k = tab[cell] || 'body';
          if (k === 'arm' && L.base === 0 && Math.abs(_mv.copy(_p3).applyMatrix4(MO).x) > 0.72) { k = 'glove'; gl[i] = 1; }
          const sh = clamp(0.62 + 0.75 * Math.max(_c1.r, _c1.g, _c1.b) ** 0.5 * 0.6, 0.8, 1.12); partCol(L, k, _c1).multiplyScalar(sh);   // aproveita o degradê pintado do atlas como sombra suave
        } else if (cell === '0,0') { if (L.skin != null) _c1.multiply(_c2.set(L.skin)); }
        else if (cell === '1,0' && L.hc != null && L.base === 3) _c1.multiply(_c2.set(L.skin)); else if (cell === '1,0' && L.hc != null) _c1.set(L.hc).multiplyScalar(L.hair === 'long' ? 1.12 : 1.5);
        if (hood && !tab && cell !== '0,0') { _mv.copy(_p3).applyMatrix4(MO); if (_mv.z < -0.3 || _mv.y < 1.3) { _mv.y -= 1.66; const l = _mv.length(); if (l > 0.5) _mv.multiplyScalar(0.5 / l); _mv.y += 1.66; _p3.copy(_mv.applyMatrix4(MI)); } }   // coque e mechas não furam o capuz
        if (hat && !tab && cell !== '0,0') { _mv.copy(_p3).applyMatrix4(MO); if (_mv.y > 1.75) { _mv.y -= 1.66; const l = _mv.length(); if (l > 0.52) _mv.multiplyScalar(0.52 / l); _mv.y += 1.66; _p3.copy(_mv.applyMatrix4(MI)); } }   // nem o topete fura o capacete
        Pp.push(_p3.x, _p3.y, _p3.z); _s3.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); Nn.push(_s3.x, _s3.y, _s3.z); Cc.push(_c1.r, _c1.g, _c1.b);
        SI.push(si.getX(i), si.getY(i), si.getZ(i), si.getW(i)); SW.push(sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i));
      }
      if (o === head) drop = heroFaceParts(ge);
      const ic = ge.index ? ge.index.count : p.count; for (let k = 0; k < ic; k += 3) {
        const t = [0, 1, 2].map(e => ge.index ? ge.index.getX(k + e) : k + e), gi = t.find(e => gl[e]); if (o === head && drop[t[0]]) continue;
        if (gi === undefined || (gl[t[0]] && gl[t[1]] && gl[t[2]])) { for (const e of t) I.push(base + e); continue; }
        for (const e of t) { if (gl[e]) { I.push(base + e); continue; } const v = base + e, w = base + gi; I.push(Pp.length / 3); for (let z = 0; z < 3; z++) { Pp.push(Pp[v * 3 + z]); Nn.push(Nn[v * 3 + z]); Cc.push(Cc[w * 3 + z]); } for (let z = 0; z < 4; z++) { SI.push(SI[v * 4 + z]); SW.push(SW[v * 4 + z]); } }   // divisa nítida entre manga e luva
      }
      base = Pp.length / 3;
    }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I); SKG.set(hi, g);
  }
  const body = new THREE.SkinnedMesh(g, bodyMat()); body.name = 'HeroBody'; parts[0].parent.add(body); body.bind(sk, parts[0].bindMatrix); body.boundingSphere = _bSph;
  for (const o of parts) o.parent.remove(o);
}
// linha do cabelo: ângulo a partir do topo da cabeça (a = 0 na testa, pi na nuca)
function hairLine(a, f, s, b) { const k = (1 - Math.cos(a)) / 2; return k < 0.5 ? lerp(f, s, smooth(k * 2)) : lerp(s, b, smooth(k * 2 - 1)); }
const smooth = t => t * t * (3 - 2 * t);
function hairGeo(o) {
  const NA = 48, NT = 14, P0 = [], C0 = [], I0 = [], c = new THREE.Color(), c1 = new THREE.Color(o.c), lg = o.long, a0 = lg ? 0.78 : 0;
  for (let j = 0; j <= NT; j++) for (let i = 0; i <= NA; i++) {
    const t = j / NT, op = lg ? smooth(clamp((t - 0.13) / 0.26, 0, 1)) : 1, a = a0 * op + (Math.PI * 2 - 2 * a0 * op) * i / NA, w = Math.sin(a * 9) * 0.5 + Math.sin(a * 17 + 1) * 0.5; let x, y, z;
    if (!lg) { const th = t * o.line(a), R = o.rad(t); x = Math.sin(a) * Math.sin(th) * R; y = Math.cos(th) * R * o.sy; z = Math.cos(a) * Math.sin(th) * R; c.copy(c1); }
    else {   // comprido: acompanha a cabeça e cai até as costas, mais curto ao lado do rosto, com mechas e pontas claras
      const bk = smooth((1 - Math.cos(a)) / 2), len = lerp(0.62, 1.0, bk), k = 0.46; if (t < k) { const th = 0.12 + t / k * 1.42, R = 0.575 + 0.02 * w * t; x = Math.sin(a) * Math.sin(th) * R; y = Math.cos(th) * R * 1.12; z = Math.cos(a) * Math.sin(th) * R; } else { const u = (t - k) / (1 - k), R = (0.575 + 0.05 * Math.sin(u * 3.1) - 0.15 * u * u) + (0.02 + 0.03 * u) * w; x = Math.sin(a) * R * lerp(1, 0.94, u); z = Math.cos(a) * R * lerp(1, 0.9, u); y = 0.02 - u * len - (u > 0.9 ? 0.05 * w : 0); }
      c.copy(c1).lerp(_c2.set(o.c2), clamp(0.22 + 0.4 * w + t * 0.45, 0, 1));
    }
    P0.push(x, y, z); C0.push(c.r, c.g, c.b); if (j < NT && i < NA) { const q = j * (NA + 1) + i; I0.push(q, q + NA + 1, q + 1, q + 1, q + NA + 1, q + NA + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I0); g.computeVertexNormals(); return g;
}
// tira de pano (capa, cachecol, cauda) com cor por vértice; as dobras vêm dos ossinhos (peso por altura em dressHero)
function heroCloth(w0, w1, len, bulge, c, c2, seg = 8, cut = 0) {
  const P0 = [], C0 = [], I0 = [], nx = 6, a = new THREE.Color(c), b = new THREE.Color(c2 == null ? c : c2), k = new THREE.Color();
  for (let j = 0; j <= seg; j++) for (let i = 0; i <= nx; i++) { const v = j / seg, u = i / nx * 2 - 1, w = lerp(w0, w1, v), e = cut * v * (i & 1 ? 1 : 0); P0.push(u * w, -len * v + (j === seg ? e : 0), -bulge * (1 - u * u) - 0.05 * Math.cos(u * 7) * v); k.copy(j >= seg - 1 ? b : a).multiplyScalar(0.86 + 0.14 * Math.cos(u * 7)); C0.push(k.r, k.g, k.b); if (j < seg && i < nx) { const q = j * (nx + 1) + i; I0.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I0); g.computeVertexNormals(); return g;
}
// monta os acessórios do herói em volta do corpo base (unidades do modelo: cabeça centrada em y=1.72, raio ~0.5).
// tudo vira UMA malha com esqueleto próprio (geometria guardada por herói, material único): peça presa a "head"/"chest"/"hips" ou a um ossinho extra
// (olhos, pupilas, boca, capa, antenas, chapéu...) que heroMotion mexe com molas. Um draw call por herói, por mais partes móveis que tenha
function dressHero(m, L, hi) {
  const HY = 1.66, HR = 0.535, F = Math.PI / 2, D2 = { side: THREE.DoubleSide }, G1 = { glow: 1 };
  const bone = n => m.getObjectByName(n);
  const kill = []; m.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; if (/Helmet$/.test(o.name) && L.mask === 'helm') o.material = heroMat(L.mc, { metalness: 0.6, roughness: 0.35 }); else kill.push(o); });
  for (const o of kill) o.parent.remove(o);
  let acc = ACC.get(hi);
  if (!acc) {
    if (!GEO.dome) { GEO.sphM = new THREE.SphereGeometry(1, 14, 9); GEO.dome = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, F); GEO.dome.rotateX(F); }
    const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; }, grp = (...a) => { const g = new THREE.Group(); for (const o of a) g.add(o); return g; }, rot = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
    const sph = (r, ps, pl, ts, tl) => new THREE.SphereGeometry(r, 28, 12, ps, pl, ts, tl);
    const band = (c, t0, t1, w, r = 1.035, glow) => mesh(sph(HR * r, F - w, w * 2, t0, t1 - t0), HA(c, glow ? { glow } : D2), 0, HY, 0);
    const shape = (pts, dep) => { const sh = new THREE.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); const ge = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false }); ge.translate(0, 0, -dep / 2); return ge; };
    const starPts = (n, r0, r1) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, r = i & 1 ? r1 : r0; o.push([Math.sin(a) * r, Math.cos(a) * r]); } return o; }, BOLT = [[0.03, 0.14], [-0.08, -0.02], [-0.01, -0.02], [-0.03, -0.14], [0.08, 0.03], [0.01, 0.03]];
    const J = [], JI = new Map(), gb = new GB(), SI = [], SW = [], KP = [], IX = [];
    const joint = (n, par, piv, dyn) => { if (!JI.has(n)) { JI.set(n, J.length); J.push({ n, par, piv, dyn }); } return JI.get(n); };
    // prende o objeto "o" (em coordenadas do modelo) ao osso bn, ou ao ossinho n (filho de bn, com eixo em piv e mola dyn); wf = peso entre dois ossos (panos)
    const put = (bn, o, n, piv, dyn, wf) => {
      if (!JI.has(bn)) { if (!bone(bn)) return; joint(bn); } const i = n ? joint(n, bn, piv, dyn) : JI.get(bn);
      m.add(o); o.updateMatrixWorld(true); _bi.copy(m.matrixWorld).invert();
      o.traverse(q => { if (!q.isMesh) return; const a = gb.count; gb.add(q.geometry, _bm.multiplyMatrices(_bi, q.matrixWorld), { c: q.material.c }); for (let k = a; k < gb.count; k++) { gb.g[k] = q.material.glow || 0; const r = wf ? wf(gb.p[k * 3 + 1], gb.p[k * 3 + 2]) : null; SI.push(r ? r[0] : i, r ? r[1] : 0, 0, 0); const w = r ? Math.round(r[2] * 255) : 255; SW.push(w, 255 - w, 0, 0); }
        const id = q.geometry.index, mp = id ? new Int32Array(q.geometry.attributes.position.count).fill(-1) : null; for (let k = a; k < gb.count; k++) { const v = mp ? id.getX(k - a) : -1; if (v >= 0 && mp[v] >= 0) { IX.push(mp[v]); continue; } if (v >= 0) mp[v] = KP.length; IX.push(KP.length); KP.push(k); } });   // cada vértice uma vez só: um quarto do trabalho de esqueleto na GPU
      m.remove(o);
    };
    // pano com duas dobras: o = grupo já posicionado, y0 = altura da dobradiça, len = comprimento
    const flap = (par, nm, o, piv, len, d0, d1) => { const a = (bone(par) && !JI.has(par) ? joint(par) : 0, joint(nm + '0', par, piv, d0)), b = joint(nm + '1', nm + '0', [piv[0], piv[1] - len * 0.48, piv[2]], d1); put(par, o, null, null, null, y => { const v = (piv[1] - y) / len; return [b, a, smooth(clamp((v - 0.32) / 0.32, 0, 1))]; }); };
    const hd = new THREE.Group(), fc = L.fc || {}, ft = fc.t || 'n';

    // ---------- rosto ----------
    const EY = 1.615, EX = ft === 'led' ? 0.2 : ft === 'gog' ? 0.195 : 0.19, EZ = ft === 'led' ? HR * 1.03 : ft === 'gog' ? HR * 0.99 : L.base === 1 ? 0.452 : 0.445, WH = 0xffffff, DK = 0x1b1016;
    for (const sx of [-1, 1]) {
      const s = sx > 0 ? 'l' : 'r', ya = sx * (ft === 'gog' ? 0.17 : 0.3), at = (o, z = 0, x = 0, y = 0) => { const g = grp(o); o.position.set(x, y, z); g.position.set(sx * EX, EY, EZ); g.rotation.y = ya; return g; }, piv = [sx * EX, EY, EZ];
      if (ft === 'tur') {   // olhos de camaleão: duas torres que giram sozinhas
        const T = [sx * 0.31, HY + 0.2, HR * 0.6], dir = sx * 0.5, tg = o => { const g = grp(o); g.position.set(...T); g.rotation.set(-0.3, dir, 0, 'YXZ'); return g; };
        put('head', tg(mesh(GEO.sphM, HA(L.mc), 0, 0, 0, 0.23, 0.23, 0.23)), 'e' + s, T); put('head', tg(mesh(new THREE.TorusGeometry(0.135, 0.045, 6, 18), HA(0x12683b), 0, 0, 0.19)), 'e' + s, T);
        put('head', tg(mesh(GEO.dome, HA(L.vc, { glow: 0.3 }), 0, 0, 0.18, 0.135, 0.135, 0.075)), 'e' + s, T); put('e' + s, tg(mesh(GEO.dome, HA(0x10241a), 0, 0, 0.225, 0.062, 0.085, 0.045)), 'p' + s, [T[0] + Math.sin(dir) * 0.2, T[1] + 0.06, T[2] + Math.cos(dir) * 0.2]); put('p' + s, tg(mesh(GEO.dome, HA(WH, { glow: 0.5 }), -0.02, 0.035, 0.258, 0.022, 0.024, 0.015)));
        put('e' + s, tg(mesh(GEO.dome, HA(0x2fbf6e), 0, 0, 0.185, 0.15, 0.15, 0.1)), 'k' + s, [T[0], T[1] + 0.18, T[2] + 0.12]); continue;
      }
      if (ft === 'led') {   // olhos acesos dentro do visor
        put('head', at(mesh(GEO.dome, HA(fc.c, G1), 0, 0, 0, 0.082, 0.115, 0.03)), 'e' + s, piv);
        put('head', at(mesh(new THREE.TorusGeometry(0.085, 0.028, 5, 12, Math.PI), HA(fc.c, G1), 0, 0, 0), 0.01, 0, -0.03), 'h' + s, piv); put('head', at(grp(rot(mesh(GEO.cube, HA(fc.c, G1), 0, 0, 0, 0.2, 0.045, 0.02), 0, 0, 0.8), rot(mesh(GEO.cube, HA(fc.c, G1), 0, 0, 0, 0.2, 0.045, 0.02), 0, 0, -0.8)), 0.015), 'x' + s, piv); continue;
      }
      const g = ft === 'gog', w = g ? 0.112 : 0.1, h = g ? 0.112 : 0.138, gl = 0.16, lx = -sx * 0.012;
      if (g) { hd.add(at(mesh(GEO.dome, HA(0x24303a), 0, 0, 0, 0.128, 0.128, 0.025))); hd.add(at(mesh(new THREE.TorusGeometry(0.135, 0.038, 6, 20), HA(L.mask === 'band' ? 0x0c7568 : 0xd9a441), 0, 0, 0), 0.02)); }
      else put('head', at(mesh(GEO.dome, HA(DK), 0, 0, 0, w * 1.16, h * 1.12, 0.018)), 'e' + s, piv);
      put('head', at(mesh(GEO.dome, HA(WH, { glow: gl }), 0, 0, 0, w, h, 0.03), 0.008), 'e' + s, piv);
      if (fc.l) put('head', at(grp(rot(mesh(GEO.sphLo, HA(DK), sx * w * 0.95, h * 0.75, 0.01, 0.045, 0.014, 0.014), 0, 0, sx * 0.6), rot(mesh(GEO.sphLo, HA(DK), sx * w * 1.1, h * 0.45, 0.005, 0.04, 0.013, 0.013), 0, 0, sx * 0.3))), 'e' + s, piv);   // cílios
      const pp = [sx * EX + Math.sin(ya) * 0.03, EY, EZ + 0.03];
      put('e' + s, at(mesh(GEO.dome, HA(fc.i, { glow: 0.05 }), 0, 0, 0, w * 0.66, h * 0.62, 0.018), 0.026, lx), 'p' + s, pp); put('e' + s, at(mesh(GEO.dome, HA(0x0c0a10), 0, 0, 0, w * 0.42, h * 0.42, 0.014), 0.036, lx), 'p' + s, pp);
      put('e' + s, at(mesh(GEO.dome, HA(WH, { glow: 0.6 }), 0, 0, 0, w * 0.2, h * 0.17, 0.01), 0.048, lx + w * 0.2, h * 0.24), 'p' + s, pp);
      const ac = g ? 0xffffff : DK, ag = g ? { glow: 0.5 } : null;
      put('head', at(mesh(new THREE.TorusGeometry(w * 0.86, 0.026, 5, 12, Math.PI), HA(ac, ag), 0, 0, 0), 0.03, 0, -0.03), 'h' + s, piv);
      put('head', at(grp(rot(mesh(GEO.cube, HA(ac, ag), 0, 0, 0, 0.2, 0.042, 0.02), 0, 0, 0.8), rot(mesh(GEO.cube, HA(ac, ag), 0, 0, 0, 0.2, 0.042, 0.02), 0, 0, -0.8)), 0.035), 'x' + s, piv);
      const by = g ? 0.2 : h + 0.075, bw = 0.115 * (fc.bw || 1); put('head', at(rot(mesh(GEO.sphLo, HA(fc.b), 0, 0, 0, bw, 0.034 * (fc.bw || 1), 0.03), 0, 0, -sx * 0.08), g ? 0.02 : 0.0, sx * 0.01, by), 'b' + s, [sx * EX, EY + by, EZ]);
    }
    if (fc.m !== 0) {   // boca: arco (sorriso/bico) e boca aberta com língua e dentes
      const my = 1.4 + (fc.my || 0), mz = L.base === 3 ? 0.455 : L.base === 1 ? 0.47 : 0.445, P = [0, my, mz], o = rot(mesh(new THREE.TorusGeometry(0.12, 0.022, 5, 14, Math.PI * 0.84), HA(0x4a1613), 0, my + 0.07, mz + 0.014), 0, 0, Math.PI * 1.08);
      put('head', o, 'mS', [0, my + 0.0, mz]);
      put('head', grp(mesh(GEO.dome, HA(0x4a0f14), 0, my, mz - 0.01, 0.1, 0.1, 0.045), mesh(GEO.dome, HA(0xe8556a, { glow: 0.08 }), 0, my - 0.045, mz + 0.012, 0.058, 0.04, 0.03), mesh(GEO.cube, HA(0xffffff, { glow: 0.1 }), 0, my + 0.062, mz + 0.018, 0.11, 0.03, 0.02)), 'mO', P);
    }

    // ---------- cabelo ----------
    if (L.hair) {   // o cabelo do modelo base recebe a cor certa em mergeSkin; aqui entra o volume por cima, sempre colado na linha do cabelo
      const H = HA(L.hc), H1 = HA(new THREE.Color(L.hc).multiplyScalar(1.9)), ball = (x, y, z, r, mt) => hd.add(mesh(GEO.ball, mt || H, x, HY + y, z, r, r, r));
      if (L.hair === 'curly' || L.hair === 'afro') {
        const af = L.hair === 'afro', r = mulberry(af ? 11 : 7), n = af ? 74 : 60, cp = mesh(hairGeo({ line: a => hairLine(a, af ? 0.86 : 0.8, 1.3, 1.95), rad: t => af ? 0.5 + 0.16 * Math.sin(Math.min(1, (1 - t) * 1.5) * F) : 0.515 + 0.09 * Math.sin(Math.min(1, (1 - t) * 2) * F), sy: af ? 1.2 : 1.12, c: L.hc }), HA(0, D2), 0, HY, 0), af0 = af ? new THREE.Group() : hd; af0.add(cp);
        for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, t = Math.sqrt((i + 0.5) / n), th = t * (hairLine(a, af ? 0.86 : 0.8, 1.3, 1.95) - 0.06), R = af ? lerp(0.74, 0.53, t * t) : lerp(0.6, 0.5, t * t), q = af ? lerp(0.25, 0.13, t) + r() * 0.04 : 0.095 + r() * 0.035; af0.add(mesh(GEO.ball, r() < 0.3 ? H1 : H, Math.sin(a) * Math.sin(th) * R, HY + Math.cos(th) * R * (af ? 1.18 : 1.16), Math.cos(a) * Math.sin(th) * R, q, q, q)); }
        if (af) put('head', af0, 'afro', [0, HY + 0.1, -0.05], { w: 13, z: 0.22, kv: -0.05, kr: 0.05, f: 0.025, sy: 0.05 });
      }
      if (L.hair === 'long') { const c1 = new THREE.Color(L.hc), c2 = new THREE.Color(L.hc2); flap('head', 'hr', mesh(hairGeo({ long: 1, c: c1, c2 }), HA(0, D2), 0, HY, 0), [0, HY + 0.1, -0.1], 1.1, { w: 12, z: 0.4, kv: 0.03, kr: 0.05, f: 0.015 }, { w: 9, z: 0.28, kv: 0.42, kr: 0.45, f: 0.06, lo: -0.05 }); }
      if (L.hair === 'short' && !L.top) for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.15, o = mesh(GEO.sphLo, i & 1 ? H1 : H, x, HY + 0.53 - Math.abs(x) * 0.25, 0.06, 0.115, 0.1, 0.4 - Math.abs(x) * 0.3); o.rotation.set(-0.14, x * 0.4, 0); hd.add(o); }   // mechas penteadas para trás
    }

    // ---------- máscaras ----------
    if (L.mask === 'band') { hd.add(band(L.mc, 1.42, 1.92, Math.PI, 1.0)); }
    if (L.mask === 'visor') { hd.add(band(L.tc, 1.34, 1.98, 1.36, 1.02)); hd.add(band(0x0d1826, 1.4, 1.92, 1.22, 1.035)); hd.add(band(L.mc, 1.3, 1.38, 1.36, 1.05, 0.7)); hd.add(band(L.tc, 1.58, 1.76, Math.PI, 0.99)); }
    if (L.mask === 'cowl' || L.mask === 'ninja') {
      hd.add(mesh(sph(HR * 1.1, 0, Math.PI * 2, 0, 1.2), HA(L.mc, D2), 0, HY, 0));
      hd.add(mesh(sph(HR * 1.1, F + 1.05, Math.PI * 2 - 2.1, 1.18, 1.5), HA(L.mc, D2), 0, HY, 0));
      if (L.mask === 'ninja') {   // capuz de sombra: duas pontas viradas para trás e o nó da faixa com pontas compridas ao vento
        hd.add(band(L.mc, 1.86, 2.8, 1.1, 1.08)); hd.add(band(L.vc, 1.02, 1.2, Math.PI, 1.125)); hd.add(mesh(GEO.sphLo, HA(L.vc), 0, HY + 0.22, -0.6, 0.12, 0.1, 0.08));
        for (const sx of [-1, 1]) { const o = rot(mesh(new THREE.ConeGeometry(0.15, 0.46, 7), HA(0x453d5c), sx * 0.3, HY + 0.62, -0.12), -0.5, 0, -sx * 0.42); hd.add(o); flap('head', 'n' + (sx > 0 ? 'l' : 'r'), (() => { const q = mesh(heroCloth(0.07, 0.12, 0.8, 0, L.vc, 0xff6fb0, 7), HA(0), sx * 0.09, HY + 0.2, -0.64); q.rotation.y = sx * 0.3; return q; })(), [sx * 0.09, HY + 0.2, -0.64], 0.8, { w: 9, z: 0.3, x0: 0.55, kv: 0.75, kr: 0.4, f: 0.14, zz: sx * 0.22 }, { w: 7, z: 0.25, x0: 0.05, kv: 0.3, kr: 0.6, f: 0.32 }); }
        const st = rot(mesh(shape(starPts(4, 0.2, 0.06), 0.05), HA(0xff8fc0, { glow: 0.8 }), 0, HY + 0.37, HR * 0.95), -0.65, 0, 0.4); hd.add(st);
      }
      if (L.eye === 'prism') { hd.add(band(0x23264a, 1.34, 1.98, 1.14, 1.09)); hd.add(band(0x11132c, 1.4, 1.93, 1.06, 1.1)); [0xff4fd8, 0xffe14a, 0x5ff2ff].forEach((c, i) => hd.add(band(c, 1.12 + i * 0.075, 1.12 + (i + 1) * 0.075, 1.14, 1.12, 0.8))); }
      else if (L.eye === 'gog') { hd.add(band(0x2a1a0e, 1.5, 1.78, Math.PI, 1.115)); }
    }

    // ---------- marca de cada herói no alto da cabeça: é o que a câmera do jogo mais mostra ----------
    if (L.top === 'spines') for (let i = 0; i < 6; i++) { const a = 0.62 - i * 0.42, R = HR * 1.1, h = 0.36 - Math.abs(i - 2) * 0.035, o = mesh(new THREE.ConeGeometry(0.13, h, 5), HA(i & 1 ? 0xff9a2e : L.tc), 0, HY + Math.cos(a) * (R + h * 0.36), Math.sin(a) * (R + h * 0.36), 0.5, 1, 1.15); o.rotation.x = a; put('head', o, 'sp', [0, HY + 0.4, -0.1], { w: 16, z: 0.2, kr: 0.1, kv: -0.04, f: 0.03 }); }
    if (L.top === 'antenna') {   // capacete de inventor laranja, fone grande e duas antenas de mola com lâmpada
      hd.add(mesh(sph(HR * 1.075, 0, Math.PI * 2, 0, 1.17), HA(L.body, D2), 0, HY, 0)); hd.add(rot(mesh(new THREE.TorusGeometry(HR * 1.08, 0.055, 5, 20, 1.9), HA(L.mc), 0, HY, 0), 0, -F, 0.62)); hd.add(band(0x23262f, 1.1, 1.2, Math.PI, 1.1));
      const t = mesh(new THREE.TorusGeometry(HR * 1.22, 0.055, 6, 22, Math.PI), HA(L.mc), 0, HY, -0.04, 1, 1.0, 1.5); hd.add(t);
      for (const sx of [-1, 1]) { hd.add(rot(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.15, 14), HA(L.tc), sx * HR * 1.14, HY - 0.06, -0.04), 0, 0, F)); hd.add(rot(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), HA(L.mc, { glow: 0.8 }), sx * HR * 1.3, HY - 0.06, -0.04), 0, 0, F));
        const n = 'an' + (sx > 0 ? 'l' : 'r'), pv = [sx * HR * 0.8, HY + 0.42, -0.04], dy = { w: 21, z: 0.12, kv: -0.2, kr: 0.3, f: 0.1 }; put('head', rot(mesh(new THREE.CylinderGeometry(0.026, 0.04, 0.4, 6), HA(L.tc), sx * HR * 0.92, HY + 0.58, -0.04), 0, 0, -sx * 0.3), n, pv, dy); put('head', mesh(GEO.ball, HA(0xff4a3a, { glow: 0.9 }), sx * HR * 1.05, HY + 0.8, -0.04, 0.125, 0.125, 0.125), n, pv, dy); }
      put('chest', grp(mesh(new RoundedBoxGeometry(0.56, 0.46, 0.24, 1, 0.05), HA(0x3a3f4d), 0, 0.92, -0.42), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), HA(0xc8d0dc), 0, 1.24, -0.42), mesh(GEO.cube, HA(0xe5352b), 0, 1.35, -0.42, 0.42, 0.07, 0.08), mesh(GEO.cube, HA(L.mc, { glow: 0.5 }), 0, 0.95, -0.545, 0.36, 0.09, 0.02)));   // caixa do detonador nas costas
    }
    if (L.top === 'star') {   // touca com estrela e a cauda do cometa: três mechas de luz que voam para trás
      hd.add(mesh(sph(HR * 1.07, 0, Math.PI * 2, 0, 1.2), HA(L.body, D2), 0, HY, 0)); hd.add(band(L.tc, 1.06, 1.2, Math.PI, 1.09)); hd.add(rot(mesh(shape(starPts(5, 0.3, 0.14), 0.09), HA(L.tc, { glow: 0.55 }), 0, HY + 0.4, HR * 0.72), -0.75, 0, 0));
      [[0, 0.62, 1.0], [-0.24, 0.5, 0.78], [0.24, 0.5, 0.78]].forEach((q, i) => { const pv = [q[0], HY + 0.36, -0.36], o = new THREE.Group(); for (let k = 0; k < 6; k++) { const f = k / 5, r = 0.19 * (1 - f * 0.72); o.add(mesh(GEO.ball, HA(k < 2 ? 0xffd23d : k < 4 ? 0xffe98a : 0xffffff, { glow: 0.25 + 0.4 * f }), q[0] * (1 + f * 0.8), HY + 0.36 + 0.16 * Math.sin(f * 2.6) - f * 0.1, -0.34 - f * 0.62 * q[2], r, r * 0.9, r * 1.25)); } put('head', o, 'ct' + i, pv, { w: 10 + i, z: 0.25, kv: -0.12, kr: 0.45, f: 0.14, ph: i * 1.7 }); });
    }
    if (L.top === 'plume') {   // penacho alto de cavaleiro, ombreiras largas e escudo redondo nas costas
      for (let i = 0; i < 12; i++) { const a = 0.55 - i * 0.2, q = 0.27 - Math.abs(i - 4) * 0.017; put('head', mesh(GEO.ball, HA(i & 1 ? L.tc : 0x1f52d8), 0, HY + Math.cos(a) * 0.72 + 0.08, Math.sin(a) * 0.74, 0.12, q, q), 'pl', [0, HY + 0.45, -0.1], { w: 11, z: 0.2, kv: -0.07, kr: 0.2, f: 0.05 }); }
      for (const sx of [-1, 1]) { put('upperarm' + (sx > 0 ? 'l' : 'r'), grp(mesh(GEO.sphM, HA(0x2f62d8), sx * 0.42, 1.2, 0, 0.27, 0.2, 0.28), mesh(new THREE.TorusGeometry(0.235, 0.04, 5, 18), HA(0xffd23d), sx * 0.52, 1.13, 0).rotateY(F))); }
      const sg = grp(rot(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 18), HA(0x2f62d8), 0, 0, 0), F, 0, 0), mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 22), HA(0xd5dcea), 0, 0, 0), mesh(shape(starPts(5, 0.25, 0.11), 0.06), HA(0xffd23d, { glow: 0.3 }), 0, 0, -0.05), rot(mesh(GEO.dome, HA(0xffe9a0), 0, 0, -0.06, 0.08, 0.08, 0.06), 0, Math.PI, 0)); sg.position.set(0, 0.92, -0.47); sg.rotation.x = 0.12; put('chest', sg);
    }
    if (L.top === 'pilot') {   // couro com abas soltas e uma hélice no cocuruto
      hd.add(rot(mesh(new THREE.TorusGeometry(HR * 1.1, 0.04, 5, 20, Math.PI * 0.95), HA(L.tc), 0, HY, 0), 0, -F, 0)); hd.add(band(L.tc, 1.1, 1.22, 1.15, 1.14));
      for (const sx of [-1, 1]) put('head', mesh(GEO.sphM, HA(0x4c3018), sx * HR * 1.04, HY - 0.3, 0.02, 0.09, 0.25, 0.19), 'fl' + (sx > 0 ? 'l' : 'r'), [sx * HR, HY - 0.08, 0.02], { w: 11, z: 0.25, kv: 0.5, kr: 0.3, f: 0.18, lo: -0.05 });
      hd.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.16, 8), HA(0xd9a441), 0, HY + 0.65, 0)); const bl = sx => rot(mesh(GEO.sphLo, HA(sx > 0 ? 0xffd23d : 0xffb01f), sx * 0.27, HY + 0.76, 0, 0.26, 0.022, 0.085), 0.35 * sx, 0, 0); put('head', grp(bl(1), bl(-1), mesh(GEO.ball, HA(0xd9281e), 0, HY + 0.78, 0, 0.08, 0.07, 0.08)), 'prop', [0, HY + 0.76, 0]);
    }
    if (L.top === 'halo') {   // coroa de cristais: um grande no meio e quatro em volta, com a argola de luz
      put('head', rot(mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 30), HA(L.tc, G1), 0, HY + 0.08, -0.34), 0, 0, 0), 'halo', [0, HY + 0.08, -0.34]);
      put('head', mesh(new THREE.OctahedronGeometry(0.23), HA(0xff4fd8, { glow: 0.75 }), 0, HY + 0.78, 0, 0.8, 1.25, 0.8), 'cr', [0, HY + 0.72, 0]);
      [[-0.32, 0.2, 0xffe14a], [0.32, 0.2, 0x5ff2ff], [-0.27, -0.27, 0x9a7bff], [0.27, -0.27, 0x7dff9a]].forEach(q => hd.add(rot(mesh(new THREE.OctahedronGeometry(0.14), HA(q[2], { glow: 0.65 }), q[0], HY + 0.55, q[1], 0.8, 1.3, 0.8), -q[1] * 1.2, 0, -q[0] * 1.6)));
    }
    if (L.top === 'pick') { const g = grp(rot(mesh(shape(BOLT.map(q => [q[0] * 3.4, q[1] * 3.4]), 0.12), HA(L.tc, { glow: 0.55 }), 0, 0, 0), 0, 0, 0)); g.position.set(0.42, HY + 0.76, 0.16); g.rotation.set(-0.35, -0.3, -0.55); put('afro', g); }   // raio dourado espetado no cabelo
    if (L.top === 'bow') {   // faixa e laço grande
      const w = (sx, c) => rot(mesh(GEO.sphM, HA(c), sx * 0.24, 0, 0, 0.24, 0.17, 0.1), 0, 0, sx * 0.28), g = grp(w(1, L.tc), w(-1, L.tc), mesh(GEO.ball, HA(0xffe14a), 0, 0, 0.03, 0.1, 0.1, 0.1), rot(mesh(GEO.sphLo, HA(0xd93a88), 0.1, -0.2, -0.03, 0.06, 0.19, 0.03), 0, 0, 0.35), rot(mesh(GEO.sphLo, HA(0xd93a88), -0.1, -0.2, -0.03, 0.06, 0.19, 0.03), 0, 0, -0.35));
      g.position.set(0.16, HY + 0.66, 0.02); g.rotation.set(-0.7, 0, -0.18); put('hr0', g, 'bow', [0.16, HY + 0.6, 0], { w: 17, z: 0.18, kv: -0.12, kr: 0.25, f: 0.07 }); put('hr0', rot(mesh(new THREE.TorusGeometry(0.61, 0.045, 5, 26, Math.PI), HA(L.tc), 0, HY, 0.03), -0.05, 0, 0));
    }
    if (L.top === 'flame') [[0, 0.27, 0.42, 0], [-0.21, 0.17, 0.32, 1], [0.21, 0.17, 0.32, 2], [0, 0.0, 0.42, 3], [-0.2, -0.12, 0.3, 4], [0.2, -0.12, 0.3, 5]].forEach(q => {   // topete em chamas: preto na raiz, laranja e amarelo nas pontas
      const o = new THREE.Group(), h = q[2]; o.add(mesh(new THREE.ConeGeometry(0.21, h * 1.2, 7), HA(0xd9361a, { glow: 0.12 }), 0, h * 0.36, 0)); o.add(mesh(new THREE.ConeGeometry(0.155, h * 1.1, 7), HA(L.tc, { glow: 0.35 }), 0, h * 0.82, -0.02)); o.add(mesh(new THREE.ConeGeometry(0.09, h * 0.8, 6), HA(0xffe14a, { glow: 0.6 }), 0, h * 1.12, -0.04)); o.position.set(q[0], HY + 0.47 - Math.abs(q[0]) * 0.3 - (q[1] < -0.1 ? 0.03 : 0), q[1] - 0.02); o.rotation.set(q[1] * 1.2 - 0.25, 0, -q[0] * 1.6); put('head', o, 'fm' + q[3], [q[0], HY + 0.45, q[1]], { w: 15 + q[3], z: 0.2, kv: -0.24, kr: 0.25, f: 0.1, ph: q[3] * 1.3 }); });
    if (L.top === 'speed') {   // óculos de corrida na testa e fita com pontas
      hd.add(band(0x10202c, 1.02, 1.2, Math.PI, 1.1)); for (const sx of [-1, 1]) { const g = grp(mesh(GEO.dome, HA(L.tc, { glow: 0.45 }), 0, 0, 0, 0.17, 0.13, 0.07), mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 18), HA(0xf4f7fa), 0, 0, 0, 1.05, 0.85, 1), mesh(GEO.dome, HA(0xffffff, { glow: 0.6 }), -0.05, 0.04, 0.055, 0.045, 0.025, 0.01)); g.position.set(sx * 0.2, HY + 0.4, HR * 0.86); g.rotation.set(-0.72, sx * 0.25, 0); hd.add(g);
        flap('head', 'n' + (sx > 0 ? 'l' : 'r'), rot(mesh(heroCloth(0.06, 0.09, 0.55, 0, L.tc, 0xffffff, 6), HA(0), sx * 0.07, HY + 0.3, -0.56), 0, sx * 0.35, 0), [sx * 0.07, HY + 0.3, -0.56], 0.55, { w: 10, z: 0.3, x0: 0.7, kv: 0.7, kr: 0.4, f: 0.16, zz: sx * 0.25 }, { w: 8, z: 0.25, kv: 0.25, kr: 0.6, f: 0.3 }); }
    }
    if (L.top === 'straw') {   // chapéu de palha jogado para trás (o rosto aparece na câmera do jogo), com um pintinho que se mexe em cima
      const S = HA(L.tc), S2 = HA(0xcf9f45), HP = [0, HY + 0.3, -0.13], hat = grp(mesh(new THREE.CylinderGeometry(HR * 1.42, HR * 1.52, 0.06, 22), S, 0, 0, 0), mesh(new THREE.TorusGeometry(HR * 1.48, 0.045, 5, 26), S2, 0, 0, 0).rotateX(F), mesh(new THREE.TorusGeometry(HR * 1.2, 0.022, 4, 24), S2, 0, 0.035, 0).rotateX(F), mesh(new THREE.CylinderGeometry(HR * 0.78, HR * 0.97, 0.36, 16), S, 0, 0.2, 0), mesh(new THREE.CylinderGeometry(HR * 0.985, HR * 0.99, 0.1, 16), HA(0xc2362b), 0, 0.08, 0)), dy = { w: 13, z: 0.25, kv: -0.06, kr: 0.12, f: 0.03 };
      hat.position.set(...HP); hat.rotation.x = -0.52; put('head', hat, 'hat', HP, dy);
      const Yl = HA(0xffdf3a, { glow: 0.08 }), ck = grp(mesh(GEO.sphM, Yl, 0, 0.14, 0, 0.21, 0.18, 0.21), mesh(GEO.sphM, Yl, 0, 0.36, 0.08, 0.15, 0.145, 0.145), rot(mesh(new THREE.ConeGeometry(0.055, 0.12, 5), HA(0xff8a1f), 0, 0.35, 0.25), F, 0, 0), rot(mesh(new THREE.ConeGeometry(0.03, 0.12, 4), Yl, 0, 0.53, 0.06), -0.3, 0, 0)); for (const sx of [-1, 1]) { ck.add(mesh(GEO.ball, HA(0x14151b), sx * 0.075, 0.4, 0.19, 0.026, 0.032, 0.022)); ck.add(rot(mesh(GEO.sphLo, HA(0xf5c51f), sx * 0.2, 0.15, -0.02, 0.05, 0.11, 0.13), 0, 0, sx * 0.35)); }
      const CP0 = [0, HP[1] + 0.33, HP[2] - 0.2]; ck.position.set(...CP0); ck.rotation.x = -0.15; put('hat', ck, 'chick', CP0, { w: 15, z: 0.18, kv: -0.12, kr: 0.3, f: 0.1 });
    }
    if (L.top === 'tophat') {   // cartola torta: de dentro dela espia um coelho
      const P = [0.04, HY + 0.4, -0.08], g = grp(mesh(new THREE.CylinderGeometry(HR * 1.32, HR * 1.32, 0.06, 22), HA(0x2c2444), 0, 0, 0), mesh(new THREE.TorusGeometry(HR * 1.3, 0.04, 5, 26), HA(0x7a3fd0), 0, 0.01, 0).rotateX(F), mesh(new THREE.CylinderGeometry(HR * 0.98, HR * 0.8, 0.66, 18, 1, true), HA(0x2c2444, D2), 0, 0.33, 0), mesh(new THREE.TorusGeometry(HR * 0.97, 0.035, 5, 24), HA(0x7a3fd0), 0, 0.66, 0).rotateX(F), mesh(new THREE.CylinderGeometry(HR * 0.86, HR * 0.84, 0.13, 18, 1, true), HA(0xff3d6e, { glow: 0.35 }), 0, 0.12, 0), mesh(new THREE.CylinderGeometry(HR * 0.9, HR * 0.9, 0.02, 16), HA(0x0d0a16), 0, 0.5, 0)), dy = { w: 11, z: 0.24, kv: -0.07, kr: 0.16, f: 0.04 };
      g.position.set(...P); g.rotation.set(-0.42, 0, -0.16); put('head', g, 'hat', P, dy);
      const W = HA(0xfbf7f2, { glow: 0.06 }), Pk = HA(0xff9ec0), rb = grp(mesh(GEO.sphM, W, 0, 0.1, 0, 0.23, 0.21, 0.21), mesh(GEO.ball, HA(0xff7aa8), 0, 0.09, 0.21, 0.035, 0.028, 0.025)); for (const sx of [-1, 1]) { rb.add(rot(mesh(GEO.sphLo, W, sx * 0.11, 0.42, -0.02, 0.075, 0.24, 0.05), 0, 0, -sx * 0.2)); rb.add(rot(mesh(GEO.sphLo, Pk, sx * 0.112, 0.42, 0.018, 0.042, 0.18, 0.025), 0, 0, -sx * 0.2)); rb.add(mesh(GEO.ball, HA(0x1b1016), sx * 0.085, 0.15, 0.175, 0.03, 0.038, 0.025)); }
      const R0 = [P[0] + 0.1, P[1] + 0.52, P[2] - 0.22]; rb.position.set(...R0); rb.rotation.set(-0.42, 0, -0.16); put('hat', rb, 'rab', R0, { w: 12, z: 0.2, kv: -0.1, kr: 0.3, f: 0.08 });
    }
    if (L.stache != null) for (const sx of [-1, 1]) {   // bigodão: duas pontas viradas para cima
      const g = grp(mesh(GEO.ball, HA(L.stache), sx * 0.13, HY - 0.2, HR * 0.95, 0.15, 0.065, 0.07), rot(mesh(GEO.ball, HA(L.stache), sx * 0.29, HY - 0.14, HR * 0.87, 0.07, 0.1, 0.05), 0, 0, sx * 0.6)); put('head', g, 'st' + (sx > 0 ? 'l' : 'r'), [sx * 0.04, HY - 0.2, HR * 0.95], { w: 22, z: 0.15, f: 0.06, kr: 0.1 });
    }
    if (L.nose != null) hd.add(mesh(GEO.ball, HA(L.nose), 0, HY - 0.1, HR * 1.04, 0.085, 0.085, 0.085));
    // ---------- corpo ----------
    if (hi === 0) {   // controle da bomba remota, sempre na mão direita: caixa com faixa, botão aceso e antena comprida
      const X = -0.9, Y = 1.08, Z = 0.05, B = o => put('handr', o, 'rmt', [X, Y, Z]); B(grp(mesh(new THREE.BoxGeometry(0.22, 0.13, 0.15), HA(0x23262f), X - 0.06, Y, Z), mesh(new THREE.BoxGeometry(0.06, 0.14, 0.16), HA(0xffe14a), X - 0.02, Y, Z), mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.06, 12), HA(0xff2a1a, { glow: 1 }), X - 0.12, Y + 0.08, Z), mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.26, 6), HA(0xd7dee9), X - 0.29, Y, Z - 0.05).rotateZ(F), mesh(GEO.sphM, HA(0xff5a1a, { glow: 1 }), X - 0.43, Y, Z - 0.05, 0.055, 0.055, 0.055)));
    }
    if (hi === 2) {   // escudo redondo no antebraço, azul com faixa prata e rebites; a segunda peça é o mesmo escudo rachado
      const X = 0.66, Y = 1.3, piv = [X, 1.08, 0], sh = cr => { const g = new THREE.Group(), R = 0.44; g.add(mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.9, 0.07, 22), HA(0x2456d6), 0, 0, 0), mesh(new THREE.BoxGeometry(0.2, 0.09, R * 1.64), HA(0xdfe7f5), 0, 0, 0)); for (let q = 0; q < 8; q++) g.add(mesh(GEO.sphM, HA(0xfff0b0), Math.cos(q * 0.785 + 0.39) * R * 0.9, 0.05, Math.sin(q * 0.785 + 0.39) * R * 0.9, 0.04, 0.03, 0.04)); g.add(mesh(new THREE.TorusGeometry(R * 0.9, 0.055, 7, 26), HA(0xffc93d, { glow: 0.12 }), 0, 0.01, 0).rotateX(F), mesh(GEO.sphM, HA(0xffc93d, { glow: 0.2 }), 0, 0.04, 0, 0.12, 0.07, 0.12)); if (cr) for (const z of [[0.1, 0.12, 0.7, 0.3], [0.22, 0.03, -0.5, 0.2], [-0.12, -0.14, 0.9, 0.3], [-0.24, 0.02, -0.4, 0.22], [0.02, 0.28, 1.5, 0.24], [0.06, -0.26, 1.2, 0.24]]) g.add(mesh(new THREE.BoxGeometry(z[3], 0.03, 0.035), HA(0x0b0e18), z[0], 0.045, z[1]).rotateY(z[2])); g.position.set(X, Y, 0); return g; };
      put('lowerarml', sh(0), 'shA', piv); put('lowerarml', sh(1), 'shB', piv);
    }
    if (hi === 8) {   // bochechas e barriga que incham quando a bomba está dentro
      for (const sx of [-1, 1]) { const P = [sx * 0.2, HY - 0.24, HR * 0.72]; put('head', mesh(GEO.sphM, HA(0xf0a688), P[0], P[1], P[2], 0.26, 0.17, 0.17), 'ck' + (sx > 0 ? 'l' : 'r'), P); }
      const Q = [0, 0.82, 0.12]; put('chest', mesh(GEO.sphM, HA(0xd9281e), Q[0], Q[1], Q[2], 0.47, 0.42, 0.46), 'bel', Q);
    }
    if (hi === 9) for (let q = 0; q < 6; q++) {   // crista azul acesa, varrida para trás: é ela que se reconhece de cima
      const a = -0.55 + q * 0.42, r = HR * 1.16, k = 1 - Math.abs(q - 2) * 0.12, o = grp(mesh(new THREE.ConeGeometry(0.2 * k, 0.6 * k, 6), HA(q & 1 ? 0xd6f6ff : 0x19c8ff, { glow: 0.75 }), 0, 0.12, -0.07, 0.6, 1, 1)); o.children[0].rotation.x = -0.75; o.position.set(0, HY + Math.cos(a) * r, -Math.sin(a) * r); o.rotation.x = -a; hd.add(o);
    }
    put('head', hd);
    if (L.bow != null) { const bw = new THREE.Group(); for (const sx of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(0.12, 0.22, 8), HA(L.bow), sx * 0.13, 1.26, 0.36); c.rotation.z = sx * F; bw.add(c); } bw.add(mesh(GEO.ball, HA(L.bow), 0, 1.26, 0.37, 0.06, 0.06, 0.06)); put('chest', bw); }
    if (L.scarfK != null) { put('chest', grp(mesh(new THREE.TorusGeometry(0.27, 0.085, 7, 18), HA(L.scarfK), 0, 1.23, 0.02).rotateX(F), mesh(new THREE.TorusGeometry(0.275, 0.03, 5, 18), HA(0xffd23d), 0, 1.27, 0.02).rotateX(F))); flap('chest', 'sc', rot(mesh(heroCloth(0.09, 0.14, 0.75, 0, L.scarfK, 0xffd23d, 7), HA(0), 0.14, 1.2, -0.26), 0, 0.25, 0), [0.14, 1.2, -0.26], 0.75, { w: 9, z: 0.3, x0: 0.25, kv: 0.85, kr: 0.4, f: 0.14, lo: 0.05 }, { w: 7, z: 0.25, kv: 0.3, kr: 0.6, f: 0.3 }); }
    if (L.cuff != null) for (const sd of ['l', 'r']) put('lowerarm' + sd, mesh(new THREE.TorusGeometry(0.115, 0.035, 5, 14), HA(L.cuff, { glow: 0.15 }), sd === 'l' ? 0.68 : -0.68, 1.1, 0).rotateY(F));
    if (L.cape != null) { const w0 = L.top === 'plume' ? 0.36 : 0.3, ln = L.top === 'tophat' ? 0.95 : 0.82; flap('chest', 'cp', mesh(heroCloth(w0, w0 * 1.55, ln, 0.07, L.cape, L.mask === 'ninja' ? 0x4a4360 : L.top === 'tophat' ? 0xff3d6e : L.trim, 8, L.mask === 'ninja' ? 0.14 : 0), HA(0), 0, 1.2, L.top === 'plume' ? -0.3 : -0.27), [0, 1.2, -0.27], ln, { w: 8.5, z: 0.42, x0: 0.1, kv: 0.62, kr: 0.12, f: 0.07, lo: 0.04 }, { w: 7, z: 0.3, kv: 0.22, kr: 0.2, f: 0.16, lo: -0.25 }); }
    // emblema em relevo no peito, sobre uma placa escura (antes era um recorte plano que afundava na roupa)
    const ch = new THREE.Group(), E = HA(L.ec, G1), ez = L.base === 1 ? 0.4 : 0.375, ey = 0.99, at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, ey + y, ez + z); o.rotation.x = -0.12; ch.add(o); return o; }, poly = (p, d = 0.04, m = E) => new THREE.Mesh(shape(p, d), m);
    if (L.emb && L.emb !== 'bolt0') { const o = at(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, L.emb === 'wings' ? 6 : 18), HA(L.emb === 'shield' ? 0xe8eefc : 0x1d2030)), 0, 0, -0.025); o.rotation.x = F - 0.12; }
    if (L.emb === 'bolt') at(poly(BOLT));
    if (L.emb === 'star') at(poly(starPts(5, 0.14, 0.06)));
    if (L.emb === 'star4') at(poly(starPts(4, 0.15, 0.045)));
    if (L.emb === 'prism') { at(poly([[0, 0.12], [-0.12, -0.08], [0.12, -0.08]])); at(poly([[0, 0.045], [-0.045, -0.04], [0.045, -0.04]], 0.05, HA(0xff4fd8, G1))); }
    if (L.emb === 'wings') { at(new THREE.Mesh(GEO.sphLo, E)).scale.set(0.055, 0.055, 0.04); for (const sx of [-1, 1]) at(poly([[sx * 0.05, 0.03], [sx * 0.26, 0.09], [sx * 0.2, 0.0], [sx * 0.14, -0.035], [sx * 0.05, -0.04]])); }
    if (L.emb === 'shield') { at(poly([[-0.1, 0.1], [0, 0.125], [0.1, 0.1], [0.095, -0.02], [0, -0.13], [-0.095, -0.02]])); at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 5), E)).rotation.z = Math.PI; }
    if (L.emb === 'swirl') { at(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 6, 20, 4.8), E)); at(new THREE.Mesh(GEO.sphLo, E)).scale.set(0.045, 0.045, 0.03); }
    put('chest', ch);
    if (L.tail != null) { let px = 0, py = 0.5, pz = -0.3; const pv = [[0, 0.5, -0.28]], P = []; for (let i = 0; i < 16; i++) { const a = -0.45 + i * 0.4, st = 0.135 * (1 - i * 0.04), q = 0.12 * (1 - i * 0.045); P.push([mesh(GEO.ball, HA(i % 4 === 3 ? L.trim : i % 4 === 1 ? 0xffc93d : L.tail), px, py, pz, q * 0.95, q, q), i]); pz -= Math.cos(a) * st; py += Math.sin(a) * st; if (i === 4) pv.push([px, py, pz]); }
      for (const [o, i] of P) if (i < 5) put('hips', o, 'tl0', pv[0], { w: 8, z: 0.25, kv: -0.12, kr: 0.6, f: 0.05, wg: 0.28 }); else put('tl0', o, 'tl1', pv[1], { w: 7, z: 0.2, kv: -0.1, kr: 0.7, f: 0.08, wg: 0.4, ph: 1 }); }
    const g = new THREE.BufferGeometry(), pk = (src, n, T = Float32Array) => { const o = new T(KP.length * n); for (let k = 0; k < KP.length; k++) for (let e = 0; e < n; e++) o[k * n + e] = src[KP[k] * n + e]; return o; };
    g.setAttribute('position', new THREE.BufferAttribute(pk(gb.p, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(pk(gb.n, 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(pk(gb.c, 3), 3)); g.setAttribute('glow', new THREE.BufferAttribute(pk(gb.g, 1), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(pk(SI, 4, Uint16Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(pk(SW, 4, Uint8Array), 4, true)); g.setIndex(IX);
    g.computeBoundingBox(); acc = { g, J, top: g.boundingBox.max.y }; ACC.set(hi, acc);
  }
  // esqueleto desta cópia: ossos reais do modelo + ossinhos alinhados aos eixos do modelo (x = lado, y = cima, z = frente)
  const fx = {}, bones = [], inv = [], W = new THREE.Matrix4(), Mi = new THREE.Matrix4().copy(m.matrixWorld).invert();
  for (const j of acc.J) {
    if (!j.par) { const b = bone(j.n); bones.push(b); inv.push(new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(m.matrixWorld)); continue; }
    const p = fx[j.par], par = p ? p.b : bone(j.par), b = new THREE.Bone(); par.add(b);
    W.makeTranslation(j.piv[0], j.piv[1], j.piv[2]).premultiply(m.matrixWorld).premultiply(_mA.copy(par.matrixWorld).invert()).decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true);
    fx[j.n] = { b, p0: b.position.clone(), q0: b.quaternion.clone(), d: j.dyn || null, s: [0, 0, 0, 0] }; bones.push(b); inv.push(new THREE.Matrix4().makeTranslation(-j.piv[0], -j.piv[1], -j.piv[2]));
  }
  const o = new THREE.SkinnedMesh(acc.g, accMat()); o.name = 'HeroAcc'; o.boundingSphere = _bSph; m.add(o); o.updateMatrixWorld(true); o.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  return fx;
}
const MD = { ready: false, ver: 0, src: [], h: [], clips: {} };
async function loadModels() {
  if (!HOSTED) return;
  const simple = () => { if (MD.ready) return; abPortraits(); }, slow = setTimeout(simple, 2500);   // rede lenta ou sem modelos: retrato do boneco simples
  try {
    const L = new GLTFLoader(), ld = u => new Promise((res, rej) => L.load(u, q => { abLoad(1 / (MODELS.length + 1)); res(q); }, undefined, rej));
    const all = await Promise.all([ld('models/anims.glb')].concat(MODELS.map(n => ld('models/' + n + '.glb'))));
    for (const c of all[0].animations) MD.clips[c.name] = c;
    for (let i = 0; i < MODELS.length; i++) { const sc = all[i + 1].scene; sc.traverse(o => { if (o.isMesh && o.material) { o.material.roughness = 0.72; o.material.metalness = 0.05; } }); sc.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(sc); MD.src[i] = sc; MD.h[i] = Math.max(0.5, bb.max.y - bb.min.y); }
    clearTimeout(slow); MD.ready = true; MD.ver++; abPortraits();
  } catch (e) { console.warn('modelos 3D indisponíveis, usando bonecos simples', e); clearTimeout(slow); simple(); }
}
function setAnim(c, name, fade, once) {
  const a = c.acts[name]; if (!a || (c.cur === a && !once)) return;
  if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
  a.enabled = true; a.timeScale = 1; a.setEffectiveWeight(1);
  if (c.cur !== a && name === 'Idle' && c.seed) a.time = (c.seed * 0.37 % 1) * a.getClip().duration;
  if (c.cur && c.cur !== a) { if (!once) a.reset(); if (fade > 0) a.crossFadeFrom(c.cur, fade, false); else c.cur.stop(); }
  a.play(); c.cur = a; c.curName = name;
}
function actOnce(c, name, dur) { if (!c || !c.mixer || !c.acts[name] || !c.alive) return; setAnim(c, name, 0.06, true); c.one = dur || Math.min(0.8, c.acts[name].getClip().duration); }
function mkShield(g, s, y) { if (!G.shieldMat) G.shieldMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fc3ff).multiplyScalar(1.4), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); const sh = new THREE.Mesh(GEO.sph, G.shieldMat); sh.scale.setScalar(s); sh.position.y = y; sh.visible = false; g.add(sh); return sh; }
function buildChar(ch, slot) {
  const L = LOOKS[ch]; let c;
  if (!MD.ready || !MD.src[L.base]) c = buildCharProc(ch, slot);
  else {
    geos(); const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
    const m = SkeletonUtils.clone(MD.src[L.base]), k0 = 0.6 * (L.sc || 1); m.scale.set(k0 * (L.wide || 1), k0, k0 * (L.wide || 1)); m.updateMatrixWorld(true); const fx = dressHero(m, L, ch); mergeSkin(m, L, ch); rig.add(m);
    const mixer = new THREE.AnimationMixer(m), acts = {}; for (const k in MD.clips) acts[k] = mixer.clipAction(MD.clips[k]);
    c = { g, rig, shield: mkShield(g, 0.72, 0.66), ch, mixer, acts, cur: null, curName: '', one: 0, board: null, ph: 0, x: 0, y: 0, rot: 0, alive: false, dead: 0, sc: 1, col: CHARS[ch].col, root: m, tagY: (L.ht || 1.75) * (L.sc || 1), seed: slot * 1.7 + ch * 0.9 }; heroInit(c, m, fx);
    setAnim(c, 'Idle', 0); mixer.update(0.03); heroRest(c);
  }
  c.ver = MD.ver; c.lo = G.lo; c.c3 = new THREE.Color(colOf(slot)); return c;
}
// libera o que é só deste boneco (as geometrias e materiais compartilhados ficam)
function charFree(c) {
  if (!c) return; if (c.g.parent) c.g.parent.remove(c.g);
  if (c.mixer) { c.mixer.stopAllAction(); c.mixer.uncacheRoot(c.root); }
  c.g.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); const mt = o.material; if (mt && mt.userData && mt.userData.own) { if (mt.map) mt.map.dispose(); mt.dispose(); } });
}
function poseBoard(c, dash) { if (!c.board) return; if (dash) { c.board.position.set(0, 0.02, 0); c.board.rotation.set(0, 0, 0); } else { c.board.position.set(0, 0.62, -0.135); c.board.rotation.set(Math.PI / 2 - 0.12, 0, 0); } }
function animChar(c, st, dt, t) {
  if (c.mixer) {
    if (c.one > 0) c.one -= dt;
    else heroClip(c, st);
    heroUndo(c); c.mixer.update(dt); heroMotion(c, st, dt, t);
    return;
  }
  c.ph += dt * (st.moving ? 11 : 2);
  const sw = st.moving && !st.dash ? Math.sin(c.ph) * 0.8 : 0;
  c.legL.rotation.x = sw; c.legR.rotation.x = -sw; c.armL.rotation.x = -sw * 0.8; c.armR.rotation.x = sw * 0.8;
  c.armL.rotation.z = -0.1; c.armR.rotation.z = 0.1; c.rig.rotation.x = 0;
  c.rig.position.y = st.moving ? Math.abs(Math.cos(c.ph)) * 0.035 : Math.sin(t * 2 + c.ph) * 0.006;
  if (st.dash) { c.rig.rotation.x = 0.3; c.legL.rotation.x = 0.5; c.legR.rotation.x = -0.35; c.armL.rotation.x = -0.9; c.armR.rotation.x = 0.9; }
  if (st.win) { c.rig.position.y = Math.abs(Math.sin(t * 6)) * 0.28; c.armL.rotation.z = -2.6; c.armR.rotation.z = 2.6; c.armL.rotation.x = c.armR.rotation.x = 0; }
  poseBoard(c, st.dash);
}
// ---------- vida dos heróis: molas, rosto, gestos e danças. Tudo é função do tempo (molas em solução exata), igual a 60 ou 120 quadros por segundo ----------
const _hqA = new THREE.Quaternion(), _hqB = new THREE.Quaternion(), _hqC = new THREE.Quaternion(), _hvA = new THREE.Vector3(), _hvB = new THREE.Vector3(), _heE = new THREE.Euler();
const HBN = { head: 'head', chest: 'chest', spine: 'spine', hips: 'hips', ual: 'upperarml', lal: 'lowerarml', hal: 'handl', uar: 'upperarmr', lar: 'lowerarmr', har: 'handr' };
function heroInit(c, m, fx) {
  c.fx = fx; c.dy = []; for (const k in fx) if (fx[k].d) c.dy.push(fx[k]); c.B = {}; for (const k in HBN) c.B[k] = m.getObjectByName(HBN[k]);
  c.svB = []; c.svQ = []; c.svN = 0; c.ex = { o: 1, sm: 0.6, mo: 0, bt: 0, by: 0, ps: 1, hp: 0, xx: 0, gx: 0, gy: 0 }; c.sq = [1, 0]; c.ln = [0, 0]; c.bk = [0, 0]; c.hy = [0, 0]; c.hx = [0, 0];
  c.vx = c.vz = c.vf = c.vl = c.vs = c.wr = c.fk = c.fa = 0; c.px = null; c.blT = 1 + c.seed % 2; c.gzT = 0; c.gzx = c.gzy = 0; c.idT = c.seed % 3; c.joy = 0; c.pw = 0; c.wT = 0; c.sT = 0; c.dyaw = 0; c.spin = 0;
}
// mola amortecida, solução exata: s[i] = posição, s[i+1] = velocidade
function heroSpr(s, i, tg, w, z, dt) { const x = s[i] - tg, v = s[i + 1], a = z * w, b = w * Math.sqrt(1 - z * z), e = Math.exp(-a * dt), c = Math.cos(b * dt), n = Math.sin(b * dt) / b; s[i] = tg + e * (x * c + (v + a * x) * n); s[i + 1] = e * (v * c - (a * v + w * w * x) * n); return s[i]; }
function heroQ(b, top, out) { out.copy(b.quaternion); for (let p = b.parent; p && p !== top; p = p.parent) out.premultiply(p.quaternion); return out; }
// a pose do clipe é guardada antes de mexer num osso e devolvida antes do mixer: assim nada acumula
function heroKeep(c, b) { for (let i = 0; i < c.svN; i++) if (c.svB[i] === b) return; const n = c.svN++; c.svB[n] = b; (c.svQ[n] || (c.svQ[n] = new THREE.Quaternion())).copy(b.quaternion); }
function heroUndo(c) { for (let i = 0; i < c.svN; i++) c.svB[i].quaternion.copy(c.svQ[i]); c.svN = 0; }
// gira um osso em torno dos eixos do modelo (x = lado, y = cima, z = frente)
function heroRot(c, b, x, y, z) { if (!b || (!x && !y && !z)) return; heroKeep(c, b); heroQ(b.parent, c.root, _hqA); _hqB.setFromEuler(_heE.set(x, y, z, 'YXZ')); _hqC.copy(_hqA).invert(); b.quaternion.premultiply(_hqA).premultiply(_hqB).premultiply(_hqC); }
// aponta um osso (na direção do filho) para um rumo do modelo, com peso w
function heroAim(c, b, ch, x, y, z, w) { if (!b || !ch || w <= 0.001) return; heroKeep(c, b); heroQ(b, c.root, _hqA); _hvA.copy(ch.position).normalize().applyQuaternion(_hqA); _hvB.set(x, y, z).normalize(); _hqB.setFromUnitVectors(_hvA, _hvB); _hqC.identity().slerp(_hqB, Math.min(1, w)); _hqC.multiply(_hqA); heroQ(b.parent, c.root, _hqA).invert(); b.quaternion.copy(_hqA.multiply(_hqC)); }
// braço (sg = 1 esquerdo, -1 direito): rumo do braço e do antebraço; x positivo = para fora do corpo
function heroArm(c, sg, a, b, d, e, f, g, w) { const B = c.B, l = sg > 0; heroAim(c, l ? B.ual : B.uar, l ? B.lal : B.lar, sg * a, b, d, w); heroAim(c, l ? B.lal : B.lar, l ? B.hal : B.har, sg * e, f, g, w); }
// gesto próprio de cada herói: serve parado (de vez em quando) e de pose nos retratos
function heroGest(c, k, t) {
  const A = (sg, a, b, d, e, f, g) => heroArm(c, sg, a, b, d, e, f, g, k), hip = sg => A(sg, 0.72, -0.66, -0.2, -0.75, -0.42, 0.42), s = Math.sin(t * 9);
  switch (c.ch) {
    case 0: A(-1, 0.8, 0.25, 0.3, -0.05, 0.95, 0.05); A(1, 0.5, -0.5, 0.6, 0.1, 0.5, 0.9); heroRot(c, c.B.head, 0, 0, -0.16 * k); break;             // ouve o rádio no fone
    case 1: A(-1, 0.55, 0.85, 0.15, 0.25, 0.95 + 0.05 * s, 0.1); hip(1); heroRot(c, c.B.chest, -0.1 * k, 0, 0.12 * k); break;                          // aponta para o céu
    case 2: A(-1, 0.55, -0.45, 0.6, -0.85, 0.35 + 0.1 * s, 0.45); hip(1); heroRot(c, c.B.chest, -0.12 * k, 0, 0); break;                             // punho no peito
    case 3: A(-1, 0.45, -0.35, 0.8, -0.8, 0.75, 0.35); A(1, 0.45, -0.45, 0.8, -0.85, 0.45, 0.35); heroRot(c, c.B.chest, 0.1 * k, 0.25 * k, 0); break;  // selo ninja
    case 4: A(-1, 0.85, 0.35, 0.35, 0.3 + 0.35 * s, 0.9, 0.2); A(1, 0.7, -0.45, 0.4, 0.5, 0.25, 0.7); heroRot(c, c.B.head, 0, 0, 0.12 * s * k); break;   // tchauzinho
    case 5: A(-1, 1, 0.05, 0.1, 0.05, 1, 0.1); A(1, 1, 0.05, 0.1, 0.05, -1, 0.1); heroRot(c, c.B.head, 0, 0.2 * Math.sign(s) * k, 0); break;            // pose de robô
    case 6: A(-1, 0.85, 0.25, 0.35, -0.68, 0.72, 0.12); hip(1); heroRot(c, c.B.chest, -0.1 * k, 0, 0); break;                                         // continência
    case 7: A(-1, 0.75, 0.6, 0.25, 0.7, 0.75, 0.2); hip(1); heroRot(c, c.B.chest, 0, -0.2 * k, 0.1 * k); break;                                       // dedo para o alto
    case 8: hip(1); A(-1, 0.85, 0.2, 0.1, -0.1, 0.95, -0.25); heroRot(c, c.B.head, -0.08 * k, 0.3 * k, 0.14 * k); break;                              // joga o cabelo
    case 9: A(-1, 0.35, -0.6, -0.6 - 0.4 * s, 0.05, 0.1, 1); A(1, 0.35, -0.6, -0.6 + 0.4 * s, 0.05, 0.1, 1); heroRot(c, c.B.chest, 0.14 * k, 0.12 * s * k, 0); break;   // corre sem sair do lugar
    case 10: A(-1, 0.95, 0.1, 0.3, 0.6, 0.65, 0.3); A(1, 0.95, 0.1, 0.3, 0.6, 0.65, 0.3); heroRot(c, c.B.chest, -0.14 * k, 0, 0.05 * s * k); break;     // "sejam bem-vindos"
  }
}
const HRD = { clip: 'Idle', sp: 1 }, HDA = [HRD, HRD, { clip: 'Running_A', sp: 0.72 }, HRD, { clip: 'Walking_A', sp: 0.9 }, HRD, { clip: 'Running_A', sp: 1.2 }, HRD, HRD, { clip: 'Running_A', sp: 1.7 }, HRD];
// dança da vitória, uma por herói. T = segundos desde o começo; devolve altura, giro, inclinações e achatamento
const HDO = { y: 0, yaw: 0, rx: 0, rz: 0, sq: 1, x: 0 };
function heroDance(c, T, hold) {
  const O = HDO, B = T * 2.15, q4 = B % 4, u = B % 1, bar = (B / 4) | 0, P1 = Math.PI, S = Math.sin, ab = Math.abs, w = Math.min(1, T * 5), mir = bar & 1 ? -1 : 1; O.y = O.yaw = O.rx = O.rz = O.x = 0; O.sq = 1;
  const A = (sg, a, b, d, e, f, g) => heroArm(c, sg, a, b, d, e, f, g, w), hop = (h, k) => { const j = S(P1 * k); O.y += h * j; O.sq *= 1 + 0.16 * ab(Math.cos(P1 * k)) * (k < 0.12 || k > 0.88 ? -1.6 : 0.5); };
  switch (c.ch) {
    case 0: if (q4 < 3) { const p = ab(S(P1 * q4)); A(1, 0.3, -0.35 - 0.4 * p, 0.8, -0.45, 0.35 - 1.2 * p, 0.6); A(-1, 0.3, -0.35 - 0.4 * p, 0.8, -0.45, 0.35 - 1.2 * p, 0.6); O.sq = 1.04 - 0.17 * p; O.rx = 0.16 * p; } else { hop(0.65, u); O.yaw = smooth(u) * P1 * 2; A(1, 0.7, 0.8, 0, 0.45, 0.9, 0); A(-1, 0.7, 0.8, 0, 0.45, 0.9, 0); } break;     // três apertos no detonador e... bum!
    case 1: { const j = ab(S(P1 * B)); hop(0.42, u); A(1, 1, j * 1.8 - 0.9, 0, 0.8, j * 2 - 0.9, 0); A(-1, 1, j * 1.8 - 0.9, 0, 0.8, j * 2 - 0.9, 0); if (q4 >= 2) O.yaw = smooth((q4 - 2) / 2) * P1 * 2 * mir; } break;                                       // polichinelo-estrela com pirueta
    case 2: { const p = ab(S(P1 * B)); A(-mir, 0.35, 0.55 + 0.45 * p, 0.25, 0.1, 1, 0.1); A(mir, 0.72, -0.66, -0.2, -0.75, -0.42, 0.42); O.yaw = S(B * P1 / 4) * 0.6; O.rz = S(P1 * B) * 0.12; O.y = 0.14 * p; O.sq = 1 - 0.1 * (1 - p); } break;                                                         // marcha heroica, punho no ar
    case 3: if (q4 < 1.4) { O.yaw = smooth(q4 / 1.4) * P1 * 4 * mir; hop(0.3, q4 / 1.4); A(1, 1, 0.1, 0, 1, 0.1, 0); A(-1, 1, 0.1, 0, 1, 0.1, 0); } else { const k = Math.min(1, (q4 - 1.4) * 7); O.sq = 1 - 0.16 * k - 0.03 * S(q4 * 9); O.rz = -0.2 * mir * k; O.yaw = 0.45 * mir * k; A(mir, 0.95, 0.15, 0.4, 0.8, 0.25, 0.6); A(-mir, 0.7, 0.75, -0.3, -0.5, 0.8, 0.3); } break;   // redemoinho e pose de sombra
    case 4: { const h = S(P1 * B); O.x = 0.12 * h; O.rz = -0.2 * h; O.yaw = S(B * P1 / 4) * 0.7; O.sq = 1 + 0.05 * Math.cos(P1 * 2 * B); A(1, 0.8, 0.45 + 0.45 * h, 0.2, 0.55, 0.7 + 0.5 * S(P1 * B - 0.9), 0.2); A(-1, 0.8, 0.45 - 0.45 * h, 0.2, 0.55, 0.7 - 0.5 * S(P1 * B - 0.9), 0.2); } break;                  // rebolado de ondas
    case 5: { const b2 = (B * 2) | 0, k = smooth(Math.min(1, (B * 2 % 1) * 3.2)), yw = [0, -0.6, 0, 0.6], a = lerp(yw[(b2 >> 1) + 3 & 3], yw[(b2 >> 1) & 3], b2 & 1 ? 1 : k), v = b2 & 1 ? 1 : -1, p = lerp(-v, v, k); O.yaw = a * 1.3; O.sq = 1 - 0.1 * S(k * P1); O.rz = 0.13 * p; O.x = 0.07 * p; A(1, 1, 0.05, 0.1, 0.05, p, 0.15); A(-1, 1, 0.05, 0.1, 0.05, -p, 0.15); heroRot(c, c.B.head, 0, -a * 0.8, 0.14 * p); } break;   // dança do robô
    case 6: { const bk = 0.34 + 0.1 * S(T * 3); O.yaw = 1.15 * S(T * 1.9); O.x = 0.3 * S(T * 1.9 - 0.6); O.rz = -0.42 * Math.cos(T * 1.9 - 0.3) * (0.9 + bk * 0.1); O.y = 0.3 + 0.16 * S(T * 3.8); O.rx = 0.12; A(1, 1, 0.05, 0, 1, 0.05, 0); A(-1, 1, 0.05, 0, 1, 0.05, 0); } break;                                                // aviãozinho em curva
    case 7: { const k = smooth(clamp(u * 3, 0, 1)), v = (B | 0) & 1 ? k : 1 - k; A(-1, lerp(-0.2, 0.95, v), lerp(-0.6, 0.55, v), lerp(0.7, 0.4, v), lerp(-0.7, 0.9, v), lerp(-0.5, 0.75, v), lerp(0.5, 0.4, v)); A(1, 0.72, -0.66, -0.2, -0.75, -0.42, 0.42); O.rz = lerp(-0.12, 0.16, v); O.x = lerp(0.1, -0.08, v); O.sq = 1 - 0.09 * S(u * P1); O.yaw = -0.25 + 0.2 * S(B * P1 / 4); } break;   // passo de discoteca
    case 8: if (q4 < 3) { const k = q4 / 3; O.yaw = (k * k * (3 - 2 * k)) * P1 * 6; O.y = 0.12 + 0.1 * S(k * P1); O.sq = 1.08; A(1, 0.55, 0.8, 0.15, -0.55, 0.8, 0.1); A(-1, 0.55, 0.8, 0.15, -0.55, 0.8, 0.1); } else { const k = S(u * P1); O.sq = 1 - 0.16 * k; O.rx = 0.3 * k; A(1, 0.9, -0.45, 0.1, 0.8, -0.3, 0.2); A(-1, 0.9, -0.45, 0.1, 0.8, -0.3, 0.2); } break;   // pirueta e reverência
    case 9: { const h = S(P1 * 2 * B); O.x = 0.09 * h; O.rz = 0.12 * h; A(1, 0.25 - 0.7 * h, -0.8, 0.45 * Math.cos(P1 * B), 0.1 - 0.7 * h, -0.75, 0.25); A(-1, 0.25 + 0.7 * h, -0.8, 0.45 * Math.cos(P1 * B), 0.1 + 0.7 * h, -0.75, 0.25); O.yaw = 0.5 * S(B * P1 / 4); if (q4 > 3.4) hop(0.3, (q4 - 3.4) / 0.6); } break;   // o mais rápido: braços de lado a lado correndo no lugar
    case 10: if (q4 < 2) { const f = S(P1 * 4 * B); A(1, 0.95, -0.15 + 0.5 * f, -0.1, -0.7, -0.35, 0.5); A(-1, 0.95, -0.15 + 0.5 * f, -0.1, -0.7, -0.35, 0.5); O.sq = 1 - 0.07 * ab(S(P1 * 2 * B)); O.rx = 0.12; heroRot(c, c.B.head, 0.28 * S(P1 * 2 * B), 0, 0); } else if (q4 < 3) { const k = S(u * P1); O.sq = 1 - 0.24 * k; O.yaw = 0.7 * S(u * P1 * 4); A(1, 0.6, -0.4, 0.5, -0.4, 0.2, 0.8); A(-1, 0.6, -0.4, 0.5, -0.4, 0.2, 0.8); } else { hop(0.5, u); A(1, 0.45, 0.9, 0.1, -0.3, 0.95, 0.1); A(-1, 0.45, 0.9, 0.1, -0.3, 0.95, 0.1); } break;   // dança da galinha
  }
  if (hold > 0) for (const sg of [1, -1]) heroArm(c, sg, 0.8, 0.6, 0.2, 0.35, 0.92, 0.1, hold);   // segurando a taça no alto
  if (T < 0.75) { const k = T / 0.75; if (k < 0.3) O.sq *= 1 - 0.2 * S(k / 0.3 * P1); else { const j = (k - 0.3) / 0.7; O.y += 0.62 * S(j * P1); O.sq *= 1 + 0.12 * Math.cos(j * P1); } }   // agacha e salta: antes de tudo, a alegria
  return O;
}
function heroClip(c, st) {
  let n = 'Idle', sp = 1; const sc = LOOKS[c.ch].sc || 1;
  if (st.win) { const d = HDA[c.ch]; n = d.clip; sp = d.sp; } else if (st.burn) { n = 'Running_A'; sp = 3.1; } else if (st.stun || st.lose) n = 'Idle'; else if (st.dash) n = 'Dodge_Forward';
  else if (st.moving) { n = 'Running_A'; sp = st.ice ? 0.9 : clamp(Math.max(c.vf, (st.sp || 3.6) * 0.8) / (2.0 * sc), 1.2, 3.6); }   // o pé em contato anda para trás a 2 casas/s com o clipe em 1x: a passada acompanha a velocidade medida e o pé não patina
  setAnim(c, n, st.moving ? 0.09 : 0.14); if (c.curName === n) c.cur.timeScale = sp;
}
// alegria (pegou item, eliminou alguém), força (usou o poder) e batidas de mola
function heroJoy(c, k) { if (c && c.fx && c.alive) { c.joy = Math.max(c.joy, k); c.sq[1] += 3.2; } }
// gesto do poder, um por herói: vale na partida e na tela de escolha. T = segundos desde o uso
const PWD = { 0: 0.8, 1: 0.62, 5: 0.5, 6: 0.55, 8: 0.8, 12: 1.6, 13: 0.95, 18: 0.6, 16: 0.5, 15: 0.6, 20: 0.95 };
function heroPow(c, T, O) {
  const k = CHARS[c.ch].k, D = PWD[k], w = smooth(clamp(T * 10, 0, 1)) * smooth(clamp((D - T) * 6, 0, 1)), S = Math.sin, P1 = Math.PI, bp = (a, d) => T > a && T < a + d ? S((T - a) / d * P1) : 0, A = (sg, a, b, d, e, f, g, q) => heroArm(c, sg, a, b, d, e, f, g, w * (q == null ? 1 : q));
  switch (k) {
    case 0: A(-1, 0.95, 0.35, 0.25, 0.3, 1, 0.15); A(1, 0.72, -0.66, -0.2, -0.75, -0.42, 0.42); O.hx = -0.16 * w; O.sq = 1 - 0.16 * bp(0.2, 0.22); O.y = 0.22 * bp(0.4, 0.3); break;   // ergue o controle e aperta
    case 1: if (T < 0.2) A(-1, 0.55, 0.45, -0.7, 0.2, 0.8, -0.5); else A(-1, 0.3, 0.5, 0.85, 0.1, 0.1, 1); A(1, 1, 0.1, 0, 1, 0.2, 0); O.yaw = smooth(clamp(T / 0.44, 0, 1)) * P1 * 2; O.y = 0.24 * bp(0.05, 0.42); break;   // gira e solta
    case 5: O.sq = 1 - 0.12 * bp(0, 0.3); break;
    case 6: { const q = clamp(1 - T / 0.3, 0, 1); O.sq = 1 - 0.28 * q; O.rx = 0.25 * q; A(1, 0.45, -0.35, 0.8, -0.8, 0.6, 0.35); A(-1, 0.45, -0.35, 0.8, -0.8, 0.75, 0.35); } break;   // cai agachado, selo com as mãos
    case 8: { const q = bp(0, 0.7); O.rx = 0.5 * q; O.sq = 1 - 0.14 * q; A(1, 0.25, -0.75, 0.6, -0.15, -0.85, 0.45); A(-1, 0.25, -0.75, 0.6, -0.15, -0.85, 0.45); } break;   // planta com as duas mãos
    case 12: if (T < 1.08) { const u = T / 1.08, z = S(T * 70) * 0.02 * u; O.rx = 0.16 * u; O.px = z; O.hx = 0.1 * u; O.sq = 1 - 0.07 * u; A(1, 0.85, -0.45, 0.1, 0.55, 0.15 + z * 4, -0.6); A(-1, 0.85, -0.45, 0.1, 0.55, 0.15 - z * 4, -0.6); } else { const q = clamp(1 - (T - 1.08) / 0.42, 0, 1), v = q * q; O.rx = -0.5 * v; O.hx = -0.3 * v; O.y = 0.12 * S(q * P1); O.pz = -0.22 * v; A(1, 0.9, 0.45, 0.2, 0.7, 0.8, 0.1); A(-1, 0.9, 0.45, 0.2, 0.7, 0.8, 0.1); } break;   // carrega tremendo e leva o tranco
    case 13: if (T < 0.42) A(-1, 0.35, 0.95, 0.1, 0.05, 1, 0.05); else A(-1, 0.2, 0.15, 1, 0.05, 0.02, 1); A(1, 0.85, 0.25, 0.35, -0.68, 0.72, 0.12); O.hx = T < 0.42 ? -0.35 * w : 0; O.rx = 0.18 * bp(0.4, 0.4); break;   // chama o avião e aponta o alvo
    case 18: { const q = T < 0.16 ? T / 0.16 : clamp(1 - (T - 0.16) / 0.12, -1, 1); O.yaw = -0.9 * q * w; O.rx = 0.22 * w; O.sq = 1 - 0.1 * w; if (T < 0.18) A(-1, 0.7, -0.4, -0.7, 0.4, -0.5, -0.8); else A(-1, 0.2, -0.35, 0.95, 0.05, -0.1, 1); A(1, 0.95, 0.2, -0.2, 0.9, 0.35, 0); } break;   // arremesso rasteiro
    case 16: { const q = bp(0, 0.45); O.rx = 0.42 * q; O.hx = -0.3 * q; A(1, 0.7, -0.3, -0.65, 0.5, 0.1, -0.85); A(-1, 0.7, -0.3, -0.65, 0.5, 0.1, -0.85); } break;   // cospe de braços para trás
    case 15: { const q = bp(0, 0.5); A(1, 0.3, 0.1, 0.95, 0.1, 0.15, 1); A(-1, 0.3, 0.1, 0.95, 0.1, 0.15, 1); O.rx = 0.26 * q; O.sq = 1 + 0.08 * q; } break;   // empurra o clone
    case 20: { const q = bp(0.1, 0.6); A(1, 0.62, 0.72, 0.2, -0.2, 0.95, 0.05); A(-1, 0.62, 0.72, 0.2, -0.2, 0.95, 0.05); O.hat = q; O.sq = 1 - 0.1 * bp(0, 0.18) + 0.08 * q; O.hx = 0.16 * q; } break;   // levanta o chapéu e a galinha pula
  }
}
const HPO = { yaw: 0, rx: 0, hx: 0, y: 0, sq: 1, px: 0, pz: 0, hat: 0 };
function heroPower(c) { if (!c || !c.fx) return; c.pw = CHARS[c.ch].k === 12 ? 1.25 : 0.55; c.pT = 0; c.pD = PWD[CHARS[c.ch].k] || 0; c.sq[1] -= 3.4; const n = { 5: 'Block', 12: 'Spellcast_Shoot', 16: 'Use_Item', 20: 'Throw', 15: 'Throw' }[CHARS[c.ch].k]; if (n && !(c.one > 0)) actOnce(c, n, CHARS[c.ch].k === 12 ? 1.0 : 0.45); }
// o que este boneco teme: a bomba ou a galinha mais perigosa perto dele (mina invisível só conta para quem a enxerga, senão o olhar a entregaria)
function heroFear(c) {
  let bk = 0, ba = 0; if (V.ph === 'play') for (const b of V.bombs) {
    if (b.fly || (b.type === 3 && !mineSeen(b.o))) continue; const dx = b.x - c.x, dy = b.y - c.y, ax = Math.abs(dx), ay = Math.abs(dy), d = ax + ay, r = (b.range || 2) + 0.4; if (d > 5.5) continue;
    const hen = b.hen || b.type === 9, k = hen ? 1.15 - d * 0.18 : ((ay < 0.6 && ax < r) || (ax < 0.6 && ay < r) ? 1 : d < 1.7 ? 0.45 : 0) * clamp(1.25 - d * 0.1, 0, 1) * clamp(1.15 - b.fuse / FUSE * 0.75, 0.35, 1); if (k > bk) { bk = k; ba = Math.atan2(dx, dy); }
  }
  c.fkT = clamp(bk, 0, 1); if (bk > 0.05) c.faT = ba;
}
// informa ao corpo o que está acontecendo neste quadro
function heroState(c, s, st, i, win, dt, t) {
  st.rdt = dt; st.burn = 0; st.xx = 0; st.sw = s.sw ? 1 : 0; st.curse = s.curse; st.lose = !win && V.ph !== 'play' && V.ph !== 'count' && !G.replay && (V.ph === 'mend' || V.ph === 'rend') ? 1 : 0;
  st.tilt = Vit.run ? 0.08 : lerp(0.62, 0.12, G.winK || 0); st.hold = win && i === V.win && V.ph === 'mend' ? clamp((G.trT || 0) * 2 - 0.6, 0, 1) : 0;
  st.pot = V.mode === 1 && V.pot && V.pot.h === i && s.al && (V.ph === 'play' || G.replay) ? 1 : 0;
  st.ice = st.moving && V.tiles.iceAt && V.tiles.iceAt[idx(clamp(Math.round(c.x), 0, GW - 1), clamp(Math.round(c.y), 0, GH - 1))] ? 1 : 0; heroFear(c);
  if (s.cd > 0.3 && (c.cdP || 0) <= 0.05 && t - G.arenaT > 0.5) heroPower(c); c.cdP = s.cd;
  if ((s.kl | 0) > (c.klN == null ? 99 : c.klN) && V.ph === 'play') heroJoy(c, 0.8); c.klN = s.kl | 0;
}
// torrado: troca os materiais por versões escurecidas (mesmo programa, só outra cor); olhos e emblemas continuam acesos
function heroSoot(c, on) {
  if (!c.mixer || !!c.soot === !!on) return; c.soot = on; c.root.traverse(o => { if (!o.isMesh) return; if (on) { const k = 'soot' + o.material.uuid; let m = HMAT.get(k); if (!m) { m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; m.color.multiplyScalar(0.13); HMAT.set(k, m); } o.userData.mt0 = o.material; o.material = m; } else if (o.userData.mt0) { o.material = o.userData.mt0; o.userData.mt0 = null; } });
}
// fim da corrida: freia, vira carvão de olhos arregalados, pisca, cai duro de costas e some numa nuvem. u = 0..1 em 1,1 s
function heroToast(c, fl, u, dt, fdt, t) {
  if (c.mixer) { if (!fl.soot) { fl.soot = 1; heroSoot(c, 1); c.sq[1] = -6; } _st.moving = false; _st.dash = 0; _st.win = false; _st.stun = 0; _st.lose = 0; _st.ice = 0; _st.sw = 0; _st.pot = 0; _st.curse = 0; _st.burn = 0; _st.xx = u > 0.5 ? 1 : 0; _st.rdt = dt; _st.tilt = 0.5 * (1 - clamp((u - 0.42) * 6, 0, 1)); c.one = 0; c.fkT = 0; c.gzx = c.gzy = 0; c.joy = 0; animChar(c, _st, fdt, t); if (u < 0.5) heroStare(c, u); }
  let dr = -c.g.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.g.rotation.y += dr * (1 - Math.exp(-dt * 12));
  const f = clamp((u - 0.45) / 0.2, 0, 1), fall = f * f, bn = u > 0.65 ? Math.abs(Math.sin((u - 0.65) * 18)) * Math.max(0, 0.82 - u) * 0.8 : 0, out = u > 0.88 ? (1 - u) / 0.12 : 1;
  c.rig.rotation.set(-1.35 * fall, 0, u < 0.45 ? Math.sin(t * 40) * 0.03 : 0); c.rig.position.set(0, 0.16 * fall + bn, 0.45 * fall); c.rig.scale.setScalar(c.sc * Math.max(0.01, out));
  if (c.mixer && fall > 0) for (const sg of [1, -1]) heroArm(c, sg, 0.9, 0.55, 0.1, 0.8, 0.7, 0, fall);
  if (f >= 1 && !fl.hit) { fl.hit = 1; fxDust(c.g.position.x, c.g.position.z); Au.play('thud', 0.7); }
}
function heroStare(c, u) { const b = c.fx, k = Math.sin(clamp((u - 0.12) / 0.09, 0, 1) * Math.PI) + Math.sin(clamp((u - 0.28) / 0.09, 0, 1) * Math.PI); for (const s of ['l', 'r']) { const e = b['e' + s]; if (e && !b['k' + s]) e.b.scale.set(1.2, 1.2 * Math.max(0.06, 1 - k), 1.2); } }
function heroRest(c) { c.svN = 0; heroMotion(c, { rest: 1 }, 1e-3, 0); }
const _hSt = { moving: true, sp: 2.4, win: false, stun: 0, dash: 0 };
function heroMotion(c, st, dt, t) {
  if (!c.fx) return; const fx = c.fx, B = c.B, e = c.ex, L = LOOKS[c.ch], S = Math.sin, sd = c.seed, rd = Math.max(1e-3, st.rdt || dt), gp = c.g.position, ry = c.g.rotation.y, E = k => 1 - Math.exp(-dt * k);
  // velocidade medida pelo caminho do boneco na tela, no referencial dele
  let dx = gp.x - (c.px == null ? gp.x : c.px), dz = gp.z - (c.px == null ? gp.z : c.pz), dr = ry - (c.pr == null ? ry : c.pr); c.px = gp.x; c.pz = gp.z; c.pr = ry; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; if (Math.abs(dx) + Math.abs(dz) > 1.2) dx = dz = 0;
  const kv = 1 - Math.exp(-rd * 20); c.vx += (clamp(dx / rd, -9, 9) - c.vx) * kv; c.vz += (clamp(dz / rd, -9, 9) - c.vz) * kv; c.wr += (clamp(dr / rd, -20, 20) - c.wr) * kv;
  const sn = S(ry), cs = Math.cos(ry); c.vf = c.vx * sn + c.vz * cs; c.vl = c.vx * cs - c.vz * sn; c.vs += (c.vf - c.vs) * E(7);
  const run = c.curName === 'Running_A' && c.cur ? 1 : 0, rp = run ? c.cur.time / 0.8 * Math.PI * 4 : t * 2.3 + sd, spd = Math.hypot(c.vx, c.vz), surf = !st.moving && !st.win && !st.burn && !st.dash && spd > 0.6 && spd < 4 ? 1 : 0;
  c.fk += ((c.fkT || 0) - c.fk) * E(9); c.joy = Math.max(0, c.joy - dt); c.pw = Math.max(0, c.pw - dt); if (st.win) c.wT += dt; else { c.wT = 0; c.trk = 0; } c.srf = (c.srf || 0) + (surf - (c.srf || 0)) * E(10); c.icK = (c.icK || 0) + ((st.ice ? 1 : 0) - (c.icK || 0)) * E(8); c.stK = (c.stK || 0) + ((st.stun ? 1 : 0) - (c.stK || 0)) * E(14); c.lsK = (c.lsK || 0) + ((st.lose ? 1 : 0) - (c.lsK || 0)) * E(5); c.bnK = st.burn ? 1 : 0;
  if (st.stun && !c.sT) c.sq[1] -= 5; c.sT = st.stun ? c.sT + dt : 0;
  if (!!st.moving !== !!c.wasMv) { c.sq[1] += st.moving ? -1.6 : -2.4; c.wasMv = st.moving; }   // arranca e freia com um leve achatamento
  const idle = !st.moving && !st.win && !st.stun && !st.burn && !st.dash && !st.lose && c.one <= 0 ? 1 : 0, fear = c.fk;
  // corpo: inclina ao acelerar, tomba nas curvas, respira parado
  let y = 0, rx = heroSpr(c.ln, 0, clamp((c.vf - c.vs) * 0.075, -0.3, 0.3), 13, 0.34, dt), rz = heroSpr(c.bk, 0, clamp(-c.wr * 0.022 - (surf ? c.vl * 0.06 : 0), -0.3, 0.3), 12, 0.38, dt), px = 0, yaw = 0, sq = heroSpr(c.sq, 0, 1, 21, 0.3, dt), hx = 0, hy = 0, hz = 0;
  if (sq < 0.72) { c.sq[0] = sq = 0.72; } else if (sq > 1.3) c.sq[0] = sq = 1.3;
  if (run && !st.burn) sq += 0.035 * Math.cos(rp) * (1 - c.icK);
  // gestos
  if (idle && !surf && fear < 0.3 && !st.rest) { c.idT += dt; const cy = 6.5 + (c.ch % 4), q = c.idT % cy; if (q > cy - 1.7) { const k = smooth(clamp(S((q - cy + 1.7) / 1.7 * Math.PI) * 1.8, 0, 1)); heroGest(c, k, t); c.gsK = k; } else c.gsK = 0; sq += 0.018 * S(t * 2.4 + sd); } else { if (!idle) c.idT = c.seed % 3; c.gsK = 0; }
  if (st.pose) heroGest(c, 1, t);
  if (c.srf > 0.02) { const w = c.srf, o = S(t * 7 + sd); heroArm(c, 1, 0.95, 0.12 + 0.3 * o, 0.1, 0.9, 0.35 + 0.25 * o, 0.1, w); heroArm(c, -1, 0.95, 0.12 - 0.3 * o, 0.1, 0.9, 0.35 - 0.25 * o, 0.1, w); rz += 0.1 * o * w; sq -= 0.05 * w; hy += 0.2 * S(t * 2.1) * w; }   // esteira: equilibra-se de braços abertos
  if (c.icK > 0.02) { const w = c.icK, o = S(t * 8.5 + sd); heroArm(c, 1, 0.9, 0.35 + 0.45 * o, 0.1, 0.8, 0.6 + 0.3 * o, 0, w * 0.9); heroArm(c, -1, 0.9, 0.35 - 0.45 * o, 0.1, 0.8, 0.6 - 0.3 * o, 0, w * 0.9); rx -= 0.16 * w; rz += 0.13 * S(t * 6.1 + sd) * w; }   // gelo: patina jogado para trás
  if (idle && fear > 0.25 && c.joy <= 0) { const w = smooth(clamp((fear - 0.25) * 1.8, 0, 1)), o = S(t * 31); heroArm(c, 1, 0.55, -0.35, 0.6, -0.42, 0.85, 0.2, w); heroArm(c, -1, 0.55, -0.35, 0.6, -0.42, 0.85, 0.2, w); px += 0.014 * o * w; sq -= 0.06 * w; }   // mãos no rosto, tremendo
  if (c.joy > 0 && !st.win) { const k = clamp(c.joy / 0.5, 0, 1), a = S(k * Math.PI); if (!st.moving) y += 0.3 * a; heroArm(c, -1, 0.4, 0.9, 0.15, 0.15, 1, 0.1, smooth(clamp(a * 1.6, 0, 1))); hx -= 0.12 * a; }
  if (c.stK > 0.02) { const w = c.stK, a = t * 6.5 + sd; rx += 0.17 * S(a) * w; rz += 0.17 * Math.cos(a) * w; hx += 0.24 * S(a + 0.9) * w; hz += 0.3 * Math.cos(a + 0.9) * w; heroArm(c, 1, 0.9, -0.5 + 0.35 * S(a), 0.3, 0.8, -0.5 + 0.5 * S(a - 0.8), 0.2, w); heroArm(c, -1, 0.9, -0.5 + 0.35 * Math.cos(a), 0.3, 0.8, -0.5 + 0.5 * Math.cos(a - 0.8), 0.2, w); }   // tonto: roda como pião cansado
  if (c.lsK > 0.02) { const w = c.lsK; heroRot(c, B.chest, 0.24 * w, 0, 0); hx += 0.22 * w; hy += 0.26 * S(t * 3.1) * w; sq -= (0.07 + 0.02 * S(t * 2)) * w; heroArm(c, 1, 0.22, -0.95, 0.25, 0.1, -0.95, 0.25, w); heroArm(c, -1, 0.22, -0.95, 0.25, 0.1, -0.95, 0.25, w); }
  if (st.win) { const O = heroDance(c, c.wT, st.hold || 0); y += O.y; yaw = O.yaw; rx += O.rx; rz += O.rz; px += O.x; sq *= O.sq; }
  let pyw = 0, pzz = 0, htu = 0; if (c.shK == null) c.shK = 0; c.shK += (((c.hadShield || c.shB > 3.2) && !st.win && !st.burn ? 1 : 0) - c.shK) * E(14);
  if (c.pD > 0) { c.pT += dt; if (c.pT >= c.pD || st.win || st.burn || st.xx) c.pD = 0; else { const O = HPO; O.yaw = O.rx = O.hx = O.y = O.px = O.pz = O.hat = 0; O.sq = 1; heroPow(c, c.pT, O); pyw = O.yaw; rx += O.rx; hx += O.hx; y += O.y; px += O.px; pzz = O.pz; sq *= O.sq; htu = O.hat; } }
  if (c.shK > 0.02 && c.ch === 2) { const w = c.shK; heroArm(c, 1, 0.3, -0.05, 1, -0.9, 0.12, 0.55, w); heroRot(c, B.chest, 0, -0.22 * w, 0); sq -= 0.05 * w; }   // escudo na frente do corpo
  if (st.sw) { const o = 0.06 * S(t * 9); heroArm(c, 1, 0.8, -0.45, 0.35, -0.35, -0.35 + o, 0.85, 1); heroArm(c, -1, 0.8, -0.45, 0.35, -0.35, -0.35 - o, 0.85, 1); rz += 0.07 * S(t * 6); }   // mãos na barriga cheia
  c.ptK = (c.ptK || 0) + ((st.pot ? 1 : 0) - (c.ptK || 0)) * E(16); if (c.ptK > 0.02) { const w = c.ptK, j = S(c.ptP || 0); for (const sg of [1, -1]) { const u = 0.5 + 0.5 * j * sg; heroArm(c, sg, 0.62, 0.7 + 0.2 * u, 0.12, -0.12 - 0.1 * u, 0.82 + 0.18 * u, 0.12, w); } heroRot(c, B.chest, -0.06 * w, 0, 0.07 * j * w); hx -= 0.16 * w; }   // batata quente: braços para o alto, jogando de uma mão para a outra
  if (st.burn) { const a = t * 23; heroArm(c, 1, 0.42 + 0.3 * S(a), 0.92, 0.1, 0.3 * S(a * 1.1 + 1), 1, 0.2 * Math.cos(a), 1); heroArm(c, -1, 0.42 + 0.3 * S(a + 2), 0.92, 0.1, 0.3 * S(a * 1.1 + 3), 1, 0.2 * Math.cos(a + 1), 1); hx -= 0.22; hy += 0.28 * S(t * 13); hz += 0.1 * S(t * 19); sq = 1 + 0.08 * S(t * 30); }   // braços para o alto, balançando
  c.dyaw = yaw; c.rig.position.set(px, y, pzz); c.rig.rotation.set(rx, pyw, rz, 'YXZ'); { const k = 1 / Math.sqrt(Math.max(0.5, sq)); c.rig.scale.set(c.sc * k, c.sc * sq, c.sc * k); }

  // para onde olha
  const lk = fear > 0.12 ? 1 : 0; let la = 0; if (lk) { la = c.faT - ry; while (la > Math.PI) la -= Math.PI * 2; while (la < -Math.PI) la += Math.PI * 2; }
  c.gzT -= dt; if (c.gzT <= 0) { c.gzT = 0.7 + Math.random() * 2; const f = Math.random() < 0.35 ? 0 : 1; c.gzx = (Math.random() * 2 - 1) * f; c.gzy = (Math.random() * 1.2 - 0.5) * f; }
  const aw = idle && !c.gsK ? 1 : 0; hy += heroSpr(c.hy, 0, lk ? clamp(la, -0.95, 0.95) * clamp(fear * 1.4, 0, 1) * (st.moving ? 0.7 : 1) : c.gzx * 0.5 * aw, 11, 0.55, dt); hx += heroSpr(c.hx, 0, lk ? 0.05 : -c.gzy * 0.16 * aw, 11, 0.55, dt);
  // a câmera olha de cima: a cabeça se inclina para ela e o rosto aparece (de frente e de lado); de costas quase nada
  if (st.tilt && !st.win) { let a = -ry % (Math.PI * 2); if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; hy += Math.sign(a) * 0.5 * Math.abs(sn) * (1 - 0.6 * fear); }
  const tl = (st.tilt || 0) * (0.62 + 0.38 * cs) * (st.stun ? 0.8 : 1); if (tl > 0.01) { if (run) heroRot(c, B.chest, -0.14 * (st.tilt || 0) * 1.6, 0, 0); const h = B.head; heroKeep(c, h); heroRot(c, h, hx, hy, hz); heroQ(h.parent, c.root, _hqA); _hqB.setFromAxisAngle(_hvA.set(cs, 0, sn), -tl); _hqC.copy(_hqA).invert(); h.quaternion.premultiply(_hqA).premultiply(_hqB).premultiply(_hqC); } else heroRot(c, B.head, hx, hy, hz);

  // ---------- expressão ----------
  let o = 1, sm = 0.55, mo = 0, bt = 0, by = 0, ps = 1, hp = 0, xx = 0, gx = lk ? clamp(la * 1.3, -1, 1) : c.gzx * aw, gy = lk ? -0.35 : c.gzy * aw - (st.moving ? 0.1 : 0);
  if (st.xx) { xx = 1; mo = 0.55; sm = -0.6; } else if (st.burn) { o = 1.32; ps = 0.5; mo = 1.55 + 0.25 * S(t * 26); bt = 0.45; by = 0.07; gx = 0.5 * S(t * 15); gy = 0.2; }
  else if (st.win) { hp = c.wT % 3.7 < 2.9 ? 1 : 0; mo = 1.05 + 0.15 * S(t * 9); by = 0.035; sm = 1; } else if (st.stun) { o = 1.16; ps = 0.55; gx = Math.cos(t * 11 + sd); gy = S(t * 11 + sd); mo = 0.4 + 0.12 * S(t * 7); sm = -0.4; by = 0.03; }
  else if (st.lose) { o = 0.62; sm = -1; bt = 0.42; gy = -0.7; by = -0.01; } else if (c.joy > 0) { hp = 1; mo = 0.85; by = 0.04; } else if (c.pw > 0) { o = 0.74; bt = -0.5; by = -0.035; sm = 0.2; mo = c.ch === 8 ? 1.15 : 0.3; }
  else if (st.sw) { o = 1.15; sm = 0; bt = 0.25; } else if (st.curse) { o = 0.8; sm = -0.9; bt = 0.35; } else if (fear > 0.2) { o = 1 + 0.24 * fear; ps = 1 - 0.32 * fear; bt = 0.42 * fear; by = 0.055 * fear; sm = 0.5 - 1.6 * fear; mo = fear > 0.62 ? 0.62 : 0; } else if (st.moving) { bt = -0.2; sm = 0.75; } else if (c.gsK > 0.3) sm = 1;
  const kf = st.rest ? 1 : E(20); e.o += (o - e.o) * kf; e.sm += (sm - e.sm) * kf; e.mo += (mo - e.mo) * kf; e.bt += (bt - e.bt) * kf; e.by += (by - e.by) * kf; e.ps += (ps - e.ps) * kf; e.hp += (hp - e.hp) * kf; e.xx += (xx - e.xx) * kf; { const kg = st.rest ? 1 : E(st.stun ? 40 : 26); e.gx += (gx - e.gx) * kg; e.gy += (gy - e.gy) * kg; }
  c.blT -= dt; if (c.blT < -0.13) c.blT = Math.random() < 0.18 ? 0.14 : 1.4 + Math.random() * 2.8; const bl = c.blT < 0 && !st.burn && !st.rest ? 1 - S(clamp(-c.blT / 0.13, 0, 1) * Math.PI) * 0.94 : 1;
  const z0 = v => v < 0.02 ? 0.001 : v, hide = z0(Math.max(0, 1 - Math.max(e.hp, e.xx) * 1.25)), led = fx.el && !fx.pl;
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1, ey = fx['e' + s], p = fx['p' + s], k = fx['k' + s];
    if (k) {   // torres do camaleão: cada olho passeia por conta própria e a pálpebra desce
      const a = lk || st.moving ? e.gx * 0.5 : S(t * 1.1 + sg * 1.4 + sd) * 0.55, v = lk ? 0 : S(t * 0.83 + sg * 2.2 + sd) * 0.3; ey.b.quaternion.copy(ey.q0).multiply(_hqB.setFromEuler(_heE.set(-v - e.gy * 0.2, a, 0))); const m = st.stun || st.win ? 1 : 0; if (m) ey.b.quaternion.multiply(_hqB.setFromEuler(_heE.set(0.4 * S(t * 9 * sg), 0.4 * Math.cos(t * 9), 0))); ey.b.scale.setScalar(0.94 + 0.12 * (e.o - 1) * 4); p.b.scale.set(e.ps, e.ps, 1); k.b.scale.set(1.02, z0(Math.max(1 - bl, e.hp * 0.55, e.xx, (1 - e.o) * 0.9)), 1.02); continue;
    }
    if (!ey) continue;
    ey.b.scale.set(hide * (1 + (e.o - 1) * 0.4), z0(hide * e.o * bl), hide); if (led) { ey.b.position.copy(ey.p0); ey.b.position.x += e.gx * 0.055; ey.b.position.y += e.gy * 0.03; ey.b.quaternion.copy(ey.q0).multiply(_hqB.setFromEuler(_heE.set(0, 0, sg * e.bt * 0.8))); }
    if (p) { p.b.position.set(p.p0.x + e.gx * 0.036, p.p0.y + e.gy * 0.04, p.p0.z); p.b.scale.set(e.ps, e.ps / Math.max(0.35, Math.min(1, e.o * bl)) * Math.min(1, bl * 2), 1); }
    const h = fx['h' + s], x = fx['x' + s], bw = fx['b' + s]; if (h) h.b.scale.setScalar(z0(e.hp > 0.5 ? e.hp : 0)); if (x) x.b.scale.setScalar(z0(e.xx > 0.5 ? e.xx : 0)); if (bw) { bw.b.position.copy(bw.p0); bw.b.position.y += e.by + (e.o - 1) * 0.08 + e.hp * 0.03; bw.b.quaternion.copy(bw.q0).multiply(_hqB.setFromEuler(_heE.set(0, 0, sg * -e.bt))); }
  }
  if (fx.mS) { const w = e.mo > 0.18 ? 0.001 : 1; fx.mS.b.scale.set(w * (1 - 0.15 * Math.abs(e.sm)), w * (Math.abs(e.sm) < 0.12 ? 0.12 : e.sm), w); fx.mO.b.scale.set(z0(e.mo > 0.18 ? 0.55 + 0.45 * Math.min(1.25, e.mo) : 0), z0(e.mo > 0.18 ? e.mo : 0), z0(e.mo > 0.18 ? 1 : 0)); }

  // ---------- movimento secundário ----------
  const mvk = clamp(spd / 4, 0, 1.7), vy = (y - (c.y0 || 0)) / Math.max(1e-3, dt); c.y0 = y; const dv = clamp(vy, -6, 6) * 0.05, dyw = st.win || st.dn ? (yaw - (c.yw0 || 0)) / Math.max(1e-3, dt) : 0; c.yw0 = yaw; const wr = clamp(c.wr + clamp(dyw, -14, 14), -16, 16) * 0.09, fr = c.vf / 4;
  for (const j of c.dy) { const d = j.d, w = run ? rp : 0, f = (d.f || 0) * (run ? 0.45 + 0.55 * mvk : 0.4), ph = (d.ph || 0) + sd; let tx = (d.x0 || 0) + (d.kv || 0) * fr + f * S(run ? w + ph : t * 3.1 + ph) - dv * Math.sign(d.kv || 1) * 0.8 + (st.win || st.burn ? (d.f || 0) * S(t * 9 + ph) : 0); tx = clamp(tx, d.lo != null ? d.lo : -1.1, 1.6);
    const tz = clamp((d.kr || 0) * wr + (d.kr || 0) * c.vl * -0.12, -0.9, 0.9) + (d.zz || 0), ty = d.wg ? d.wg * S(t * (run ? 9 : 3.4) + ph) : 0; heroSpr(j.s, 0, tx, d.w, d.z, dt); heroSpr(j.s, 2, tz, d.w, d.z, dt); if (st.rest) { j.s[0] = tx; j.s[2] = tz; j.s[1] = j.s[3] = 0; }
    j.b.quaternion.copy(j.q0).multiply(_hqB.setFromEuler(_heE.set(j.s[0], ty, j.s[2]))); if (d.sy) { const k = 1 + clamp((sq - 1) * 0.8, -0.14, 0.14); j.b.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); } }
  if (fx.prop) { c.spin += dt * (3 + 9 * mvk + (st.win || st.dash || c.pw > 0 ? 24 : 0)); fx.prop.b.quaternion.copy(fx.prop.q0).multiply(_hqB.setFromEuler(_heE.set(0, c.spin % (Math.PI * 2), 0))); }
  if (fx.cr) { const u = c.pw > 0 ? 1 : 0; c.spin += dt * (1.6 + 14 * u + (st.win ? 5 : 0)); fx.cr.b.quaternion.copy(fx.cr.q0).multiply(_hqB.setFromEuler(_heE.set(0, c.spin % (Math.PI * 2), 0))); fx.cr.b.position.copy(fx.cr.p0); fx.cr.b.position.y += 0.05 * S(t * 2.6); fx.cr.b.scale.setScalar(1 + 0.12 * S(t * 4) + 0.35 * u); const k = 1 + 0.03 * S(t * 3) + 0.12 * u; fx.halo.b.scale.set(k, k, k); }
  if (fx.ckl) { const v = clamp(c.ckV || 0, 0, 1.4), k = v < 0.02 ? 0.001 : v * (1 + 0.05 * S(t * 11)); fx.ckl.b.scale.setScalar(k); fx.ckr.b.scale.setScalar(v < 0.02 ? 0.001 : v * (1 + 0.05 * S(t * 11 + 2))); fx.bel.b.scale.setScalar(v < 0.02 ? 0.001 : v * (1 + 0.04 * S(t * 8 + 1))); }
  if (fx.shA) { const br = c.shB > 0 ? 1 : 0; for (const j of [fx.shA, fx.shB]) { j.b.quaternion.copy(j.q0); if (c.shK > 0.02) { heroQ(j.b.parent, c.root, _hqA).invert(); j.b.quaternion.slerp(_hqA.multiply(_hqB.setFromEuler(_heE.set(1.35, 0, 0))), c.shK); } } fx.shA.b.scale.setScalar(br ? 0.001 : 1 + 0.3 * c.shK); fx.shB.b.scale.setScalar(br ? 1.1 : 0.001); if (br) c.shB -= dt; }
  if (fx.hat) { fx.hat.b.position.copy(fx.hat.p0); if (htu > 0) { fx.hat.b.position.y += 0.4 * htu; fx.hat.b.position.z -= 0.18 * htu; } if (st.burn) { fx.hat.b.position.y += 0.34 + 0.16 * Math.abs(S(t * 11)); fx.hat.b.position.z -= 0.16; } }
  if (fx.chick) { const k = fear > 0.4 || st.burn || st.win ? 1 : 0, h = k ? Math.abs(S(t * 13)) * 0.12 : c.idT % 3 < 0.5 && idle ? Math.abs(S(c.idT % 3 / 0.5 * Math.PI * 2)) * 0.07 : 0; fx.chick.b.position.copy(fx.chick.p0); fx.chick.b.position.y += h; fx.chick.b.quaternion.multiply(_hqB.setFromEuler(_heE.set(0, 0.6 * S(t * 0.9 + 2), 0))); }
  if (fx.rab) { const k = c.trk || 0, u = Math.max(k, c.joy > 0 || c.pw > 0 ? 0.8 : 0, st.burn ? 0.9 : 0); c.rbK = (c.rbK || 0) + (u - (c.rbK || 0)) * E(12); fx.rab.b.position.copy(fx.rab.p0); fx.rab.b.position.y += 0.3 * c.rbK - (fear > 0.4 ? 0.22 : 0) + 0.02 * S(t * 2.2); fx.hat.b.position.y += 0.42 * (st.win ? k : 0); fx.rab.b.quaternion.multiply(_hqB.setFromEuler(_heE.set(0, 0.45 * S(t * 1.3), 0.12 * S(t * 8) * c.rbK))); }
}
function portraitScene() { const ps = new THREE.Scene(); ps.background = new THREE.Color(0x1a2033); ps.add(new THREE.HemisphereLight(0xffffff, 0x445066, G.lo ? 2.6 : 1.5)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(1.5, 2.5, 3); ps.add(d); return ps; }
function charShot(i, ry, w, h) {   // retrato grande de um personagem (usado nos testes)
  const ps = portraitScene(), pc = new THREE.PerspectiveCamera(26, w / h, 0.1, 10);
  pc.position.set(0, 0.85, 3.6); pc.lookAt(0, 0.7, 0); const c = buildChar(i, 0); c.g.rotation.y = ry; ps.add(c.g);
  const pr = ren.getPixelRatio(), sz = new THREE.Vector2(); ren.getSize(sz); ren.setPixelRatio(1); ren.setSize(w, h, false); ren.render(ps, pc); const u = ren.domElement.toDataURL('image/png'); ren.setPixelRatio(pr); ren.setSize(sz.x, sz.y, false); charFree(c); return u;
}
charShot.dbg = () => ({ cam, ren, scene, THREE: { Color: THREE.Color, Mesh: THREE.Mesh, PlaneGeometry: THREE.PlaneGeometry, MeshLambertMaterial: THREE.MeshLambertMaterial, PerspectiveCamera: THREE.PerspectiveCamera, Vector2: THREE.Vector2 }, buildChar, animChar, charFree, portraitScene });   // só para os filmes de teste (test/herois_film.py)
function mdInfo() { const out = []; for (let i = 0; i < MD.src.length; i++) { const sc = MD.src[i]; sc.updateMatrixWorld(true); const r = [], f = v => v.toArray().map(x => +x.toFixed(2)).join(',');
  sc.traverse(o => { if (o.isBone && /^(head|chest|hips|spine|hand\.?[lr]|handslot\.?[lr]|upperarm\.?l|lowerarm\.?l|upperleg\.?l|foot\.?l)$/i.test(o.name)) r.push(o.name + '@' + f(o.getWorldPosition(new THREE.Vector3()))); if (o.isMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); r.push(o.name + (o.isSkinnedMesh ? '*' : '') + ' [' + f(bb.min) + ' | ' + f(bb.max) + '] vis=' + o.visible); } });
  out.push(i + ' h=' + MD.h[i].toFixed(2) + '\n  ' + r.join('\n  ')); } return out.join('\n'); }
// retratos: desenhados num canto da própria tela (sem redimensionar) e copiados; o quadro seguinte cobre o canto
function abPortrait(i) {
  const W = 288, H = 320, pr = ren.getPixelRatio(), cw = ren.domElement.width, ch = ren.domElement.height, big = cw < W || ch < H; if (big) { ren.setPixelRatio(1); ren.setSize(W, H, false); }
  const p1 = ren.getPixelRatio(), ps = AB.ps || (AB.ps = portraitScene()), pc = AB.pc || (AB.pc = new THREE.PerspectiveCamera(26, 0.9, 0.1, 10)), ex = ren.toneMappingExposure;
  if (MD.ready) { pc.position.set(0.5, 1.17, 2.4); pc.lookAt(0, 0.98, 0); } else { pc.position.set(0.4, 1.35, 2.2); pc.lookAt(0, 1.12, 0); }
  if (!AB.rim) { AB.rim = new THREE.DirectionalLight(0xffffff, 2.2); AB.rim.position.set(-2.2, 1.6, -2.4); ps.add(AB.rim); }
  const bg = ps.background = heroBackdrop(CHARS[i].col), c = buildChar(i, i & 3); poseBoard(c, false); c.g.rotation.y = 0.3; if (c.armL) c.armL.rotation.z = -0.1; ps.add(c.g);
  if (c.fx) { heroRest(c); heroUndo(c); c.ex.sm = 1; heroMotion(c, { rest: 1, pose: 1 }, 1e-3, 0.35); const top = ACC.get(i).top * 0.6 * (LOOKS[i].sc || 1), hh = Math.max(0.55, (top + 0.05 - 0.52) / 2), y = 0.52 + hh, d = hh / Math.tan(13 * Math.PI / 180) + 0.3; pc.position.set(0.15, y + 0.12, d); pc.lookAt(0, y, 0); }   // enquadra pela altura do herói
  ren.toneMappingExposure = 1; ren.setScissorTest(true); ren.setViewport(0, 0, W / p1, H / p1); ren.setScissor(0, 0, W / p1, H / p1); ren.render(ps, pc);
  const q = AB.pcv || (AB.pcv = cv(W, H)), x = q.getContext('2d'); let u = ''; try { x.drawImage(ren.domElement, 0, ren.domElement.height - H, W, H, 0, 0, W, H); u = q.toDataURL('image/webp', 0.86); } catch (e) { }
  ren.toneMappingExposure = ex; ren.setScissorTest(false); if (big) { ren.setPixelRatio(pr); ren.setSize(G.w, G.h, false); } ren.setViewport(0, 0, G.w, G.h); charFree(c); bg.dispose(); G.portraits[i] = u;
}
// fundo do retrato: a cor do herói com um clarão atrás da cabeça e raios suaves
function heroBackdrop(col) {
  const c = cv(216, 240), x = c.getContext('2d'), k = new THREE.Color(col), h = f => '#' + _c1.copy(k).lerp(_c2.set(f > 0 ? 0xffffff : 0x0a0e1e), Math.abs(f)).getHexString();
  const g = x.createRadialGradient(108, 96, 10, 108, 110, 170); g.addColorStop(0, '#4a4f5e'); g.addColorStop(0.5, '#2c303b'); g.addColorStop(1, '#1b1d24'); x.fillStyle = g; x.fillRect(0, 0, 216, 240);
  return ctex(c);
}
function makePortraits() { for (let i = 0; i < NCH; i++) abPortrait(i); }
// um retrato por quadro, começando pelo herói escolhido: a abertura não espera os treze
function abPortraits() { AB.pq = [Game.ch].concat(CHARS.map((c, i) => i).filter(i => i !== Game.ch)); }
function abPortraitTick() {
  const L = AB.pq; if (!L) return; if (AB.phase === 'abre' && L.length < NCH && AB.t < 1.1) return;   // não disputa quadros com a animação de abertura
  const i = L.shift(); abPortrait(i); UI.abPic(i); if (!L.length) { AB.pq = null; UI.renderChars(); UI.sig.lobby = ''; UI.sig.chips = ''; }
}
function makeIcons() { for (let t = 0; t < PU_BG.length; t++) G.icons[t] = iconCanvas(t, 64, false).toDataURL(); }

// ---------- efeitos: partículas, brilhos, sombras de contato e anéis em 2 draw calls + chamas em 1 ----------
// Q.A = quads aditivos (fogo, faíscas, brilhos); Q.N = quads normais (sombras, queimado, anéis, fumaça, pétalas)
// cada instância: iA = x,y,z,tamanho; iB = r,g,b,alfa; iC = rotação, célula do atlas, 0 = deitado no chão / 1 = virado para a câmera
const Q = { A: null, N: null, S: null };   // Q.S = tufos de fogo e fumaça, por cima das chamas
const QV = `attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; varying vec2 vUv; varying vec4 vC;
void main() { float c = cos(iC.x), s = sin(iC.x); vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iA.w; vUv = vec2((uv.x + iC.y) * 0.125, uv.y); vC = iB;
if (iC.z < 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + q.x, iA.y, iA.z - q.y, 1.0);
else { vec4 mv = viewMatrix * vec4(iA.xyz, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; } }`;
const QF = `uniform sampler2D map; varying vec2 vUv; varying vec4 vC;
void main() { gl_FragColor = vec4(vC.rgb, texture2D(map, vUv).r * vC.a);
#include <colorspace_fragment>
}`;
function qMake(cap, add) {
  const g = new THREE.InstancedBufferGeometry(); g.index = GEO.plane.index; g.setAttribute('position', GEO.plane.attributes.position); g.setAttribute('uv', GEO.plane.attributes.uv);
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const A = mk(4), B = mk(4), C = mk(3); g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: fxAtlas() } }, vertexShader: QV, fragmentShader: QF, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = add ? 4 : 2; mesh.matrixAutoUpdate = false; scene.add(mesh);
  return { g, A, B, C, a: A.array, b: B.array, c: C.array, n: 0, cap, mesh };
}
function qPut(o, x, y, z, s, r, g, b, al, rot, cell, bill) { const i = o.n; if (i >= o.cap) return; o.n = i + 1; const A = o.a, B = o.b, C = o.c, j = i * 4, k = i * 3; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = s; B[j] = r; B[j + 1] = g; B[j + 2] = b; B[j + 3] = al; C[k] = rot; C[k + 1] = cell; C[k + 2] = bill; }
function qA(x, y, z, s, r, g, b, al, rot, cell, bill) { qPut(Q.A, x, y, z, s, r, g, b, al, rot, cell, bill); }
function qN(x, y, z, s, r, g, b, al, rot, cell, bill) { qPut(Q.N, x, y, z, s, r, g, b, al, rot, cell, bill); }
function aSend(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
function qS(x, y, z, s, r, g, b, al, rot, cell, bill) { qPut(Q.S, x, y, z, s, r, g, b, al, rot, cell, bill); }
function qSend(o) { const n = o.n; o.g.instanceCount = n; o.mesh.visible = n > 0; if (n) { aSend(o.A, n * 4); aSend(o.B, n * 4); aSend(o.C, n * 3); } o.n = 0; }

// chamas: por célula, um clarão no chão (liga com as vizinhas e arredonda nas pontas) + labaredas de ruído subindo
const FL = { cap: 300, n: 0 };
// iV = tipo + idade (0..1): o tipo escolhe as cores, a idade esfria o fogo (branco -> amarelo -> laranja -> vermelho). A ÁREA no chão fica cheia até o fim, porque ainda mata
const FV = `attribute vec4 iA; attribute vec4 iN; attribute float iV; varying vec2 vUv; varying float vK; varying float vTh; varying vec4 vN; varying float vS; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2; varying float vSp; varying float vAg; varying vec2 vW;
void main() { vUv = uv; vW = iA.xy + position.xy; vK = position.z; vTh = iA.w; vN = iN; vS = iA.z; float ty = floor(iV + 0.0005); vAg = clamp(iV - ty, 0.0, 1.0); float hf = 1.12; vSp = 1.0;
vC0 = vec3(0.85, 0.07, 0.0); vC1 = vec3(1.0, 0.36, 0.015); vC2 = vec3(1.0, 0.86, 0.42);
if (ty > 0.5 && ty < 1.5) { vC0 = vec3(0.0, 0.16, 0.85); vC1 = vec3(0.1, 0.62, 1.0); vC2 = vec3(0.86, 1.0, 1.0); vSp = 0.4; hf = 0.85; }
else if (ty > 1.5 && ty < 2.5) { vC0 = vec3(0.6, 0.0, 0.75); vC1 = vec3(1.0, 0.16, 0.85); vC2 = vec3(1.0, 0.9, 1.0); vSp = 2.2; hf = 0.8; }
else if (ty > 2.5 && ty < 3.5) { vC0 = vec3(0.95, 0.0, 0.05); vC1 = vec3(1.0, 0.2, 0.1); vC2 = vec3(1.0, 0.82, 0.72); vSp = 1.5; }
else if (ty > 3.5 && ty < 4.5) { vC0 = vec3(0.0, 0.42, 0.06); vC1 = vec3(0.3, 0.95, 0.12); vC2 = vec3(0.92, 1.0, 0.55); hf = 1.4; }
else if (ty > 4.5 && ty < 5.5) { vC0 = vec3(0.75, 0.28, 0.0); vC1 = vec3(0.95, 0.88, 0.06); vC2 = vec3(1.0, 1.0, 0.8); vSp = 1.3; hf = 1.6; }
else if (ty > 5.5) { vC0 = vec3(0.9, 0.22, 0.0); vC1 = vec3(1.0, 0.6, 0.05); vC2 = vec3(1.0, 0.95, 0.6); }
float bu = 1.0 + 0.18 * (1.0 - smoothstep(0.0, 0.22, vAg)) - 0.34 * smoothstep(0.45, 1.0, vAg);
if (position.z < 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + position.x, 0.03, iA.y + position.y, 1.0);
else { vec4 mv = viewMatrix * vec4(iA.x, 0.04, iA.y + 0.4, 1.0); mv.xy += vec2(position.x * 1.25, position.y * hf * bu * (0.4 + 0.6 * iA.w)); gl_Position = projectionMatrix * mv; } }`;
const FF = `uniform sampler2D uN; uniform float uT; uniform float uB; varying vec2 vUv; varying float vK; varying float vTh; varying vec4 vN; varying float vS; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2; varying float vSp; varying float vAg; varying vec2 vW;
void main() { float h; float hot = 1.0 - smoothstep(0.0, 0.18, vAg);
if (vK < 0.5) { vec2 q = vUv - 0.5; float d = length(q);
d = min(d, mix(9.0, length(vec2(max(q.x, 0.0), q.y)), vN.x)); d = min(d, mix(9.0, length(vec2(min(q.x, 0.0), q.y)), vN.y));
d = min(d, mix(9.0, length(vec2(q.x, max(q.y, 0.0))), vN.z)); d = min(d, mix(9.0, length(vec2(q.x, min(q.y, 0.0))), vN.w));
float n = texture2D(uN, vW * 0.43 + vec2(uT * 0.35 * vSp, uT * 0.8 * vSp)).r * texture2D(uN, vW * 0.71 - vec2(0.3, uT * 1.1 * vSp)).g * 2.2;
h = clamp(1.0 - (d + (n - 0.5) * 0.1) / 0.45, 0.0, 1.0); h = smoothstep(0.0, 0.42, h) * (0.3 + 0.62 * n) * (1.0 + 0.5 * hot - 0.3 * vAg) * vTh; }
else { float n1 = texture2D(uN, vec2(vUv.x * 0.9 + vS, vUv.y * 0.55 - uT * 1.5 * vSp)).r; float n2 = texture2D(uN, vec2(vUv.x * 1.9 - vS * 2.0, vUv.y * 1.2 - uT * 2.4 * vSp)).g;
float n = n1 * 0.6 + n2 * 0.4; float ex = vUv.x * 2.0 - 1.0; float sl = ex < 0.0 ? mix(smoothstep(-1.0, -0.3, ex), 1.0, vN.x) : mix(smoothstep(1.0, 0.3, ex), 1.0, vN.y);
h = ((n * 1.9 - 0.2) * (1.0 - vUv.y * 0.85) + 0.3 * (1.0 - vUv.y) - vUv.y * 0.42) * sl * vTh; h = clamp(h, 0.0, 1.2) * (0.86 + 0.25 * hot - 0.24 * vAg) * smoothstep(0.0, 0.42, vUv.y); }
vec3 col = mix(vC0, vC1, smoothstep(0.2, 0.58, h)); col = mix(col, vC2, smoothstep(0.7, 1.05, h));
float m = smoothstep(0.06, 0.34, h); gl_FragColor = vec4(col * uB, 1.0);
#include <colorspace_fragment>
gl_FragColor = vec4(gl_FragColor.rgb * m, m * (vK < 0.5 ? 0.92 : 0.8));
}`;
function noiseTex() {
  const n = 128, c = cv(n, n), x = c.getContext('2d'), img = x.createImageData(n, n), d = img.data, r = mulberry(4242);
  const layer = per => { const g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r(); return (u, v) => { const fx = u * per, fy = v * per, ix = Math.floor(fx), iy = Math.floor(fy), x0 = ix % per, y0 = iy % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per; let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); return lerp(lerp(g[y0 * per + x0], g[y0 * per + x1], tx), lerp(g[y1 * per + x0], g[y1 * per + x1], tx), ty); }; };
  const A = [layer(4), layer(8), layer(16), layer(32)], B = [layer(4), layer(8), layer(16), layer(32)], w = [0.5, 0.27, 0.15, 0.08];
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) { let a = 0, b = 0; for (let k = 0; k < 4; k++) { a += A[k](xx / n, y / n) * w[k]; b += B[k](xx / n, y / n) * w[k]; } const i = (y * n + xx) * 4; d[i] = a * 255; d[i + 1] = b * 255; d[i + 2] = 128; d[i + 3] = 255; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}
function flInit() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, 0.5, 0, 1, 0.5, 1, 1, -0.5, 1, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  const mk = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(FL.cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  FL.A = mk(4); FL.Nb = mk(4); FL.V = mk(1); g.setAttribute('iA', FL.A); g.setAttribute('iN', FL.Nb); g.setAttribute('iV', FL.V); g.instanceCount = 0; FL.g = g;
  const mat = new THREE.ShaderMaterial({ uniforms: { uN: { value: noiseTex() }, uT: U.t, uB: U.b }, vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
  FL.mesh = new THREE.Mesh(g, mat); FL.mesh.frustumCulled = false; FL.mesh.renderOrder = 3; FL.mesh.matrixAutoUpdate = false; scene.add(FL.mesh);
}
function flameNew(f) {
  const n = f.cells.length, d = new Float32Array(n * 7), set = G.seen2 || (G.seen2 = new Set()); set.clear(); for (const c of f.cells) set.add(c[0] + c[1] * 32);
  for (let i = 0; i < n; i++) { const c = f.cells[i], o = i * 7, k = c[0] + c[1] * 32; d[o] = wx(c[0]); d[o + 1] = wz(c[1]); d[o + 2] = Math.random() * 7; d[o + 3] = set.has(k - 1) ? 1 : 0; d[o + 4] = set.has(k + 1) ? 1 : 0; d[o + 5] = set.has(k - 32) ? 1 : 0; d[o + 6] = set.has(k + 32) ? 1 : 0; }
  return { d, n, v: f.ice === 4 ? 0 : f.ice >= 2 ? 2 : f.ice ? 1 : FLV[f.bt | 0] || 0, cells: f.cells.map(c => idx(c[0], c[1])), life: Math.max(0.05, f.ttl), tt: f.ttl, ls: f.ttl };
}
const FLV = [0, 3, 1, 4, 0, 5, 0, 6, 0, 6];   // tipo da bomba -> cores do fogo (remota carmim, mina verde, atômica amarelo-ácido, clone e galinha dourado)
// cada casa é desenhada UMA vez, com a chama mais nova: numa cadeia de 10 bombas a soma das luzes virava um borrão branco
const FC = { th: new Float32Array(N), ag: new Float32Array(N), v: new Uint8Array(N), s: new Float32Array(N).map((_, i) => (i * 0.6180339) % 1 * 7) };
function flAdd(o, th, ag) { for (const c of o.cells) if (th >= FC.th[c] - 1e-4) { FC.v[c] = FC.th[c] > 0 && FC.ag[c] < ag ? FC.v[c] : o.v; FC.ag[c] = FC.th[c] > 0 ? Math.min(FC.ag[c], ag) : ag; FC.th[c] = th; } }
function flCells() {
  const T = FC.th, A = FL.A.array, B = FL.Nb.array, Vv = FL.V.array, dk = G.lo ? 0.6 : 0.85;
  for (let c = 0; c < N; c++) { const th = T[c]; if (!(th > 0)) continue; const x = c % GW, y = (c / GW) | 0, X = wx(x), Z = wz(y), j = FL.n++ * 4, v = FC.v[c];
    qN(X, 0.018, Z, 1.06, v === 2 ? 0.2 : v === 1 ? 0 : v === 4 ? 0.03 : 0.3, v === 1 ? 0.05 : v === 4 ? 0.12 : 0.01, v === 2 ? 0.24 : v === 1 ? 0.3 : 0, dk * Math.min(1, th * 1.3), 0, 3, 0);   // fundo escuro por casa: a chama é luz somada e sumia na areia e na pedra claras
    A[j] = X; A[j + 1] = Z; A[j + 2] = FC.s[c]; A[j + 3] = th; B[j] = x > 0 && T[c - 1] > 0 ? 1 : 0; B[j + 1] = x < GW - 1 && T[c + 1] > 0 ? 1 : 0; B[j + 2] = y > 0 && T[c - GW] > 0 ? 1 : 0; B[j + 3] = y < GH - 1 && T[c + GW] > 0 ? 1 : 0; Vv[j >> 2] = v + Math.min(0.99, FC.ag[c]); }
  T.fill(0);
}
function flPush(o, th, ag) { const A = FL.A.array, B = FL.Nb.array, Vv = FL.V.array, d = o.d; for (let i = 0; i < o.n && FL.n < FL.cap; i++) { const s = i * 7, j = FL.n++ * 4; A[j] = d[s]; A[j + 1] = d[s + 1]; A[j + 2] = d[s + 2]; A[j + 3] = th; B[j] = d[s + 3]; B[j + 1] = d[s + 4]; B[j + 2] = d[s + 5]; B[j + 3] = d[s + 6]; Vv[j >> 2] = o.v + Math.min(0.99, ag); } }   // cruz de fogo da abertura
function flSend() { const n = FL.n; FL.g.instanceCount = n; FL.mesh.visible = n > 0; if (n) { aSend(FL.A, n * 4); aSend(FL.Nb, n * 4); aSend(FL.V, n); } FL.n = 0; }

// partículas: vetores pré-alocados (nada de objetos por partícula). k: 0 = fogo/faísca (aditivo), 1 = fumaça/poeira/pétala, 2 = destroço (cubo), 3 = pedaço do bloco (com a textura do mapa), 4 = bola de fogo que vira fumaça
const PF = 18, P = { cap: 760, n: 0, d: null, deb: null, M: new THREE.Matrix4(), C: new THREE.Color(), O: new THREE.Object3D() };
const CP = { pink: [4, 1.2, 3.4], ice: [1.2, 2.6, 4], green: [1.5, 4, 2], tele: [0.6, 3, 4], die: [4, 1.2, 0.4], curse: [2.2, 0.4, 3], stun: [4, 3.4, 0.6], dash: [1.6, 0.6, 4], ember: [3, 1.1, 0.2], pet1: [1, 0.55, 0.75, 0.95], pet2: [1, 1, 1, 0.95], pet3: [1, 0.85, 0.3, 0.95], dust: [0.85, 0.68, 0.45, 0.14] };
function pSpawn(k, x, y, z, vx, vy, vz, life, s0, s1, col, delay = 0) {
  if (P.n >= (G.lo ? 520 : P.cap)) return; const d = P.d, o = P.n++ * PF; let r = 1, g = 1, b = 1, mode = 0, al = 0.34;
  if (k === 2 || (k === 3 && typeof col === 'number')) { P.C.set(col); r = P.C.r; g = P.C.g; b = P.C.b; } else if (typeof col === 'number') { if (k === 1) r = g = b = col; else mode = col; } else { r = col[0]; g = col[1]; b = col[2]; mode = 2; if (col.length > 3) al = col[3]; }
  d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = -delay; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = k; d[o + 14] = mode; d[o + 15] = Math.random() * 6.28; d[o + 16] = al; d[o + 17] = Math.random() * 6.28;
}
function pInit() {
  P.d = new Float32Array(P.cap * PF);
  P.deb = new THREE.InstancedMesh(GEO.cube, new THREE.MeshLambertMaterial(), 220); P.deb.frustumCulled = false; P.deb.setColorAt(0, P.C.setRGB(1, 1, 1)); P.deb.count = 0; P.deb.visible = false; P.deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(P.deb);
  P.chk = new THREE.InstancedMesh(fxChunkGeo(0), new THREE.MeshLambertMaterial({ map: fxWhite() }), CHK); P.chk.frustumCulled = false; P.chk.setColorAt(0, P.C.setRGB(1, 1, 1)); P.chk.count = 0; P.chk.visible = false; P.chk.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(P.chk); G.dbg = { P, FL, Q, qn: 0, qa: 0, fl: 0 };
  const l = new THREE.PointLight(0xffa040, 0, 11, 2); l.position.set(0, -50, 0); l.visible = false; scene.add(l); G.lights.push(l);   // só no Máximo; fica sempre ligada (intensidade 0) para não recompilar shaders
  for (let i = 0; i < 64; i++) G.decals.push({ x: 0, z: 0, s: 1, t: 0, r: 0 });
  for (let i = 0; i < 10; i++) G.rings.push({ x: 0, z: 0, t: 1, s: 5.6, v: 2.8, r: 1, g: 0.75, b: 0.42 });
  G.stars = []; G.puFly = []; G.flashes = []; for (let i = 0; i < 8; i++) G.flashes.push({ x: 0, z: 0, t: 0, d: 1, s: 1, r: 1, g: 1, b: 1 });
}
function pUpdate(dt) {
  const d = P.d; let nd = 0, nc = 0; const deb = P.deb, chk = P.chk;
  for (let i = P.n - 1; i >= 0; i--) {
    const o = i * PF; let t = d[o + 6] + dt; d[o + 6] = t; if (t < 0) continue;
    const life = d[o + 7]; if (t >= life) { const l = --P.n; if (i !== l) d.copyWithin(o, l * PF, l * PF + PF); continue; }
    const f = t / life, k = d[o + 13], mode = d[o + 14];
    if (k === 2 || k === 3) { const fy = k === 3 ? d[o + 8] * 0.42 : 0.06; d[o + 4] -= 18 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; if (d[o + 1] < fy) { d[o + 1] = fy; d[o + 4] = d[o + 4] < -1.2 ? d[o + 4] * -0.4 : 0; d[o + 3] *= 0.55; d[o + 5] *= 0.55; } const sp = Math.min(1, (Math.abs(d[o + 3]) + Math.abs(d[o + 5]) + Math.abs(d[o + 4]) * 0.6) * 0.45); d[o + 15] += dt * 9 * sp; d[o + 17] += dt * 7 * sp; }   // o giro para quando o pedaço assenta
    else if (k === 4) { const dm = Math.exp(-dt * 3.2); d[o + 3] *= dm; d[o + 5] *= dm; d[o + 4] *= Math.exp(-dt * 1.1); d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; }
    else { if (k === 0 && mode === 1) d[o + 4] -= 10 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; const dm = Math.exp(-dt * 1.85); d[o + 3] *= dm; d[o + 5] *= dm; }
    const s = lerp(d[o + 8], d[o + 9], f), x = d[o], y = d[o + 1], z = d[o + 2];
    if (k === 0) {
      let r, g, b; const a = 1 - f;
      if (mode === 0) { if (f < 0.2) { r = 2.4; g = 1.35; b = 0.4; } else if (f < 0.6) { const u = (f - 0.2) / 0.4; r = lerp(2.4, 1.7, u); g = lerp(1.35, 0.42, u); b = lerp(0.4, 0.04, u); } else { const u = (f - 0.6) / 0.4; r = lerp(1.7, 0.12, u); g = lerp(0.42, 0.01, u); b = 0.04 * (1 - u); } }
      else if (mode === 1) { r = 3 * a; g = 1.8 * a; b = 0.5 * a; }
      else { r = d[o + 10] * a; g = d[o + 11] * a; b = d[o + 12] * a; }
      qA(x, y, z, s * (mode === 1 ? 4.2 : 3.4), r, g, b, 1, d[o + 15], 0, 1);
    } else if (k === 1) { const ss = s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) / 0.8 * 0.9), al = d[o + 16]; if (al > 0.5) qN(x + Math.sin(t * 3 + d[o + 15]) * 0.15, y, z, s * 2.2, d[o + 10], d[o + 11], d[o + 12], al * Math.min(1, f * 8, (1 - f) * 5), d[o + 15] + t * 2, 3, 1); else qN(x, y, z, ss * 3.6, d[o + 10], d[o + 11], d[o + 12], al * (1.6 - f), d[o + 15], 0, 1); }
    else if (k === 4) {   // bola de fogo: miolo quase branco -> cor do fogo -> brasa escura -> fumaça que some subindo
      const tr = d[o + 10], tg = d[o + 11], tb = d[o + 12], am = d[o + 16], e = 1 - (1 - f) * (1 - f), ss = lerp(d[o + 8], d[o + 9], e); let r, g, b, al; const h = Math.max(f, Math.min(1, t / 0.8));   // esfria no máximo em 0,45 s: nada laranja no ar depois que o fogo parou de matar
      if (h < 0.12) { r = 1; g = lerp(1, tg, 0.25); b = lerp(1, tb, 0.45); al = 0.95; } else if (h < 0.32) { const u = (h - 0.12) / 0.2; r = lerp(1, tr, u); g = lerp(lerp(1, tg, 0.25), tg, u); b = lerp(lerp(1, tb, 0.45), tb, u); al = 0.92; } else if (h < 0.55) { const u = (h - 0.32) / 0.23; r = lerp(tr, 0.05 + tr * 0.05, u); g = lerp(tg, 0.045 + tg * 0.03, u); b = lerp(tb, 0.04 + tb * 0.03, u); al = lerp(0.92, 0.5, u); } else { const u = (h - 0.55) / 0.45; r = lerp(0.05 + tr * 0.05, 0.1, u); g = lerp(0.045 + tg * 0.03, 0.095, u); b = lerp(0.04 + tb * 0.03, 0.09, u); al = 0.5 * Math.min(1, (1 - f) / 0.45); }
      qS(x, y, z, ss, r, g, b, al * am, d[o + 15] + (d[o + 17] - 3.14) * 0.35 * t, 4, 1); if (f < 0.4 && !G.lo) qA(x, y, z, ss * 1.25, tr * 0.7, tg * 0.6, tb * 0.5, 0.5 * (1 - f / 0.4) * am, 0, 0, 1);
    }
    else if (k === 3) { if (nc < CHK) { const ss = d[o + 8] * (f < 0.75 ? 1 : 1 - (f - 0.75) / 0.25), O = P.O, w = 0.8 + (o % 5) * 0.1; O.position.set(x, y, z); O.rotation.set(d[o + 15], d[o + 17], 0); O.scale.set(ss * w, ss, ss * (1.8 - w)); O.updateMatrix(); chk.setMatrixAt(nc, O.matrix); chk.setColorAt(nc, P.C.setRGB(d[o + 10], d[o + 11], d[o + 12])); nc++; } }
    else if (nd < 220) { const ss = s * (1 - f * f), O = P.O; O.position.set(x, y, z); O.rotation.set(d[o + 15], d[o + 17], 0); O.scale.set(ss, ss, ss); O.updateMatrix(); deb.setMatrixAt(nd, O.matrix); deb.setColorAt(nd, P.C.setRGB(d[o + 10], d[o + 11], d[o + 12])); nd++; }
  }
  if (nc || chk.count) { chk.count = nc; chk.visible = nc > 0; chk.instanceMatrix.needsUpdate = true; chk.instanceColor.needsUpdate = true; }
  if (nd || deb.count) { deb.count = nd; deb.visible = nd > 0; deb.instanceMatrix.needsUpdate = true; deb.instanceColor.needsUpdate = true; }
  const l = G.lights[0]; if (l.intensity > 0.5) l.intensity *= Math.exp(-dt * 8); else l.intensity = 0;
  for (const q of G.rings) if (q.t < 1) { q.t += dt * q.v; const u = Math.min(1, q.t), s = 0.7 + (1 - (1 - u) * (1 - u)) * q.s; qA(q.x, 0.12, q.z, s, q.r, q.g, q.b, (q.s > 4 ? 0.6 : 0.85) * (0.4 + 0.6 * fxGlow()) * (1 - u) * (1 - u), 0, 1, 0); if (q.t >= 1) { q.s = 5.6; q.v = 2.8; q.r = 1; q.g = 0.75; q.b = 0.42; } }
  for (const q of G.flashes) if (q.t > 0) { q.t -= dt; const k = Math.max(0, q.t / q.d); qA(q.x, 0.05, q.z, q.s * (1.25 - 0.25 * k), q.r, q.g, q.b, k * k, 0, 0, 0); }
}
// queimado no chão: entra na frente das sombras (chamado antes dos personagens)
function decalsDraw(dt) { if (G.blood) for (const q of G.blood) if (q.t > 0) { q.t -= dt; const a = Math.min(0.85, q.t * 0.4), g = Math.min(1, (14 - q.t) * 5 + 0.3); for (let k = 0; k < 6; k++) { const an = q.r + k * 1.05, d = k ? q.s * g * (0.16 + (k % 3) * 0.07) : 0; qN(q.x + Math.cos(an) * d, 0.014 + k * 0.0005, q.z + Math.sin(an) * d, q.s * g * (k ? 0.32 + (k & 1) * 0.14 : 0.7), 0.32, 0.0, 0.005, a, an, 0, 0); } } for (const q of G.decals) if (q.t > 0) { q.t -= dt; qN(q.x, 0.012, q.z, q.s, 0.02, 0.015, 0.01, Math.min(0.48, q.t * 0.2), q.r, 6, 0); } }
function fxLight(x, z, col, i) { _c1.set(col); let q = G.flashes[0]; for (const w of G.flashes) if (w.t < q.t) q = w; q.x = x; q.z = z; q.d = q.t = 0.32; q.s = 2.6 + i * 0.035; const br = fxGlow() * 1.3; q.r = _c1.r * br; q.g = _c1.g * br; q.b = _c1.b * br; if (!G.lo) { const l = G.lights[0]; l.color.copy(_c1); l.position.set(x, 1.3, z); l.intensity = i; } }
function fxGlow() { return V.map === 6 ? 0.65 : V.map === 1 ? 0.6 : 1; }   // na areia e no piso claros a luz somada estourava em branco
function fxScorch(x, z, s) { let d = G.decals[0]; for (const q of G.decals) { if (q.t > 0 && Math.abs(q.x - x) + Math.abs(q.z - z) < 0.3) { d = q; s = Math.max(s, q.s); break; } if (q.t < d.t) d = q; } d.t = 6.5; d.x = x; d.z = z; d.s = s; d.r = Math.random() * 6; }
// ---------- efeitos: orçamento, tremor e sons com distância ----------
const FX_RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const CHK = 170;
// quantas partículas cabem agora: cai no Leve/Médio e quanto mais cheio estiver o vetor (cadeia de bombas nunca estoura o limite)
function fxN(n) { const f = n * (G.lo ? 0.62 : 1) * clamp(1.2 - P.n / (G.lo ? 520 : P.cap) * 1.25, 0.1, 1); return Math.floor(f) + (Math.random() < f % 1 ? 1 : 0); }
function fxRate(dt, ps) { const f = dt * ps; return Math.floor(f) + (Math.random() < f % 1 ? 1 : 0); }   // "ps por segundo", igual a 30, 60 ou 120 quadros por segundo
function fxShake(a) { G.shake = Math.max(G.shake, a); }
function fxSnd(name, x, y, v = 1) { Au.pan = clamp(wx(x) / 9, -0.6, 0.6); Au.play(name, v * clamp(1.1 - distToMe(x, y) * 0.07, 0.22, 1)); Au.pan = 0; }
function fxRing(x, z, s, v, r, g, b) { let q = G.rings[0]; for (const w of G.rings) if (w.t > q.t) q = w; q.t = 0; q.x = x; q.z = z; q.s = s; q.v = v; q.r = r; q.g = g; q.b = b; }
function fxWhite() { const c = cv(4, 4), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); return ctex(c); }
// pedaços por mapa: tábua (Fábrica, Praia, Gelo, Navio), caco curvo (Deserto), folha de papelão (Cidade)
const CHG = [];
function fxChunkGeo(m) {
  const k = m === 3 ? 1 : m === 7 ? 3 : 0; if (CHG[k]) return CHG[k]; const r = mulberry(31 + k); let g;
  if (k === 0) g = new THREE.BoxGeometry(0.62, 0.3, 1.5); else if (k === 3) g = new THREE.BoxGeometry(1.35, 0.1, 1.1, 2, 1, 1); else g = new THREE.BoxGeometry(1.2, 0.22, 1.1, 2, 1, 1);
  const p = g.attributes.position, uv = g.attributes.uv, J = new Map();   // entorta os cantos (o mesmo vértice em faces vizinhas anda junto)
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); let j = J.get(key); if (!j) J.set(key, j = [rnd2(r), rnd2(r), rnd2(r)]); const w = k === 0 ? 0.1 : 0.12, x = p.getX(i); p.setXYZ(i, x + j[0] * w, p.getY(i) + j[1] * w * (k === 0 ? 1 : 0.4) - (k === 1 ? x * x * 0.55 : k === 3 ? Math.abs(x) * 0.35 : 0), p.getZ(i) + j[2] * w); uv.setXY(i, 0.2 + uv.getX(i) * 0.42, 0.3 + uv.getY(i) * 0.42); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return CHG[k] = f;
}
// n pedaços voando a partir da casa c, para longe de (ox, oz) quando houver uma explosão por perto
function fxChunks(c, n, pow, sz, y0) {
  const x = wx(c % GW), z = wz((c / GW) | 0), dark = V.map === 6 ? 0.75 : 0.86; n = fxN(n * 1.35);
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, q = 0.6 + Math.random() * 0.7, t = dark * (1.05 + Math.random() * 0.5); pSpawn(3, x + Math.cos(a) * 0.3, y0 + Math.random() * 0.45, z + Math.sin(a) * 0.3, Math.cos(a) * 2.6 * q * pow, (2.6 + Math.random() * 3.4) * pow, Math.sin(a) * 2.6 * q * pow, 0.75 + Math.random() * 0.45, sz * (0.7 + Math.random() * 0.75), 0, [t, t, t]); }
}
// bloco queimando: clarão, racha e escurece tremendo no lugar (ele ainda fecha a passagem) e só desmancha quando a casa abre
function fxBlockHit(c, magic) {
  const k = G.bSlot[c], a = G.blockIM.instanceColor.array, x = wx(c % GW), z = wz((c / GW) | 0); if (k < 0) return null;
  if (magic) { for (let q = fxN(10); q > 0; q--) pSpawn(0, x + rnd(0.45), 0.3 + Math.random() * 0.7, z + rnd(0.45), rnd(0.8), 0.8 + Math.random() * 1.4, rnd(0.8), 0.6, 0.09, 0.02, q & 1 ? CP.pink : CP.stun); }
  else { fxChunks(c, 6, 1, 0.25, 0.4); const C = G.TC[V.map]; for (let q = fxN(5); q > 0; q--) pSpawn(2, x + rnd(0.35), 0.4 + Math.random() * 0.4, z + rnd(0.35), rnd(3.4), 2.5 + Math.random() * 3.5, rnd(3.4), 0.8 + Math.random() * 0.4, 0.05 + Math.random() * 0.05, 0.04, C.debris); }
  return { c, t: 0, p: 0, magic, r: a[k * 3], g: a[k * 3 + 1], b: a[k * 3 + 2], sd: Math.random() * 6 };
}
// a cartola não avisa pela rede: bloco colado em um mágico que acabou de usar o poder
function fxIsMagic(c) { for (let i = 0; i < NS; i++) { const s = V.slots[i], h = CHARS[s.ch]; if (s.al && h.k === 21 && s.cd > h.cd - 0.6) { const p = rpos(i); if (Math.abs(Math.round(p.x) - c % GW) + Math.abs(Math.round(p.y) - ((c / GW) | 0)) === 1 && !fxFlameAt(c)) return true; } } return false; }
function fxFlameAt(c) { const x = c % GW, y = (c / GW) | 0; for (const f of V.flames) if (f.ice !== 3) for (const q of f.cells) if (q[0] === x && q[1] === y) return true; return false; }
function fxBlockDraw(o, dt) {
  const k = G.bSlot[o.c]; if (k < 0) return; o.t += dt; const D = P.O, X = wx(o.c % GW), Z = wz((o.c / GW) | 0), u = clamp(o.t / (o.magic ? 0.3 : 0.62), 0, 1), im = G.blockIM; let r, g, b;
  if (o.magic) { const s = 1 + Math.sin(u * 3.1) * 0.12 - u * u * 0.85; D.position.set(X, 0.41 + u * 0.45, Z); D.rotation.set(0, G.blockRot[o.c] + u * u * 9, 0); D.scale.set(s, s, s); r = o.r * (1 + u * 0.7); g = o.g * (1 + u * 0.1); b = o.b * (1 + u * 1.2); }
  else {
    const hit = Math.max(0, 1 - u / 0.2), j = 0.045 * (0.35 + u), sy = 1 + hit * 0.1 - u * u * 0.42, sx = 1 + hit * 0.07 - u * u * 0.1; D.position.set(X + Math.sin(o.t * 83 + o.sd) * j, 0.41 - 0.4 * (1 - sy), Z + Math.sin(o.t * 71 + o.sd * 2) * j); D.rotation.set(Math.sin(o.t * 47 + o.sd) * 0.05 * u, G.blockRot[o.c] + Math.sin(o.t * 59) * 0.04, Math.sin(o.t * 53) * 0.05 * u); D.scale.set(sx, sy, sx);
    const ch = 1 - 0.74 * smooth(clamp(u / 0.75, 0, 1)), em = (0.55 + 0.45 * Math.sin(o.t * 31 + o.sd)) * smooth(clamp(u * 2.2, 0, 1)) * (1 - u * 0.35); r = o.r * ch + hit * 1.3 + em * 0.42; g = o.g * ch + hit * 0.8 + em * 0.1; b = o.b * ch + hit * 0.35;
    if (fxRate(dt, 9)) { fxChunks(o.c, 0.75, 0.75, 0.17, 0.3); } if (fxRate(dt, G.lo ? 4 : 8)) pSpawn(0, X + rnd(0.4), 0.75, Z + rnd(0.4), rnd(0.3), 1.2 + Math.random(), rnd(0.3), 0.4, 0.13, 0.03, 0);
  }
  D.updateMatrix(); im.setMatrixAt(k, D.matrix); im.instanceMatrix.needsUpdate = true; const a = im.instanceColor.array; a[k * 3] = r; a[k * 3 + 1] = g; a[k * 3 + 2] = b; im.instanceColor.needsUpdate = true;
}
function fxBlockEnd(o) {   // a casa abriu: o que sobrou desmorona
  const x = wx(o.c % GW), z = wz((o.c / GW) | 0);
  if (o.magic) { fxRing(x, z, 1.8, 3.2, 1, 0.5, 1.2); for (let q = fxN(9); q > 0; q--) { const a = q * 0.7; pSpawn(0, x, 0.6, z, Math.cos(a) * 1.7, 1.4 + Math.random(), Math.sin(a) * 1.7, 0.55, 0.1, 0.02, q & 1 ? CP.pink : CP.stun); } for (let q = fxN(4); q > 0; q--) pSpawn(4, x + rnd(0.2), 0.5, z + rnd(0.2), rnd(1), 0.7, rnd(1), 0.6, 0.5, 1.1, [0.75, 0.5, 1, 0.55]); fxSnd('crack', o.c % GW, (o.c / GW) | 0, 0.45); return; }
  fxChunks(o.c, 6, 0.68, 0.26, 0.15); const w = V.map === 1 || V.map === 3 ? 0.55 : 0.34;
  for (let q = fxN(4); q > 0; q--) pSpawn(1, x + rnd(0.35), 0.2, z + rnd(0.35), rnd(1.3), 0.45 + Math.random() * 0.4, rnd(1.3), 0.75, 0.2, 0.42, w);
}
// como cada bomba explode: cor da onda e da bola de fogo, tamanho da onda, tremor
const BFX = {
  0: { c: [1, 0.55, 0.1], s: 5.2, k: 1 }, 1: { c: [1, 0.24, 0.12], s: 5.6, k: 0.95 }, 3: { c: [0.42, 1, 0.2], s: 4.6, k: 0.9 }, 4: { c: [0.9, 0.4, 1], s: 6.2, k: 1.15 }, 5: { c: [1, 0.9, 0.22], s: 11, k: 1.75 },
  6: { c: [1, 0.6, 0.16], s: 3.6, k: 0.7 }, 7: { c: [1, 0.68, 0.18], s: 4.6, k: 0.9 }, 8: { c: [1, 0.45, 0.06], s: 0, k: 0.25 }, 9: { c: [1, 0.78, 0.25], s: 4.8, k: 0.95 },
};
function fxExplosion(f) {
  const bt = f.bt | 0, B = BFX[bt] || BFX[0], [cr, cg, cb] = B.c, x = wx(f.x), z = wz(f.y), rm = FX_RM.matches, few = f.cells.length > 14 ? 0.55 : 1, one = f.cells.length === 1 && bt !== 8 && f.ttl < 0.31;
  for (const c of f.cells) {
    const X = wx(c[0]), Z = wz(c[1]), ctr = c[0] === f.x && c[1] === f.y, dx = Math.sign(c[0] - f.x), dz = Math.sign(c[1] - f.y);
    if (bt === 8) { fxScorch(X, Z, 1.25); if (fxN(1)) pSpawn(4, X + rnd(0.15), 0.4, Z + rnd(0.15), 0, 0.9, 0, 0.6, 0.5, 1.0, [cr, cg, cb, 0.6]); continue; }   // sopro de fogo: as labaredas saem da boca (syncPlayers)
    if (!ctr) { if (fxN(0.95 * few)) pSpawn(4, X + rnd(0.15), 0.35, Z + rnd(0.15), dx * 0.8, 0.9 + Math.random() * 0.5, dz * 0.8, 0.62 + Math.random() * 0.2, 0.5, 1.05, [cr, cg, cb, 0.72]); }
    for (let k = fxN(2.6 * few); k > 0; k--) pSpawn(0, X, 0.4, Z, rnd(3.2) + dx * 1.4, 2.5 + Math.random() * 4, rnd(3.2) + dz * 1.4, 0.4 + Math.random() * 0.4, 0.05, 0.012, bt === 1 && k & 1 ? CP.ice : bt === 3 ? CP.green : 1);
    if (fxN(0.8 * few)) pSpawn(0, X + rnd(0.3), 0.3, Z + rnd(0.3), rnd(0.5), 0.8 + Math.random() * 1.2, rnd(0.5), 0.9 + Math.random() * 0.6, 0.03, 0.006, bt === 3 ? CP.green : CP.ember, 0.3);
    if (fxN(0.7 * few)) pSpawn(1, X + rnd(0.15), 0.5, Z + rnd(0.15), rnd(0.3), 1.0 + Math.random() * 0.5, rnd(0.3), 1.2, 0.3, 0.6, 0.12 + Math.random() * 0.1, 0.3);
    fxScorch(X, Z, ctr ? 1.75 : 1.45);
  }
  if (bt === 8) return;
  if (one) return;   // diagonais da megabomba: a explosão principal já fez o resto
  // centro: clarão em estrela + bola de fogo + onda de choque
  G.stars.push({ x, z, t: 0, s: bt === 5 ? 5 : bt === 6 ? 2.2 : 2.9, r: 1, g: lerp(1, cg, 0.35), b: lerp(1, cb, 0.55), a: Math.random() * 6 }); if (G.stars.length > 6) G.stars.shift();
  const nb = bt === 5 ? 7 : bt === 6 ? 3 : 5; for (let k = Math.max(2, fxN(nb)); k > 0; k--) { const a = k * 1.257 + Math.random(), q = 0.9 + Math.random() * 0.7; pSpawn(4, x + Math.cos(a) * 0.12, 0.45, z + Math.sin(a) * 0.12, Math.cos(a) * q, 0.9 + Math.random() * 1.1, Math.sin(a) * q, 0.65 + Math.random() * 0.3, 0.6, bt === 5 ? 1.8 : 1.3, [cr, cg, cb, 0.85]); }
  fxLight(x, z, bt === 3 ? 0x66ff55 : bt === 5 ? 0xfff066 : 0xffa040, bt === 5 ? 150 : 110);
  if (B.s) fxRing(x, z, B.s, bt === 5 ? 1.7 : 3, lerp(cr, 1, 0.3), lerp(cg, 1, 0.25), lerp(cb, 1, 0.25));
  if (bt === 1) fxRing(x, z, B.s * 0.6, 4.2, 0.5, 0.8, 1);   // remota: segundo anel azulado, seco
  if (bt === 3) for (let k = fxN(9); k > 0; k--) { pSpawn(2, x + rnd(0.2), 0.1, z + rnd(0.2), rnd(1.3), 5 + Math.random() * 3.5, rnd(1.3), 1.1, 0.09, 0.05, 0x4a3a2a); }   // mina: terra jogada para cima
  if (bt === 5) { for (let k = Math.max(4, fxN(6)); k > 0; k--) pSpawn(4, x + rnd(0.18), 0.4, z + rnd(0.18), rnd(0.25), 1.6 + k * 0.42, rnd(0.25), 1.15 + k * 0.05, 0.7, 1.5, [1, 0.6, 0.12, 0.6], k * 0.035); for (let k = Math.max(5, fxN(9)); k > 0; k--) { const a = k * 0.7; pSpawn(4, x, 1.5, z, Math.cos(a) * 3.4, 1.9 + rnd(0.3), Math.sin(a) * 2.6, 1.15, 0.6, 1.6, [0.95, 0.42, 0.06, 0.5], 0.1); } fxRing(x, z, 5, 3.6, 1, 1, 0.8); }   // atômica: coluna e chapéu de cogumelo
  if (bt === 7) { for (let k = fxN(14); k > 0; k--) { const col = _c1.set(SLOTCOL[k % 6]); pSpawn(1, x, 0.6, z, rnd(3), 2 + Math.random() * 2, rnd(3), 1.1, 0.09, 0.07, [col.r, col.g, col.b, 0.95]); } }   // clone: confete
  if (bt === 9) for (let k = fxN(16); k > 0; k--) pSpawn(1, x + rnd(0.3), 0.6 + Math.random() * 0.4, z + rnd(0.3), rnd(3), 1 + Math.random() * 1.8, rnd(3), 1.5 + Math.random() * 0.5, 0.1, 0.09, [1, 0.99, 0.94, 0.95]);   // galinha: penas para todo lado
  // tremor e "congelada" de impacto pela distância e pelo tamanho; com "reduzir movimento" quase nada
  const near = distToMe(f.x, f.y), far = clamp(1 - (near - 1) / 11, 0.12, 1); fxShake(Math.min(0.5, 0.3 * far * B.k)); if (near < 6 && !rm) G.punch = Math.max(G.punch || 0, (1 - near / 7) * Math.min(1.3, B.k));
  if (!rm && (near <= 2.5 || bt === 5) && G.time - (G.hsT || -9) > 0.4) { G.hsT = G.time; G.hs = Math.max(G.hs || 0, bt === 5 ? 0.08 : 0.045); }
}
function starsDraw(dt) { const L = G.stars, rm = FX_RM.matches; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; const u = q.t / 0.13; if (u >= 1) { L.splice(i, 1); continue; } const s = q.s * (0.55 + 0.6 * Math.sqrt(u)), al = (1 - u) * (rm ? 0.25 : 0.8) * (0.4 + 0.6 * fxGlow()) / (1 + 0.3 * (L.length - 1)); qA(q.x, 0.55, q.z, s, q.r, q.g, q.b, al, q.a, 5, 1); qA(q.x, 0.5, q.z, s * 0.8, q.r, q.g * 0.85, q.b * 0.7, al * 0.4, 0, 0, 1); } }
function fxDebris(c, col) { const x = wx(c % GW), z = wz((c / GW) | 0); for (let k = 0; k < 8; k++) pSpawn(2, x + rnd(0.3), 0.3 + Math.random() * 0.5, z + rnd(0.3), rnd(3.5), 2.5 + Math.random() * 4, rnd(3.5), 0.9 + Math.random() * 0.5, 0.1 + Math.random() * 0.14, 0.08, col); }
function fxBurst(x, z, col, n) { n = fxN(n); for (let k = 0; k < n; k++) pSpawn(0, x, 0.5, z, rnd(2.2), 1 + Math.random() * 2.5, rnd(2.2), 0.5 + Math.random() * 0.3, 0.1, 0.02, col); fxLight(x, z, _c2.setRGB(col[0] / 4, col[1] / 4, col[2] / 4), 40); }
function fxDust(x, z) { for (let k = 0; k < 6; k++) pSpawn(1, x + rnd(0.4), 0.15, z + rnd(0.4), rnd(1.6), 0.5, rnd(1.6), 0.7, 0.2, 0.5, 0.45); }

// ---------- inicialização ----------
function gfxInit() {
  let q = (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820) ? 1 : 2; try { const s = localStorage.getItem('boom.q'); if (s !== null) q = clamp(parseInt(s) || 0, 0, 2); } catch (e) { }
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: q > 0, powerPreference: 'high-performance', stencil: false });   // sem anti-serrilhado quando o aparelho começa no Leve
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, 0.5, 160);
  hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 0.8); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -10.5; sc.right = 10.5; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 40; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035; scene.add(sun); scene.add(sun.target);
  G.pmrem = new THREE.PMREMGenerator(ren); G.ri = ren.info; G.q = q; G.lo = q < 2; G.warm = []; G.auto = true; try { G.auto = localStorage.getItem('boom.auto') !== '0'; } catch (e) { }
  geos(); Q.N = qMake(800, false); flInit(); Q.A = qMake(1200, true); Q.S = qMake(220, false); Q.S.mesh.renderOrder = 3.5; pInit();
  for (let ty = 0; ty < 7; ty++) bombFree(bombGet(ty)); puFree(puGet(0)); { const s = mkShield(scene, 0.01, -5); G.warm.push(s); } ren.debug.checkShaderErrors = !HOSTED;   // na web, não espera o driver conferir cada shader
  makeIcons(); if (!HOSTED) { G.w = innerWidth; G.h = innerHeight; makePortraits(); }   // na web os retratos saem uma vez só, já com os modelos 3D (loadModels)
  setQuality(q);
  addEventListener('resize', gfxResize);
}
function setQuality(q) {
  const lo = q < 2, ch = lo !== G.lo; G.q = q; G.lo = lo; G.dpr = Math.min(window.devicePixelRatio || 1, [1, 1.5, 1.75][q]);
  G.dprNow = G.dpr; G.sclT = 0; G.sclMs = 0; G.sclHold = 5; G.sclUpT = -99; G.sclOff = 0; G.sclRef = 0;   // a resolução adaptativa recomeça do teto da nova qualidade
  sun.castShadow = q > 0; const s = q === 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  G.lights[0].visible = !lo; G.lights[0].intensity = 0; U.b.value = lo ? 1 : 1.6;   // no Máximo as chamas passam do limiar do bloom
  if (G.comp) { G.comp.renderTarget1.dispose(); G.comp.renderTarget2.dispose(); for (const p of G.comp.passes) if (p.dispose) p.dispose(); G.comp = null; }
  if (q > 1) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    G.comp = new EffectComposer(ren, rt); G.comp.addPass(new RenderPass(scene, cam));
    const bl = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.4, 1.9), op = new OutputPass();
    // um ponto com conta inválida (negativo, infinito) vira manchas coloridas piscando quando o brilho o espalha: some com ele antes, nas duas etapas
    const SAN = 'vec3 sanC(vec3 c){return vec3(c.r>0.0?min(c.r,64.0):0.0,c.g>0.0?min(c.g,64.0):0.0,c.b>0.0?min(c.b,64.0):0.0);}\nvoid main() {', fix = (m, a, b) => { if (!m || !m.fragmentShader.includes(a)) { console.warn('filtro de cor nao aplicado'); return; } m.fragmentShader = m.fragmentShader.replace(/void main\(\)\s*\{/, SAN).replace(a, b); m.needsUpdate = true; };
    fix(bl.materialHighPassFilter, 'vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = sanC(texel.rgb);'); fix(op.material, 'gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv ); gl_FragColor.rgb = sanC(gl_FragColor.rgb);');
    G.comp.addPass(bl); G.comp.addPass(op);
  }
  if (ch) G.epoch = -1;   // troca Lambert <-> PBR: refaz arena e bonecos no próximo quadro
  ren.shadowMap.needsUpdate = true; G.shPend = true;
  gfxResize();
}
function gfxResize() {
  const w = G.w = Math.max(1, innerWidth), h = G.h = Math.max(1, innerHeight + gapFix());
  ren.setPixelRatio(G.dprNow); ren.setSize(w, h, false); if (G.comp) { G.comp.setPixelRatio(G.dprNow); G.comp.setSize(w, h); }
  cam.aspect = w / h; cam.updateProjectionMatrix(); fitCamera();
}
// resolução adaptativa: mede o tempo de quadro suavizado; se o jogo ficar lento baixa o pixel ratio em passos de 0,1 (até 0,8)
// e só volta a subir devagar, com espera maior a cada vez que a subida não se sustenta. Não mexe na qualidade (setQuality).
function dprAdapt(dt) {
  if (G.dprUp && V.ph !== 'play') { G.dprNow = G.dprUp; G.dprUp = 0; G.sclT = 0; G.sclMs = 0; ren.setPixelRatio(G.dprNow); if (G.comp) G.comp.setPixelRatio(G.dprNow); return; }   // subir a resolução só entre as rodadas: cada troca refaz a tela inteira e dava um tranco no meio do jogo
  if (!G.auto || dt > 0.1 || G.time - G.arenaT < 2 || document.hidden) return;
  const ms = dt * 1000; G.sclMs = G.sclMs ? G.sclMs + (ms - G.sclMs) * 0.06 : ms; G.sclT += dt;
  let n = G.dprNow;
  if (G.sclOff > G.time) return;
  // aparelho travado em 30 quadros (modo de economia do iPhone): baixar a resolução não acelera nada, só borra. Chegou ao piso sem ganho: devolve a nitidez
  if (G.sclMs > 21.5 && G.sclT > 1.2 && n <= 0.8 + 1e-3 && G.sclRef && G.sclMs > G.sclRef * 0.9) { n = G.dpr; G.sclOff = G.time + 90; G.sclRef = 0; }
  else if (G.sclMs > 21.5 && G.sclT > 1.2 && n > 0.8 + 1e-3) { if (n > G.dpr - 1e-3) G.sclRef = G.sclMs; n = Math.max(0.8, n - 0.25); if (G.time - G.sclUpT < 8) G.sclHold = Math.min(60, G.sclHold * 2); }
  else if (G.sclMs < 17.6 && G.sclT > G.sclHold && n < G.dpr - 1e-3) { n = Math.min(G.dpr, n + 0.1); G.sclUpT = G.time; }
  if (n > G.dprNow && V.ph === 'play') { G.dprUp = n; G.sclT = 0; return; }
  if (n !== G.dprNow) { G.dprUp = 0; G.dprNow = n; G.sclT = 0; G.sclMs = 0; ren.setPixelRatio(n); if (G.comp) G.comp.setPixelRatio(n); }
}
const _v = new THREE.Vector3();
function fitCamera() {
  if (AB.vo) { AB.vo = false; cam.clearViewOffset(); }
  const w = G.w, h = G.h, portrait = h > w;
  const mi0 = myIdx(), alive0 = mi0 >= 0 && (V.slots[mi0].al || V.mode >= 2), padTop = G.inGame ? (portrait ? 58 : 40) + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) : 12, padBot = G.inGame ? (portrait ? (alive0 ? 196 : 60) : 4) : 12, padSide = (G.inGame && !portrait) ? Math.min(128, w * 0.14) : 2;
  const nx = (w - 2 * padSide) / w, ny = (h - padTop - padBot) / h, yd = (padBot - padTop) / h;
  G.elev = portrait ? 1.15 : 1.2;
  const measure = (d, tz) => { cam.position.set(0, Math.sin(G.elev) * d, tz + Math.cos(G.elev) * d); cam.lookAt(0, 0, tz); cam.updateMatrixWorld(); let hx = 0, y0 = 9, y1 = -9; for (const X of [-7.55, 7.55]) for (const Z of [-6.6, 6.55]) for (const Y of [0, 1.0]) { _v.set(X, Y, Z).project(cam); hx = Math.max(hx, Math.abs(_v.x)); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); } return { hx, y0, y1 }; };
  let tz = 0, d = 22;
  for (let it = 0; it < 4; it++) {
    let lo = 5, hi = 120; for (let k = 0; k < 22; k++) { d = (lo + hi) / 2; const r = measure(d, tz); if (r.hx <= nx && (r.y1 - r.y0) / 2 <= ny) hi = d; else lo = d; } d = hi;
    for (let k = 0; k < 8; k++) { const r = measure(d, tz); tz -= ((r.y0 + r.y1) / 2 - yd) * d * 0.4; }
  }
  G.camD = d; G.camT.set(0, 0, tz); G.safe = [nx, ny, yd]; G.fol = null;
  const rr = measure(d, tz); G.fitX = clamp(rr.hx / nx, 0.2, 1); G.fitY = clamp((rr.y1 - rr.y0) / 2 / ny, 0.2, 1);
}
// câmera aproximada: até onde o alvo pode ir para (a) a arena não sobrar para fora da área livre de botões e (b) a linha do jogador nunca sumir
function followFit(d) {
  let F = G.fol; if (F && Math.abs(F.d - d) < 1e-3) return F; F = G.fol = { d };
  const S = G.safe, sx = G.w > G.h ? Math.min(S[0], 1 - 2 * Math.min(196, G.w * 0.245) / G.w) : S[0]; cam.position.set(0, Math.sin(G.elev) * d, Math.cos(G.elev) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const solve = (y, tgt) => { let lo = -60, hi = 60; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (_v.set(0, y, m).project(cam).y > tgt) lo = m; else hi = m; } return (lo + hi) / 2; };
  const uT = solve(1.0, S[2] + S[1]), uB = solve(0, S[2] - S[1]), uC = solve(0.45, S[2] - S[1] * 0.12);
  let lo = 0, hi = 80; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (_v.set(m, 0, uB).project(cam).x > sx) hi = m; else lo = m; }
  F.uC = uC; F.z0 = -6.6 - uT; F.z1 = 6.55 - uB; if (F.z0 > F.z1) F.z0 = F.z1 = (F.z0 + F.z1) / 2; F.x0 = -7.55 + lo; F.x1 = 7.55 - lo; if (F.x0 > F.x1) F.x0 = F.x1 = 0;
  return F;
}
function camUpdate(dt) {
  if (abStageCam(dt)) return;
  let tx = G.camT.x, tz = G.camT.z, d = G.camD, az = 0;
  if (Game.mode === 'attract') { az = Math.sin(G.time * 0.13) * 0.3; d *= 0.92; }
  // em telas pequenas a câmera aproxima e acompanha o jogador
  const mi = myIdx(), small = Math.min(G.w, G.h) < 700, follow = G.inGame && (Game.cam === 2 || (Game.cam === 0 && small)) && mi >= 0 && (V.mode >= 2 || (V.slots[mi].al && V.ph !== 'rend'));
  const cover = Math.max(0.5, Math.min(G.fitX || 1, G.fitY || 1)), Z = follow ? (Game.cam === 2 ? Math.min(cover, 0.6) : V.boss ? Math.min(1, cover * 1.22) : cover) : 1; G.fz += (Z - G.fz) * Math.min(1, dt * 4);
  if (G.fz < 0.999) { d *= G.fz; const F = followFit(d), p = rpos(mi >= 0 ? mi : 0), k = Math.min(1, dt * 6); if (!G.folOn) { G.folOn = true; G.fx0 = tx; G.fy0 = tz; } G.fx0 += (clamp(wx(p.x), F.x0, F.x1) - G.fx0) * k; G.fy0 += (clamp(wz(p.y) - F.uC, F.z0, F.z1) - G.fy0) * k; tx = G.fx0; tz = G.fy0; } else G.folOn = false;
  // missão: a câmera voa até o bicho novo na abertura e até a porta na saída
  { const F = UI.fcs, on = F && (V.ph === 'count' || V.ph === 'rend' || F.bs) ? 1 : 0; G.fk = (G.fk || 0) + (on - (G.fk || 0)) * Math.min(1, dt * (on ? 5 : 6)); if (F) { let q = F; if (F.id) q = V.mons.find(m => m.id === F.id) || F; G.fq = [wx(q.x), wz(q.y), F.k || 0.36]; } if (G.fk > 0.004 && G.fq) { const k = G.fk, cn = V.ph === 'count'; d = lerp(d, G.camD * G.fq[2], k); tx = lerp(tx, G.fq[0] - (cn && G.w > G.h ? d * 0.17 : 0), k); tz = lerp(tz, G.fq[1] + (cn && G.h > G.w ? d * 0.13 : 0.15), k); } }
  // fim de rodada: replay em câmera lenta no local da última eliminação, depois close no vencedor dançando
  const rp = !!G.replay, wn = V.ph === 'rend' && !rp && V.win >= 0 && Game.mode !== 'attract', zt = (rp && V.ld) || wn ? 1 : 0; G.zoom += (zt - G.zoom) * Math.min(1, dt * (rp ? 5 : 3));
  if (zt) { const q = wn ? rpos(V.win) : null; G.zx = q ? wx(q.x) : wx(V.ld[0]); G.zz = (q ? wz(q.y) : wz(V.ld[1])) + 0.4; G.zd = rp ? 0.46 : 0.24; }
  if (G.zoom > 0.002 && G.zx != null) { tx = lerp(tx, G.zx, G.zoom * 0.85); tz = lerp(tz, G.zz, G.zoom * 0.85); d = lerp(d, G.camD * (G.zd || 0.55), G.zoom); if (rp) az += ((G.replayP || 0) - 0.5) * 0.7 * G.zoom; else if (wn) az += Math.sin(G.time * 0.9) * 0.25 * G.zoom; }
  G.winK = (G.winK || 0) + ((wn ? 1 : 0) - (G.winK || 0)) * Math.min(1, dt * 2.5); const el = lerp(lerp(G.elev, Math.min(G.elev, 0.74), G.winK), 0.62, (G.fk || 0) * 0.9), ly = 0.55 * G.winK;   // close da vitória: a câmera desce para mostrar o rosto do campeão
  G.shake = Math.min(G.shake, 0.55) * Math.exp(-dt * 7); const sT = G.time, sA = G.shake * (FX_RM.matches ? 0.15 : 1), s1 = sA * (Math.sin(sT * 71) * 0.62 + Math.sin(sT * 113 + 1.3) * 0.38), s2 = sA * (Math.sin(sT * 83 + 2.1) * 0.62 + Math.sin(sT * 127) * 0.38); G.punch = (G.punch || 0) * Math.exp(-dt * 9); d *= 1 - 0.06 * G.punch;
  cam.position.set(tx + Math.sin(az) * Math.cos(el) * d + s1, ly + Math.sin(el) * d + s2, tz + Math.cos(az) * Math.cos(el) * d + s2 * 0.5); cam.lookAt(tx, ly, tz);
  if (scene.fog) { scene.fog.near = d + 16; scene.fog.far = d + 120; }
}

// ---------- palco das telas (início, heróis e pódio): o herói fica num pedestal no meio da arena viva ----------
// cada tela tem um elemento vazio que diz onde o herói deve aparecer; a câmera se ajusta a ele em qualquer formato de tela
const AB = { on: false, end: false, id: '', ch: [null, null, null], pod: null, s: 0, cx: 0, cy: 0, ry: 0, phase: 'espera', t: 0, load: 0, ges: 5, bomb: null, still: false }, AB_Y = 1.02;
const AB_GES = { 0: 'Interact', 1: 'Throw', 5: 'Block', 6: 'Jump_Full_Short', 8: 'Interact', 12: 'Spellcast_Shoot', 13: 'Throw', 18: 'Unarmed_Melee_Attack_Kick', 16: 'Use_Item', 19: 'Throw', 15: 'Interact', 20: 'PickUp', 21: 'Spellcast_Shoot' };
function abStageId() { if (G.inGame) return ''; const v = id => !$(id).classList.contains('hide'); return v('heroes') ? 'hs-pic' : v('end') ? 'ab-pod' : v('home') ? 'ab-hero' : v('advr') ? 'ab-adv' : ''; }
function abPodium() {
  if (AB.pod) return AB.pod;
  const c = cv(256, 128), x = c.getContext('2d'); { const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#aab2c8'); g.addColorStop(0.3, '#8b94ae'); g.addColorStop(0.56, '#6d7690'); g.addColorStop(1, '#3c4358'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(20,24,36,.35)'; for (let k = 0; k < 8; k++) x.fillRect(k * 32, 74, 3, 54); }
  const tx = ctex(c), pr = [[0.7, 0, 0], [0.7, 0.72, 0.42], [0.66, 0.78, 0.46], [0.6, 0.8, 0.5], [0.44, 0.8, 0.66], [0.3, 0.8, 0.82], [0, 0.8, 1]], geo = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(p[0], p[1])), 28), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, pr[i % pr.length][2]);
  geo.computeVertexNormals(); AB.pod = [0, 1, 2].map(i => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tx, color: 0xffffff })); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); const rm = m.rm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); for (const q of [[0.685, 0.745, 0.038], [0.71, 0.03, 0.03]]) { const e = new THREE.Mesh(new THREE.TorusGeometry(q[0], q[2], 8, 48), rm); e.rotation.x = Math.PI / 2; e.position.y = q[1]; m.add(e); } return m; });   // dois aros acesos na cor do herói
  return AB.pod;
}
function abFree() { for (let i = 0; i < 3; i++) { charFree(AB.ch[i]); AB.ch[i] = null; } if (AB.pod) for (const p of AB.pod) p.visible = false; if (AB.bomb) { bombFree(AB.bomb); AB.bomb = null; } }
// quem está no palco: [herói, x, y do chão, z, giro, altura do pedestal ou 0]
function abCast(id) {
  if (id === 'hs-pic') return Vit.run ? [] : [[Game.ch, 0, AB_Y, 0, 0, AB_Y]];
  if (id === 'ab-hero') { const f = k => (Game.ch + k) % NCH; return [[Game.ch, 0, AB_Y, 0, 0, AB_Y], [f(AB.k1 || (AB.k1 = 2 + (Math.random() * 4 | 0))), -1, 0.86, -2, 0.3, 0], [f(AB.k2 || (AB.k2 = 6 + (Math.random() * 4 | 0))), 1, 0.86, -2, -0.3, 0]]; }
  if (id === 'ab-adv') return [[Game.ch, 0, AB_Y, 0, 0, AB_Y, UI.arW]];
  const L = UI.abRank ? UI.abRank() : []; return L.slice(0, 3).map((s, i) => { const h = s.top ? 1.02 : i === 1 ? 0.66 : 0.4; return [s.ch, [0, -1.36, 1.36][i], h, i ? 0.25 : 0, [0, 0.22, -0.22][i], h, s.top]; });
}
function abStageSync(dt, t) {
  const id = abStageId(); if (id !== AB.id) { if (!id || (id === 'ab-pod') !== AB.end || !AB.on) { abFree(); AB.s = 0; } AB.id = id; document.body.classList.toggle('ab-h', id === 'hs-pic'); AB.on = !!id; AB.end = id === 'ab-pod' || (id === 'ab-adv' && UI.arW); AB.ges = 2.5; if (AB.end) AB.et = 0; shadowDirty(0.3); }
  if (!AB.on) return;
  if (AB.sun !== G.epoch) { AB.sun = G.epoch; sun.position.z = Math.abs(sun.position.z) * 0.9; hemi.intensity *= V.map === 5 || V.map === 7 ? 1.7 : 1.4; sun.intensity *= 1.15; shadowDirty(0.3); }   // luz de frente no rosto do herói; a próxima arena montada devolve o sol dela
  { const n = performance.now(); AB.t += Math.min(0.5, (n - (AB.n0 || n)) / 1000); AB.n0 = n; }   // relógio de verdade: aparelho lento perde quadros, não espera mais
  if (!AB.phase && AB.bomb) { bombFree(AB.bomb); AB.bomb = null; }
  if (AB.fl) { const u = (AB.t - AB.boom) / 0.75; if (u < 1) flPush(AB.fl, u < 0.14 ? u / 0.14 : Math.pow(1 - (u - 0.14) / 0.86, 0.55), u); else AB.fl = null; }
  const wait = AB.phase === 'espera' || (AB.phase === 'abre' && AB.t < AB.boom), P0 = abPodium(), L = abCast(id);
  if (AB.end || id === 'ab-adv') { for (const c of G.chars) if (c) c.g.visible = false; if (G.trophy && G.trophy.visible) G.trophy.visible = false; }
  if (V.ph !== 'play') G.shake *= 0.9;
  for (let i = 0; i < 3; i++) {
    const q = L[i], p = P0[i]; let c = AB.ch[i]; const ped = !!(q && q[5]); if (p.visible !== ped) { p.visible = ped; shadowDirty(0.2); } if (ped) { p.position.set(q[1], q[5] - 0.8, q[3]); p.rm.color.set(CHARS[q[0]].ac).multiplyScalar(1.5 + 0.25 * Math.sin(t * 2.4 + i)); const k = _c1.set(CHARS[q[0]].ac); if (!wait) { qA(q[1], 0.03, q[3], 3.6, k.r, k.g, k.b, 0.4, 0, 0, 0); qA(q[1], q[5] + 0.02, q[3], 1.9, k.r, k.g, k.b, 0.3, 0, 0, 0); } }
    if (!q) { if (c) { charFree(c); AB.ch[i] = null; } continue; }
    if (!c || c.ch !== q[0] || c.ver !== MD.ver || c.lo !== G.lo) { const had = c && c.ch !== q[0]; charFree(c); c = AB.ch[i] = buildChar(q[0], 0); c.alive = true; c.born = AB.still ? -9 : t; c.abJ = 0; scene.add(c.g); if (had && !wait && i === 0) { const k = _c1.set(CHARS[q[0]].col); for (let n = 0; n < 16; n++) pSpawn(0, q[1] + Math.cos(n * 0.393) * 0.6, q[2] + 0.1 + Math.random() * 0.5, q[3] + Math.sin(n * 0.393) * 0.6, Math.cos(n * 0.393) * 1.4, 1.5 + Math.random() * 1.6, Math.sin(n * 0.393) * 1.4, 0.55, 0.09, 0.02, [k.r * 4 + 0.3, k.g * 4 + 0.3, k.b * 4 + 0.3]); AB.ges = 0.45; AB.ry = 0; } }
    if (wait) { c.g.visible = AB.phase === 'espera'; c.g.position.set(q[1], q[2], q[3]); c.born = t + i * 0.12; continue; }   // com as portas fechadas o elenco é desenhado uma vez: nada compila no meio da explosão
    const a = t - c.born; if (a < 0) { c.g.visible = false; continue; } c.g.visible = true;
    const e = Math.min(1, a / 0.42), sq = e < 1 ? 1 + Math.sin(e * 9.5) * 0.24 * (1 - e) : 1, hop = AB.end && q[6] ? Math.abs(Math.sin(t * 5.2)) * 0.2 : 0;
    c.g.position.set(q[1], q[2] + (e < 1 ? Math.sin(e * Math.PI) * 0.45 : 0) + hop, q[3]); c.g.scale.set(Math.min(1, e * 2.2) / Math.sqrt(sq), Math.min(1, e * 2.2) * sq, Math.min(1, e * 2.2) / Math.sqrt(sq));
    c.g.rotation.y = q[4] + (i ? 0 : AB.ry) + (AB.still ? 0.15 : Math.sin(t * (AB.end && q[6] ? 2.4 : 0.55) + i) * (AB.end && q[6] ? 0.5 : 0.24));
    _st.xx = 0; _st.burn = 0; _st.moving = false; _st.dash = 0; _st.win = AB.end && !!q[6]; _st.stun = 0; animChar(c, _st, AB.still ? 0 : dt, t);
    qN(q[1], q[2] + 0.02, q[3], 1.1 - hop, 0, 0, 0, 0.6, 0, 0, 0);
  }
  if (Vit.run) { const c = G.chars[0]; if (G.chars[5]) G.chars[5].g.visible = false; if (c && c.g.visible) { if (Vit.ph === 0) c.g.rotation.y += AB.ry + Math.sin(t * 0.55) * 0.2; const k = _c1.set(CHARS[Game.ch].ac); qA(c.g.position.x, 0.03, c.g.position.z, 2.4, k.r, k.g, k.b, 0.5, 0, 1, 0); qA(c.g.position.x, 0.025, c.g.position.z, 4.6, k.r, k.g, k.b, 0.3, 0, 0, 0); } }
  else if (!wait && !AB.still) {
    AB.ges -= dt; if (AB.ges <= 0) { AB.ges = 5 + Math.random() * 3; const c = AB.ch[0]; if (c && !AB.end) actOnce(c, AB_GES[CHARS[c.ch].k] || 'Cheer', 0.7); }
    const col = AB.end ? _c1.setRGB(1, 0.75, 0.25) : _c1.set(CHARS[Game.ch].col); qA(0, AB_Y + 0.03, 0, 2.5, col.r * 0.8, col.g * 0.8, col.b * 0.8, 0.5 + 0.12 * Math.sin(t * 2.2), 0, 1, 0);
    AB.em = (AB.em || 0) + dt * 7; while (AB.em > 1) { AB.em--; pSpawn(0, rnd(2.6), 0.6 + Math.random(), rnd(1.6), rnd(0.25), 0.7 + Math.random() * 0.8, rnd(0.25), 2.2 + Math.random(), 0.035, 0.012, CP.ember); }   // brasas subindo
    if (AB.end) { const w = L[0] && L[0][6]; AB.et += dt; if (w) { AB.cf = (AB.cf || 0) + dt * 26; while (AB.cf > 1) { AB.cf--; pSpawn(2, rnd(2.6), 4.4 + Math.random(), rnd(1.4), rnd(0.7), -1, rnd(0.7), 2, 0.085, 0.06, [0xff3b5c, 0xffd23d, 0x39c0ff, 0x4fe07a, 0xb46bff][(Math.random() * 5) | 0]); } if ((AB.fw = (AB.fw == null ? 0.5 : AB.fw) - dt) <= 0) { AB.fw = 1.1 + Math.random(); const X = rnd(3), Y = 3.4 + Math.random() * 1.4, k = [CP.pink, CP.stun, CP.tele, CP.green][(Math.random() * 4) | 0]; for (let n = 0; n < 22; n++) { const u = n * 0.2856, v = rnd(1); pSpawn(0, X, Y, -3, Math.cos(u) * 2.6, 1 + v * 2.4, Math.sin(u) * 1.4, 0.9 + Math.random() * 0.4, 0.1, 0.02, k); } } } }
  }
  // abertura: a bomba do pedestal estoura em cruz e o herói sai da fumaça
  if (AB.phase) {
    if (wait) {
      if (!AB.bomb) AB.bomb = bombGet(0); const o = AB.bomb, u = AB.phase === 'abre' ? AB.t / AB.boom : 0, fall = AB.drop ? Math.min(1, Math.max(0, AB.t - 0.95) / 0.4) : 1, y = AB_Y + (AB.drop && AB.phase === 'espera' ? 7 : fall < 1 ? 5 * (1 - fall * fall) : AB.drop ? Math.abs(Math.sin(Math.min(1, (AB.t - 1.35) / 0.3) * Math.PI)) * (AB.t < 1.65 ? 0.35 : 0) : 0), k = 1.5 * (1 + Math.sin(t * (10 + u * 26)) * 0.07 * (1 + u));
      o.g.position.set(0, y, 0); o.g.rotation.x = 0; o.g.scale.setScalar(k); o.mat.emissive.setRGB(u > 0.55 ? (u - 0.55) * (0.6 + 0.6 * Math.sin(t * 40)) : 0, 0.01, 0); qA(0.1, y + 0.95 * k, 0, 0.8 + Math.random() * 0.4, 6, 3.5, 1, 1, Math.random() * 6, 0, 1); pSpawn(0, 0.1, y + 0.95 * k, 0, rnd(1.6), 1 + Math.random() * 1.6, rnd(1.6), 0.35, 0.03, 0.01, 1);
    } else {
      if (AB.bomb) { bombFree(AB.bomb); AB.bomb.mat.emissive.setRGB(0, 0, 0); AB.bomb = null; }
      if (!AB.bang) { AB.bang = 1; const cells = [[6, 5]]; for (let k = 1; k < 5; k++) cells.push([6, 5 + k], [6, 5 - k], [6 + k, 5], [6 - k, 5]); const f = { id: 'ab', x: 6, y: 5, cells: cells, ttl: 0.6, bt: 0, ice: 0 }; fxExplosion(f); AB.fl = flameNew(f); G.shake = 0.42; { const q = _c1.set(CHARS[Game.ch].ac); fxLight(0, 0, q, 130); fxRing(0, 0, 5, 7, q.r, q.g, q.b); for (let n = 0; n < 26; n++) { const u = n * 0.2417; pSpawn(0, Math.cos(u) * 0.5, AB_Y + 0.6, Math.sin(u) * 0.5, Math.cos(u) * (3 + Math.random() * 3), 1 + Math.random() * 3, Math.sin(u) * (3 + Math.random() * 3), 0.9, 0.12, 0.02, [q.r * 5, q.g * 5, q.b * 5]); } } for (let k = 0; k < 20; k++) { const u = Math.random() * 6.283; pSpawn(0, Math.cos(u) * 0.4, AB_Y + 0.2 + Math.random(), Math.sin(u) * 0.4, Math.cos(u) * (1 + Math.random() * 3), 1 + Math.random() * 3.4, Math.sin(u) * (1 + Math.random() * 3), 0.4 + Math.random() * 0.35, 0.27, 0.07, 0); if (k & 1) pSpawn(1, Math.cos(u) * 0.5, AB_Y + 0.3, Math.sin(u) * 0.5, Math.cos(u) * 1.6, 0.9, Math.sin(u) * 1.6, 1.1, 0.35, 0.8, 0.16, 0.12); } UI.abBang(); }
      if (AB.t > AB.boom + 1.4) AB.phase = '';
    }
  }
}
// nome gigante atrás do herói: um letreiro na cena, encaixado no retângulo que a tela reservou para ele
function ttlDraw(dt, d) {
  const av = false, hs = AB.id === 'hs-pic', el = hs ? $('hs-name') : AB.id === 'ab-hero' ? $('ab-ttl') : null, wait = AB.phase === 'espera' || (AB.phase === 'abre' && AB.t < AB.boom); if (!el || wait) { if (AB.ttl) AB.ttl.visible = false; AB.tl = 0; return; }
  if (!AB.ttl) { AB.ttl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, alphaTest: 0.3 })); AB.ttl.renderOrder = -1; scene.add(AB.ttl); }
  const m = AB.ttl, tx = hs ? CHARS[Game.ch].name : 'Boom Arena', fo = !document.fonts || document.fonts.check('800 40px "Saira Condensed"'), key = tx + fo + hs;
  if (m.key !== key) {
    m.key = key; if (!fo) document.fonts.load('800 40px "Saira Condensed"').catch(() => { }); const c = cv(8, 8); let x = c.getContext('2d'); const f = '800 260px "Saira Condensed","Arial Narrow",sans-serif', T = tx.toUpperCase(); x.font = f; if ('letterSpacing' in x) x.letterSpacing = '-5px'; const q = x.measureText(T), up = q.actualBoundingBoxAscent + 8, dn = q.actualBoundingBoxDescent + 8; c.width = Math.ceil(q.width) + 16; c.height = Math.ceil(up + dn); x = c.getContext('2d'); x.font = f; if ('letterSpacing' in x) x.letterSpacing = '-5px'; x.fillStyle = '#fff'; x.fillText(T, 8, up);
    if (m.material.map) m.material.map.dispose(); const t = ctex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; m.material.map = t; m.material.needsUpdate = true; m.asp = c.width / c.height; m.material.color.set(hs ? CHARS[Game.ch].ac : 0xffffff); if (hs || !AB.tl) AB.tl = 0;
  }
  AB.tl = AB.still ? 1 : Math.min(1, (AB.tl || 0) + dt * (hs ? 4 : 2.4)); const u = 1 - Math.pow(1 - AB.tl, 3), r = el.getBoundingClientRect(), h = av ? Math.min(r.height * 0.72, r.width * 0.56 / m.asp) : Math.min(r.height, r.width / m.asp), D = d + (av ? 1.5 : hs ? 1.5 + Vit.z * 1.2 : 1.35), up = 2 * Math.tan(cam.fov * Math.PI / 360) * D / G.h;
  cam.updateMatrixWorld(); _v.set((r.left + r.width * (av ? 0.27 : 0.5)) / G.w * 2 - 1, 1 - (r.top + r.height / 2) / G.h * 2, 0.5).unproject(cam).sub(cam.position); const fw = cam.getWorldDirection(m.fw || (m.fw = new THREE.Vector3())); _v.multiplyScalar(D / _v.dot(fw)); m.position.copy(cam.position).add(_v); m.quaternion.copy(cam.quaternion); const k = h * up * (1 + (av ? 1.6 : 0.18) * (1 - u)); m.scale.set(k * m.asp, k, 1); m.material.opacity = u; m.visible = true;
  if (!AB.veu) { const c = cv(4, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(11,12,16,.86)'); g.addColorStop(0.2, 'rgba(11,12,16,.6)'); g.addColorStop(0.42, 'rgba(11,12,16,.12)'); g.addColorStop(0.55, 'rgba(11,12,16,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); AB.veu = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, toneMapped: false, fog: false, depthWrite: false })); AB.veu.material.map.wrapS = AB.veu.material.map.wrapT = THREE.ClampToEdgeWrapping; AB.veu.renderOrder = -3; m.add(AB.veu); }
  { const D2 = 1.04, W2 = G.w * up * D2 * 1.12, H2 = G.h * up * D2 * 1.06, cx = (G.w / 2 - r.left - r.width * (av ? 0.27 : 0.5)) * up * D2, cy = -(G.h / 2 - r.top - r.height / 2) * up * D2; AB.veu.scale.set(W2 / m.scale.x, H2 / m.scale.y, 1); AB.veu.position.set(cx / m.scale.x, cy / m.scale.y, -D * (D2 - 1)); }   // escurece só o fundo, atrás das letras
}
function abStageCam(dt) {
  if (AB.ttl && AB.id !== 'ab-hero' && AB.id !== 'hs-pic' && AB.id !== 'ab-adv') AB.ttl.visible = false;
  if (!AB.on || !AB.id) { if (AB.vo) { AB.vo = false; cam.clearViewOffset(); G.fol = null; } return false; }
  const r = $(AB.id).getBoundingClientRect(); if (r.width < 8 || r.height < 8) return AB.s > 0;
  const E = AB.end && AB.id === 'ab-pod', H = E ? 3.05 : AB.id === 'ab-adv' && UI.arW ? 2.5 : Vit.run ? 1.95 + Vit.z * 0.9 : 2.15, W = E ? 3.7 : Vit.run ? 1.7 + Vit.z * 5.6 : 2.1, s = Math.min(r.height / H, r.width / W), cx = r.left + r.width / 2, cy = r.top + r.height / 2, k = AB.s && !AB.still && AB.rw === G.w ? 1 - Math.exp(-dt * 8) : 1;
  AB.rw = G.w; AB.s += (s - AB.s) * k; AB.cx += (cx - AB.cx) * k; AB.cy += (cy - AB.cy) * k;
  const d = G.h / (AB.s * 2 * Math.tan(cam.fov * Math.PI / 360)), el = E ? 0.2 : Vit.run ? 0.23 + Vit.z * 0.24 : 0.23, az = AB.still ? 0 : Math.sin(G.time * 0.21) * 0.1, y = E ? H / 2 - 0.02 : (Vit.run ? 0 : AB_Y) - 0.14 + H / 2, sh = G.shake; G.shake *= Math.exp(-dt * 7); G.punch = 0; G.zoom = 0; G.fz = 1;
  let fl = 0; if (AB.phase === 'espera') fl = 1; else if (AB.phase === 'abre' && !AB.still) fl = 1 - smooth(clamp(AB.t / (AB.boom + 0.1), 0, 1));   /* a câmera chega voando por cima da arena */
  const az2 = az + fl * 1.15, el2 = el + fl * 0.42, d2 = d * (1 + fl * 0.9) + fl * 4; cam.position.set(Math.sin(az2) * Math.cos(el2) * d2 + rnd(sh * 0.4), y + Math.sin(el2) * d2 + rnd(sh * 0.4), Math.cos(az2) * Math.cos(el2) * d2); cam.lookAt(0, y, 0); AB.vo = true; cam.setViewOffset(G.w, G.h, G.w / 2 - AB.cx, G.h / 2 - AB.cy, G.w, G.h); ttlDraw(dt, d2);
  if (scene.fog) { scene.fog.near = d + 16; scene.fog.far = d + 120; } return true;
}
// abertura curta para quem volta (menos de 1 s até tudo estar no lugar); completa só na primeira visita
function abStart(first, still) { AB.still = !!still; AB.drop = !!first; AB.boom = first ? 2.3 : 1.15; AB.tl = 0; AB.bang = 0; AB.phase = still ? '' : 'abre'; AB.t = 0; AB.n0 = 0; if (still) { AB.s = 0; UI.abBang(); } }
function abSkip() { if (AB.phase === 'abre' && AB.t < AB.boom) AB.t = AB.boom; }

// ---------- bombas e itens reaproveitados (nada é criado nem destruído durante a partida) ----------
const BG = [];
const BR = [0.33, 0.33, 0.33, 0.34, 0.4, 0.42, 0.27, 0, 0.31, 0, 0.24, 0.3], BTIP = [];   /* 8 = Cometa, 10 = avião do Ás, 11 = Relâmpago: só muda o desenho, a regra é a mesma */
function bombSkin(b) { if (b.type !== 6) return b.type; const k = CHARS[(V.slots[b.o] || V.slots[0]).ch].k; return k === 1 ? 8 : k === 13 ? 10 : k === 18 ? 11 : 6; }   // raio do corpo e ponta do pavio de cada tipo
function bombGeo(ty) {
  if (BG[ty]) return BG[ty]; const b = new GB(), R = BR[ty], col = [0x12151f, 0x1b1e29, 0x7fd8ff, 0x1f6b42, 0x8a1f9e, 0xe8c21a, 0x23262f, 0, 0x0f8f84, 0, 0x4d5b3a, 0x1b1d3a][ty], cy = ty === 3 ? 0.16 : 0.36;
  const rope = (x, y, n = 4) => { let px = x, py = y, a = 0.15; for (let k = 0; k < n; k++) { const L = 0.065, nx = px + Math.sin(a) * L, ny = py + Math.cos(a) * L; b.add(new THREE.CylinderGeometry(0.022, 0.024, L * 1.15, 6), TM((px + nx) / 2, (py + ny) / 2, 0, 0, 0, -a), { c: k & 1 ? 0xd9b878 : 0xb08a52 }); px = nx; py = ny; a += 0.42; } BTIP[ty] = [px, py]; };
  if (ty === 3) {   // mina: disco baixo com pinos e luz verde
    b.add(new THREE.CylinderGeometry(0.27, 0.36, 0.17, 18), TM(0, 0.12, 0), { c: col, c2: 0x3ddc84 }); b.add(new THREE.CylinderGeometry(0.12, 0.15, 0.09, 12), TM(0, 0.25, 0), { c: 0xb7ffd2 }); b.add(new THREE.TorusGeometry(0.315, 0.03, 5, 20), TM(0, 0.12, 0, Math.PI / 2), { c: 0x0e2a1a });
    for (let k = 0; k < 6; k++) { const a = k * 1.047; b.add(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 6), TM(Math.cos(a) * 0.25, 0.24, Math.sin(a) * 0.25), { c: 0x0e2a1a }); } BTIP[ty] = [0, 0.32];
  } else if (ty === 5) {   // atômica: gorda, faixas de perigo e aletas
    b.add(new THREE.SphereGeometry(R, 20, 14), TM(0, cy + 0.04, 0, 0, 0, 0, 1, 1.02, 1), { c: col });
    for (let k = 0; k < 10; k++) b.add(new THREE.BoxGeometry(0.13, 0.17, 0.05), TM(Math.sin(k * 0.6283) * (R - 0.005), cy + 0.04, Math.cos(k * 0.6283) * (R - 0.005), 0, k * 0.6283, 0.45), { c: 0x15161a });
    for (const y of [-0.115, 0.115]) b.add(new THREE.TorusGeometry(R * 0.965, 0.02, 5, 24), TM(0, cy + 0.04 + y, 0, Math.PI / 2), { c: 0x15161a });
    for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.03, 0.2, 0.2), TM(Math.sin(k * 1.571) * 0.13, cy + R + 0.07, Math.cos(k * 1.571) * 0.13, 0, k * 1.571, 0), { c: 0x2a2d35 }); b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 12), TM(0, cy + R + 0.03, 0), { c: 0x3a3e48 }); BTIP[ty] = [0, cy + R + 0.2];
  } else if (ty === 10) {   // bombinha de avião: gota com faixa vermelha e quatro aletas, de bico para baixo
    b.add(new THREE.SphereGeometry(R, 16, 12), TM(0, cy - 0.04, 0, 0, 0, 0, 1, 1.35, 1), { c: col }); b.add(new THREE.CylinderGeometry(R * 1.0, R * 1.0, 0.07, 16, 1, true), TM(0, cy, 0), { c: 0xe23a24 }); b.add(new THREE.CylinderGeometry(R * 0.42, R * 0.7, 0.2, 10), TM(0, cy + 0.3, 0), { c: 0x6f8052 });
    for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.03, 0.2, 0.2), TM(Math.sin(k * 1.571) * 0.14, cy + 0.42, Math.cos(k * 1.571) * 0.14, 0, k * 1.571, 0), { c: 0xffd23d }); BTIP[ty] = [0, cy + 0.5];
  } else {
    b.add(new THREE.SphereGeometry(R, 20, 14), TM(0, cy, 0), { c: col });
    if (ty === 8) { for (const q of [-0.5, 0.5]) b.add(new THREE.TorusGeometry(R * 1.0, 0.03, 5, 22), TM(0, cy, 0, Math.PI / 2 + q), { c: 0xffd23d }); for (let k = 0; k < 5; k++) b.add(new THREE.SphereGeometry(0.05, 6, 5), TM(Math.sin(k * 1.257) * R, cy + 0.02, Math.cos(k * 1.257) * R), { c: 0xffffff }); }
    if (ty === 11) for (let k = 0; k < 6; k++) { const a = k * 1.047; b.add(new THREE.BoxGeometry(0.05, 0.2, 0.05), TM(Math.sin(a) * R * 0.97, cy + 0.08, Math.cos(a) * R * 0.97, 0, a, 0.55), { c: 0xffe14a }); b.add(new THREE.BoxGeometry(0.05, 0.2, 0.05), TM(Math.sin(a + 0.14) * R * 0.97, cy - 0.08, Math.cos(a + 0.14) * R * 0.97, 0, a, 0.55), { c: 0xffe14a }); } b.add(new THREE.CylinderGeometry(R * 0.34, R * 0.4, 0.1, 12), TM(0, cy + R + 0.01, 0), { c: 0x7b8294 }); b.add(new THREE.TorusGeometry(R * 0.35, 0.02, 5, 14), TM(0, cy + R + 0.06, 0, Math.PI / 2), { c: 0xaab2c4 });
    if (ty === 1) {   // remota: cinta vermelha, painel com botões e antena com luz
      b.add(new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.11, 20, 1, true), TM(0, cy, 0), { c: 0xe0262b }); b.add(new THREE.BoxGeometry(0.2, 0.16, 0.05), TM(0, cy + 0.02, R), { c: 0x3a4152 }); for (const x of [-0.05, 0.05]) b.add(new THREE.BoxGeometry(0.045, 0.045, 0.03), TM(x, cy + 0.03, R + 0.03), { c: x < 0 ? 0xffd23d : 0x4fe08a });
      b.add(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 5), TM(0, cy + R + 0.18, 0), { c: 0xc9d2e0 }); b.add(new THREE.SphereGeometry(0.045, 8, 6), TM(0, cy + R + 0.34, 0), { c: 0xff3a3a }); BTIP[ty] = [0, cy + R + 0.34];
    } else {
      if (ty === 6) { b.add(new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.08, 18, 1, true), TM(0, cy, 0), { c: 0xff8a1f }); for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.03, 0.13, 0.13), TM(Math.sin(k * 1.571 + 0.785) * 0.12, cy + R + 0.02, Math.cos(k * 1.571 + 0.785) * 0.12, 0, k * 1.571 + 0.785, 0), { c: 0xff8a1f }); }
      if (ty === 4) b.add(new THREE.TorusGeometry(R, 0.035, 5, 22), TM(0, cy, 0, Math.PI / 2), { c: 0xffd23d });
      rope(0, cy + R + 0.05, ty === 6 ? 3 : 4);
    }
  }
  return BG[ty] = b.build({ uv: false });
}
const BSPK = [[6, 3.5, 1], [6, 0.3, 0.3], [1, 4, 6], [1, 5, 2], [6, 1, 5], [3, 7, 0.5], [6, 3.5, 1], [6, 3.5, 1], [1, 5, 4.5], [6, 3.5, 1], [6, 2.4, 0.8], [6, 5, 0.6]];
function bombGet(ty) {
  if (!G.bombPool) G.bombPool = Array.from({ length: 12 }, () => []);
  let o = G.bombPool[ty].pop();
  if (!o) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ty === 5 ? 0.3 : 0.2, metalness: 0.3, emissive: [0, 0, 0x1a6a9a, 0x0d3a20, 0x4a0f5a, 0, 0, 0, 0, 0, 0, 0][ty] }); if (ty === 3) { mat.transparent = true; mat.opacity = 0.62; } const g = new THREE.Mesh(bombGeo(ty), mat); scene.add(g); G.warm.push(g); o = { g, mat, ty }; }
  o.g.visible = true; o.sq = 1; o.fl = false; o.mv = false; o.ph = 0; o.ld = 9; o.lvx = o.lvy = o.sp = 0; o.bx = o.by = null; o.fz = 0; return o;
}
function bombFree(o) { if (o.hen) { o.g.visible = false; G.henPool.push(o); return; } if (o.ch) { charFree(o.ch); return; } o.g.visible = false; G.bombPool[o.ty].push(o); }
// galinha-bomba: uma galinha gorda e desesperada, de olho arregalado, com o pavio aceso no rabo
function henGet() {
  if (!G.henPool) G.henPool = []; let o = G.henPool.pop(); if (o) { o.g.visible = true; o.sq = 1; o.fl = false; o.mv = false; o.lx = o.ly = null; return o; }
  const g = new THREE.Group(), M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: e || 0 }), add = (geo, mat, x, y, z, sx, sy, sz, par) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); (par || g).add(m); return m; };
  const W = M(0xfdfaf2), R = M(0xe0262b), Y = M(0xff9a1f), K = M(0x15161c), E = M(0xffffff);
  const body = new THREE.Group(); g.add(body); add(GEO.sph, W, 0, 0.42, 0, 0.3, 0.27, 0.36, body); add(GEO.sph, W, 0, 0.56, -0.3, 0.13, 0.2, 0.1, body).rotation.x = -0.6;
  const head = new THREE.Group(); head.position.set(0, 0.74, 0.22); body.add(head); add(GEO.sph, W, 0, 0, 0, 0.17, 0.18, 0.17, head);
  for (let k = 0; k < 3; k++) add(GEO.sph, R, 0, 0.19 - Math.abs(k - 1) * 0.03, 0.07 - k * 0.07, 0.045, 0.075, 0.055, head);
  add(GEO.sph, R, 0, -0.14, 0.15, 0.04, 0.07, 0.04, head); const bk = add(new THREE.ConeGeometry(0.06, 0.16, 6), Y, 0, -0.03, 0.2, 1, 1, 1, head); bk.rotation.x = Math.PI / 2;
  const eyes = []; for (const sx of [-1, 1]) { add(GEO.sph, E, sx * 0.085, 0.05, 0.12, 0.075, 0.085, 0.06, head); eyes.push(add(GEO.sph, K, sx * 0.09, 0.05, 0.17, 0.03, 0.03, 0.02, head)); }
  const wings = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.27, 0.48, 0); body.add(p); add(GEO.sph, W, sx * 0.07, 0, -0.02, 0.05, 0.15, 0.2, p); return p; });
  const legs = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.11, 0.2, 0); g.add(p); add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 5), Y, 0, -0.1, 0, 1, 1, 1, p); add(GEO.sph, Y, 0, -0.2, 0.05, 0.06, 0.02, 0.09, p); return p; });
  const spark = add(GEO.sph, new THREE.MeshBasicMaterial({ color: 0xffe14a }), 0, 0.78, -0.4, 0.06, 0.06, 0.06, body);
  g.traverse(q => { if (q.isMesh) q.castShadow = false; }); body.scale.setScalar(0.72); body.position.y = 0.06; legs.forEach(p => p.scale.set(0.8, 1, 0.8)); scene.add(g);
  return { g, hen: true, ty: 9, mat: null, sq: 1, fl: false, mv: false, body, head, eyes, wings, legs, spark };
}
function henAnim(o, b, t, dt) {
  const mx = b.x - (o.lx == null ? b.x : o.lx), my = b.y - (o.ly == null ? b.y : o.ly); if (Math.abs(mx) + Math.abs(my) > 0.002) { const a = Math.atan2(mx, my); let d = a - o.g.rotation.y; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; o.g.rotation.y += d * (1 - Math.exp(-dt * 16)); o.g.rotation.z = clamp(-d * 0.5, -0.4, 0.4); } else o.g.rotation.z *= Math.exp(-dt * 8); o.lx = b.x; o.ly = b.y; o.g.rotation.x = 0;
  const panic = b.fuse < 1 ? 1 : 0, w = t * (22 + panic * 14);
  o.legs[0].rotation.x = Math.sin(w) * 1.1; o.legs[1].rotation.x = -Math.sin(w) * 1.1; o.body.position.y = Math.abs(Math.sin(w)) * 0.07; o.body.rotation.z = Math.sin(w * 0.5) * 0.2; o.body.rotation.x = 0.16 + panic * 0.14 + Math.sin(w) * 0.05; { const q = 1 + Math.cos(w * 2) * 0.09; o.body.scale.set(0.72 / Math.sqrt(q), 0.72 * q, 0.72 / Math.sqrt(q)); }
  o.wings[0].rotation.z = -0.3 - Math.abs(Math.sin(w * 0.9)) * (0.9 + panic * 0.5); o.wings[1].rotation.z = 0.3 + Math.abs(Math.sin(w * 0.9)) * (0.9 + panic * 0.5);
  o.head.rotation.x = Math.sin(w * 0.5) * 0.35 - 0.1; o.head.position.z = 0.24 + Math.sin(w) * 0.09; o.head.position.y = 0.76 + panic * 0.1 + Math.cos(w) * 0.04; o.head.rotation.z = Math.sin(w * 0.5) * 0.22; o.head.rotation.y = Math.sin(t * 5) * 0.3; const es = 1 + panic * 0.7 + Math.sin(t * 9) * 0.1; for (const e of o.eyes) e.scale.set(0.03 * es, 0.03 * es, 0.02);
  o.spark.scale.setScalar(0.05 + Math.abs(Math.sin(t * 31)) * 0.05); o.g.scale.setScalar(Math.min(1, (t - o.born) * 8) * (1.25 + panic * Math.sin(t * 40) * 0.08));
  if (fxRate(dt, 11 + panic * 9)) pSpawn(1, wx(o.x) + rnd(0.2), 0.45, wz(o.y) + rnd(0.2), rnd(1.2), 0.9 + Math.random() * 0.8, rnd(1.2), 0.75, 0.08, 0.07, [1, 0.99, 0.94, 0.95]);   // penas voando
  if (t > (o.clk || 0)) { o.clk = t + 0.28 + Math.random() * 0.2; Au.play('cluck', clamp(1.1 - distToMe(o.x, o.y) * 0.08, 0.25, 1) * (panic ? 1 : 0.7)); }
}
function cloneGet(b) { const sl = V.slots[b.o] || V.slots[0], c = buildChar(sl.ch, b.o); if (c.ring) c.ring.visible = false; if (c.tag) c.tag.visible = false; scene.add(c.g); if (c.mixer) setAnim(c, 'Running_A', 0); return { g: c.g, ch: c, ty: 7, mat: null, sq: 1, fl: false, mv: false }; }   // clone-bomba: um boneco igual ao dono, correndo
function puGet(ty) {
  if (!G.puMats) { G.puPool = []; G.puMats = PU_BG.map((_, i) => { const tx = ctex(iconCanvas(i, 128, true)); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 }); }); }
  let m = G.puPool.pop(); if (!m) { m = new THREE.Mesh(GEO.pu, G.puMats[ty]); m.rotation.order = 'YXZ'; scene.add(m); G.warm.push(m); } m.material = G.puMats[ty]; m.visible = true; return m;
}
function puFree(m) { m.visible = false; G.puPool.push(m); }

// ---------- efeitos próprios de cada poder ----------
// luz da remota: pisca depressa quando há alguém no alcance do fogo
function bombNear(o, b, dt) { if ((o.nt = (o.nt || 0) - dt) > 0) return; o.nt = 0.12; o.nr = 0; if (V.ph !== 'play') return; const L = blastCells(Math.round(b.x), Math.round(b.y), b.pk ? b.pk >> 4 : b.range, b.pk ? !!(b.pk & 8) : b.pierce, false); for (const s of V.slots) if (s.k !== '-' && s.al && s.i !== b.o && teamOf(s.i) !== teamOf(b.o)) { const x = Math.round(s.x), y = Math.round(s.y); if (L.some(c => c[0] === x && c[1] === y)) { o.nr = 1; return; } } }
function bombTrail(o, b, X, y, Z, t, dt) {
  const sl = b.sl >= 0 ? b.sl : b.pk ? (b.pk & 7) - 1 : -1;   /* convidado: o sentido vem empacotado do anfitrião */
  if (o.ty === 8 && b.fly) {   // cauda de cometa
    qA(X, y + 0.4, Z, 1.5, 0.3, 1.2, 1.1, 0.8, t * 5, 0, 1); for (let k = fxRate(dt, 90); k > 0; k--) pSpawn(0, X + rnd(0.18), y + 0.4 + rnd(0.18), Z + rnd(0.18), rnd(0.4), rnd(0.3), rnd(0.4), 0.55 + Math.random() * 0.25, 0.16, 0.01, k & 1 ? [0.6, 4.4, 3.8] : [5, 4, 1]);
  } else if (o.ty === 11 && sl >= 0 && !b.fly) {   // elétrica: raios em volta, rastro e o caminho até a próxima batida
    qA(X, 0.36, Z, 1.2 + 0.2 * Math.sin(t * 40), 1.4, 1.1, 0.2, 0.7, t * 9, 7, 1); for (let k = fxRate(dt, 46); k > 0; k--) pSpawn(0, X + rnd(0.3), 0.25 + Math.random() * 0.45, Z + rnd(0.3), rnd(1.6), 0.6 + Math.random(), rnd(1.6), 0.3, 0.07, 0.01, k & 1 ? [6, 5, 0.8] : [2, 4, 6]);
    let x = Math.round(b.x), z = Math.round(b.y); for (let k = 1; k < 12; k++) { x += DX[sl]; z += DY[sl]; if (solidCell(x, z)) { const px = wx(x - DX[sl] * 0.55), pz = wz(z - DY[sl] * 0.55); qA(px, 0.4, pz, 0.7 + 0.15 * Math.sin(t * 20), 1, 0.8, 0.15, 0.6, t * 6, 7, 1); break; } const w = 0.35 + 0.65 * Math.max(0, Math.sin(t * 14 - k * 1.1)); qA(wx(x), 0.04, wz(z), 0.5, 1, 0.82, 0.1, 0.55 * w, [0, -Math.PI / 2, Math.PI, Math.PI / 2][sl], 3, 0); }
  }
}
// aviãozinho do Ás: passa voando por cima e leva a fumaça
function planeGet() {
  if (G.plane) return G.plane; const b = new GB(), F = Math.PI / 2; b.add(new THREE.CylinderGeometry(0.2, 0.09, 1.15, 10), TM(0, 0, 0, F), { c: 0xb5762f }); b.add(new THREE.SphereGeometry(0.21, 10, 8), TM(0, 0, 0.58), { c: 0x3f2614 }); b.add(new THREE.BoxGeometry(1.9, 0.05, 0.42), TM(0, 0.2, 0.18), { c: 0xf0d9ac }); b.add(new THREE.BoxGeometry(1.7, 0.05, 0.38), TM(0, -0.14, 0.18), { c: 0xd9281e }); b.add(new THREE.BoxGeometry(0.7, 0.04, 0.24), TM(0, 0.04, -0.52), { c: 0xf0d9ac }); b.add(new THREE.BoxGeometry(0.04, 0.32, 0.26), TM(0, 0.18, -0.52), { c: 0xd9281e });
  for (const x of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 5), TM(x, 0.03, 0.18), { c: 0x3f2614 }); b.add(new THREE.SphereGeometry(0.11, 8, 6), TM(0, 0.24, -0.08), { c: 0x6b4522 });
  const g = new THREE.Mesh(b.build({ uv: false }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })), h = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.03), new THREE.MeshStandardMaterial({ color: 0x2a1a0c })); h.position.z = 0.8; g.add(h); g.visible = false; g.castShadow = false; scene.add(g); return G.plane = { g, h, t: 9, x: 0, y: 0, d: 0 };
}
function planeTick(dt) {
  const p = G.plane; if (!p || p.t > 1.25) { if (p) p.g.visible = false; return; } p.t += dt; const u = p.t / 1.25, k = -3.5 + u * 11, X = wx(p.x) + DX[p.d] * k, Z = wz(p.y) + DY[p.d] * k, y = 2.5 + Math.pow(u * 2 - 1, 2) * 1.1; p.g.visible = u < 1; p.g.position.set(X, y, Z); p.g.rotation.set(0, [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d], 0.22 * Math.sin(u * 7), 'YXZ'); p.h.rotation.z += dt * 42; qN(X, 0.03, Z, 1.5, 0, 0, 0, 0.4, 0, 0, 0); if (fxRate(dt, 34)) pSpawn(1, X - DX[p.d] * 0.7, y + 0.05, Z - DY[p.d] * 0.7, rnd(0.2), 0.1, rnd(0.2), 0.8, 0.12, 0.34, 0.9);
}
// Camaleoa: a pele troca de cor enquanto planta a mina
function heroTint(c, u) {
  if (!c.root) return; if (u <= 0) { if (c.tin) { c.tin = 0; c.root.traverse(o => { if (o.isMesh && o.userData.mtc) { o.material = o.userData.mtc; o.userData.mtc = null; } }); } return; } if (c.soot) return;
  if (!c.tin) { c.tin = 1; c.root.traverse(o => { if (!o.isMesh || o.userData.mt0) return; const k = 'cam' + o.material.uuid; let m = HMAT.get(k); if (!m) { m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; HMAT.set(k, m); } o.userData.mtc = o.material; o.material = m; }); }
  const w = Math.min(1, u * 3); c.root.traverse(o => { if (o.isMesh && o.userData.mtc) { o.material.color.setHSL((u * 1.7) % 1, 0.95, 0.5).lerp(_c2.copy(o.userData.mtc.color), 1 - w); if (o.material.emissive) o.material.emissive.setHSL((u * 1.7) % 1, 1, 0.16 * w); } });
}
function heroFx(c, s, i, me, p, t, dt) {
  const k = CHARS[s.ch].k, X = wx(c.x), Z = wz(c.y), on = c.pD > 0, T = c.pT || 0, d = p.d & 3, fst = on && c.pF !== c.pD; if (on) c.pF = c.pD; else c.pF = 0;
  if (k === 12 && on) {   // Prisma: o capacete carrega, junta luz e estoura
    if (T < 1.08) { const u = T / 1.08; qA(X + DX[d] * 0.3, 1.02, Z + DY[d] * 0.3 + 0.1, 0.4 + u * 1.7 + 0.12 * Math.sin(t * 50), 1.6, 0.4, 1.4, 0.35 + 0.6 * u, t * 7, 0, 1); qA(X + DX[d] * 0.3, 1.02, Z + DY[d] * 0.3 + 0.1, 0.25 + u * 0.7, 2, 1.8, 2, u, -t * 5, 7, 1); for (let q = fxRate(dt, 40); q > 0; q--) { const a = Math.random() * 6.283, r = 0.9; pSpawn(0, X + Math.cos(a) * r, 1 + Math.sin(a) * r * 0.8, Z + 0.1, -Math.cos(a) * r * 3, -Math.sin(a) * r * 2.4, 0, 0.3, 0.07, 0.02, CP.pink); } }
    else if (!c.pZ) { c.pZ = 1; fxRing(X, Z, 2.6, 4, 1, 0.5, 1); for (let q = fxN(8); q > 0; q--) pSpawn(1, X - DX[d] * 0.3, 0.12, Z - DY[d] * 0.3, -DX[d] * 2 + rnd(1), 0.4, -DY[d] * 2 + rnd(1), 0.5, 0.16, 0.35, 0.8); }
  } else c.pZ = 0;
  if (k === 13 && fst && !G.replay) { const a = planeGet(); a.t = 0; a.x = c.x; a.y = c.y; a.d = d; fxSnd('whoosh', c.x, c.y, 0.8); }
  if (k === 15 && fst) { fxRing(X, Z, 2, 3.4, 0.2, 0.9, 1); for (let q = fxN(18); q > 0; q--) pSpawn(0, X + rnd(0.3), 0.2 + Math.random() * 1.1, Z + rnd(0.3), -DX[d] * (2 + Math.random() * 3) + rnd(0.4), rnd(0.3), -DY[d] * (2 + Math.random() * 3) + rnd(0.4), 0.45, 0.1, 0.01, q & 1 ? [0.4, 3.4, 5] : [4, 4.6, 5]); }
  if (k === 20 && fst) for (let q = fxN(12); q > 0; q--) pSpawn(1, X + rnd(0.3), 1.4, Z + rnd(0.3), rnd(1.6), 1.6 + Math.random(), rnd(1.6), 0.9, 0.09, 0.05, 1);
  if (k === 8) { heroTint(c, on ? clamp(1 - T / 0.8, 0, 1) : 0); }
  if (k === 6 && i === me && s.cd <= 0.05 && V.ph === 'play' && !G.replay) { const q = blinkTarget(clamp(Math.round(c.x), 0, GW - 1), clamp(Math.round(c.y), 0, GH - 1), d); if (q) { const a = wx(q[0]), b = wz(q[1]), v = 0.75 + 0.25 * Math.sin(t * 6); qN(a, 0.034, b, 1.02, 0.8, 0.02, 0.3, 0.75 * v, 0, 1, 0); qN(a, 0.035, b, 0.5, 0.8, 0.02, 0.3, 0.6 * v, 0, 0, 0); qA(a, 0.04, b, 0.42, 1, 0.45, 0.75, 0.6 * v, t * 1.5, 7, 0); } }   // onde vai cair: só quem joga com ele vê
}
// ---------- sincronização com o estado ----------
// ---------- gancho: corda que dispara ate a parede, finca e puxa o heroi ----------
function hookStart(i, c, t) {
  const p = rpos(i), s = V.slots[i], g = p.gl || s._gl, cx = Math.round(p.x), cy = Math.round(p.y), tg = g ? [g.x, g.y] : hookTarget(cx, cy, p.d & 3); if (!tg) return;
  let ux = Math.sign(tg[0] - p.x), uy = Math.sign(tg[1] - p.y); if (Math.abs(tg[0] - p.x) < 0.3) ux = 0; if (Math.abs(tg[1] - p.y) < 0.3) uy = 0; if (!ux && !uy) { ux = DX[p.d & 3]; uy = DY[p.d & 3]; }
  if (!G.hk) { G.hk = []; G.hkRopeGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6); G.hkRopeGeo.rotateX(Math.PI / 2); G.hkRopeMat = new THREE.MeshBasicMaterial({ color: 0xd8c08a }); G.hkHeadGeo = new THREE.ConeGeometry(0.15, 0.36, 4); G.hkHeadGeo.rotateX(Math.PI / 2); G.hkHeadMat = new THREE.MeshStandardMaterial({ color: 0xc9d2e0, metalness: 0.8, roughness: 0.3, emissive: 0x30343c }); }
  let h = G.hk[i]; if (!h) { h = G.hk[i] = { rope: new THREE.Mesh(G.hkRopeGeo, G.hkRopeMat), head: new THREE.Mesh(G.hkHeadGeo, G.hkHeadMat) }; scene.add(h.rope); scene.add(h.head); }
  h.on = true; h.t0 = t; h.tx = tg[0]; h.ty = tg[1]; h.ax = wx(tg[0] + ux * 0.5); h.az = wz(tg[1] + uy * 0.5); h.hit = false;
  Au.play('hook', clamp(1.1 - distToMe(p.x, p.y) * 0.07, 0.35, 1));
}
function hookDraw(i, c, s, t) {
  const h = G.hk && G.hk[i]; if (!h) return; const age = t - h.t0;
  if (h.on && (!s.al || age > 1.8 || (age > 0.25 && Math.abs(c.x - h.tx) + Math.abs(c.y - h.ty) < 0.2))) h.on = false;
  h.rope.visible = h.head.visible = h.on; if (!h.on) return;
  const hx = wx(c.x), hz = wz(c.y), hy = 0.8, k = Math.min(1, age / 0.16), ex = hx + (h.ax - hx) * k, ez = hz + (h.az - hz) * k, len = Math.max(0.05, Math.hypot(ex - hx, ez - hz));
  h.rope.position.set((hx + ex) / 2, hy, (hz + ez) / 2); h.rope.scale.set(1, 1, len); h.rope.lookAt(ex, hy, ez);
  h.head.position.set(ex, hy, ez); h.head.lookAt(ex + (ex - hx), hy, ez + (ez - hz));
  if (k >= 1 && !h.hit) { h.hit = true; fxBurst(h.ax, h.az, CP.stun, 8); fxShake(0.12); }   // fincou na parede
  if (k >= 1 && fxRate(1 / 60, 30)) pSpawn(0, hx, 0.3, hz, rnd(0.8), 0.6, rnd(0.8), 0.3, 0.06, 0.02, CP.dash);   // rastro enquanto e puxado
}
// carro da Cidade a noite: passa pela rua de tempos em tempos (posicao deduzida do relogio da rodada)
function carBuild() {
  const g = new THREE.Group(), M = c => new THREE.MeshBasicMaterial({ color: c }), vm = G.hazMat = G.hazMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), vr = G.hazMatR = G.hazMatR || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const mk = () => { const q = new THREE.Group(); g.add(q); q.add2 = (geo, c, x, y, z, rx = 0, rz = 0, ry = 0) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); q.add(m); return m; }; return q; };
  const wheel = (q, x, z, r = 0.2, w = 0.16) => { q.add2(new THREE.CylinderGeometry(r, r, w, 16), 0x16181e, x, r, z, Math.PI / 2); q.add2(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10), 0xd6dae2, x, r, z, Math.PI / 2); };
  // CARRO: cupe esportivo (frente em +x), com faixas claras para ser visto de cima
  const c = mk(), red = 0xe0202a; c.add2(cenCarBody(), red, 0, 0, 0); c.add2(cenCarGlass(), 0x16263a, 0, 0, 0); c.add2(new RoundedBoxGeometry(0.62, 0.06, 0.68, 2, 0.03), red, -0.16, 0.91, 0);
  for (const z of [-0.13, 0.13]) { c.add2(new THREE.BoxGeometry(0.62, 0.02, 0.12), 0xf6f2e8, -0.16, 0.945, z); c.add2(new THREE.BoxGeometry(0.42, 0.02, 0.12), 0xf6f2e8, 0.76, 0.575, z, 0, -0.1); c.add2(new THREE.BoxGeometry(0.3, 0.02, 0.12), 0xf6f2e8, -0.92, 0.615, z); }
  c.add2(new THREE.BoxGeometry(0.02, 0.2, 0.62), 0x86b4dc, 0.31, 0.72, 0, 0, 0.62); for (const z of [-0.43, 0.43]) c.add2(new THREE.BoxGeometry(0.2, 0.05, 0.12), red, 0.3, 0.62, z);
  c.add2(new THREE.BoxGeometry(0.1, 0.03, 0.86), 0x1a1c22, -1.0, 0.72, 0); for (const z of [-0.3, 0.3]) c.add2(new THREE.BoxGeometry(0.05, 0.13, 0.05), 0x1a1c22, -0.98, 0.66, z);   // aerofolio
  c.add2(new THREE.BoxGeometry(0.06, 0.1, 0.9), 0x1a1c22, 1.06, 0.26, 0); c.add2(new THREE.BoxGeometry(0.06, 0.1, 0.9), 0x1a1c22, -1.06, 0.28, 0);
  for (const z of [-0.34, 0.34]) { c.add2(new THREE.BoxGeometry(0.1, 0.07, 0.2), 0xfff6d2, 1.02, 0.44, z); c.add2(new THREE.BoxGeometry(0.06, 0.08, 0.24), 0xff2020, -1.06, 0.46, z); } for (const x of [-0.7, 0.7]) for (const z of [-0.43, 0.43]) wheel(c, x, z);
  // CAMINHAO: cabine com defletor + bau de costelas com teto riscado
  const k = mk(), cab = 0x2a78e0; k.add2(new RoundedBoxGeometry(1.0, 1.02, 1.02, 3, 0.12), cab, 0.2, 0.9, 0); k.add2(cenProfile([[-0.32, 1.38], [0.42, 1.38], [0.2, 1.62, -0.32, 1.74]], 0.86, 0.05), 0x4a98f8, 0, 0, 0);
  k.add2(new THREE.BoxGeometry(0.04, 0.4, 0.86), 0x16263a, 0.71, 1.12, 0); k.add2(new THREE.BoxGeometry(0.02, 0.34, 0.3), 0x86b4dc, 0.735, 1.13, 0.2); for (const z of [-0.515, 0.515]) k.add2(new THREE.BoxGeometry(0.45, 0.36, 0.03), 0x16263a, 0.38, 1.12, z);
  k.add2(new THREE.BoxGeometry(0.05, 0.34, 0.8), 0xd6dae2, 0.72, 0.66, 0); for (let i = 0; i < 4; i++) k.add2(new THREE.BoxGeometry(0.06, 0.03, 0.74), 0x2a2e38, 0.73, 0.55 + i * 0.075, 0); k.add2(new THREE.BoxGeometry(0.14, 0.16, 1.08), 0xe2e6ee, 0.72, 0.4, 0);
  for (const z of [-0.36, 0.36]) { k.add2(new THREE.BoxGeometry(0.06, 0.12, 0.2), 0xfff6d2, 0.77, 0.56, z); k.add2(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), 0xe2e6ee, -0.38, 1.48, z * 1.3); k.add2(new THREE.BoxGeometry(0.06, 0.2, 0.12), 0x1a1c22, 0.62, 1.2, z * 1.72); k.add2(new THREE.BoxGeometry(0.05, 0.12, 0.22), 0xff2020, -3.42, 0.6, z); } for (const z of [-0.3, -0.1, 0.1, 0.3]) k.add2(new THREE.BoxGeometry(0.07, 0.05, 0.09), 0xffb830, 0.44, 1.44, z);
  k.add2(new THREE.BoxGeometry(3.3, 0.14, 0.6), 0x1f222a, -1.5, 0.42, 0); k.add2(new THREE.BoxGeometry(3.0, 1.2, 1.04), 0xf0f2f6, -1.9, 1.12, 0); k.add2(new THREE.BoxGeometry(3.02, 0.24, 1.06), 0xe0402e, -1.9, 0.98, 0); for (const z of [-0.28, 0.28]) k.add2(new THREE.BoxGeometry(2.96, 0.02, 0.14), 0xe0402e, -1.9, 1.73, z);
  for (let i = 0; i < 9; i++) k.add2(new THREE.BoxGeometry(0.05, 1.2, 1.08), 0xb4bac6, -3.32 + i * 0.355, 1.125, 0); for (const y of [0.52, 1.7]) for (const z of [-0.52, 0.52]) k.add2(new THREE.BoxGeometry(3.06, 0.06, 0.06), 0x8a92a2, -1.9, y, z); for (const x of [0.3, -2.45, -3.0]) for (const z of [-0.44, 0.44]) wheel(k, x, z, 0.27, 0.2);
  // BOIADA (Deserto): cinco bois de cupim, chifrudos e de olho arregalado; tudo cabe na fileira da trilha
  const hd = mk(), oxen = [], legI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.05, 0.42, 7), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 20); legI.geometry.translate(0, -0.2, 0); legI.frustumCulled = false; hd.add(legI);
  [[0, 0.04, 0x9a6238, 0xe8d8bc], [-0.68, -0.17, 0xf6efe0, 0x4a3426], [-1.22, 0.17, 0x6a4428, 0xe8d8bc], [-1.86, -0.12, 0xc88e54, 0xf6efe0], [-2.5, 0.12, 0xf0e6d4, 0x7a4c2c]].forEach(([ox, oz, col, c2], n) => {
    const o = new THREE.Group(), h = new THREE.Group(); o.position.set(ox, 0, oz); hd.add(o); o.add(h); h.position.set(0.42, 0.72, 0); const A = (p, geo, cl, x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, M(cl)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.set(sx, sy, sz); p.add(m); };
    A(o, new THREE.CapsuleGeometry(0.24, 0.46, 4, 12), col, 0, 0.6, 0, 0, Math.PI / 2, 1.05, 1, 0.98); A(o, new THREE.SphereGeometry(0.17, 10, 8), col, 0.2, 0.84, 0, 0, 0, 1.1, 0.8, 0.8); for (const q of [[-0.2, 0.79, 0.1, 0.12], [-0.3, 0.7, -0.16, 0.1]]) A(o, new THREE.SphereGeometry(q[3], 9, 7), c2, q[0], q[1], q[2], 0, 0, 1.2, 0.45, 0.8);
    A(o, new THREE.CylinderGeometry(0.018, 0.026, 0.42, 5), col, -0.52, 0.66, 0, 0, -0.7); A(o, new THREE.SphereGeometry(0.06, 7, 6), 0x2a1a12, -0.67, 0.5, 0);
    A(h, new RoundedBoxGeometry(0.34, 0.3, 0.32, 2, 0.12), col, 0.14, 0, 0); A(h, new RoundedBoxGeometry(0.17, 0.19, 0.27, 2, 0.07), 0xf0b8a8, 0.32, -0.06, 0); for (const s of [-1, 1]) { A(h, new THREE.ConeGeometry(0.05, 0.3, 7), 0xfaf4e0, 0.1, 0.2, s * 0.25, s * 0.95); A(h, new THREE.SphereGeometry(0.075, 8, 6), col, 0.03, 0.05, s * 0.23, 0, 0, 0.7, 0.5, 1.4); A(h, new THREE.SphereGeometry(0.068, 9, 7), 0xffffff, 0.27, 0.1, s * 0.1); A(h, new THREE.SphereGeometry(0.032, 7, 6), 0x111111, 0.33, 0.11, s * 0.1); A(h, new THREE.SphereGeometry(0.022, 6, 5), 0x5a2a28, 0.405, -0.04, s * 0.06); }
    bakeGroup(h, vr); bakeGroup(o, vr); o.traverse(q => { if (q.isMesh) q.geometry.userData.own = 1; }); oxen.push({ o, head: h, ox, oz, ph: n * 1.9 }); for (let i = 0; i < 4; i++) legI.setColorAt(n * 4 + i, P.C.setHex(col).multiplyScalar(0.55));
  });
  bakeGroup(c, vm); bakeGroup(k, vm); g.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.userData = { c, k, hd, oxen, legI }; scene.add(g); return g;
}
// EMPILHADEIRA, BUGUE, BOLA GIGANTE e CARRINHO DE COMPRAS: todos feitos olhando para +x; laneDraw vira quem vem da direita
function laneBuild(m, li) {
  const g = new THREE.Group(), U = g.userData = { w: [] }, B = new THREE.Group(); g.add(B); U.b = B; const vm = G.hazMat = G.hazMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), vr = G.hazMatR = G.hazMatR || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const A = (p, geo, c, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c })); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; }, bx = (c, w, h, d, x, y, z, rx, ry, rz) => A(B, new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz), rb = (c, w, h, d, x, y, z, q = 0.05, rz = 0) => A(B, new RoundedBoxGeometry(w, h, d, 2, q), c, x, y, z, 0, 0, rz);
  const rod = (c, a, b, q = 0.03) => { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), o = A(B, new THREE.CylinderGeometry(q, q, v.length(), 7), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); };
  const wheel = (x, z, r, w, hub) => { const q = new THREE.Group(); q.position.set(x, r, z); g.add(q); A(q, new THREE.CylinderGeometry(r, r, w, 18), 0x17181c, 0, 0, 0, Math.PI / 2); A(q, new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.03, 12), hub, 0, 0, 0, Math.PI / 2); for (let k = 0; k < 3; k++) A(q, new THREE.BoxGeometry(r * 1.0, r * 0.16, w + 0.045), 0x3a3f48, 0, 0, 0, 0, 0, k * Math.PI / 3); if (r > 0.18) for (let k = 0; k < 8; k++) A(q, new THREE.BoxGeometry(0.05, 0.05, w), 0x2a2c32, Math.cos(k * 0.785) * r, Math.sin(k * 0.785) * r, 0, 0, 0, k * 0.785); bakeGroup(q, vr); U.w.push([q, r]); };
  if (m === 0) {   // empilhadeira: chassi amarelo, gaiola, contrapeso, mastro, garfos com palete de caixas e operador de capacete
    rb(0xf2b81c, 0.98, 0.34, 0.7, -0.22, 0.42, 0, 0.07); rb(0x2c2f36, 0.34, 0.46, 0.72, -0.66, 0.46, 0, 0.08); for (const z of [-0.2, 0, 0.2]) bx(0x14161a, 0.02, 0.18, 0.1, -0.84, 0.5, z); bx(0x1b1d22, 0.94, 0.06, 0.74, -0.2, 0.25, 0); for (const z of [-0.352, 0.352]) for (let k = 0; k < 4; k++) bx(k & 1 ? 0x1b1d22 : 0xffdc4a, 0.1, 0.09, 0.012, -0.38 + k * 0.1, 0.36, z, 0, 0, 0.5);
    for (const z of [-0.3, 0.3]) { rod(0x23262c, [-0.52, 0.6, z], [-0.46, 1.38, z]); rod(0x23262c, [0.2, 0.56, z], [0.08, 1.38, z]); } rb(0xf2b81c, 0.72, 0.06, 0.74, -0.19, 1.4, 0, 0.02); for (const x of [-0.4, -0.19, 0.02]) bx(0x1b1d22, 0.05, 0.02, 0.7, x, 1.44, 0);
    rb(0x23262c, 0.28, 0.1, 0.36, -0.3, 0.62, 0); rb(0x23262c, 0.09, 0.34, 0.36, -0.46, 0.78, 0, 0.04); A(B, new THREE.TorusGeometry(0.11, 0.022, 6, 14), 0x14161a, 0.06, 0.84, 0, 0, Math.PI / 2, 0.4);
    rb(0xff7a1a, 0.24, 0.32, 0.3, -0.28, 0.82, 0, 0.09); bx(0xf4f6c0, 0.25, 0.05, 0.31, -0.28, 0.84, 0); A(B, new THREE.SphereGeometry(0.12, 12, 9), 0xc98a5a, -0.27, 1.08, 0); A(B, new THREE.SphereGeometry(0.135, 12, 6, 0, 6.3, 0, 1.6), 0xffffff, -0.27, 1.11, 0); bx(0xffffff, 0.12, 0.02, 0.18, -0.13, 1.12, 0); for (const z of [-0.17, 0.17]) rod(0xff7a1a, [-0.24, 0.9, z], [0.04, 0.84, z * 0.5], 0.045);
    for (const z of [-0.24, 0.24]) { bx(0x4a5160, 0.07, 1.25, 0.07, 0.36, 0.78, z); bx(0x9aa4b0, 0.6, 0.035, 0.1, 0.72, 0.2, z); } for (const y of [0.5, 1.0, 1.38]) bx(0x4a5160, 0.06, 0.06, 0.5, 0.36, y, 0);
    for (const z of [-0.26, 0, 0.26]) bx(0xb88a50, 0.62, 0.05, 0.12, 0.74, 0.29, z); bx(0xd0a066, 0.64, 0.03, 0.68, 0.74, 0.33, 0); for (const q of [[0.58, -0.17, 0xd8a868], [0.58, 0.17, 0xcf9c58], [0.9, -0.17, 0xcf9c58], [0.9, 0.17, 0xe0b478]]) { rb(q[2], 0.29, 0.28, 0.31, q[0], 0.49, q[1], 0.02); bx(0xf0e2c0, 0.292, 0.284, 0.05, q[0], 0.49, q[1]); } rb(0xd8a868, 0.32, 0.26, 0.34, 0.72, 0.77, 0.04, 0.02); bx(0xe2382c, 0.324, 0.05, 0.344, 0.72, 0.8, 0.04);
    A(B, new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), 0xff8a1a, -0.44, 1.48, 0); for (const z of [-0.24, 0.24]) A(B, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), 0xfff6d2, 0.2, 0.62, z, 0, 0, Math.PI / 2); wheel(0.2, 0.36, 0.2, 0.15, 0xf2b81c); wheel(0.2, -0.36, 0.2, 0.15, 0xf2b81c); wheel(-0.6, 0.34, 0.16, 0.13, 0xf2b81c); wheel(-0.6, -0.34, 0.16, 0.13, 0xf2b81c); bakeGroup(B, vm);
  } else if (m === 1) {   // bugue: banheira turquesa, gaiola, pneus largos, dois amigos de oculos escuros e pranchas em cima
    const tq = 0x18b8b0; A(B, cenProfile([[-0.78, 0.3], [0.8, 0.3], [0.94, 0.4, 0.8, 0.52], [0.36, 0.62], [0.2, 0.54], [-0.42, 0.54], [-0.56, 0.7], [-0.84, 0.62]], 0.66, 0.06), tq, 0, 0, 0); bx(0xfff4d8, 0.5, 0.02, 0.14, 0.56, 0.6, 0, 0, 0, -0.17); bx(0x20242c, 0.62, 0.05, 0.5, -0.1, 0.56, 0); for (const z of [-0.36, 0.36]) { rb(0xffffff, 0.9, 0.06, 0.05, -0.05, 0.44, z, 0.02); for (const x of [0.58, -0.58]) A(B, new THREE.TorusGeometry(0.29, 0.05, 6, 12, Math.PI), tq, x, 0.29, z * 1.08); }
    for (const z of [-0.29, 0.29]) { rod(0xff8a2a, [0.3, 0.58, z], [0.06, 1.14, z]); rod(0xff8a2a, [0.06, 1.14, z], [-0.52, 1.14, z]); rod(0xff8a2a, [-0.52, 1.14, z], [-0.66, 0.6, z]); } for (const x of [0.06, -0.52]) rod(0xff8a2a, [x, 1.14, -0.29], [x, 1.14, 0.29]);
    for (const [z, c, hr] of [[-0.15, 0xff5a8a, 0x3a2414], [0.15, 0xffd23a, 0xf0c050]]) { rb(0xf4f0e4, 0.09, 0.32, 0.24, -0.34, 0.72, z, 0.04); rb(c, 0.18, 0.28, 0.22, -0.2, 0.74, z, 0.08); A(B, new THREE.SphereGeometry(0.11, 12, 9), 0xd89a68, -0.18, 0.98, z); A(B, new THREE.SphereGeometry(0.122, 12, 7, 0, 6.3, 0, 1.5), hr, -0.2, 1.0, z); bx(0x14161a, 0.03, 0.05, 0.17, -0.075, 1.0, z); } A(B, new THREE.TorusGeometry(0.09, 0.018, 6, 12), 0x14161a, 0.06, 0.74, 0.15, 0, Math.PI / 2, 0.4);
    for (const [z, c, c2] of [[-0.15, 0xffffff, 0xe8322a], [0.15, 0xffd23a, 0x2a6fd8]]) { const o = A(B, new THREE.CapsuleGeometry(0.125, 1.15, 3, 12), c, -0.22, 1.2, z, 0, 0, Math.PI / 2); o.scale.set(0.24, 1, 1); bx(c2, 1.3, 0.012, 0.05, -0.22, 1.232, z); }
    for (const z of [-0.2, 0.2]) { A(B, new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12), 0xfff6d2, 0.84, 0.52, z, 0, 0, Math.PI / 2 - 0.2); A(B, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), 0xd8dde2, 0.81, 0.52, z, 0, 0, Math.PI / 2 - 0.2); } bx(0x2a2e36, 0.24, 0.2, 0.42, -0.84, 0.46, 0); for (const z of [-0.12, 0.12]) A(B, new THREE.CylinderGeometry(0.035, 0.035, 0.26, 8), 0xc8ced6, -0.96, 0.44, z, 0, 0, Math.PI / 2);
    for (const z of [-0.4, 0.4]) { wheel(0.58, z, 0.22, 0.2, 0xffffff); wheel(-0.58, z, 0.26, 0.24, 0xffffff); } bakeGroup(B, vm);
  } else if (m === 5) {   // bola gigante: gomos calculados na esfera (12 pretos, 20 brancos), com costura
    const W = 512, H = 256, c = cv(W, H), x = c.getContext('2d'), im = x.createImageData(W, H), D = im.data, f = (1 + Math.sqrt(5)) / 2, L = Math.hypot(1, f), VX = []; for (const a of [-1, 1]) for (const b of [-f, f]) VX.push([0, a / L, b / L], [a / L, b / L, 0], [b / L, 0, a / L]);
    for (let j = 0; j < H; j++) { const th = (j + 0.5) / H * Math.PI, st = Math.sin(th), Y = Math.cos(th); for (let i = 0; i < W; i++) { const ph = i / W * 6.28319, X = -Math.cos(ph) * st, Z = Math.sin(ph) * st, d = []; for (const v of VX) d.push(X * v[0] + Y * v[1] + Z * v[2]); d.sort((p, q) => q - p); const e = 0.774 - d[1] / d[0], s = d[2] - d[3]; let k = 244; if (e > 0) k = 26; else if (e > -0.022 || s < 0.022) k = 120; const o = (j * W + i) * 4; D[o] = k; D[o + 1] = k; D[o + 2] = Math.min(255, k + 6); D[o + 3] = 255; } } x.putImageData(im, 0, 0);
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 22), new THREE.MeshStandardMaterial({ map: ctex(c), roughness: 0.5 })); o.position.y = 0.6; g.add(o); U.ball = o;
  } else {   // carrinho de compras: cesto de arame lotado, alca vermelha e uma rodinha doida
    const st = 0xc4ccd6, H0 = 0.4, H1 = 0.84, lo = [[0.44, 0.24], [-0.4, 0.27]], hi = [[0.62, 0.32], [-0.46, 0.33]]; const bar = (a, b, q) => rod(st, a, b, q || 0.013);
    for (const s of [-1, 1]) { bar([lo[0][0], H0, s * lo[0][1]], [lo[1][0], H0, s * lo[1][1]], 0.022); bar([hi[0][0], H1, s * hi[0][1]], [hi[1][0], H1 + 0.03, s * hi[1][1]], 0.026); for (const f of [0.33, 0.66]) bar([lerp(lo[0][0], hi[0][0], f), lerp(H0, H1, f), s * lerp(lo[0][1], hi[0][1], f)], [lerp(lo[1][0], hi[1][0], f), lerp(H0, H1, f), s * lerp(lo[1][1], hi[1][1], f)]); for (let k = 0; k <= 8; k++) { const f = k / 8; bar([lerp(lo[0][0], lo[1][0], f), H0, s * lerp(lo[0][1], lo[1][1], f)], [lerp(hi[0][0], hi[1][0], f), H1, s * lerp(hi[0][1], hi[1][1], f)]); } rod(0x8d97a4, [-0.4, H0, s * 0.27], [-0.62, 1.02, s * 0.27], 0.024); rod(0x8d97a4, [0.4, 0.16, s * 0.24], [-0.46, 0.16, s * 0.26], 0.026); rod(0x8d97a4, [-0.42, 0.16, s * 0.26], [-0.36, H0, s * 0.26], 0.026); }
    for (let k = 0; k <= 5; k++) { const f = k / 5 * 2 - 1; bar([0.44, H0, f * 0.24], [0.62, H1, f * 0.32]); bar([-0.4, H0, f * 0.27], [-0.46, H1, f * 0.33]); bar([0.44, H0, f * 0.24], [-0.4, H0, f * 0.27]); } rod(st, [0.62, H1, -0.32], [0.62, H1, 0.32], 0.026); rod(0xe2382c, [-0.62, 1.02, -0.33], [-0.62, 1.02, 0.33], 0.04); bx(li ? 0x2f8fd8 : 0xe2382c, 0.02, 0.2, 0.44, 0.555, 0.64, 0, 0, 0, -0.38);
    rb(0xe2382c, 0.22, 0.42, 0.28, 0.3, 0.68, -0.08, 0.02); bx(0xffe9a0, 0.224, 0.14, 0.284, 0.3, 0.72, -0.08); rb(0x2f8fd8, 0.24, 0.5, 0.2, -0.24, 0.72, 0.14, 0.02); bx(0xffffff, 0.244, 0.12, 0.204, -0.24, 0.8, 0.14); rb(0xf0a020, 0.26, 0.34, 0.26, -0.24, 0.62, -0.13, 0.02); for (const q of [[0.04, 0.17], [0.16, 0.2]]) { A(B, new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), 0x2fa84a, q[0], 0.68, q[1]); A(B, new THREE.CylinderGeometry(0.025, 0.05, 0.12, 8), 0xffffff, q[0], 0.9, q[1]); } A(B, new THREE.SphereGeometry(0.17, 14, 10), 0x2f8a34, 0.02, 0.76, -0.1); for (let k = 0; k < 5; k++) A(B, new THREE.ConeGeometry(0.03, 0.2, 5), 0x8fd35a, -0.06 + k * 0.035, 1.0, -0.12, (k - 2) * 0.2, 0, (k - 2) * -0.25); for (const q of [[0.36, 0.14, 0xff9a1c], [0.44, 0.06, 0xe8302a], [0.42, 0.2, 0xff9a1c]]) A(B, new THREE.SphereGeometry(0.085, 10, 8), q[2], q[0], 0.86, q[1]); const pao = A(B, new THREE.CapsuleGeometry(0.055, 0.5, 4, 9), 0xd89a4a, -0.02, 0.98, 0.06, 0.2, 0.4, 1.0); pao.scale.set(1, 1, 1);
    for (const s of [-1, 1]) { wheel(0.38, s * 0.24, 0.09, 0.06, 0xc4ccd6); wheel(-0.42, s * 0.26, 0.09, 0.06, 0xc4ccd6); } bakeGroup(B, vm);
  }
  if (m === 6) g.scale.setScalar(1.2);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.visible = false; scene.add(g); return g;
}
function laneDraw(t, dt) {
  const m = V.map, on = !V.nl && (m === 0 || m === 1 || m === 5 || m === 6) && (V.ph === 'play' || G.replay), H = G.hz = G.hz || {}; for (const k in H) for (const o of H[k]) if (o) o.visible = false; if (!on) { if (V.ph === 'count' && !V.nl && LANES[m] && !H[m]) H[m] = LANES[m].map((l, i) => laneBuild(m, i)); return; }   // monta os veículos na contagem, para o primeiro instante da rodada não engasgar
  const S = H[m] = H[m] || LANES[m].map((l, i) => laneBuild(m, i)), p = V.el % CAR_T;
  LANES[m].forEach((l, li) => {
    const q = carState(V.el, li), g = S[li], U = g.userData, z = wz(l.y); let vis = q.on;
    if (q.w && !q.on && q.eta < 1.25) { q.x = -1.5 - q.eta * q.v; vis = true; } else if (!q.w && p < 1.3 && V.el >= CAR_T) { if (l.alt) q.d = -q.d; q.x = -1.5 + (2 + p) * q.v; vis = true; }   // vem de fora e some ao longe
    if (q.w && !q.on) { const bl = Math.sin(t * 14) > 0; if (bl) for (let x = 0; x < GW; x++) { qN(wx(x), 0.05, z, 0.96, 1, 0.04, 0.03, 0.45, 0, 3, 0); if (!(x & 1)) qA(wx(x), 0.06, z, 1.6, 1.0, 0.2, 0.1, 0.4, 0, 0, 0); } qA(wx(q.d > 0 ? -1.1 : GW + 0.1), 0.6, z, bl ? 3.2 : 1.6, 1.0, 0.25, 0.1, 0.8, 0, 0, 1); }   // a faixa pisca, e o portao de onde vem brilha
    if (!vis) return; g.visible = true; const X = wx(laneX(q, q.x)), d = q.d, puff = n => { const w = n * dt; return Math.floor(w) + (Math.random() < w % 1 ? 1 : 0); }; g.position.set(X, 0, z); g.rotation.set(0, d < 0 ? Math.PI : 0, 0); for (const w of U.w) w[0].rotation.z = -q.x / w[1];
    if (m === 5) {   // quica duas vezes por passagem e rola de verdade
      const h = Math.abs(Math.sin((q.x + 1.5) * 0.52)) * 0.34, a = Math.max(0, 1 - h * 5); U.ball.position.y = 0.6 + h - a * 0.03; U.ball.scale.set(1 + a * 0.05, 1 - a * 0.07, 1 + a * 0.05); U.ball.rotation.set(0, 0, 0); U.ball.rotateOnWorldAxis(_vZ, -q.x / 0.6); qN(X, 0.03, z + 0.06, 1.9 - h, 0, 0.05, 0, 0.75 - h, 0, 0, 0); if (a > 0.5) for (let k = puff(60); k > 0; k--) pSpawn(2, X + rnd(0.3), 0.06, z + rnd(0.3), -d * (1 + Math.random() * 1.5), 1.2 + Math.random() * 1.6, rnd(1.4), 0.6, 0.06, 0.03, 0x57b04a); if (a > 0.7 && Math.abs(X) < 7) G.shake = Math.max(G.shake, 0.05); return;
    }
    for (let k = -1; k <= 1; k++) qN(X + k * 0.5, 0.03, z, 1.35, 0, 0, 0, 0.42, 0, 0, 0);
    if (m === 0) { U.b.position.y = Math.abs(Math.sin(t * 26)) * 0.012; const a = t * 9; qA(X - 0.44 * d, 1.52, z, 0.7 + 0.5 * Math.max(0, Math.sin(a)), 1.0, 0.55, 0.1, 0.9, 0, 0, 1); qA(X + Math.cos(a) * 0.9, 0.06, z + Math.sin(a) * 0.9, 2.2, 1.0, 0.5, 0.1, 0.3, 0, 0, 0); for (const e of [-0.24, 0.24]) qA(X + 0.24 * d, 0.62, z + e, 0.5, 1, 0.9, 0.6, 0.8, 0, 0, 1); for (let k = puff(16); k > 0; k--) pSpawn(1, X - 0.85 * d, 0.3, z + rnd(0.2), -d, 0.5, rnd(0.3), 0.7, 0.14, 0.45, 0.35); }
    else if (m === 1) { const b = Math.abs(Math.sin(q.x * 1.3)) * 0.09; U.b.position.y = b; U.b.rotation.z = Math.cos(q.x * 1.3) * 0.05; for (let k = puff(80); k > 0; k--) pSpawn(1, X - 0.75 * d, 0.1, z + (Math.random() < 0.5 ? -0.4 : 0.4) + rnd(0.12), -d * (1.5 + Math.random() * 2), 1 + Math.random() * 1.6, rnd(0.7), 0.7, 0.13, 0.42, [2.5, 2.05, 1.4]); }
    else { U.b.rotation.x = Math.sin(t * 31) * 0.025; g.rotation.y += Math.sin(t * 11 + li * 2) * 0.09; U.b.position.y = Math.abs(Math.sin(t * 40)) * 0.014; if (Math.random() < dt * 14) pSpawn(0, X - 0.4 * d, 0.06, z + rnd(0.25), -d * 2, 1, rnd(0.6), 0.25, 0.04, 0.01, 1); }
  });
}
const _vZ = new THREE.Vector3(0, 0, 1);
// o que cruza a arena (posicao deduzida do relogio da rodada): vem de fora, entra pelo portao, sai pelo outro e some ao longe
function carDraw(t, dt = 0.016) {
  laneDraw(t, dt); const m = V.map, on = !V.nl && (m === 3 || m === 7) && (V.ph === 'play' || G.replay), q = on ? carState(V.el) : null;
  if (!G.car) { if (!q || !q.w) return; G.car = carBuild(); }
  const g = G.car, U = g.userData; g.visible = false; if (!on) return; const p = V.el % CAR_T, z = wz(LANE[m]);
  if (q.on) q.vis = 1; else if (q.w && q.eta < 1.25) { q.x = -1.5 - q.eta * (q.k ? 10 : 8); q.vis = 1; } else if (!q.w && p < 1.3 && V.el >= CAR_T) { if (m === 7) q.k ^= 1; q.x = -1.5 + (2 + p) * (q.k ? 10 : 8); q.vis = 1; }
  if (q.w && !q.on && Math.sin(t * 14) > 0) for (let x = 0; x < GW; x++) { qN(wx(x), 0.05, z, 0.96, 1, 0.04, 0.03, 0.45, 0, 3, 0); if (!(x & 1)) qA(wx(x), 0.06, z, 1.6, 1.0, 0.2, 0.1, 0.4, 0, 0, 0); }   // aviso: a faixa pisca em vermelho
  if (!q.vis) return; g.visible = true; const X = wx(q.x), puff = n => { const w = n * dt; return Math.floor(w) + (Math.random() < w % 1 ? 1 : 0); }; U.c.visible = m === 7 && !q.k; U.k.visible = m === 7 && !!q.k; U.hd.visible = m === 3; g.rotation.x = 0;
  if (m === 3) {   // boiada: cada boi galopa fora de compasso, cabeca balancando, poeira para todo lado
    g.position.set(X - 0.1, 0, z); const D = P.O; U.oxen.forEach((b, n) => { const w = t * 17 + b.ph, y = Math.abs(Math.sin(w)) * 0.13; b.o.position.y = y; b.o.position.z = b.oz + Math.sin(t * 3 + b.ph) * 0.03; b.o.rotation.z = Math.sin(w) * 0.1; b.head.rotation.z = Math.sin(w * 0.5) * 0.25 - 0.1; for (let i = 0; i < 4; i++) { D.position.set(b.ox + (i & 1 ? 0.25 : -0.27), 0.42 + y, b.oz + (i > 1 ? 0.13 : -0.13)); D.rotation.set(0, 0, Math.sin(w + (i & 1 ? 0 : 3.14) + (i > 1 ? 1.2 : 0)) * 0.85); D.scale.set(1, 1, 1); D.updateMatrix(); U.legI.setMatrixAt(n * 4 + i, D.matrix); } for (let k = puff(28); k > 0; k--) pSpawn(1, X + b.ox - 0.3, 0.12, z + b.oz + rnd(0.25), -1 + rnd(0.6), 0.5 + Math.random() * 0.6, rnd(0.6), 0.8, 0.22, 0.6, CP.dust); });
    U.legI.instanceMatrix.needsUpdate = true; for (const b of U.oxen) qN(X - 0.1 + b.ox, 0.03, z + b.oz, 1.5, 0, 0, 0, 0.5, 0, 0, 0); return;
  }
  const fr = q.k ? 0.78 : 1.06, bk = q.k ? 3.45 : 1.08, hy = q.k ? 0.56 : 0.44;
  g.position.set(X, Math.abs(Math.sin(t * 22)) * 0.012, z); g.rotation.x = Math.sin(t * 9) * (q.k ? 0.012 : 0.02);
  for (const sz of [-0.35, 0.35]) { qA(X + fr, hy, z + sz, 1.0, 1.0, 0.95, 0.7, 1, 0, 0, 1); qA(X + fr + 1.7, 0.06, z + sz, 3.6, 1.0, 0.9, 0.6, 0.38, 0, 0, 0); qA(X - bk, hy + 0.03, z + sz, 0.55, 1.0, 0.08, 0.08, 0.9, 0, 0, 1); }
  for (let k = 0; k < (q.k ? 4 : 2); k++) qN(X + fr - 0.55 - k * 1.05, 0.03, z, 1.7, 0, 0, 0, 0.5, 0, 0, 0);   // sombra sob o veiculo
  for (let k = puff(42); k > 0; k--) pSpawn(1, X - bk - 0.1, 0.18, z + rnd(0.3), -1.5, 0.4, rnd(0.4), 0.8, q.k ? 0.3 : 0.2, 0.6, CP.dust);
}
function skyDraw(t, dt) {
  const m = V.map;

  if (m === 7) for (const q of G.TC[7].neon) { const fl = 0.86 + 0.14 * Math.sin(t * 1.1 + q[7]);   /* letreiro respira devagar: antes piscava forte e parecia defeito */ for (const e of [-0.4, 0, 0.4]) qA(q[0] + (q[6] ? 0 : e * 1.4), q[1], q[2] + (q[6] ? e : 0.1), 1.0, q[3], q[4], q[5], 0.8 * fl, 0, 0, 1); qA(q[0], q[1], q[2], 3.4, q[3], q[4], q[5], 0.34 * fl, 0, 0, 1); qA(q[0] * (q[6] ? 0.9 : 1), 0.06, q[2] + (q[6] ? 0 : 2.4), 3.6, q[3], q[4], q[5], 0.2 * fl, 0, 0, 0); }

  if (m === 1) for (let i = 0; i < 3; i++) { const a = t * 0.35 + i * 2.1, x = Math.cos(a) * (9 + i * 2), z = -12 + Math.sin(a * 1.3) * 5, fl = Math.sin(t * 9 + i) * 0.25; qN(x - 0.22, 6 + i * 0.6 + fl, z, 0.5, 1, 1, 1, 0.95, 0.5 + fl, 3, 1); qN(x + 0.22, 6 + i * 0.6 + fl, z, 0.5, 1, 1, 1, 0.95, -0.5 - fl, 3, 1); }
}
// trofeu do vencedor
function trophyGet() {
  if (G.trophy) return G.trophy; const g = G.trophy = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffcf3a, roughness: 0.3, metalness: 0.35, emissive: 0xb07400, emissiveIntensity: 0.9 }), base = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.5 });
  const add = (geo, mat, y, rx = 0, x = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); m.rotation.set(rx, 0, rz); g.add(m); };
  add(new THREE.CylinderGeometry(0.2, 0.23, 0.12, 16), base, 0.06); add(new THREE.CylinderGeometry(0.11, 0.17, 0.06, 16), gold, 0.15); add(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 10), gold, 0.28); add(new THREE.SphereGeometry(0.06, 10, 8), gold, 0.33);
  add(new THREE.LatheGeometry([[0.03, 0], [0.13, 0.04], [0.2, 0.14], [0.235, 0.28], [0.25, 0.42], [0.27, 0.44], [0.23, 0.44]].map(p => new THREE.Vector2(p[0], p[1])), 20), gold, 0.38);
  for (const sx of [-1, 1]) add(new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI * 1.15), gold, 0.63, 0, sx * 0.25, sx > 0 ? -Math.PI * 0.55 : Math.PI * 0.4 + Math.PI);
  add(new THREE.OctahedronGeometry(0.075), gold, 0.93);
  g.children[4].material = gold.clone(); g.children[4].material.side = THREE.DoubleSide; scene.add(g); g.visible = false; return g;
}
function trophyDraw(c, t, fdt, big) {
  const g = trophyGet(); if (!g.visible) { g.visible = true; G.trT = 0; if (!Fala.songOn() && !(V.ph === 'rend' && V.mwin >= 0 && Fala.sing())) Au.play('trophy'); } G.trT += fdt; G.trOn = 2;
  const k = Math.min(1, G.trT / 0.7), e = 1 - Math.pow(1 - k, 3), hd = big ? smooth(clamp(G.trT * 2 - 0.9, 0, 1)) : 0, L = LOOKS[c.ch], X = wx(c.x) + 0.95 * (1 - hd) + c.rig.position.x * hd, Z = wz(c.y) + 0.2 * (1 - hd), y = lerp(3.6 - 2.7 * e + Math.sin(t * 3) * 0.06, 0.96 * (L.sc || 1) + (L.ht || 1.8) * 0.28 + c.rig.position.y, hd), sc = (big ? lerp(1.5, 1.05, hd) : 1.15) * (1 + Math.sin(t * 6) * 0.03);   // no fim da partida o campeão segura a taça no alto; no fim da rodada ela gira ao lado
  g.position.set(X, y, Z); g.rotation.y = t * 2.4; g.scale.setScalar(sc);
  qA(X, y + 0.5 * sc, Z, 2.6 * sc, 1.0, 0.75, 0.2, 0.5 + 0.2 * Math.sin(t * 5), t * 0.7, 0, 1); qA(X, 0.06, Z, 3.4, 1.0, 0.8, 0.3, 0.35, 0, 1, 0);
  for (let a = 0; a < 6; a++) qA(X + Math.cos(t * 0.8 + a * 1.047) * 1.3 * sc, y + 0.5 * sc + Math.sin(t * 0.8 + a * 1.047) * 1.3 * sc, Z, 0.5, 1.0, 0.9, 0.5, 0.5 + 0.5 * Math.sin(t * 9 + a * 2), 0, 0, 1);   // brilhos girando
  if (Math.random() < fdt * 26) pSpawn(0, X + rnd(0.3), y + 0.4, Z + rnd(0.3), rnd(1.6), 1 + Math.random() * 1.5, rnd(1.6), 0.8, 0.07, 0.02, [4, 2.8, 0.6]);
  if (Math.random() < fdt * (big ? 48 : 26)) pSpawn(2, X + rnd(3), 5 + Math.random(), Z + rnd(2.4), rnd(1), -1, rnd(1), 2.2, 0.09, 0.07, [0xff3b5c, 0xffd23d, 0x39c0ff, 0x4fe07a, 0xb46bff][(Math.random() * 5) | 0]);   // confete
}
// sangue: respingo, pedacos quicando e mancha no chao
function fxBlood(X, Y, Z, n, pow) {   // sem sangue: so poeira e estrelinhas do impacto
  for (let k = 0; k < n / 2; k++) pSpawn(1, X + rnd(0.2), Y + 0.1, Z + rnd(0.2), rnd(1.8) * pow, 0.5 + Math.random(), rnd(1.8) * pow, 0.7, 0.25, 0.6, CP.dust);
  for (let k = 0; k < n / 3; k++) pSpawn(0, X + rnd(0.2), Y + 0.3, Z + rnd(0.2), rnd(2.4), 1.5 + Math.random() * 2, rnd(2.4), 0.5, 0.09, 0.02, CP.stun);
}
function fxStain() {}
// ---------- efeitos dos poderes, das bombas em movimento e dos itens ----------
// cor do brilho no chão de cada item (a mesma família de cor do cartão); caveira roxa e pulsando rápido
const PU_GL = [[0.7, 0.8, 1], [1, 0.4, 0.2], [1, 0.85, 0.25], [0.3, 0.75, 1], [0.35, 1, 0.5], [0.8, 0.4, 1], [1, 0.4, 0.7], [0.6, 0.15, 0.9], [1, 0.55, 0.25], [0.85, 1, 0.2], [1, 0.85, 0.3], [0.3, 0.9, 1], [1, 0.85, 0.2], [1, 0.85, 0.2], [0.4, 1, 0.6], [1, 0.8, 0.25], [1, 0.3, 0.45]];
function fxPlant(b) { const X = wx(b.x), Z = wz(b.y); if (b.type === 3) fxRing(X, Z, 1.2, 3, 0.3, 1, 0.5); else if (b.type === 5) fxRing(X, Z, 2, 2.6, 0.9, 1, 0.2); for (let q = fxN(3); q > 0; q--) pSpawn(1, X + rnd(0.3), 0.08, Z + rnd(0.3), rnd(0.9), 0.3, rnd(0.9), 0.4, 0.1, 0.22, 0.4); }
// bomba correndo no chão: risco de poeira e faísca; quando inverte o sentido (ricochete), estala na parede
function fxSlide(o, b, hid, dt) {
  const vx = b.x - (o.bx == null ? b.x : o.bx), vy = b.y - (o.by == null ? b.y : o.by); o.bx = b.x; o.by = b.y; if (hid || o.hen || o.ch) return; const sp = (Math.abs(vx) + Math.abs(vy)) / Math.max(dt, 1e-3); if (!(sp > 0.05)) { if ((o.st = (o.st || 0) + dt) > 0.12) o.sp = o.lvx = o.lvy = 0; return; } o.st = 0;   // parou de vez: um chute para o outro lado não é ricochete
  const sx = Math.abs(vx) > 1e-4 ? Math.sign(vx) : 0, sy = Math.abs(vy) > 1e-4 ? Math.sign(vy) : 0;
  if (o.sp > 3 && ((sx && sx === -o.lvx) || (sy && sy === -o.lvy))) { const X = wx(b.x) - sx * 0.45, Z = wz(b.y) - sy * 0.45; fxSnd('ping', b.x, b.y); fxRing(X, Z, 1.5, 4, 1, 0.9, 0.5); for (let q = fxN(8); q > 0; q--) pSpawn(0, X, 0.4, Z, sx * 2 + rnd(2), 1 + Math.random() * 2.5, sy * 2 + rnd(2), 0.4, 0.05, 0.01, 1); fxShake(0.08); }
  o.lvx = sx; o.lvy = sy; o.sp = lerp(o.sp || 0, sp, 0.5); if (o.sp > 3) { for (let q = fxRate(dt, 26); q > 0; q--) pSpawn(1, wx(o.x) - sx * 0.3 + rnd(0.12), 0.1, wz(o.y) - sy * 0.3 + rnd(0.12), -sx * 0.7, 0.35, -sy * 0.7, 0.45, 0.14, 0.3, 0.5); if (fxRate(dt, 20)) pSpawn(0, wx(o.x) - sx * 0.25, 0.12, wz(o.y) - sy * 0.25, -sx * 2 + rnd(0.6), 0.8, -sy * 2 + rnd(0.6), 0.25, 0.05, 0.01, 1); }
}
// alvo no chão de onde a bomba no ar vai cair
function fxLanding(b, p, t) { const X = wx(b.x), Z = wz(b.y), k = 0.55 + 0.45 * p; qN(X, 0.028, Z, 0.96, 1, 0.25, 0.05, 0.3 * k, 0, 3, 0); qA(X, 0.05, Z, 1.75 - p * 0.8, 1, 0.55, 0.15, 0.9 * k, 0, 1, 0); qN(X, 0.024, Z, 0.35 + p * 0.65, 0, 0, 0, 0.5 * p, 0, 0, 0); }
// pavio: a faísca desce a corda conforme o tempo acaba e cospe fagulhas; remota e mina piscam a luz
function fxFuse(o, b, X, y, Z, sc, q, t, dt) {
  const tp = BTIP[o.ty] || BTIP[b.type] || BTIP[0], C = Math.cos(o.g.rotation.x), S = Math.sin(o.g.rotation.x);
  if (b.type === 1 || b.type === 3) { const on = Math.sin(t * (b.type === 1 ? (o.nr ? 34 : 9) : 5)) > 0.2 ? 1 : 0.25; qA(X + tp[0] * sc, y + tp[1] * sc * C, Z + tp[1] * sc * S, (0.5 + on * 0.35) * sc, q[0] * 0.4, q[1] * 0.4, q[2] * 0.4, on, 0, 0, 1); if (on > 0.5) qA(X + tp[0] * sc, y + tp[1] * sc * C, Z + tp[1] * sc * S, 0.42 * sc, 1, 0.9, 0.8, 0.9, t, 7, 1); return; }
  if (b.type === 5) { const u = 0.5 + 0.5 * Math.sin(o.ph || 0); qA(X, 0.05, Z, 2.0 + u * 0.4, 0.75, 1, 0.1, 0.35 + 0.35 * u, 0, 0, 0); qA(X, 0.06, Z, 1.25 + ((t * 0.8) % 1) * 1.1, 0.9, 1, 0.2, 0.6 * (1 - (t * 0.8) % 1), 0, 1, 0); qA(X, y + tp[1] * sc, Z, 0.75 * sc, 0.8, 1, 0.2, 0.6 + 0.4 * u, 0, 0, 1); return; }
  const u = clamp(b.fuse / FUSE, 0, 1), bx = tp[0] * (0.35 + 0.65 * u), by = tp[1] - 0.17 * (1 - u), px = X + bx * sc, py = y + by * sc * C, pz = Z + by * sc * S, f = 0.8 + 0.2 * Math.sin(t * 57 + o.born * 9) + (b.fuse < 0.45 ? 0.35 : 0);
  qA(px, py, pz, 0.62 * f * sc, 1, 0.5, 0.12, 0.9, 0, 0, 1); qA(px, py, pz, 0.46 * f * sc, 1, 0.95, 0.7, 1, t * 7, 7, 1);
  for (let k = fxRate(dt, b.fuse < 0.8 ? 26 : 13); k > 0; k--) pSpawn(0, px, py, pz, rnd(1.1), 0.8 + Math.random() * 1.3, rnd(1.1), 0.28 + Math.random() * 0.15, 0.035, 0.008, 1);
  if (!b.fly && b.fuse < 0.6 && !o.fz) { o.fz = 1; if (distToMe(b.x, b.y) < 5) fxSnd('fuse', b.x, b.y, 0.8); } else if (b.fuse > 0.7) o.fz = 0;
}
// bomba que sumiu sem explodir: foi engolida
function fxBombGone(o) {
  if (o.ch || o.hen || V.ph !== 'play') return; o.fz = 0;
  for (let i = 0; i < NS; i++) { const c = G.chars[i], s = V.slots[i]; if (!c || !c.alive || !s.sw || CHARS[s.ch].k !== 16) continue; if (Math.abs(c.x - o.x) + Math.abs(c.y - o.y) > 1.7 || c.gulp) continue; c.gulp = 1; const X = wx(o.x), Z = wz(o.y), dx = wx(c.x) - X, dz = wz(c.y) - Z; for (let q = fxN(12); q > 0; q--) { const a = q * 0.6, rx = Math.cos(a) * 0.6, rz = Math.sin(a) * 0.6; pSpawn(0, X + rx, 0.4 + rnd(0.3), Z + rz, (dx - rx) * 3.2, 1.2, (dz - rz) * 3.2, 0.34, 0.09, 0.02, CP.dash); } return; }
}
// mira do raio: setas correndo pela linha e casas acendendo do herói para longe (não parece fogo: ainda não mata)
function fxAim(f, o, t) {
  if (f.bt >= 10) return modeAim(f, o, t);
  if (f.bt === 8) {   // sopro de fogo: brasas acendendo nas casas que vao pegar fogo
    const u = clamp(1 - o.tt / Math.max(0.05, o.life || 0.4), 0, 1), bl = 0.6 + 0.4 * Math.sin(t * 34);
    for (const c of f.cells) { const X = wx(c[0]), Z = wz(c[1]), y0 = V.grid[idx(c[0], c[1])] === BLOCK ? 0.84 : 0; qN(X, y0 + 0.02, Z, 0.98, 0.45, 0.08, 0, 0.45, 0, 3, 0); qA(X, y0 + 0.03, Z, 0.94, 1, 0.42, 0.06, (0.3 + 0.5 * u) * bl, 0, 3, 0); qA(X, y0 + 0.2, Z, 0.5 + u * 0.7, 1, 0.6, 0.15, 0.6 * u, t * 3, 0, 1); }
    return;
  }
  const n = f.cells.length, u = clamp(1 - o.tt / RAY_T, 0, 1), a = f.cells[0], z = f.cells[n - 1]; let dx = Math.sign(z[0] - a[0]), dy = Math.sign(z[1] - a[1]);
  if (!dx && !dy) { const s = V.slots[f.o] || null; if (s) { dx = Math.sign(a[0] - Math.round(s.x)); dy = Math.sign(a[1] - Math.round(s.y)); if (dx) dy = 0; } }
  if (!dx && !dy) for (let i = 0; i < NS; i++) { const s = V.slots[i]; if (s.al && CHARS[s.ch].k === 12 && Math.abs(Math.round(s.x) - a[0]) + Math.abs(Math.round(s.y) - a[1]) === 1) { dx = a[0] - Math.round(s.x); dy = a[1] - Math.round(s.y); } }
  const rot = Math.atan2(dx, dy), last = u > 0.78 ? (Math.sin(t * 46) > 0 ? 1 : 0.35) : 1;
  for (let i = 0; i < n; i++) { const c = f.cells[i], X = wx(c[0]), Z = wz(c[1]), y0 = V.grid[idx(c[0], c[1])] === BLOCK ? 0.84 : 0, lit = clamp(u * n * 1.5 - i + 0.4, 0, 1); qN(X, y0 + 0.02, Z, 0.98, 0.3, 0, 0.34, 0.5, 0, 3, 0); qA(X, y0 + 0.03, Z, 0.92, 1, 0.12, 0.85, (0.18 + 0.42 * lit * u) * last, 0, 3, 0); const m = (t * 2.6) % 1 - 0.5; for (const h of [m, m + (m < 0 ? 0.5 : -0.5)]) qA(X + dx * h, y0 + 0.05, Z + dy * h, 0.6, 1, 0.6, 1, (0.35 + 0.6 * lit) * (1 - Math.abs(h) * 1.6), rot, 2, 0); }
  const sx = wx(a[0] - dx), sz = wz(a[1] - dy), g = u * u; qA(sx + dx * 0.4, 0.75, sz + dy * 0.4, 0.4 + g * 1.5, 1, 0.3, 0.95, 0.85, 0, 0, 1); qA(sx + dx * 0.4, 0.75, sz + dy * 0.4, 0.3 + g * 0.9, 1, 0.9, 1, 1, t * 9, 7, 1); qA(sx + dx * 0.4, 0.74, sz + dy * 0.4, 1.7 * (1 - (t * 2.2) % 1) + 0.2, 1, 0.4, 1, 0.7 * u, 0, 1, 1);
}
function fxZap(f) {
  const n = f.cells.length, a = f.cells[0], z = f.cells[n - 1]; fxSnd('zap', f.x, f.y); fxShake(0.22 * clamp(1.2 - distToMe(f.x, f.y) * 0.1, 0.25, 1));
  for (const c of f.cells) { const X = wx(c[0]), Z = wz(c[1]); for (let k = fxN(4); k > 0; k--) pSpawn(0, X + rnd(0.4), 0.3 + Math.random() * 0.6, Z + rnd(0.4), rnd(1.8), 1.5 + Math.random() * 1.6, rnd(1.8), 0.4, 0.08, 0.02, CP.pink); fxScorch(X, Z, 1.1); }
  fxLight(wx(a[0]), wz(a[1]), 0xff66dd, 90); if (n > 2) fxLight(wx(z[0]), wz(z[1]), 0xff66dd, 90); fxRing(wx(z[0]), wz(z[1]), 2, 3.4, 1, 0.5, 1);
}
// item apanhado: o cartão sobe girando para dentro do herói, com anel e brilhos na cor dele
function fxPickup(m, i, u, t) {
  const X = wx(u.x), Z = wz(u.y), g = PU_GL[u.type], bad = u.type === 7, sp = u.type >= 9; if (G.puFly.length > 5) puFree(G.puFly.shift().m); G.puFly.push({ m, i, t: 0, y: m.position.y });
  fxRing(X, Z, sp ? 2.6 : 1.7, 3, g[0], g[1], g[2]); if (sp) fxRing(X, Z, 1.6, 2, 1, 0.9, 0.4); fxLight(X, Z, _c2.setRGB(g[0], g[1], g[2]), 40);
  const c = [g[0] * 3.4, g[1] * 3.4, g[2] * 3.4]; for (let k = fxN(sp ? 16 : 10); k > 0; k--) { const a = k * 0.63; pSpawn(0, X + Math.cos(a) * 0.35, 0.25, Z + Math.sin(a) * 0.35, Math.cos(a) * 0.9, 1.8 + Math.random() * 1.8, Math.sin(a) * 0.9, 0.5 + Math.random() * 0.25, 0.07, 0.015, k % 3 ? c : [3.6, 3.4, 2.6]); }
  if (bad) for (let k = fxN(5); k > 0; k--) pSpawn(4, X + rnd(0.3), 0.6, Z + rnd(0.3), rnd(0.7), 1, rnd(0.7), 0.9, 0.4, 1, [0.5, 0.15, 0.75, 0.6]);
  if (u.type === 11) for (let k = fxN(16); k > 0; k--) { const a = k * 0.8, v = 2.4 + Math.random() * 2; pSpawn(2, X, 0.8, Z, Math.cos(a) * v, 3 + Math.random() * 2, Math.sin(a) * v, 0.9, 0.17, 0.08, 0x0a0a16); }   // tinta espirrando para todo lado
  if (u.type === 10) {   // ladrão: os itens saem voando do roubado para o ladrão
    let o = -1, bd = 1e9; const me = rpos(i); for (let j = 0; j < NS; j++) { const q = V.slots[j]; if (q.al && j !== i && teamOf(j) !== teamOf(i)) { const p = rpos(j), d = Math.abs(p.x - me.x) + Math.abs(p.y - me.y); if (d < bd) { bd = d; o = j; } } }
    if (o >= 0) { const p = rpos(o), x0 = wx(p.x), z0 = wz(p.y), L = 0.55; fxRing(x0, z0, 1.8, 2.6, 1, 0.8, 0.2); for (let k = fxN(18); k > 0; k--) pSpawn(0, x0 + rnd(0.25), 0.8 + rnd(0.3), z0 + rnd(0.25), (X - x0) / L * 1.55, 0.6 + Math.random() * 0.6, (Z - z0) / L * 1.55, L, 0.12, 0.05, PU_GL[k % 6].map(v => v * 3.2), k * 0.02); }
  }
}
function fxPuGone(u) { const X = wx(u.x), Z = wz(u.y); if (V.ph !== 'play') return; for (let k = fxN(4); k > 0; k--) pSpawn(4, X + rnd(0.2), 0.4, Z + rnd(0.2), rnd(0.8), 0.8, rnd(0.8), 0.6, 0.3, 0.8, [1, 0.5, 0.15, 0.6]); fxDust(X, Z); }   // item queimado pela explosão
function puFlyDraw(dt) {
  const L = G.puFly; for (let k = L.length - 1; k >= 0; k--) { const q = L[k], c = G.chars[q.i]; q.t += dt; const u = q.t / 0.42; if (u >= 1 || !c || !c.g.visible) { puFree(q.m); L.splice(k, 1); continue; } const e = u * u; q.m.position.x += (c.g.position.x - q.m.position.x) * Math.min(1, dt * 14); q.m.position.z += (c.g.position.z + 0.25 - q.m.position.z) * Math.min(1, dt * 14); q.m.position.y = q.y + (1 - (1 - u) * (1 - u)) * 1.75; q.m.rotation.set(-0.78, u * 6.283, 0); q.m.scale.setScalar(1 + Math.sin(u * 3.1) * 0.35 - e * e * 0.95); }
}
// teleporte: coluna de luz e fumaça roxa na saída e na chegada
function fxWarp(x, y, x2, y2) {
  for (const q of [[x, y, 0], [x2, y2, 1]]) { const X = wx(q[0]), Z = wz(q[1]); fxRing(X, Z, q[2] ? 2.2 : 1.6, 3, 0.75, 0.4, 1); fxLight(X, Z, 0xa060ff, 60); for (let k = fxN(10); k > 0; k--) { const a = k * 0.63; pSpawn(0, X + Math.cos(a) * 0.45, 0.1 + Math.random() * 0.4, Z + Math.sin(a) * 0.45, -Math.sin(a) * 1.6, 2.4 + Math.random() * 1.8, Math.cos(a) * 1.6, 0.5, 0.08, 0.02, k & 1 ? CP.dash : CP.tele); } for (let k = Math.max(2, fxN(5)); k > 0; k--) pSpawn(4, X + rnd(0.2), 0.3 + k * 0.2, Z + rnd(0.2), rnd(0.7), 0.6, rnd(0.7), 0.6, 0.55, 1.05, [0.62, 0.25, 0.95, 0.7]); for (let k = fxN(9); k > 0; k--) { const a = k * 0.7; pSpawn(1, X + Math.cos(a) * 0.25, 0.3 + Math.random() * 0.8, Z + Math.sin(a) * 0.25, Math.cos(a) * 1.1, 0.5 + Math.random() * 0.4, Math.sin(a) * 1.1, 0.95, 0.3, 0.75, 0.09); } }
  for (let k = 1; k < 6; k++) pSpawn(0, lerp(wx(x), wx(x2), k / 6), 0.6, lerp(wz(y), wz(y2), k / 6), 0, 0.2, 0, 0.3, 0.16, 0.02, CP.dash, k * 0.015);   // rastro ligando os dois pontos
}
function fxShieldUp(c) { const X = wx(c.x), Z = wz(c.y); fxRing(X, Z, 2.2, 2.8, 0.35, 0.8, 1); fxLight(X, Z, 0x4fc3ff, 50); for (let k = fxN(12); k > 0; k--) { const a = k * 0.52; pSpawn(0, X + Math.cos(a) * 0.55, 0.1, Z + Math.sin(a) * 0.55, 0, 2 + Math.random(), 0, 0.55, 0.07, 0.02, CP.tele); } }
function fxShieldBreak(c) { const X = wx(c.x), Z = wz(c.y); fxRing(X, Z, 3, 3, 0.5, 0.9, 1); for (let k = fxN(16); k > 0; k--) { const a = k * 0.4, v = 2 + Math.random() * 1.6; pSpawn(2, X + Math.cos(a) * 0.5, 0.5 + Math.random() * 0.8, Z + Math.sin(a) * 0.5, Math.cos(a) * v, 1.6 + Math.random() * 2, Math.sin(a) * v, 0.8, 0.13, 0.05, 0x8fe0ff); } fxShake(0.18 * clamp(1.2 - distToMe(c.x, c.y) * 0.12, 0.2, 1)); }
// sopro de fogo: jato em leque saindo da boca enquanto as casas à frente queimam
function fxBreath(c, d, dt) {
  const dx = DX[d], dz = DY[d], X = wx(c.x) + dx * 0.3, Z = wz(c.y) + dz * 0.3;
  for (let k = fxRate(dt, G.lo ? 60 : 100); k > 0; k--) { const a = rnd(0.42), v = 5 + Math.random() * 2.6, vx = (dx * Math.cos(a) - dz * Math.sin(a)) * v, vz = (dz * Math.cos(a) + dx * Math.sin(a)) * v; pSpawn(0, X, 0.7, Z, vx, -0.6 + rnd(0.4), vz, 0.26, 0.07, 0.22, 0); }
  if (fxRate(dt, 26)) pSpawn(4, X + dx * 0.4, 0.8, Z + dz * 0.4, dx * 5 + rnd(1), 0, dz * 5 + rnd(1), 0.32, 0.3, 0.7, [1, 0.45, 0.06, 0.7]);
}
function fxHat(c) { const X = wx(c.x), Z = wz(c.y); fxRing(X, Z, 3.2, 2.4, 1, 0.55, 1); for (let a = fxN(22); a > 0; a--) pSpawn(0, X + Math.cos(a * 0.45) * 0.35, 1.5 + Math.random() * 0.3, Z + Math.sin(a * 0.45) * 0.35, Math.cos(a * 0.45) * 2.2, 1.2 + Math.random() * 1.8, Math.sin(a * 0.45) * 2.2, 0.75, 0.09, 0.03, a & 1 ? CP.pink : CP.stun); for (let k = fxN(4); k > 0; k--) pSpawn(4, X + rnd(0.2), 1.7, Z + rnd(0.2), rnd(0.8), 0.7, rnd(0.8), 0.7, 0.4, 0.9, [0.8, 0.55, 1, 0.55]); }
function mineSeen(o) { const mi = myIdx(); return mi < 0 ? Game.mode === 'attract' : (mi === o || (V.teams && teamOf(mi) === teamOf(o))); }   // só o dono (e o time dele) enxerga a mina
function gfxSync(dt) {
  const fdt = dt * G.fx * (G.tSlow || 1), t = G.time; U.t.value = t;
  if (G.epoch !== V.epoch || G.map !== V.map) buildArena();
  dprAdapt(dt);
  const C = G.TC[V.map], chars = G.chars;
  if (C.anim) C.anim(t, dt); if (C.amb) C.amb(t, fdt); carDraw(t, fdt); skyDraw(t, fdt); if (G.trophy && G.trophy.visible && !(G.trOn-- > 0)) G.trophy.visible = false;
  // blocos
  for (let c = 0; c < N; c++) {
    const a = G.rGrid[c], b = V.grid[c]; if (a === b) continue; G.rGrid[c] = b; const m = G.blocks[c]; shadowDirty(0.15);
    if (b === BURN) { if (m) { const mg = fxIsMagic(c), o = fxBlockHit(c, mg); if (o) G.burning.push(o); G.blocks[c] = null; if (!mg) fxSnd('crack', c % GW, (c / GW) | 0, 0.8); } }
    else if (b === EMPTY) { if (m) { blkDel(c); G.blocks[c] = null; fxChunks(c, 9, 1, 0.27, 0.3); } }
    else if (b === SOLID) { if (m) { blkDel(c); G.blocks[c] = null; } addSolid(c, true); }
    else if (b === BLOCK && !m) { addBlock(c, C, Math.random); if (t - G.arenaT > 0.5 && !G.replay) { fxDust(wx(c % GW), wz((c / GW) | 0)); fxSnd('thud', c % GW, (c / GW) | 0, 0.5); } }
  }
  for (let i = G.burning.length - 1; i >= 0; i--) { const o = G.burning[i]; if (G.blocks[o.c]) { G.burning.splice(i, 1); continue; } shadowDirty(0.12); if (V.grid[o.c] !== BURN) { if (G.bSlot[o.c] >= 0) { fxBlockEnd(o); blkDel(o.c); } G.burning.splice(i, 1); } else fxBlockDraw(o, fdt); }
  for (let i = G.solids.length - 1; i >= 0; i--) { const o = G.solids[i]; o.v += 60 * dt; o.y -= o.v * dt; shadowDirty(0.12); if (o.y <= 0.45) { o.y = 0.45; const X = wx(o.c % GW), Z = wz((o.c / GW) | 0); fxDust(X, Z); fxShake(0.1 * clamp(1.2 - distToMe(o.c % GW, (o.c / GW) | 0) * 0.12, 0.2, 1)); fxSnd('slam', o.c % GW, (o.c / GW) | 0, 0.7); G.solids.splice(i, 1); } setSolid(o.s, o.c, o.y); }
  // peças especiais (no chão, antes das sombras)
  for (const o of G.tiles) {
    if (o.k === 't') { const s = 1.5 + Math.sin(t * 4) * 0.2, cc = o.c ? 1 : 0; qA(o.x, 0.03, o.z, s, cc ? 1 : 0.16, cc ? 0.3 : 0.83, cc ? 0.82 : 1, 0.75, t * 2, 0, 0); qA(o.x, 0.04, o.z, 0.8, 1, 1, 1, 0.3 + Math.sin(t * 6 + o.x) * 0.15, 0, 1, 0); o.t.position.y = 0.07 + Math.sin(t * 3) * 0.02; o.t.rotation.z = t * 1.5; }
    else { const st = spikeState(o.x, o.y, V.el); if (st !== o.st) shadowDirty(0.3); if (st === 2 && o.st !== 2 && V.ph === 'play') Au.play('shing', 0.7); o.st = st; const ty = st === 2 ? 0.02 : st === 1 ? -0.3 : -0.52; o.h.position.y += (ty - o.h.position.y) * Math.min(1, dt * 22); const al = st === 1 ? 0.25 + Math.abs(Math.sin(t * 14)) * 0.45 : st === 2 ? 0.4 : 0; if (al > 0) qN(wx(o.x), 0.02, wz(o.y), 0.92, 1, 0.03, 0.03, al, 0, 3, 0); }
  }
  if (G.convTex) G.convTex.offset.y = (G.convTex.offset.y - dt * 1.5) % 1;
  // aviso do encolhimento
  if (V.ph === 'play' && !V.mode && V.t <= SHRINK_AT + 2.5) { let wi = 0; for (let j = V.sh; j < N && wi < 4; j++) { const c = SPIRAL[j]; if (V.grid[c] === PILLAR) continue; qN(wx(c % GW), 0.03, wz((c / GW) | 0), 0.96, 1, 0.02, 0.02, (0.6 - wi * 0.11) * (0.6 + Math.abs(Math.sin(t * 9)) * 0.4), 0, 3, 0); wi++; } }
  decalsDraw(fdt);
  // bombas
  const seen = G.seen; seen.clear();
  for (const b of V.bombs) {
    seen.add(b.id); let o = G.bombs.get(b.id); const hidden = b.type === 3 && !mineSeen(b.o); if (!o) { o = b.type === 7 ? cloneGet(b) : b.type === 9 ? henGet() : bombGet(bombSkin(b)); if (b.type === 9 || b.type === 7) o.hw = chars[b.o]; o.x = b.fly ? b.fly.fx : b.x; o.y = b.fly ? b.fly.fy : b.y; o.born = t; G.bombs.set(b.id, o); if (!hidden && t - G.arenaT > 0.3) { fxSnd(b.fly ? 'whoosh' : b.type === 3 ? 'mine' : 'place', b.x, b.y, b.fly ? 0.5 : 0.7); if (!b.fly) fxPlant(b); } if (t - G.arenaT > 0.3) actOnce(chars[b.o], b.fly ? 'Throw' : b.sl >= 0 ? 'Unarmed_Melee_Attack_Kick' : 'Interact', 0.42); }
    if (b.fly && !o.fl && t - o.born > 0.1) { const oc = chars[b.o]; if (oc && Math.abs(oc.x - b.fly.fx) + Math.abs(oc.y - b.fly.fy) > 1.2) fxSnd('boing', b.x, b.y); else actOnce(oc, 'Throw', 0.45); } if (o.fl && !b.fly) { o.ld = 0; if (!hidden) { fxSnd('land', b.x, b.y, 0.7); for (let q = fxN(5); q > 0; q--) { const a = q * 1.3; pSpawn(1, wx(b.x) + Math.cos(a) * 0.25, 0.1, wz(b.y) + Math.sin(a) * 0.25, Math.cos(a) * 1.3, 0.35, Math.sin(a) * 1.3, 0.5, 0.14, 0.3, 0.45); } } } o.fl = !!b.fly; o.ld += dt;
    if (!b.fly) { const mv = Math.abs(b.x - o.x) + Math.abs(b.y - o.y) > 0.25; if (mv && !o.mv && !hidden) { fxSnd('kick', b.x, b.y); for (let q = fxN(6); q > 0; q--) pSpawn(1, wx(o.x) + rnd(0.2), 0.12, wz(o.y) + rnd(0.2), rnd(1.2), 0.4, rnd(1.2), 0.5, 0.15, 0.3, 0.5); } o.mv = mv; fxSlide(o, b, hidden, dt); }
    let y = 0;
    if (b.fly) { const p = clamp(b.fly.p, 0, 1); o.x = lerp(b.fly.fx, b.x, p); o.y = lerp(b.fly.fy, b.y, p); y = Math.sin(p * Math.PI) * 2.4; o.g.rotation.x = p * 6.283; fxLanding(b, p, t); o.bx = o.by = null; o.sp = 0; if (fxRate(fdt, 26)) pSpawn(0, wx(o.x), y + 0.75, wz(o.y), rnd(0.4), 0.3, rnd(0.4), 0.35, 0.045, 0.012, 1); }
    else { const k = 1 - Math.exp(-dt * 26); o.x += (b.x - o.x) * k; o.y += (b.y - o.y) * k; o.g.rotation.x = 0; }
    const lq = o.ld < 0.34 ? Math.sin(o.ld * 27) * (1 - o.ld / 0.34) * 0.3 : 0;   // amassa e estica ao cair
    // um herói em cima da bomba? ela encolhe para não esconder o boneco
    let on = 0; if (!b.fly) for (let i = 0; i < NS; i++) { const c = chars[i]; if (c && c.alive && Math.abs(c.x - o.x) < 0.62 && Math.abs(c.y - o.y) < 0.62) { on = 1; break; } } o.sq += ((on ? 0.62 : 1) - o.sq) * Math.min(1, dt * 12);
    const X = wx(o.x), Z = wz(o.y) + (1 - o.sq) * 0.75; o.g.position.set(X, y, Z); o.g.visible = !hidden;
    const urg = b.type === 1 ? 6 : 6 + (FUSE - b.fuse) * 5, pop = Math.min(1, (t - o.born) * 9), end = b.type === 1 ? 0 : clamp(1 - b.fuse / 0.45, 0, 1), pu = 1 + Math.sin(o.ph = (o.ph || 0) + dt * urg * (b.fuse < 0.8 && b.type !== 1 ? 1.5 : 1)) * 0.1 + end * 0.16, sc = pop * pu * 1.02 * o.sq; if (o.ch) o.g.scale.setScalar(0.82 * pop); else o.g.scale.set(sc * (1 + lq * 0.6), sc * (1 - lq), sc * (1 + lq * 0.6)); if (o.hen) { henAnim(o, b, t, dt); const ob = V.grid[idx(clamp(Math.round(b.x), 0, GW - 1), clamp(Math.round(b.y), 0, GH - 1))] === BLOCK; o.hy = (o.hy || 0) + ((ob ? 1.0 : 0) - (o.hy || 0)) * Math.min(1, dt * 9); o.g.position.y += o.hy; o.g.position.z = wz(o.y); { const u = (t - o.born) / 0.42, w = o.hw; if (u < 1 && w && w.g.visible) { const k = u * u * (3 - 2 * u); o.g.position.set(lerp(w.g.position.x, X, k), 1.45 * (1 - k) + Math.sin(u * Math.PI) * 0.75, lerp(w.g.position.z, o.g.position.z, k)); } } o.g.scale.setScalar(pop); if (o.hy > 0.15 && fxRate(fdt, 18)) pSpawn(1, X + rnd(0.2), y + o.hy + 0.3, wz(o.y) + rnd(0.2), rnd(1), 0.3, rnd(1), 0.6, 0.08, 0.04, 1); }
    if (o.ch) { const mx = b.x - (o.lx == null ? b.x : o.lx), my = b.y - (o.ly == null ? b.y : o.ly); if (Math.abs(mx) + Math.abs(my) > 0.002) o.g.rotation.y = Math.atan2(mx, my); o.lx = b.x; o.ly = b.y; o.g.rotation.x = 0; if (o.ch.mixer) { o.ch.alive = true; _hSt.rdt = dt; _hSt.tilt = 0.45; animChar(o.ch, _hSt, dt, t); } o.g.visible = !(b.fuse < 1.2 && Math.sin(t * 38) > 0.25); }
    if (b.type === 0 || b.type === 6) { const hot = clamp(1 - b.fuse / FUSE, 0, 1), k = hot * hot * (0.5 + 0.5 * Math.sin(o.ph)), w = end * 0.42 * (0.5 + 0.5 * Math.sin(o.ph * 1.7)); o.mat.emissive.setRGB(1.5 * k + w, 0.12 * k + w * 0.75, 0.04 * k + w * 0.45); } else if (b.type === 5) { const k = 0.05 + 0.05 * Math.sin(o.ph) + end * 0.3; o.mat.emissive.setRGB(0.75 * k, k, 0.08 * k); }
    if (!hidden) { const q = BSPK[o.ty] || BSPK[b.type] || BSPK[0]; if (o.ty >= 8) bombTrail(o, b, X, y, Z, t, fdt); if (b.type === 1) bombNear(o, b, dt); qN(X, 0.022, Z, 1.25 * sc * (1 - y * 0.12), 0, 0, 0, 0.62 * Math.max(0.2, 1 - y * 0.3), 0, 0, 0); if (!o.ch && !o.hen) fxFuse(o, b, X, y, Z, sc, q, t, fdt); }
  }
  for (const [id, o] of G.bombs) if (!seen.has(id)) { fxBombGone(o); bombFree(o); G.bombs.delete(id); }
  // chamas
  seen.clear();
  for (const f of V.flames) {
    seen.add(f.id); let o = G.flames.get(f.id);
    if (!o) {
      o = flameNew(f); G.flames.set(f.id, o);
      if (f.ice === 3) fxSnd('charge', f.x, f.y); else if (f.ttl > 0.12) { if (f.ice === 2) fxZap(f); else if (f.ice === 1) { Au.play('freeze'); for (const c of f.cells) for (let k = 0; k < 3; k++) pSpawn(0, wx(c[0]) + rnd(0.3), 0.3 + Math.random() * 0.5, wz(c[1]) + rnd(0.3), rnd(1), 1 + Math.random(), rnd(1), 0.6, 0.1, 0.02, CP.ice); fxLight(wx(f.x), wz(f.y), 0x66ccff, 70); } else { fxExplosion(f); if ((f.bt | 0) !== 8 && (f.cells.length > 1 || f.ttl >= 0.31)) { Au.pan = clamp(wx(f.x) / 9, -0.6, 0.6); Au.bt = f.bt | 0; onBoom(f); Au.pan = Au.bt = 0; } } }
    }
    if (f.ttl !== o.ls) o.tt = o.ls = f.ttl; else if (!V.pz) o.tt = Math.max(0.01, o.tt - dt);   // convidado: entre um pacote e outro o tempo continua andando
    if (f.ice === 3) fxAim(f, o, t); else flAdd(o, 0.4 + 0.6 * clamp(o.tt / 0.07, 0, 1), clamp(1 - o.tt / o.life, 0, 1));   // cheia enquanto mata; só apaga no último instante
  }
  for (const id of G.flames.keys()) if (!seen.has(id)) G.flames.delete(id);
  planeTick(fdt); flCells(); modeDraw(dt, fdt, t);
  // power-ups
  seen.clear();
  for (const p of V.pus) {
    const key = p.x + p.y * 16 + p.type * 256; seen.add(key); let m = G.pus.get(key);
    if (!m) { m = puGet(p.type); m.userData.born = t; m.userData.x = p.x; m.userData.y = p.y; m.userData.type = p.type; G.pus.set(key, m); if (t - G.arenaT > 0.5) Au.play('spark', 0.7); }
    const ag = Math.min(1, (t - m.userData.born) * 3.2), s = ag < 1 ? 1 - Math.pow(1 - ag, 3) * Math.cos(ag * 9) : 1, X = wx(p.x), Z = wz(p.y), sp = p.type >= 9 && p.type < 13 || p.type >= 14, bad = p.type === 7, hc = PU_GL[p.type];   // nasce com um pulinho elástico
    if (p.type === 13) { m.scale.setScalar(s * 1.15); m.position.set(X, 0.085, Z); m.rotation.set(-Math.PI / 2, 0, 0.6); qN(X, 0.02, Z, 0.8, 0, 0, 0, 0.3, 0, 0, 0); continue; }   // casca de banana fica deitada no chao
    m.scale.setScalar(s); m.position.set(X, 0.52 + Math.sin(t * 3 + p.x) * 0.06 + Math.sin(ag * Math.PI) * 0.55 * (ag < 1 ? 1 : 0), Z); m.rotation.set(-0.78, Math.sin(t * 2.2 + p.x * 1.3 + p.y) * 0.6, 0);   // balança de frente para a câmera: girando por inteiro, metade do tempo ficava de perfil e não dava para ler o ícone
    qN(X, 0.02, Z, 0.9, 0, 0, 0, 0.4, 0, 0, 0); const pl = 0.5 + 0.5 * Math.sin(t * (bad ? 9 : 4) + p.x); qA(X, 0.04, Z, sp ? 2.3 : 1.75, hc[0], hc[1], hc[2], ((sp ? 0.7 : 0.45) + pl * 0.2) * (0.4 + 0.6 * fxGlow()), 0, 0, 0); if (sp) { qN(X, 0.03, Z, 1.0 + pl * 0.12, 1, 0.82, 0.2, 0.9, 0, 1, 0); const a = t * 2.4 + p.x; qA(X + Math.cos(a) * 0.42, 0.55 + Math.sin(a * 1.7) * 0.2, Z + Math.sin(a) * 0.2, 0.34 + pl * 0.12, 1, 0.9, 0.45, 1, a, 7, 1); } else if (bad) { if (fxRate(fdt, 4)) pSpawn(4, X + rnd(0.2), 0.3, Z + rnd(0.2), 0, 0.7, 0, 0.9, 0.25, 0.6, [0.55, 0.2, 0.8, 0.45]); }
  }
  for (const [key, m] of G.pus) if (!seen.has(key)) {
    G.pus.delete(key); const u = m.userData; let got = -1;
    for (let i = 0; i < NS; i++) { const s = V.slots[i]; if (s.k !== '-' && s.al) { const p = rpos(i); if (Math.round(p.x) === u.x && Math.round(p.y) === u.y) got = i; } }
    if (got >= 0) { fxPickup(m, got, u, t); Au.it = u.type; onPickup(got, u.type); if (u.type !== 7) heroJoy(chars[got], 0.6); Au.it = -1; } else { puFree(m); if (u.type !== 13) fxPuGone(u); else if (V.ph === 'play') fxDust(wx(u.x), wz(u.y)); }
  }
  puFlyDraw(dt);
  syncPlayers(dt, fdt, t);
  abStageSync(dt, t);
  pUpdate(fdt); starsDraw(fdt); { const D = G.dbg; D.qn = Q.N.n; D.qa = Q.A.n; D.fl = FL.n; }
  qSend(Q.N); qSend(Q.A); qSend(Q.S); flSend();
  if (G.shPend && t - G.shT >= 0.1) { ren.shadowMap.needsUpdate = true; G.shT = t; if (t > G.shUntil) G.shPend = false; }
  G.youT -= dt;
}

const _st = { moving: false, dash: 0, win: false, stun: 0, sp: 3.6 };
function syncPlayers(dt, fdt, t) {
  const me = myIdx();
  for (let i = 0; i < NS; i++) {
    const s = V.slots[i], lab = UI.labs[i]; let c = G.chars[i];
    if (G.hk && G.hk[i] && G.hk[i].on && (!c || CHARS[s.ch].k !== 17)) { const h = G.hk[i]; h.on = h.rope.visible = h.head.visible = false; }   // trocou de herói (ou saiu) com a corda no ar
    if (c && CHARS[s.ch].k === 17) { if (s.al && s.cd > 0.3 && (c.cdH || 0) <= 0.05 && t - G.arenaT > 0.5) hookStart(i, c, t); c.cdH = s.cd; hookDraw(i, c, s, t); }
    if (c && (CHARS[s.ch].k === 19 || CHARS[s.ch].k === 21)) { if (s.al && s.cd > 0.3 && (c.cdN || 0) <= 0.05 && t - G.arenaT > 0.5) { if (CHARS[s.ch].k === 19) { fxSnd('breath', c.x, c.y); fxShake(0.12 * clamp(1.2 - distToMe(c.x, c.y) * 0.12, 0.2, 1)); c.brT = 0.22; actOnce(c, 'Throw', 0.4); } else { fxSnd('magic', c.x, c.y); fxHat(c); actOnce(c, 'Interact', 0.4); } } c.cdN = s.cd; if (c.brT > 0) { c.brT -= fdt; if (s.al) fxBreath(c, rpos(i).d & 3, fdt); } }
    if (c && CHARS[s.ch].k === 14) { if (s.al && s.cd > 0.3 && (c.cdW || 0) <= 0.05 && t - G.arenaT > 0.5) { for (let a = 0; a < 8; a++) fxDust(wx(c.x) + Math.cos(a * 0.785) * 1.1, wz(c.y) + Math.sin(a * 0.785) * 1.1); G.shake = Math.max(G.shake, 0.3); Au.play('thud', 1); actOnce(c, 'Jump_Full_Short', 0.5); } c.cdW = s.cd; }
    if (s.k === '-') { if (c) c.g.visible = false; if (lab) lab.style.display = 'none'; continue; }
    if (!c || c.ch !== s.ch || c.ver !== MD.ver || c.lo !== G.lo || c.tm !== (V.teams ? s.tm : -1)) { charFree(c); c = G.chars[i] = buildChar(s.ch, i); c.tm = V.teams ? s.tm : -1; lab.style.color = colOf(i); scene.add(c.g); c.g.visible = false; }
    const p = rpos(i); let ring = false, tag = false, gy = 0;
    if (s.al && !c.alive) { if (V.ph === 'play' && t - G.arenaT > 1) { c.rbk = t; const X = wx(p.x), Z = wz(p.y), q = _c1.set(CHARS[s.ch].ac); fxRing(X, Z, 2.6, 4.5, q.r, q.g, q.b); fxLight(X, Z, q, 80); fxSnd('spark', p.x, p.y, 0.8); for (let k = fxN(20); k > 0; k--) pSpawn(0, X + rnd(0.35), Math.random() * 1.6, Z + rnd(0.35), rnd(0.3), 1.8, rnd(0.3), 0.7, 0.13, 0.02, [q.r * 4, q.g * 4, q.b * 4]); }   // volta num facho de luz
      c.alive = true; c.dead = 0; c.g.visible = true; c.x = p.x; c.y = p.y; c.rig.rotation.set(0, 0, 0); c.rig.scale.setScalar(c.sc); c.rig.position.y = 0; if (c.mixer) { c.mixer.stopAllAction(); c.cur = null; c.one = 0; setAnim(c, 'Idle', 0); heroSoot(c, 0); c.px = c.pr = null; c.g.scale.setScalar(1); } }
    if (!s.al && c.alive && V.ph !== 'play' && V.ph !== 'rend') { c.alive = false; c.dead = 0; c.fl = null; c.g.visible = false; c.shield.visible = false; }   // voltou para a sala: ninguem morreu
    if (!s.al && s.ent && c.alive) { c.alive = false; c.dead = 0; c.fl = null; c.g.visible = false; c.shield.visible = false; const X = wx(c.x), Z = wz(c.y); fxRing(X, Z, 2.4, 5, 1, 0.8, 0.3); fxLight(X, Z, 0xffc84a, 90); fxSnd('door', c.x, c.y, 1); for (let k = fxN(22); k > 0; k--) pSpawn(0, X + rnd(0.3), 0.2 + Math.random(), Z + rnd(0.3), rnd(1.4), 1.6 + Math.random() * 2, rnd(1.4), 0.7, 0.12, 0.02, CP.stun); }   // entrou na porta: some no clarão
    if (!s.al && c.alive) { c.alive = false; c.dead = 2.6; c.shield.visible = false; c.rig.visible = true; const X = wx(c.x), Z = wz(c.y); c.dead = V.mode >= 2 ? 1.1 : 3.15; c.fl = { t: 0, x: c.x, y: c.y, cx: Math.round(c.x), cy: Math.round(c.y), d: (Math.random() * 4) | 0, hop: 0 }; Au.noScr = Fala.grito(i); fxSnd('sizzle', c.x, c.y); Au.noScr = false; for (let k = 0; k < 10; k++) pSpawn(1, X + rnd(0.2), 0.5, Z + rnd(0.2), rnd(1.2), 1 + Math.random(), rnd(1.2), 1.1, 0.25, 0.6, 0.1); fxBurst(X, Z, CP.die, 14); onDeath(i); }
    if (c.alive) {
      const dx = p.x - c.x, dy = p.y - c.y;
      if (Math.abs(dx) + Math.abs(dy) > 1.6) { if (CHARS[s.ch].k === 6 && s.cd > 0.3) fxWarp(c.x, c.y, p.x, p.y); else if (t - G.arenaT > 0.5) { fxBurst(wx(c.x), wz(c.y), CP.tele, 10); fxBurst(wx(p.x), wz(p.y), CP.tele, 10); } c.x = p.x; c.y = p.y; if (i !== me && t - G.arenaT > 0.5) fxSnd('tele', c.x, c.y, 0.7); }
      else if (!netRemote(i)) { c.x = p.x; c.y = p.y; } else { const a = netAim(i, dt), k = 1 - Math.exp(-dt * 16); c.x += (a.x - c.x) * k; c.y += (a.y - c.y) * k; }
      c.g.position.set(wx(c.x), 0, wz(c.y));
      if (s.curse && fxRate(fdt, 15)) pSpawn(0, wx(c.x) + rnd(0.25), 1.2 + Math.random() * 0.4, wz(c.y) + rnd(0.25), 0, 0.5, 0, 0.5, 0.1, 0.02, CP.curse); if (s.curse && !c.wasCurse) { fxSnd('curse', c.x, c.y); if (i === me) toast(['', 'Maldição: lento!', 'Maldição: rápido demais!', 'Maldição: sem bombas!', 'Maldição: bombas sem parar!'][s.curse] || 'Maldição!', 1800); } c.wasCurse = s.curse;
      if (s.stun && !c.wasStun) { fxSnd('dizzy', c.x, c.y); if (i === me) Au.buzz([60, 40, 60]); } c.wasStun = s.stun;
      const win = (V.ph === 'rend' || V.ph === 'mend') && !G.replay && V.win >= 0 && (V.win === i || (V.teams && teamOf(i) === teamOf(V.win)));
      const tr = win ? 0 : [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * (1 - Math.exp(-dt * 17)); if (s.stun) { if (fxRate(fdt, 18)) pSpawn(0, wx(c.x) + Math.cos(t * 9) * 0.3, 1.5, wz(c.y) + Math.sin(t * 9) * 0.3, 0, 0.2, 0, 0.35, 0.09, 0.02, CP.stun); } c.g.rotation.y = c.rot;
      const dash = p.dash ? 1 : 0;
      _st.moving = p.m && (V.ph === 'play' || G.replay); _st.dash = dash; _st.win = win; _st.stun = s.stun; _st.sp = speedOf(s); heroState(c, s, _st, i, win, dt, t); animChar(c, _st, fdt, t);
      if (win && i === V.win && !AB.end) trophyDraw(c, t, fdt, V.ph === 'mend'); if (win) { c.g.rotation.y = c.rot + (c.dyaw || 0); if (fxRate(fdt, 20)) pSpawn(0, wx(c.x) + rnd(0.5), 1.9 + Math.random() * 0.5, wz(c.y) + rnd(0.5), rnd(1.2), 1.2 + Math.random(), rnd(1.2), 0.9, 0.09, 0.05, [CP.pink, CP.stun, CP.dash][(Math.random() * 3) | 0]); } if (V.ph === 'play' && s.al && G.ks && (G.ks[i] | 0) >= 2 && fxRate(fdt, 18 + Math.min(2, G.ks[i] - 2) * 12)) { const a = Math.random() * 6.283; pSpawn(0, wx(c.x) + Math.cos(a) * 0.55, 0.15 + Math.random() * 0.3, wz(c.y) + Math.sin(a) * 0.55, Math.cos(a) * 0.4, 1.6 + Math.random() * 0.8, Math.sin(a) * 0.4, 0.55, 0.085, 0.03, G.ks[i] >= 3 ? [4.2, 0.9, 3.2] : [4.2, 2.2, 0.5]); }   // aura de sequência de abates
      c.wasWin = win; { const sw = s.sw ? 1 : 0; if (sw || c.swV) { const q = c.swS || (c.swS = [0, 0]), v = heroSpr(q, 0, sw, 16, 0.35, dt); c.swV = sw || Math.abs(v) + Math.abs(q[1]) > 0.02; c.ckV = c.swV ? v : 0; c.g.scale.setScalar(c.swV ? 1 + v * (0.12 + Math.sin(t * 14) * 0.03) : 1); } if (sw && !c.wasSw) { fxSnd('gulp', c.x, c.y); fxRing(wx(c.x), wz(c.y), 1.6, 3, 0.8, 0.5, 1); } else if (!sw && c.wasSw) { c.gulp = 0; fxSnd('spit', c.x, c.y); for (let q = fxN(6); q > 0; q--) pSpawn(1, wx(c.x) + DX[p.d & 3] * 0.35, 1, wz(c.y) + DY[p.d & 3] * 0.35, DX[p.d & 3] * 2.5 + rnd(0.8), 0.6, DY[p.d & 3] * 2.5 + rnd(0.8), 0.45, 0.14, 0.3, 0.7); } if (sw && fxRate(fdt, 7)) pSpawn(1, wx(c.x) + rnd(0.15), 1.75, wz(c.y), rnd(0.2), 0.9, 0, 0.6, 0.1, 0.24, 0.3); c.wasSw = sw; }
      if (dash && fxRate(fdt, 42)) pSpawn(0, wx(c.x) + rnd(0.15), 0.25, wz(c.y) + rnd(0.15), 0, 0.4, 0, 0.3, 0.16, 0.02, CP.dash);
      if (c.hadShield && !s.shield) { if (s.inv) { fxSnd('clang', c.x, c.y); fxShieldBreak(c); c.shB = 4; actOnce(c, 'Block', 0.45); } else fxSnd('shdown', c.x, c.y, 0.7); } if (!c.hadShield && s.shield) { c.shT = t; if (t - G.arenaT > 0.5 && !G.replay) { fxSnd('shield', c.x, c.y, 0.9); fxShieldUp(c); } } c.hadShield = !!s.shield; c.shield.visible = !!s.shield && !(s.tsh && s._shT - Sim.time < 0.7 && Math.sin(t * 30) > 0.3); if (s.shield) { const u = Math.min(1, (t - (c.shT || 0)) * 4.5); c.shield.scale.setScalar((c.mixer ? 0.72 : 0.62) * (1 + (1 - u) * 0.5 * Math.cos(u * 8)) + Math.sin(t * 5) * 0.02); qA(wx(c.x), 0.05, wz(c.y), 1.5, 0.35, 0.8, 1, 0.5, t, 1, 0); }
      heroFx(c, s, i, me, p, t, fdt);
      c.rig.visible = true; if (s.inv && !dash && V.ph === 'play' && !((s.star || 0) > Sim.time) && !(s.stL > 0)) { const a = 0.55 + 0.45 * Math.sin(t * 9), X = wx(c.x), Z = wz(c.y); qA(X, 0.62, Z, 1.9, 0.55, 0.85, 1, 0.42 * a, 0, 0, 1); qA(X, 0.05, Z, 1.5 + 0.12 * Math.sin(t * 9), 0.55, 0.85, 1, 0.85, 0, 1, 0); } ring = true; tag = !win;
    } else if (s.rev && c.dead <= 0.05) {
      heroSoot(c, 0);
      c.g.visible = c.rig.visible = true; c.rig.rotation.set(0, 0, 0); c.rig.position.y = 0; c.rig.scale.setScalar(c.sc * 0.85); tag = true; gy = 0.62;
      if (Math.abs(p.x - c.x) + Math.abs(p.y - c.y) > 3 || !netRemote(i)) { c.x = p.x; c.y = p.y; } else { const k = 1 - Math.exp(-dt * 16); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k; }
      gy = cenBorderY(c.x, c.y); c.g.position.set(wx(c.x), gy, wz(c.y)); const tr = [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * Math.min(1, dt * 14); c.g.rotation.y = c.rot;
      if (c.mixer && c.curName === 'Death_A') { c.mixer.stopAllAction(); c.cur = null; c.one = 0; } _st.moving = p.m; _st.dash = 0; _st.win = 0; _st.stun = 0; heroState(c, s, _st, i, false, dt, t); _st.lose = 0; animChar(c, _st, fdt, t); c.rig.scale.multiplyScalar(0.85);
    } else if (c.dead > 0) {   // pega fogo e sai correndo gritando pelos corredores, ate cair torrado
      c.dead -= fdt; if (V.mode >= 2 && V.ph === 'play' && c.dead < 0.34) c.dead = 0.34; const fl = c.fl || (c.fl = { t: 0, x: c.x, y: c.y, cx: Math.round(c.x), cy: Math.round(c.y), d: 0, hop: 0 }), P0 = c.g.position; fl.t += fdt;
      if (c.dead > 1.1) {
        let step = 4.8 * fdt, guard = 0;   // corre de casa em casa so por onde da para passar; na encruzilhada escolhe um lado qualquer, sem voltar
        while (step > 1e-4 && guard++ < 4) {
          const dx = fl.cx - fl.x, dy = fl.cy - fl.y, dist = Math.abs(dx) + Math.abs(dy);
          if (dist < 1e-3) { const op = []; for (let d = 0; d < 4; d++) { const nx = fl.cx + DX[d], ny = fl.cy + DY[d]; if (inb(nx, ny) && V.grid[idx(nx, ny)] === EMPTY && d !== ((fl.d + 2) & 3)) op.push(d); } const bk = (fl.d + 2) & 3, bx = fl.cx + DX[bk], by = fl.cy + DY[bk]; if (!op.length && inb(bx, by) && V.grid[idx(bx, by)] === EMPTY) op.push(bk); if (!op.length) break; fl.d = op.includes(fl.d) && Math.random() < 0.55 ? fl.d : op[(Math.random() * op.length) | 0]; fl.cx += DX[fl.d]; fl.cy += DY[fl.d]; continue; }
          const m = Math.min(step, dist); fl.x += Math.sign(dx) * m; fl.y += Math.sign(dy) * m; step -= m;
        }
        const ox = P0.x, oz = P0.z, wob = Math.sin(fl.t * 21) * 0.1; P0.x = wx(fl.x) + (DY[fl.d] ? wob : 0); P0.z = wz(fl.y) + (DX[fl.d] ? wob : 0); P0.y = 0;
        if (Math.abs(P0.x - ox) + Math.abs(P0.z - oz) > 1e-4) { let dr = Math.atan2(P0.x - ox, P0.z - oz) - c.g.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.g.rotation.y += dr * Math.min(1, fdt * 18); }
        if (fl.hop <= 0 && Math.random() < fdt * 1.6) fl.hop = 0.34; if (fl.hop > 0) fl.hop -= fdt;   // pulinho de quem queimou o traseiro
        const hop = fl.hop > 0 ? Math.sin((1 - fl.hop / 0.34) * Math.PI) : 0;
        if (c.mixer) { _st.moving = true; _st.dash = 0; _st.win = false; _st.stun = 0; _st.lose = 0; _st.ice = 0; _st.sw = 0; _st.pot = 0; _st.burn = 1; _st.xx = 0; _st.rdt = dt; _st.tilt = 0.6; _st.sp = 6; c.one = 0; heroClip(c, _st); animChar(c, _st, fdt, t); _st.burn = 0; }
        c.rig.position.y = Math.abs(Math.sin(fl.t * 19)) * 0.09 + hop * 0.75; c.rig.rotation.set(-0.2 + Math.sin(fl.t * 19) * 0.08 + hop * 0.35, 0, Math.sin(fl.t * 13) * 0.2); { const q = 1 + Math.sin(fl.t * 19) * 0.07 + hop * 0.12; c.rig.scale.set(c.sc / Math.sqrt(q), c.sc * q, c.sc / Math.sqrt(q)); }
        const ry = c.rig.position.y, bx = P0.x - Math.sin(c.g.rotation.y) * 0.22, bz = P0.z - Math.cos(c.g.rotation.y) * 0.22; fl.pa = (fl.pa || 0) + fdt * 30; const tk = Math.min(3, fl.pa | 0), nf = tk, up = Math.max(0, -Math.cos(c.g.rotation.y)), fz = 1 - 0.45 * up; fl.pa -= fl.pa | 0;
        for (let q = 0; q < nf; q++) { const a = Math.random() * 6.283; pSpawn(0, P0.x + Math.cos(a) * 0.36, ry + 0.25 + Math.random() * 0.7, P0.z - 0.12 - Math.abs(Math.sin(a)) * 0.3, rnd(0.5), 1.6 + Math.random() * 1.4, -Math.random() * 0.5, 0.3 + Math.random() * 0.16, 0.13, 0.03, 0); }   // labaredas em volta, por trás da silhueta: o boneco aparece sempre inteiro
        if (tk) pSpawn(0, bx + rnd(0.1), ry + 0.42 - 0.2 * up, bz + rnd(0.1) + 0.12 * up, rnd(0.4) - Math.sin(c.g.rotation.y) * 1.2, 1.5, rnd(0.4) - Math.cos(c.g.rotation.y) * 1.2, 0.36, 0.2 * fz, 0.04, 0);   // traseiro em chamas, com rastro
        if (tk && Math.random() < 0.8) pSpawn(1, bx, ry + 1.5, bz, rnd(0.3), 1.1, rnd(0.3), 1.3, 0.22, 0.7, 0.07);                                                                          // rastro de fumaca preta
        if (tk && Math.random() < 0.5) pSpawn(0, P0.x, ry + 1.2, P0.z, rnd(2.5), 2 + Math.random() * 2, rnd(2.5), 0.6, 0.05, 0.01, 1);                                                      // fagulhas
        const fk = 0.75 + 0.25 * Math.sin(t * 37) * Math.sin(t * 23); qA(P0.x, ry + 0.75, P0.z - 0.5, 2.0, 1.0, 0.5, 0.1, 0.26 * fk, t * 3, 0, 1); qA(P0.x, 0.05, P0.z, 3.2, 1.0, 0.5, 0.12, 0.5 * fk, 0, 0, 0);
        if (Math.random() < fdt * 5) fxScorch(P0.x, P0.z, 0.5);   // pegadas queimadas
      } else {   // cai de cara, torrado, soltando fumaca
        if (!fl.end) { fl.end = 1; for (let q = 0; q < 9; q++) { const a = q * 0.698; pSpawn(1, P0.x + Math.cos(a) * 0.45, 0.35, P0.z + Math.sin(a) * 0.45, Math.cos(a) * 1.7, 0.5 + Math.random() * 0.5, Math.sin(a) * 1.7, 0.75, 0.2, 0.5, 0.06); } fxScorch(P0.x, P0.z, 1.5); Au.play('thud'); G.shake = Math.max(G.shake, 0.18); }
        heroToast(c, fl, clamp(1 - c.dead / 1.1, 0, 1), dt, fdt, t);
        if (Math.random() < fdt * 9) pSpawn(1, P0.x + rnd(0.3), c.rig.position.y + (fl.hit ? 0.35 : 1.5), P0.z + (fl.hit ? -0.4 : -0.1), rnd(0.2), 1.0, -0.2, 0.9, 0.09, 0.3, 0.07); if (c.dead < 0.13 && !fl.pf) { fl.pf = 1; for (let q = 0; q < 8; q++) { const a = q * 0.785; pSpawn(1, P0.x + Math.cos(a) * 0.2, 0.3, P0.z - 0.1 + Math.sin(a) * 0.2, Math.cos(a) * 1.1, 0.8, Math.sin(a) * 1.1, 0.6, 0.22, 0.4, 0.75); } }
      }
      if (c.dead <= 0) { c.g.visible = false; c.fl = null; }
    }
    // sombra de contato, anel do jogador e seta sobre a cabeça (tudo no lote de quads: nenhum draw call por boneco)
    if (c.g.visible) {
      const X = c.g.position.x, Z = c.g.position.z, k = c.c3, own = i === me && G.inGame; if (Vit.run) ring = tag = false;
      qN(X, 0.021, Z, gy ? 0.8 : 1.2, 0, 0, 0, gy ? 0.3 : (c.alive ? 0.62 : 0.3), 0, 0, 0);
      if (ring) { if (own) { const ph = (t * 0.9) % 1, nv = V.ph === 'count' || t - (c.rbk || -9) < 2.2; if (nv) { qA(X, 0.03, Z, 1.9, k.r, k.g, k.b, 0.45, 0, 0, 0); qN(X, 0.027, Z, 1.2 + ph * 1.1, 1, 1, 1, 0.7 * (1 - ph), 0, 1, 0); } qN(X, 0.029, Z, 1.2, 1, 1, 1, 0.8, 0, 1, 0); qN(X, 0.03, Z, 1.1, k.r, k.g, k.b, 1, 0, 1, 0); } else qN(X, 0.027, Z, 1.08, k.r, k.g, k.b, 0.95, 0, 1, 0); }
      if (tag && !(V.mode === 1 && V.pot && V.pot.h === i)) { const ty = (c.tagY || 1.5) + gy + Math.sin(t * 4 + c.ch) * 0.04; if (own) { const b = Math.abs(Math.sin(t * 3.2)) * 0.14; qN(X, ty + 0.16 + b, Z, 0.56, 1, 1, 1, 1, 0, 2, 1); qN(X, ty + 0.17 + b, Z, 0.4, k.r, k.g, k.b, 1, 0, 2, 1); } else qN(X, ty, Z, 0.27, k.r, k.g, k.b, 1, 0, 2, 1); }
    }
    // rótulos
    if (s.e[0] !== G.eSeen[i]) { if (s.e[0] > G.eSeen[i]) { const ei = clamp(s.e[1] | 0, 0, EMOTES.length - 1); G.emoT[i] = ei === 4 ? 3.2 : 2.4; lab.innerHTML = EMOI[ei]; lab.className = 'lab emo'; if (ei >= 4 && t - G.arenaT > 0.5 && !(ei === 5 && Fala.snd('risada', 0.35))) Au.play('evil'); } G.eSeen[i] = s.e[0]; }
    let show = false;
    if (G.emoT[i] > 0) { G.emoT[i] -= dt; show = c.g.visible; }
    else if (i === me && c.alive && G.youT > 0 && G.inGame) { if (lab.textContent !== 'VOCÊ') { lab.textContent = 'VOCÊ'; lab.className = 'lab you'; } show = true; }
    else if (i !== me && c.alive && G.youT > 0 && G.inGame && s.k === 'h' && s.nm) { const nm = String(s.nm).slice(0, 12); if (lab.textContent !== nm || lab.className !== 'lab you') { lab.textContent = nm; lab.className = 'lab you'; } show = true; }   // começo da rodada: quem é quem na sala
    if (show && !(V.mode === 1 && V.pot && V.pot.h === i && !(G.emoT[i] > 0))) { _v.set(wx(c.x), 2.0, wz(c.y)).project(cam); lab.style.display = 'block'; lab.style.transform = `translate(${((_v.x + 1) / 2 * G.w).toFixed(1)}px,${((1 - _v.y) / 2 * G.h).toFixed(1)}px) translate(-50%,-100%)`; } else lab.style.display = 'none';
  }
}
function gfxRender() { if (G.comp) G.comp.render(); else ren.render(scene, cam); }
