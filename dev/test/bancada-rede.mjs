// Bancada mínima de rede: servidor de arquivos + sinalização PeerJS local + vários jogadores no mesmo Chrome.
// Usada por nettest.mjs. Nada sai da máquina: __peerOpts aponta para o servidor local e zera STUN/TURN.
import http from 'http'; import fs from 'fs'; import path from 'path'; import net from 'net'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url);
function playwright() {   // não é dependência do projeto: usa a instalação indicada em PLAYWRIGHT_CORE
  for (const p of [process.env.PLAYWRIGHT_CORE, 'playwright-core'].filter(Boolean)) try { return req(p); } catch (e) { }
  throw new Error('Defina PLAYWRIGHT_CORE com a pasta do pacote playwright-core (ex.: /caminho/node_modules/playwright-core)');
}
const MT = { '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.js': 'text/javascript' };
const serve = dir => new Promise(r => { const s = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]), old = u.startsWith('/velha/'), f = path.join(dir, (old ? u.slice(6) : u).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { a.writeHead(404); return a.end(); } if (old && /\.(html|txt)$/.test(f)) d = String(d).split(fs.readFileSync(path.join(dir, 'version.txt'), 'utf8').trim()).join('0101.0000');   // /velha/: o mesmo jogo com outro número de versão
 a.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(d); }); }).listen(0, '127.0.0.1', () => r({ s, port: s.address().port })); });
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// roda dentro da página, antes do jogo: mede bytes e atrasa o canal de dados. window.__lag = { ms, jit, loss } vale para o que ESTA página envia
function shim([gid, peer, ls]) {
  window.__gid = gid; window.__peerOpts = peer; window.__lag = null; window.__tx = { n: 0, b: 0, max: 0 }; window.__pcs = []; window.__dcs = []; window.__snd = {};
  try { for (const k in ls) if (localStorage.getItem(k) === null) localStorage.setItem(k, ls[k]); } catch (e) { }
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (d) {
    if (!__dcs.includes(this)) __dcs.push(this); const n = d.byteLength || d.size || d.length || 0; __tx.n++; __tx.b += n; __tx.max = Math.max(__tx.max, n); if (window.__cut) return;
    const L = window.__lag; if (!L) return send.call(this, d);
    let t = L.ms + Math.random() * L.jit; while (Math.random() < L.loss) t += L.ms * 2 + 60;   // canal confiável: pacote perdido chega atrasado pela retransmissão
    setTimeout(() => { try { if (this.readyState === 'open') send.call(this, d); } catch (e) { } }, t);
  };
  const ws = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { const m = window.__sigLag; if (!m) return ws.call(this, d); setTimeout(() => { try { ws.call(this, d); } catch (e) { } }, m); };   // __sigLag: servidor de salas lento
  const PC = window.RTCPeerConnection; window.RTCPeerConnection = function (...a) { const p = new PC(...a); __pcs.push(p); return p; }; window.RTCPeerConnection.prototype = PC.prototype; Object.assign(window.RTCPeerConnection, { generateCertificate: PC.generateCertificate });
  const AC = window.AudioContext; if (AC) { window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ac = this; } }; }
}

export async function bancada(dir = path.join(here, '..', 'dist', 'web')) {
  const { chromium } = playwright(), web = await serve(dir), { PeerServer } = req('peer');
  const sig = { port: await freePort(), srv: null, up() { return new Promise(r => { sig.srv = PeerServer({ port: sig.port, host: '127.0.0.1', path: '/' }, s => { sig.http = s; sig.socks = new Set(); s.on('connection', k => { sig.socks.add(k); k.on('close', () => sig.socks.delete(k)); }); r(); }); sig.srv.on('error', () => { }); }); }, drop() { for (const k of sig.socks) k.destroy(); }, down() { return new Promise(r => { sig.http.close(() => r()); sig.drop(); }); } };
  await sig.up();
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const players = [];
  async function player(gid, o = {}) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), page = await ctx.newPage(), logs = [];
    page.on('console', m => { if (m.type() === 'error') logs.push(m.text()); }); page.on('pageerror', e => logs.push('PAGEERROR ' + (e.stack || e)));
    const peer = Object.assign({ host: '127.0.0.1', port: sig.port, path: '/', secure: false, config: { iceServers: [] } }, o.peer);
    await page.addInitScript(shim, [gid, peer, Object.assign({ 'boom.ob': '1', 'boom.q': '0', 'boom.mus': '0', 'boom.nm': o.nm || gid, 'boom.ch': String(o.ch || 0) }, o.ls)]);
    if (o.init) await page.addInitScript(o.init);
    const P = { gid, ctx, page, logs, ev: (f, a) => page.evaluate(f, a), url: `http://127.0.0.1:${web.port}/`,
      load: async () => { await page.goto(P.url + (o.sub || '')); await page.waitForFunction(() => window.__boomReady || window.__boomErr, null, { timeout: 30000 }); },
      create: async () => { await page.click('#b-create'); await page.waitForFunction(() => __boom.Net.code, null, { timeout: 16000 }); return page.evaluate(() => __boom.Net.code); },
      join: async code => { if (await page.evaluate(() => document.getElementById('joinbox').classList.contains('hide'))) await page.click('#b-join'); await page.fill('#code', code); await page.click('#b-go'); },
      wait: (f, a, ms = 15000) => page.waitForFunction(f, a, { timeout: ms, polling: 30 }), toast: () => page.evaluate(() => document.getElementById('toast').textContent), close: () => ctx.close() };
    await P.load(); players.push(P); return P;
  }
  return { br, sig, player, players, close: async () => { await br.close(); web.s.close(); sig.http.close(); sig.drop(); } };
}
