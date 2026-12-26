// ===================== TELAS DOS MODOS: escolha, avisos, aventura, chefão, medalhas =====================
const MODE_TX = [
  { n: 'Clássico', s: 'O último de pé vence', i: '💣' },
  { n: 'Batata quente', s: 'Encoste e passe adiante', i: '🥔' },
  { n: 'Contra o chefão', s: 'Todos juntos contra o robô', i: '🤖' },
];
const MINTRO = {
  m1: ['🥔', 'Batata quente', ['Está com a batata? <b>Encoste em alguém</b> para passar.', 'Ela explode em <b>15 segundos</b>. Quem estiver com ela sai.', 'Aqui ninguém tem bomba nem poder: é correr. O último vence.']],
  m2: ['🤖', 'Contra o chefão', ['Saia das <b>casas vermelhas</b>: é ali que ele vai bater.', 'Quando o <b>peito abrir</b>, solte a bomba nas casas verdes, coladas nele.', 'Alguém caiu? <b>Encoste e espere 3 segundos</b> para levantar.']],
  m2s: ['🤖', 'Contra o chefão', ['Saia das <b>casas vermelhas</b>: é ali que ele vai bater.', 'Quando o <b>peito abrir</b>, solte a bomba nas casas verdes, coladas nele.', 'Sozinho você tem <b>3 vidas</b>.']],
  a: ['🗺️', 'Aventura', ['Elimine <b>todos os bichos</b> com as bombas. Não encoste neles.', 'A saída está <b>escondida embaixo de uma caixa</b>.', 'Os itens que você pegar continuam na próxima fase.']],
};
const MONTIP = ['Vai e volta em linha reta, bem devagar.', 'Só anda de lado. Bateu, volta.', 'Voa por cima das caixas.', 'Se te vir na mesma linha, enrola e dispara. Fica tonto quando bate.', 'Engole a bomba e cospe em outro lugar. Depois fica um tempo cheio.', 'Explode e vira duas pequenas.', 'Some e aparece, e vem atrás de você.', 'Vem atrás de você.'];
const HEART = on => `<svg class="hrt${on ? '' : ' no'}" viewBox="0 0 24 22"><path d="M12 21C4 15 1 11 1 6.800 1 3.500 3.500 1 6.600 1 9 1 11 2.300 12 4.300 13 2.300 15 1 17.400 1 20.500 1 23 3.500 23 6.800 23 11 20 15 12 21z"/></svg>`;
const STAR = on => `<svg class="str${on ? '' : ' no'}" viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.700 7.300.800-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.800z"/></svg>`;
const mst = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, mput = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
// cartão de explicação: aparece durante a contagem, só na primeira vez de cada modo (ou de cada bicho novo)
const CORO = '<svg class="ic" viewBox="0 0 24 24"><path d="M3 7l5 4 4-7 4 7 5-4-2 12H5z"/></svg>', CADE = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 10V8a6 6 0 0 1 12 0v2h1v11H5V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>';
function introShow(key, ic, t, L) { if (mst('boom.in.' + key)) return false; mput('boom.in.' + key, '1'); $('mintro').innerHTML = `<div><i>${ic}</i><h3>${t}</h3><ul>${L.map(q => `<li>${q}</li>`).join('')}</ul></div>`; show('mintro', true); UI.miT = 5.2; return true; }
function introPhase() {   // chamado na contagem da 1ª rodada
  if (V.rnd !== 1 || Game.mode === 'attract') return; let on = false;
  if (V.mode === 1 || V.mode === 2) { const q = MINTRO[V.mode === 2 && V.lv ? 'm2s' : 'm' + V.mode]; on = introShow('m' + V.mode, ...q); }
  if (V.mode === 3) { const F = ADV[Sim.adv.w].ph[Sim.adv.p]; on = introShow('adv', ...MINTRO.a); if (!on && F.robo) on = introShow('m2', ...MINTRO.m2s); if (!on) { const t = F.l.concat(F.b == null ? [] : [F.b]).find(t => !mst('boom.in.b' + t)); if (t != null) on = introShow('b' + t, '⚠️', MON[t].n, [MONTIP[t]]); } else for (const t of F.l) mput('boom.in.b' + t, '1'); }
  if (isSim() && V.mode) Sim.phT = on || (V.mode !== 3 && Game.mode === 'host') ? 5.4 : 3;
}
// ---------- aventura: progresso guardado neste aparelho ----------
const Adv = {
  load() { let o = null; try { o = JSON.parse(localStorage.getItem('boom.adv') || 'null'); } catch (e) { } o = o && typeof o === 'object' ? o : {}; this.u = clamp(o.u | 0, 0, NW * NP - 1); this.s = Array.isArray(o.s) ? o.s : []; this.pw = Array.isArray(o.pw) ? o.pw : []; this.win = o.win | 0; return this; },
  save() { try { localStorage.setItem('boom.adv', JSON.stringify({ u: this.u, s: this.s, pw: this.pw, win: this.win })); } catch (e) { } },
  tag: k => ((k / NP) | 0) + 1 + '-' + (k % NP + 1),
};
function advOpen() { Adv.load(); show('adv', true); advRender(); UI.eat = performance.now() + 250; const b = $('adv-l').querySelector('.now'); if (b) try { b.closest('.aw').scrollIntoView({ block: 'center' }); } catch (e) { } }
function advRender() {
  const tot = Adv.s.reduce((a, v) => a + (v | 0), 0); $('adv-n').innerHTML = STAR(1) + tot + '/' + NW * NP * 3;
  $('adv-l').innerHTML = ADV.map((A, w) => { const open = Adv.u >= w * NP, L = [...new Set(A.ph.flatMap(f => f.l.concat(f.b == null ? [] : [f.b])))].filter(t => open && mst('boom.in.b' + t)).map(t => MON[t].n); return `<div class="aw${open ? '' : ' lk'}"><s class="m${A.m}"></s><div class="aw-h"><b>${w + 1}. ${MAPS[A.m]}</b><small>${open ? (L.length ? uiLista(L.slice(0, 3)) : 'Quem mora aqui? Descubra') : 'Vença o mundo ' + w + ' para abrir'}</small></div><div class="aw-p">${A.ph.map((f, p) => { const k = w * NP + p, ok = k <= Adv.u, st = Adv.s[k] | 0; return `<button data-k="${k}" class="${ok ? '' : 'lk'}${k === Adv.u && !st ? ' now' : ''}${p === 3 ? ' boss' : ''}" ${ok ? '' : 'disabled'} aria-label="Fase ${Adv.tag(k)}"><b>${ok ? (p === 3 ? CORO : p + 1) : CADE}</b><span>${[1, 2, 3].map(i => STAR(st >= i)).join('')}</span></button>`; }).join('')}</div></div>`; }).join('');
  const k = Adv.u; $('b-advgo').textContent = Adv.win && Adv.s[NW * NP - 1] ? 'Jogar o chefão de novo' : k ? 'Continuar da fase ' + Adv.tag(k) : 'Começar a aventura';
}
function advPlay(k) {
  const w = (k / NP) | 0, p = k % NP; Game.mode = 'solo'; Game.li = 0; clearWorld(); for (const s of V.slots) { s.k = s.i ? '-' : 'h'; s.peer = null; s.tm = 0; } const s = V.slots[0]; s.nm = Game.name; s.ch = Game.ch; s.peer = Net.gid;
  UI.advK = k; show('adv', false); show('advr', false); advSetup(w, p, Adv.pw[k], 3);
}
function advEnd() {   // fim da fase: estrelas, poderes guardados e o próximo passo
  const k = UI.advK | 0, w = (k / NP) | 0, p = k % NP, win = V.res === 1, st = win ? 1 + (Sim.adv.died ? 0 : 1) + (V.el <= advPar(w, p) ? 1 : 0) : 0, last = k === NW * NP - 1, F = ADV[w].ph[p];
  if (win) { const nw = !(Adv.s[k] > 0); Adv.s[k] = Math.max(Adv.s[k] | 0, st); if (!last) { const q = pwOf(V.slots[0]), o = Adv.pw[k + 1]; if (!o || nw) Adv.pw[k + 1] = q; Adv.u = Math.max(Adv.u, k + 1); } else Adv.win = 1; Adv.save(); }
  const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), row = (on, t) => `<li class="${on ? 'ok' : ''}">${STAR(on)}${t}</li>`;
  $('advr-b').innerHTML = `<small>Fase ${Adv.tag(k)} · ${MAPS[V.map]}</small><h2>${win ? (last ? 'Você venceu a aventura!' : 'Fase vencida!') : 'Não foi desta vez'}</h2><div class="big">${[1, 2, 3].map(i => STAR(st >= i)).join('')}</div>` + (win ? `<ul>${row(1, F.robo ? 'Derrotou o robô gigante' : 'Eliminou todos e achou a porta')}${row(!Sim.adv.died, 'Sem perder nenhuma vida')}${row(V.el <= advPar(w, p), `Em até ${mmss(advPar(w, p))} (você levou ${mmss(V.el)})`)}</ul>` : `<p>${esc(!UI.dead || UI.dead === 'Você perdeu uma vida' ? 'As vidas acabaram' : UI.dead)}. ${F.robo ? 'Espere o peito dele abrir para soltar as bombas.' : 'Tente de novo: solte a bomba no caminho do bicho e saia de perto.'}</p>`);
  $('b-advn').textContent = win ? (last ? 'Ver o mapa' : 'Próxima fase') : 'Tentar de novo'; $('b-advn').dataset.k = win ? (last ? -1 : k + 1) : k; show('b-advr', win); $('b-advr').dataset.k = k; show('advr', true); confetti(false); if (win) { $('confetti2').innerHTML = $('confetti').innerHTML; } else $('confetti2').innerHTML = '';
}
function advQuit() { goHome(); advOpen(); }
// ---------- textos de cada modo ----------
function modeDeath(v) {   // o que derrubou o jogador
  const s = V.slots[v], x = s.x, y = s.y; if (V.mode === 1) return laneHit(x, Math.round(y), V.el) ? null : 'A batata explodiu na sua mão';
  if (V.mode === 3 && Sim.lastMon === 99) { Sim.lastMon = -1; return 'O tempo acabou'; }
  let b = null, bd = 1.5; for (const m of V.mons) { const d = Math.abs(m.x - x) + Math.abs(m.y - y); if (d < bd) { bd = d; b = m; } } if (b) { const M = MON[b.t], n = b.big ? M.N : M.n; return (/a$/.test(n) ? 'A ' : 'O ') + n + ' te pegou'; }
  return V.boss ? 'O robô te acertou' : laneHit(x, Math.round(y), V.el) ? null : 'Você perdeu uma vida';
}
function modeChips(mi) {   // no topo: vidas e bichos que faltam (aventura) ou quem está de pé (chefão)
  if (V.mode === 3) return `<div class="hrts">${[1, 2, 3].map(i => HEART(V.lv >= i)).join('')}</div>${V.boss ? '' : `<div class="mleft"><svg viewBox="0 0 24 24"><path d="M12 3c5 0 9 4 9 10v6c-1.500 1.500-3 1.500-4.500 0-1.500 1.500-3 1.500-4.500 0-1.500 1.500-3 1.500-4.500 0-1.500 1.500-3 1.500-4.500 0v-6c0-6 4-10 9-10z" fill="#63d94a"/><circle cx="9" cy="11" r="2.200" fill="#14121f"/><circle cx="15" cy="11" r="2.200" fill="#14121f"/></svg>${V.mons.length}</div>`}`;
  return V.slots.map((q, i) => q.k === '-' ? '' : `<div class="pchip${q.al ? '' : ' dead dn'}${i === mi ? ' me' : ''}${q.away && q.k === 'h' ? ' off' : ''}">${avatar(q.ch, colOf(i), 'sm')}</div>`).join('') + (V.lv > 0 ? `<div class="hrts">${[1, 2, 3].map(i => HEART(V.lv >= i)).join('')}</div>` : '');
}
function UI_modeTick(dt, mi) {
  const S = UI.sig, m = V.mode, h = $('hud'); if (S.md !== m) { S.md = m; h.classList.toggle('m1', m === 1); h.classList.toggle('m2', m === 2); h.classList.toggle('m3', m === 3); show('bbar', false); S.bb = ''; }
  if (UI.miT > 0) { UI.miT -= dt; if (UI.miT <= 0) show('mintro', false); } if (!m) return;
  const p = V.pot, mine = m === 1 && p && p.h === mi && mi >= 0 && V.ph === 'play'; document.body.classList.toggle('hotp', !!mine);
  if (m === 1 && V.ph === 'play' && p) { if (p.h !== UI.potH) { const was = UI.potH; UI.potH = p.h; if (p.h === mi && mi >= 0) { banner('A BATATA!', 1300, 'Encoste em alguém!', 'ks'); } else if (p.h >= 0 && was === mi && mi >= 0) toast('Passou para ' + V.slots[p.h].nm + '!', 1500); else if (p.h >= 0 && was < 0) toast(V.slots[p.h].nm + ' está com a batata. Corra!', 1800); } } else UI.potH = -1;
  // barra de vida do chefão e do bichão
  const g = V.boss ? { n: 'Robô gigante', h: V.boss.hp, m: V.boss.mh, r: V.boss.rg, o: V.boss.st === 8 } : (q => q ? { n: MON[q.t].N, h: q.hp, m: q.mh, r: 0, o: 0 } : null)(V.mons.find(q => q.big)), bb = g && V.ph !== 'rend' ? g.n + '|' + g.h + '|' + g.m + '|' + g.r + '|' + (g.o ? 1 : 0) : '';
  if (bb !== S.bb) { const op = bb && g.o && !/\|1$/.test(S.bb || ''); S.bb = bb; show('bbar', !!bb); if (bb) { const e = $('bbar'); e.className = 'r' + g.r + (g.o ? ' op' : ''); e.innerHTML = `<b>${g.o ? 'PEITO ABERTO!' : esc(g.n)}</b><i><u style="width:${Math.max(0, g.h / g.m * 100)}%"></u></i>`; } if (op) { Au.buzz(40); } }
  if (V.boss && V.ph === 'play') { if (V.boss.st === 9 && UI.bsSt !== 9) banner(V.boss.rg === 2 ? 'AGORA ELE ENLOUQUECEU!' : 'O ROBÔ FICOU BRAVO!', 1700, 'Mais rápido e com mais golpes', 'ks'); UI.bsSt = V.boss.st; }
  if (V.mode === 3 && V.ph === 'play' && V.door) {
    const D = V.door, k = (D.on ? 1 : 0) + (D.open ? 2 : 0); if (k !== UI.drK) { UI.drK = k; if (k === 1) toast('Achou a porta! Ela só abre quando não sobrar nenhum bicho.', 3400); if (k === 2) toast('Sem bichos! Agora ache a porta escondida embaixo de uma caixa.', 3600); if (k === 3) { banner('A PORTA ABRIU!', 1500, 'Entre nela para vencer a fase'); } if (D.open) Au.play('streak'); }
  } else if (V.ph !== 'play') UI.drK = 0;
  if (m >= 2 && V.ph === 'play' && V.t < 30 && !UI.mhur) { UI.mhur = 1; banner('CORRE!', 1300, 'Faltam 30 segundos'); Au.play('alarm'); } if (V.t > 31) UI.mhur = 0;
}
// fim de rodada nos modos em equipe: um aviso grande, sem replay
function modeRend() {
  const w = V.res === 1; bannerSet(`<b>${V.mode === 3 ? (w ? 'FASE VENCIDA!' : 'FIM DE JOGO') : w ? (V.lv ? 'VOCÊ VENCEU!' : 'VOCÊS VENCERAM!') : 'O ROBÔ VENCEU'}</b><span>${V.mode === 3 ? 'Fase ' + Adv.tag(UI.advK | 0) : w ? 'O robô virou sucata' : V.t <= 0 ? 'O tempo acabou' : 'Todo mundo caiu'}</span>`, 5000); Au.play(w ? 'win' : 'lose'); UI.obEnd();
}
function medalHtml() {
  const L = Array.isArray(V.med) ? V.med : [], h = L.map(q => { const s = V.slots[q[0]], M = MEDALS[q[1]]; if (!s || s.k === '-' || !M) return ''; return `<div class="hl med" style="--sc:${colOf(s.i)}">${avatar(s.ch, colOf(s.i))}<b>${MEDIC[q[1]] || '🏅'}</b><span><em>${M.t}</em><i>${esc(s.nm)}</i><u>${M.d(q[2] | 0)}</u></span></div>`; }).join('');
  return h ? '<h3>Medalhas da partida</h3><div class="hls">' + h + '</div>' : '';
}
const MEDIC = { car: '🚚', self: '💥', ven: '😈', near: '😅', kl: '🎯', blk: '🔨', it: '🍰', first: '🐌', many: '💣', few: '🏃', tour: '📸', pop: '🥔', pass: '📦', hold: '🤗', soap: '🧼', rev: '😇', dmg: '🔧', down: '🛌', bug: '⚙️' };
function modeEndTop() {
  const w = V.res === 1; $('end-top').innerHTML = '<div id="ab-pod"></div>' + `<small class="${w ? '' : 'lost'}">${w ? (V.lv ? 'Vitória!' : 'Vitória da família!') : 'Desta vez não deu'}</small><h2>${w ? 'O robô virou sucata' : 'O robô gigante venceu'}</h2><p>${w ? (V.lv ? 'Você derrotou' : 'Vocês derrotaram') + ' o chefão em ' + Math.floor(V.el / 60) + ' min e ' + Math.round(V.el % 60) + ' s.' : V.boss ? 'Faltou tirar ' + Math.ceil(V.boss.hp / V.boss.mh * 100) + '% da vida dele. Bora de novo?' : 'Bora de novo?'}</p>`;
  $('end-sub').textContent = ''; $('end-list').innerHTML = V.slots.filter(s => s.k !== '-').sort((a, b) => (b.md.dmg | 0) - (a.md.dmg | 0)).map((s, j) => `<div class="erow${s.i === myIdx() ? ' me' : ''}" style="--sc:${colOf(s.i)}"><em>${j + 1}</em>${avatar(s.ch, colOf(s.i))}<div><b>${esc(s.nm)}</b><i>${CHARS[s.ch].name}</i></div><span class="st"><strong>${s.md.dmg | 0}</strong>no robô</span><span class="st"><strong>${s.md.rev | 0}</strong>resgates</span></div>`).join('');
  $('end-rank').innerHTML = '';
}
function modeUiInit(tap) {
  { const sc = $('end').querySelector('.scroll'); sc.addEventListener('scroll', () => $('prov').classList.toggle('sc', sc.scrollTop > 40), { passive: true }); }   // rolou para ver as medalhas: os botões de risada saem da frente
  tap('b-adv', () => advOpen()); tap('b-advx', () => show('adv', false)); tap('b-advgo', () => advPlay(Adv.u)); $('adv-l').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; Au.init(); Au.play('click'); advPlay(+b.dataset.k); });
  const go = e => { const k = +e.currentTarget.dataset.k; if (k < 0) advQuit(); else advPlay(k); }; for (const id of ['b-advn', 'b-advr']) $(id).addEventListener('click', e => { Au.init(); Au.play('click'); go(e); }); tap('b-advm', () => advQuit());
  $('mintro').addEventListener('pointerdown', () => { UI.miT = 0; show('mintro', false); });
  $('b-adv-s').textContent = (() => { Adv.load(); return 'Fase ' + Adv.tag(Adv.u); })();
}
