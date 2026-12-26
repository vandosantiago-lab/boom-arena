// ===================== TELAS DOS MODOS: escolha, avisos, aventura, chefão, medalhas =====================
const IL = d => `<svg class="im" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// carinhas próprias: rosto liso na cor do humor, olhos e boca escuros
const CARA = (c, d, x = '') => `<svg class="cara" viewBox="0 0 32 32">${x}<circle cx="16" cy="17" r="12.500" fill="${c}"/><path d="M6 13a12 12 0 0 1 9-8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/><g fill="none" stroke="#14161c" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
const BOCA = 'M9.500 19h13c0 4-2.800 6.500-6.500 6.500S9.500 23 9.500 19z';
const CARAS = {
  oi: CARA('#ffd23d', '<path d="M11.500 13.500v2M20.500 13.500v2"/><path d="M10.500 20c2.500 3.800 8.500 3.800 11 0"/>'),
  ok: `<svg class="cara" viewBox="0 0 32 32"><path d="M6 14h5v13H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z" fill="#4fc3ff"/><path d="M12 14l5-10c2.500 0 3.500 2 3 4.500L19.500 12H26c1.800 0 3 1.600 2.600 3.300l-2 9C26.200 26 25 27 23.300 27H12z" fill="#ffd23d"/></svg>`,
  ri: CARA('#ffd23d', '<path d="M8.500 15l3-2.500 3 2.500M17.500 15l3-2.500 3 2.500"/><path d="' + BOCA + '" fill="#14161c"/><path d="M12.500 24c2-1.600 5-1.600 7 0" stroke="#ff6b6b"/>'),
  ui: CARA('#7fd4ff', '<circle cx="11.500" cy="14" r="2.600" fill="#fff"/><circle cx="20.500" cy="14" r="2.600" fill="#fff"/><path d="M11.500 14h.010M20.500 14h.010"/><ellipse cx="16" cy="22.500" rx="3" ry="3.800" fill="#14161c"/>'),
  bo: '<svg class="cara" viewBox="0 0 32 32"><circle cx="14" cy="19" r="10.500" fill="#23262f"/><path d="M8 16a7 7 0 0 1 4.500-4.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".8"/><path d="M20.500 11.500l2-2.500c1.500-1.800 3.500-1 4-3" fill="none" stroke="#c98d3a" stroke-width="2.400" stroke-linecap="round"/><path d="M27 1.500l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z" fill="#ffd23d"/></svg>',
  ma: CARA('#b36bff', '<path d="M8.500 11.500l4.500 2.500M23.500 11.500L19 14"/><path d="M11.500 16h.010M20.500 16h.010" stroke-width="3"/><path d="M9.500 20.500c3.500 3 9.500 3 13 0-1 3.500-3.500 5-6.500 5s-5.500-1.500-6.500-5z" fill="#14161c"/>', '<path d="M5 10L4 2l7 4M27 10l1-8-7 4" fill="#7a35c9"/>'),
  ha: CARA('#ffb23d', '<path d="M8.500 12.500l4 2-4 2M23.500 12.500l-4 2 4 2"/><path d="' + BOCA + '" fill="#14161c"/><path d="M12.500 24c2-1.600 5-1.600 7 0" stroke="#ff6b6b"/>', '<path d="M3 15c-2 3-2 5 0 5s2-2 0-5zM29 15c2 3 2 5 0 5s-2-2 0-5z" fill="#4fc3ff"/>'),
};
const EMOI = ['ok', 'ri', 'ui', 'bo', 'ma', 'ha'].map(k => CARAS[k]);
const MODE_TX = [
  { n: 'Clássico', s: 'O último de pé vence' },
  { n: 'Batata quente', s: 'Encoste e passe adiante' },
  { n: 'Contra o chefão', s: 'Todos juntos contra o robô' },
  { n: 'Missão', s: 'Equipe contra os bichos, 24 fases' },
];
const MINTRO = {
  m1: ['Novo modo', 'Batata quente', ['Está com a batata? <b>Encoste em alguém</b> para passar.', 'Ela explode em <b>15 segundos</b>. Quem estiver com ela sai.', 'Aqui ninguém tem bomba nem poder: é correr. O último vence.']],
  m2: ['Todos juntos', 'Contra o chefão', ['Saia das <b>casas vermelhas</b>: é ali que ele vai bater.', 'Quando o <b>peito abrir</b>, solte a bomba nas casas verdes, coladas nele.', 'Alguém caiu? <b>Encoste e espere 3 segundos</b> para levantar.']],
  m2s: ['Último desafio', 'Robô gigante', ['Saia das <b>casas vermelhas</b>: é ali que ele vai bater.', 'Quando o <b>peito abrir</b>, solte a bomba nas casas verdes, coladas nele.', 'Você tem <b>poucas vidas</b>. Paciência vale mais que pressa.']],
  a: ['Como funciona', 'Missão', ['Elimine <b>todos os bichos</b>. Vários de uma vez valem <b>combo</b>.', 'A saída está <b>embaixo de uma caixa</b>. Fogo nela <b>acorda mais bichos</b>.', 'Bichos soltam itens, e eles <b>seguem com você</b> na próxima fase.']],
};
const MONTIP = ['Vai e volta em linha reta.', 'Só anda de lado. Bateu, volta.', 'Voa por cima das caixas.', 'Se te vir na mesma linha, enrola e dispara. Bateu, fica tonto.', 'Engole a bomba e cospe em outro lugar.', 'Explode e vira duas pequenas.', 'Some, aparece e vem atrás de você.', 'Vem atrás de você.', 'Para no ar, mira e dá o bote. Saia da linha!', 'Aguenta uma explosão. Aí fica bravo e corre.', 'Cospe fogo na linha dele. Fuja das casas laranja.'];
const HEART = on => `<svg class="hrt${on ? '' : ' no'}" viewBox="0 0 24 22"><path d="M12 21C4 15 1 11 1 6.800 1 3.500 3.500 1 6.600 1 9 1 11 2.300 12 4.300 13 2.300 15 1 17.400 1 20.500 1 23 3.500 23 6.800 23 11 20 15 12 21z"/></svg>`;
const STAR = on => `<svg class="str${on ? '' : ' no'}" viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.700 7.300.800-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.800z"/></svg>`;
const mst = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, mput = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
// cartão de explicação: aparece durante a contagem, só na primeira vez de cada modo (ou de cada bicho novo)
const CORO = '<svg class="ic" viewBox="0 0 24 24"><path d="M3 7l5 4 4-7 4 7 5-4-2 12H5z"/></svg>', CADE = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>';
function introCard(cls, tag, t, body, dur) { const e = $('mintro'); e.innerHTML = `<div><small>${tag}</small><h3>${t}</h3>${body}</div>`; e.className = cls; UI.miT = dur; UI.miD = dur; }
function introShow(key, tag, t, L) { if (mst('boom.in.' + key)) return false; mput('boom.in.' + key, '1'); introCard('ls', tag, t, `<ol>${L.map(q => `<li><span>${q}</span></li>`).join('')}</ol>`, 5.2); return true; }
function introPhase() {   // chamado na contagem da 1ª rodada
  UI.fcs = null; if (V.rnd !== 1 || Game.mode === 'attract') return; let on = false, cine = false;
  if (V.mode === 1 || V.mode === 2) { const q = MINTRO[V.mode === 2 && V.lv ? 'm2s' : 'm' + V.mode]; on = introShow('m' + V.mode, ...q); }
  if (V.mode === 3) {
    const A = V.adv; if (!A) return; const F = ADV[A.w].ph[A.p], k = UI.advK = A.w * NP + A.p, on1 = Game.mode === 'solo', place = `Fase ${Adv.tag(k)}${A.h ? ' · Difícil' : ''}`; UI.popId = Math.max(0, ...(V.pops || []).map(q => q.id)); monLoad([...new Set((F.b == null ? [] : [F.b]).concat(F.l, F.w || [], F.robo ? [7] : []))]); on = introShow('adv', ...MINTRO.a); if (!on && F.robo) on = introShow('m2', ...MINTRO.m2s);
    if (!on) {   // o bicho que a pessoa ainda não conhece (ou o bichão da fase) é apresentado de perto
      const lim = m => { const x = Math.round(m.x), y = Math.round(m.y) + 1; return !inb(x, y) || V.grid[idx(x, y)] === EMPTY ? 0 : V.grid[idx(x, y)] === BLOCK ? 1 : 2; }, N0 = V.mons.filter(m => !mst('boom.in.b' + m.t)), nt = N0.length ? N0[0].t : -1, m = V.mons.find(m => m.big) || N0.filter(m => m.t === nt).sort((a, b) => lim(a) - lim(b))[0]; cine = true;
      if (m && isSim()) for (let k = -1; k < 2; k++) { const x = Math.round(m.x) + k, y = Math.round(m.y) + 1; if (inb(x, y) && V.grid[idx(x, y)] === BLOCK && !(V.door && V.door.c === idx(x, y)) && !(Sim.loot && Sim.loot.has(idx(x, y)))) V.grid[idx(x, y)] = EMPTY; }   // nada tapando o bicho na apresentação
      if (m) { mput('boom.in.b' + m.t, '1'); UI.fcs = { id: m.id, x: m.x, y: m.y, k: m.big ? 0.5 : 0.34 }; const M = MON[m.t]; introCard('cn mo', place + ' · ' + (m.big ? 'Chefe da fase' : 'Bicho novo'), m.big ? M.N : M.n, `<p>${MONTIP[m.t]}</p>${m.big ? `<p class="dr">Aguenta ${m.mh} explosões</p>` : `<p class="dr"><img src="${G.icons[M.pu]}" style="background:${PU_BG[M.pu]}" alt="">Costuma soltar ${PU_NAMES[M.pu].toLowerCase()}</p>`}`, on1 ? 2.7 : 2.3); }
      else introCard('cn', place, MAPS[V.map], F.robo ? '<p>O robô gigante está de volta</p>' : `<p>${V.mons.length + (V.wv | 0)} bichos${A.n > 1 ? ' contra ' + A.n + ' jogadores' : ' para eliminar'}</p>`, on1 ? 1.5 : 2.3);
    } else for (const t of F.l) mput('boom.in.b' + t, '1');
  }
  UI.miC = cine; if (isSim() && V.mode) Sim.phT = cine || on ? 3 + UI.miT : V.mode !== 3 && Game.mode === 'host' ? 5.4 : 3;
}
// recomeço geral da missão (dez/2026): quem tinha progresso antigo volta para a 1-1, com os bichos apresentados de novo
try { if (localStorage.getItem('boom.adv2') == null) { localStorage.removeItem('boom.adv'); localStorage.removeItem('boom.in.adv'); for (let t = 0; t < 11; t++) localStorage.removeItem('boom.in.b' + t); const o = JSON.parse(localStorage.getItem('boom.opt') || 'null'); if (o) { o.fase = 0; o.fdif = 0; localStorage.setItem('boom.opt', JSON.stringify(o)); } localStorage.setItem('boom.adv2', '{}'); } } catch (e) { }
// ---------- missão: progresso guardado neste aparelho, um para o Normal e outro para o Difícil ----------
const Adv = {
  D: [null, null], hd: 0,
  load() { let o = null; try { o = JSON.parse(localStorage.getItem('boom.adv2') || 'null'); } catch (e) { } const f = o => { o = o && typeof o === 'object' ? o : {}; const A = v => Array.isArray(v) ? v : []; return { u: clamp(o.u | 0, 0, NW * NP - 1), s: A(o.s), pw: A(o.pw), win: o.win | 0, b: A(o.b) }; }; this.D = [f(o), f(o && o.h)]; if (o && !o.e5) for (const d of this.D) d.s = d.s.map(v => [0, 1, 3, 4][v | 0] || 0);   /* antes eram 3 estrelas */ this.hd = o && o.hd && this.D[0].win ? 1 : 0; return this; },
  save() { try { localStorage.setItem('boom.adv2', JSON.stringify(Object.assign({}, this.D[0], { h: this.D[1], hd: this.hd, e5: 1 }))); } catch (e) { } },
  tag: k => ((k / NP) | 0) + 1 + '-' + (k % NP + 1),
};
for (const k of ['u', 's', 'pw', 'win', 'b']) Object.defineProperty(Adv, k, { get() { return this.D[this.hd][k]; }, set(v) { this.D[this.hd][k] = v; } });
function advOpen() { UI.pick = 0; Adv.load(); show('adv', true); advRender(); advSee(); monLoad([0, 1, 2, 8, 9, 3, 4, 5, 6, 7, 10]); UI.eat = performance.now() + 250; }
function advSee() { const b = $('adv-l').querySelector('.now'); if (b) try { b.closest('.aw').scrollIntoView({ block: 'center' }); } catch (e) { } else $('adv').querySelector('.scroll').scrollTop = 0; }
function advRender() {
  const tot = Adv.s.reduce((a, v) => a + (v | 0), 0), lk = !Adv.D[0].win; $('adv-n').innerHTML = STAR(1) + tot + '/' + NW * NP * 5;
  $('adv-h').innerHTML = `<button data-h="0" class="${Adv.hd ? '' : 'on'}">Normal</button><button data-h="1" class="${Adv.hd ? 'on' : ''}${lk ? ' lk' : ''}">${lk ? CADE : ''}Difícil</button>`;
  $('adv-l').innerHTML = ADV.map((A, w) => { const open = Adv.u >= w * NP, L = [...new Set(A.ph.flatMap(f => (f.b == null ? [] : [f.b]).concat(f.l)))].filter(t => open && mst('boom.in.b' + t)).map(t => MON[t].n); return `<div class="aw${open ? '' : ' lk'}"><s class="m${A.m}"></s><div class="aw-h"><b>${w + 1}. ${MAPS[A.m]}</b><small>${open ? (L.length ? uiLista(L.slice(0, 3)) : 'Quem mora aqui? Descubra') : 'Vença o mundo ' + w + ' para abrir'}</small></div><div class="aw-p">${A.ph.map((f, p) => { const k = w * NP + p, ok = k <= Adv.u, st = Adv.s[k] | 0; return `<button data-k="${k}" class="${ok ? '' : 'lk'}${k === Adv.u && !st ? ' now' : ''}${p === 3 ? ' boss' : ''}" ${ok ? '' : 'disabled'} aria-label="Fase ${Adv.tag(k)}"><b>${ok ? (p === 3 ? CORO : p + 1) : CADE}</b><span>${[1, 2, 3, 4, 5].map(i => STAR(st >= i)).join('')}</span></button>`; }).join('')}</div></div>`; }).join('');
  const k = Adv.u; $('b-advgo').textContent = Adv.win && Adv.s[NW * NP - 1] ? 'Jogar o chefão de novo' : k ? 'Continuar da fase ' + Adv.tag(k) : Adv.hd ? 'Começar no Difícil' : 'Começar a missão'; if (UI.pick) $('b-advgo').textContent = 'Jogar a fase ' + Adv.tag(k); show('b-advfam', !UI.pick); advSub();
}
function advSub() { $('b-adv-s').textContent = Adv.hd ? 'Difícil · fase ' + Adv.tag(Adv.u) : Adv.win ? 'Desafio Difícil liberado' : 'Fase ' + Adv.tag(Adv.u) + ' de 24 fases'; }
function advPlay(k, hd, pws) {   // sozinho começa do zero; na sala mantém todos nos seus lugares
  const w = (k / NP) | 0, p = k % NP, h = hd == null ? Adv.hd : hd ? 1 : 0; arStop(); 
  if (Game.mode !== 'host') { Game.mode = 'solo'; Game.li = 0; clearWorld(); for (const s of V.slots) { s.k = s.i ? '-' : 'h'; s.peer = null; s.tm = 0; } const s = V.slots[0]; s.nm = Game.name; s.ch = Game.ch; s.peer = Net.gid; }
  else { Game.opt.mode = 3; Game.opt.fase = k; Game.opt.fdif = h; uiOptSave(); if (Net.chan) lobbyKeep(); }
  UI.advK = k; UI.scS = -1; show('adv', false); show('advr', false); advSetup(w, p, Adv.D[h].pw[k], 3, h, pws);
}
function lobbyKeep() { for (const s of V.slots) if (s.k === 'h' && s.away && (s._awT || 0) > 10) { s.k = '-'; s.peer = null; s.nm = ''; } }   // quem saiu há tempo não segura vaga na próxima fase
function advPick() { Adv.load(); Adv.hd = Game.opt.fdif && Adv.D[0].win ? 1 : 0; UI.pick = 1; show('adv', true); advRender(); advSee(); monLoad([0, 1, 2]); UI.eat = performance.now() + 250; }
function advFam() {   // abre uma sala já na missão
  if (!Net.room) return toast('Sem conexão com as salas agora. Confira a internet.'); Game.opt.mode = 3; Game.opt.fase = Adv.u; Game.opt.fdif = Adv.hd; uiOptSave(); show('adv', false); $('b-create').click();
}
// ---------- tela de pontos: o herói dança, os pontos sobem e a nota bate atrás dele ----------
function arStop() { if (UI.arT) cancelAnimationFrame(UI.arT); UI.arT = 0; UI.arE = null; }
function arBtn() {   // botões conforme quem manda na sala
  const k = UI.advK | 0, win = V.res === 1, last = k === NW * NP - 1, gst = Game.mode === 'client', room = Game.mode !== 'solo', uh = UI.arU && !room; show('b-advn', !gst); show('b-advr', win && !gst); show('ar-w', gst);
  $('b-advn').textContent = win ? (uh ? 'Jogar no Difícil' : last ? (room ? 'Voltar para a sala' : 'Ver o mapa') : 'Próxima fase') : 'Tentar de novo'; $('b-advn').dataset.k = win ? (uh ? -2 : last ? -1 : k + 1) : k; $('b-advr').dataset.k = k; $('b-advm').textContent = gst ? 'Sair da sala' : room ? 'Sala' : 'Mapa';
}
function advEnd() {
  const A = V.adv, Q = V.ar; if (!A || !Q) { UI.arWt = 1; return; } UI.arWt = 0; if (!Adv.D[0]) Adv.load();
  const k = UI.advK = A.w * NP + A.p, w = A.w, p = A.p, win = V.res === 1, last = k === NW * NP - 1, F = ADV[w].ph[p], P = Adv.D[A.h], ok = k <= P.u && (!A.h || Adv.D[0].win), best = P.b[k] | 0, rec = win && Q.tot > best; UI.arU = win && last && !A.h && !P.win && ok; arStop(); UI.fcs = null;
  if (win && ok) { const nw = !(P.s[k] > 0), mi = myIdx(); P.s[k] = Math.max(P.s[k] | 0, Q.st); if (rec) P.b[k] = Q.tot; if (!last) { const o = P.pw[k + 1]; if (mi >= 0) { const q = pwOf(V.slots[mi]); if (o && !nw) for (const z in q) q[z] = Math.max(q[z], o[z] | 0); P.pw[k + 1] = q; } P.u = Math.max(P.u, k + 1); } else P.win = 1; for (let i = 0; i < P.s.length; i++) P.s[i] = P.s[i] | 0; Adv.save(); }
  UI.arW = win ? 1 : 0; V.mons.length = 0; V.pus.length = 0; V.bombs.length = 0; for (let y = 3; y < GH; y++) for (let x = 3; x < 10; x++) if (V.grid[idx(x, y)] === BLOCK) V.grid[idx(x, y)] = EMPTY;
  const why = A.n > 1 ? 'Todos ficaram sem vidas' : !UI.dead || UI.dead === 'Você perdeu uma vida' ? 'As vidas acabaram' : UI.dead, tip = F.robo ? 'Espere o peito dele abrir para soltar as bombas.' : ['Solte a bomba no caminho do bicho e saia de perto.', 'Junte vários bichos numa explosão só: vale combo e solta itens.', 'Não deixe o fogo pegar na porta: ela acorda mais bichos.'][k % 3];
  $('ar-tag').textContent = `Fase ${Adv.tag(k)} · ${MAPS[V.map]}${A.h ? ' · Difícil' : ''}`; $('ar-rec').className = ''; $('ar-st').innerHTML = win ? [1, 2, 3, 4, 5].map(i => STAR(false)).join('') : ''; $('ar-n').textContent = '0'; $('ar-b').textContent = ''; $('ar-tx').textContent = win ? (UI.arU ? 'Missão completa! O Difícil foi liberado.' : last ? 'Missão completa!' : '') : why + '. ' + tip; $('advr').className = win ? 'w' : 'l'; $('ar-h').textContent = win ? '' : 'Quase!';
  $('ar-pl').innerHTML = A.n > 1 ? V.slots.filter(s => s.k !== '-').sort((a, b) => (b.md.bug | 0) - (a.md.bug | 0)).map(s => `<span>${avatar(s.ch, colOf(s.i), 'sm')}${s.md.bug | 0}</span>`).join('') : ''; arBtn(); confetti(false); Au.play(win ? 'win' : 'lose');
  // roteiro: cada bônus aparece sozinho e soma; toque pula para o fim
  const L = Q.L.filter(q => win || q[0] !== 'Tempo'), T0 = 0.55, S = 0.52, tF = T0 + L.length * S, o = UI.arE = { t0: performance.now(), i: -1, end: 0 }; let sum = L.reduce((a, q) => a + q[1], 0) || 1;
  const fin = () => {
    if (o.end) return; o.end = 1; $('ar-n').textContent = nf(Q.tot); $('ar-n').classList.add('ok'); $('ar-b').textContent = ''; $('ar-b').className = ''; if (!win) return;
    Au.play('boomS'); Au.buzz(40); G.shake = 0.35; [...$('ar-st').children].forEach((e, i) => { if (i < Q.st) setTimeout(() => { if (UI.arE !== o) return; e.outerHTML = STAR(true).replace('class="str"', 'class="str in"'); Au.play('spark'); Au.buzz(15); }, 180 + i * 200); }); if (rec) setTimeout(() => { if (UI.arE === o) { $('ar-rec').textContent = best ? 'Novo recorde' : Q.st === 5 ? '5 estrelas' : 'Fase vencida'; $('ar-rec').className = 'on'; Au.play('streak'); } }, 320 + Q.st * 200); else { $('ar-rec').textContent = 'Recorde ' + nf(best); $('ar-rec').className = 'on q'; }
    if (w * 0 === 0 && (Q.st === 5 || last)) { confetti(true); $('confetti2').innerHTML = $('confetti').innerHTML; confetti(false); }
  };
  $('confetti2').innerHTML = ''; o.fin = fin; if (FX_RM.matches) return void fin();
  const step = () => {
    if (UI.arE !== o) return; const t = (performance.now() - o.t0) / 1000; if (o.end) return; if (t >= tF + 0.15) return fin(); UI.arT = requestAnimationFrame(step); const i = Math.floor((t - T0) / S); if (i < 0) return;
    let v = 0; for (let j = 0; j < Math.min(i, L.length); j++) v += L[j][1]; if (i < L.length) { v += L[i][1] * Math.min(1, ((t - T0) / S - i) * 1.25); if (i !== o.i) { o.i = i; const e = $('ar-b'); e.textContent = '+' + nf(L[i][1]) + ' ' + L[i][0]; e.className = ''; void e.offsetWidth; e.className = 'go'; Au.play('pick', 0.7); } } $('ar-n').textContent = nf(v / sum * Q.tot); if (((t * 20) | 0) !== o.tk && i < L.length) { o.tk = (t * 20) | 0; Au.play('tick', 0.35); }
  }; UI.arT = requestAnimationFrame(step);
}
function advQuit() { arStop(); goHome(); advOpen(); }
function arRoom() { arStop(); if (!isSim()) return goHome(); clearWorld(); V.ph = 'lobby'; }
// ---------- pontos subindo de onde o bicho caiu, e o combo ----------
function doorArrow() {   // porta aberta fora da vista: seta na borda da tela
  const D = V.door, e = $('darr'), me = myIdx(), on = V.mode === 3 && V.ph === 'play' && D && D.on && D.open && me >= 0 && V.slots[me].al; let sh = false; if (on) { _v.set(wx(D.x), 0.8, wz(D.y)).project(cam); const X = (_v.x * 0.5 + 0.5) * G.w, Y = (0.5 - _v.y * 0.5) * G.h, L = G.w > G.h, x = clamp(X, L ? 130 : 34, G.w - (L ? 130 : 34)), y = clamp(Y, 128, G.h - (L ? 50 : 250)); if (Math.abs(X - x) + Math.abs(Y - y) > 12) { sh = true; e.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(Y - y, X - x)}rad)`; } }
  if (sh !== UI.daS) { UI.daS = sh; show('darr', sh); }
}
function popTick(dt) {
  doorArrow();
  if (UI.arWt && V.ph === 'mend' && V.mode === 3 && V.ar) advEnd();
  if (V.mode !== 3 || (V.ph !== 'play' && V.ph !== 'count')) { if (UI.cbC) { UI.cbC = 0; show('mcb', false); } return; } const S = { c: V.cb | 0 };
  for (const q of V.pops || []) if (q.id > (UI.popId | 0)) { UI.popId = q.id; const e = document.createElement('div'); _v.set(wx(q.x), 1.1, wz(q.y)).project(cam); e.className = 'ptp' + (q.c > 1 ? ' c' : ''); e.textContent = '+' + nf(q.v); e.style.left = clamp((_v.x * 0.5 + 0.5) * G.w, 34, G.w - 34) + 'px'; e.style.top = clamp((0.5 - _v.y * 0.5) * G.h, 70, G.h - 40) + 'px'; $('pops').appendChild(e); setTimeout(() => e.remove(), 1000); }
  if (V.sc !== UI.scS) { UI.scS = V.sc; $('msc').textContent = nf(V.sc); }
  if (S.c !== UI.cbC) { const up = S.c > (UI.cbC | 0); UI.cbC = S.c; show('mcb', S.c > 1); if (S.c > 1 && up) { const e = $('mcb'); e.innerHTML = `<b>x${S.c}</b><span>${['', '', 'Combo', 'Combo', 'Demais!', 'Incrível!', 'Imparável!'][Math.min(S.c, 6)]}</span><i style="animation-duration:${COMBO_T}s"></i>`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); Au.play('spark', 0.8); } }
}
// ---------- textos de cada modo ----------
function modeDeath(v) {   // o que derrubou o jogador
  const s = V.slots[v], x = s.x, y = s.y; if (V.mode === 1) return laneHit(x, Math.round(y), V.el) ? null : 'A batata explodiu na sua mão';
  if (V.mode === 3 && Sim.lastMon === 99) { Sim.lastMon = -1; return 'O tempo acabou'; }
  let b = null, bd = 1.5; for (const m of V.mons) { const d = Math.abs(m.x - x) + Math.abs(m.y - y); if (d < bd) { bd = d; b = m; } } if (b) { const M = MON[b.t], n = b.big ? M.N : M.n; return (/a$/.test(n) ? 'A ' : 'O ') + n + ' te pegou'; }
  return V.boss ? 'O robô te acertou' : laneHit(x, Math.round(y), V.el) ? null : 'Você perdeu uma vida';
}
function modeChips(mi) {   // no topo: vidas e bichos que faltam (missão) ou quem está de pé (chefão)
  if (V.mode === 3) return `<div class="hrts">${(V.adv && V.adv.lv > 3 ? `${HEART(V.lv > 0)}<b>${V.lv}</b>` : Array.from({ length: V.adv ? V.adv.lv : 3 }, (_, i) => HEART(V.lv > i)).join(''))}</div>${V.boss ? '' : `<div class="mleft"><svg viewBox="0 0 24 24"><path d="M5 9L3 3l6 3h6l6-3-2 6c1 1.500 1.500 3 1.500 5 0 4-3.500 7-8.500 7s-8.500-3-8.500-7c0-2 .500-3.500 1.500-5z" fill="#6fe04a"/><circle cx="9" cy="13" r="2.400" fill="#fff"/><circle cx="15" cy="13" r="2.400" fill="#fff"/><circle cx="9.400" cy="13.400" r="1.200" fill="#14121f"/><circle cx="14.600" cy="13.400" r="1.200" fill="#14121f"/></svg>${V.mons.length + (V.wv | 0)}</div>`}`;
  return V.slots.map((q, i) => q.k === '-' ? '' : `<div class="pchip${q.al ? '' : ' dead dn'}${i === mi ? ' me' : ''}${q.away && q.k === 'h' ? ' off' : ''}">${avatar(q.ch, colOf(i), 'sm')}</div>`).join('') + (V.lv > 0 ? `<div class="hrts">${[1, 2, 3].map(i => HEART(V.lv >= i)).join('')}</div>` : '');
}
function UI_modeTick(dt, mi) {
  if (V.mode === 3 && V.adv) UI.advK = V.adv.w * NP + V.adv.p;
  const S = UI.sig, m = V.mode, h = $('hud'); if (S.md !== m) { S.md = m; h.classList.toggle('m1', m === 1); h.classList.toggle('m2', m === 2); h.classList.toggle('m3', m === 3); show('bbar', false); S.bb = ''; }
  if (UI.miT > 0) { UI.miT -= dt; if (UI.miC && UI.miT < 0.4) UI.fcs = null; if (UI.miT <= 0) { show('mintro', false); UI.fcs = null; UI.c = -1; } } popTick(dt); if (!m) return;
  const p = V.pot, mine = m === 1 && p && p.h === mi && mi >= 0 && V.ph === 'play'; document.body.classList.toggle('hotp', !!mine);
  if (m === 1 && V.ph === 'play' && p) { if (p.h !== UI.potH) { const was = UI.potH; UI.potH = p.h; if (p.h === mi && mi >= 0) { banner('A BATATA!', 1300, 'Encoste em alguém!', 'ks'); } else if (p.h >= 0 && was === mi && mi >= 0) toast('Passou para ' + V.slots[p.h].nm + '!', 1500); else if (p.h >= 0 && was < 0) toast(V.slots[p.h].nm + ' está com a batata. Corra!', 1800); } } else UI.potH = -1;
  // barra de vida do chefão e do bichão
  const g = V.boss ? { n: 'Robô gigante', h: V.boss.hp, m: V.boss.mh, r: V.boss.rg, o: V.boss.st === 8 } : (q => q ? { n: MON[q.t].N, h: q.hp, m: q.mh, r: 0, o: 0 } : null)(V.mons.find(q => q.big)) || (m === 3 && V.adv && V.adv.n > 1 && V.door && V.door.on && V.door.open && V.ph === 'play' ? (() => { const L = V.slots.filter(q => q.k !== '-' && !q.away && (q.ent || q.al || q.lv > 0)), e = L.filter(q => q.ent).length; return { n: 'Na porta: ' + e + ' de ' + L.length, h: e, m: Math.max(1, L.length), r: 0, o: 0, dr: 1 }; })() : null), bb = g && V.ph !== 'rend' ? g.n + '|' + g.h + '|' + g.m + '|' + g.r + '|' + (g.o ? 1 : 0) : '';
  if (bb !== S.bb) { const op = bb && g.o && !/\|1$/.test(S.bb || ''); S.bb = bb; show('bbar', !!bb); if (bb) { const e = $('bbar'); e.className = 'r' + g.r + (g.o ? ' op' : '') + (m === 3 ? ' m3' : '') + (g.dr ? ' dr' : ''); e.innerHTML = `<b>${g.o ? 'PEITO ABERTO!' : esc(g.n)}</b><i><u style="width:${Math.max(0, g.h / g.m * 100)}%"></u></i>`; } if (op) { Au.buzz(40); } }
  if (V.boss && V.ph === 'play') { if (V.boss.st === 9 && UI.bsSt !== 9) banner(V.boss.rg === 2 ? 'AGORA ELE ENLOUQUECEU!' : 'O ROBÔ FICOU BRAVO!', 1700, 'Mais rápido e com mais golpes', 'ks'); UI.bsSt = V.boss.st; }
  if (V.mode === 3 && V.ph === 'play' && V.door) {
    const D = V.door, k = (D.on ? 1 : 0) + (D.open ? 2 : 0); if ((D.sp | 0) !== (UI.dsp | 0)) { UI.dsp = D.sp | 0; if (UI.dsp) { banner('O FOGO ACORDOU MAIS!', 1300, 'Cuidado com a porta', 'ks'); Au.play('alarm', 0.6); } } if (k !== UI.drK) { UI.drK = k; if (k === 1) toast('Achou a porta! Ela só abre quando não sobrar nenhum bicho.', 3400); if (k === 2) toast('Sem bichos! Agora ache a porta escondida embaixo de uma caixa.', 3600); if (k === 3) { banner('A PORTA ABRIU!', 1700, V.adv && V.adv.n > 1 ? 'Todos precisam entrar nela' : 'Entre nela para vencer a fase', 'tp'); } if (D.open) Au.play('streak'); }
  } else if (V.ph !== 'play') UI.drK = 0;
  if (m >= 2 && V.ph === 'play' && V.t < 30 && !UI.mhur) { UI.mhur = 1; banner('CORRE!', 1300, 'Faltam 30 segundos'); Au.play('alarm'); } if (V.t > 31) UI.mhur = 0;
}
// fim de rodada nos modos em equipe: um aviso grande, sem replay
function modeRend() {
  const w = V.res === 1; UI.obEnd(); if (V.mode === 3) { show('banner', false); show('mcb', false); if (w && V.door) { UI.fcs = { x: V.door.x, y: V.door.y, k: 0.4 }; Au.play('streak'); Au.buzz([20, 30, 40]); } return; }   // na missão não tem faixa: vai direto para os pontos
  bannerSet(`<b>${w ? (V.lv ? 'VOCÊ VENCEU!' : 'VOCÊS VENCERAM!') : 'O ROBÔ VENCEU'}</b><span>${w ? 'O robô virou sucata' : V.t <= 0 ? 'O tempo acabou' : 'Todo mundo caiu'}</span>`, 5000); Au.play(w ? 'win' : 'lose');
}
function medalHtml() {
  const L = Array.isArray(V.med) ? V.med : [], h = L.map(q => { const s = V.slots[q[0]], M = MEDALS[q[1]]; if (!s || s.k === '-' || !M) return ''; return `<div class="hl med" style="--sc:${colOf(s.i)}">${avatar(s.ch, colOf(s.i))}<b>${MEDIC[q[1]] || MEDIC.near}</b><span><em>${M.t}</em><i>${esc(s.nm)}</i><u>${M.d(q[2] | 0)}</u></span></div>`; }).join('');
  return h ? '<h3>Medalhas da partida</h3><div class="hls">' + h + '</div>' : '';
}
const MEDIC = {
  car: IL('<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6.500" cy="17.500" r="2"/><circle cx="17" cy="17.500" r="2"/>'), self: IL('<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/>'), ven: IL('<path d="M5 9L3 3l6 3M19 9l2-6-6 3M4 13a8 8 0 0 0 16 0c0-4-3.500-7-8-7s-8 3-8 7zM8.500 12l2 1M15.500 12l-2 1M9 16.500c2 1.300 4 1.300 6 0"/>'), near: IL('<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>'), kl: IL('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>'), blk: IL('<path d="M14 4l6 6-3 3-6-6zM12.500 8.500L4 17l3 3 8.500-8.500"/>'), it: IL('<path d="M4 9h16v4H4zM5.500 13h13v8h-13zM12 9v12M12 9C9 3 5 5 7 8c1 1 3 1 5 1zM12 9c3-6 7-4 5-1-1 1-3 1-5 1z"/>'), first: IL('<path d="M3 19h14c3 0 4-2 4-4v-4M21 11V8M18.500 11V8"/><circle cx="10" cy="13" r="5.500"/><path d="M10 13c2 0 2-2.500 0-2.500S7 13 9 15"/>'), many: IL('<circle cx="10.500" cy="14.500" r="7"/><path d="M15.500 9.500l2-2c1-1 2.500-.500 3-2"/>'), few: IL('<circle cx="14.500" cy="4" r="2"/><path d="M7 9l4-2 4 2-2 5 3 3-1 5M13 14l-3 3-5 1M15 9l2 2h3"/>'), tour: IL('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>'), pop: IL('<path d="M12 22c4 0 7-2.500 7-6.500 0-3-2-4.500-3-7-1 1.500-1.500 2-2.500 2C14 7 12 4 9.500 2c.500 4-4.500 7-4.500 13 0 4 3 7 7 7z"/>'), pass: IL('<path d="M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9"/>'), hold: IL('<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z"/>'), soap: IL('<circle cx="9" cy="14" r="6"/><circle cx="17.500" cy="7" r="3.500"/><circle cx="19" cy="17" r="1.800"/><path d="M6 13a3 3 0 0 1 2.500-2.500"/>'), rev: IL('<path d="M12 21v-9M8 16l4-4 4 4M5 9a7 3 0 1 0 14 0A7 3 0 1 0 5 9z"/>'), dmg: IL('<path d="M20 6a5 5 0 0 1-6.500 6.500L6 20l-3-3 7.500-7.500A5 5 0 0 1 17 3l-3 3 1 3 3 1z"/>'), down: IL('<path d="M3 19V6M3 16h18v3M21 16v-3c0-2-1-3-3-3H9v6"/><circle cx="6" cy="12" r="1.500"/>'), bug: IL('<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13v1M15 13v1M2 12v4M22 12v4"/>'),
};
function modeEndTop() {
  const w = V.res === 1; $('end-top').innerHTML = '<div id="ab-pod"></div>' + `<small class="${w ? '' : 'lost'}">${w ? (V.lv ? 'Vitória!' : 'Vitória da família!') : 'Desta vez não deu'}</small><h2>${w ? 'O robô virou sucata' : 'O robô gigante venceu'}</h2><p>${w ? (V.lv ? 'Você derrotou' : 'Vocês derrotaram') + ' o chefão em ' + Math.floor(V.el / 60) + ' min e ' + Math.round(V.el % 60) + ' s.' : V.boss ? 'Faltou tirar ' + Math.ceil(V.boss.hp / V.boss.mh * 100) + '% da vida dele. Bora de novo?' : 'Bora de novo?'}</p>`;
  $('end-sub').textContent = ''; $('end-list').innerHTML = V.slots.filter(s => s.k !== '-').sort((a, b) => (b.md.dmg | 0) - (a.md.dmg | 0)).map((s, j) => `<div class="erow${s.i === myIdx() ? ' me' : ''}" style="--sc:${colOf(s.i)}"><em>${j + 1}</em>${avatar(s.ch, colOf(s.i))}<div><b>${esc(s.nm)}</b><i>${CHARS[s.ch].name}</i></div><span class="st"><strong>${s.md.dmg | 0}</strong>no robô</span><span class="st"><strong>${s.md.rev | 0}</strong>resgates</span></div>`).join('');
  $('end-rank').innerHTML = '';
}
function modeUiInit(tap) {
  { const sc = $('end').querySelector('.scroll'); sc.addEventListener('scroll', () => $('prov').classList.toggle('sc', sc.scrollTop > 40), { passive: true }); }   // rolou para ver as medalhas: os botões de risada saem da frente
  const pick = k => { if (!UI.pick) return advPlay(k); UI.pick = 0; Game.opt.fase = k; Game.opt.fdif = Adv.hd; uiOptSave(); show('adv', false); UI.sig.lobby = ''; if (Game.mode === 'solo') advPlay(k); };
  tap('b-adv', () => advOpen()); tap('b-advx', () => show('adv', false)); tap('b-advgo', () => pick(Adv.u)); tap('b-advfam', () => advFam()); $('adv-l').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; Au.init(); Au.play('click'); pick(+b.dataset.k); });
  const go = e => { const k = +e.currentTarget.dataset.k, id = e.currentTarget.id; if (Game.mode === 'host') return k < 0 ? arRoom() : advPlay(k, V.adv ? V.adv.h : 0, Sim.adv && V.res === 1 && id === 'b-advn' ? Sim.adv.nx : Sim.adv ? Sim.adv.pws : null); if (k === -2) { Adv.hd = 1; Adv.save(); advQuit(); } else if (k < 0) advQuit(); else advPlay(k); }; for (const id of ['b-advn', 'b-advr']) $(id).addEventListener('click', e => { Au.init(); Au.play('click'); go(e); }); tap('b-advm', () => { if (Game.mode === 'solo') advQuit(); else arRoom(); });
  $('mintro').addEventListener('pointerdown', () => { UI.miT = 0; UI.c = -1; UI.fcs = null; show('mintro', false); if (isSim() && Game.mode === 'solo' && V.ph === 'count') Sim.phT = Math.min(Sim.phT, 3); }); $('advr').addEventListener('pointerdown', e => { if (!e.target.closest('button') && UI.arE) UI.arE.fin(); });
  $('adv-h').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Au.play('click'); if (b.classList.contains('lk')) return toast('Vença as 24 fases do Normal para liberar o Difícil.', 2800); Adv.hd = +b.dataset.h; Adv.save(); advRender(); advSee(); });
  carInit();
  Adv.load(); advSub();
}

// ---------- início: um cartão por vez, com setas, pontos e o dedo ----------
function carInit() {
  const r = $('car'), S = [...r.children], n = S.length, D = $('car-d'); D.innerHTML = S.map((_, i) => `<i data-i="${i}"></i>`).join(''); let cur = -1;
  const at = () => clamp(Math.round(r.scrollLeft / Math.max(1, r.clientWidth)), 0, n - 1), mark = () => { const i = at(); if (i === cur) return; if (cur >= 0) Au.play('tick', 0.25); cur = i; [...D.children].forEach((e, j) => e.classList.toggle('on', j === i)); S.forEach((e, j) => { e.tabIndex = j === i ? 0 : -1; e.classList.toggle('cur', j === i); }); };
  const go = i => { i = (i + n) % n; r.scrollTo({ left: i * r.clientWidth, behavior: FX_RM.matches || Math.abs(i - at()) > 1 ? 'auto' : 'smooth' }); }; r.addEventListener('scroll', mark, { passive: true }); addEventListener('resize', () => { const i = Math.max(0, cur); setTimeout(() => { r.scrollLeft = i * r.clientWidth; }, 60); });
  for (const [id, d] of [['car-p', -1], ['car-x', 1]]) $(id).addEventListener('click', () => { Au.init(); go(at() + d); }); D.addEventListener('click', e => { if (e.target.dataset.i != null) go(+e.target.dataset.i); }); mark(); UI.carGo = go;
}
