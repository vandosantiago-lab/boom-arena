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
  { sky: [0x2b2620, 0x6a5540, 0x1d1b19], fog: 0x4a3f33, sun: 0xffe0aa, sunI: 2.7, sunPos: [-6, 13, -4], hemi: [0xffdcaa, 0x4a4540, 0.8], exp: 1.02 },
  { sky: [0x2f8fe8, 0xd8f2ff, 0xd9c08a], fog: 0xbfe6f5, sun: 0xfff1d0, sunI: 2.9, sunPos: [7, 12, -5], hemi: [0xbfe3ff, 0xd9c08a, 0.3], exp: 0.86 },
  { sky: [0x3f9be8, 0xd0f0ff, 0x4fae45], fog: 0xb8e4f0, sun: 0xfff6e0, sunI: 2.9, sunPos: [6, 13, -6], hemi: [0xd8f0ff, 0x4f9a3f, 0.38], exp: 0.92 },
  { sky: [0x5aa6e0, 0xffd9a0, 0xe0a860], fog: 0xf2c594, sun: 0xffc98a, sunI: 3.3, sunPos: [-10, 7, -3.5], hemi: [0xffe0b0, 0xc98a50, 0.32], exp: 0.86 },
  { sky: [0x27406e, 0x8fa3c4, 0x3a4a44], fog: 0x6d7f9c, sun: 0xe6e9ff, sunI: 2.5, sunPos: [-6, 11, -7], hemi: [0xb4c0e0, 0x454a52, 0.46], exp: 0.94 },
  { sky: [0x6fa8dc, 0xe8f4ff, 0xdfeaf5], fog: 0xdcebf7, sun: 0xfff6ea, sunI: 2.7, sunPos: [-8, 8, -5], hemi: [0xe6f2ff, 0xa9c4dc, 0.5], exp: 0.9 },      // Gelo: manha fria e clara
  { sky: [0x2a7fd6, 0xbfe6ff, 0x1f6fa0], fog: 0x9fd3ee, sun: 0xfff2d2, sunI: 3.1, sunPos: [8, 11, -4], hemi: [0xcfeaff, 0x2f6f96, 0.34], exp: 0.9 },     // Navio: mar aberto ao sol
  { sky: [0x070b1c, 0x1a2244, 0x10131c], fog: 0x141a30, sun: 0xc4d2ff, sunI: 2.0, sunPos: [-5, 12, -6], hemi: [0x8a9ad8, 0x4a4038, 1.05], exp: 1.3 },  // Cidade: noite, luar azulado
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

function paintFloor(m, tiles) {
  const S = 72, c = cv(GW * S, GH * S), x = c.getContext('2d'), r = mulberry(77 + m), W = c.width, H = c.height, h2 = S / 2;
  const chk = (a, b) => { for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { x.fillStyle = (cx + cy) & 1 ? a : b; x.fillRect(cx * S, cy * S, S, S); } };
  const grid = col => { x.strokeStyle = col; x.lineWidth = 1.5; for (let i = 0; i <= GW; i++) { x.beginPath(); x.moveTo(i * S, 0); x.lineTo(i * S, H); x.stroke(); } for (let i = 0; i <= GH; i++) { x.beginPath(); x.moveTo(0, i * S); x.lineTo(W, i * S); x.stroke(); } };
  if (m === 0) {          // FABRICA: piso de concreto polido com juntas, manchas de oleo e faixas de seguranca ao longo das esteiras
    x.fillStyle = '#8b8e94'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(255,255,255,.1)', 'rgba(0,0,0,.14)', 'rgba(120,110,90,.1)'], 40, 150); chk('rgba(0,0,0,.05)', 'rgba(255,255,255,.04)');
    for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.2)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    grid('rgba(0,0,0,.22)'); for (let i = 0; i < 16; i++) crack(x, r, r() * W, r() * H, 8 + r() * 8, 7, 'rgba(20,20,24,.5)', 1.2);
    for (let i = 0; i < 12; i++) { const px = r() * W, py = r() * H, g = x.createRadialGradient(px, py, 2, px, py, 16 + r() * 26); g.addColorStop(0, 'rgba(20,16,10,.5)'); g.addColorStop(1, 'rgba(20,16,10,0)'); x.fillStyle = g; x.fillRect(px - 50, py - 50, 100, 100); }
    for (const ry of [4, 6]) for (const yy of [ry * S - 5, ry * S + S - 3]) for (let k = 0; k < W / 16; k++) { x.fillStyle = k & 1 ? '#17181b' : '#f2c400'; x.beginPath(); x.moveTo(k * 16, yy); x.lineTo(k * 16 + 16, yy); x.lineTo(k * 16 + 22, yy + 8); x.lineTo(k * 16 + 6, yy + 8); x.fill(); }
  } else if (m === 99) {   // gramado denso (mapa antigo)
    x.fillStyle = '#4b9c39'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 70, ['rgba(215,240,120,.12)', 'rgba(10,70,20,.16)', 'rgba(120,200,80,.12)'], 40, 130);
    chk('rgba(0,45,0,.15)', 'rgba(255,255,170,.06)');
    blades(x, W, H, r, 9500, ['rgba(20,85,25,.3)', 'rgba(175,232,112,.26)', 'rgba(255,255,200,.16)', 'rgba(60,140,50,.3)'], 4, 9, 4);
    for (let i = 0; i < 55; i++) { const px = r() * W, py = r() * H, cl = r() < 0.5 ? 'rgba(255,255,255,.85)' : 'rgba(255,225,90,.85)'; x.fillStyle = cl; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.57) * 2.2, py + Math.sin(k * 1.57) * 2.2, 1.5, 0, 7); x.fill(); } x.fillStyle = 'rgba(240,160,40,.9)'; x.beginPath(); x.arc(px, py, 1.2, 0, 7); x.fill(); }
    grid('rgba(0,30,0,.1)');
  } else if (m === 1) {   // areia com ondulações, grãos e conchas
    x.fillStyle = '#e5c88f'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(255,240,200,.16)', 'rgba(150,105,50,.12)'], 40, 140);
    chk('rgba(120,80,30,.07)', 'rgba(255,255,255,.04)');
    for (let i = 0; i < 80; i++) { const y0 = r() * H, ph = r() * 6, x0 = r() * W * 0.7, x1 = x0 + 120 + r() * 260; for (const q of [[0, 'rgba(140,95,45,.16)'], [2, 'rgba(255,246,215,.2)']]) { x.strokeStyle = q[1]; x.lineWidth = 1.6; x.beginPath(); for (let px = x0; px <= x1; px += 10) x.lineTo(px, y0 + q[0] + Math.sin(px * 0.035 + ph) * 4); x.stroke(); } }
    for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,250,225,.3)' : 'rgba(120,85,40,.2)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    for (let i = 0; i < 34; i++) { const px = r() * W, py = r() * H, a = r() * 6; x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.7)' : 'rgba(225,150,130,.6)'; x.beginPath(); x.ellipse(px, py, 2.4 + r() * 2.6, 1.7 + r() * 1.6, a, 0, 7); x.fill(); x.strokeStyle = 'rgba(120,80,60,.35)'; x.lineWidth = 0.7; x.stroke(); }
    grid('rgba(110,70,20,.09)');
  } else if (m === 2) {   // gramado aparado em faixas
    x.fillStyle = '#56b446'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < GW; i++) { x.fillStyle = i & 1 ? 'rgba(255,255,190,.13)' : 'rgba(0,60,10,.12)'; x.fillRect(i * S, 0, S, H); }
    for (let j = 0; j < GH; j++) if (j & 1) { x.fillStyle = 'rgba(0,50,0,.07)'; x.fillRect(0, j * S, W, S); }
    blotch(x, W, H, r, 40, ['rgba(225,250,140,.08)', 'rgba(10,80,20,.08)'], 50, 120);
    blades(x, W, H, r, 8000, ['rgba(25,100,30,.22)', 'rgba(190,240,130,.2)', 'rgba(255,255,210,.12)'], 3, 6, 1.5);
    for (let i = 0; i < 70; i++) { const px = r() * W, py = r() * H; x.fillStyle = 'rgba(255,255,255,.92)'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.257) * 2.4, py + Math.sin(k * 1.257) * 2.4, 1.5, 0, 7); x.fill(); } x.fillStyle = '#ffd23d'; x.beginPath(); x.arc(px, py, 1.4, 0, 7); x.fill(); }
    grid('rgba(0,40,0,.1)');
  } else if (m === 5) {   // neve fofa com brilho e pegadas
    x.fillStyle = '#eef4fa'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 70, ['rgba(255,255,255,.5)', 'rgba(150,185,220,.2)', 'rgba(190,215,240,.22)'], 40, 150); chk('rgba(120,160,205,.07)', 'rgba(255,255,255,.06)');
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.6 ? 'rgba(255,255,255,.8)' : 'rgba(140,180,225,.35)'; x.fillRect(r() * W, r() * H, 1.4, 1.4); }
    for (let i = 0; i < 26; i++) { const px = r() * W, py = r() * H, a = r() * 6.28; for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(120,155,200,.28)'; x.beginPath(); x.ellipse(px + Math.cos(a) * k * 15 + (k & 1 ? 5 : -5), py + Math.sin(a) * k * 15, 4.5, 3, a, 0, 7); x.fill(); } }
  } else if (m === 6) {   // conves de tabuas gastas pelo sal
    planks(x, 0, 0, W, H, r, GH * 2, [150, 108, 66], false, true); blotch(x, W, H, r, 50, ['rgba(255,225,170,.16)', 'rgba(40,22,8,.2)'], 40, 130);
    for (let i = 0; i < 1800; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,240,210,.16)' : 'rgba(40,20,5,.2)'; x.fillRect(r() * W, r() * H, 1 + r() * 9, 1.2); }
    x.strokeStyle = 'rgba(30,16,6,.5)'; x.lineWidth = 2; for (let i = 1; i < GW; i += 3) { x.beginPath(); x.moveTo(i * S, 0); x.lineTo(i * S, H); x.stroke(); }
  } else if (m === 7) {   // asfalto molhado, com faixa central e travessia
    x.fillStyle = '#474c57'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(120,130,150,.14)', 'rgba(0,0,0,.25)', 'rgba(90,100,125,.12)'], 40, 150); chk('rgba(0,0,0,.08)', 'rgba(255,255,255,.025)');
    for (let i = 0; i < 4200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(200,205,215,.2)' : 'rgba(0,0,0,.3)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    for (let i = 0; i < 22; i++) crack(x, r, r() * W, r() * H, 10 + r() * 10, 7, 'rgba(8,9,12,.6)', 1.4);
    const ly = CAR_Y * S; x.fillStyle = '#2c2f36'; x.fillRect(0, ly, W, S); x.fillStyle = '#e8c53a'; x.fillRect(0, ly + 1, W, 3); x.fillRect(0, ly + S - 4, W, 3);
    x.fillStyle = 'rgba(240,240,236,.85)'; for (let i = 0; i < GW; i++) x.fillRect(i * S + 14, ly + S / 2 - 3, S - 28, 6);
    for (const cx of [0, GW - 1]) for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(240,240,236,.9)'; x.fillRect(cx * S + 6, ly + 6 + k * 13, S - 12, 7); }
    for (let i = 0; i < 9; i++) { const px = r() * W, py = r() * H, g = x.createRadialGradient(px, py, 2, px, py, 40 + r() * 40); g.addColorStop(0, 'rgba(255,190,90,.16)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = g; x.fillRect(px - 90, py - 90, 180, 180); }
  } else if (m === 3) {   // terra rachada com areia
    x.fillStyle = '#d8a262'; x.fillRect(0, 0, W, H); blotch(x, W, H, r, 60, ['rgba(255,225,160,.2)', 'rgba(150,85,35,.16)', 'rgba(235,170,100,.16)'], 40, 150);
    chk('rgba(110,55,10,.09)', 'rgba(255,240,200,.05)');
    const g = 31, nx = Math.ceil(W / g) + 2, ny = Math.ceil(H / g) + 2, px = [], py = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { px.push((i - 0.5) * g + (r() - 0.5) * g * 0.72); py.push((j - 0.5) * g + (r() - 0.5) * g * 0.72); }
    x.lineCap = 'round'; const ln = (a, b) => { const lw = 1.2 + r() * 1.5; x.strokeStyle = 'rgba(255,232,185,.3)'; x.lineWidth = lw; x.beginPath(); x.moveTo(px[a] + 1.4, py[a] + 1.6); x.lineTo(px[b] + 1.4, py[b] + 1.6); x.stroke(); x.strokeStyle = 'rgba(78,42,14,.6)'; x.beginPath(); x.moveTo(px[a], py[a]); x.lineTo(px[b], py[b]); x.stroke(); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * nx + i; if (i + 1 < nx && r() < 0.86) ln(a, a + 1); if (j + 1 < ny && r() < 0.86) ln(a, a + nx); }
    for (let i = 0; i < 3000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,240,205,.26)' : 'rgba(110,60,25,.2)'; x.fillRect(r() * W, r() * H, 1.5, 1.5); }
    blotch(x, W, H, r, 26, ['rgba(250,215,150,.5)'], 30, 80);
    for (let i = 0; i < 40; i++) { x.fillStyle = r() < 0.5 ? 'rgba(120,85,60,.7)' : 'rgba(170,130,95,.7)'; x.beginPath(); x.ellipse(r() * W, r() * H, 2 + r() * 3, 1.6 + r() * 2, r() * 3, 0, 7); x.fill(); }
    grid('rgba(90,45,10,.1)');
  } else {                // lajes de pedra com musgo
    x.fillStyle = '#4a515c'; x.fillRect(0, 0, W, H);
    const st = (a, b, w, h) => { const g = 150 + r() * 44, t = (r() - 0.5) * 12; x.fillStyle = `rgb(${(g + 6 + t) | 0},${(g + 2) | 0},${(g - 6 - t) | 0})`; rr(x, a + 2, b + 2, w - 4, h - 4, 5); x.fill(); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(a + 5, b + 3, w - 10, 2.5); x.fillRect(a + 3, b + 5, 2.5, h - 10); x.fillStyle = 'rgba(0,0,0,.26)'; x.fillRect(a + 5, b + h - 5.5, w - 10, 2.5); x.fillRect(a + w - 5.5, b + 5, 2.5, h - 10); if (r() < 0.25) crack(x, r, a + w * (0.2 + r() * 0.6), b + h * (0.2 + r() * 0.6), 5, 6, 'rgba(30,34,40,.5)', 1.3); };
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { const k = r(), a = cx * S, b = cy * S; if (k < 0.34) st(a, b, S, S); else if (k < 0.6) { st(a, b, S, h2); st(a, b + h2, S, h2); } else if (k < 0.86) { st(a, b, h2, S); st(a + h2, b, h2, S); } else { st(a, b, h2, h2); st(a + h2, b, h2, h2); st(a, b + h2, S, h2); } }
    speck(x, W, H, 7000, r, 0.03, 0.1, 1, 3);
    blotch(x, W, H, r, 110, ['rgba(70,120,45,.34)', 'rgba(95,140,55,.26)', 'rgba(50,95,40,.3)'], 8, 30);
    for (let i = 0; i <= GW; i++) for (let k = 0; k < 9; k++) if (r() < 0.5) blotch(x, 8, 30, r, 1, ['rgba(70,125,45,.5)'], 5, 11, i * S - 4, r() * H);
    for (let j = 0; j <= GH; j++) for (let k = 0; k < 11; k++) if (r() < 0.5) blotch(x, 30, 8, r, 1, ['rgba(70,125,45,.5)'], 5, 11, r() * W, j * S - 4);
    chk('rgba(0,0,20,.1)', 'rgba(255,255,255,.03)');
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
  for (const s of tiles.ice || []) {   // poca de gelo: azul vidrado com riscos e brilho
    const a = s[0] * S, b = s[1] * S, g = x.createLinearGradient(a, b, a + S, b + S); g.addColorStop(0, '#d6f4ff'); g.addColorStop(0.5, '#8fd2f2'); g.addColorStop(1, '#5fb4e2');
    x.fillStyle = g; rr(x, a + 1, b + 1, S - 2, S - 2, 12); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2.5; rr(x, a + 3, b + 3, S - 6, S - 6, 10); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { const o = 10 + k * 16; x.beginPath(); x.moveTo(a + o, b + 12); x.lineTo(a + o + 22, b + 34); x.stroke(); }
    crack(x, r, a + S * (0.3 + r() * 0.4), b + S * (0.3 + r() * 0.4), 6, 7, 'rgba(40,110,170,.55)', 1.3);
  }
  if (LANE[m] != null && m !== 7) { const ly = LANE[m] * S; x.fillStyle = m === 3 ? 'rgba(110,62,26,.5)' : 'rgba(120,160,200,.45)'; x.fillRect(0, ly + 3, W, S - 6);
    for (let i = 0; i < 150; i++) { const px = r() * W, py = ly + 8 + r() * (S - 16); if (m === 3) { x.fillStyle = 'rgba(60,30,10,.55)'; x.beginPath(); x.ellipse(px, py, 4, 2.6, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(px + 7, py + 1, 4, 2.6, 0, 0, 7); x.fill(); } else { x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(px, py, 10 + r() * 22, 1.6); } }
    x.fillStyle = m === 3 ? 'rgba(60,30,10,.6)' : 'rgba(70,110,160,.55)'; x.fillRect(0, ly + 2, W, 3); x.fillRect(0, ly + S - 5, W, 3); }
  for (const s of tiles.spk) { const a = s[0] * S, b = s[1] * S; x.fillStyle = '#1d2026'; rr(x, a + 6, b + 6, S - 12, S - 12, 6); x.fill(); x.strokeStyle = '#d32f2f'; x.lineWidth = 3.5; rr(x, a + 8, b + 8, S - 16, S - 16, 5); x.stroke(); x.fillStyle = '#07070a'; for (const q of [[0.29, 0.29], [0.71, 0.29], [0.5, 0.5], [0.29, 0.71], [0.71, 0.71]]) { x.beginPath(); x.arc(a + q[0] * S, b + q[1] * S, S * 0.095, 0, 7); x.fill(); x.strokeStyle = 'rgba(190,200,215,.45)'; x.lineWidth = 1.5; x.stroke(); } }
  for (const s of tiles.tele) for (const q of [[s[0], s[1]], [s[2], s[3]]]) { x.fillStyle = '#12151c'; x.beginPath(); x.arc(q[0] * S + h2, q[1] * S + h2, S * 0.43, 0, 7); x.fill(); x.strokeStyle = '#aeb6c4'; x.lineWidth = 4; x.stroke(); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 2; x.beginPath(); x.arc(q[0] * S + h2, q[1] * S + h2, S * 0.47, 0, 7); x.stroke(); }
  for (const s of tiles.conv) { x.fillStyle = '#17191d'; x.fillRect(s[0] * S + 2, s[1] * S + 2, S - 4, S - 4); }
  return c;
}

// --- texturas dos pilares (256²) ---
function texPillar(m) {
  if (m === 0) return texPillar(7);
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(31 + m);
  if (m === 5) {   // bloco de gelo azulado
    const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#e2f6ff'); g.addColorStop(0.5, '#9ad4f0'); g.addColorStop(1, '#5aa6d6'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    blotch(x, 256, 256, r, 14, ['rgba(255,255,255,.35)', 'rgba(40,110,170,.2)'], 30, 90); for (let i = 0; i < 9; i++) crack(x, r, r() * 256, r() * 256, 9, 14, 'rgba(255,255,255,.7)', 1.6);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0, 0, 256, 18); x.fillRect(0, 0, 18, 256); x.fillStyle = 'rgba(20,70,120,.3)'; x.fillRect(0, 238, 256, 18); x.fillRect(238, 0, 18, 256); return c;
  }
  if (m === 6) {   // cabeco de madeira escura com cintas de ferro
    planks(x, 0, 0, 256, 256, r, 5, [104, 68, 40], true, false); blotch(x, 256, 256, r, 10, ['rgba(255,220,170,.12)', 'rgba(20,10,4,.25)'], 20, 70);
    for (const y of [28, 206]) { x.fillStyle = '#2b2d33'; x.fillRect(0, y, 256, 22); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, y, 256, 3); for (let i = 0; i < 6; i++) { x.fillStyle = '#8a8f9a'; x.beginPath(); x.arc(i * 42.7 + 21, y + 11, 4, 0, 7); x.fill(); } }
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 252); return c;
  }
  if (m === 7) {   // bloco de concreto com faixa amarela e preta
    x.fillStyle = '#8f949c'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 14, ['rgba(255,255,255,.1)', 'rgba(20,25,35,.18)'], 30, 90); speck(x, 256, 256, 3000, r, 0.04, 0.14, 1, 4);
    x.save(); x.beginPath(); x.rect(0, 168, 256, 56); x.clip(); x.fillStyle = '#f2c21f'; x.fillRect(0, 168, 256, 56); x.fillStyle = '#17181c'; for (let i = -2; i < 9; i++) { x.beginPath(); x.moveTo(i * 44, 224); x.lineTo(i * 44 + 22, 224); x.lineTo(i * 44 + 66, 168); x.lineTo(i * 44 + 44, 168); x.fill(); } x.restore();
    x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(0, 0, 256, 14); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 242, 256, 14); return c;
  }
  if (m === 0) {          // pedra talhada com musgo
    x.fillStyle = '#9da1a8'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 14, ['rgba(255,255,255,.12)', 'rgba(40,45,55,.14)'], 30, 90); speck(x, 256, 256, 3200, r, 0.04, 0.14, 1, 4);
    x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(0, 0, 256, 16); x.fillRect(0, 0, 16, 256); x.fillStyle = 'rgba(15,20,30,.34)'; x.fillRect(0, 240, 256, 16); x.fillRect(240, 0, 16, 256);
    x.strokeStyle = 'rgba(20,25,35,.45)'; x.lineWidth = 3; x.strokeRect(22, 22, 212, 212); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 2; x.strokeRect(25, 25, 212, 212);
    for (let i = 0; i < 150; i++) { const px = 30 + r() * 196, py = 30 + r() * 196; x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.14)' : 'rgba(20,25,35,.16)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 7, py - 5); x.stroke(); }
    for (let i = 0; i < 4; i++) crack(x, r, 40 + r() * 176, 40 + r() * 176, 6, 13, 'rgba(25,28,36,.5)', 1.8);
    blotch(x, 256, 70, r, 26, ['rgba(70,125,45,.75)', 'rgba(95,150,55,.6)', 'rgba(50,100,40,.7)'], 10, 34, 0, 196); blotch(x, 256, 256, r, 10, ['rgba(80,135,50,.5)'], 8, 26);
  } else if (m === 1) {   // granito pintalgado
    x.fillStyle = '#8f8a82'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 16, ['rgba(255,245,230,.16)', 'rgba(50,45,40,.16)'], 30, 90);
    for (let i = 0; i < 2600; i++) { const k = r(); x.fillStyle = k < 0.45 ? `rgba(40,36,34,${0.25 + r() * 0.4})` : k < 0.85 ? `rgba(240,235,225,${0.25 + r() * 0.4})` : `rgba(190,120,90,${0.2 + r() * 0.3})`; x.beginPath(); x.arc(r() * 256, r() * 256, 0.6 + r() * 1.8, 0, 7); x.fill(); }
    for (let i = 0; i < 5; i++) crack(x, r, r() * 256, r() * 256, 9, 16, 'rgba(250,245,235,.25)', 1.5);
  } else if (m === 2) {   // cerca-viva
    x.fillStyle = '#256b2c'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 20, ['rgba(120,200,80,.18)', 'rgba(5,40,15,.25)'], 20, 70);
    for (let i = 0; i < 1500; i++) { const px = r() * 256, py = r() * 256, a = r() * 6.28, k = r(); x.fillStyle = k < 0.3 ? 'rgba(18,70,26,.9)' : k < 0.7 ? 'rgba(52,134,50,.9)' : 'rgba(110,186,72,.9)'; x.beginPath(); x.ellipse(px, py, 5.5 + r() * 3, 2.6 + r() * 1.4, a, 0, 7); x.fill(); x.strokeStyle = 'rgba(10,45,15,.35)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(px - Math.cos(a) * 5, py - Math.sin(a) * 5); x.lineTo(px + Math.cos(a) * 5, py + Math.sin(a) * 5); x.stroke(); }
    const g = x.createRadialGradient(128, 128, 80, 128, 128, 185); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,25,5,.5)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  } else if (m === 3) {   // arenito entalhado
    x.fillStyle = '#d3a56c'; x.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 3 + r() * 9) { x.fillStyle = r() < 0.5 ? `rgba(255,235,190,${0.06 + r() * 0.14})` : `rgba(120,65,25,${0.05 + r() * 0.13})`; x.fillRect(0, y, 256, 2 + r() * 6); }
    speck(x, 256, 256, 2600, r, 0.03, 0.12, 1, 3);
    x.fillStyle = 'rgba(110,60,25,.3)'; x.fillRect(0, 96, 256, 64); x.strokeStyle = 'rgba(80,40,12,.75)'; x.lineWidth = 5; x.lineJoin = 'miter'; x.beginPath(); for (let i = -1; i < 9; i++) { const a = i * 32; x.moveTo(a, 148); x.lineTo(a, 108); x.lineTo(a + 20, 108); x.lineTo(a + 20, 136); x.lineTo(a + 10, 136); x.lineTo(a + 10, 124); } x.stroke();
    x.strokeStyle = 'rgba(255,240,200,.4)'; x.lineWidth = 2; for (const y of [94, 162]) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); } x.strokeStyle = 'rgba(80,40,12,.6)'; x.lineWidth = 3; for (const y of [97, 159]) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); }
    x.fillStyle = 'rgba(255,240,205,.3)'; x.fillRect(0, 0, 256, 12); x.fillRect(0, 0, 12, 256); x.fillStyle = 'rgba(70,35,10,.3)'; x.fillRect(0, 244, 256, 12); x.fillRect(244, 0, 12, 256);
    for (let i = 0; i < 4; i++) crack(x, r, r() * 256, r() * 256, 6, 12, 'rgba(80,40,12,.45)', 1.6);
  } else {                // cantaria de castelo
    stones(x, 0, 0, 256, 256, r, { rows: 3, cols: 2, base: [92, 100, 118], vary: 14, gap: 7, mortar: '#2c313b', round: 6 });
    speck(x, 256, 256, 2400, r, 0.03, 0.12, 1, 3); for (let i = 0; i < 4; i++) crack(x, r, r() * 256, r() * 256, 5, 12, 'rgba(20,24,32,.5)', 1.6);
    blotch(x, 256, 60, r, 14, ['rgba(70,120,50,.5)', 'rgba(50,95,45,.5)'], 8, 26, 0, 200);
  }
  return c;
}
// --- texturas dos blocos destrutíveis ---
function texBlock(m) {
  if (m === 0) return texBlock(1);
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(13 + m);
  if (m === 5) {   // caixote de madeira com neve acumulada em cima
    const b = texBlock(1); x.drawImage(b, 0, 0); x.fillStyle = 'rgba(70,40,20,.18)'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 52); for (let k = 6; k >= 0; k--) x.quadraticCurveTo(k * 36.6 + 18, 40 + (k & 1 ? 34 : 10), k * 36.6, 52 + (k & 1 ? -8 : 6)); x.closePath(); x.fill(); x.fillStyle = 'rgba(140,180,225,.35)'; x.fillRect(0, 0, 256, 10); return c;
  }
  if (m === 6 || m === 7) {   // navio: caixote de carga escuro com corda; cidade: caixa de papelao com fita
    const b = texBlock(1); x.drawImage(b, 0, 0);
    if (m === 6) { x.fillStyle = 'rgba(60,30,10,.32)'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#d9c79a'; x.lineWidth = 9; x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke(); x.strokeStyle = 'rgba(90,70,30,.6)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(123, i * 10); x.lineTo(133, i * 10 + 6); x.moveTo(i * 10, 123); x.lineTo(i * 10 + 6, 133); x.stroke(); } }
    else { x.fillStyle = '#c89a62'; x.fillRect(0, 0, 256, 256); blotch(x, 256, 256, r, 14, ['rgba(255,235,200,.2)', 'rgba(90,55,20,.2)'], 30, 90); x.strokeStyle = 'rgba(110,70,30,.35)'; x.lineWidth = 2; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(0, i * 6.5); x.lineTo(256, i * 6.5); x.stroke(); } x.fillStyle = '#e9dcc0'; x.fillRect(0, 108, 256, 40); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 146, 256, 4); x.strokeStyle = '#7a4a22'; x.lineWidth = 5; x.strokeRect(3, 3, 250, 250); x.fillStyle = '#b3261e'; x.font = '900 44px sans-serif'; x.textAlign = 'center'; x.fillText('▲▲', 128, 80); x.fillRect(84, 196, 88, 10); x.fillRect(84, 214, 60, 10); }
    return c;
  }
  if (m === 0) {          // tijolo gasto: lateral (metade de baixo), topo visto de cima (quarto de cima à esquerda), capa de pedra (à direita)
    stones(x, 0, 128, 256, 128, r, { rows: 3, cols: 2, base: [186, 86, 58], vary: 24, gap: 7, mortar: '#d9cfc0', round: 3 });
    for (let i = 0; i < 20; i++) { x.fillStyle = r() < 0.5 ? 'rgba(90,35,20,.35)' : 'rgba(240,200,170,.3)'; x.beginPath(); x.ellipse(r() * 256, 128 + r() * 128, 3 + r() * 7, 2 + r() * 4, r() * 3, 0, 7); x.fill(); }
    blotch(x, 256, 128, r, 8, ['rgba(40,20,15,.22)'], 20, 60, 0, 128); speck(x, 256, 128, 1100, r, 0.03, 0.12, 1, 3, 0, 128);
    x.fillStyle = '#cfc8b8'; x.fillRect(0, 0, 128, 128); stones(x, 9, 9, 110, 110, r, { rows: 4, cols: 2, base: [196, 92, 60], vary: 22, gap: 5, mortar: '#d9cfc0', round: 3 });
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(9, 9, 110, 110); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2.5; x.strokeRect(2, 2, 124, 124); speck(x, 128, 128, 500, r, 0.03, 0.1, 1, 3);
    x.fillStyle = '#c9c4b8'; x.fillRect(128, 0, 128, 128); blotch(x, 128, 128, r, 8, ['rgba(255,255,255,.2)', 'rgba(70,70,70,.16)'], 14, 44, 128, 0); speck(x, 128, 128, 600, r, 0.04, 0.14, 1, 3, 128, 0);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(128, 0, 128, 8); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(128, 112, 128, 16);
  } else if (m === 1) {   // caixote de madeira com moldura, travessa e pregos
    planks(x, 0, 0, 256, 256, r, 5, [196, 142, 78], false, false);
    x.save(); x.translate(128, 128); x.rotate(-Math.PI / 4); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 3; planks(x, -190, -20, 380, 40, r, 1, [150, 98, 48], false, false); x.restore();
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 9; for (const q of [[0, 0, 256, 34, 0], [0, 222, 256, 34, 0], [0, 0, 34, 256, 1], [222, 0, 34, 256, 1]]) { x.fillStyle = '#000'; x.fillRect(q[0], q[1], q[2], q[3]); } x.restore();
    planks(x, 0, 0, 256, 34, r, 1, [142, 92, 44], false, false); planks(x, 0, 222, 256, 34, r, 1, [136, 86, 40], false, false); planks(x, 0, 0, 34, 256, r, 1, [148, 96, 46], true, false); planks(x, 222, 0, 34, 256, r, 1, [140, 90, 42], true, false);
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 253);
    for (const q of [[17, 17], [239, 17], [17, 239], [239, 239], [128, 17], [128, 239], [17, 128], [239, 128], [70, 17], [186, 17], [70, 239], [186, 239]]) { x.fillStyle = '#2a2623'; x.beginPath(); x.arc(q[0], q[1], 4.6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(q[0] - 1.2, q[1] - 1.2, 1.5, 0, 7); x.fill(); }
    speck(x, 256, 256, 900, r, 0.03, 0.09, 1, 3);
  } else if (m === 2) {   // canteiro: ripas brancas (metade de baixo) + folhagem florida (metade de cima)
    planks(x, 0, 128, 256, 128, r, 6, [236, 234, 226], true, false); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 128, 256, 7); x.fillStyle = 'rgba(120,125,135,.5)'; x.fillRect(0, 150, 256, 9); x.fillRect(0, 222, 256, 9); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(0, 150, 256, 2); x.fillRect(0, 222, 256, 2);
    for (let i = 0; i < 6; i++) for (const y of [154, 226]) { x.fillStyle = '#6b6f78'; x.beginPath(); x.arc(i * 42.7 + 21, y, 2.4, 0, 7); x.fill(); }
    x.fillStyle = '#2c7a30'; x.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 520; i++) { const px = r() * 256, py = r() * 128, a = r() * 6.28, k = r(); x.fillStyle = k < 0.3 ? 'rgba(20,80,28,.9)' : k < 0.7 ? 'rgba(58,146,54,.9)' : 'rgba(120,196,76,.9)'; x.beginPath(); x.ellipse(px, py, 6 + r() * 3, 2.8 + r() * 1.5, a, 0, 7); x.fill(); }
    for (let i = 0; i < 46; i++) { const px = r() * 256, py = 6 + r() * 116, cl = ['#ff4d6d', '#ffd23d', '#ffffff', '#ff8fd0', '#b28dff', '#ff7a2a'][i % 6], s = 4.2 + r() * 2.4; x.fillStyle = cl; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.257) * s, py + Math.sin(k * 1.257) * s, s * 0.72, 0, 7); x.fill(); } x.fillStyle = '#7a4a00'; x.beginPath(); x.arc(px, py, s * 0.5, 0, 7); x.fill(); x.fillStyle = '#ffc93d'; x.beginPath(); x.arc(px, py, s * 0.34, 0, 7); x.fill(); }
  } else if (m === 3) {   // jarro de barro pintado
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#b9562c'); g.addColorStop(0.5, '#c8683a'); g.addColorStop(1, '#a04a26'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2 + r() * 5) { x.fillStyle = r() < 0.5 ? `rgba(255,200,150,${0.05 + r() * 0.1})` : `rgba(70,25,10,${0.05 + r() * 0.1})`; x.fillRect(0, y, 256, 1 + r() * 3); }
    x.fillStyle = '#f0dcb0'; x.fillRect(0, 58, 256, 9); x.fillRect(0, 118, 256, 9); x.fillStyle = '#4a2412'; x.fillRect(0, 67, 256, 51);
    x.strokeStyle = '#f0dcb0'; x.lineWidth = 6; x.lineJoin = 'miter'; x.beginPath(); for (let i = 0; i <= 8; i++) { x.lineTo(i * 32, 108); x.lineTo(i * 32 + 16, 76); } x.stroke();
    x.fillStyle = '#4a2412'; x.fillRect(0, 196, 256, 8); x.fillStyle = '#f0dcb0'; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 16 + 8, 182, 3.6, 0, 7); x.fill(); }
    x.fillStyle = '#3a1c0e'; x.fillRect(0, 0, 256, 14);
    blotch(x, 256, 256, r, 14, ['rgba(60,25,10,.22)', 'rgba(255,220,180,.16)'], 12, 46); speck(x, 256, 256, 1500, r, 0.03, 0.12, 1, 3); for (let i = 0; i < 3; i++) crack(x, r, r() * 256, 130 + r() * 110, 6, 10, 'rgba(50,20,8,.5)', 1.4);
  } else {                // barril: aduelas e cintas de ferro (lateral: 60% de baixo) + tampa (canto de cima)
    planks(x, 0, 102, 256, 154, r, 9, [150, 98, 52], true, false);
    const g = x.createLinearGradient(0, 102, 0, 256); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(0.5, 'rgba(255,220,170,.12)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); x.fillStyle = g; x.fillRect(0, 102, 256, 154);
    for (const y of [116, 228]) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, y + 16, 256, 5); x.fillStyle = '#4b5059'; x.fillRect(0, y, 256, 17); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(0, y, 256, 3); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y + 13, 256, 4); for (let i = 0; i < 9; i++) { x.fillStyle = '#23262c'; x.beginPath(); x.arc(i * 28.4 + 14, y + 8.5, 2.8, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.arc(i * 28.4 + 13, y + 7.5, 1, 0, 7); x.fill(); } }
    speck(x, 256, 154, 900, r, 0.03, 0.1, 1, 3, 0, 102);
    x.fillStyle = '#5a3a1c'; x.fillRect(0, 0, 256, 102); x.save(); x.beginPath(); x.arc(51, 51, 49, 0, 7); x.clip(); planks(x, 0, 0, 102, 102, r, 5, [164, 112, 62], false, false); x.restore();
    x.strokeStyle = '#4b5059'; x.lineWidth = 7; x.beginPath(); x.arc(51, 51, 46, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1.5; x.beginPath(); x.arc(51, 51, 48.5, 0, 7); x.stroke(); x.fillStyle = '#2a1a0c'; x.beginPath(); x.arc(51, 30, 5, 0, 7); x.fill();
  }
  return c;
}
// --- texturas dos muros (256², 1 repetição = 1 unidade de mundo, emenda na horizontal) ---
function texWall(m) {
  if (m === 0) return texWall(7);
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(55 + m);
  if (m === 5) { stones(x, 0, 0, 256, 256, r, { rows: 4, cols: 2, base: [176, 200, 222], vary: 16, gap: 6, mortar: '#f4f9ff', round: 8, jit: 0.3 }); blotch(x, 256, 256, r, 14, ['rgba(255,255,255,.5)'], 20, 70); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, 0, 256, 20); return c; }
  if (m === 6) { planks(x, 0, 0, 256, 256, r, 4, [112, 74, 44], false, true); blotch(x, 256, 256, r, 10, ['rgba(255,225,180,.12)', 'rgba(20,10,4,.25)'], 20, 70); x.fillStyle = '#d8b24a'; x.fillRect(0, 0, 256, 10); return c; }
  if (m === 7) { stones(x, 0, 0, 256, 256, r, { rows: 7, cols: 3, base: [142, 62, 48], vary: 22, gap: 5, mortar: '#3a3230', round: 2 }); speck(x, 256, 256, 2400, r, 0.03, 0.12, 1, 3); blotch(x, 256, 256, r, 12, ['rgba(0,0,0,.3)'], 20, 70); return c; }
  if (m === 0) { stones(x, 0, 0, 256, 256, r, { rows: 4, cols: 2, base: [150, 152, 158], vary: 20, gap: 6, mortar: '#6a6c72', round: 7, jit: 0.3 }); speck(x, 256, 256, 2400, r, 0.03, 0.12, 1, 3); blotch(x, 256, 256, r, 16, ['rgba(75,125,50,.4)', 'rgba(60,105,45,.35)'], 10, 34); }
  else if (m === 1) { planks(x, 0, 0, 256, 256, r, 4, [168, 128, 82], true, true); blotch(x, 256, 256, r, 10, ['rgba(255,240,210,.14)', 'rgba(60,35,15,.18)'], 20, 70); speck(x, 256, 256, 1200, r, 0.03, 0.1, 1, 3); }
  else if (m === 2) { const p = texPillar(2); x.drawImage(p, 0, 0); }
  else if (m === 3) { stones(x, 0, 0, 256, 256, r, { rows: 3, cols: 2, base: [214, 162, 104], vary: 16, gap: 5, mortar: '#9a6a3a', round: 9, jit: 0.25 }); for (let y = 0; y < 256; y += 3 + r() * 8) { x.fillStyle = r() < 0.5 ? `rgba(255,235,190,${0.04 + r() * 0.1})` : `rgba(120,65,25,${0.04 + r() * 0.08})`; x.fillRect(0, y, 256, 2 + r() * 4); } speck(x, 256, 256, 2000, r, 0.03, 0.1, 1, 3); }
  else { stones(x, 0, 0, 256, 256, r, { rows: 4, cols: 2, base: [118, 126, 142], vary: 18, gap: 6, mortar: '#3c424d', round: 4 }); speck(x, 256, 256, 2600, r, 0.03, 0.12, 1, 3); blotch(x, 256, 256, r, 12, ['rgba(60,105,50,.4)', 'rgba(20,25,35,.25)'], 10, 36); for (let i = 0; i < 4; i++) crack(x, r, r() * 256, r() * 256, 5, 12, 'rgba(20,24,32,.5)', 1.5); }
  return c;
}
function texGround(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(91 + m);
  x.fillStyle = ['#55585e', '#e2c48a', '#48a03c', '#d59c5a', '#3d6b3a', '#eaf2f9', '#1e6ea2', '#23262d'][m]; x.fillRect(0, 0, 256, 256);
  if (m >= 5) { blotch(x, 256, 256, r, 8, m === 5 ? ['rgba(255,255,255,.3)', 'rgba(120,165,210,.12)'] : m === 6 ? ['rgba(120,210,240,.16)', 'rgba(5,40,80,.2)'] : ['rgba(110,120,140,.1)', 'rgba(0,0,0,.2)'], 30, 90); if (m === 6) { x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { const px = r() * 256, py = r() * 256; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 12, py - 5, px + 26, py); x.stroke(); } } speck(x, 256, 256, 1500, r, 0.02, 0.07, 1, 3); return c; }
  blotch(x, 256, 256, r, 5, m === 1 || m === 3 ? ['rgba(255,235,190,.05)', 'rgba(130,80,35,.04)'] : ['rgba(190,235,110,.04)', 'rgba(10,50,20,.05)'], 40, 90);
  if (m === 1 || m === 3) { for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,250,225,.22)' : 'rgba(120,80,40,.16)'; x.fillRect(r() * 256, r() * 256, 1.5, 1.5); } }
  else blades(x, 256, 256, r, 1600, ['rgba(15,70,25,.28)', 'rgba(160,220,100,.2)'], 4, 8, 3);
  speck(x, 256, 256, 1800, r, 0.02, 0.06, 1, 3); return c;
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
  if (m === 0 || m >= 5) return new RoundedBoxGeometry(0.96, 0.84, 0.96, 1, m === 5 ? 0.14 : 0.08);
  if (m === 2) return new RoundedBoxGeometry(0.94, 0.92, 0.94, 2, 0.17);
  if (m === 1) {   // rocha arredondada, mais escura embaixo
    const g = blobGeo(r, 2, 0.085, 0.84); g.scale(0.57, 0.57, 0.57); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = 0.55 + 0.45 * clamp((p.getY(i) + 0.42) / 0.6, 0, 1); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  const b = new GB();
  if (m === 3) { b.add(new RoundedBoxGeometry(0.98, 0.15, 0.98, 1, 0.04), TM(0, -0.345, 0), { uv: [0.06, 0.68, 0.94, 0.94] }); b.add(new RoundedBoxGeometry(0.86, 0.56, 0.86, 1, 0.04), TM(0, 0, 0), { uv: [0, 0.08, 1, 0.92] }); b.add(new RoundedBoxGeometry(1.0, 0.17, 1.0, 1, 0.04), TM(0, 0.355, 0), { uv: [0.06, 0.68, 0.94, 0.94] }); }
  else { b.add(new RoundedBoxGeometry(0.94, 0.7, 0.94, 1, 0.05), TM(0, -0.07, 0)); b.add(new THREE.CylinderGeometry(0.3, 0.665, 0.22, 4, 1), TM(0, 0.39, 0, 0, Math.PI / 4, 0), { uv: [0.05, 0.72, 0.95, 0.96] }); }
  return b.build({ color: false });
}
function blockGeo(m) {
  if (m === 0 || m === 1 || m >= 5) return new RoundedBoxGeometry(0.88, 0.8, 0.88, 1, m === 5 ? 0.12 : 0.05);
  const b = new GB(), V2 = (a, c) => new THREE.Vector2(a, c);
  if (m === 0) { b.add(new RoundedBoxGeometry(0.88, 0.64, 0.88, 1, 0.04), TM(0, -0.08, 0), { uv: [0, 0, 1, 0.5] }); b.add(new RoundedBoxGeometry(0.96, 0.17, 0.96, 1, 0.04), TM(0, 0.315, 0), { uv: [0.5, 0.5, 1, 1], top: [0, 0.5, 0.5, 1] }); }
  else if (m === 2) { b.add(new RoundedBoxGeometry(0.92, 0.52, 0.92, 1, 0.04), TM(0, -0.14, 0), { uv: [0, 0, 1, 0.5], top: [0.02, 0.02, 0.14, 0.4] }); const s = new THREE.SphereGeometry(0.39, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); b.add(s, TM(0, 0.11, 0, 0, 0, 0, 1, 0.75, 1), { uv: [0, 0.5, 1, 1] }); }
  else if (m === 3) { b.add(new THREE.LatheGeometry([V2(0.17, -0.4), V2(0.3, -0.31), V2(0.39, -0.12), V2(0.4, 0.04), V2(0.34, 0.2), V2(0.23, 0.29), V2(0.2, 0.33), V2(0.27, 0.4), V2(0.21, 0.4), V2(0.17, 0.33)], 12)); b.add(new THREE.CircleGeometry(0.2, 12), TM(0, 0.33, 0, -Math.PI / 2), { uv: [0.1, 0.96, 0.2, 0.99] }); }
  else { b.add(new THREE.LatheGeometry([V2(0.3, -0.4), V2(0.365, -0.24), V2(0.4, -0.05), V2(0.4, 0.05), V2(0.365, 0.24), V2(0.3, 0.4), V2(0.265, 0.4), V2(0.265, 0.36)], 14), null, { uv: [0, 0, 1, 0.6] }); b.add(new THREE.CircleGeometry(0.265, 14), TM(0, 0.36, 0, -Math.PI / 2), { uv: [0.01, 0.61, 0.39, 0.99] }); }
  return b.build({ color: false });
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

function buildScenery(m, C, tr, r) {
  const root = C.root = new THREE.Group(), gw = new GB(), pv = new GB(), pa = new GB(), gl = [];
  const gmat = mkMat(tr, { c: texGround(m), rep: [38, 38], rough: 0.95, nk: 1.2 }), gp = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), gmat); tr.push(gp.geometry); gp.rotation.x = -Math.PI / 2; gp.position.y = -0.03; gp.receiveShadow = true; root.add(gp);
  const rim = (n, fn, d0 = 7.9, d1 = 12.5) => { for (let i = 0; i < n; i++) { const s = (r() * 4) | 0, t = r() * 2 - 1, d = d0 + r() * (d1 - d0); let x, z; if (s === 0) { x = t * (d + 1); z = -d + 1; } else if (s === 1) { x = t * (d + 1); z = d - 1; } else { x = (s === 2 ? -1 : 1) * d; z = t * d * 0.9; } fn(x, z, i); } };
  if (m === 0) {          // FABRICA: muro de tijolo, maquinas, tanques, chamines soltando fumaca, engrenagens girando e luzes de alerta
    ringWalls(gw, 0.9, 0.72, 0.4); const cp = { c: 0x3a3d44 };
    wallBox(gw, 15.3, 0.1, 1.2, 0, 0.95, -6, cp); wallBox(gw, 1.2, 0.1, 11.0, -7, 0.77, 0, cp); wallBox(gw, 1.2, 0.1, 11.0, 7, 0.77, 0, cp); wallBox(gw, 15.3, 0.09, 1.2, 0, 0.44, 6, cp);
    const steel = { c: 0x5a6068, c2: 0x9aa2ac }, dk = { c: 0x2a2d33, c2: 0x4a4f58 }, yl = { c: 0xf2c400, c2: 0xffe066 }, rd = { c: 0xb3261e, c2: 0xe2483a };
    pv.add(new THREE.BoxGeometry(34, 7, 1), TM(0, 3.5, -13.5), { c: 0x4a3a30, c2: 0x6a5446 }); for (const sx of [-1, 1]) pv.add(new THREE.BoxGeometry(1, 6, 26), TM(sx * 16.5, 3, -1), { c: 0x44362c, c2: 0x62503f });   // paredes do galpao
    for (let i = -3; i <= 3; i++) { pv.add(new THREE.BoxGeometry(0.4, 7.4, 0.5), TM(i * 4.6, 3.7, -12.9), dk); pv.add(new THREE.BoxGeometry(3.2, 1.6, 0.1), TM(i * 4.6 + 2.3, 5.2, -12.95), { c: 0x9ad0e6, c2: 0xe6f6ff }); }                      // vigas e janelas altas
    for (const q of [[-11, -9, 3.2, 2.4, 2.4], [-5.5, -9.6, 3.6, 3.0, 2.2], [1, -9.4, 4.4, 2.2, 2.4], [7, -9.6, 3.0, 3.2, 2.2], [11.6, -8.6, 2.6, 2.2, 2.6], [-11, -2, 2.2, 2.6, 3.4], [-11.2, 3.6, 2.4, 2.0, 3.0], [11, -1.6, 2.2, 2.8, 3.2], [11.2, 4.2, 2.4, 2.2, 3.0]]) {   // maquinas
      pv.add(new RoundedBoxGeometry(q[2], q[3], q[4], 2, 0.12), TM(q[0], q[3] / 2, q[1]), steel); pv.add(new THREE.BoxGeometry(q[2] * 1.04, 0.22, q[4] * 1.04), TM(q[0], q[3] * 0.72, q[1]), yl); pv.add(new THREE.BoxGeometry(q[2] * 0.5, 0.5, 0.06), TM(q[0], q[3] * 0.42, q[1] + q[4] / 2 + 0.02), dk);
      pv.add(new THREE.CylinderGeometry(0.16, 0.16, q[3] + 1.6, 8), TM(q[0] - q[2] * 0.3, (q[3] + 1.6) / 2, q[1] - q[4] * 0.2), dk); pv.add(new THREE.BoxGeometry(0.3, 0.3, 0.08), TM(q[0] + q[2] * 0.3, q[3] * 0.42, q[1] + q[4] / 2 + 0.03), rd);
    }
    for (const q of [[-8.4, -8.2, 0.75, 2.6], [4.2, -8.0, 0.65, 2.2], [-9.2, 7.6, 0.7, 1.9], [9.4, 7.8, 0.75, 2.2]]) { pv.add(new THREE.CylinderGeometry(q[2], q[2], q[3], 14), TM(q[0], q[3] / 2, q[1]), { c: 0xb8bec6, c2: 0xe8ecf0 }); pv.add(new THREE.SphereGeometry(q[2], 14, 6, 0, 6.3, 0, 1.57), TM(q[0], q[3], q[1]), { c: 0xb8bec6, c2: 0xe8ecf0 }); for (const y of [0.3, q[3] * 0.6]) pv.add(new THREE.TorusGeometry(q[2] + 0.02, 0.05, 5, 16), TM(q[0], y, q[1], Math.PI / 2), rd); }   // tanques
    for (const z of [-7.6, 7.5]) { pv.add(new THREE.CylinderGeometry(0.13, 0.13, 17, 8), TM(0, 1.5, z, 0, 0, Math.PI / 2), z < 0 ? yl : steel); for (let i = -3; i <= 3; i++) pv.add(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 8), TM(i * 2.6, 1.5, z, 0, 0, Math.PI / 2), dk); }                                 // canos
    for (const q of [[-8.3, 5.4], [8.3, -5.4], [-8.4, -4.6], [8.4, 2.2], [-8.2, 1.2]]) { pv.add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 12), TM(q[0], 0.4, q[1]), r() < 0.5 ? { c: 0x1f5fbf, c2: 0x4f8fe6 } : rd); for (const y of [0.2, 0.6]) pv.add(new THREE.TorusGeometry(0.31, 0.025, 4, 12), TM(q[0], y, q[1], Math.PI / 2), dk); }   // tambores
    const chim = [[-5.5, -10.4, 6.8], [7, -10.4, 7.6]]; for (const q of chim) { pv.add(new THREE.CylinderGeometry(0.42, 0.6, q[2], 12), TM(q[0], q[2] / 2, q[1]), { c: 0x7a3a2a, c2: 0xa85a44 }); pv.add(new THREE.TorusGeometry(0.46, 0.07, 5, 14), TM(q[0], q[2] - 0.2, q[1], Math.PI / 2), dk); }
    const gears = [], gm = new THREE.MeshStandardMaterial({ color: 0xc98a2a, roughness: 0.4, metalness: 0.7 }); tr.push(gm);
    for (const q of [[-11, -7.75, 3.0, 0.9, 1], [-9.75, -7.75, 3.55, 0.55, -1], [11.6, -7.25, 2.9, 0.8, -1], [1, -8.15, 2.9, 0.7, 1]]) { const gg = new THREE.CylinderGeometry(q[3], q[3], 0.14, 10); tr.push(gg); const me = new THREE.Mesh(gg, gm); me.rotation.x = Math.PI / 2; me.position.set(q[0], q[2], q[1]); const tg = new THREE.BoxGeometry(q[3] * 2.3, 0.16, 0.2); tr.push(tg); for (let k = 0; k < 4; k++) { const tm = new THREE.Mesh(tg, gm); tm.rotation.y = k * Math.PI / 4; me.add(tm); } root.add(me); gears.push([me, q[4] / q[3]]); }
    const lamps = [[-7.9, -6.9], [7.9, -6.9], [-7.9, 6.6], [7.9, 6.6]]; for (const q of lamps) { pv.add(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), TM(q[0], 0.75, q[1]), dk); pv.add(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), TM(q[0], 1.58, q[1]), { c: 0xff7a1a }); }
    C.anim = t => { for (const g of gears) g[0].rotation.y = t * 0.9 * g[1]; };
    C.amb = (t, dt) => {
      for (const q of chim) if (Math.random() < dt * 5) pSpawn(1, q[0] + rnd(0.2), q[2] + 0.1, q[1], rnd(0.3) + 0.3, 1.1 + Math.random() * 0.5, rnd(0.2), 4.2, 0.5, 1.9, 0.5);
      const on = Math.sin(t * 5) > 0; for (const q of lamps) qA(q[0], 1.6, q[1], on ? 1.3 : 0.5, 1.0, 0.45, 0.05, on ? 0.95 : 0.3, 0, 0, 1);
      for (let i = -3; i <= 3; i++) qA(i * 4.6 + 2.3, 5.2, -12.8, 4.2, 1.0, 0.85, 0.55, 0.22, 0, 0, 1);                                    // luz entrando pelas janelas
      if (Math.random() < dt * 3) pSpawn(1, rnd(6), 0.3, -7.6, rnd(0.2), 0.9, 0, 1.4, 0.2, 0.7, 0.85);                                     // vapor vazando do cano
    };
  } else if (m === 1) {   // PRAIA: paliçada de madeira, mar, palmeiras, guarda-sóis
    for (const q of [[-6, -15, 1], [8.5, -19, 0.8]]) { pv.add(new THREE.BoxGeometry(2.6 * q[2], 0.5 * q[2], 0.9 * q[2]), TM(q[0], 0.2, q[1]), { c: 0xf2f2f0, c2: 0xffffff }); pv.add(new THREE.BoxGeometry(2.62 * q[2], 0.12 * q[2], 0.92 * q[2]), TM(q[0], 0.36 * q[2], q[1]), { c: 0xd9281e }); pv.add(new THREE.CylinderGeometry(0.05, 0.05, 3.2 * q[2], 6), TM(q[0], 1.9 * q[2], q[1]), { c: 0x5a3a22 }); pv.add(new THREE.ConeGeometry(1.1 * q[2], 2.6 * q[2], 3), TM(q[0] + 0.45 * q[2], 2.0 * q[2], q[1], 0, 0.5, 0, 1, 1, 0.08), { c: 0xffffff, c2: 0xfff2d0 }); }
    ringWalls(gw, 0.86, 0.7, 0.38); const cp = { c: 0xa5825a };
    wallBox(gw, 15.2, 0.1, 1.14, 0, 0.91, -6, cp); wallBox(gw, 1.14, 0.1, 11.0, -7, 0.75, 0, cp); wallBox(gw, 1.14, 0.1, 11.0, 7, 0.75, 0, cp); wallBox(gw, 15.2, 0.09, 1.14, 0, 0.42, 6, cp);
    for (const sx of [-1, 1]) for (const q of [[-6, 1.25], [6, 0.66]]) { pv.add(new THREE.CylinderGeometry(0.22, 0.25, q[1], 9), TM(sx * 7, q[1] / 2, q[0]), { c: 0x6b4c2e, c2: 0x9a7448 }); pv.add(new THREE.TorusGeometry(0.24, 0.04, 5, 10), TM(sx * 7, q[1] - 0.14, q[0], Math.PI / 2), { c: 0xe8dcc0 }); }
    for (const s of [[-10.6, 0.6, 3.4, 0.24], [-9.5, 5.6, 3.0, 0.3], [10.4, -0.4, 3.3, 0.26], [10.7, 4.8, 3.0, 0.32], [-12, 8.2, 3.3, 0.3], [12.8, -2.6, 3.6, 0.22]]) palm(pv, pa, r, s[0], s[1], s[2], s[3]);
    for (const s of [[-9.4, -3.2, 0xe53935], [9.4, 2.2, 0x1e88e5], [2.2, 8.6, 0xffb300], [-8.6, 8.4, 0x43a047]]) { pv.add(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 5), TM(s[0], 0.85, s[1], 0.12), { c: 0xdedede }); fan(pv, s[0], 1.45, s[1] + 0.2, 1.15, 0.4, 12, s[2], 0xffffff); pv.add(new THREE.BoxGeometry(0.75, 0.03, 1.5), TM(s[0] + 0.5, 0.02, s[1] + 0.6, 0, 0.3), { c: s[2] === 0x1e88e5 ? 0xffe082 : 0x80deea }); }
    pv.add(new THREE.SphereGeometry(0.28, 12, 8), TM(-9, 0.28, 5.6), { c: 0xff5252, c2: 0xffffff }); pv.add(new THREE.SphereGeometry(0.22, 10, 7), TM(8.6, 0.22, -6.9), { c: 0x42a5f5, c2: 0xfff176 });
    { const sb = new THREE.CapsuleGeometry(0.2, 1.5, 3, 10); pv.add(sb, TM(-9.2, 0.85, -6.4, 0.25, 0.5, 0.12, 1, 1, 0.18), { c: 0x26c6da, c2: 0xfafafa }); }
    rim(12, (x, z) => { if (z > -7.6) rock(pv, r, x, z, 0.16 + r() * 0.2, 0x7d766c, 0xc9c2b6); }); for (const q of [[-1.5, 8.2, 0xff7043], [4.6, 7.9, 0xffca28], [-6.2, 7.8, 0xff7043]]) for (let k = 0; k < 5; k++) pv.add(new THREE.ConeGeometry(0.07, 0.3, 4), TM(q[0] + Math.cos(k * 1.257) * 0.13, 0.03, q[1] + Math.sin(k * 1.257) * 0.13, Math.PI / 2, -k * 1.257 + Math.PI / 2, 0), { c: q[2] }); for (const s of [[-4.2, -8.4, 0.5], [-3.5, -8.7, 0.3], [5.6, -8.6, 0.42]]) rock(pv, r, s[0], s[1], s[2], 0x6a655e, 0xb8b2a8);
    rim(40, (x, z) => { if (z > -7.4) tuft(pa, r, x, z, 0.45 + r() * 0.25, 0x8fae5a, FOL.tuft); }, 8, 12);
    // mar: água em degradê com ondas rolando, espuma e faixa de areia molhada
    const wc = cv(128, 128), wxx = wc.getContext('2d'); wxx.fillStyle = '#e4e4e4'; wxx.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { const y0 = r() * 128, ph = r() * 6; wxx.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; wxx.lineWidth = 1 + r() * 2.5; wxx.beginPath(); for (let px = -8; px <= 136; px += 8) wxx.lineTo(px, y0 + Math.sin(px * 0.0982 + ph) * 5); wxx.stroke(); wxx.strokeStyle = 'rgba(0,20,60,.2)'; wxx.beginPath(); for (let px = -8; px <= 136; px += 8) wxx.lineTo(px, y0 + 4 + Math.sin(px * 0.0982 + ph) * 5); wxx.stroke(); }
    const stx = ctex(wc); stx.repeat.set(22, 9); tr.push(stx);
    const sg = new THREE.PlaneGeometry(150, 56, 1, 8), sp = sg.attributes.position, sc = new Float32Array(sp.count * 3), ca = new THREE.Color(0x4fd6d2), cb = new THREE.Color(0x0f6fc0), cc = new THREE.Color(); tr.push(sg);
    for (let i = 0; i < sp.count; i++) { const k = clamp((sp.getY(i) + 28) / 22, 0, 1); cc.copy(ca).lerp(cb, Math.pow(k, 0.6)); sc[i * 3] = cc.r; sc[i * 3 + 1] = cc.g; sc[i * 3 + 2] = cc.b; } sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    const smat = new THREE.MeshBasicMaterial({ map: stx, vertexColors: true }); tr.push(smat); const sea = new THREE.Mesh(sg, smat); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.012, -36.3); sea.userData.dyn = 1; root.add(sea);
    const fc = cv(256, 64), fx = fc.getContext('2d'); for (let px = 0; px < 256; px += 2) { const e = 30 + Math.sin(px * 0.0491) * 9 + Math.sin(px * 0.1473 + 1) * 5; const g = fx.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(Math.max(0.05, (e - 16) / 64), 'rgba(255,255,255,.35)'); g.addColorStop(e / 64, 'rgba(255,255,255,1)'); g.addColorStop(Math.min(1, (e + 5) / 64), 'rgba(255,255,255,0)'); fx.fillStyle = g; fx.fillRect(px, 0, 2, 64); }
    const ftx = ctex(fc); ftx.repeat.set(9, 1); tr.push(ftx); const fm = new THREE.MeshBasicMaterial({ map: ftx, transparent: true, depthWrite: false }); tr.push(fm);
    const fg = new THREE.PlaneGeometry(150, 2.4); tr.push(fg); const foam = new THREE.Mesh(fg, fm); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.0, -8.4); foam.renderOrder = 1; foam.userData.dyn = 1; root.add(foam);
    const wtc = cv(8, 64), wtx = wtc.getContext('2d'), wg = wtx.createLinearGradient(0, 0, 0, 64); wg.addColorStop(0, 'rgba(120,92,60,.75)'); wg.addColorStop(0.55, 'rgba(120,92,60,.5)'); wg.addColorStop(1, 'rgba(120,92,60,0)'); wtx.fillStyle = wg; wtx.fillRect(0, 0, 8, 64);
    const wt = ctex(wtc); wt.wrapT = THREE.ClampToEdgeWrapping; tr.push(wt); const wm = new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false }); tr.push(wm);
    const wgeo = new THREE.PlaneGeometry(150, 3.2); tr.push(wgeo); const wet = new THREE.Mesh(wgeo, wm); wet.rotation.x = -Math.PI / 2; wet.position.set(0, -0.02, -7.6); root.add(wet);
    C.anim = t => { stx.offset.set(t * 0.012, -t * 0.03); const w = Math.sin(t * 0.7); foam.position.z = -8.45 + w * 0.42; ftx.offset.x = t * 0.02; fm.opacity = 0.75 + w * 0.2; sea.position.z = -36.5 + w * 0.42; };
  } else if (m === 2) {   // JARDIM: cerca-viva com pilastras brancas, topiarias, canteiros e pétalas no ar
    ringWalls(gw, 0.98, 0.8, 0.42);
    const post = (x, z, h) => { pv.add(new THREE.BoxGeometry(0.5, h, 0.5), TM(x, h / 2, z), { c: 0xd9d6cc, c2: 0xffffff }); pv.add(new THREE.BoxGeometry(0.62, 0.08, 0.62), TM(x, h + 0.04, z), { c: 0xffffff }); pv.add(new THREE.SphereGeometry(0.2, 10, 8), TM(x, h + 0.26, z), { c: 0xe8e4da, c2: 0xffffff }); };
    for (const sx of [-1, 1]) { post(sx * 7.3, -6.3, 1.3); post(sx * 7.3, 6.3, 0.7); post(sx * 7.3, 0, 1.0); } post(-2.5, -6.3, 1.2); post(2.5, -6.3, 1.2);
    for (const s of [[-10, -8.4, 1.1], [-6, -9, 1], [6, -9, 1], [10, -8.4, 1.1], [-10.4, 5, 1.1], [10.4, 5, 1.1]]) { pv.add(new THREE.CylinderGeometry(0.09, 0.12, 0.9 * s[2], 6), TM(s[0], 0.45 * s[2], s[1]), { c: 0x5f422a }); pv.add(new THREE.SphereGeometry(0.72 * s[2], 14, 10), TM(s[0], 1.35 * s[2], s[1]), { c: 0x1f6f2a, c2: 0x6cc650 }); pv.add(new THREE.CylinderGeometry(0.34, 0.26, 0.36, 10), TM(s[0], 0.18, s[1]), { c: 0xb5562e, c2: 0xd9774a }); }
    for (const s of [[-9.6, -3.4], [9.6, -3.4], [-9.8, 0.9], [9.8, 0.9], [-2, -8.9], [2, -8.9]]) pv.add(new THREE.ConeGeometry(0.5, 1.9, 10), TM(s[0], 0.95, s[1]), { c: 0x175a26, c2: 0x55b048 });
    rim(14, (x, z) => bush(pv, r, x, z, 0.4 + r() * 0.3, 0x1f6a2a, 0x62b848));
    rim(110, (x, z) => tuft(pa, r, x, z, 0.36 + r() * 0.2, r() < 0.5 ? 0x4aa83c : 0x6cc24e, FOL.tuft), 7.75, 11.5);
    rim(150, (x, z, i) => tuft(pa, r, x, z, 0.32 + r() * 0.18, [0xffffff, 0xffd84a, 0xff7fb0, 0xff4d6d, 0xb28dff, 0xff9a3d][i % 6], FOL.flower), 7.7, 10.5);
    rim(26, (x, z) => tuft(pa, r, x, z, 0.6 + r() * 0.3, 0x3f9f3a, FOL.leaf, 3), 8, 12);
    C.amb = (t, dt) => { if (Math.random() < dt * 5) { const k = Math.random(); pSpawn(1, rnd(7), 2.2 + Math.random(), rnd(6), 0.5 + Math.random() * 0.5, -0.42, rnd(0.3), 4.5, 0.07, 0.07, k < 0.4 ? CP.pet1 : k < 0.75 ? CP.pet2 : CP.pet3); } };
  } else if (m === 3) {   // DESERTO: muro de adobe, cactos, dunas, ruínas e poeira quente
    { const wd = { c: 0x7a5232, c2: 0xa87a4a }, X = -10.4, Z = 5.2; pv.add(new THREE.BoxGeometry(2.2, 0.5, 1.2), TM(X, 0.75, Z, 0, 0.3, 0.12), wd); pv.add(new THREE.BoxGeometry(2.3, 0.08, 1.3), TM(X, 0.48, Z, 0, 0.3, 0.12), { c: 0x5a3a22 }); for (const q of [[-0.7, 0.72, 0], [0.75, 0.72, 0.1], [0.9, -0.95, 1.4]]) { pv.add(new THREE.TorusGeometry(0.42, 0.05, 5, 14), TM(X + q[0], q[2] ? 0.06 : 0.42, Z + q[1], q[2] ? Math.PI / 2 : 0, 0.3), wd); for (let k = 0; k < 3; k++) pv.add(new THREE.BoxGeometry(0.8, 0.04, 0.04), TM(X + q[0], q[2] ? 0.06 : 0.42, Z + q[1], q[2] ? Math.PI / 2 : 0, 0.3, k * 1.05), wd); }
      pv.add(new THREE.SphereGeometry(0.5, 10, 6, 0, 6.3, 0, 1.57), TM(X + 0.1, 1.0, Z, 0, 0.3, 0.12, 2.1, 1.3, 1.2), { c: 0xe8dcc0, c2: 0xfff6e0 });
      const SX = 10.2, SZ = -3.4, bone = { c: 0xe8e0cc, c2: 0xffffff }; pv.add(new THREE.SphereGeometry(0.24, 8, 6), TM(SX, 0.2, SZ, 0, 0, 0, 1, 0.8, 1.3), bone); pv.add(new THREE.BoxGeometry(0.2, 0.16, 0.3), TM(SX, 0.14, SZ + 0.34), bone); for (const sx of [-1, 1]) pv.add(new THREE.ConeGeometry(0.05, 0.5, 6), TM(SX + sx * 0.34, 0.3, SZ - 0.05, 0, 0, -sx * 1.1), bone); }
    ringWalls(gw, 0.92, 0.74, 0.4); const cp = { c: 0xffe9c4 };
    wallBox(gw, 15.2, 0.1, 1.16, 0, 0.97, -6, cp); wallBox(gw, 1.16, 0.1, 11.0, -7, 0.79, 0, cp); wallBox(gw, 1.16, 0.1, 11.0, 7, 0.79, 0, cp); wallBox(gw, 15.2, 0.09, 1.16, 0, 0.44, 6, cp);
    for (const sx of [-1, 1]) { wallBox(gw, 1.3, 1.25, 1.3, sx * 7, 0.625, -6); wallBox(gw, 1.0, 0.3, 1.0, sx * 7, 1.4, -6, cp); wallBox(gw, 1.24, 0.6, 1.24, sx * 7, 0.3, 6); wallBox(gw, 1.26, 0.9, 1.26, sx * 7, 0.45, 0); }
    for (const s of [[-10, -8, 6, 1.0, 3.5], [3, -11, 8, 1.3, 3.5], [12, -5, 5, 1.1, 4], [-13, 2, 5, 1.2, 5], [12.5, 7, 5, 0.9, 3.5], [-9, 10.5, 6, 0.8, 3]]) pv.add(new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), TM(s[0], -0.04, s[1], 0, r() * 3, 0, s[2], s[3], s[4]), { c: 0xd59c5a, c2: 0xf7cf92 });
    for (const s of [[-9.4, -6.6, 1.2], [-10.6, -1, 1], [-9.2, 4.4, 1.3], [9.4, -5.2, 1.1], [10.4, 0.6, 1.35], [9.3, 6, 1], [-4.5, -8.6, 0.9], [5.2, -8.8, 1.1], [13, -9, 1.5], [-13, -8, 1.4]]) cactus(pv, r, s[0], s[1], s[2]);
    for (const s of [[-1.2, -8.5, 1.1], [0.2, -8.8, 0.6], [11.8, 3.4, 0.9]]) { pv.add(new THREE.CylinderGeometry(0.3, 0.34, s[2], 10), TM(s[0], s[2] / 2, s[1], 0, 0, r() * 0.08), { c: 0xb98a55, c2: 0xe8c08a }); pv.add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 10), TM(s[0], 0.06, s[1]), { c: 0xc99a62 }); }
    rim(14, (x, z) => rock(pv, r, x, z, 0.16 + r() * 0.26, 0x9a6a42, 0xd8a878));
    rim(46, (x, z) => tuft(pa, r, x, z, 0.5 + r() * 0.3, 0xcaa86a, FOL.dry), 7.9, 12.5); rim(14, (x, z) => tuft(pa, r, x, z, 0.6 + r() * 0.3, 0x7fa85a, FOL.leaf, 3), 8, 12.5);
    C.amb = (t, dt) => { if (Math.random() < dt * 4) pSpawn(1, -8 + rnd(1), 0.15 + Math.random() * 0.5, rnd(6), 2.2 + Math.random() * 1.5, 0.1, rnd(0.4), 3.2, 0.25, 0.7, CP.dust); };
  } else if (m === 5) {   // GELO: muro de pedra coberto de neve, pinheiros, montanhas, bonecos de neve e neve caindo
    for (const q of [[-10.2, 5.6, 1.5], [10.6, 0.6, 1.25]]) { pv.add(new THREE.SphereGeometry(q[2], 16, 8, 0, 6.3, 0, 1.57), TM(q[0], 0, q[1]), { c: 0xcfe2f4, c2: 0xffffff }); pv.add(new THREE.CylinderGeometry(q[2] * 0.42, q[2] * 0.42, q[2] * 0.8, 10, 1, false, 0, Math.PI), TM(q[0], 0, q[1] + q[2] * 0.85, 0, Math.PI / 2, Math.PI / 2), { c: 0xdcebf8, c2: 0xffffff }); pv.add(new THREE.CircleGeometry(q[2] * 0.3, 10, 0, Math.PI), TM(q[0], 0, q[1] + q[2] * 1.26), { c: 0x1c2733 }); for (let k = 1; k < 4; k++) pv.add(new THREE.TorusGeometry(q[2] * Math.cos(k * 0.38), 0.015, 3, 20), TM(q[0], q[2] * Math.sin(k * 0.38), q[1], Math.PI / 2), { c: 0x9fbcd6 }); }
    pv.add(new THREE.CircleGeometry(2.6, 20), TM(-11.5, 0.02, -2.5, -Math.PI / 2, 0, 0, 1, 0.7, 1), { c: 0x8fc4e8, c2: 0xd8f0ff });   // lago congelado
    ringWalls(gw, 0.9, 0.72, 0.4); const cp = { c: 0xffffff };
    wallBox(gw, 15.3, 0.16, 1.24, 0, 0.98, -6, cp); wallBox(gw, 1.24, 0.16, 11.0, -7, 0.8, 0, cp); wallBox(gw, 1.24, 0.16, 11.0, 7, 0.8, 0, cp); wallBox(gw, 15.3, 0.13, 1.24, 0, 0.46, 6, cp);
    for (const s of [[-10.5, -8.5, 1.5], [-6.4, -9.3, 1.25], [-2, -9, 1.4], [2.6, -9.4, 1.2], [7, -9, 1.45], [11, -8, 1.3], [-10.2, -3, 1.3], [-10.8, 2.6, 1.5], [10.4, -2.4, 1.4], [10.9, 3.6, 1.3], [-9.8, 7.6, 1.1], [10, 8, 1.15], [-14, -6, 1.7], [14, -5, 1.7], [-14, 4, 1.6], [14.5, 5, 1.6]]) { pine(pv, r, s[0], s[1], s[2]); pv.add(new THREE.ConeGeometry(0.36 * s[2], 0.5 * s[2], 8), TM(s[0], 2.05 * s[2], s[1]), { c: 0xf4f9ff, c2: 0xffffff }); }
    for (const s of [[-17, -17, 9, 8], [-6, -20, 11, 10], [7, -19, 10, 8], [19, -15, 9, 9], [-22, -4, 8, 7], [23, 0, 8, 8]]) { pv.add(new THREE.ConeGeometry(s[2], s[3], 7), TM(s[0], s[3] / 2 - 0.2, s[1], 0, r() * 3), { c: 0x6f8fb4, c2: 0xdfeaf6 }); pv.add(new THREE.ConeGeometry(s[2] * 0.45, s[3] * 0.45, 7), TM(s[0], s[3] * 0.775 - 0.2, s[1], 0, r() * 3), { c: 0xffffff }); }
    rim(14, (x, z) => bush(pv, r, x, z, 0.5 + r() * 0.5, 0xdbe8f5, 0xffffff)); rim(10, (x, z) => rock(pv, r, x, z, 0.18 + r() * 0.26, 0x7d8ea4, 0xf2f7fc));
    for (const s of [[-9.3, 5.2], [9.4, -4.4], [3.2, 8.4]]) { for (const q of [[0.42, 0.36], [0.3, 0.92], [0.21, 1.34]]) pv.add(GEO.sph, TM(s[0], q[1], s[1], 0, 0, 0, q[0]), { c: 0xdfeaf5, c2: 0xffffff }); pv.add(new THREE.ConeGeometry(0.045, 0.24, 6), TM(s[0], 1.36, s[1] + 0.26, Math.PI / 2), { c: 0xff7a1a }); for (const sx of [-1, 1]) pv.add(GEO.sph, TM(s[0] + sx * 0.08, 1.42, s[1] + 0.18, 0, 0, 0, 0.028), { c: 0x14151b }); pv.add(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 10), TM(s[0], 1.6, s[1]), { c: 0x2b2d33 }); pv.add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), TM(s[0], 1.5, s[1]), { c: 0x2b2d33 }); for (const sx of [-1, 1]) pv.add(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 4), TM(s[0] + sx * 0.42, 1.0, s[1], 0, 0, sx * 1.1), { c: 0x5a3a22 }); }
    C.amb = (t, dt) => { if (Math.random() < dt * 26) pSpawn(1, rnd(11), 5.5, rnd(8) - 1, rnd(0.5) + 0.3, -1.3 - Math.random() * 0.8, rnd(0.3), 4.6, 0.07, 0.05, [3.2, 3.3, 3.5]); };
  } else if (m === 6) {   // NAVIO PIRATA: amurada, mastros com velas, canhoes, barris e mar em toda a volta
    ringWalls(gw, 0.8, 0.62, 0.36); const cp = { c: 0xd8b24a };
    wallBox(gw, 15.2, 0.09, 1.14, 0, 0.84, -6, cp); wallBox(gw, 1.14, 0.09, 11.0, -7, 0.66, 0, cp); wallBox(gw, 1.14, 0.09, 11.0, 7, 0.66, 0, cp); wallBox(gw, 15.2, 0.08, 1.14, 0, 0.4, 6, cp);
    wallBox(gw, 17.4, 0.5, 1.2, 0, -0.3, -7.3); wallBox(gw, 17.4, 0.5, 1.2, 0, -0.3, 7.3); wallBox(gw, 1.2, 0.5, 15.8, -8.4, -0.3, 0); wallBox(gw, 1.2, 0.5, 15.8, 8.4, -0.3, 0);   // casco, abaixo do conves
    pv.add(new THREE.BoxGeometry(17.6, 0.06, 15.4), TM(0, -0.06, 0), { c: 0x7a5232, c2: 0x9a6a40 });
    for (const s of [[-7.6, -7, 6.2], [7.6, -7, 6.2], [0, -7.7, 7.4]]) {   // mastros, vergas e velas listradas
      pv.add(new THREE.CylinderGeometry(0.13, 0.17, s[2], 8), TM(s[0], s[2] / 2, s[1]), { c: 0x5a3a22, c2: 0x8a5e3a }); pv.add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), TM(s[0], s[2] * 0.82, s[1], 0, 0, Math.PI / 2), { c: 0x5a3a22 });
      for (let k = 0; k < 6; k++) pv.add(new THREE.BoxGeometry(0.56, s[2] * 0.42, 0.05), TM(s[0] - 1.4 + k * 0.56, s[2] * 0.6, s[1] + 0.06 + Math.sin(k * 0.9) * 0.05), { c: k & 1 ? 0xb3261e : 0xf2e9d5, c2: k & 1 ? 0xd9483a : 0xffffff });
      pv.add(new THREE.BoxGeometry(0.7, 0.42, 0.03), TM(s[0] + 0.36, s[2] + 0.3, s[1]), { c: 0x17181c }); pv.add(GEO.sph, TM(s[0] + 0.36, s[2] + 0.33, s[1] + 0.03, 0, 0, 0, 0.1), { c: 0xf2f2f2 });
    }
    for (const s of [[-7.9, -2.8, 1], [-7.9, 2.8, 1], [7.9, -2.8, -1], [7.9, 2.8, -1]]) { pv.add(new THREE.CylinderGeometry(0.16, 0.21, 1.0, 10), TM(s[0], 0.86, s[1], 0, 0, s[2] * 1.35), { c: 0x23252b, c2: 0x5a5f6a }); pv.add(new THREE.BoxGeometry(0.5, 0.3, 0.5), TM(s[0] + s[2] * 0.2, 0.55, s[1]), { c: 0x5a3a22 }); }
    for (const s of [[-8.3, 5.6], [8.3, -5.6], [-8.2, -5.4], [8.3, 5.4]]) { pv.add(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 10), TM(s[0], 0.33, s[1]), { c: 0x6b4426, c2: 0xa87a4a }); for (const y of [0.14, 0.52]) pv.add(new THREE.TorusGeometry(0.31, 0.025, 4, 12), TM(s[0], y, s[1], Math.PI / 2), { c: 0x2b2d33 }); }
    C.amb = (t, dt) => { if (Math.random() < dt * 9) { const a = Math.random() * 6.283, d = 10 + Math.random() * 5; pSpawn(1, Math.cos(a) * d, 0.05, Math.sin(a) * d * 0.8, rnd(0.4), 0.5, rnd(0.4), 1.6, 0.3, 0.5, [3.3, 3.4, 3.5]); } };   // espuma no mar
  } else if (m === 7) {   // CIDADE A NOITE: muro de tijolo, predios com janelas acesas, postes de luz e lua
    ringWalls(gw, 0.84, 0.66, 0.38); const cp = { c: 0x4a4e58 };
    wallBox(gw, 15.2, 0.08, 1.14, 0, 0.88, -6, cp); wallBox(gw, 1.14, 0.08, 11.0, -7, 0.7, 0, cp); wallBox(gw, 1.14, 0.08, 11.0, 7, 0.7, 0, cp); wallBox(gw, 15.2, 0.07, 1.14, 0, 0.42, 6, cp);
    C.win = []; C.lamp = [];
    for (const s of [[-12, -11, 4.5, 8, 4], [-6.5, -11.5, 4, 11, 4], [-1.5, -12, 4.5, 7, 4], [3.6, -11.5, 4, 12, 4], [9, -11, 5, 9, 4], [14.5, -9, 4, 6.5, 5], [-13, -3.5, 4, 7, 5], [-13.5, 3, 4, 9.5, 5], [13.5, -2.5, 4, 8, 5], [13.5, 4, 4, 10, 5]]) {
      const col = [0x2a2f42, 0x3a3340, 0x26303a, 0x40342e][(r() * 4) | 0]; pv.add(new THREE.BoxGeometry(s[2], s[3], s[4]), TM(s[0], s[3] / 2, s[1]), { c: col, c2: col }); pv.add(new THREE.BoxGeometry(s[2] + 0.2, 0.18, s[4] + 0.2), TM(s[0], s[3], s[1]), { c: 0x15171d });
      const fz = Math.abs(s[0]) > 12 ? 0 : 1, nx = 3, ny = Math.floor(s[3] / 1.25); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (r() < 0.62) { const wx0 = fz ? s[0] + (i - 1) * s[2] * 0.28 : s[0] + (s[0] < 0 ? 1 : -1) * (s[2] / 2 + 0.02), wz0 = fz ? s[1] + s[4] / 2 + 0.02 : s[1] + (i - 1) * s[4] * 0.28; C.win.push([wx0, 1 + j * 1.25, wz0, r() < 0.75 ? 0 : 1, r() * 6]); }
    }
    for (const s of [[-7.9, -4.4], [-7.9, 2.2], [7.9, -2.2], [7.9, 4.4], [-3.6, -7.1], [3.6, -7.1]]) { pv.add(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6), TM(s[0], 1.3, s[1]), { c: 0x20232a, c2: 0x4a4f5a }); pv.add(new THREE.BoxGeometry(0.5, 0.06, 0.1), TM(s[0] + (s[0] < 0 ? 0.2 : s[0] > 0 && Math.abs(s[1]) < 7 ? -0.2 : 0), 2.6, s[1] + (Math.abs(s[1]) > 7 ? 0.2 : 0)), { c: 0x20232a }); C.lamp.push([s[0] + (Math.abs(s[1]) > 7 ? 0 : s[0] < 0 ? 0.4 : -0.4), 2.5, s[1] + (Math.abs(s[1]) > 7 ? 0.4 : 0)]); }
    for (const s of [[-8.3, -6.6], [8.3, 6.4], [8.4, -6.2]]) { pv.add(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 8), TM(s[0], 0.25, s[1]), { c: 0x2f6a3a, c2: 0x4f9a5a }); pv.add(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 8), TM(s[0], 0.52, s[1]), { c: 0x1f4a28 }); }
    for (const s of [[-8.4, 0], [8.4, 0.6]]) { pv.add(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 8), TM(s[0], 0.21, s[1]), { c: 0xc62828, c2: 0xff5a4a }); pv.add(GEO.sph, TM(s[0], 0.46, s[1], 0, 0, 0, 0.12), { c: 0xc62828 }); }
    C.amb = (t, dt) => {   // janelas acesas, luz dos postes no chao e a lua (tudo com brilho falso, sem luzes de verdade)
      for (const q of C.win) qA(q[0], q[1], q[2], 0.62, q[3] ? 0.45 : 1.0, q[3] ? 0.75 : 0.78, q[3] ? 1.0 : 0.35, 0.8 + 0.1 * Math.sin(t * 0.7 + q[4]), 0, 0, 1);
      for (const q of C.lamp) { qA(q[0], q[1], q[2], 1.0, 1.0, 0.85, 0.5, 0.95, 0, 0, 1); qA(q[0], 0.05, q[2], 5.2, 1.0, 0.72, 0.36, 0.24, 0, 0, 0); }
      qA(-9, 13, -22, 5, 0.9, 0.95, 1.0, 0.95, 0, 0, 1); qA(-9, 13, -22, 12, 0.5, 0.6, 1.0, 0.18, 0, 0, 1);
    };
  } else {                // CASTELO: muralha com ameias, torres nos cantos, tochas e pinheiros
    ringWalls(gw, 1.2, 0.86, 0.42);
    for (let i = -7; i <= 7; i++) { if (i & 1) { wallBox(gw, 0.56, 0.36, 1.1, i, 1.38, -6); wallBox(gw, 0.5, 0.2, 1.08, i, 0.52, 6); } }
    for (let i = -5; i <= 5; i++) if (i & 1) for (const sx of [-1, 1]) wallBox(gw, 1.1, 0.3, 0.56, sx * 7, 1.01, i);
    for (const sx of [-1, 1]) for (const q of [[-6, 1.95, 0.92], [6, 0.9, 0.8]]) {
      const cyl = new THREE.CylinderGeometry(q[2], q[2] * 1.06, q[1], 14, 1, true), u = cyl.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * q[1]); gw.add(cyl, TM(sx * 7.05, q[1] / 2, q[0]));
      pv.add(new THREE.CylinderGeometry(q[2] * 1.02, q[2] * 1.02, 0.06, 14), TM(sx * 7.05, q[1] - 0.12, q[0]), { c: 0x4a505c });
      for (let k = 0; k < 8; k++) if (k & 1) { const a = k / 8 * 6.283 + 0.39; wallBox(gw, 0.42, q[0] < 0 ? 0.34 : 0.2, 0.3, sx * 7.05 + Math.cos(a) * q[2] * 0.9, q[1] + (q[0] < 0 ? 0.15 : 0.08), q[0] + Math.sin(a) * q[2] * 0.9); }
    }
    C.torch = [];
    for (const s of [[-4.5, 1.2, -6], [0, 1.2, -6], [4.5, 1.2, -6], [-7, 0.86, -2.5], [-7, 0.86, 2.5], [7, 0.86, -2.5], [7, 0.86, 2.5]]) { pv.add(new THREE.CylinderGeometry(0.045, 0.06, 0.62, 6), TM(s[0], s[1] + 0.29, s[2]), { c: 0x2a2420, c2: 0x5a4632 }); pv.add(new THREE.CylinderGeometry(0.15, 0.07, 0.14, 8), TM(s[0], s[1] + 0.66, s[2]), { c: 0x2b2d33, c2: 0x6a6f7a }); C.torch.push([s[0], s[1] + 0.82, s[2], r() * 6]); }
    for (const s of [[-10.5, -8.5, 1.5], [-6.4, -9.3, 1.25], [-2, -9, 1.4], [2.6, -9.4, 1.2], [7, -9, 1.45], [11, -8, 1.3], [-10.2, -3, 1.3], [-10.8, 2.6, 1.5], [10.4, -2.4, 1.4], [10.9, 3.6, 1.3], [-9.8, 7.6, 1.1], [10, 8, 1.15], [-14, -6, 1.7], [14, -5, 1.7], [-14, 4, 1.6], [14.5, 5, 1.6]]) pine(pv, r, s[0], s[1], s[2]);
    rim(16, (x, z) => rock(pv, r, x, z, 0.18 + r() * 0.26, 0x4a505c, 0x9aa2b0)); rim(60, (x, z) => tuft(pa, r, x, z, 0.4 + r() * 0.3, 0x3f7a45, FOL.tuft), 7.9, 12); rim(18, (x, z) => tuft(pa, r, x, z, 0.6 + r() * 0.3, 0x2f6a40, FOL.leaf, 3), 8, 12.5);
    for (const sx of [-1, 1]) { pv.add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), TM(sx * 7.05, 2.6, -6), { c: 0x3a3a40 }); pv.add(new THREE.BoxGeometry(0.62, 0.36, 0.03), TM(sx * 7.05 + 0.33, 3.12, -6), { c: sx < 0 ? 0xc62828 : 0x1e4fb8, c2: sx < 0 ? 0xff5a4a : 0x4f8dff }); }
    C.amb = (t, dt) => {   // tochas: chama, brasas e clarão tremulando (sem luzes de verdade)
      for (const q of C.torch) { const fl = 0.8 + 0.2 * Math.sin(t * 13 + q[3]) * Math.sin(t * 7.3 + q[3] * 2); qA(q[0], q[1] + 0.1, q[2], 1.3 * fl, 1.0, 0.42, 0.08, 0.42, 0, 0, 1); qA(q[0], q[2] < -5 ? 0.04 : q[1] - 0.84, q[2] < -5 ? q[2] + 1.3 : q[2], 2.6 * fl, 1.0, 0.45, 0.1, 0.2, 0, 0, 0); if (Math.random() < dt * 14) pSpawn(0, q[0] + rnd(0.05), q[1], q[2] + rnd(0.05), rnd(0.12), 0.7 + Math.random() * 0.5, rnd(0.12), 0.42, 0.13, 0.03, 0); if (Math.random() < dt * 1.5) pSpawn(0, q[0], q[1] + 0.1, q[2], rnd(0.4), 0.9 + Math.random(), rnd(0.4), 0.9, 0.035, 0.01, CP.ember); }
    };
  }
  const wm = mkMat(tr, { c: texWall(m), vc: true, rough: 0.9, nk: 2 }), wg = gw.build(); tr.push(wg); const wall = new THREE.Mesh(wg, wm); wall.castShadow = wall.receiveShadow = true; root.add(wall);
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
  C.floorMat = mkMat(tr, { c: paintFloor(m, mapTiles(m)), clamp: 1, rough: [0.92, 0.95, 0.9, 0.92, 0.72, 0.8, 0.85, 0.55][m], nk: [1.1, 1.3, 0.9, 1.7, 2.2, 0.8, 1.6, 1.4][m] });
  C.pillarMat = mkMat(tr, { c: texPillar(m), vc: m === 1, rough: [0.85, 0.9, 0.95, 0.9, 0.8, 0.3, 0.85, 0.9][m], nk: 2 }); C.pillarGeo = pillarGeo(m, r); tr.push(C.pillarGeo);
  C.blockMat = mkMat(tr, { c: texBlock(m), rough: [0.85, 0.8, 0.85, 0.7, 0.75, 0.7, 0.8, 0.9][m], nk: 2 }); C.blockGeo = blockGeo(m); tr.push(C.blockGeo); C.blockRound = m === 3 || m === 4;
  C.debris = [0xb9854a, 0xb9854a, 0xe8e4da, 0xc0623a, 0x8a5a30, 0xeaf4ff, 0x8a5a30, 0xc89a62][m];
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
  for (const d of G.decals) d.t = 0; for (const q of G.rings) q.t = 1; for (const q of G.flashes) q.t = 0; P.n = 0;
  for (const c of G.chars) if (c) { c.alive = false; c.dead = 0; c.g.visible = false; } if (G.trophy) G.trophy.visible = false;
  if (G.hk) for (const h of G.hk) if (h) h.on = h.rope.visible = h.head.visible = false;
  const A = G.arena = new THREE.Group(); scene.add(A);
  scene.background = new THREE.Color(T.sky[1]).lerp(new THREE.Color(T.sky[0]), 0.55); scene.fog = new THREE.Fog(T.fog, 34, 90); scene.environment = C.env;
  sun.color.set(T.sun); sun.intensity = T.sunI * (G.lo ? 1.06 : 1); sun.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]).normalize().multiplyScalar(19); hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2] * (G.lo ? 3.3 : 1); ren.toneMappingExposure = T.exp;
  A.add(C.root);
  const floor = new THREE.Mesh(GEO.floor, C.floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; A.add(floor);
  const D = P.O, r = mulberry(V.epoch * 7 + 3);
  const pil = new THREE.InstancedMesh(C.pillarGeo, C.pillarMat, 30); let k = 0;
  for (let y = 1; y < GH; y += 2) for (let x = 1; x < GW; x += 2) { D.position.set(wx(x), 0.42, wz(y)); D.rotation.set(0, m === 1 ? r() * 6 : m === 0 || m === 2 ? ((r() * 4) | 0) * Math.PI / 2 : 0, 0); const s = m === 1 ? 0.92 + r() * 0.16 : 1; D.scale.set(s, s, s); D.updateMatrix(); pil.setMatrixAt(k++, D.matrix); }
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
  const L = [Q.A.mesh, Q.N.mesh, FL.mesh, P.deb, G.solidIM].concat(G.warm), st = L.map(o => o.visible), ic = [Q.A.g.instanceCount, Q.N.g.instanceCount, FL.g.instanceCount, P.deb.count, G.solidIM.count];
  for (const o of L) o.visible = true; Q.A.g.instanceCount = Math.max(1, ic[0]); Q.N.g.instanceCount = Math.max(1, ic[1]); FL.g.instanceCount = Math.max(1, ic[2]); P.deb.count = Math.max(1, ic[3]); G.solidIM.count = Math.max(1, ic[4]);
  try { ren.compile(scene, cam); ren.shadowMap.needsUpdate = true; gfxRender(); } catch (e) { console.warn('warm-up', e); }
  L.forEach((o, i) => { o.visible = st[i]; }); Q.A.g.instanceCount = ic[0]; Q.N.g.instanceCount = ic[1]; FL.g.instanceCount = ic[2]; P.deb.count = ic[3]; G.solidIM.count = ic[4]; ren.shadowMap.needsUpdate = true;
}

let _fxTex = null;
// atlas dos efeitos (4 células): brilho radial, anel, seta, quadrado arredondado
function fxAtlas() {
  if (_fxTex) return _fxTex; const c = cv(256, 64), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 64);
  let g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#8a8a8a'); g.addColorStop(0.7, '#2a2a2a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(96, 32, 24, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 11; x.beginPath(); x.arc(96, 32, 24, 0, 7); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(160, 56); x.lineTo(138, 14); x.lineTo(160, 22); x.lineTo(182, 14); x.closePath(); x.fill();
  x.fillStyle = '#fff'; rr(x, 198, 6, 52, 52, 9); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return _fxTex = t;
}

// ---------- ícones ----------
const PU_BG = ['#3a3f4f', '#c0271d', '#b08a00', '#0e5ea8', '#1f7a3c', '#7a22b5', '#c2185b', '#2a1a3a', '#d9541e', '#3a4a00', '#3b2a6b', '#0d6b7a', '#7a5a00', '#7a5a00', '#1f6b3a'];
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
  { base: 0, body: 0xff7a1a, arm: 0x2b2f3a, leg: 0x2b2f3a, glove: 0xffd23d, boot: 0xb8480a, belt: 0x23262f, trim: 0xffb52e, buck: 0xffe14a, mask: 'visor', mc: 0xffe14a, top: 'antenna', tc: 0x23262f, emb: 'bolt', ec: 0xffe14a },                       // Detonador
  { base: 1, body: 0x12b5a4, arm: 0xf4f7fa, leg: 0xf4f7fa, glove: 0xffd23d, boot: 0xffc21f, belt: 0xffd23d, trim: 0xf4f7fa, buck: 0xffffff, cape: 0xffd23d, mask: 'band', mc: 0xf4f7fa, top: 'star', tc: 0xffd23d, emb: 'star', ec: 0xffd23d },                                    // Cometa
  { base: 0, body: 0x8f9bb3, arm: 0x5d6880, leg: 0x3a4a72, glove: 0x3f62b8, boot: 0x4a5878, belt: 0x24407a, trim: 0xc8d4ea, buck: 0xffd23d, cape: 0x24407a, mask: 'helm', mc: 0xaab4c8, top: 'plume', tc: 0x2f6bff, emb: 'shield', ec: 0x4d8dff, metal: 0.55 },                        // Guardião
  { base: 2, body: 0x2c2838, arm: 0x2c2838, leg: 0x24212e, glove: 0x4a4360, boot: 0x4a4360, belt: 0xc2185b, trim: 0xc2185b, scarf: 0xc2185b, buck: 0xe8e8f4, cape: 0xc2185b, mask: 'ninja', mc: 0x2c2838, eye: 'head', vc: 0xe01e6b, emb: 'star4', ec: 0xff5fa2, sc: 0.97 },    // Vulto
  { base: 1, body: 0x3ddc84, arm: 0x1f9a58, leg: 0x1f9a58, glove: 0xfff06a, boot: 0x12683b, belt: 0x12683b, trim: 0xb6ff5a, buck: 0xfff06a, mask: 'cowl', mc: 0x4fe08f, eye: 'turret', vc: 0xfff06a, top: 'spines', tc: 0xffc93d, emb: 'swirl', ec: 0xfff06a, tail: 0x23ad63 },  // Camaleoa
  { base: 1, body: 0xf2f4ff, arm: 0xff4fd8, leg: 0x35c8ff, glove: 0xffe14a, boot: 0x7a5cff, belt: 0x7a5cff, trim: 0x5ff2ff, buck: 0xffe14a, mask: 'cowl', mc: 0xf2f4ff, eye: 'prism', vc: 0xff4fd8, top: 'halo', tc: 0x5ff2ff, emb: 'prism', ec: 0xffe14a },   // Prisma
  { base: 2, body: 0x9a6532, arm: 0x9a6532, leg: 0x4a5a3a, glove: 0x3f2614, boot: 0x3f2614, belt: 0x3f2614, trim: 0xf0d9ac, scarf: 0xd9281e, buck: 0xffd23d, cape: 0xd9281e, mask: 'cowl', mc: 0x6b4522, eye: 'gog', vc: 0xbfe9ff, top: 'pilot', tc: 0xf0d9ac, emb: 'wings', ec: 0xffd23d, sc: 1.02 },     // Ás
  // família: bonecos inspirados nas fotos (cabelo, barba, roupa e porte)
  { base: 3, body: 0x1c1f2a, arm: 0xb5794f, leg: 0x2a3550, skin: 0xc89f86, hair: 'afro', hc: 0x17120f, sc: 1.04 },                              // Paizão
  { base: 2, body: 0xd9281e, arm: 0xe2b08a, leg: 0x2a3550, skin: 0xfff4ea, hair: 'long', hc: 0x8f7446, hc2: 0xd2b77c, sc: 0.98 },             // Mamãe
  { base: 0, body: 0xe6dcc6, arm: 0xe6dcc6, leg: 0xa5682a, skin: 0xd8b6a2, hair: 'short', hc: 0x1d1612, sc: 0.93 },                           // Mano
  { base: 0, body: 0x9db0cf, arm: 0x9db0cf, leg: 0x15171c, skin: 0xd8b6a2, hair: 'curly', hc: 0x1a1410, sc: 0.88 },                           // Maninho
  // comicos: o granjeiro com um pintinho no chapeu de palha e o magico de cartola torta
  { base: 3, body: 0xd9342b, arm: 0xe2b08a, leg: 0x2f5fb8, skin: 0xe6b894, hair: 'short', hc: 0xf2f2ee, top: 'straw', tc: 0xe9c765, stache: 0xf2f2ee, nose: 0xe2574c, sc: 1.02, wide: 1.1 },   // Seu Pintinho
  { base: 1, body: 0x7a3fd0, arm: 0x7a3fd0, leg: 0x2a1b4a, skin: 0xf0cba8, hair: 'short', hc: 0x1a1420, top: 'tophat', tc: 0x1b1626, stache: 0x1a1420, bow: 0xff3d6e, cape: 0x1b1626, sc: 0.98 },   // Abracadabro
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
    m.onBeforeCompile = sh => { rimPatch(sh); sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;'); sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * (0.8 + 2.4 * diffuseColor.rgb), vGlow);\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'acc'; HMAT.set(k, m);
  }
  return m;
}
// luz de contorno: clareia a borda da silhueta para o boneco (mesmo de roupa escura) se separar do chão em qualquer arena
function rimPatch(sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimK = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += (diffuseColor.rgb * 0.75 + 0.07) * rimK * rimK * rimK;\n#include <opaque_fragment>'); }
function bodyMat() { const k = G.lo ? 'bodyL' : 'bodyH'; let m = HMAT.get(k); if (!m) { m = G.lo ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 }); m.onBeforeCompile = rimPatch; m.customProgramCacheKey = () => 'rim'; HMAT.set(k, m); } return m; }
function headMat(src, skin) { const k = (G.lo ? 'hdL' : 'hdH') + src.uuid + (skin == null ? '' : skin); let m = HMAT.get(k); if (!m) { m = G.lo ? new THREE.MeshLambertMaterial({ map: src.map, color: src.color }) : src.clone(); if (skin != null) m.color.set(skin); HMAT.set(k, m); } return m; }
const HA = (c, o) => ({ c, glow: !!(o && o.glow) });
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
function texData(t) { let d = TXD.get(t.uuid); if (!d) { const im = t.image, c = cv(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); d = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; TXD.set(t.uuid, d); } return d; }
// junta cabeça, corpo, braços e pernas (6 malhas com esqueleto) em UMA malha com cor por vértice: um draw call e um esqueleto por herói
function mergeSkin(m, L, hi) {
  const parts = []; let head = null; m.traverse(o => { if (o.isSkinnedMesh) { if (/Head$/.test(o.name)) head = o; else parts.push(o); } });
  if (!parts.length) return; if (head) parts.push(head);
  const sk = parts[0].skeleton, xf = parts.map(o => o.geometry.attributes.skinIndex && o.geometry.attributes.normal && o.geometry.attributes.uv && o.bindMatrix.equals(parts[0].bindMatrix) ? skinXf(o, sk) : null);
  if (xf.some(q => !q)) { for (const o of parts) { o.material = o === head ? headMat(head.material, L.skin) : heroMat(/Body$/.test(o.name) ? L.body : /Arm/.test(o.name) ? L.arm : L.leg); o.boundingSphere = _bSph; } return; }
  let g = SKG.get(hi);
  if (!g) {
    const Pp = [], Nn = [], Cc = [], SI = [], SW = [], I = [], R = ROLE[L.base], hood = L.mask === 'cowl' || L.mask === 'ninja' || L.hair === 'long', MO = new THREE.Matrix4().copy(m.matrixWorld).invert().multiply(sk.bones[0].matrixWorld).multiply(sk.boneInverses[0]).multiply(parts[0].bindMatrix), MI = new THREE.Matrix4().copy(MO).invert(); let base = 0;   // MO: do espaço do esqueleto para as unidades do modelo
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
        Pp.push(_p3.x, _p3.y, _p3.z); _s3.fromBufferAttribute(n, i).applyMatrix3(_n3).normalize(); Nn.push(_s3.x, _s3.y, _s3.z); Cc.push(_c1.r, _c1.g, _c1.b);
        SI.push(si.getX(i), si.getY(i), si.getZ(i), si.getW(i)); SW.push(sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i));
      }
      const ic = ge.index ? ge.index.count : p.count; for (let k = 0; k < ic; k += 3) {
        const t = [0, 1, 2].map(e => ge.index ? ge.index.getX(k + e) : k + e), gi = t.find(e => gl[e]);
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
// monta os acessórios do herói em volta do corpo base (unidades do modelo: cabeça centrada em y=1.72, raio ~0.5);
// tudo o que fica preso ao mesmo osso vira UMA malha (geometria guardada por herói, material único)
function dressHero(m, L, hi) {
    const HY = 1.66, HR = 0.535, F = Math.PI / 2, D2 = { side: THREE.DoubleSide };
  const bone = n => m.getObjectByName(n);
    const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };
  const sph = (r, ps, pl, ts, tl) => new THREE.SphereGeometry(r, 28, 12, ps, pl, ts, tl);
  const band = (c, t0, t1, w, r = 1.035, glow) => mesh(sph(HR * r, F - w, w * 2, t0, t1 - t0), HA(c, glow ? { glow: 1 } : D2), 0, HY, 0);
  const eyes = (c, r = 0.085) => { const g = new THREE.Group(); for (const sx of [-1, 1]) g.add(mesh(GEO.sphLo, HA(c, { glow: 1 }), sx * 0.185, HY - 0.05, HR * 1.0, r, r * 0.8, 0.03)); return g; };
  const tail = (c, x, y, z, rx, rz, w, l) => { const o = mesh(GEO.sphLo, HA(c), x, y, z, w, l, 0.035); o.rotation.set(rx, 0, rz); return o; };   // ponta de faixa amarrada
  const goggle = (c, rim, x, y, z, r) => { const gg = new THREE.Group(); gg.add(mesh(GEO.sphLo, HA(c, { glow: 1 }), 0, 0, 0, r, r, r * 0.45)); const t = mesh(new THREE.TorusGeometry(r, r * 0.26, 6, 20), HA(rim), 0, 0, 0); gg.add(t); gg.position.set(x, y, z); gg.rotation.y = x * 0.9; return gg; };
  const shape = (pts, dep) => { const sh = new THREE.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); const ge = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false }); ge.translate(0, 0, -dep / 2); return ge; };
  const starPts = (n, r0, r1) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, r = i & 1 ? r1 : r0; o.push([Math.sin(a) * r, Math.cos(a) * r]); } return o; };
  const kill = []; m.traverse(o => { if (!o.isMesh || o.isSkinnedMesh) return; const n = o.name; if (/Cape$/.test(n) && L.cape != null) o.material = heroMat(L.cape, D2); else if (/Helmet$/.test(n) && L.mask === 'helm') o.material = heroMat(L.mc, { metalness: 0.6, roughness: 0.35 }); else kill.push(o); });
  for (const o of kill) o.parent.remove(o);
  m.traverse(o => { if (o.isMesh && /Cape$/.test(o.name)) m.userData.cape = o; });
  if (m.userData.cape) { const o = m.userData.cape, pv = new THREE.Group(), w = _p3.set(0, 1.2, -0.12).applyMatrix4(m.matrixWorld); o.parent.worldToLocal(w); pv.position.copy(w); pv.quaternion.copy(o.parent.getWorldQuaternion(_q4)).invert(); o.parent.add(pv); pv.updateMatrixWorld(true); pv.attach(o); const h = new THREE.Group(); pv.add(h); h.add(o); m.userData.cape = h; }   // dobradiça nos ombros: a capa levanta na corrida (animChar)
  let acc = ACC.get(hi);
  if (!acc) {
    acc = [];
    const put = (bn, o) => { const b = bone(bn); if (!b) return; m.add(o); o.updateMatrixWorld(true); _bi.copy(b.matrixWorld).invert(); const gb = new GB(); o.traverse(q => { if (q.isMesh) gb.add(q.geometry, _bm.multiplyMatrices(_bi, q.matrixWorld), { c: q.material.c, glow: q.material.glow }); }); m.remove(o); if (gb.count) acc.push({ bn, g: gb.build({ uv: false, glow: true }) }); };
      const hd = new THREE.Group();
  if (L.hair) {   // o cabelo do modelo base recebe a cor certa em mergeSkin; aqui entra o volume por cima, sempre colado na linha do cabelo
    const H = HA(L.hc), H1 = HA(new THREE.Color(L.hc).multiplyScalar(1.9)), ball = (x, y, z, r, mt) => hd.add(mesh(GEO.ball, mt || H, x, HY + y, z, r, r, r));
    if (L.hair === 'curly' || L.hair === 'afro') {
      const af = L.hair === 'afro', r = mulberry(af ? 11 : 7), n = af ? 74 : 60; hd.add(mesh(hairGeo({ line: a => hairLine(a, af ? 0.86 : 0.8, 1.3, 1.95), rad: t => af ? 0.5 + 0.16 * Math.sin(Math.min(1, (1 - t) * 1.5) * F) : 0.515 + 0.09 * Math.sin(Math.min(1, (1 - t) * 2) * F), sy: af ? 1.2 : 1.12, c: L.hc }), HA(0, D2), 0, HY, 0));
      for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, t = Math.sqrt((i + 0.5) / n), th = t * (hairLine(a, af ? 0.86 : 0.8, 1.3, 1.95) - 0.06), R = af ? lerp(0.74, 0.53, t * t) : lerp(0.6, 0.5, t * t), q = af ? lerp(0.25, 0.13, t) + r() * 0.04 : 0.095 + r() * 0.035; ball(Math.sin(a) * Math.sin(th) * R, Math.cos(th) * R * (af ? 1.18 : 1.16), Math.cos(a) * Math.sin(th) * R, q, r() < 0.3 ? H1 : H); }
    }
    if (L.hair === 'long') { const c1 = new THREE.Color(L.hc), c2 = new THREE.Color(L.hc2); hd.add(mesh(hairGeo({ long: 1, c: c1, c2 }), HA(0, D2), 0, HY, 0)); }
    if (L.hair === 'short') for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.15, o = mesh(GEO.sphLo, i & 1 ? H1 : H, x, HY + 0.53 - Math.abs(x) * 0.25, 0.06, 0.115, 0.1, 0.4 - Math.abs(x) * 0.3); o.rotation.set(-0.14, x * 0.4, 0); hd.add(o); }   // mechas penteadas para trás
  }
  if ((L.mask === 'helm' || L.mask === 'ninja' || L.hair)) for (const sx of [-1, 1]) hd.add(mesh(GEO.sphLo, HA(0xffffff, { glow: 1 }), sx * 0.2 + 0.022, HY - 0.02, L.base === 0 || L.base === 3 ? 0.448 : 0.44, 0.02, 0.024, 0.014));   // brilho no olho
  if (L.mask === 'band') { hd.add(band(L.mc, 1.42, 1.92, Math.PI, 1.0)); for (const sx of [-1, 1]) hd.add(goggle(0xffffff, 0x0c7568, sx * 0.19, HY - 0.05, HR * 0.97, 0.1)); for (const sx of [-1, 1]) hd.add(tail(L.mc, sx * 0.13, HY - 0.3, -0.62, 0.45, sx * 0.4, 0.07, 0.24)); }
  if (L.mask === 'visor') { hd.add(band(L.tc, 1.4, 1.94, 1.32, 1.02)); hd.add(band(L.mc, 1.48, 1.84, 1.18, 1.07, 1)); hd.add(band(L.tc, 1.58, 1.76, Math.PI, 0.99)); }
  if (L.mask === 'head') hd.add(mesh(sph(HR * 1.04, 0, Math.PI * 2, 1.0, 0.3), HA(L.mc, D2), 0, HY, 0));
  if (L.mask === 'cowl' || L.mask === 'ninja') {
    hd.add(mesh(sph(HR * 1.1, 0, Math.PI * 2, 0, 1.2), HA(L.mc, D2), 0, HY, 0));
    hd.add(mesh(sph(HR * 1.1, F + 1.05, Math.PI * 2 - 2.1, 1.18, 1.5), HA(L.mc, D2), 0, HY, 0));
    if (L.mask === 'ninja') { hd.add(band(L.mc, 1.9, 2.8, 1.1, 1.08)); hd.add(mesh(GEO.sphLo, HA(L.vc), 0, HY + 0.2, -0.6, 0.1, 0.09, 0.07)); for (const sx of [-1, 1]) hd.add(tail(L.vc, sx * 0.15, HY - 0.02, -0.74, 0.7, sx * 0.55, 0.085, 0.3)); }
    if (L.eye === 'prism') { hd.add(band(0x3a3d66, 1.4, 1.92, 1.12, 1.1)); [0xff4fd8, 0xffe14a, 0x5ff2ff].forEach((c, i) => hd.add(band(c, 1.46 + i * 0.133, 1.46 + (i + 1) * 0.133, 1.04, 1.14, 1))); }
    else if (L.eye === 'gog') { hd.add(band(0x2a1a0e, 1.5, 1.78, Math.PI, 1.115)); for (const sx of [-1, 1]) hd.add(goggle(L.vc, 0xd9a441, sx * 0.19, HY - 0.04, HR * 1.06, 0.125)); }
    else if (L.eye === 'turret') for (const sx of [-1, 1]) { const o = mesh(GEO.sphLo, HA(L.mc), sx * 0.3, HY + 0.17, HR * 0.78, 0.21, 0.21, 0.2); hd.add(o); hd.add(goggle(L.vc, 0x12683b, sx * 0.33, HY + 0.17, HR * 1.12, 0.115)); hd.add(mesh(GEO.sphLo, HA(0x10241a), sx * 0.352, HY + 0.17, HR * 1.12 + 0.05, 0.04, 0.06, 0.03)); } else if (L.eye === 'band') { hd.add(band(L.vc, 1.42, 1.9, 1.08, 1.04)); hd.add(eyes(0xffffff)); } else if (L.eye === 'head') hd.add(mesh(sph(HR * 1.12, 0, Math.PI * 2, 1.0, 0.2), HA(L.vc, D2), 0, HY, 0));
  }
  if (L.mask === 'brick') { hd.add(mesh(new THREE.BoxGeometry(1.14, 0.34, 1.12), HA(L.mc, { roughness: 0.95 }), 0, HY + 0.44, 0)); for (const sx of [-1, 1]) hd.add(mesh(new THREE.BoxGeometry(0.16, 0.5, 0.8), HA(L.mc, { roughness: 0.95 }), sx * 0.5, HY + 0.05, -0.1)); }
  if (L.top === 'spines') for (let i = 0; i < 6; i++) { const a = 0.75 - i * 0.42, R = HR * 1.1, h = 0.24 - Math.abs(i - 2) * 0.025, o = mesh(new THREE.ConeGeometry(0.085, h, 5), HA(L.tc), 0, HY + Math.cos(a) * (R + h * 0.38), Math.sin(a) * (R + h * 0.38), 0.55, 1, 1.15); o.rotation.x = a; hd.add(o); }
  if (L.top === 'antenna') {   // fone de inventor com duas antenas
    const t = mesh(new THREE.TorusGeometry(HR * 1.2, 0.06, 6, 22, Math.PI), HA(L.body), 0, HY, -0.04, 1, 1.02, 1.5); hd.add(t);
    for (const sx of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 14), HA(L.body), sx * HR * 1.14, HY - 0.06, -0.04); e.rotation.z = F; hd.add(e); const e2 = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), HA(L.mc, { glow: 1 }), sx * HR * 1.3, HY - 0.06, -0.04); e2.rotation.z = F; hd.add(e2); const a = mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.4, 6), HA(L.tc), sx * HR * 1.14, HY + 0.4, -0.04); a.rotation.z = -sx * 0.12; hd.add(a); hd.add(mesh(GEO.sphLo, HA(L.mc, { glow: 1 }), sx * HR * 1.18, HY + 0.63, -0.04, 0.11, 0.11, 0.11)); }
  }
  if (L.top === 'star') { hd.add(band(L.tc, 1.0, 1.13, Math.PI, 1.04)); const o = mesh(shape(starPts(5, 0.2, 0.09), 0.07), HA(L.tc, { glow: 1 }), 0, HY + 0.3, HR * 0.98); o.rotation.x = -0.35; hd.add(o); }
  if (L.top === 'plume') for (let i = 0; i < 11; i++) { const a = 0.4 - i * 0.2, q = 0.2 - Math.abs(i - 4) * 0.014; hd.add(mesh(GEO.ball, HA(i & 1 ? L.tc : 0x1f52d8), 0, HY + Math.cos(a) * 0.7 + 0.05, Math.sin(a) * 0.7, 0.085, q, q)); }
  if (L.top === 'pilot') { const t = mesh(new THREE.TorusGeometry(HR * 1.1, 0.035, 5, 20, Math.PI * 0.95), HA(L.tc), 0, HY, 0); t.rotation.y = -F; hd.add(t); for (const sx of [-1, 1]) hd.add(mesh(GEO.sphLo, HA(0x4c3018), sx * HR * 1.0, HY - 0.26, 0.04, 0.09, 0.2, 0.17)); hd.add(band(L.tc, 1.1, 1.22, 1.15, 1.14)); }
  if (L.top === 'tiara') for (let i = -2; i <= 2; i++) { const a = F + i * 0.42, c = mesh(new THREE.ConeGeometry(0.075, i === 0 ? 0.42 : 0.3, 5), HA(L.tc, { roughness: 0.2, metalness: 0.3 }), -Math.cos(a) * HR * 0.86, HY + 0.52, Math.sin(a) * HR * 0.86); hd.add(c); }
  if (L.top === 'halo') { const t = mesh(new THREE.TorusGeometry(0.66, 0.045, 6, 28), HA(L.tc, { glow: 1 }), 0, HY + 0.05, -0.3); hd.add(t); const o = mesh(new THREE.OctahedronGeometry(0.15), HA(0xff4fd8, { glow: 1 }), 0, HY + 0.62, 0.12, 0.8, 1.15, 0.8); hd.add(o); for (const sx of [-1, 1]) hd.add(mesh(new THREE.OctahedronGeometry(0.09), HA(sx < 0 ? 0xffe14a : 0x5ff2ff, { glow: 1 }), sx * 0.24, HY + 0.55, 0.1)); }
  if (L.top === 'straw') {   // chapeu de palha largo, com um pintinho amarelo em cima
    const br = mesh(new THREE.CylinderGeometry(HR * 1.75, HR * 1.9, 0.07, 20), HA(L.tc, { roughness: 0.9 }), 0, HY + 0.4, 0); br.rotation.x = -0.1; hd.add(br);
    hd.add(mesh(new THREE.CylinderGeometry(HR * 0.8, HR * 0.95, 0.34, 16), HA(L.tc, { roughness: 0.9 }), 0, HY + 0.58, 0)); hd.add(mesh(new THREE.CylinderGeometry(HR * 0.97, HR * 0.97, 0.09, 16), HA(0xc2362b), 0, HY + 0.47, 0));
    hd.add(mesh(GEO.ball, HA(0xffe14a), 0.05, HY + 0.88, 0.02, 0.17, 0.15, 0.17)); hd.add(mesh(GEO.ball, HA(0xffe14a), 0.05, HY + 1.04, 0.1, 0.11, 0.11, 0.11)); const bk = mesh(new THREE.ConeGeometry(0.045, 0.1, 5), HA(0xff8a1f), 0.05, HY + 1.03, 0.23); bk.rotation.x = F; hd.add(bk);
    for (const sx of [-1, 1]) hd.add(mesh(GEO.ball, HA(0x14151b), 0.05 + sx * 0.05, HY + 1.08, 0.19, 0.022, 0.022, 0.022));
  }
  if (L.top === 'tophat') {   // cartola alta e torta, com faixa colorida
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(HR * 1.5, HR * 1.5, 0.06, 20), HA(L.tc), 0, 0, 0)); g.add(mesh(new THREE.CylinderGeometry(HR * 0.95, HR * 0.82, 0.8, 18), HA(L.tc), 0, 0.42, 0)); g.add(mesh(new THREE.CylinderGeometry(HR * 0.86, HR * 0.84, 0.12, 18), HA(L.bow || 0xff3d6e, { glow: 1 }), 0, 0.12, 0));
    g.position.set(0.06, HY + 0.44, 0); g.rotation.z = -0.22; g.rotation.x = -0.08; hd.add(g);
  }
  if (L.stache != null) for (const sx of [-1, 1]) {   // bigodao: duas pontas viradas para cima
    hd.add(mesh(GEO.ball, HA(L.stache), sx * 0.13, HY - 0.2, HR * 0.98, 0.15, 0.065, 0.07)); const tp = mesh(GEO.ball, HA(L.stache), sx * 0.29, HY - 0.15, HR * 0.9, 0.07, 0.09, 0.05); tp.rotation.z = sx * 0.6; hd.add(tp);
  }
  if (L.nose != null) hd.add(mesh(GEO.ball, HA(L.nose), 0, HY - 0.1, HR * 1.04, 0.085, 0.085, 0.085));
  put('head', hd);
  if (L.bow != null) { const bw = new THREE.Group(); for (const sx of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(0.12, 0.22, 8), HA(L.bow), sx * 0.13, 1.26, 0.36); c.rotation.z = sx * F; bw.add(c); } bw.add(mesh(GEO.ball, HA(L.bow), 0, 1.26, 0.37, 0.06, 0.06, 0.06)); put('chest', bw); }
  // emblema em relevo no peito, sobre uma placa escura (antes era um recorte plano que afundava na roupa)
  const ch = new THREE.Group(), E = HA(L.ec, { glow: 1 }), ez = L.base === 1 ? 0.4 : 0.375, ey = 0.99, at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, ey + y, ez + z); o.rotation.x = -0.12; ch.add(o); return o; }, poly = (p, d = 0.04, m = E) => new THREE.Mesh(shape(p, d), m);
  if (L.emb) { const o = at(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, L.emb === 'wings' ? 6 : 18), HA(L.emb === 'shield' ? 0xe8eefc : 0x1d2030)), 0, 0, -0.025); o.rotation.x = F - 0.12; }
  if (L.emb === 'bolt') at(poly([[0.03, 0.14], [-0.08, -0.02], [-0.01, -0.02], [-0.03, -0.14], [0.08, 0.03], [0.01, 0.03]]));
  if (L.emb === 'star') at(poly(starPts(5, 0.14, 0.06)));
  if (L.emb === 'star4') at(poly(starPts(4, 0.15, 0.045)));
  if (L.emb === 'prism') { at(poly([[0, 0.12], [-0.12, -0.08], [0.12, -0.08]])); at(poly([[0, 0.045], [-0.045, -0.04], [0.045, -0.04]], 0.05, HA(0xff4fd8, { glow: 1 }))); }
  if (L.emb === 'wings') { at(new THREE.Mesh(GEO.sphLo, E)).scale.set(0.055, 0.055, 0.04); for (const sx of [-1, 1]) at(poly([[sx * 0.05, 0.03], [sx * 0.26, 0.09], [sx * 0.2, 0.0], [sx * 0.14, -0.035], [sx * 0.05, -0.04]])); }
  if (L.emb === 'shield') at(poly([[-0.1, 0.1], [0, 0.125], [0.1, 0.1], [0.095, -0.02], [0, -0.13], [-0.095, -0.02]]));
  if (L.emb === 'shield') { at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 5), E)).rotation.z = Math.PI; }
  if (L.emb === 'swirl') { at(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 6, 20, 4.8), E)); at(new THREE.Mesh(GEO.sphLo, E)).scale.set(0.045, 0.045, 0.03); }
  put('chest', ch);
  if (L.tail != null) { const tl = new THREE.Group(); let px = 0, py = 0.5, pz = -0.3; for (let i = 0; i < 15; i++) { const a = -0.5 + i * 0.42, st = 0.115 * (1 - i * 0.045), q = 0.095 * (1 - i * 0.05); tl.add(mesh(GEO.ball, HA(i % 4 === 3 ? L.trim : L.tail), px, py, pz, q * 0.9, q, q)); pz -= Math.cos(a) * st; py += Math.sin(a) * st; } put('hips', tl); }
  if (L.fists != null) for (const sd of ['l', 'r']) put('hand' + sd, mesh(GEO.sphLo, HA(L.fists), sd === 'l' ? 0.82 : -0.82, 1.1, 0, 0.21, 0.21, 0.21));
  if (L.pads != null) for (const sd of ['l', 'r']) put('upperarm' + sd, mesh(new THREE.BoxGeometry(0.34, 0.26, 0.42), HA(L.pads, { roughness: 0.95 }), sd === 'l' ? 0.36 : -0.36, 1.2, 0));
    ACC.set(hi, acc);
  }
  for (const a of acc) { const b = bone(a.bn); if (b) b.add(new THREE.Mesh(a.g, accMat())); }
}
const MD = { ready: false, ver: 0, src: [], h: [], clips: {} };
async function loadModels() {
  if (!HOSTED) return;
  const simple = () => { if (MD.ready) return; makePortraits(); gfxResize(); UI.renderChars(); UI.sig.lobby = ''; UI.sig.chips = ''; }, slow = setTimeout(simple, 2500);   // rede lenta ou sem modelos: retrato do boneco simples
  try {
    const L = new GLTFLoader(), ld = u => new Promise((res, rej) => L.load(u, res, undefined, rej));
    const all = await Promise.all([ld('models/anims.glb')].concat(MODELS.map(n => ld('models/' + n + '.glb'))));
    for (const c of all[0].animations) MD.clips[c.name] = c;
    for (let i = 0; i < MODELS.length; i++) { const sc = all[i + 1].scene; sc.traverse(o => { if (o.isMesh && o.material) { o.material.roughness = 0.72; o.material.metalness = 0.05; } }); sc.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(sc); MD.src[i] = sc; MD.h[i] = Math.max(0.5, bb.max.y - bb.min.y); }
    clearTimeout(slow); MD.ready = true; MD.ver++; makePortraits(); gfxResize(); UI.renderChars(); UI.sig.lobby = ''; UI.sig.chips = '';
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
function mkShield(g, s, y) { if (!G.shieldMat) G.shieldMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fc3ff).multiplyScalar(1.4), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); const sh = new THREE.Mesh(GEO.sphLo, G.shieldMat); sh.scale.setScalar(s); sh.position.y = y; sh.visible = false; g.add(sh); return sh; }
function buildChar(ch, slot) {
  const L = LOOKS[ch]; let c;
  if (!MD.ready || !MD.src[L.base]) c = buildCharProc(ch, slot);
  else {
    geos(); const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
    const m = SkeletonUtils.clone(MD.src[L.base]), k0 = 0.6 * (L.sc || 1); m.scale.set(k0 * (L.wide || 1), k0, k0 * (L.wide || 1)); m.updateMatrixWorld(true); dressHero(m, L, ch); mergeSkin(m, L, ch); rig.add(m);
    const mixer = new THREE.AnimationMixer(m), acts = {}; for (const k in MD.clips) acts[k] = mixer.clipAction(MD.clips[k]);
    c = { g, rig, shield: mkShield(g, 0.72, 0.66), ch, mixer, acts, cur: null, curName: '', one: 0, board: null, ph: 0, x: 0, y: 0, rot: 0, alive: false, dead: 0, sc: 1, col: CHARS[ch].col, root: m, tagY: 1.62, cape: m.userData.cape || null, head: m.getObjectByName('head'), hq: null, lk: 0, seed: slot * 1.7 + ch * 0.9 };
    setAnim(c, 'Idle', 0); mixer.update(0.03);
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
    else { const n = st.win ? 'Cheer' : st.stun ? 'Hit_B' : st.dash ? 'Dodge_Forward' : st.moving ? 'Running_A' : 'Idle'; setAnim(c, n, 0.12); if (n === 'Running_A') c.cur.timeScale = 1.6 * Math.pow((st.sp || 3.6) / 3.6, 0.8); }   // passada acompanha a velocidade real (antes era fixa e o pé patinava)
    // parado: respira, olha em volta; correndo: a capa levanta. A pose do clipe é guardada e devolvida antes do mixer para o giro não acumular
    const hd = c.head; if (hd && c.hq) hd.quaternion.copy(c.hq);
    c.mixer.update(dt);
    const idle = c.alive && c.curName === 'Idle' ? 1 : 0; c.lk += (idle - c.lk) * Math.min(1, dt * 6);
    if (hd) { (c.hq || (c.hq = new THREE.Quaternion())).copy(hd.quaternion); if (c.lk > 0.01) { const u = t * 0.55 + c.seed, a = Math.sin(u) + 0.6 * Math.sin(u * 2.3 + 1); hd.quaternion.multiply(_q4.setFromEuler(_e3.set(0, clamp(a, -0.9, 0.9) * 0.42 * c.lk, Math.sin(u * 1.4) * 0.06 * c.lk, 'YXZ'))); } }
    if (c.cape) { const tg = st.dash ? 1.15 : st.moving ? 0.62 + 0.14 * Math.sin(t * 13 + c.seed) : st.win ? 0.35 + 0.25 * Math.sin(t * 9) : 0.05 + 0.035 * Math.sin(t * 1.9 + c.seed); c.cape.rotation.x += (tg - c.cape.rotation.x) * Math.min(1, dt * 8); }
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
function portraitScene() { const ps = new THREE.Scene(); ps.background = new THREE.Color(0x1a2033); ps.add(new THREE.HemisphereLight(0xffffff, 0x445066, G.lo ? 2.6 : 1.5)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(1.5, 2.5, 3); ps.add(d); return ps; }
function charShot(i, ry, w, h) {   // retrato grande de um personagem (usado nos testes)
  const ps = portraitScene(), pc = new THREE.PerspectiveCamera(26, w / h, 0.1, 10);
  pc.position.set(0, 0.85, 3.6); pc.lookAt(0, 0.7, 0); const c = buildChar(i, 0); c.g.rotation.y = ry; ps.add(c.g);
  const pr = ren.getPixelRatio(), sz = new THREE.Vector2(); ren.getSize(sz); ren.setPixelRatio(1); ren.setSize(w, h, false); ren.render(ps, pc); const u = ren.domElement.toDataURL('image/png'); ren.setPixelRatio(pr); ren.setSize(sz.x, sz.y, false); charFree(c); return u;
}
function mdInfo() { const out = []; for (let i = 0; i < MD.src.length; i++) { const sc = MD.src[i]; sc.updateMatrixWorld(true); const r = [], f = v => v.toArray().map(x => +x.toFixed(2)).join(',');
  sc.traverse(o => { if (o.isBone && /^(head|chest|hips|spine|hand\.?[lr]|handslot\.?[lr]|upperarm\.?l|lowerarm\.?l|upperleg\.?l|foot\.?l)$/i.test(o.name)) r.push(o.name + '@' + f(o.getWorldPosition(new THREE.Vector3()))); if (o.isMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); r.push(o.name + (o.isSkinnedMesh ? '*' : '') + ' [' + f(bb.min) + ' | ' + f(bb.max) + '] vis=' + o.visible); } });
  out.push(i + ' h=' + MD.h[i].toFixed(2) + '\n  ' + r.join('\n  ')); } return out.join('\n'); }
function makePortraits() {
  const ps = portraitScene(), pc = new THREE.PerspectiveCamera(26, 0.9, 0.1, 10);
  if (MD.ready) { pc.position.set(0.5, 1.17, 2.4); pc.lookAt(0, 0.98, 0); } else { pc.position.set(0.35, 0.98, 1.75); pc.lookAt(0, 0.8, 0); }
  ren.setPixelRatio(1); ren.setSize(432, 480, false);
  for (let i = 0; i < NCH; i++) { const c = buildChar(i, i & 3); poseBoard(c, false); c.g.rotation.y = 0.35; if (c.armL) c.armL.rotation.z = -0.1; ps.add(c.g); ren.render(ps, pc); try { G.portraits[i] = ren.domElement.toDataURL('image/png'); } catch (e) { G.portraits[i] = ''; } charFree(c); }
}
function makeIcons() { for (let t = 0; t < 15; t++) G.icons[t] = iconCanvas(t, 64, false).toDataURL(); }

// ---------- efeitos: partículas, brilhos, sombras de contato e anéis em 2 draw calls + chamas em 1 ----------
// Q.A = quads aditivos (fogo, faíscas, brilhos); Q.N = quads normais (sombras, queimado, anéis, fumaça, pétalas)
// cada instância: iA = x,y,z,tamanho; iB = r,g,b,alfa; iC = rotação, célula do atlas, 0 = deitado no chão / 1 = virado para a câmera
const Q = { A: null, N: null };
const QV = `attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; varying vec2 vUv; varying vec4 vC;
void main() { float c = cos(iC.x), s = sin(iC.x); vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iA.w; vUv = vec2((uv.x + iC.y) * 0.25, uv.y); vC = iB;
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
function qSend(o) { const n = o.n; o.g.instanceCount = n; o.mesh.visible = n > 0; if (n) { aSend(o.A, n * 4); aSend(o.B, n * 4); aSend(o.C, n * 3); } o.n = 0; }

// chamas: por célula, um clarão no chão (liga com as vizinhas e arredonda nas pontas) + labaredas de ruído subindo
const FL = { cap: 300, n: 0 };
const FV = `attribute vec4 iA; attribute vec4 iN; attribute float iV; varying vec2 vUv; varying float vK; varying float vTh; varying vec4 vN; varying float vS; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2; varying float vSp;
void main() { vUv = uv; vK = position.z; vTh = iA.w; vN = iN; vS = iA.z; float hf;
if (iV < 0.5) { vC0 = vec3(0.8, 0.07, 0.0); vC1 = vec3(1.0, 0.34, 0.015); vC2 = vec3(1.0, 0.86, 0.45); vSp = 1.0; hf = 1.2; }
else if (iV < 1.5) { vC0 = vec3(0.0, 0.16, 0.85); vC1 = vec3(0.1, 0.62, 1.0); vC2 = vec3(0.86, 1.0, 1.0); vSp = 0.4; hf = 0.85; }
else { vC0 = vec3(0.55, 0.0, 0.7); vC1 = vec3(1.0, 0.14, 0.85); vC2 = vec3(1.0, 0.86, 1.0); vSp = 2.0; hf = 1.0; }
if (position.z < 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + position.x, 0.03, iA.y + position.y, 1.0);
else { vec4 mv = viewMatrix * vec4(iA.x, 0.04, iA.y + 0.4, 1.0); mv.xy += vec2(position.x * 1.3, position.y * hf * (0.5 + 0.5 * iA.w)); gl_Position = projectionMatrix * mv; } }`;
const FF = `uniform sampler2D uN; uniform float uT; uniform float uB; varying vec2 vUv; varying float vK; varying float vTh; varying vec4 vN; varying float vS; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2; varying float vSp;
void main() { float h;
if (vK < 0.5) { vec2 q = vUv - 0.5; float d = length(q);
d = min(d, mix(9.0, length(vec2(max(q.x, 0.0), q.y)), vN.x)); d = min(d, mix(9.0, length(vec2(min(q.x, 0.0), q.y)), vN.y));
d = min(d, mix(9.0, length(vec2(q.x, max(q.y, 0.0))), vN.z)); d = min(d, mix(9.0, length(vec2(q.x, min(q.y, 0.0))), vN.w));
float n = texture2D(uN, vUv * 0.8 + vec2(vS + uT * 0.35 * vSp, vS * 1.7 + uT * 0.8 * vSp)).r * texture2D(uN, vUv * 1.3 - vec2(vS, uT * 1.1 * vSp)).g * 2.2;
float w = 0.2 + 0.23 * vTh; h = clamp(1.0 - (d + (n - 0.5) * 0.1) / w, 0.0, 1.0); h = h * (0.4 + 0.75 * n) * (0.4 + 0.6 * vTh) * 1.02; }
else { float n1 = texture2D(uN, vec2(vUv.x * 0.9 + vS, vUv.y * 0.55 - uT * 1.5 * vSp)).r; float n2 = texture2D(uN, vec2(vUv.x * 1.9 - vS * 2.0, vUv.y * 1.2 - uT * 2.4 * vSp)).g;
float n = n1 * 0.6 + n2 * 0.4; float ex = vUv.x * 2.0 - 1.0; float sl = ex < 0.0 ? mix(smoothstep(-1.0, -0.3, ex), 1.0, vN.x) : mix(smoothstep(1.0, 0.3, ex), 1.0, vN.y);
h = ((n * 1.9 - 0.2) * (1.0 - vUv.y * 0.85) + 0.3 * (1.0 - vUv.y) - vUv.y * 0.42) * sl * vTh; h = clamp(h, 0.0, 1.2) * 0.8 * smoothstep(0.0, 0.2, vUv.y); }
vec3 col = mix(vC0, vC1, smoothstep(0.2, 0.58, h)); col = mix(col, vC2, smoothstep(0.7, 1.05, h));
gl_FragColor = vec4(col * smoothstep(0.06, 0.32, h) * uB, 1.0);
#include <colorspace_fragment>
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
  const mat = new THREE.ShaderMaterial({ uniforms: { uN: { value: noiseTex() }, uT: U.t, uB: U.b }, vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  FL.mesh = new THREE.Mesh(g, mat); FL.mesh.frustumCulled = false; FL.mesh.renderOrder = 3; FL.mesh.matrixAutoUpdate = false; scene.add(FL.mesh);
}
function flameNew(f) {
  const n = f.cells.length, d = new Float32Array(n * 7), set = G.seen2 || (G.seen2 = new Set()); set.clear(); for (const c of f.cells) set.add(c[0] + c[1] * 32);
  for (let i = 0; i < n; i++) { const c = f.cells[i], o = i * 7, k = c[0] + c[1] * 32; d[o] = wx(c[0]); d[o + 1] = wz(c[1]); d[o + 2] = Math.random() * 7; d[o + 3] = set.has(k - 1) ? 1 : 0; d[o + 4] = set.has(k + 1) ? 1 : 0; d[o + 5] = set.has(k - 32) ? 1 : 0; d[o + 6] = set.has(k + 32) ? 1 : 0; }
  return { d, n, v: f.ice >= 2 ? 2 : f.ice ? 1 : 0 };
}
function flPush(o, th) { const A = FL.A.array, B = FL.Nb.array, Vv = FL.V.array, d = o.d; for (let i = 0; i < o.n && FL.n < FL.cap; i++) { const s = i * 7, j = FL.n++ * 4; A[j] = d[s]; A[j + 1] = d[s + 1]; A[j + 2] = d[s + 2]; A[j + 3] = th; B[j] = d[s + 3]; B[j + 1] = d[s + 4]; B[j + 2] = d[s + 5]; B[j + 3] = d[s + 6]; Vv[j >> 2] = o.v; } }
function flSend() { const n = FL.n; FL.g.instanceCount = n; FL.mesh.visible = n > 0; if (n) { aSend(FL.A, n * 4); aSend(FL.Nb, n * 4); aSend(FL.V, n); } FL.n = 0; }

// partículas: vetores pré-alocados (nada de objetos por partícula). k: 0 = fogo/faísca (aditivo), 1 = fumaça/poeira/pétala, 2 = destroço (cubo)
const PF = 18, P = { cap: 760, n: 0, d: null, deb: null, M: new THREE.Matrix4(), C: new THREE.Color(), O: new THREE.Object3D() };
const CP = { pink: [4, 1.2, 3.4], ice: [1.2, 2.6, 4], green: [1.5, 4, 2], tele: [0.6, 3, 4], die: [4, 1.2, 0.4], curse: [2.2, 0.4, 3], stun: [4, 3.4, 0.6], dash: [1.6, 0.6, 4], ember: [3, 1.1, 0.2], pet1: [1, 0.55, 0.75, 0.95], pet2: [1, 1, 1, 0.95], pet3: [1, 0.85, 0.3, 0.95], dust: [0.85, 0.68, 0.45, 0.14] };
function pSpawn(k, x, y, z, vx, vy, vz, life, s0, s1, col, delay = 0) {
  if (P.n >= P.cap) return; const d = P.d, o = P.n++ * PF; let r = 1, g = 1, b = 1, mode = 0, al = 0.34;
  if (k === 2) { P.C.set(col); r = P.C.r; g = P.C.g; b = P.C.b; } else if (typeof col === 'number') { if (k === 1) r = g = b = col; else mode = col; } else { r = col[0]; g = col[1]; b = col[2]; mode = 2; if (col.length > 3) al = col[3]; }
  d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = -delay; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = k; d[o + 14] = mode; d[o + 15] = Math.random() * 6.28; d[o + 16] = al; d[o + 17] = Math.random() * 6.28;
}
function pInit() {
  P.d = new Float32Array(P.cap * PF);
  P.deb = new THREE.InstancedMesh(GEO.cube, new THREE.MeshLambertMaterial(), 220); P.deb.frustumCulled = false; P.deb.setColorAt(0, P.C.setRGB(1, 1, 1)); P.deb.count = 0; P.deb.visible = false; P.deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(P.deb);
  const l = new THREE.PointLight(0xffa040, 0, 11, 2); l.position.set(0, -50, 0); l.visible = false; scene.add(l); G.lights.push(l);   // só no Máximo; fica sempre ligada (intensidade 0) para não recompilar shaders
  for (let i = 0; i < 44; i++) G.decals.push({ x: 0, z: 0, s: 1, t: 0, r: 0 });
  for (let i = 0; i < 6; i++) G.rings.push({ x: 0, z: 0, t: 1 });
  G.flashes = []; for (let i = 0; i < 8; i++) G.flashes.push({ x: 0, z: 0, t: 0, d: 1, s: 1, r: 1, g: 1, b: 1 });
}
function pUpdate(dt) {
  const d = P.d; let nd = 0; const deb = P.deb;
  for (let i = P.n - 1; i >= 0; i--) {
    const o = i * PF; let t = d[o + 6] + dt; d[o + 6] = t; if (t < 0) continue;
    const life = d[o + 7]; if (t >= life) { const l = --P.n; if (i !== l) d.copyWithin(o, l * PF, l * PF + PF); continue; }
    const f = t / life, k = d[o + 13], mode = d[o + 14];
    if (k === 2) { d[o + 4] -= 18 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; if (d[o + 1] < 0.06) { d[o + 1] = 0.06; d[o + 4] *= -0.4; d[o + 3] *= 0.6; d[o + 5] *= 0.6; } d[o + 15] += dt * 7; d[o + 17] += dt * 5; }
    else { if (k === 0 && mode === 1) d[o + 4] -= 10 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; const dm = 1 - dt * 1.8; d[o + 3] *= dm; d[o + 5] *= dm; }
    const s = lerp(d[o + 8], d[o + 9], f), x = d[o], y = d[o + 1], z = d[o + 2];
    if (k === 0) {
      let r, g, b; const a = 1 - f;
      if (mode === 0) { if (f < 0.2) { r = 2.4; g = 1.35; b = 0.4; } else if (f < 0.6) { const u = (f - 0.2) / 0.4; r = lerp(2.4, 1.7, u); g = lerp(1.35, 0.42, u); b = lerp(0.4, 0.04, u); } else { const u = (f - 0.6) / 0.4; r = lerp(1.7, 0.12, u); g = lerp(0.42, 0.01, u); b = 0.04 * (1 - u); } }
      else if (mode === 1) { r = 3 * a; g = 1.8 * a; b = 0.5 * a; }
      else { r = d[o + 10] * a; g = d[o + 11] * a; b = d[o + 12] * a; }
      qA(x, y, z, s * (mode === 1 ? 4.2 : 3.4), r, g, b, 1, d[o + 15], 0, 1);
    } else if (k === 1) { const ss = s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) / 0.8 * 0.9), al = d[o + 16]; if (al > 0.5) qN(x + Math.sin(t * 3 + d[o + 15]) * 0.15, y, z, s * 2.2, d[o + 10], d[o + 11], d[o + 12], al * Math.min(1, f * 8, (1 - f) * 5), d[o + 15] + t * 2, 3, 1); else qN(x, y, z, ss * 3.6, d[o + 10], d[o + 11], d[o + 12], al * (1.6 - f), d[o + 15], 0, 1); }
    else if (nd < 220) { const ss = s * (1 - f * f), O = P.O; O.position.set(x, y, z); O.rotation.set(d[o + 15], d[o + 17], 0); O.scale.set(ss, ss, ss); O.updateMatrix(); deb.setMatrixAt(nd, O.matrix); deb.setColorAt(nd, P.C.setRGB(d[o + 10], d[o + 11], d[o + 12])); nd++; }
  }
  if (nd || deb.count) { deb.count = nd; deb.visible = nd > 0; deb.instanceMatrix.needsUpdate = true; deb.instanceColor.needsUpdate = true; }
  const l = G.lights[0]; if (l.intensity > 0.5) l.intensity *= Math.exp(-dt * 8); else l.intensity = 0;
  for (const q of G.rings) if (q.t < 1) { q.t += dt * 2.6; const s = 0.9 + q.t * 7.5; qA(q.x, 0.3, q.z, s, 1, 0.75, 0.42, Math.max(0, 0.8 * (1 - q.t)), 0, 1, 0); }
  for (const q of G.flashes) if (q.t > 0) { q.t -= dt; const k = Math.max(0, q.t / q.d); qA(q.x, 0.05, q.z, q.s * (1.25 - 0.25 * k), q.r, q.g, q.b, k * k, 0, 0, 0); }
}
// queimado no chão: entra na frente das sombras (chamado antes dos personagens)
function decalsDraw(dt) { if (G.blood) for (const q of G.blood) if (q.t > 0) { q.t -= dt; const a = Math.min(0.85, q.t * 0.4), g = Math.min(1, (14 - q.t) * 5 + 0.3); for (let k = 0; k < 6; k++) { const an = q.r + k * 1.05, d = k ? q.s * g * (0.16 + (k % 3) * 0.07) : 0; qN(q.x + Math.cos(an) * d, 0.014 + k * 0.0005, q.z + Math.sin(an) * d, q.s * g * (k ? 0.32 + (k & 1) * 0.14 : 0.7), 0.32, 0.0, 0.005, a, an, 0, 0); } } for (const q of G.decals) if (q.t > 0) { q.t -= dt; qN(q.x, 0.012, q.z, q.s, 0.02, 0.015, 0.01, Math.min(0.62, q.t * 0.3), q.r, 0, 0); } }
function fxLight(x, z, col, i) { _c1.set(col); let q = G.flashes[0]; for (const w of G.flashes) if (w.t < q.t) q = w; q.x = x; q.z = z; q.d = q.t = 0.32; q.s = 2.6 + i * 0.035; q.r = _c1.r * 1.3; q.g = _c1.g * 1.3; q.b = _c1.b * 1.3; if (!G.lo) { const l = G.lights[0]; l.color.copy(_c1); l.position.set(x, 1.3, z); l.intensity = i; } }
function fxScorch(x, z, s) { let d = G.decals[0]; for (const q of G.decals) if (q.t < d.t) d = q; d.t = 4.5; d.x = x; d.z = z; d.s = s; d.r = Math.random() * 6; }
function fxExplosion(f) {
  const few = f.cells.length > 14;
  for (const c of f.cells) {
    const x = wx(c[0]), z = wz(c[1]);
    pSpawn(0, x + rnd(0.2), 0.45, z + rnd(0.2), rnd(0.6), 1.2 + Math.random(), rnd(0.6), 0.45, 0.2, 0.08, 0, 0.05);
    if (!few || Math.random() < 0.5) for (let k = 0; k < 3; k++) pSpawn(0, x, 0.4, z, rnd(4.5), 2.5 + Math.random() * 4, rnd(4.5), 0.45 + Math.random() * 0.4, 0.06, 0.012, 1);
    if (!few || Math.random() < 0.5) pSpawn(0, x + rnd(0.3), 0.3, z + rnd(0.3), rnd(0.5), 0.8 + Math.random() * 1.2, rnd(0.5), 0.9 + Math.random() * 0.6, 0.035, 0.008, CP.ember, 0.3);
    pSpawn(1, x + rnd(0.15), 0.5, z + rnd(0.15), rnd(0.3), 1.1 + Math.random() * 0.5, rnd(0.3), 1.2, 0.3, 0.6, 0.12 + Math.random() * 0.1, 0.25);
    if (Math.random() < 0.8) fxScorch(x, z, 1.5);
  }
  const x = wx(f.x), z = wz(f.y);
  fxLight(x, z, 0xffa040, 110);
  let r = G.rings[0]; for (const q of G.rings) if (q.t > r.t) r = q; r.t = 0; r.x = x; r.z = z;
  const near = distToMe(f.x, f.y); G.shake = Math.max(G.shake, near < 4 ? 0.34 : 0.2); if (near < 5) G.punch = Math.max(G.punch || 0, 1 - near / 6);
}
function fxDebris(c, col) { const x = wx(c % GW), z = wz((c / GW) | 0); for (let k = 0; k < 8; k++) pSpawn(2, x + rnd(0.3), 0.3 + Math.random() * 0.5, z + rnd(0.3), rnd(3.5), 2.5 + Math.random() * 4, rnd(3.5), 0.9 + Math.random() * 0.5, 0.1 + Math.random() * 0.14, 0.08, col); }
function fxBurst(x, z, col, n) { for (let k = 0; k < n; k++) pSpawn(0, x, 0.5, z, rnd(2.2), 1 + Math.random() * 2.5, rnd(2.2), 0.5 + Math.random() * 0.3, 0.1, 0.02, col); fxLight(x, z, _c2.setRGB(col[0] / 4, col[1] / 4, col[2] / 4), 40); }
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
  geos(); Q.N = qMake(800, false); flInit(); Q.A = qMake(1200, true); pInit();
  for (let ty = 0; ty < 7; ty++) bombFree(bombGet(ty)); puFree(puGet(0)); { const s = mkShield(scene, 0.01, -5); G.warm.push(s); } ren.debug.checkShaderErrors = !HOSTED;   // na web, não espera o driver conferir cada shader
  makeIcons(); if (!HOSTED) makePortraits();   // na web os retratos saem uma vez só, já com os modelos 3D (loadModels)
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
    G.comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.4, 1.9)); G.comp.addPass(new OutputPass());
  }
  if (ch) G.epoch = -1;   // troca Lambert <-> PBR: refaz arena e bonecos no próximo quadro
  ren.shadowMap.needsUpdate = true; G.shPend = true;
  gfxResize();
}
function gfxResize() {
  const w = G.w = Math.max(1, innerWidth), h = G.h = Math.max(1, innerHeight);
  ren.setPixelRatio(G.dprNow); ren.setSize(w, h, false); if (G.comp) { G.comp.setPixelRatio(G.dprNow); G.comp.setSize(w, h); }
  cam.aspect = w / h; cam.updateProjectionMatrix(); fitCamera();
}
// resolução adaptativa: mede o tempo de quadro suavizado; se o jogo ficar lento baixa o pixel ratio em passos de 0,1 (até 0,8)
// e só volta a subir devagar, com espera maior a cada vez que a subida não se sustenta. Não mexe na qualidade (setQuality).
function dprAdapt(dt) {
  if (!G.auto || dt > 0.1 || G.time - G.arenaT < 2 || document.hidden) return;
  const ms = dt * 1000; G.sclMs = G.sclMs ? G.sclMs + (ms - G.sclMs) * 0.06 : ms; G.sclT += dt;
  let n = G.dprNow;
  if (G.sclOff > G.time) return;
  // aparelho travado em 30 quadros (modo de economia do iPhone): baixar a resolução não acelera nada, só borra. Chegou ao piso sem ganho: devolve a nitidez
  if (G.sclMs > 21.5 && G.sclT > 1.2 && n <= 0.8 + 1e-3 && G.sclRef && G.sclMs > G.sclRef * 0.9) { n = G.dpr; G.sclOff = G.time + 90; G.sclRef = 0; }
  else if (G.sclMs > 21.5 && G.sclT > 1.2 && n > 0.8 + 1e-3) { if (n > G.dpr - 1e-3) G.sclRef = G.sclMs; n = Math.max(0.8, n - 0.1); if (G.time - G.sclUpT < 8) G.sclHold = Math.min(60, G.sclHold * 2); }
  else if (G.sclMs < 17.6 && G.sclT > G.sclHold && n < G.dpr - 1e-3) { n = Math.min(G.dpr, n + 0.1); G.sclUpT = G.time; }
  if (n !== G.dprNow) { G.dprNow = n; G.sclT = 0; G.sclMs = 0; ren.setPixelRatio(n); if (G.comp) G.comp.setPixelRatio(n); }
}
const _v = new THREE.Vector3();
function fitCamera() {
  const w = G.w, h = G.h, portrait = h > w;
  const mi0 = myIdx(), alive0 = mi0 >= 0 && V.slots[mi0].al, padTop = G.inGame ? (portrait ? 58 : 40) : 12, padBot = G.inGame ? (portrait ? (alive0 ? 196 : 60) : 4) : 12, padSide = (G.inGame && !portrait) ? Math.min(128, w * 0.14) : 2;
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
  let tx = G.camT.x, tz = G.camT.z, d = G.camD, az = 0;
  if (Game.mode === 'attract') { az = Math.sin(G.time * 0.13) * 0.3; d *= 0.92; }
  // em telas pequenas a câmera aproxima e acompanha o jogador
  const mi = myIdx(), small = Math.min(G.w, G.h) < 700, follow = G.inGame && (Game.cam === 2 || (Game.cam === 0 && small)) && mi >= 0 && V.slots[mi].al && V.ph !== 'rend';
  const cover = Math.max(0.5, Math.min(G.fitX || 1, G.fitY || 1)), Z = follow ? (Game.cam === 2 ? Math.min(cover, 0.6) : cover) : 1; G.fz += (Z - G.fz) * Math.min(1, dt * 4);
  if (G.fz < 0.999) { d *= G.fz; const F = followFit(d), p = rpos(mi >= 0 ? mi : 0), k = Math.min(1, dt * 6); if (!G.folOn) { G.folOn = true; G.fx0 = tx; G.fy0 = tz; } G.fx0 += (clamp(wx(p.x), F.x0, F.x1) - G.fx0) * k; G.fy0 += (clamp(wz(p.y) - F.uC, F.z0, F.z1) - G.fy0) * k; tx = G.fx0; tz = G.fy0; } else G.folOn = false;
  // fim de rodada: replay em câmera lenta no local da última eliminação, depois close no vencedor dançando
  const rp = !!G.replay, wn = V.ph === 'rend' && !rp && V.win >= 0 && Game.mode !== 'attract', zt = (rp && V.ld) || wn ? 1 : 0; G.zoom += (zt - G.zoom) * Math.min(1, dt * (rp ? 5 : 3));
  if (zt) { const q = wn ? rpos(V.win) : null; G.zx = q ? wx(q.x) : wx(V.ld[0]); G.zz = (q ? wz(q.y) : wz(V.ld[1])) + 0.4; G.zd = rp ? 0.46 : 0.5; }
  if (G.zoom > 0.002 && G.zx != null) { tx = lerp(tx, G.zx, G.zoom * 0.85); tz = lerp(tz, G.zz, G.zoom * 0.85); d = lerp(d, G.camD * (G.zd || 0.55), G.zoom); if (rp) az += ((G.replayP || 0) - 0.5) * 0.7 * G.zoom; else if (wn) az += Math.sin(G.time * 0.9) * 0.25 * G.zoom; }
  G.winK = (G.winK || 0) + ((wn ? 1 : 0) - (G.winK || 0)) * Math.min(1, dt * 2.5); const el = lerp(G.elev, Math.min(G.elev, 0.74), G.winK), ly = 0.55 * G.winK;   // close da vitória: a câmera desce para mostrar o rosto do campeão
  G.shake *= Math.exp(-dt * 7); G.punch = (G.punch || 0) * Math.exp(-dt * 9); d *= 1 - 0.06 * G.punch;
  cam.position.set(tx + Math.sin(az) * Math.cos(el) * d + rnd(G.shake), ly + Math.sin(el) * d + rnd(G.shake), tz + Math.cos(az) * Math.cos(el) * d + rnd(G.shake * 0.5)); cam.lookAt(tx, ly, tz); if (V.map === 6 && (V.ph === 'play' || G.replay)) { const p = V.el % 8, k = p > 5.6 && p < 7.2 ? Math.sin((p - 5.6) / 1.6 * Math.PI) : 0; if (k > 0) cam.rotateZ(((Math.floor(V.el / 8) & 1) ? -1 : 1) * 0.07 * k); }
  if (scene.fog) { scene.fog.near = d + 16; scene.fog.far = d + 120; }
}

// ---------- bombas e itens reaproveitados (nada é criado nem destruído durante a partida) ----------
const BG = [];
function bombGeo(ty) {
  if (BG[ty]) return BG[ty]; const b = new GB(), R = ty === 5 ? 0.44 : ty === 4 ? 0.4 : 0.33, col = [0x101218, 0x101218, 0x7fd8ff, 0x3ddc84, 0x8a1f9e, 0xc8ff2a, 0x101218][ty];
  b.add(new THREE.SphereGeometry(R, 18, 12), TM(0, 0.36, 0), { c: col }); b.add(new THREE.CylinderGeometry(0.11, 0.125, 0.11, 10), TM(0, 0.38 + R, 0), { c: 0x6b7080 }); b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 5), TM(0.03, 0.47 + R, 0, 0, 0, -0.4), { c: 0xc9a26a });
  if (ty === 1) { b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), TM(-0.08, 0.86, 0), { c: 0x6b7080 }); b.add(new THREE.TorusGeometry(R, 0.028, 5, 20), TM(0, 0.36, 0, Math.PI / 2), { c: 0xff2a2a }); }
  return BG[ty] = b.build({ uv: false });
}
const BSPK = [[6, 3.5, 1], [6, 0.3, 0.3], [1, 4, 6], [1, 5, 2], [6, 1, 5], [3, 7, 0.5], [6, 3.5, 1]];
function bombGet(ty) {
  if (!G.bombPool) G.bombPool = [[], [], [], [], [], [], []];
  let o = G.bombPool[ty].pop();
  if (!o) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ty === 5 ? 0.25 : 0.16, metalness: 0.35, emissive: [0, 0, 0x1a6a9a, 0x145a30, 0x4a0f5a, 0x6a9a00, 0][ty], emissiveIntensity: ty === 5 ? 1.4 : 1 }); if (ty === 3) { mat.transparent = true; mat.opacity = 0.5; } const g = new THREE.Mesh(bombGeo(ty), mat); scene.add(g); G.warm.push(g); o = { g, mat, ty }; }
  o.g.visible = true; o.sq = 1; o.fl = false; o.mv = false; return o;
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
  const mx = b.x - (o.lx == null ? b.x : o.lx), my = b.y - (o.ly == null ? b.y : o.ly); if (Math.abs(mx) + Math.abs(my) > 0.002) { const a = Math.atan2(mx, my); let d = a - o.g.rotation.y; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; o.g.rotation.y += d * Math.min(1, dt * 14); } o.lx = b.x; o.ly = b.y; o.g.rotation.x = 0;
  const panic = b.fuse < 1 ? 1 : 0, w = t * (22 + panic * 14);
  o.legs[0].rotation.x = Math.sin(w) * 1.1; o.legs[1].rotation.x = -Math.sin(w) * 1.1; o.body.position.y = Math.abs(Math.sin(w)) * 0.07; o.body.rotation.z = Math.sin(w * 0.5) * 0.16;
  o.wings[0].rotation.z = -0.3 - Math.abs(Math.sin(w * 0.9)) * (0.9 + panic * 0.5); o.wings[1].rotation.z = 0.3 + Math.abs(Math.sin(w * 0.9)) * (0.9 + panic * 0.5);
  o.head.rotation.x = Math.sin(w * 0.5) * 0.35 - 0.1; o.head.position.z = 0.22 + Math.sin(w * 0.5) * 0.05; const es = 1 + panic * 0.7 + Math.sin(t * 9) * 0.1; for (const e of o.eyes) e.scale.set(0.03 * es, 0.03 * es, 0.02);
  o.spark.scale.setScalar(0.05 + Math.abs(Math.sin(t * 31)) * 0.05); o.g.scale.setScalar(Math.min(1, (t - o.born) * 8) * (1.25 + panic * Math.sin(t * 40) * 0.08));
  if (Math.random() < 0.25) pSpawn(0, wx(o.x) + rnd(0.2), 0.35, wz(o.y) + rnd(0.2), rnd(1), 0.8 + Math.random(), rnd(1), 0.5, 0.05, 0.02, [3.4, 3.4, 3.2]);   // penas voando
  if (t > (o.clk || 0)) { o.clk = t + 0.28 + Math.random() * 0.2; Au.play('cluck', clamp(1.1 - distToMe(o.x, o.y) * 0.08, 0.25, 1) * (panic ? 1 : 0.7)); }
}
function cloneGet(b) { const sl = V.slots[b.o] || V.slots[0], c = buildChar(sl.ch, b.o); if (c.ring) c.ring.visible = false; if (c.tag) c.tag.visible = false; scene.add(c.g); if (c.mixer) setAnim(c, 'Running_A', 0); return { g: c.g, ch: c, ty: 7, mat: null, sq: 1, fl: false, mv: false }; }   // clone-bomba: um boneco igual ao dono, correndo
function puGet(ty) {
  if (!G.puMats) { G.puPool = []; G.puMats = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(i => { const tx = ctex(iconCanvas(i, 128, true)); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 }); }); }
  let m = G.puPool.pop(); if (!m) { m = new THREE.Mesh(GEO.pu, G.puMats[ty]); m.rotation.order = 'YXZ'; scene.add(m); G.warm.push(m); } m.material = G.puMats[ty]; m.visible = true; return m;
}
function puFree(m) { m.visible = false; G.puPool.push(m); }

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
  if (k >= 1 && !h.hit) { h.hit = true; fxBurst(h.ax, h.az, CP.stun, 8); G.shake = Math.max(G.shake, 0.12); }   // fincou na parede
  if (k >= 1 && Math.random() < 0.5) pSpawn(0, hx, 0.3, hz, rnd(0.8), 0.6, rnd(0.8), 0.3, 0.06, 0.02, CP.dash);   // rastro enquanto e puxado
}
// carro da Cidade a noite: passa pela rua de tempos em tempos (posicao deduzida do relogio da rodada)
function carBuild() {
  const g = new THREE.Group(), M = (c, ro = 0.35, me = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: ro, metalness: me }), E = c => new THREE.MeshBasicMaterial({ color: c });
  const tire = M(0x111216, 0.9, 0), rim = M(0xc9ced6, 0.25, 0.9), glass = M(0x0d1826, 0.08, 0.9), chrome = M(0xd6dae0, 0.2, 0.95), dark = M(0x1a1c21, 0.7, 0.2);
  const mk = () => { const q = new THREE.Group(); g.add(q); q.add2 = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); q.add(m); return m; }; return q; };
  const wheel = (q, x, z, r = 0.2, w = 0.16) => { q.add2(new THREE.CylinderGeometry(r, r, w, 16), tire, x, r, z, Math.PI / 2); q.add2(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10), rim, x, r, z, Math.PI / 2); };
  // CARRO: sedan esportivo (frente em +x)
  const c = mk(), paint = M(0xc8141c, 0.22, 0.65);
  c.add2(new RoundedBoxGeometry(2.25, 0.3, 0.96, 3, 0.1), paint, 0, 0.36, 0);                    // corpo baixo
  c.add2(new RoundedBoxGeometry(0.75, 0.14, 0.9, 2, 0.06), paint, 0.72, 0.52, 0, 0, -0.07);       // capo
  c.add2(new RoundedBoxGeometry(0.5, 0.14, 0.9, 2, 0.06), paint, -0.85, 0.53, 0, 0, 0.05);        // porta-malas
  c.add2(new RoundedBoxGeometry(1.05, 0.34, 0.8, 3, 0.13), glass, -0.15, 0.72, 0);               // vidros
  c.add2(new RoundedBoxGeometry(0.8, 0.06, 0.78, 2, 0.03), paint, -0.15, 0.9, 0);                // teto
  for (const x of [-0.42, 0.14]) c.add2(new THREE.BoxGeometry(0.06, 0.34, 0.82), paint, x, 0.72, 0);   // colunas
  c.add2(new THREE.BoxGeometry(0.08, 0.14, 0.98), dark, 1.13, 0.27, 0); c.add2(new THREE.BoxGeometry(0.08, 0.14, 0.98), dark, -1.13, 0.27, 0);   // para-choques
  c.add2(new THREE.BoxGeometry(0.03, 0.09, 0.4), chrome, 1.14, 0.38, 0);                          // grade
  for (const z of [-0.34, 0.34]) { c.add2(new THREE.BoxGeometry(0.04, 0.09, 0.2), E(0xfff3c4), 1.13, 0.42, z); c.add2(new THREE.BoxGeometry(0.04, 0.08, 0.24), E(0xff1a1a), -1.13, 0.44, z); c.add2(new THREE.BoxGeometry(0.1, 0.07, 0.07), paint, 0.32, 0.62, z * 1.5); }
  for (const x of [-0.72, 0.72]) for (const z of [-0.45, 0.45]) wheel(c, x, z);
  // CAMINHAO: cabine + bau comprido atras
  const k = mk(), cab = M(0x1f5fbf, 0.3, 0.5), box = M(0xe8e8ea, 0.55, 0.15);
  k.add2(new RoundedBoxGeometry(1.0, 1.05, 1.02, 3, 0.1), cab, 0.2, 0.92, 0);                    // cabine
  k.add2(new THREE.BoxGeometry(0.04, 0.4, 0.86), glass, 0.71, 1.12, 0); for (const z of [-0.52, 0.52]) k.add2(new THREE.BoxGeometry(0.45, 0.36, 0.03), glass, 0.38, 1.12, z);
  k.add2(new THREE.BoxGeometry(0.05, 0.34, 0.8), chrome, 0.72, 0.66, 0); k.add2(new THREE.BoxGeometry(0.14, 0.16, 1.08), chrome, 0.72, 0.4, 0);   // grade e para-choque
  for (const z of [-0.36, 0.36]) { k.add2(new THREE.BoxGeometry(0.04, 0.1, 0.18), E(0xfff3c4), 0.76, 0.56, z); k.add2(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), chrome, -0.22, 1.5, z * 1.3); k.add2(new THREE.BoxGeometry(0.05, 0.16, 0.1), dark, 0.6, 1.2, z * 1.7); k.add2(new THREE.BoxGeometry(0.05, 0.12, 0.22), E(0xff1a1a), -3.42, 0.6, z); }
  for (const z of [-0.2, 0, 0.2]) k.add2(new THREE.BoxGeometry(0.06, 0.05, 0.08), E(0xffb020), 0.5, 1.47, z);   // luzes do teto
  k.add2(new THREE.BoxGeometry(3.3, 0.14, 0.6), dark, -1.5, 0.42, 0);                              // chassi
  k.add2(new THREE.BoxGeometry(3.0, 1.2, 1.06), box, -1.9, 1.12, 0);                               // bau
  k.add2(new THREE.BoxGeometry(3.02, 0.22, 1.08), M(0xd9281e, 0.5, 0.1), -1.9, 0.98, 0);           // faixa
  k.add2(new THREE.BoxGeometry(3.04, 0.05, 1.1), chrome, -1.9, 0.52, 0); k.add2(new THREE.BoxGeometry(3.04, 0.05, 1.1), chrome, -1.9, 1.72, 0);
  for (const x of [0.3, -2.45, -3.0]) for (const z of [-0.47, 0.47]) wheel(k, x, z, 0.27, 0.2);
  // BOIADA (Deserto): cinco bois desengoncados, de olho arregalado
  const hd = mk(), oxen = [];
  for (const [ox, oz, col] of [[0, 0.05, 0x8a5a34], [-0.85, -0.3, 0xf2ead8], [-1.5, 0.28, 0x5a3a22], [-2.3, -0.18, 0xb9804a], [-3.0, 0.2, 0xf2ead8]]) {
    const o = new THREE.Group(); o.position.set(ox, 0, oz); hd.add(o); const A = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); o.add(m); return m; }, fur = M(col, 0.85, 0), horn = M(0xf6efd8, 0.5, 0);
    const body = A(new RoundedBoxGeometry(0.95, 0.5, 0.5, 3, 0.2), fur, 0, 0.6, 0); A(new RoundedBoxGeometry(0.34, 0.2, 0.52, 2, 0.08), M(col === 0xf2ead8 ? 0x3a2a20 : 0xf2ead8, 0.85, 0), -0.12, 0.72, 0);
    const head = A(new RoundedBoxGeometry(0.36, 0.34, 0.38, 3, 0.12), fur, 0.6, 0.72, 0); A(new RoundedBoxGeometry(0.16, 0.2, 0.3, 2, 0.07), M(0xe8b0a0, 0.7, 0), 0.8, 0.66, 0);
    for (const sz of [-1, 1]) { A(new THREE.ConeGeometry(0.05, 0.3, 6), horn, 0.56, 0.96, sz * 0.24, sz * 0.9, 0); A(new THREE.SphereGeometry(0.075, 8, 6), E(0xffffff), 0.76, 0.82, sz * 0.12); A(new THREE.SphereGeometry(0.035, 6, 5), E(0x111111), 0.82, 0.83, sz * 0.12); }
    const legs = []; for (const lx of [-0.32, 0.32]) for (const lz of [-0.16, 0.16]) legs.push(A(new THREE.CylinderGeometry(0.06, 0.05, 0.4, 6), M(0x3a2a20, 0.9, 0), lx, 0.2, lz));
    A(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), fur, -0.55, 0.62, 0, 0, 0.9); oxen.push({ o, body, head, legs, ph: Math.random() * 6 });
  }
  // BOLA DE NEVE (Gelo): gigante, rolando, com galhos e pedras presos
  const bl = mk(), ball = new THREE.Group(); ball.position.y = 0.95; bl.add(ball); const snow = M(0xf6fbff, 0.9, 0);
  { const m0 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 2), snow); ball.add(m0); for (let i = 0; i < 9; i++) { const a = i * 2.4, b = i * 1.3, q = new THREE.Mesh(i % 3 ? new THREE.IcosahedronGeometry(0.22 + (i % 4) * 0.05, 0) : new THREE.CylinderGeometry(0.03, 0.03, 0.7, 4), i % 3 ? (i % 2 ? snow : M(0x6a7888, 0.8, 0)) : M(0x5a3a22, 0.9, 0)); q.position.set(Math.cos(a) * Math.cos(b) * 0.9, Math.sin(b) * 0.9, Math.sin(a) * Math.cos(b) * 0.9); q.rotation.set(a, b, a); ball.add(q); } }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; }); g.userData = { c, k, hd, bl, oxen, ball }; scene.add(g); return g;
}
// veiculo da Cidade a noite: carro e caminhao se alternam (posicao deduzida do relogio da rodada)
function carDraw(t) {
  const m = V.map, on = LANE[m] != null && (V.ph === 'play' || G.replay), q = on ? carState(V.el) : null;
  if (!G.car) { if (!q || !q.w) return; G.car = carBuild(); }
  const g = G.car, U = g.userData; if (on && q.w && !q.on && q.eta < 0.9) { q.x = -1.5 - q.eta * (q.k ? 10 : 8); q.vis = 1; } g.visible = !!(q && (q.on || q.vis)); if (!on) return; const z = wz(LANE[m]);
  if (q.w && !q.on && Math.sin(t * 14) > 0) for (let x = 0; x < GW; x++) { qN(wx(x), 0.05, z, 0.96, 1, 0.04, 0.03, 0.45, 0, 3, 0); if (!(x & 1)) qA(wx(x), 0.06, z, 1.6, 1.0, 0.2, 0.1, 0.4, 0, 0, 0); }   // aviso: a faixa pisca em vermelho
  if (!g.visible) return; const X = wx(q.x); U.c.visible = m === 7 && !q.k; U.k.visible = m === 7 && !!q.k; U.hd.visible = m === 3; U.bl.visible = m === 5; g.rotation.x = 0;
  if (m === 3) {   // boiada: cada boi galopa fora de compasso, cabeca balancando, poeira para todo lado
    g.position.set(X + 0.3, 0, z); U.hd.scale.setScalar(1.22); for (const b of U.oxen) { const w = t * 17 + b.ph; b.o.position.y = Math.abs(Math.sin(w)) * 0.16; b.o.rotation.z = Math.sin(w) * 0.1; b.head.rotation.z = Math.sin(w * 0.5) * 0.25; b.legs.forEach((l, i) => { l.rotation.z = Math.sin(w + (i & 1 ? 0 : 3.14) + (i > 1 ? 1.2 : 0)) * 0.8; }); if (Math.random() < 0.5) pSpawn(1, X + 0.3 + b.o.position.x - 0.3, 0.15, z + b.o.position.z + rnd(0.2), -1 + rnd(0.6), 0.5 + Math.random() * 0.6, rnd(0.6), 0.9, 0.3, 0.8, CP.dust); }
    qN(X - 1.3, 0.03, z, 4.6, 0, 0, 0, 0.35, 0, 0, 0); return;
  }
  if (m === 5) {   // bola de neve: rola de verdade (giro proporcional ao que andou) e espirra neve
    g.position.set(X, 0, z); U.ball.rotation.z = -q.x / 0.95; U.ball.position.y = 0.95 + Math.abs(Math.sin(t * 9)) * 0.05;
    for (let k = 0; k < 2; k++) pSpawn(1, X - 0.6 + rnd(0.4), 0.2 + Math.random() * 0.5, z + rnd(0.7), -1.5 + rnd(1), 0.8 + Math.random(), rnd(1.2), 0.7, 0.14, 0.3, [3.2, 3.3, 3.5]);
    qN(X, 0.03, z, 2.6, 0, 0, 0.05, 0.4, 0, 0, 0); G.shake = Math.max(G.shake, 0.08); return;
  }
  const fr = q.k ? 0.78 : 1.14, bk = q.k ? 3.45 : 1.14, hy = q.k ? 0.56 : 0.42;
  g.position.set(X, Math.abs(Math.sin(t * 22)) * 0.012, z); g.rotation.x = Math.sin(t * 9) * (q.k ? 0.012 : 0.02);
  for (const sz of [-0.35, 0.35]) { qA(X + fr, hy, z + sz, 1.0, 1.0, 0.95, 0.7, 1, 0, 0, 1); qA(X + fr + 1.7, 0.06, z + sz, 3.6, 1.0, 0.9, 0.6, 0.38, 0, 0, 0); qA(X - bk, hy + 0.03, z + sz, 0.55, 1.0, 0.08, 0.08, 0.9, 0, 0, 1); }
  qN(X - (bk - fr) / 2, 0.03, z, q.k ? 4.6 : 2.6, 0, 0, 0, 0.45, 0, 0, 0);   // sombra sob o veiculo
  if (Math.random() < 0.7) pSpawn(1, X - bk - 0.1, 0.18, z + rnd(0.3), -1.5, 0.4, rnd(0.4), 0.8, q.k ? 0.3 : 0.2, 0.6, CP.dust);
}
// Navio: X no chao, bala de canhao caindo e a explosao; Praia: a onda grande cobrindo a beira
function skyDraw(t, dt) {
  const m = V.map;
  if (m === 5) for (let i = 0; i < 9; i++) { const u = i / 8, x = -20 + u * 40 + Math.sin(t * 0.3 + i) * 1.5, al = 0.2 + 0.14 * Math.sin(t * 0.7 + i * 1.7); qA(x, 11 + Math.sin(t * 0.4 + i * 0.8) * 1.2, -24, 9, 0.2, 1.0, 0.55, al, 0.3, 0, 1); qA(x + 2, 14 + Math.cos(t * 0.35 + i) * 1.2, -25, 8, 0.6, 0.3, 1.0, al * 0.7, -0.3, 0, 1); }
  if (m === 7) { const N = [[-6.5, 4.2, -9.4, 1.0, 0.15, 0.6], [3.6, 5.5, -9.4, 0.1, 0.9, 1.0], [9, 3.4, -8.9, 1.0, 0.75, 0.1], [-1.5, 2.6, -9.9, 0.4, 1.0, 0.3]]; N.forEach((q, i) => { const fl = Math.sin(t * 2 + i * 2.1) > -0.85 || Math.sin(t * 31 + i) > 0 ? 1 : 0.15; qA(q[0], q[1], q[2], 1.9, q[3], q[4], q[5], 0.95 * fl, 0, 3, 1); qA(q[0], q[1], q[2], 4.5, q[3], q[4], q[5], 0.25 * fl, 0, 0, 1); qA(q[0], 0.06, q[2] + 2.6, 4, q[3], q[4], q[5], 0.12 * fl, 0, 0, 0); });
    if (!G.lo) for (let k = 0; k < 3; k++) pSpawn(1, rnd(11), 6, rnd(8), 0.6, -9, 0.3, 0.7, 0.035, 0.03, [1.6, 1.8, 2.2, 0.55]); }   // chuva fina
  if (m === 6) { G.ltT = (G.ltT || 4) - dt; if (G.ltT < 0) { G.ltT = 5 + Math.random() * 7; G.ltF = 0.5; G.ltX = rnd(16); if (Math.random() < 0.6) Au.play('thunder', 0.5); } if (G.ltF > 0) { G.ltF -= dt; const f = G.ltF > 0.38 || (G.ltF < 0.26 && G.ltF > 0.16) ? 1 : 0.15; qA(G.ltX, 12, -26, 40, 0.8, 0.85, 1.0, 0.5 * f, 0, 0, 1); for (let k = 0; k < 6; k++) qA(G.ltX + Math.sin(k * 2.3) * 1.2, 16 - k * 2.4, -25, 1.6, 1, 1, 1, f, 0, 0, 1); qA(0, 0.08, 0, 24, 0.7, 0.8, 1.0, 0.12 * f, 0, 0, 0); } }
  if (m === 1) for (let i = 0; i < 3; i++) { const a = t * 0.35 + i * 2.1, x = Math.cos(a) * (9 + i * 2), z = -12 + Math.sin(a * 1.3) * 5, fl = Math.sin(t * 9 + i) * 0.25; qN(x - 0.22, 6 + i * 0.6 + fl, z, 0.5, 1, 1, 1, 0.95, 0.5 + fl, 3, 1); qN(x + 0.22, 6 + i * 0.6 + fl, z, 0.5, 1, 1, 1, 0.95, -0.5 - fl, 3, 1); }
}
function hazardDraw(t, dt) {
  if (V.ph !== 'play' && !G.replay) { if (G.balls) for (const b of G.balls) b.visible = false; return; }
  if (V.map === 6) {
    const q = dropState(V.el); if (!G.balls) { G.balls = []; const gm = new THREE.SphereGeometry(0.3, 12, 9), mm = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.4, metalness: 0.6 }); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(gm, mm); b.visible = false; scene.add(b); G.balls.push(b); } }
    G.balls.forEach((b, i) => { const c = q.cells[i], fall = q.ph === 1 && c != null && q.eta < 0.7; b.visible = fall; if (fall) b.position.set(wx(c % GW) - q.eta * 5, 0.3 + q.eta * 17, wz((c / GW) | 0) - q.eta * 3); });
    if (q.ph === 1) for (const c of q.cells) { const X = wx(c % GW), Z = wz((c / GW) | 0), Y0 = V.grid[c] === BLOCK ? 0.84 : 0, k = 1 - q.eta / 2, bl = 0.55 + 0.45 * Math.sin(t * (8 + k * 22)); qA(X, Y0 + 0.05, Z, 1.25, 1.0, 0.1, 0.05, 0.75 * bl, 0, 3, 0); qA(X, Y0 + 0.06, Z, 2.6 - k * 1.5, 1.0, 0.25, 0.1, 0.9, 0, 1, 0); qA(X, Y0 + 0.07, Z, 0.9, 1.0, 0.9, 0.3, bl, Math.PI / 4, 2, 0); qA(X, Y0 + 0.07, Z, 0.9, 1.0, 0.9, 0.3, bl, Math.PI * 1.25, 2, 0); qA(X, Y0 + 1.2, Z, 0.8, 1.0, 0.2, 0.1, bl, Math.PI, 2, 1); }
    if (q.ph === 2 && G.dropFx !== q.cyc) { G.dropFx = q.cyc; for (const c of q.cells) { const X = wx(c % GW), Z = wz((c / GW) | 0); fxBurst(X, Z, CP.ember, 16); fxScorch(X, Z, 1.3); G.rings && (() => { let r0 = G.rings[0]; for (const w of G.rings) if (w.t > r0.t) r0 = w; r0.t = 0; r0.x = X; r0.z = Z; })(); for (let k = 0; k < 8; k++) pSpawn(2, X, 0.2, Z, rnd(3), 2 + Math.random() * 3, rnd(3), 1.2, 0.09, 0.04, 0x8a5a30); for (let k = 0; k < 6; k++) pSpawn(1, X + rnd(0.3), 0.4, Z + rnd(0.3), rnd(1), 1 + Math.random(), rnd(1), 1.1, 0.3, 0.8, 0.12); } }
  }
  if (V.map === 1) {
    const q = waveState(V.el); if (!q.ph) return; const z0 = wz(-0.5);
    if (q.ph === 1) { const bl = 0.35 + 0.3 * Math.sin(t * 10); for (let x = 0; x < GW; x++) for (let y = 0; y < 2; y++) qA(wx(x), 0.05, wz(y), 1.0, 0.2, 0.6, 1.0, bl, 0, 3, 0); return; }
    const d = Math.sin(Math.min(1, q.k * 1.15) * Math.PI) * 2.3, zf = z0 + d;   // ate onde a agua chegou (em casas)
    for (let x = -1; x <= GW; x++) { const X = wx(x), wv = Math.sin(t * 5 + x * 1.3) * 0.12; for (let y = 0; y < d; y += 0.5) { qN(X, 0.1, z0 + y + 0.25, 1.5, 0.16, 0.62, 0.86, 0.5, x + y, 0, 0); qN(X, 0.95 + Math.sin(t * 4 + x + y * 2) * 0.06, z0 + y + 0.25, 2.0, 0.1, 0.55, 0.85, 0.85, x + y, 3, 0); } qN(X, 1.05, zf + wv, 1.5, 1, 1, 1, 0.9, t + x, 0, 0); qN(X + 0.5, 1.15, zf + wv - 0.3, 1.0, 0.9, 0.97, 1, 0.7, -t + x, 0, 0); qN(X, 0.16, zf + wv, 1.3, 1, 1, 1, 0.85, t + x, 0, 0); if (Math.random() < 0.25) pSpawn(1, X + rnd(0.5), 0.3, zf, rnd(0.6), 1 + Math.random(), 0.6, 0.6, 0.12, 0.3, [3.3, 3.4, 3.5]); }
  }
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
  const g = trophyGet(); if (!g.visible) { g.visible = true; G.trT = 0; Au.play('trophy'); } G.trT += fdt; G.trOn = 2;
  const k = Math.min(1, G.trT / 0.6), e = 1 - Math.pow(1 - k, 3), X = wx(c.x) + 0.8, Z = wz(c.y) + 0.25, y = 3.6 - 2.7 * e + Math.sin(t * 3) * 0.06, sc = (big ? 1.5 : 1.15) * (1 + Math.sin(t * 6) * 0.03);
  g.position.set(X, y, Z); g.rotation.y = t * 2.4; g.scale.setScalar(sc);
  qA(X, y + 0.5 * sc, Z, 2.6 * sc, 1.0, 0.75, 0.2, 0.5 + 0.2 * Math.sin(t * 5), t * 0.7, 0, 1); qA(X, 0.06, Z, 3.4, 1.0, 0.8, 0.3, 0.35, 0, 1, 0);
  for (let a = 0; a < 6; a++) qA(X + Math.cos(t * 0.8 + a * 1.047) * 1.3 * sc, y + 0.5 * sc + Math.sin(t * 0.8 + a * 1.047) * 1.3 * sc, Z, 0.5, 1.0, 0.9, 0.5, 0.5 + 0.5 * Math.sin(t * 9 + a * 2), 0, 0, 1);   // brilhos girando
  if (Math.random() < 0.5) pSpawn(0, X + rnd(0.3), y + 0.4, Z + rnd(0.3), rnd(1.6), 1 + Math.random() * 1.5, rnd(1.6), 0.8, 0.07, 0.02, [4, 2.8, 0.6]);
  if (Math.random() < (big ? 0.9 : 0.45)) pSpawn(2, X + rnd(3), 5 + Math.random(), Z + rnd(2.4), rnd(1), -1, rnd(1), 2.2, 0.09, 0.07, [0xff3b5c, 0xffd23d, 0x39c0ff, 0x4fe07a, 0xb46bff][(Math.random() * 5) | 0]);   // confete
}
// sangue: respingo, pedacos quicando e mancha no chao
function fxBlood(X, Y, Z, n, pow) {   // sem sangue: so poeira e estrelinhas do impacto
  for (let k = 0; k < n / 2; k++) pSpawn(1, X + rnd(0.2), Y + 0.1, Z + rnd(0.2), rnd(1.8) * pow, 0.5 + Math.random(), rnd(1.8) * pow, 0.7, 0.25, 0.6, CP.dust);
  for (let k = 0; k < n / 3; k++) pSpawn(0, X + rnd(0.2), Y + 0.3, Z + rnd(0.2), rnd(2.4), 1.5 + Math.random() * 2, rnd(2.4), 0.5, 0.09, 0.02, CP.stun);
}
function fxStain() {}
function mineSeen(o) { const mi = myIdx(); return mi < 0 ? Game.mode === 'attract' : (mi === o || (V.teams && teamOf(mi) === teamOf(o))); }   // só o dono (e o time dele) enxerga a mina
function gfxSync(dt) {
  const fdt = dt * G.fx * (G.tSlow || 1), t = G.time; U.t.value = t;
  if (G.epoch !== V.epoch || G.map !== V.map) buildArena();
  dprAdapt(dt);
  const C = G.TC[V.map], chars = G.chars;
  if (C.anim) C.anim(t, dt); if (C.amb) C.amb(t, fdt); carDraw(t); hazardDraw(t, fdt); skyDraw(t, fdt); if (G.trophy && G.trophy.visible && !(G.trOn-- > 0)) G.trophy.visible = false;
  // blocos
  for (let c = 0; c < N; c++) {
    const a = G.rGrid[c], b = V.grid[c]; if (a === b) continue; G.rGrid[c] = b; const m = G.blocks[c]; shadowDirty(0.15);
    if (b === BURN) { if (m) { G.burning.push({ c, t: 0.5 }); G.blocks[c] = null; } fxDebris(c, C.debris); Au.play('crack', 0.8); }
    else if (b === EMPTY) { if (m) { blkDel(c); G.blocks[c] = null; fxDebris(c, C.debris); } }
    else if (b === SOLID) { if (m) { blkDel(c); G.blocks[c] = null; } addSolid(c, true); }
    else if (b === BLOCK && !m) { addBlock(c, C, Math.random); if (t - G.arenaT > 0.5) { fxDust(wx(c % GW), wz((c / GW) | 0)); Au.play('thud', 0.5); } }
  }
  for (let i = G.burning.length - 1; i >= 0; i--) { const o = G.burning[i]; if (G.blocks[o.c]) { G.burning.splice(i, 1); continue; } o.t -= fdt; shadowDirty(0.12); if (o.t <= 0) { blkDel(o.c); G.burning.splice(i, 1); } else setBlock(o.c, o.t / 0.5, G.blockRot[o.c] + (0.5 - o.t) * 5); }
  for (let i = G.solids.length - 1; i >= 0; i--) { const o = G.solids[i]; o.v += 60 * dt; o.y -= o.v * dt; shadowDirty(0.12); if (o.y <= 0.45) { o.y = 0.45; const X = wx(o.c % GW), Z = wz((o.c / GW) | 0); fxDust(X, Z); G.shake = Math.max(G.shake, 0.1); Au.play('thud', 0.5); G.solids.splice(i, 1); } setSolid(o.s, o.c, o.y); }
  // peças especiais (no chão, antes das sombras)
  for (const o of G.tiles) {
    if (o.k === 't') { const s = 1.5 + Math.sin(t * 4) * 0.2, cc = o.c ? 1 : 0; qA(o.x, 0.03, o.z, s, cc ? 1 : 0.16, cc ? 0.3 : 0.83, cc ? 0.82 : 1, 0.75, t * 2, 0, 0); qA(o.x, 0.04, o.z, 0.8, 1, 1, 1, 0.3 + Math.sin(t * 6 + o.x) * 0.15, 0, 1, 0); o.t.position.y = 0.07 + Math.sin(t * 3) * 0.02; o.t.rotation.z = t * 1.5; }
    else { const st = spikeState(o.x, o.y, V.el); if (st !== o.st) shadowDirty(0.3); if (st === 2 && o.st !== 2 && V.ph === 'play') Au.play('shing', 0.7); o.st = st; const ty = st === 2 ? 0.02 : st === 1 ? -0.3 : -0.52; o.h.position.y += (ty - o.h.position.y) * Math.min(1, dt * 22); const al = st === 1 ? 0.25 + Math.abs(Math.sin(t * 14)) * 0.45 : st === 2 ? 0.4 : 0; if (al > 0) qN(wx(o.x), 0.02, wz(o.y), 0.92, 1, 0.03, 0.03, al, 0, 3, 0); }
  }
  if (G.convTex) G.convTex.offset.y = (G.convTex.offset.y - dt * 1.5) % 1;
  // aviso do encolhimento
  if (V.ph === 'play' && V.t <= SHRINK_AT + 2.5) { let wi = 0; for (let j = V.sh; j < N && wi < 4; j++) { const c = SPIRAL[j]; if (V.grid[c] === PILLAR) continue; qN(wx(c % GW), 0.03, wz((c / GW) | 0), 0.96, 1, 0.02, 0.02, (0.6 - wi * 0.11) * (0.6 + Math.abs(Math.sin(t * 9)) * 0.4), 0, 3, 0); wi++; } }
  decalsDraw(fdt);
  // bombas
  const seen = G.seen; seen.clear();
  for (const b of V.bombs) {
    seen.add(b.id); let o = G.bombs.get(b.id); const hidden = b.type === 3 && !mineSeen(b.o); if (!o) { o = b.type === 7 ? cloneGet(b) : b.type === 9 ? henGet() : bombGet(b.type); o.x = b.fly ? b.fly.fx : b.x; o.y = b.fly ? b.fly.fy : b.y; o.born = t; G.bombs.set(b.id, o); if (!hidden) Au.play(b.fly ? 'whoosh' : 'place', 0.5); if (t - G.arenaT > 0.3) actOnce(chars[b.o], b.fly ? 'Throw' : b.sl >= 0 ? 'Unarmed_Melee_Attack_Kick' : 'Interact', 0.42); }
    if (b.fly && !o.fl && t - o.born > 0.1) { const oc = chars[b.o]; if (oc && Math.abs(oc.x - b.fly.fx) + Math.abs(oc.y - b.fly.fy) > 1.2) Au.play('boing', clamp(1.1 - distToMe(b.x, b.y) * 0.07, 0.3, 1)); else actOnce(oc, 'Throw', 0.45); } o.fl = !!b.fly;
    if (!b.fly) { const mv = Math.abs(b.x - o.x) + Math.abs(b.y - o.y) > 0.25; if (mv && !o.mv) Au.play('kick'); o.mv = mv; }
    let y = 0;
    if (b.fly) { const p = clamp(b.fly.p, 0, 1); o.x = lerp(b.fly.fx, b.x, p); o.y = lerp(b.fly.fy, b.y, p); y = Math.sin(p * Math.PI) * 2.4; o.g.rotation.x = p * 9; }
    else { const k = 1 - Math.exp(-dt * 26); o.x += (b.x - o.x) * k; o.y += (b.y - o.y) * k; o.g.rotation.x = 0; }
    // um herói em cima da bomba? ela encolhe para não esconder o boneco
    let on = 0; if (!b.fly) for (let i = 0; i < NS; i++) { const c = chars[i]; if (c && c.alive && Math.abs(c.x - o.x) < 0.62 && Math.abs(c.y - o.y) < 0.62) { on = 1; break; } } o.sq += ((on ? 0.62 : 1) - o.sq) * Math.min(1, dt * 12);
    const X = wx(o.x), Z = wz(o.y) + (1 - o.sq) * 0.75; o.g.position.set(X, y, Z); o.g.visible = !hidden;
    const urg = b.type === 1 ? 6 : 6 + (FUSE - b.fuse) * 5, pop = Math.min(1, (t - o.born) * 9), pu = 1 + Math.sin(t * urg) * 0.13, sc = pop * pu * 1.02 * o.sq; o.g.scale.setScalar(o.ch ? 0.82 * pop : sc); if (o.hen) { henAnim(o, b, t, dt); const ob = V.grid[idx(clamp(Math.round(b.x), 0, GW - 1), clamp(Math.round(b.y), 0, GH - 1))] === BLOCK; o.hy = (o.hy || 0) + ((ob ? 1.0 : 0) - (o.hy || 0)) * Math.min(1, dt * 9); o.g.position.y += o.hy; o.g.position.z = wz(o.y); o.g.scale.setScalar(pop); if (o.hy > 0.15 && Math.random() < 0.3) pSpawn(1, X + rnd(0.2), y + o.hy + 0.3, wz(o.y) + rnd(0.2), rnd(1), 0.3, rnd(1), 0.6, 0.08, 0.04, 1); }
    if (o.ch) { const mx = b.x - (o.lx == null ? b.x : o.lx), my = b.y - (o.ly == null ? b.y : o.ly); if (Math.abs(mx) + Math.abs(my) > 0.002) o.g.rotation.y = Math.atan2(mx, my); o.lx = b.x; o.ly = b.y; o.g.rotation.x = 0; if (o.ch.mixer) o.ch.mixer.update(dt * 1.5); o.g.visible = !(b.fuse < 1.2 && Math.sin(t * 38) > 0.25); }
    if (b.type === 0 || b.type === 6) { const hot = clamp(1 - b.fuse / FUSE, 0, 1), k = hot * hot * (0.5 + 0.5 * Math.sin(t * urg)); o.mat.emissive.setRGB(1.6 * k, 0.12 * k, 0.04 * k); }
    if (!hidden) { const R = b.type === 5 ? 0.44 : b.type === 4 ? 0.4 : 0.33, fl = b.type === 1 ? (Math.sin(t * 9) > 0 ? 0.42 : 0.12) : 0.26 + Math.random() * 0.16, q = BSPK[b.type] || BSPK[0]; qN(X, 0.022, Z, 1.25 * sc * (1 - y * 0.12), 0, 0, 0, 0.62 * Math.max(0.2, 1 - y * 0.3), 0, 0, 0); if (!b.fly) qA(X + 0.07 * sc, y + (0.57 + R) * sc, Z, fl * sc * 1.5, q[0], q[1], q[2], 1, 0, 0, 1); }
  }
  for (const [id, o] of G.bombs) if (!seen.has(id)) { bombFree(o); G.bombs.delete(id); }
  // chamas
  seen.clear();
  for (const f of V.flames) {
    seen.add(f.id); let o = G.flames.get(f.id);
    if (!o) {
      o = flameNew(f); G.flames.set(f.id, o);
      if (f.ice === 3) Au.play('charge', clamp(1.1 - distToMe(f.x, f.y) * 0.06, 0.3, 1)); else if (f.ttl > 0.3) { if (f.ice === 2) { Au.play('zap'); G.shake = Math.max(G.shake, 0.25); for (const c of f.cells) for (let k = 0; k < 2; k++) pSpawn(0, wx(c[0]) + rnd(0.3), 0.4 + Math.random() * 0.5, wz(c[1]) + rnd(0.3), rnd(1.5), 1.5 + Math.random(), rnd(1.5), 0.4, 0.09, 0.02, CP.pink); fxLight(wx(f.x), wz(f.y), 0xff66dd, 90); } else if (f.ice) { Au.play('freeze'); for (const c of f.cells) for (let k = 0; k < 3; k++) pSpawn(0, wx(c[0]) + rnd(0.3), 0.3 + Math.random() * 0.5, wz(c[1]) + rnd(0.3), rnd(1), 1 + Math.random(), rnd(1), 0.6, 0.1, 0.02, CP.ice); fxLight(wx(f.x), wz(f.y), 0x66ccff, 70); } else { fxExplosion(f); onBoom(f); } }
    }
    const k = clamp(f.ttl / 0.6, 0, 1), warn = f.ice === 3, al = warn ? 0.42 + 0.12 * Math.sin(t * 30) : Math.min(1, k * 2.2) * (G.lo ? 0.62 : 0.88);
    for (let i = 0; i < o.n; i++) qN(o.d[i * 7], 0.018, o.d[i * 7 + 1], 1.06, o.v === 2 ? 0.2 : o.v ? 0 : 0.3, o.v === 1 ? 0.05 : 0.01, o.v === 2 ? 0.24 : o.v ? 0.3 : 0, al, 0, 3, 0);   // fundo escuro por casa: a chama é luz somada e sumia na areia e na pedra claras
    flPush(o, f.ice === 3 ? 0.16 + 0.1 * Math.sin(t * 30) + (1 - clamp(f.ttl / 1.1, 0, 1)) * 0.22 : k > 0.86 ? (1 - k) / 0.14 : Math.pow(k / 0.86, 0.55));
  }
  for (const id of G.flames.keys()) if (!seen.has(id)) G.flames.delete(id);
  // power-ups
  seen.clear();
  for (const p of V.pus) {
    const key = p.x + p.y * 16 + p.type * 256; seen.add(key); let m = G.pus.get(key);
    if (!m) { m = puGet(p.type); m.userData.born = t; m.userData.x = p.x; m.userData.y = p.y; m.userData.type = p.type; G.pus.set(key, m); if (t - G.arenaT > 0.5) Au.play('spark', 0.7); }
    const s = Math.min(1, (t - m.userData.born) * 5), X = wx(p.x), Z = wz(p.y), sp = p.type >= 9 && p.type < 13;
    if (p.type === 13) { m.scale.setScalar(s * 1.15); m.position.set(X, 0.085, Z); m.rotation.set(-Math.PI / 2, 0, 0.6); qN(X, 0.02, Z, 0.8, 0, 0, 0, 0.3, 0, 0, 0); continue; }   // casca de banana fica deitada no chao
    m.scale.setScalar(s); m.position.set(X, 0.52 + Math.sin(t * 3 + p.x) * 0.06, Z); m.rotation.set(-0.78, Math.sin(t * 2.2 + p.x * 1.3 + p.y) * 0.6, 0);   // balança de frente para a câmera: girando por inteiro, metade do tempo ficava de perfil e não dava para ler o ícone
    qN(X, 0.02, Z, 0.9, 0, 0, 0, 0.4, 0, 0, 0); qA(X, 0.04, Z, sp ? 2.4 : 1.8, 1, sp ? 0.9 : 1, sp ? 0.25 : 1, (sp ? 0.75 : 0.42) + Math.sin(t * 4 + p.x) * 0.15, 0, 0, 0);
  }
  for (const [key, m] of G.pus) if (!seen.has(key)) {
    puFree(m); G.pus.delete(key); const u = m.userData; let got = -1;
    for (let i = 0; i < NS; i++) { const s = V.slots[i]; if (s.k !== '-' && s.al) { const p = rpos(i); if (Math.round(p.x) === u.x && Math.round(p.y) === u.y) got = i; } }
    if (got >= 0) { fxBurst(wx(u.x), wz(u.y), CP.green, 12); onPickup(got, u.type); } else fxDust(wx(u.x), wz(u.y));
  }
  syncPlayers(dt, fdt, t);
  pUpdate(fdt);
  qSend(Q.N); qSend(Q.A); flSend();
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
    if (c && (CHARS[s.ch].k === 19 || CHARS[s.ch].k === 21)) { if (s.al && s.cd > 0.3 && (c.cdN || 0) <= 0.05 && t - G.arenaT > 0.5) { if (CHARS[s.ch].k === 19) { Au.play('breath', clamp(1.1 - distToMe(c.x, c.y) * 0.07, 0.3, 1)); actOnce(c, 'Throw', 0.4); } else { Au.play('magic'); for (let a = 0; a < 14; a++) pSpawn(0, wx(c.x) + Math.cos(a * 0.45) * 1.0, 0.3 + Math.random() * 1.2, wz(c.y) + Math.sin(a * 0.45) * 1.0, rnd(0.6), 1.5 + Math.random(), rnd(0.6), 0.8, 0.09, 0.03, a & 1 ? CP.pink : CP.stun); actOnce(c, 'Interact', 0.4); } } c.cdN = s.cd; }
    if (c && CHARS[s.ch].k === 14) { if (s.al && s.cd > 0.3 && (c.cdW || 0) <= 0.05 && t - G.arenaT > 0.5) { for (let a = 0; a < 8; a++) fxDust(wx(c.x) + Math.cos(a * 0.785) * 1.1, wz(c.y) + Math.sin(a * 0.785) * 1.1); G.shake = Math.max(G.shake, 0.3); Au.play('thud', 1); actOnce(c, 'Jump_Full_Short', 0.5); } c.cdW = s.cd; }
    if (s.k === '-') { if (c) c.g.visible = false; if (lab) lab.style.display = 'none'; continue; }
    if (!c || c.ch !== s.ch || c.ver !== MD.ver || c.lo !== G.lo || c.tm !== (V.teams ? s.tm : -1)) { charFree(c); c = G.chars[i] = buildChar(s.ch, i); c.tm = V.teams ? s.tm : -1; lab.style.color = colOf(i); scene.add(c.g); c.g.visible = false; }
    const p = rpos(i); let ring = false, tag = false, gy = 0;
    if (s.al && !c.alive) { c.alive = true; c.dead = 0; c.g.visible = true; c.x = p.x; c.y = p.y; c.rig.rotation.set(0, 0, 0); c.rig.scale.setScalar(c.sc); c.rig.position.y = 0; if (c.mixer) { c.mixer.stopAllAction(); c.cur = null; c.one = 0; setAnim(c, 'Idle', 0); } }
    if (!s.al && c.alive && V.ph !== 'play' && V.ph !== 'rend') { c.alive = false; c.dead = 0; c.fl = null; c.g.visible = false; c.shield.visible = false; }   // voltou para a sala: ninguem morreu
    if (!s.al && c.alive) { c.alive = false; c.dead = 2.6; c.shield.visible = false; c.rig.visible = true; const X = wx(c.x), Z = wz(c.y); c.dead = 2.7; c.fl = { t: 0, x: c.x, y: c.y, cx: Math.round(c.x), cy: Math.round(c.y), d: (Math.random() * 4) | 0, hop: 0 }; Au.play('sizzle'); for (let k = 0; k < 10; k++) pSpawn(1, X + rnd(0.2), 0.5, Z + rnd(0.2), rnd(1.2), 1 + Math.random(), rnd(1.2), 1.1, 0.25, 0.6, 0.1); fxBurst(X, Z, CP.die, 14); onDeath(i); }
    if (c.alive) {
      const dx = p.x - c.x, dy = p.y - c.y;
      if (Math.abs(dx) + Math.abs(dy) > 1.6) { fxBurst(wx(c.x), wz(c.y), CP.tele, 10); c.x = p.x; c.y = p.y; fxBurst(wx(c.x), wz(c.y), CP.tele, 10); if (i === me) Au.play('tele', 0.6); }
      else if (!netRemote(i)) { c.x = p.x; c.y = p.y; } else { const a = netAim(i, dt), k = 1 - Math.exp(-dt * 16); c.x += (a.x - c.x) * k; c.y += (a.y - c.y) * k; }
      c.g.position.set(wx(c.x), 0, wz(c.y));
      if (s.curse && Math.random() < 0.25) pSpawn(0, wx(c.x) + rnd(0.25), 1.2 + Math.random() * 0.4, wz(c.y) + rnd(0.25), 0, 0.5, 0, 0.5, 0.1, 0.02, CP.curse); if (s.curse && !c.wasCurse) { Au.play('curse'); if (i === me) toast(['', 'Maldição: lento!', 'Maldição: rápido demais!', 'Maldição: sem bombas!', 'Maldição: bombas sem parar!'][s.curse] || 'Maldição!', 1800); } c.wasCurse = s.curse;
      if (s.stun && !c.wasStun) { Au.play('dizzy'); if (i === me) Au.buzz([60, 40, 60]); } c.wasStun = s.stun;
      const win = (V.ph === 'rend' || V.ph === 'mend') && !G.replay && V.win >= 0 && (V.win === i || (V.teams && teamOf(i) === teamOf(V.win)));
      const tr = win ? 0 : [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * Math.min(1, dt * 16); if (s.stun) { c.rot += dt * 16; if (Math.random() < 0.3) pSpawn(0, wx(c.x) + Math.cos(t * 9) * 0.3, 1.5, wz(c.y) + Math.sin(t * 9) * 0.3, 0, 0.2, 0, 0.35, 0.09, 0.02, CP.stun); } c.g.rotation.y = c.rot;
      const dash = p.dash ? 1 : 0;
      _st.moving = p.m && (V.ph === 'play' || G.replay); _st.dash = dash; _st.win = win; _st.stun = s.stun; _st.sp = speedOf(s); animChar(c, _st, fdt, t);
      if (win && i === V.win) trophyDraw(c, t, fdt, V.ph === 'mend'); if (win) { c.rig.position.y = Math.abs(Math.sin(t * 6.5)) * 0.3; c.g.rotation.y = Math.sin(t * 3.2) * 1.2; if (Math.random() < 0.35) pSpawn(0, wx(c.x) + rnd(0.5), 1.9 + Math.random() * 0.5, wz(c.y) + rnd(0.5), rnd(1.2), 1.2 + Math.random(), rnd(1.2), 0.9, 0.09, 0.05, [CP.pink, CP.stun, CP.dash][(Math.random() * 3) | 0]); } else if (c.wasWin) c.rig.position.y = 0; if (V.ph === 'play' && s.al && G.ks && (G.ks[i] | 0) >= 2 && Math.random() < 0.3 + Math.min(2, G.ks[i] - 2) * 0.2) { const a = Math.random() * 6.283; pSpawn(0, wx(c.x) + Math.cos(a) * 0.55, 0.15 + Math.random() * 0.3, wz(c.y) + Math.sin(a) * 0.55, Math.cos(a) * 0.4, 1.6 + Math.random() * 0.8, Math.sin(a) * 0.4, 0.55, 0.085, 0.03, G.ks[i] >= 3 ? [4.2, 0.9, 3.2] : [4.2, 2.2, 0.5]); }   // aura de sequência de abates
      c.wasWin = win; { const sw = s.sw ? 1 : 0; if (sw || c.wasSw) c.g.scale.setScalar(sw ? 1.28 + Math.sin(t * 14) * 0.06 : 1); c.wasSw = sw; }
      if (dash && Math.random() < 0.7) pSpawn(0, wx(c.x) + rnd(0.15), 0.25, wz(c.y) + rnd(0.15), 0, 0.4, 0, 0.3, 0.16, 0.02, CP.dash);
      if (c.hadShield && !s.shield) { Au.play('clang'); actOnce(c, 'Block', 0.45); } c.hadShield = !!s.shield; c.shield.visible = !!s.shield; if (s.shield) c.shield.scale.setScalar((c.mixer ? 0.72 : 0.62) + Math.sin(t * 5) * 0.02);
      c.rig.visible = !(s.inv && !dash && Math.sin(t * 40) > 0.2); ring = true; tag = !win;
    } else if (s.rev && c.dead <= 0.05) {
      c.g.visible = c.rig.visible = true; c.rig.rotation.set(0, 0, 0); c.rig.position.y = 0; c.rig.scale.setScalar(c.sc * 0.85); tag = true; gy = 0.62;
      if (Math.abs(p.x - c.x) + Math.abs(p.y - c.y) > 3 || !netRemote(i)) { c.x = p.x; c.y = p.y; } else { const k = 1 - Math.exp(-dt * 16); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k; }
      c.g.position.set(wx(c.x), 0.62, wz(c.y)); const tr = [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * Math.min(1, dt * 14); c.g.rotation.y = c.rot;
      if (c.mixer && c.curName === 'Death_A') { c.mixer.stopAllAction(); c.cur = null; c.one = 0; } _st.moving = p.m; _st.dash = 0; _st.win = 0; _st.stun = 0; animChar(c, _st, fdt, t);
    } else if (c.dead > 0) {   // pega fogo e sai correndo gritando pelos corredores, ate cair torrado
      c.dead -= fdt; const fl = c.fl || (c.fl = { t: 0, x: c.x, y: c.y, cx: Math.round(c.x), cy: Math.round(c.y), d: 0, hop: 0 }), P0 = c.g.position; fl.t += fdt;
      if (c.dead > 0.65) {
        let step = 4.8 * fdt, guard = 0;   // corre de casa em casa so por onde da para passar; na encruzilhada escolhe um lado qualquer, sem voltar
        while (step > 1e-4 && guard++ < 4) {
          const dx = fl.cx - fl.x, dy = fl.cy - fl.y, dist = Math.abs(dx) + Math.abs(dy);
          if (dist < 1e-3) { const op = []; for (let d = 0; d < 4; d++) { const nx = fl.cx + DX[d], ny = fl.cy + DY[d]; if (inb(nx, ny) && V.grid[idx(nx, ny)] === EMPTY && d !== ((fl.d + 2) & 3)) op.push(d); } const bk = (fl.d + 2) & 3, bx = fl.cx + DX[bk], by = fl.cy + DY[bk]; if (!op.length && inb(bx, by) && V.grid[idx(bx, by)] === EMPTY) op.push(bk); if (!op.length) break; fl.d = op.includes(fl.d) && Math.random() < 0.55 ? fl.d : op[(Math.random() * op.length) | 0]; fl.cx += DX[fl.d]; fl.cy += DY[fl.d]; continue; }
          const m = Math.min(step, dist); fl.x += Math.sign(dx) * m; fl.y += Math.sign(dy) * m; step -= m;
        }
        const ox = P0.x, oz = P0.z, wob = Math.sin(fl.t * 21) * 0.1; P0.x = wx(fl.x) + (DY[fl.d] ? wob : 0); P0.z = wz(fl.y) + (DX[fl.d] ? wob : 0); P0.y = 0;
        if (Math.abs(P0.x - ox) + Math.abs(P0.z - oz) > 1e-4) { let dr = Math.atan2(P0.x - ox, P0.z - oz) - c.g.rotation.y; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.g.rotation.y += dr * Math.min(1, fdt * 18); }
        if (fl.hop <= 0 && Math.random() < fdt * 1.6) fl.hop = 0.34; if (fl.hop > 0) fl.hop -= fdt;   // pulinho de quem queimou o traseiro
        c.rig.position.y = Math.abs(Math.sin(fl.t * 24)) * 0.1 + (fl.hop > 0 ? Math.sin((1 - fl.hop / 0.34) * Math.PI) * 0.7 : 0); c.rig.rotation.set(-0.3 + Math.sin(fl.t * 24) * 0.12, 0, Math.sin(fl.t * 17) * 0.28); c.rig.scale.set(c.sc * (1 + Math.sin(fl.t * 30) * 0.06), c.sc * (1 - Math.sin(fl.t * 30) * 0.08), c.sc);
        if (c.mixer) { _st.moving = true; _st.dash = 0; _st.win = 0; _st.stun = 0; _st.sp = 9; c.one = 0; animChar(c, _st, fdt, t); }
        const ry = c.rig.position.y, bx = P0.x - Math.sin(c.g.rotation.y) * 0.22, bz = P0.z - Math.cos(c.g.rotation.y) * 0.22; fl.pa = (fl.pa || 0) + fdt * 30; const tk = Math.min(3, fl.pa | 0), nf = (G.lo ? 1 : 2) * tk; fl.pa -= fl.pa | 0;
        for (let q = 0; q < nf; q++) pSpawn(0, P0.x + rnd(0.26), ry + 0.35 + Math.random() * 1.15, P0.z + rnd(0.26), rnd(0.6), 1.8 + Math.random() * 1.8, rnd(0.6), 0.34 + Math.random() * 0.2, 0.2, 0.04, 0);   // labaredas no corpo todo
        if (tk) pSpawn(0, bx + rnd(0.1), ry + 0.55, bz + rnd(0.1), rnd(0.4), 2.2, rnd(0.4), 0.45, 0.24, 0.05, 0);                                                                             // traseiro em chamas
        if (tk && Math.random() < 0.8) pSpawn(1, bx, ry + 1.5, bz, rnd(0.3), 1.1, rnd(0.3), 1.3, 0.22, 0.7, 0.07);                                                                          // rastro de fumaca preta
        if (tk && Math.random() < 0.5) pSpawn(0, P0.x, ry + 1.2, P0.z, rnd(2.5), 2 + Math.random() * 2, rnd(2.5), 0.6, 0.05, 0.01, 1);                                                      // fagulhas
        const fk = 0.75 + 0.25 * Math.sin(t * 37) * Math.sin(t * 23); qA(P0.x, ry + 0.75, P0.z, 1.5, 1.0, 0.55, 0.1, 0.3 * fk, t * 3, 0, 1); qA(P0.x, ry + 1.35, P0.z, 1.0, 1.0, 0.8, 0.25, 0.28 * fk, -t * 4, 0, 1); qA(P0.x, 0.05, P0.z, 3.2, 1.0, 0.5, 0.12, 0.5 * fk, 0, 0, 0);
        if (Math.random() < fdt * 5) fxScorch(P0.x, P0.z, 0.5);   // pegadas queimadas
      } else {   // cai de cara, torrado, soltando fumaca
        if (!fl.end) { fl.end = 1; for (let q = 0; q < 14; q++) pSpawn(1, P0.x + rnd(0.3), 0.3 + Math.random() * 0.7, P0.z + rnd(0.3), rnd(1.4), 0.9 + Math.random() * 1.2, rnd(1.4), 1.2, 0.3, 0.85, 0.06); fxScorch(P0.x, P0.z, 1.5); Au.play('thud'); G.shake = Math.max(G.shake, 0.18); }
        const f = Math.max(0, c.dead / 0.65), g2 = Math.min(1, (1 - f) * 4); c.rig.rotation.set(1.5 * g2, 0, 0); c.rig.position.y = 0.12 * g2 + Math.abs(Math.sin(g2 * Math.PI)) * 0.25; c.rig.scale.setScalar(c.sc * (f < 0.3 ? Math.max(0.01, f / 0.3) : 1));
        if (Math.random() < 0.6) pSpawn(1, P0.x + rnd(0.2), 0.3, P0.z + rnd(0.2), rnd(0.2), 0.9, rnd(0.2), 1.0, 0.15, 0.5, 0.08); if (Math.random() < 0.4) pSpawn(0, P0.x + rnd(0.2), 0.25, P0.z + rnd(0.2), 0, 1, 0, 0.3, 0.1, 0.02, 0);
      }
      if (c.dead <= 0) { c.g.visible = false; c.fl = null; }
    }
    // sombra de contato, anel do jogador e seta sobre a cabeça (tudo no lote de quads: nenhum draw call por boneco)
    if (c.g.visible) {
      const X = c.g.position.x, Z = c.g.position.z, k = c.c3, own = i === me && G.inGame;
      qN(X, 0.021, Z, gy ? 0.8 : 1.2, 0, 0, 0, gy ? 0.3 : (c.alive ? 0.62 : 0.3), 0, 0, 0);
      if (ring) { if (own) { const ph = (t * 0.9) % 1; qA(X, 0.03, Z, 1.9, k.r, k.g, k.b, 0.5, 0, 0, 0); qN(X, 0.027, Z, 1.2 + ph * 1.1, 1, 1, 1, 0.7 * (1 - ph), 0, 1, 0); qN(X, 0.029, Z, 1.36 + Math.sin(t * 5) * 0.08, 1, 1, 1, 1, 0, 1, 0); qN(X, 0.03, Z, 1.2 + Math.sin(t * 5) * 0.08, k.r, k.g, k.b, 1, 0, 1, 0); } else qN(X, 0.027, Z, 1.08, k.r, k.g, k.b, 0.95, 0, 1, 0); }
      if (tag) { const ty = (c.tagY || 1.5) + gy + Math.sin(t * 4 + c.ch) * 0.04; if (own) { const b = Math.abs(Math.sin(t * 3.2)) * 0.14; qN(X, ty + 0.16 + b, Z, 0.56, 1, 1, 1, 1, 0, 2, 1); qN(X, ty + 0.17 + b, Z, 0.4, k.r, k.g, k.b, 1, 0, 2, 1); } else qN(X, ty, Z, 0.27, k.r, k.g, k.b, 1, 0, 2, 1); }
    }
    // rótulos
    if (s.e[0] !== G.eSeen[i]) { if (s.e[0] > G.eSeen[i]) { const ei = clamp(s.e[1] | 0, 0, EMOTES.length - 1); G.emoT[i] = ei === 4 ? 3.2 : 2.4; lab.textContent = EMOTES[ei]; lab.className = 'lab emo'; if (ei === 4 && t - G.arenaT > 0.5) Au.play('evil'); } G.eSeen[i] = s.e[0]; }
    let show = false;
    if (G.emoT[i] > 0) { G.emoT[i] -= dt; show = c.g.visible; }
    else if (i === me && c.alive && G.youT > 0 && G.inGame) { if (lab.textContent !== 'VOCÊ') { lab.textContent = 'VOCÊ'; lab.className = 'lab you'; } show = true; }
    if (show) { _v.set(wx(c.x), 2.0, wz(c.y)).project(cam); lab.style.display = 'block'; lab.style.transform = `translate(${((_v.x + 1) / 2 * G.w).toFixed(1)}px,${((1 - _v.y) / 2 * G.h).toFixed(1)}px) translate(-50%,-100%)`; } else lab.style.display = 'none';
  }
}
function gfxRender() { if (G.comp) G.comp.render(); else ren.render(scene, cam); }
