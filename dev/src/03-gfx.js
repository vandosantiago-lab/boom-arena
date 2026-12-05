// ===================== GRÁFICOS 3D =====================
const G = { q: 2, w: 1, h: 1, inGame: false, shake: 0, epoch: -1, map: -1, rGrid: new Uint8Array(N), blocks: new Array(N).fill(null), burning: [], solids: [], bombs: new Map(), flames: new Map(), pus: new Map(), chars: [null, null, null, null, null, null], eSeen: [0, 0, 0, 0, 0, 0], emoT: [0, 0, 0, 0, 0, 0], time: 0, camT: new THREE.Vector3(), camD: 22, elev: 1.08, zoom: 0, portraits: [], icons: [], fx: 1, lights: [], decals: [], rings: [], warns: [], tiles: [], TC: [], youT: 0, comp: null, fz: 1, fx0: 0, fy0: 0, prof: [0, 0, 0, 0], seen: new Set() };
let ren, scene, cam, sun, hemi;
const wx = x => x - 6, wz = y => y - 5;
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function speck(x, w, h, n, r, a0, a1, s0, s1) { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${a0 + r() * (a1 - a0)})`; const s = s0 + r() * (s1 - s0); x.fillRect(r() * w, r() * h, s, s); } }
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
function stdMat(c, rough, metal, nk) { const m = new THREE.MeshStandardMaterial({ map: ctex(c), roughness: rough, metalness: metal }); if (nk) { m.normalMap = normalFrom(c, nk); } return m; }

const THEMES = [
  { sky: [0x2f8fe8, 0xbfe8ff, 0x2d6e2b], fog: 0xa8dcf5, sun: 0xfff4dc, sunI: 3.0, sunPos: [-7, 12, -5], hemi: [0xcfe8ff, 0x3f7a35, 0.36], exp: 0.94 },
  { sky: [0x2f8fe8, 0xd8f2ff, 0xd9c08a], fog: 0xbfe6f5, sun: 0xfff1d0, sunI: 2.9, sunPos: [7, 12, -5], hemi: [0xbfe3ff, 0xd9c08a, 0.28], exp: 0.84 },
  { sky: [0x3f9be8, 0xd0f0ff, 0x4fae45], fog: 0xb8e4f0, sun: 0xfff6e0, sunI: 3.0, sunPos: [6, 13, -6], hemi: [0xd8f0ff, 0x4f9a3f, 0.38], exp: 0.94 },
  { sky: [0x4aa3e8, 0xffe2b0, 0xe8b56a], fog: 0xf5dcb0, sun: 0xffdfae, sunI: 3.2, sunPos: [-9, 9, -5], hemi: [0xffe8c0, 0xd9a060, 0.3], exp: 0.86 },
  { sky: [0x5a9be0, 0xd8ecff, 0x5f9f4a], fog: 0xb5d8f0, sun: 0xfff4dc, sunI: 3.0, sunPos: [-6, 12, -6], hemi: [0xc8d8ff, 0x5a6a6a, 0.38], exp: 0.92 },
];
// base visual de cada mapa (4 = campo clássico, 1 = praia) + cores próprias
const TBASE = [4, 1, 4, 1, 4];
const TX = [null, null,
  { floor: '#7fd05c', ground: 0x55b548, pt: 0x7fcf6a, bt: 0xffe0a8, wt: 0x9fd98a, debris: 0xd9b070 },
  { floor: '#eab676', ground: 0xe8b56a, pt: 0xd9956a, bt: 0xffc890, wt: 0xd9a070, debris: 0xd9a060, dry: 1 },
  { floor: '#beb8aa', ground: 0x5f9f4a, pt: 0xf0eadc, bt: 0xd08a78, wt: 0xc9c3b6, debris: 0x9a5a4a }];

function paintFloor(m, tiles, col) {
  const S = 64, c = cv(GW * S, GH * S), x = c.getContext('2d'), r = mulberry(77 + m), W = c.width, H = c.height;
  x.fillStyle = col || ['#7f8899', '#e0c48c', '#46b04a', '#8a94a6', '#49b03c'][m]; x.fillRect(0, 0, W, H);
  if (m === 2) for (let i = 0; i < GW; i++) { x.fillStyle = i & 1 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; x.fillRect(i * S, 0, S, H); }
  speck(x, W, H, 9000, r, 0.03, 0.1, 1, 3);
  if (m === 1) { x.strokeStyle = 'rgba(120,80,30,.12)'; x.lineWidth = 2; for (let i = 0; i < 60; i++) { const y0 = r() * H; x.beginPath(); for (let px = 0; px <= W; px += 16) x.lineTo(px, y0 + Math.sin(px * 0.03 + i) * 5); x.stroke(); } }
  if (m === 3) for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) { x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 2; x.strokeRect(cx * S + 3, cy * S + 3, S - 6, S - 6); x.fillStyle = 'rgba(0,0,0,.45)'; for (const q of [[9, 9], [S - 9, 9], [9, S - 9], [S - 9, S - 9]]) { x.beginPath(); x.arc(cx * S + q[0], cy * S + q[1], 2.4, 0, 7); x.fill(); } }
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) if ((cx + cy) & 1) { x.fillStyle = m === 4 ? 'rgba(0,40,0,.2)' : 'rgba(0,0,0,.075)'; x.fillRect(cx * S, cy * S, S, S); }
  x.strokeStyle = 'rgba(0,0,0,.16)'; x.lineWidth = 1.5; for (let i = 0; i <= GW; i++) { x.beginPath(); x.moveTo(i * S, 0); x.lineTo(i * S, H); x.stroke(); } for (let i = 0; i <= GH; i++) { x.beginPath(); x.moveTo(0, i * S); x.lineTo(W, i * S); x.stroke(); }
  if (m === 0) { x.fillStyle = 'rgba(255,214,64,.75)'; for (let i = 0; i < GW; i += 2) x.fillRect(i * S + 14, 5 * S + S / 2 - 3, 36, 6); x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 6; i++) { x.fillRect(6 * S + 4 + i * 10, 1 * S - 26, 6, 52); x.fillRect(6 * S + 4 + i * 10, 10 * S - 26, 6, 52); } }
  if (m === 2) { x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 5; x.strokeRect(10, 10, W - 20, H - 20); x.beginPath(); x.moveTo(W / 2, 10); x.lineTo(W / 2, H - 10); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, 96, 0, 7); x.stroke(); }
  if (m === 3) { x.save(); x.beginPath(); x.rect(0, 0, W, H); x.rect(12, 12, W - 24, H - 24); x.clip('evenodd'); for (let i = -H; i < W + H; i += 28) { x.fillStyle = (i / 28) & 1 ? '#f5c400' : '#1a1a1a'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 28, 0); x.lineTo(i + 28 - H, H); x.lineTo(i - H, H); x.fill(); } x.restore(); }
  if (m === 4 || m === 0 || m === 2) {   // grama: manchas grandes e milhares de fios curtos
    for (let i = 0; i < 46; i++) { const px = r() * W, py = r() * H, rr = 40 + r() * 90, g = x.createRadialGradient(px, py, 4, px, py, rr); g.addColorStop(0, r() < 0.5 ? 'rgba(255,255,160,.07)' : 'rgba(0,50,10,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
    x.lineWidth = 1.2; for (let i = 0; i < 5200; i++) { const px = r() * W, py = r() * H, k = r(); x.strokeStyle = k < 0.4 ? 'rgba(20,80,20,.22)' : k < 0.8 ? 'rgba(170,230,110,.2)' : 'rgba(255,255,200,.16)'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 3 - r() * 4); x.stroke(); }
  }
  if (m === 1 || m === 3) {   // areia: grãos, conchas e pedrinhas
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,250,225,.28)' : 'rgba(120,85,40,.16)'; x.fillRect(r() * W, r() * H, 1.6, 1.6); }
    for (let i = 0; i < 26; i++) { const px = r() * W, py = r() * H; x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(150,120,90,.4)'; x.beginPath(); x.ellipse(px, py, 2 + r() * 2.5, 1.5 + r() * 1.5, r() * 3, 0, 7); x.fill(); }
  }
  {   // oclusão: escurece o chão colado nos pilares (sombra de contato) e na borda interna da arena
    x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 26; x.shadowOffsetX = 5; x.shadowOffsetY = 7; x.fillStyle = 'rgba(0,0,0,.4)';
    for (let py = 1; py < GH; py += 2) for (let px = 1; px < GW; px += 2) x.fillRect(px * S + 5, py * S + 5, S - 10, S - 10);
    x.restore(); const e = 26; for (const q of [[0, 0, W, e, 0, 1], [0, H - e, W, e, 0, -1], [0, 0, e, H, 1, 0], [W - e, 0, e, H, -1, 0]]) { const g = x.createLinearGradient(q[4] > 0 ? 0 : q[4] < 0 ? W : 0, q[5] > 0 ? 0 : q[5] < 0 ? H : 0, q[4] > 0 ? e : q[4] < 0 ? W - e : 0, q[5] > 0 ? e : q[5] < 0 ? H - e : 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(q[0], q[1], q[2], q[3]); }
  }
  for (const s of tiles.slow) { const g = x.createRadialGradient(s[0] * S + 32, s[1] * S + 32, 6, s[0] * S + 32, s[1] * S + 32, 40); g.addColorStop(0, 'rgba(110,70,30,.6)'); g.addColorStop(1, 'rgba(110,70,30,0)'); x.fillStyle = g; x.fillRect(s[0] * S - 8, s[1] * S - 8, S + 16, S + 16); x.strokeStyle = 'rgba(70,40,10,.35)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(s[0] * S + 32, s[1] * S + 32, 8 + k * 8, k, k + 4); x.stroke(); } }
  for (const s of tiles.spk) { x.fillStyle = '#23262c'; x.fillRect(s[0] * S + 6, s[1] * S + 6, S - 12, S - 12); x.strokeStyle = '#c62828'; x.lineWidth = 3; x.strokeRect(s[0] * S + 7, s[1] * S + 7, S - 14, S - 14); x.fillStyle = '#0a0a0c'; for (const q of [[20, 20], [44, 20], [32, 32], [20, 44], [44, 44]]) { x.beginPath(); x.arc(s[0] * S + q[0], s[1] * S + q[1], 6, 0, 7); x.fill(); } }
  for (const s of tiles.tele) for (const q of [[s[0], s[1]], [s[2], s[3]]]) { x.fillStyle = '#15181f'; x.beginPath(); x.arc(q[0] * S + 32, q[1] * S + 32, 27, 0, 7); x.fill(); x.strokeStyle = '#6b7280'; x.lineWidth = 3; x.stroke(); }
  for (const s of tiles.conv) { x.fillStyle = '#17191d'; x.fillRect(s[0] * S + 2, s[1] * S + 2, S - 4, S - 4); }
  return c;
}

function texCrate(base, frame, seed) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(seed);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) { x.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.12})`; x.fillRect(i * 64, 0, 64, 256); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(i * 64, 0, 2.5, 256); }
  for (let i = 0; i < 120; i++) { x.strokeStyle = `rgba(${r() < 0.5 ? 20 : 255},${r() < 0.5 ? 10 : 220},150,${0.03 + r() * 0.06})`; x.lineWidth = 1; const px = r() * 256; x.beginPath(); x.moveTo(px, r() * 256); x.lineTo(px + rnd(3), r() * 256); x.stroke(); }
  x.save(); x.translate(128, 128); x.rotate(Math.PI / 4); x.fillStyle = frame; x.fillRect(-170, -17, 340, 34); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 3; x.strokeRect(-170, -17, 340, 34); x.restore();
  x.fillStyle = frame; x.fillRect(0, 0, 256, 30); x.fillRect(0, 226, 256, 30); x.fillRect(0, 0, 30, 256); x.fillRect(226, 0, 30, 256);
  x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; x.strokeRect(30, 30, 196, 196); x.strokeRect(1.5, 1.5, 253, 253);
  x.fillStyle = 'rgba(20,20,20,.7)'; for (const q of [[15, 15], [241, 15], [15, 241], [241, 241], [128, 15], [128, 241], [15, 128], [241, 128]]) { x.beginPath(); x.arc(q[0], q[1], 4, 0, 7); x.fill(); }
  speck(x, 256, 256, 900, r, 0.03, 0.09, 1, 3); return c;
}
function texBrick() {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(88);
  x.fillStyle = '#5a3526'; x.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let i = -1; i < 3; i++) { const px = i * 128 + (y & 1) * 64; x.fillStyle = `rgb(${190 + r() * 30},${92 + r() * 22},${60 + r() * 18})`; x.fillRect(px + 5, y * 64 + 5, 118, 54); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(px + 5, y * 64 + 5, 118, 8); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(px + 5, y * 64 + 51, 118, 8); }
  speck(x, 256, 256, 900, r, 0.03, 0.08, 1, 3); return c;
}
function texBarrel(col, seed) {
  const c = cv(256, 128), x = c.getContext('2d'), r = mulberry(seed);
  x.fillStyle = col; x.fillRect(0, 0, 256, 128);
  for (const y of [8, 44, 84, 120]) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y - 4, 256, 8); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, y - 4, 256, 2); }
  x.fillStyle = '#f5c400'; x.fillRect(96, 52, 64, 26); x.fillStyle = '#111'; x.beginPath(); x.moveTo(128, 56); x.lineTo(140, 74); x.lineTo(116, 74); x.fill();
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(90,40,10,${r() * 0.3})`; x.beginPath(); x.arc(r() * 256, r() * 128, 2 + r() * 7, 0, 7); x.fill(); }
  speck(x, 256, 128, 500, r, 0.03, 0.1, 1, 2); return c;
}
function texPillar(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(31 + m);
  if (m === 0) { x.fillStyle = '#8d9096'; x.fillRect(0, 0, 256, 256); speck(x, 256, 256, 2600, r, 0.04, 0.14, 1, 4); for (let i = -256; i < 512; i += 40) { x.fillStyle = (i / 40) & 1 ? '#f2c200' : '#1c1c1c'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 40, 0); x.lineTo(i + 10, 46); x.lineTo(i - 30, 46); x.fill(); } x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); let px = r() * 256, py = 60 + r() * 180; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rnd(26); py += r() * 22; x.lineTo(px, py); } x.stroke(); } }
  else if (m === 1) { x.fillStyle = '#7d7468'; x.fillRect(0, 0, 256, 256); speck(x, 256, 256, 2200, r, 0.03, 0.09, 2, 6); }
  else if (m === 2) { x.fillStyle = '#eef1f6'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#1e54d6'; x.fillRect(0, 70, 256, 54); x.fillStyle = '#e53935'; x.fillRect(0, 132, 256, 16); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); } speck(x, 256, 256, 900, r, 0.02, 0.06, 1, 3); }
  else if (m === 4) { x.fillStyle = '#a9afb8'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d9dee6'; x.fillRect(0, 0, 256, 26); x.fillRect(0, 0, 26, 256); x.fillStyle = '#6d737d'; x.fillRect(0, 230, 256, 26); x.fillRect(230, 0, 26, 256); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 252); speck(x, 256, 256, 1400, r, 0.02, 0.07, 1, 3); }
  else { x.fillStyle = '#6f7682'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 4; x.strokeRect(8, 8, 240, 240); x.strokeRect(8, 8, 240, 116); x.fillStyle = '#2a2d33'; for (let i = 0; i < 6; i++) for (const y of [20, 112, 136, 236]) { x.beginPath(); x.arc(24 + i * 41.6, y, 5, 0, 7); x.fill(); } for (let i = -256; i < 512; i += 36) { x.fillStyle = (i / 36) & 1 ? '#f5c400' : '#1a1a1a'; x.beginPath(); x.moveTo(i, 150); x.lineTo(i + 36, 150); x.lineTo(i + 16, 190); x.lineTo(i - 20, 190); x.fill(); } for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(255,255,255,${r() * 0.12})`; x.beginPath(); const px = r() * 256, py = r() * 256; x.moveTo(px, py); x.lineTo(px + rnd(40), py + rnd(6)); x.stroke(); } speck(x, 256, 256, 1200, r, 0.03, 0.1, 1, 3); }
  return c;
}
function texWall(m) {
  const c = cv(256, 128), x = c.getContext('2d'), r = mulberry(55 + m);
  if (m === 0) { x.fillStyle = '#7a3b2e'; x.fillRect(0, 0, 256, 128); for (let y = 0; y < 8; y++) for (let i = -1; i < 5; i++) { const px = i * 64 + (y & 1) * 32; x.fillStyle = `rgba(${150 + r() * 50},${70 + r() * 30},${55 + r() * 20},1)`; x.fillRect(px + 2, y * 16 + 2, 60, 12); } }
  else if (m === 1) { x.fillStyle = '#b08a55'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.15})`; x.fillRect(i * 32, 0, 32, 128); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i * 32, 0, 3, 128); } }
  else if (m === 4) { x.fillStyle = '#7d838d'; x.fillRect(0, 0, 256, 128); for (let y = 0; y < 4; y++) for (let i = -1; i < 5; i++) { const px = i * 64 + (y & 1) * 32; x.fillStyle = `rgb(${150 + r() * 30},${156 + r() * 30},${166 + r() * 30})`; x.fillRect(px + 2, y * 32 + 2, 60, 28); } }
  else if (m === 2) { x.fillStyle = '#0b1b4d'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#ffd400'; x.font = 'bold 64px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GOL!', 128, 68); }
  else { x.fillStyle = '#4b5059'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 16; i++) { x.fillStyle = i & 1 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.2)'; x.fillRect(i * 16, 0, 16, 128); } x.fillStyle = '#f5c400'; x.fillRect(0, 0, 256, 10); }
  speck(x, 256, 128, 700, r, 0.03, 0.1, 1, 3); return c;
}
function texGround(m) {
  const c = cv(256, 256), x = c.getContext('2d'), r = mulberry(91 + m);
  x.fillStyle = ['#2a2c33', '#d9bd85', '#2d6e2b', '#2b2c30', '#3c9a35'][m]; x.fillRect(0, 0, 256, 256); speck(x, 256, 256, 2500, r, 0.02, 0.06, 1, 3); return c;
}

function makeEnv(T) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 24, 14), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(T.sky[0]), hor = new THREE.Color(T.sky[1]), bot = new THREE.Color(T.sky[2]), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(bot, Math.min(1, -y * 3)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sm = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.sun).multiplyScalar(7) }));
  sm.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]).normalize().multiplyScalar(40); s.add(sm);
  const tex = G.pmrem.fromScene(s, 0.03).texture; geo.dispose(); return tex;
}

const GEO = {};
function geos() {
  if (GEO.box) return GEO;
  GEO.box = new RoundedBoxGeometry(0.96, 0.84, 0.96, 1, 0.07);
  GEO.crate = new RoundedBoxGeometry(0.88, 0.8, 0.88, 1, 0.05);
  GEO.barrel = new THREE.CylinderGeometry(0.4, 0.4, 0.84, 18);
  GEO.rock = new THREE.IcosahedronGeometry(0.58, 1); { const p = GEO.rock.attributes.position, r = mulberry(5); for (let i = 0; i < p.count; i++) { const k = 0.86 + r() * 0.28; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.9, p.getZ(i) * k); } GEO.rock.computeVertexNormals(); }
  GEO.solid = new RoundedBoxGeometry(0.98, 0.9, 0.98, 1, 0.06);
  GEO.plane = new THREE.PlaneGeometry(1, 1);
  GEO.sph = new THREE.SphereGeometry(1, 20, 14); GEO.sphLo = new THREE.SphereGeometry(1, 10, 8);
  GEO.cube = new THREE.BoxGeometry(1, 1, 1);
  GEO.cone = new THREE.ConeGeometry(0.075, 0.5, 8);
  GEO.ring = new THREE.RingGeometry(0.3, 0.42, 36);
  GEO.torus = new THREE.TorusGeometry(0.36, 0.05, 8, 28);
  GEO.pu = new RoundedBoxGeometry(0.58, 0.58, 0.16, 3, 0.07);
  return GEO;
}

function buildProps(m, X) {
  const g = new THREE.Group(), r = mulberry(400 + m), add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const gm = stdMat(texGround(m), m === 1 ? 0.95 : 0.9, 0, 1.5); gm.map.repeat.set(24, 24); gm.normalMap.repeat.set(24, 24); if (X) { gm.color.set(X.ground); gm.map = null; gm.normalMap = null; }
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), gm); gp.rotation.x = -Math.PI / 2; gp.position.y = -0.03; gp.receiveShadow = true; g.add(gp);
  const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  if (X && X.space) { const n = 260, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = 11 + r() * 30; pos[i * 3] = Math.cos(a) * d; pos[i * 3 + 1] = 0.2 + r() * 2; pos[i * 3 + 2] = Math.sin(a) * d * 0.8 - 2; } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const st = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, toneMapped: false })); st.frustumCulled = false; g.add(st); for (const q of [[-11, -7, 0xff8a3d, 1.6], [10.5, -8, 0x6fd0ff, 1.1], [11, 5, 0xc9a0ff, 0.8]]) add(GEO.sph, new THREE.MeshStandardMaterial({ color: q[2], roughness: 0.8 }), q[0], 0.4, q[1], q[3], q[3], q[3]); return g; }
  if (m === 0) {
    const wc = cv(128, 256), x = wc.getContext('2d'); x.fillStyle = '#1b1e29'; x.fillRect(0, 0, 128, 256); for (let yy = 0; yy < 16; yy++) for (let xx = 0; xx < 6; xx++) { const on = r() < 0.45; x.fillStyle = on ? `rgb(255,${190 + r() * 50},${110 + r() * 60})` : '#0c0e14'; x.fillRect(8 + xx * 20, 8 + yy * 15.5, 12, 9); }
    const ec = cv(128, 256), ex = ec.getContext('2d'); ex.drawImage(wc, 0, 0); const id = ex.getImageData(0, 0, 128, 256); for (let i = 0; i < id.data.length; i += 4) if (id.data[i] < 200) { id.data[i] = id.data[i + 1] = id.data[i + 2] = 0; } ex.putImageData(id, 0, 0);
    const bm = new THREE.MeshStandardMaterial({ map: ctex(wc), emissiveMap: ctex(ec), emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.7 });
    const spots = [[-15, -15], [-9, -17], [-3, -16], [3, -18], [9, -16], [15, -15], [-17, -7], [17, -6], [-18, 1], [18, 2]];
    for (const s of spots) { const h = 7 + r() * 9; add(GEO.cube, bm, s[0], h / 2, s[1], 5 + r() * 1.5, h, 5 + r() * 1.5); }
    const pm = new THREE.MeshStandardMaterial({ color: 0x2b2e36, roughness: 0.5, metalness: 0.7 });
    for (const s of [[-8.6, -7.4], [8.6, -7.4], [-8.6, 7.2], [8.6, 7.2]]) { add(new THREE.CylinderGeometry(0.07, 0.09, 4, 8), pm, s[0], 2, s[1]); add(GEO.sph, glow(0xffd9a0, 4), s[0], 4.05, s[1], 0.18, 0.18, 0.18).castShadow = false; }
  } else if (m === 1) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(140, 50), new THREE.MeshStandardMaterial({ color: 0x1787c9, roughness: 0.12, metalness: 0.35 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.0, -34); g.add(sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(140, 1.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.01, -9.2); g.add(foam); g.userData.foam = foam;
    if (X && X.dry) { sea.visible = false; foam.visible = false; }
    const tm = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }), lm = new THREE.MeshStandardMaterial({ color: 0x2f8f3a, roughness: 0.7, side: THREE.DoubleSide });
    for (const s of [[-10.5, -7.5], [-9.5, 3], [10.2, -7], [10.8, 4.5], [-3, -8.3], [5, -8.4]]) {
      const h = 3.2 + r() * 1.4, t = add(new THREE.CylinderGeometry(0.11, 0.17, h, 8), tm, s[0], h / 2, s[1]); t.rotation.z = rnd(0.12);
      for (let k = 0; k < 7; k++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.9, 4), lm); const a = k / 7 * Math.PI * 2; lf.position.set(s[0] + Math.cos(a) * 0.75, h - 0.15, s[1] + Math.sin(a) * 0.75); lf.rotation.set(0, -a, -Math.PI / 2 - 0.45, 'YXZ'); lf.scale.set(1, 1, 0.25); lf.castShadow = true; g.add(lf); }
    }
    for (const s of [[-9.6, -2, 0xe53935], [9.6, -1, 0xffd400], [9.2, 6.6, 0x1e88e5]]) { add(new THREE.CylinderGeometry(0.04, 0.04, 2, 6), tm, s[0], 1, s[1]); add(new THREE.ConeGeometry(1.25, 0.5, 12), new THREE.MeshStandardMaterial({ color: s[2], roughness: 0.6 }), s[0], 2.1, s[1]); }
  } else if (m === 2) {
    const cc = cv(256, 128), x = cc.getContext('2d'); x.fillStyle = '#141826'; x.fillRect(0, 0, 256, 128); const cols = ['#e53935', '#fdd835', '#1e88e5', '#eeeeee', '#43a047', '#fb8c00']; for (let i = 0; i < 1700; i++) { x.fillStyle = cols[(r() * cols.length) | 0]; x.fillRect(r() * 256, r() * 128, 3, 4); }
    const sm = new THREE.MeshStandardMaterial({ map: ctex(cc), color: 0x7f8798, roughness: 0.95 }); sm.map.repeat.set(4, 1);
    for (let t = 0; t < 4; t++) { add(GEO.cube, sm, 0, 1 + t * 1.3, -9.6 - t * 1.8, 30, 2 + t * 2.6, 1.8); for (const sx of [-1, 1]) add(GEO.cube, sm, sx * (10.6 + t * 1.8), 1 + t * 1.3, -1, 22, 2 + t * 2.6, 1.8).rotation.y = Math.PI / 2; }
    const pm = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.5, metalness: 0.7 });
    for (const s of [[-12, -11], [12, -11]]) { add(new THREE.CylinderGeometry(0.14, 0.2, 13, 8), pm, s[0], 6.5, s[1]); const p = add(GEO.cube, glow(0xeaf2ff, 5), s[0] * 0.97, 13.2, s[1] + 0.3, 2.6, 1.3, 0.2); p.castShadow = false; p.lookAt(0, 0, 0); }
  } else if (m === 3) {
    const wm = stdMat(texWall(3), 0.55, 0.7, 2); wm.map.repeat.set(8, 3); wm.normalMap.repeat.set(8, 3);
    add(GEO.cube, wm, 0, 4, -10.5, 34, 8, 0.5); add(GEO.cube, wm, -12.5, 4, -1, 0.5, 8, 22); add(GEO.cube, wm, 12.5, 4, -1, 0.5, 8, 22);
    for (const xx of [-8, -2.6, 2.6, 8]) { const f = add(GEO.cube, glow(0xff6a1a, 3.2), xx, 2.2, -10.2, 1.8, 1.3, 0.1); f.castShadow = false; }
    const pm = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.35, metalness: 0.85 });
    for (const yy of [4.6, 5.4]) { const p = add(new THREE.CylinderGeometry(0.2, 0.2, 34, 10), pm, 0, yy, -10); p.rotation.z = Math.PI / 2; }
    for (const s of [[-12.1, 3.2], [12.1, 3.2]]) { const p = add(new THREE.CylinderGeometry(0.16, 0.16, 20, 10), pm, s[0], s[1], -1); p.rotation.x = Math.PI / 2; }
    const bm = stdMat(texBarrel('#2f6fb5', 9), 0.5, 0.5, 1.5);
    for (const s of [[-9.3, -7], [-9.9, -6.1], [9.4, -7.2], [9.6, 5.5], [-9.5, 6.5]]) add(GEO.barrel, bm, s[0], 0.42, s[1]);
  }
  if (m === 4) {
    const tm = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }), lm = new THREE.MeshStandardMaterial({ color: 0x2e9a3c, roughness: 0.8 }), l2 = new THREE.MeshStandardMaterial({ color: 0x3fb54a, roughness: 0.8 });
    for (const s of [[-10, -8], [-6.5, -8.6], [-2.5, -8.2], [2, -8.7], [6, -8.2], [10, -8.4], [-9.8, -3], [-10.2, 2.5], [10, -2.5], [10.3, 3.5], [-9.6, 7], [9.8, 7.2]]) { const h = 1.2 + r() * 0.6; add(new THREE.CylinderGeometry(0.14, 0.18, h, 8), tm, s[0], h / 2, s[1]); add(new THREE.ConeGeometry(0.95, 1.5, 9), lm, s[0], h + 0.6, s[1]); add(new THREE.ConeGeometry(0.7, 1.2, 9), l2, s[0], h + 1.4, s[1]); }
    for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = 10 + r() * 5, sc = 0.4 + r() * 0.4; add(GEO.sphLo, i & 1 ? lm : l2, Math.cos(a) * d, sc * 0.5, Math.sin(a) * d * 0.8 - 1, sc, sc * 0.8, sc); }
  }
  return g;
}

function themeCache(m) {
  if (G.TC[m]) return G.TC[m];
  geos(); const T = THEMES[m], tiles = mapTiles(m), C = { T }, b = TBASE[m], X = TX[m];
  C.env = makeEnv(T);
  const fc = paintFloor(b, tiles, X && X.floor);
  C.floorMat = new THREE.MeshStandardMaterial({ map: ctex(fc), normalMap: normalFrom(fc, [2.2, 1.6, 1.2, 2.6, 1.0][b]), roughness: [0.82, 0.95, 0.9, 0.6, 0.9][b], metalness: [0.05, 0, 0, 0.15, 0][b] });
  C.floorMat.map.wrapS = C.floorMat.map.wrapT = THREE.ClampToEdgeWrapping;
  C.pillarMat = stdMat(texPillar(b), [0.85, 0.95, 0.6, 0.4, 0.7][b], [0, 0, 0, 0.8, 0][b], 2);
  C.pillarGeo = b === 1 ? GEO.rock : GEO.box; if (b === 1) { C.pillarMat.flatShading = true; C.pillarMat.normalMap = null; }
  C.wallMat = stdMat(texWall(b), [0.9, 0.85, 0.5, 0.5, 0.8][b], [0, 0, 0.1, 0.7, 0][b], 2);
  if (b === 2) { C.wallMat.emissiveMap = C.wallMat.map; C.wallMat.emissive = new THREE.Color(0xffffff); C.wallMat.emissiveIntensity = 0.55; }
  const crate = [['#a8743d', '#7d5226'], ['#d2a55e', '#2a9d8f'], ['#2a5fc9', '#e9edf5'], null, 1][b];
  C.blockMat = b === 4 ? stdMat(texBrick(), 0.85, 0, 2.4) : crate ? stdMat(texCrate(crate[0], crate[1], 13 + b), 0.8, 0, 2.2) : stdMat(texBarrel(m === 7 ? '#8a8fa8' : '#b53124', 21), 0.45, 0.55, 1.6);
  C.blockGeo = crate ? GEO.crate : GEO.barrel;
  C.debris = X ? X.debris : [0x9a6a38, 0xcaa060, 0x3565c0, 0xa33326, 0xb5553a][b];
  if (X) { C.pillarMat.color.set(X.pt); C.blockMat.color.set(X.bt); C.wallMat.color.set(X.wt); }
  C.props = buildProps(b, X);
  G.TC[m] = C; return C;
}

function buildArena() {
  const m = V.map, C = themeCache(m), T = C.T;
  if (G.arena) { G.arena.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); scene.remove(G.arena); }
  for (const o of G.bombs.values()) scene.remove(o.g); G.bombs.clear();
  for (const o of G.pus.values()) { scene.remove(o); if (o.userData.gl) scene.remove(o.userData.gl); } G.pus.clear();
  for (const o of G.flames.values()) beamFree(o); G.flames.clear(); G.blocks.fill(null); G.burning.length = 0; G.solids.length = 0; G.tiles.length = 0;
  for (const d of G.decals) { d.t = 0; d.m.visible = false; }
  P.list.length = 0;
  for (const c of G.chars) if (c) { c.alive = false; c.dead = 0; c.g.visible = false; }
  const A = G.arena = new THREE.Group(); scene.add(A);
  scene.background = new THREE.Color(T.sky[1]).lerp(new THREE.Color(T.sky[0]), 0.55); scene.fog = new THREE.Fog(T.fog, 34, 90); scene.environment = C.env;
  sun.color.set(T.sun); sun.intensity = T.sunI; sun.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]); hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2]; ren.toneMappingExposure = T.exp;
  A.add(C.props);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), C.floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); floor.receiveShadow = true; A.add(floor);
  const D = new THREE.Object3D(), r = mulberry(V.epoch * 7 + 3);
  const pil = new THREE.InstancedMesh(C.pillarGeo, C.pillarMat, 30); let k = 0;
  for (let y = 1; y < GH; y += 2) for (let x = 1; x < GW; x += 2) { D.position.set(wx(x), 0.42, wz(y)); D.rotation.set(0, TBASE[m] === 1 ? r() * 6 : 0, 0); const s = TBASE[m] === 1 ? 0.9 + r() * 0.2 : 1; D.scale.set(s, s, s); D.updateMatrix(); pil.setMatrixAt(k++, D.matrix); }
  pil.castShadow = pil.receiveShadow = true; A.add(pil);
  const wall = new THREE.InstancedMesh(GEO.box, C.wallMat, 52); k = 0; D.rotation.set(0, 0, 0);
  const putW = (x, y, h) => { D.position.set(wx(x), 0.42 * h, wz(y)); D.scale.set(1.04, h, 1.04); D.updateMatrix(); wall.setMatrixAt(k++, D.matrix); };
  for (let x = -1; x <= GW; x++) { putW(x, -1, 1.1); putW(x, GH, 0.4); }
  for (let y = 0; y < GH; y++) { putW(-1, y, 0.8); putW(GW, y, 0.8); }
  wall.castShadow = wall.receiveShadow = true; A.add(wall);
  const bim = G.blockIM = new THREE.InstancedMesh(C.blockGeo, C.blockMat, N); bim.castShadow = bim.receiveShadow = true; bim.frustumCulled = false; bim.instanceMatrix.array.fill(0); A.add(bim); if (!G.blockRot) G.blockRot = new Float32Array(N);
  for (let c = 0; c < N; c++) if (V.grid[c] === BLOCK || V.grid[c] === BURN) addBlock(c, C, r);
  for (let c = 0; c < N; c++) if (V.grid[c] === SOLID) addSolid(c, false);
  // peças especiais
  const tl = V.tiles;
  if (tl.conv.length) {
    if (!G.convTex) { const cc = cv(64, 64), x = cc.getContext('2d'); x.fillStyle = '#1d2026'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#f5c400'; x.lineWidth = 7; x.lineJoin = 'miter'; for (const y of [26, 58]) { x.beginPath(); x.moveTo(12, y); x.lineTo(32, y - 18); x.lineTo(52, y); x.stroke(); } G.convTex = ctex(cc); G.convMat = new THREE.MeshStandardMaterial({ map: G.convTex, roughness: 0.6, metalness: 0.3 }); }
    for (const c of tl.conv) { const h = new THREE.Group(), p = new THREE.Mesh(GEO.plane, G.convMat); p.rotation.x = -Math.PI / 2; p.scale.set(0.92, 0.92, 1); p.receiveShadow = true; h.add(p); h.position.set(wx(c[0]), 0.012, wz(c[1])); h.rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][c[2]]; A.add(h); }
  }
  for (const s of tl.tele) for (const q of [[s[0], s[1]], [s[2], s[3]]]) {
    const col = s[0] === 0 ? 0x29d3ff : 0xff4dd2, t = new THREE.Mesh(GEO.torus, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), toneMapped: false })); t.rotation.x = Math.PI / 2; t.position.set(wx(q[0]), 0.07, wz(q[1])); A.add(t);
    const d = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(wx(q[0]), 0.03, wz(q[1])); d.scale.set(0.9, 0.9, 1); A.add(d); G.tiles.push({ k: 't', t, d });
  }
  if (tl.spk.length) {
    const sm = new THREE.MeshStandardMaterial({ color: 0xcfd6e0, roughness: 0.25, metalness: 1 });
    for (const s of tl.spk) { const h = new THREE.Group(); for (const q of [[-0.19, -0.19], [0.19, -0.19], [0, 0], [-0.19, 0.19], [0.19, 0.19]]) { const c = new THREE.Mesh(GEO.cone, sm); c.position.set(q[0], 0.25, q[1]); c.castShadow = true; h.add(c); } h.position.set(wx(s[0]), -0.5, wz(s[1])); A.add(h);
      const w = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false })); w.rotation.x = -Math.PI / 2; w.position.set(wx(s[0]), 0.02, wz(s[1])); w.scale.set(0.86, 0.86, 1); A.add(w); G.tiles.push({ k: 's', h, w, x: s[0], y: s[1] }); }
  }
  for (let i = 0; i < 4; i++) { let w = G.warns[i]; if (!w) { w = G.warns[i] = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.5, depthWrite: false })); w.rotation.x = -Math.PI / 2; w.scale.set(0.9, 0.9, 1); scene.add(w); } w.visible = false; }
  G.rGrid.set(V.grid); G.epoch = V.epoch; G.map = V.map; G.youT = 4; G.arenaT = G.time;
}
function setBlock(c, s, rot) { const D = P.O; D.position.set(wx(c % GW), 0.41, wz((c / GW) | 0)); D.rotation.set(0, rot, 0); D.scale.set(s, s, s); D.updateMatrix(); G.blockIM.setMatrixAt(c, D.matrix); G.blockIM.instanceMatrix.needsUpdate = true; }
function addBlock(c, C, r) { const rot = G.blockRot[c] = ((r() * 4) | 0) * Math.PI / 2 + (C.blockGeo === GEO.barrel ? r() * 6 : 0); setBlock(c, 1, rot); G.blocks[c] = 1; }
function addSolid(c, drop) {
  if (!G.solidMat) { const sc = cv(128, 128), x = sc.getContext('2d'); x.fillStyle = '#2a2d35'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ff3b30'; x.lineWidth = 8; x.strokeRect(10, 10, 108, 108); x.fillStyle = '#ff3b30'; x.beginPath(); x.moveTo(64, 34); x.lineTo(94, 90); x.lineTo(34, 90); x.fill(); G.solidMat = new THREE.MeshStandardMaterial({ map: ctex(sc), roughness: 0.4, metalness: 0.8 }); }
  const m = new THREE.Mesh(GEO.solid, G.solidMat); m.position.set(wx(c % GW), drop ? 9 : 0.45, wz((c / GW) | 0)); m.castShadow = m.receiveShadow = true; G.arena.add(m); if (drop) G.solids.push({ m, v: 0 });
}

let _glow = null, _scorch = null;
function glowTex() { if (_glow) return _glow; const c = cv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return _glow = ctex(c); }
function scorchTex() { if (_scorch) return _scorch; const c = cv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.6, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return _scorch = ctex(c); }

// ---------- ícones ----------
const PU_BG = ['#3a3f4f', '#c0271d', '#b08a00', '#0e5ea8', '#1f7a3c', '#7a22b5', '#c2185b', '#2a1a3a', '#d9541e', '#3a4a00', '#3b2a6b'];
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
  const add = (geo, mat, x, y, z, par = rig, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m); return m; };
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
    tw.count = k; tw.castShadow = true; head.add(tw);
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
    const nm = new THREE.MeshStandardMaterial({ map: ctex(nc), roughness: 0.85 });
    add(GEO.plane, nm, 0, 0.62, 0.111, rig, 0.15, 0.15, 1); const bk = add(GEO.plane, nm, 0, 0.63, -0.111, rig, 0.17, 0.17, 1); bk.rotation.y = Math.PI;
    add(new THREE.CylinderGeometry(0.153, 0.153, 0.025, 14), M(D.bot, 0.7), 0, 0.5, 0, rig, 1, 1, 0.74);
  }
  head.scale.setScalar(1.75); head.position.y = 0.98;
  const ant = add(GEO.sphLo, new THREE.MeshBasicMaterial({ color: colOf(slot) }), 0, 0.27, 0, head, 0.07, 0.07, 0.07); ant.material.transparent = true; ant.castShadow = false;
  if (!G.charMat) G.charMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  for (const part of [legL, legR, armL, armR, head, board, rig]) if (part) bakeGroup(part, G.charMat);
  const ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: colOf(slot), transparent: true, opacity: 0.95, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.025; g.add(ring);
  const shield = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fc3ff).multiplyScalar(1.4), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); shield.scale.setScalar(0.62); shield.position.y = 0.62; shield.visible = false; g.add(shield);
  return { g, rig, legL, legR, armL, armR, head, board, ring, shield, ch, ph: Math.random() * 6, x: 0, y: 0, rot: 0, alive: false, dead: 0, sc: D.sc * 1.2, col: D.top };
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
  const m = new THREE.Mesh(G2, mat); m.castShadow = true; root.add(m); return m;
}
// ---------- personagens com modelo 3D e animação por esqueleto (KayKit, CC0) ----------
const MODELS = ['knight', 'mage', 'rogue', 'barbarian'];
// Heróis originais: corpo base (0 cavaleiro, 1 maga, 2 ladino, 3 bárbaro) + uniforme, máscara, capa e emblema próprios
const SKIN = 0xe8b48c;
const LOOKS = [
  { base: 0, body: 0xff7a1a, arm: 0x2b2f3a, leg: 0x2b2f3a, mask: 'visor', mc: 0xffe14a, top: 'antenna', tc: 0x2b2f3a, emb: 'hex', ec: 0x2b2f3a },                       // Detonador
  { base: 1, body: 0x12b5a4, arm: 0xf4f7fa, leg: 0xf4f7fa, cape: 0xffd23d, mask: 'band', mc: 0xf4f7fa, emb: 'diamond', ec: 0xffd23d },                                    // Cometa
  { base: 0, body: 0x8f9bb3, arm: 0x5d6880, leg: 0x5d6880, cape: 0x24407a, mask: 'helm', mc: 0xaab4c8, emb: 'shield', ec: 0x3d7dff, metal: 0.55 },                        // Guardião
  { base: 2, body: 0x24212e, arm: 0x24212e, leg: 0x24212e, cape: 0xc2185b, mask: 'ninja', mc: 0x24212e, eye: 'head', vc: 0xc2185b, emb: 'tri', ec: 0xc2185b, sc: 0.97 },    // Vulto
  { base: 1, body: 0x3ddc84, arm: 0x1f9a58, leg: 0x1f9a58, mask: 'cowl', mc: 0x1f9a58, eye: 'gog', vc: 0xfff06a, top: 'crest', tc: 0xb6ff5a, emb: 'swirl', ec: 0xfff06a },  // Camaleoa
  { base: 1, body: 0xf2f4ff, arm: 0xff4fd8, leg: 0x35c8ff, mask: 'cowl', mc: 0xf2f4ff, eye: 'visor', vc: 0xff4fd8, top: 'halo', tc: 0x5ff2ff, emb: 'prism', ec: 0xffe14a },   // Prisma
  { base: 2, body: 0x8a5a2c, arm: 0x8a5a2c, leg: 0x4a5a3a, cape: 0xd9281e, mask: 'cowl', mc: 0x5a3a1c, eye: 'gog', vc: 0xbfe9ff, emb: 'wings', ec: 0xffd23d, sc: 1.02 },     // Ás
  // família: bonecos inspirados nas fotos (cabelo, barba, roupa e porte)
  { base: 3, body: 0x1c1f2a, arm: 0xb5794f, leg: 0x2a3550, skin: 0xc89f86, hair: 'afro', hc: 0x17120f, sc: 1.04 },                              // Paizão
  { base: 2, body: 0xd9281e, arm: 0xe2b08a, leg: 0x2a3550, skin: 0xfff4ea, hair: 'long', hc: 0x8f7446, hc2: 0xd2b77c, sc: 0.98 },             // Mamãe
  { base: 0, body: 0xe6dcc6, arm: 0xe6dcc6, leg: 0xa5682a, skin: 0xd8b6a2, hair: 'short', hc: 0x1d1612, sc: 0.93 },                           // Mano
  { base: 0, body: 0x9db0cf, arm: 0x9db0cf, leg: 0x15171c, skin: 0xd8b6a2, hair: 'curly', hc: 0x1a1410, sc: 0.88 },                           // Maninho
];
const HMAT = new Map();
function heroMat(c, o) { const k = c + JSON.stringify(o || 0); let m = HMAT.get(k); if (!m) { m = o && o.glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.62, metalness: 0.04 }, o || {})); HMAT.set(k, m); } return m; }
// monta os acessórios do herói em volta do corpo base (unidades do modelo: cabeça centrada em y=1.72, raio ~0.5)
function dressHero(m, L) {
  const HY = 1.66, HR = 0.535, F = Math.PI / 2, D2 = { side: THREE.DoubleSide };
  const bone = n => m.getObjectByName(n), put = (bn, o) => { const b = bone(bn); if (!b) return; m.add(o); o.updateMatrixWorld(true); b.attach(o); o.traverse(q => { if (q.isMesh) q.castShadow = true; }); };
  const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };
  const sph = (r, ps, pl, ts, tl) => new THREE.SphereGeometry(r, 28, 12, ps, pl, ts, tl);
  const band = (c, t0, t1, w, r = 1.035, glow) => mesh(sph(HR * r, F - w, w * 2, t0, t1 - t0), heroMat(c, glow ? { glow: 1 } : D2), 0, HY, 0);
  const eyes = (c, r = 0.085) => { const g = new THREE.Group(); for (const sx of [-1, 1]) g.add(mesh(GEO.sphLo, heroMat(c, { glow: 1 }), sx * 0.185, HY - 0.05, HR * 1.0, r, r * 0.8, 0.03)); return g; };
  m.traverse(o => {
    if (!o.isMesh) return; const n = o.name;
    if (o.isSkinnedMesh) { if (/Body$/.test(n)) o.material = heroMat(L.body, L.metal ? { metalness: L.metal, roughness: 0.4 } : 0); else if (/Arm/.test(n)) o.material = heroMat(L.arm); else if (/Leg/.test(n)) o.material = heroMat(L.leg); return; }
    if (/Cape$/.test(n) && L.cape != null) { o.material = heroMat(L.cape, D2); return; }
    if (/Helmet$/.test(n) && L.mask === 'helm') { o.material = heroMat(L.mc, { metalness: 0.6, roughness: 0.35 }); return; }
    o.visible = false;
  });
  const hd = new THREE.Group();
  if (L.skin != null) m.traverse(o => { if (o.isSkinnedMesh && /Head$/.test(o.name)) { o.material = o.material.clone(); o.material.color.set(L.skin); } });
  if (L.hair) {   // cabelo feito por cima da cabeça base
    const H = heroMat(L.hc, { roughness: 0.95 }), HD = heroMat(L.hc, { roughness: 0.95, side: THREE.DoubleSide }), ball = (x, y, z, r, mt) => hd.add(mesh(GEO.sphLo, mt || H, x, HY + y, z, r, r, r));
    hd.add(mesh(sph(HR * 1.24, 0, Math.PI * 2, 0, L.hair === 'long' ? 1.24 : 1.13), HD, 0, HY + 0.03, 0, 1, 1.14, 1)); hd.add(mesh(sph(HR * 1.24, F + 1.7, Math.PI * 2 - 3.4, 1.05, 0.7), HD, 0, HY + 0.03, 0));
    if (L.hair === 'curly') { const r = mulberry(7); for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, t = 0.1 + r() * 0.72; if (Math.sin(a) > 0.2 && t > 0.5) continue; ball(Math.cos(a) * Math.sin(t) * HR * 1.24, Math.cos(t) * HR * 1.24 + 0.03, Math.sin(a) * Math.sin(t) * HR * 1.24, 0.1 + r() * 0.04); } }
    if (L.hair === 'afro') { const r = mulberry(11); for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, t = r() * 0.95, R = HR * (1.16 + r() * 0.12); ball(Math.cos(a) * Math.sin(t) * R * 0.95, Math.cos(t) * R * 1.3 + 0.05, Math.sin(a) * Math.sin(t) * R * 0.92 - 0.05, 0.17 + r() * 0.07); } ball(0, 0.62, -0.02, 0.36); ball(0.2, 0.55, 0.12, 0.26); ball(-0.2, 0.55, 0.12, 0.26); }
    if (L.hair === 'long') { const H2 = heroMat(L.hc2, { roughness: 0.9 }); hd.add(mesh(sph(HR * 1.26, F + 0.95, Math.PI * 2 - 1.9, 0.8, 1.5), HD, 0, HY - 0.1, 0, 1, 1.5, 1)); for (const sx of [-1, 1]) { hd.add(mesh(GEO.sphLo, H, sx * 0.6, HY - 0.4, 0.16, 0.17, 0.55, 0.22)); hd.add(mesh(GEO.sphLo, H2, sx * 0.64, HY - 0.5, 0.24, 0.09, 0.4, 0.1)); hd.add(mesh(GEO.sphLo, H2, sx * 0.34, HY + 0.5, 0.36, 0.2, 0.1, 0.16)); } hd.add(mesh(GEO.sphLo, H2, 0.05, HY + 0.66, 0.1, 0.34, 0.08, 0.3)); }
  }
  if (L.mask === 'band') { hd.add(band(L.mc, 1.42, 1.9, 1.35)); hd.add(eyes(0xffffff)); }
  if (L.mask === 'visor') hd.add(band(L.mc, 1.48, 1.84, 1.2, 1.06, 1));
  if (L.mask === 'head') hd.add(mesh(sph(HR * 1.04, 0, Math.PI * 2, 1.0, 0.3), heroMat(L.mc, D2), 0, HY, 0));
  if (L.mask === 'cowl' || L.mask === 'ninja') {
    hd.add(mesh(sph(HR * 1.1, 0, Math.PI * 2, 0, 1.2), heroMat(L.mc, D2), 0, HY, 0));
    hd.add(mesh(sph(HR * 1.1, F + 1.05, Math.PI * 2 - 2.1, 1.18, 1.5), heroMat(L.mc, D2), 0, HY, 0));
    if (L.mask === 'ninja') hd.add(band(L.mc, 1.9, 2.8, 1.1, 1.08));
    if (L.eye === 'visor') hd.add(band(L.vc, 1.46, 1.84, 1.08, 1.12, 1)); else if (L.eye === 'gog') hd.add(eyes(L.vc, 0.14)); else if (L.eye === 'band') { hd.add(band(L.vc, 1.42, 1.9, 1.08, 1.04)); hd.add(eyes(0xffffff)); } else if (L.eye === 'head') hd.add(mesh(sph(HR * 1.12, 0, Math.PI * 2, 1.0, 0.2), heroMat(L.vc, D2), 0, HY, 0));
  }
  if (L.mask === 'brick') { hd.add(mesh(new THREE.BoxGeometry(1.14, 0.34, 1.12), heroMat(L.mc, { roughness: 0.95 }), 0, HY + 0.44, 0)); for (const sx of [-1, 1]) hd.add(mesh(new THREE.BoxGeometry(0.16, 0.5, 0.8), heroMat(L.mc, { roughness: 0.95 }), sx * 0.5, HY + 0.05, -0.1)); }
  if (L.top === 'crest') { const t = mesh(new THREE.TorusGeometry(HR * 1.08, 0.075, 6, 18, Math.PI * 0.9), heroMat(L.tc), 0, HY, 0); t.rotation.set(0, -F, 0); t.rotation.z = 0.25; hd.add(t); }
  if (L.top === 'antenna') for (const sx of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), heroMat(L.tc), sx * 0.24, HY + 0.7, 0); a.rotation.z = -sx * 0.25; hd.add(a); hd.add(mesh(GEO.sphLo, heroMat(0xffe14a, { glow: 1 }), sx * 0.3, HY + 0.92, 0, 0.07, 0.07, 0.07)); }
  if (L.top === 'tiara') for (let i = -2; i <= 2; i++) { const a = F + i * 0.42, c = mesh(new THREE.ConeGeometry(0.075, i === 0 ? 0.42 : 0.3, 5), heroMat(L.tc, { roughness: 0.2, metalness: 0.3 }), -Math.cos(a) * HR * 0.86, HY + 0.52, Math.sin(a) * HR * 0.86); hd.add(c); }
  if (L.top === 'halo') { const t = mesh(new THREE.TorusGeometry(0.66, 0.045, 6, 28), heroMat(L.tc, { glow: 1 }), 0, HY + 0.05, -0.3); hd.add(t); }
  put('head', hd);
  const ch = new THREE.Group(), E = heroMat(L.ec, { glow: 1 }), ez = 0.335, ey = 0.98, at = (o, x = 0, y = 0) => { o.position.set(x, ey + y, ez); ch.add(o); return o; };
  if (L.emb === 'hex') at(new THREE.Mesh(new THREE.CircleGeometry(0.15, 6), E));
  if (L.emb === 'diamond') at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 4), E)).scale.set(0.7, 1.15, 1);
  if (L.emb === 'tri') at(new THREE.Mesh(new THREE.CircleGeometry(0.15, 3), E)).rotation.z = Math.PI;
  if (L.emb === 'prism') { at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 3), E)); for (let i = 0; i < 3; i++) at(new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.03), heroMat([0xff4fd8, 0x5ff2ff, 0x7dff6a][i], { glow: 1 })), 0.2, (i - 1) * 0.06 - 0.02).rotation.z = (1 - i) * 0.3; }
  if (L.emb === 'wings') { at(new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), E)); for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) at(new THREE.Mesh(new THREE.PlaneGeometry(0.17 - i * 0.05, 0.045), E), sx * (0.14 - i * 0.02), 0.02 - i * 0.07).rotation.z = sx * 0.25; }
  if (L.emb === 'ring') at(new THREE.Mesh(new THREE.RingGeometry(0.08, 0.15, 24), E));
  if (L.emb === 'shield') { at(new THREE.Mesh(new THREE.CircleGeometry(0.16, 5), E)).rotation.z = Math.PI; }
  if (L.emb === 'bar') for (let i = 0; i < 2; i++) at(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.07), E), 0, i * 0.12 - 0.06);
  if (L.emb === 'chev') for (let i = 0; i < 3; i++) at(new THREE.Mesh(new THREE.CircleGeometry(0.09, 3), E), (i - 1) * 0.13, 0).rotation.z = -Math.PI / 2;
  if (L.emb === 'snow') for (let i = 0; i < 3; i++) at(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.05), E)).rotation.z = i * Math.PI / 3;
  if (L.emb === 'swirl') { at(new THREE.Mesh(new THREE.RingGeometry(0.1, 0.15, 20, 1, 0, 4.6), E)); at(new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), E)); }
  if (L.emb === 'brick') for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) at(new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), E), (k - 0.5) * 0.18 + (r ? 0.045 : -0.045), (r - 0.5) * 0.11);
  if (L.emb === 'burst') { at(new THREE.Mesh(new THREE.CircleGeometry(0.085, 16), E)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, o = at(new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.09), E), Math.sin(a) * 0.14, Math.cos(a) * 0.14); o.rotation.z = -a; } }
  if (L.emb === 'wave') { const xs = [-0.16, -0.09, -0.03, 0.03, 0.09, 0.16], ys = [0, 0, 0.1, -0.1, 0, 0]; for (let i = 0; i < 5; i++) { const dx = xs[i + 1] - xs[i], dy = ys[i + 1] - ys[i], o = at(new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(dx, dy) + 0.03, 0.04), E), (xs[i] + xs[i + 1]) / 2, (ys[i] + ys[i + 1]) / 2); o.rotation.z = Math.atan2(dy, dx); } }
  put('chest', ch);
  if (L.fists != null) for (const sd of ['l', 'r']) put('hand' + sd, mesh(GEO.sphLo, heroMat(L.fists), sd === 'l' ? 0.82 : -0.82, 1.1, 0, 0.21, 0.21, 0.21));
  if (L.pads != null) for (const sd of ['l', 'r']) put('upperarm' + sd, mesh(new THREE.BoxGeometry(0.34, 0.26, 0.42), heroMat(L.pads, { roughness: 0.95 }), sd === 'l' ? 0.36 : -0.36, 1.2, 0));
}
const MD = { ready: false, ver: 0, src: [], h: [], clips: {} };
async function loadModels() {
  if (!HOSTED) return;
  try {
    const L = new GLTFLoader(), ld = u => new Promise((res, rej) => L.load(u, res, undefined, rej));
    const all = await Promise.all([ld('models/anims.glb')].concat(MODELS.map(n => ld('models/' + n + '.glb'))));
    for (const c of all[0].animations) MD.clips[c.name] = c;
    for (let i = 0; i < MODELS.length; i++) { const sc = all[i + 1].scene; sc.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material.roughness = 0.72; o.material.metalness = 0.05; } } }); sc.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(sc); MD.src[i] = sc; MD.h[i] = Math.max(0.5, bb.max.y - bb.min.y); }
    MD.ready = true; MD.ver++; makePortraits(); gfxResize(); UI.renderChars(); UI.sig.lobby = ''; UI.sig.chips = '';
  } catch (e) { console.warn('modelos 3D indisponíveis, usando bonecos simples', e); }
}
function setAnim(c, name, fade, once) {
  const a = c.acts[name]; if (!a || (c.cur === a && !once)) return;
  if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
  a.enabled = true; a.timeScale = 1; a.setEffectiveWeight(1);
  if (c.cur && c.cur !== a) { if (!once) a.reset(); if (fade > 0) a.crossFadeFrom(c.cur, fade, false); else c.cur.stop(); }
  a.play(); c.cur = a; c.curName = name;
}
function actOnce(c, name, dur) { if (!c || !c.mixer || !c.acts[name] || !c.alive) return; setAnim(c, name, 0.06, true); c.one = dur || Math.min(0.8, c.acts[name].getClip().duration); }
function buildChar(ch, slot) {
  const L = LOOKS[ch];
  if (!MD.ready || !MD.src[L.base]) { const c = buildCharProc(ch, slot); c.ver = MD.ver; return c; }
  geos(); const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
  const m = SkeletonUtils.clone(MD.src[L.base]), k0 = 0.6 * (L.sc || 1); m.scale.set(k0 * (L.wide || 1), k0, k0 * (L.wide || 1)); m.updateMatrixWorld(true); dressHero(m, L); rig.add(m);
  const mixer = new THREE.AnimationMixer(m), acts = {}; for (const k in MD.clips) acts[k] = mixer.clipAction(MD.clips[k]);
  const ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: colOf(slot), transparent: true, opacity: 0.95, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.025; g.add(ring);
  const tag = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), new THREE.MeshBasicMaterial({ color: colOf(slot) })); tag.position.y = 1.56; g.add(tag);
  const shield = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fc3ff).multiplyScalar(1.4), transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); shield.scale.setScalar(0.72); shield.position.y = 0.66; shield.visible = false; g.add(shield);
  const c = { g, rig, ring, tag, shield, ch, mixer, acts, cur: null, curName: '', one: 0, board: null, ph: 0, x: 0, y: 0, rot: 0, alive: false, dead: 0, sc: 1, col: CHARS[ch].col, ver: MD.ver };
  setAnim(c, 'Idle', 0); mixer.update(0.03); return c;
}
function poseBoard(c, dash) { if (!c.board) return; if (dash) { c.board.position.set(0, 0.02, 0); c.board.rotation.set(0, 0, 0); } else { c.board.position.set(0, 0.62, -0.135); c.board.rotation.set(Math.PI / 2 - 0.12, 0, 0); } }
function animChar(c, st, dt, t) {
  if (c.mixer) {
    if (c.tag) { c.tag.rotation.y = t * 3; c.tag.position.y = 1.56 + Math.sin(t * 4 + c.ch) * 0.03; }
    if (c.one > 0) c.one -= dt;
    else { const n = st.win ? 'Cheer' : st.stun ? 'Hit_B' : st.dash ? 'Dodge_Forward' : st.moving ? 'Running_A' : 'Idle'; setAnim(c, n, 0.12); if (n === 'Running_A') c.cur.timeScale = 1.25; }
    c.mixer.update(dt); return;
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
function charShot(i, ry, w, h) {   // retrato grande de um personagem (usado nos testes)
  const ps = new THREE.Scene(), pc = new THREE.PerspectiveCamera(26, w / h, 0.1, 10); ps.background = new THREE.Color(0x1a2033); ps.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.5)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(1.5, 2.5, 3); ps.add(d);
  pc.position.set(0, 0.85, 3.6); pc.lookAt(0, 0.7, 0); const c = buildChar(i, 0); c.ring.visible = false; if (c.tag) c.tag.visible = false; c.g.rotation.y = ry; ps.add(c.g);
  const pr = ren.getPixelRatio(), sz = new THREE.Vector2(); ren.getSize(sz); ren.setPixelRatio(1); ren.setSize(w, h, false); ren.render(ps, pc); const u = ren.domElement.toDataURL('image/png'); ren.setPixelRatio(pr); ren.setSize(sz.x, sz.y, false); return u;
}
function mdInfo() { const out = []; for (let i = 0; i < MD.src.length; i++) { const sc = MD.src[i]; sc.updateMatrixWorld(true); const r = [], f = v => v.toArray().map(x => +x.toFixed(2)).join(',');
  sc.traverse(o => { if (o.isBone && /^(head|chest|hips|spine|hand\.?[lr]|handslot\.?[lr]|upperarm\.?l|lowerarm\.?l|upperleg\.?l|foot\.?l)$/i.test(o.name)) r.push(o.name + '@' + f(o.getWorldPosition(new THREE.Vector3()))); if (o.isMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); r.push(o.name + (o.isSkinnedMesh ? '*' : '') + ' [' + f(bb.min) + ' | ' + f(bb.max) + '] vis=' + o.visible); } });
  out.push(i + ' h=' + MD.h[i].toFixed(2) + '\n  ' + r.join('\n  ')); } return out.join('\n'); }
function makePortraits() {
  const ps = new THREE.Scene(), pc = new THREE.PerspectiveCamera(26, 0.9, 0.1, 10);
  ps.background = new THREE.Color(0x1a2033); ps.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.5)); const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(1.5, 2.5, 3); ps.add(d);
  if (MD.ready) { pc.position.set(0.5, 1.15, 2.1); pc.lookAt(0, 0.92, 0); } else { pc.position.set(0.35, 0.98, 1.75); pc.lookAt(0, 0.8, 0); }
  ren.setPixelRatio(1); ren.setSize(180, 200, false);
  for (let i = 0; i < NCH; i++) { const c = buildChar(i, i & 3); c.ring.visible = false; if (c.tag) c.tag.visible = false; poseBoard(c, false); c.g.rotation.y = 0.35; if (c.armL) c.armL.rotation.z = -0.1; ps.add(c.g); ren.render(ps, pc); try { G.portraits[i] = ren.domElement.toDataURL('image/png'); } catch (e) { G.portraits[i] = ''; } ps.remove(c.g); }
  for (let t = 0; t < 11; t++) G.icons[t] = iconCanvas(t, 64, false).toDataURL();
}

// ---------- partículas e efeitos ----------
const P = { list: [], fire: null, smoke: null, deb: null, M: new THREE.Matrix4(), C: new THREE.Color(), O: new THREE.Object3D() };
function pSpawn(k, x, y, z, vx, vy, vz, life, s0, s1, col, delay = 0) { if (P.list.length > 640) return; P.list.push({ k, x, y, z, vx, vy, vz, t: -delay, life, s0, s1, col, rx: Math.random() * 6, ry: Math.random() * 6 }); }
function pInit() {
  const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, P.M.makeScale(0, 0, 0)); m.setColorAt(i, P.C.setRGB(1, 1, 1)); } m.count = 0; scene.add(m); return m; };
  P.fire = mk(GEO.sphLo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 360);
  P.smoke = mk(GEO.sphLo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false }), 160);
  P.deb = mk(GEO.cube, new THREE.MeshStandardMaterial({ roughness: 0.8 }), 200); P.deb.castShadow = true;
  for (let i = 0; i < 1; i++) { const l = new THREE.PointLight(0xffa040, 0, 11, 2); l.position.set(0, -50, 0); l.visible = false; scene.add(l); G.lights.push(l); }
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: scorchTex(), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); G.decals.push({ m, t: 0 }); }
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); G.rings.push({ m, t: 1 }); }
}
function pFlush(m, n) { if (!n && !m.count) { m.visible = false; return; } m.visible = n > 0; m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
function pUpdate(dt) {
  const L = P.list; let nf = 0, ns = 0, nd = 0;
  for (let i = L.length - 1; i >= 0; i--) {
    const p = L[i]; p.t += dt; if (p.t < 0) continue;
    if (p.t >= p.life) { L[i] = L[L.length - 1]; L.pop(); continue; }
    const f = p.t / p.life;
    if (p.k === 2) { p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.06) { p.y = 0.06; p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; } p.rx += dt * 7; p.ry += dt * 5; }
    else { if (p.col === 1) p.vy -= 10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const dm = 1 - dt * 1.8; p.vx *= dm; p.vz *= dm; }
    const s = lerp(p.s0, p.s1, f);
    if (p.k === 0 && nf < 360) {
      let r, g, b; const a = 1 - f;
      if (p.col === 0) { if (f < 0.2) { r = 2.4; g = 1.35; b = 0.4; } else if (f < 0.6) { const u = (f - 0.2) / 0.4; r = lerp(2.4, 1.7, u); g = lerp(1.35, 0.42, u); b = lerp(0.4, 0.04, u); } else { const u = (f - 0.6) / 0.4; r = lerp(1.7, 0.12, u); g = lerp(0.42, 0.01, u); b = 0.04 * (1 - u); } }
      else if (p.col === 1) { r = 3 * a; g = 1.8 * a; b = 0.5 * a; }
      else { r = p.col[0] * a; g = p.col[1] * a; b = p.col[2] * a; }
      P.fire.setMatrixAt(nf, P.M.makeScale(s, s, s).setPosition(p.x, p.y, p.z)); P.fire.setColorAt(nf, P.C.setRGB(r, g, b)); nf++;
    } else if (p.k === 1 && ns < 160) { const ss = s * (f < 0.2 ? f / 0.2 : 1 - (f - 0.2) / 0.8 * 0.9); P.smoke.setMatrixAt(ns, P.M.makeScale(ss, ss, ss).setPosition(p.x, p.y, p.z)); P.smoke.setColorAt(ns, P.C.setRGB(p.col, p.col, p.col)); ns++; }
    else if (p.k === 2 && nd < 200) { const ss = s * (1 - f * f); P.O.position.set(p.x, p.y, p.z); P.O.rotation.set(p.rx, p.ry, 0); P.O.scale.set(ss, ss, ss); P.O.updateMatrix(); P.deb.setMatrixAt(nd, P.O.matrix); P.deb.setColorAt(nd, P.C.set(p.col)); nd++; }
  }
  pFlush(P.fire, nf); pFlush(P.smoke, ns); pFlush(P.deb, nd);
  for (const l of G.lights) { if (l.intensity > 0.5) l.intensity *= Math.exp(-dt * 8); else l.intensity = 0; l.visible = l.intensity > 0; }
  for (const d of G.decals) if (d.t > 0) { d.t -= dt; d.m.material.opacity = Math.min(0.75, d.t / 2); if (d.t <= 0) d.m.visible = false; }
  for (const r of G.rings) if (r.t < 1) { r.t += dt * 2.6; const s = 0.4 + r.t * 3.6; r.m.scale.set(s, s, 1); r.m.material.opacity = Math.max(0, 0.9 * (1 - r.t)); if (r.t >= 1) r.m.visible = false; }
}
function beamGet(inner) {
  if (!G.beamMat) { const mk = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); G.beamMat = [mk(new THREE.Color(2.0, 0.6, 0.06)), mk(new THREE.Color(2.4, 1.8, 0.7)), mk(new THREE.Color(0.25, 0.9, 2.2)), mk(new THREE.Color(1.6, 2.2, 2.6)), mk(new THREE.Color(2.4, 0.3, 1.9)), mk(new THREE.Color(2.6, 2.0, 2.6))]; G.beamPool = [[], [], [], [], [], []]; }
  let m = G.beamPool[inner].pop(); if (!m) { m = new THREE.Mesh(GEO.cube, G.beamMat[inner]); m.userData.t = inner; m.frustumCulled = false; scene.add(m); } m.visible = true; return m;
}
function beamFree(o) { if (o && o.b) for (const m of o.b) { m.visible = false; G.beamPool[m.userData.t].push(m); } }
function fxLight(x, z, col, i) { let l = G.lights[0]; for (const q of G.lights) if (q.intensity < l.intensity) l = q; l.color.set(col); l.position.set(x, 1.3, z); l.intensity = i; l.visible = true; }
function fxScorch(x, z, s) { let d = G.decals[0]; for (const q of G.decals) if (q.t < d.t) d = q; d.t = 4; d.m.visible = true; d.m.position.set(x, 0.014, z); d.m.scale.set(s, s, 1); d.m.rotation.z = Math.random() * 6; }
function fxExplosion(f) {
  const few = f.cells.length > 14;
  for (const c of f.cells) {
    const x = wx(c[0]), z = wz(c[1]);
    pSpawn(0, x + rnd(0.2), 0.45, z + rnd(0.2), rnd(0.6), 1.2 + Math.random(), rnd(0.6), 0.45, 0.2, 0.08, 0, 0.05);
    if (!few || Math.random() < 0.5) for (let k = 0; k < 3; k++) pSpawn(0, x, 0.4, z, rnd(4.5), 2.5 + Math.random() * 4, rnd(4.5), 0.45 + Math.random() * 0.4, 0.06, 0.012, 1);
    pSpawn(1, x + rnd(0.15), 0.5, z + rnd(0.15), rnd(0.3), 1.1 + Math.random() * 0.5, rnd(0.3), 1.2, 0.3, 0.6, 0.12 + Math.random() * 0.1, 0.25);
    if (Math.random() < 0.7) fxScorch(x, z, 1.15);
  }
  const x = wx(f.x), z = wz(f.y);
  fxLight(x, z, 0xffa040, 110);
  let r = G.rings[0]; for (const q of G.rings) if (q.t > r.t) r = q; r.t = 0; r.m.visible = true; r.m.position.set(x, 0.3, z);
  const near = distToMe(f.x, f.y); G.shake = Math.max(G.shake, near < 4 ? 0.34 : 0.2); if (near < 5) G.punch = Math.max(G.punch || 0, 1 - near / 6);
}
function fxDebris(c, col) { const x = wx(c % GW), z = wz((c / GW) | 0); for (let k = 0; k < 8; k++) pSpawn(2, x + rnd(0.3), 0.3 + Math.random() * 0.5, z + rnd(0.3), rnd(3.5), 2.5 + Math.random() * 4, rnd(3.5), 0.9 + Math.random() * 0.5, 0.1 + Math.random() * 0.14, 0.08, col); }
function fxBurst(x, z, col, n) { for (let k = 0; k < n; k++) pSpawn(0, x, 0.5, z, rnd(2.2), 1 + Math.random() * 2.5, rnd(2.2), 0.5 + Math.random() * 0.3, 0.1, 0.02, col); fxLight(x, z, new THREE.Color(col[0] / 4, col[1] / 4, col[2] / 4), 40); }
function fxDust(x, z) { for (let k = 0; k < 6; k++) pSpawn(1, x + rnd(0.4), 0.15, z + rnd(0.4), rnd(1.6), 0.5, rnd(1.6), 0.7, 0.2, 0.5, 0.45); }

// ---------- inicialização ----------
function gfxInit() {
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, 0.5, 160);
  hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 0.8); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 34; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun); scene.add(sun.target);
  G.pmrem = new THREE.PMREMGenerator(ren);
  geos(); makePortraits(); pInit();
  let q = (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820) ? 1 : 2; try { const s = localStorage.getItem('boom.q'); if (s !== null) q = clamp(parseInt(s) || 0, 0, 2); } catch (e) { }
  setQuality(q);
  addEventListener('resize', gfxResize);
}
function setQuality(q) {
  G.q = q; G.dpr = Math.min(window.devicePixelRatio || 1, [1, 1.5, 1.75][q]); ren.setPixelRatio(G.dpr);
  sun.castShadow = q > 0; const s = q === 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (G.comp) { G.comp.renderTarget1.dispose(); G.comp.renderTarget2.dispose(); G.comp = null; }
  if (q > 1) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 2 ? 4 : 0 });
    G.comp = new EffectComposer(ren, rt); G.comp.addPass(new RenderPass(scene, cam));
    G.comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.4, 1.9)); G.comp.addPass(new OutputPass());
  }
  gfxResize();
}
function gfxResize() {
  const w = G.w = Math.max(1, innerWidth), h = G.h = Math.max(1, innerHeight);
  ren.setPixelRatio(G.dpr); ren.setSize(w, h, false); if (G.comp) { G.comp.setPixelRatio(G.dpr); G.comp.setSize(w, h); }
  cam.aspect = w / h; cam.updateProjectionMatrix(); fitCamera();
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
  G.camD = d; G.camT.set(0, 0, tz);
  const rr = measure(d, tz); G.fitX = clamp(rr.hx / nx, 0.2, 1); G.fitY = clamp((rr.y1 - rr.y0) / 2 / ny, 0.2, 1);
}
function camUpdate(dt) {
  let tx = G.camT.x, tz = G.camT.z, d = G.camD, az = 0;
  if (Game.mode === 'attract') { az = Math.sin(G.time * 0.13) * 0.3; d *= 0.92; }
  // em telas pequenas a câmera aproxima e acompanha o jogador
  const mi = myIdx(), small = Math.min(G.w, G.h) < 700, follow = G.inGame && (Game.cam === 2 || (Game.cam === 0 && small)) && mi >= 0 && V.slots[mi].al && V.ph !== 'rend';
  const cover = Math.max(0.5, Math.min(G.fitX || 1, G.fitY || 1)), Z = follow ? (Game.cam === 2 ? Math.min(cover, 0.6) : cover) : 1; G.fz += (Z - G.fz) * Math.min(1, dt * 4);
  if (G.fz < 0.999) { const p = rpos(mi >= 0 ? mi : 0), kx = Math.max(0, 1 - G.fz / (G.fitX || 1)), ky = Math.max(0, 1 - G.fz / (G.fitY || 1)); G.fx0 += (wx(p.x) / 6 * 7.55 * kx - G.fx0) * Math.min(1, dt * 6); G.fy0 += (wz(p.y) / 5 * 6.6 * ky - G.fy0) * Math.min(1, dt * 6); tx += G.fx0; tz = tz * G.fz + G.fy0; d *= G.fz; }
  const zt = (V.ph === 'rend' && V.ld && Game.mode !== 'attract' && UI.phT < 2.4) ? 1 : 0; G.zoom += (zt - G.zoom) * Math.min(1, dt * 3);
  if (G.zoom > 0.002 && V.ld) { tx = lerp(tx, wx(V.ld[0]), G.zoom * 0.75); tz = lerp(tz, wz(V.ld[1]) + 0.4, G.zoom * 0.75); d = lerp(d, G.camD * 0.55, G.zoom); }
  G.shake *= Math.exp(-dt * 7); G.punch = (G.punch || 0) * Math.exp(-dt * 9); d *= 1 - 0.06 * G.punch;
  cam.position.set(tx + Math.sin(az) * Math.cos(G.elev) * d + rnd(G.shake), Math.sin(G.elev) * d + rnd(G.shake), tz + Math.cos(az) * Math.cos(G.elev) * d + rnd(G.shake * 0.5)); cam.lookAt(tx, 0, tz);
  if (scene.fog) { scene.fog.near = d + 16; scene.fog.far = d + 120; }
}

// ---------- sincronização com o estado ----------
function mkBombMesh(b) {
  const g = new THREE.Group();
  if (!G.bombMat) { G.bombMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.16, metalness: 0.35, emissive: 0x000000 }); G.capMat = new THREE.MeshStandardMaterial({ color: 0x6b7080, roughness: 0.35, metalness: 0.9 }); G.fuseMat = new THREE.MeshStandardMaterial({ color: 0xc9a26a, roughness: 0.9 }); }
  if (!G.iceMat) G.iceMat = new THREE.MeshStandardMaterial({ color: 0x7fd8ff, roughness: 0.1, metalness: 0.2, emissive: 0x1a6a9a });
  if (!G.megaMat) { G.megaMat = new THREE.MeshStandardMaterial({ color: 0x8a1f9e, roughness: 0.2, metalness: 0.2, emissive: 0x4a0f5a }); G.atomMat = new THREE.MeshStandardMaterial({ color: 0xc8ff2a, roughness: 0.25, metalness: 0.3, emissive: 0x6a9a00, emissiveIntensity: 1.4 }); G.mineMat = new THREE.MeshStandardMaterial({ color: 0x3ddc84, roughness: 0.3, emissive: 0x145a30, transparent: true, opacity: 0.5 }); }
  const s = new THREE.Mesh(GEO.sph, b.type === 2 ? G.iceMat : b.type === 5 ? G.atomMat : b.type === 4 ? G.megaMat : b.type === 3 ? G.mineMat : G.bombMat); s.scale.setScalar(b.type === 5 ? 0.44 : b.type === 4 ? 0.4 : 0.33); s.position.y = 0.36; s.castShadow = true; g.add(s);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.11, 12), G.capMat); c.position.y = 0.71; g.add(c);
  const f = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), G.fuseMat); f.position.set(0.03, 0.8, 0); f.rotation.z = -0.4; g.add(f);
  const sp = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: glowTex(), color: b.type === 1 ? new THREE.Color(6, 0.3, 0.3) : b.type === 2 ? new THREE.Color(1, 4, 6) : b.type === 5 ? new THREE.Color(3, 7, 0.5) : b.type === 4 ? new THREE.Color(6, 1, 5) : b.type === 3 ? new THREE.Color(1, 5, 2) : new THREE.Color(6, 3.5, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sp.position.set(0.07, 0.9, 0); g.add(sp);
  if (b.type === 1) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), G.capMat); a.position.set(-0.08, 0.86, 0); g.add(a); const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.2), toneMapped: false })); band.rotation.x = Math.PI / 2; band.position.y = 0.36; g.add(band); }
  if (b.type === 0 || b.type === 6) { s.material = G.bombMat.clone(); g.userData.body = s; } const bs = new THREE.Mesh(GEO.plane, G.blobMat || (G.blobMat = new THREE.MeshBasicMaterial({ map: scorchTex(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }))); bs.rotation.x = -Math.PI / 2; bs.position.y = 0.025; bs.scale.setScalar(0.95); g.add(bs);
  scene.add(g); return { g, sp, bs, x: b.fly ? b.fly.fx : b.x, y: b.fly ? b.fly.fy : b.y, born: G.time };
}

function mineSeen(o) { const mi = myIdx(); return mi < 0 ? Game.mode === 'attract' : (mi === o || (V.teams && teamOf(mi) === teamOf(o))); }   // só o dono (e o time dele) enxerga a mina
function gfxSync(dt) {
  const fdt = dt * G.fx, t = G.time;
  if (G.epoch !== V.epoch || G.map !== V.map) buildArena();
  const C = G.TC[V.map];
  // blocos
  for (let c = 0; c < N; c++) {
    const a = G.rGrid[c], b = V.grid[c]; if (a === b) continue; G.rGrid[c] = b; const m = G.blocks[c];
    if (b === BURN) { if (m) { G.burning.push({ c, t: 0.5 }); G.blocks[c] = null; } fxDebris(c, C.debris); Au.play('crack', 0.8); }
    else if (b === EMPTY) { if (m) { setBlock(c, 0, 0); G.blocks[c] = null; fxDebris(c, C.debris); } }
    else if (b === SOLID) { if (m) { setBlock(c, 0, 0); G.blocks[c] = null; } addSolid(c, true); }
    else if (b === BLOCK && !m) { addBlock(c, C, Math.random); if (t - G.arenaT > 0.5) { fxDust(wx(c % GW), wz((c / GW) | 0)); Au.play('thud', 0.5); } }
  }
  for (let i = G.burning.length - 1; i >= 0; i--) { const o = G.burning[i]; o.t -= fdt; const s = Math.max(0, o.t / 0.5); setBlock(o.c, s, G.blockRot[o.c] + (0.5 - o.t) * 5); if (o.t <= 0) G.burning.splice(i, 1); }
  for (let i = G.solids.length - 1; i >= 0; i--) { const o = G.solids[i]; o.v += 60 * dt; o.m.position.y -= o.v * dt; if (o.m.position.y <= 0.45) { o.m.position.y = 0.45; fxDust(o.m.position.x, o.m.position.z); G.shake = Math.max(G.shake, 0.1); Au.play('thud', 0.5); G.solids.splice(i, 1); } }
  // bombas
  const seen = G.seen; seen.clear();
  for (const b of V.bombs) {
    seen.add(b.id); let o = G.bombs.get(b.id); const hidden = b.type === 3 && !mineSeen(b.o); if (!o) { o = mkBombMesh(b); G.bombs.set(b.id, o); if (!hidden) Au.play(b.fly ? 'whoosh' : 'place', 0.5); if (t - G.arenaT > 0.3) actOnce(G.chars[b.o], b.fly ? 'Throw' : b.sl >= 0 ? 'Unarmed_Melee_Attack_Kick' : 'Interact', 0.42); }
    if (b.fly && !o.fl && t - o.born > 0.1) actOnce(G.chars[b.o], 'Throw', 0.45); o.fl = !!b.fly;
    if (!b.fly) { const mv = Math.abs(b.x - o.x) + Math.abs(b.y - o.y) > 0.25; if (mv && !o.mv) Au.play('kick'); o.mv = mv; }
    let y = 0;
    if (b.fly) { const p = clamp(b.fly.p, 0, 1); o.x = lerp(b.fly.fx, b.x, p); o.y = lerp(b.fly.fy, b.y, p); y = Math.sin(p * Math.PI) * 2.4; o.g.rotation.x = p * 9; }
    else { const k = 1 - Math.exp(-dt * 26); o.x += (b.x - o.x) * k; o.y += (b.y - o.y) * k; o.g.rotation.x = 0; }
    o.g.position.set(wx(o.x), y, wz(o.y)); o.g.visible = !hidden;
    const urg = b.type === 1 ? 6 : 6 + (FUSE - b.fuse) * 5, pop = Math.min(1, (t - o.born) * 9), pu = 1 + Math.sin(t * urg) * 0.13;
    { const sc = pop * pu * 1.02; o.g.scale.setScalar(sc); if (o.bs) { o.bs.position.y = (0.025 - y) / Math.max(0.05, sc); o.bs.visible = !hidden; } const bd = o.g.userData.body; if (bd) { const hot = clamp(1 - b.fuse / FUSE, 0, 1), k = hot * (0.5 + 0.5 * Math.sin(t * urg)); bd.material.emissive.setRGB(1.6 * k, 0.12 * k, 0.04 * k); } }
    const fl = b.type === 1 ? (Math.sin(t * 9) > 0 ? 0.42 : 0.12) : 0.26 + Math.random() * 0.16; o.sp.scale.set(fl, fl, 1); o.sp.quaternion.copy(cam.quaternion);
  }
  for (const [id, o] of G.bombs) if (!seen.has(id)) { scene.remove(o.g); G.bombs.delete(id); }
  // chamas
  seen.clear();
  for (const f of V.flames) {
    seen.add(f.id); let o = G.flames.get(f.id);
    if (!o) {
      o = { b: [], r: null }; G.flames.set(f.id, o); if (f.ttl > 0.3) { if (f.ice === 2) { Au.play('zap'); G.shake = Math.max(G.shake, 0.25); for (const c of f.cells) for (let k = 0; k < 2; k++) pSpawn(0, wx(c[0]) + rnd(0.3), 0.4 + Math.random() * 0.5, wz(c[1]) + rnd(0.3), rnd(1.5), 1.5 + Math.random(), rnd(1.5), 0.4, 0.09, 0.02, [4, 1.2, 3.4]); fxLight(wx(f.x), wz(f.y), 0xff66dd, 90); } else if (f.ice) { Au.play('freeze'); for (const c of f.cells) for (let k = 0; k < 3; k++) pSpawn(0, wx(c[0]) + rnd(0.3), 0.3 + Math.random() * 0.5, wz(c[1]) + rnd(0.3), rnd(1), 1 + Math.random(), rnd(1), 0.6, 0.1, 0.02, [1.2, 2.6, 4]); fxLight(wx(f.x), wz(f.y), 0x66ccff, 70); } else { fxExplosion(f); onBoom(f); } }
      let x0 = f.x, x1 = f.x, y0 = f.y, y1 = f.y; for (const c of f.cells) { if (c[1] === f.y) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); } if (c[0] === f.x) { y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } }
      o.r = [x0, x1, y0, y1]; for (let i = 0; i < 4; i++) o.b.push(beamGet((i & 1) + (f.ice === 2 ? 4 : f.ice ? 2 : 0)));
    }
    const k = clamp(f.ttl / 0.6, 0, 1), th = (k > 0.86 ? (1 - k) / 0.14 : Math.pow(k / 0.86, 0.55)) * (0.92 + 0.08 * Math.sin(t * 45)), r = o.r;
    for (let i = 0; i < 4; i++) { const m = o.b[i], w = (i & 1 ? 0.34 : 0.64) * th; if (i < 2) { m.position.set(wx((r[0] + r[1]) / 2), 0.38, wz(f.y)); m.scale.set(r[1] - r[0] + 0.86, w * 0.8, w); } else { m.position.set(wx(f.x), 0.38, wz((r[2] + r[3]) / 2)); m.scale.set(w, w * 0.8, r[3] - r[2] + 0.86); } }
  }
  for (const [id, o] of G.flames) if (!seen.has(id)) { beamFree(o); G.flames.delete(id); }
  // power-ups
  seen.clear();
  for (const p of V.pus) {
    const key = p.x + p.y * 16 + p.type * 256; seen.add(key); let m = G.pus.get(key);
    if (!m) { if (!G.puMats) G.puMats = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => { const tx = ctex(iconCanvas(i, 128, true)); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2 }); }); m = new THREE.Mesh(GEO.pu, G.puMats[p.type]); m.castShadow = true; m.userData = { born: t, x: p.x, y: p.y, type: p.type }; { const gl = new THREE.Mesh(GEO.plane, new THREE.MeshBasicMaterial({ map: glowTex(), color: p.type >= 9 ? 0xfff06a : 0xffffff, transparent: true, opacity: p.type >= 9 ? 0.9 : 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); gl.rotation.x = -Math.PI / 2; gl.position.set(wx(p.x), 0.04, wz(p.y)); gl.scale.setScalar(p.type >= 9 ? 1.5 : 1.1); scene.add(gl); m.userData.gl = gl; } scene.add(m); G.pus.set(key, m); if (t - G.arenaT > 0.5) Au.play('spark', 0.7); }
    const s = Math.min(1, (t - m.userData.born) * 5); m.scale.setScalar(s); m.position.set(wx(p.x), 0.5 + Math.sin(t * 3 + p.x) * 0.06, wz(p.y)); m.rotation.y = Math.sin(t * 1.6 + p.y) * 0.5; m.rotation.x = -0.5; if (m.userData.gl) m.userData.gl.material.opacity = (p.type >= 9 ? 0.75 : 0.42) + Math.sin(t * 4 + p.x) * 0.15;
  }
  for (const [key, m] of G.pus) if (!seen.has(key)) {
    scene.remove(m); if (m.userData.gl) { scene.remove(m.userData.gl); m.userData.gl.material.dispose(); } G.pus.delete(key); const u = m.userData; let got = -1;
    for (let i = 0; i < NS; i++) { const s = V.slots[i]; if (s.k !== '-' && s.al) { const p = rpos(i); if (Math.round(p.x) === u.x && Math.round(p.y) === u.y) got = i; } }
    if (got >= 0) { fxBurst(wx(u.x), wz(u.y), [1.5, 4, 2], 12); onPickup(got, u.type); } else fxDust(wx(u.x), wz(u.y));
  }
  // peças especiais
  for (const o of G.tiles) {
    if (o.k === 't') { o.d.rotation.z = t * 2; const s = 0.85 + Math.sin(t * 4) * 0.1; o.d.scale.set(s, s, 1); o.t.position.y = 0.07 + Math.sin(t * 3) * 0.02; }
    else { const st = spikeState(o.x, o.y, V.el); if (st === 2 && o.st !== 2 && V.ph === 'play') Au.play('shing', 0.7); o.st = st; const ty = st === 2 ? 0.02 : st === 1 ? -0.3 : -0.52; o.h.position.y += (ty - o.h.position.y) * Math.min(1, dt * 22); o.w.material.opacity = st === 1 ? 0.25 + Math.abs(Math.sin(t * 14)) * 0.4 : st === 2 ? 0.35 : 0; }
  }
  if (G.convTex) G.convTex.offset.y = (G.convTex.offset.y - dt * 1.5) % 1;
  if (C.props.userData.foam) C.props.userData.foam.position.z = -9.3 + Math.sin(t * 0.8) * 0.35;
  // aviso do encolhimento
  let wi = 0;
  if (V.ph === 'play' && V.t <= SHRINK_AT + 2.5) for (let j = V.sh; j < N && wi < 4; j++) { const c = SPIRAL[j]; if (V.grid[c] === PILLAR) continue; const w = G.warns[wi]; w.visible = true; w.position.set(wx(c % GW), 0.03, wz((c / GW) | 0)); w.material.opacity = (0.55 - wi * 0.11) * (0.6 + Math.abs(Math.sin(t * 9)) * 0.4); wi++; }
  for (; wi < 4; wi++) if (G.warns[wi]) G.warns[wi].visible = false;
  syncPlayers(dt, fdt, t);
  pUpdate(fdt);
  G.youT -= dt;
}

function syncPlayers(dt, fdt, t) {
  const me = myIdx();
  for (let i = 0; i < NS; i++) {
    const s = V.slots[i], lab = UI.labs[i]; let c = G.chars[i];
    if (c && CHARS[s.ch].k === 11) { if (s.al && s.cd > 0.3 && (c.cdW || 0) <= 0.05 && t - G.arenaT > 0.5) { for (let a = 0; a < 8; a++) fxDust(wx(c.x) + Math.cos(a * 0.785) * 1.1, wz(c.y) + Math.sin(a * 0.785) * 1.1); G.shake = Math.max(G.shake, 0.3); Au.play('thud', 1); actOnce(c, 'Jump_Full_Short', 0.5); } c.cdW = s.cd; }
    if (s.k === '-') { if (c) c.g.visible = false; if (lab) lab.style.display = 'none'; continue; }
    if (!c || c.ch !== s.ch || c.ver !== MD.ver || c.tm !== (V.teams ? s.tm : -1)) { if (c) scene.remove(c.g); c = G.chars[i] = buildChar(s.ch, i); c.tm = V.teams ? s.tm : -1; lab.style.color = colOf(i); scene.add(c.g); c.g.visible = false; }
    const p = rpos(i);
    if (s.al && !c.alive) { c.alive = true; c.dead = 0; c.g.visible = true; c.x = p.x; c.y = p.y; c.rig.rotation.set(0, 0, 0); c.rig.scale.setScalar(c.sc); c.rig.position.y = 0; c.ring.visible = true; if (c.mixer) { c.mixer.stopAllAction(); c.cur = null; c.one = 0; setAnim(c, 'Idle', 0); if (c.tag) c.tag.visible = true; } }
    if (!s.al && c.alive) { if (c.mixer) { c.one = 0; setAnim(c, 'Death_A', 0.05, true); if (c.tag) c.tag.visible = false; } c.alive = false; c.dead = c.mixer ? 1.8 : 1.2; c.shield.visible = false; const X = wx(c.x), Z = wz(c.y); for (let k = 0; k < 10; k++) pSpawn(1, X + rnd(0.2), 0.5, Z + rnd(0.2), rnd(1.2), 1 + Math.random(), rnd(1.2), 1.1, 0.25, 0.6, 0.1); fxBurst(X, Z, [4, 1.2, 0.4], 14); onDeath(i); }
    if (c.alive) {
      const dx = p.x - c.x, dy = p.y - c.y;
      if (Math.abs(dx) + Math.abs(dy) > 1.6) { fxBurst(wx(c.x), wz(c.y), [0.6, 3, 4], 10); c.x = p.x; c.y = p.y; fxBurst(wx(c.x), wz(c.y), [0.6, 3, 4], 10); if (i === me) Au.play('tele', 0.6); }
      else if (i === me || isSim()) { c.x = p.x; c.y = p.y; } else { const k = 1 - Math.exp(-dt * 16); c.x += dx * k; c.y += dy * k; }
      c.g.position.set(wx(c.x), 0, wz(c.y));
      if (s.curse && Math.random() < 0.25) pSpawn(0, wx(c.x) + rnd(0.25), 1.2 + Math.random() * 0.4, wz(c.y) + rnd(0.25), 0, 0.5, 0, 0.5, 0.1, 0.02, [2.2, 0.4, 3]); if (s.curse && !c.wasCurse) { Au.play('curse'); if (i === me) toast(['', 'Maldição: lento!', 'Maldição: rápido demais!', 'Maldição: sem bombas!', 'Maldição: bombas sem parar!'][s.curse] || 'Maldição!', 1800); } c.wasCurse = s.curse;
      if (s.stun && !c.wasStun) { Au.play('dizzy'); if (i === me) Au.buzz([60, 40, 60]); } c.wasStun = s.stun;
      const win = (V.ph === 'rend' || V.ph === 'mend') && V.win === i;
      const tr = win ? 0 : [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * Math.min(1, dt * 16); if (s.stun) { c.rot += dt * 16; if (Math.random() < 0.3) pSpawn(0, wx(c.x) + Math.cos(t * 9) * 0.3, 1.5, wz(c.y) + Math.sin(t * 9) * 0.3, 0, 0.2, 0, 0.35, 0.09, 0.02, [4, 3.4, 0.6]); } c.g.rotation.y = c.rot;
      const dash = p.dash ? 1 : 0;
      animChar(c, { moving: p.m && V.ph === 'play', dash, win, stun: s.stun }, fdt, t);
      if (dash && Math.random() < 0.7) pSpawn(0, wx(c.x) + rnd(0.15), 0.25, wz(c.y) + rnd(0.15), 0, 0.4, 0, 0.3, 0.16, 0.02, [1.6, 0.6, 4]);
      if (c.hadShield && !s.shield) { Au.play('clang'); actOnce(c, 'Block', 0.45); } c.hadShield = !!s.shield; c.shield.visible = !!s.shield; if (s.shield) c.shield.scale.setScalar(0.62 + Math.sin(t * 5) * 0.02);
      c.rig.visible = !(s.inv && !dash && Math.sin(t * 40) > 0.2);
      c.ring.scale.setScalar(i === me ? 1.12 + Math.sin(t * 5) * 0.08 : 1);
    } else if (s.rev && c.dead <= 0.05) {
      c.g.visible = true; c.rig.rotation.set(0, 0, 0); c.rig.position.y = 0; c.rig.scale.setScalar(c.sc * 0.85); c.ring.visible = false; if (c.tag) c.tag.visible = true;
      if (Math.abs(p.x - c.x) + Math.abs(p.y - c.y) > 3 || i === me || isSim()) { c.x = p.x; c.y = p.y; } else { const k = 1 - Math.exp(-dt * 16); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k; }
      c.g.position.set(wx(c.x), 0.62, wz(c.y)); const tr = [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.d & 3]; let dr = tr - c.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; c.rot += dr * Math.min(1, dt * 14); c.g.rotation.y = c.rot;
      if (c.mixer) { if (c.curName === 'Death_A') { c.mixer.stopAllAction(); c.cur = null; c.one = 0; } animChar(c, { moving: p.m, dash: 0, win: 0, stun: 0 }, fdt, t); } else animChar(c, { moving: p.m, dash: 0, win: 0 }, fdt, t);
    } else if (c.dead > 0 && c.mixer) { c.dead -= fdt; c.mixer.update(fdt); const f = clamp(1 - c.dead / 1.8, 0, 1); c.rig.scale.setScalar(f > 0.82 ? Math.max(0.01, 1 - (f - 0.82) / 0.18) : 1); c.ring.visible = false; if (c.dead <= 0) c.g.visible = false;
    } else if (c.dead > 0) { c.dead -= fdt; const f = clamp(1 - c.dead / 1.2, 0, 1); c.rig.rotation.x = -f * 1.5; c.rig.position.y = -f * 0.25; c.rig.scale.setScalar(c.sc * (1 - f * f)); c.ring.visible = false; if (c.dead <= 0) c.g.visible = false; }
    // rótulos
    if (s.e[0] !== G.eSeen[i]) { if (s.e[0] > G.eSeen[i]) { G.emoT[i] = 2.4; lab.textContent = EMOTES[s.e[1] & 3]; lab.className = 'lab emo'; } G.eSeen[i] = s.e[0]; }
    let show = false;
    if (G.emoT[i] > 0) { G.emoT[i] -= dt; show = c.g.visible; }
    else if (i === me && c.alive && G.youT > 0 && G.inGame) { if (lab.textContent !== 'VOCÊ') { lab.textContent = 'VOCÊ'; lab.className = 'lab you'; } show = true; }
    if (show) { _v.set(wx(c.x), 1.9, wz(c.y)).project(cam); lab.style.display = 'block'; lab.style.transform = `translate(${((_v.x + 1) / 2 * G.w).toFixed(1)}px,${((1 - _v.y) / 2 * G.h).toFixed(1)}px) translate(-50%,-100%)`; } else lab.style.display = 'none';
  }
}
function gfxRender() { if (G.comp) G.comp.render(); else ren.render(scene, cam); }
