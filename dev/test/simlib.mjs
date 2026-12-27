// Carrega 01-core.js + 02-sim.js (e o localUpdate do jogador, de 05-ui.js) sem tela, com sorteio por semente.
// BOOM_SRC=<pasta> aponta para outra cópia das fontes (para comparar antes/depois).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const dir = process.env.BOOM_SRC || path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const fnSrc = (src, name) => { const a = src.indexOf('function ' + name + '('), b = src.indexOf('\n}', a); if (a < 0 || b < 0) throw new Error('função não achada: ' + name); return src.slice(a, b + 2); };
const ui = rd('05-ui.js');
const code = `const document={getElementById(){return null}};
` + rd('01-core.js') + '\n' + rd('02-sim.js') + '\n' + (fs.existsSync(path.join(dir, '02b-modos.js')) ? rd('02b-modos.js') : '') + `
const performance={now:()=>Sim.time*1000+1e6};
const Game={li:0,mode:'solo',me:{},dashLock:0,kickT:0},Net={frozen:false,myI:0,q:[]},In={x:0,y:0,jon:true,keys:{},bomb:false,abil:false},Au={play(){},buzz(){}},toast=()=>{},UI={nope(id,m){LOG.nope=m;},obDid(){}};
const isSim=()=>true,myIdx=()=>V.slots[0].k==='h'?0:-1,rpos=i=>V.slots[i];
${fnSrc(ui, 'request')}
${ui.slice(ui.indexOf('const BUF_MS'), ui.indexOf('function localUpdate('))}
${fnSrc(ui, 'localUpdate')}
${fnSrc(ui, 'deathWhy')}
const LOG={boom:new Map(),eaten:new Set(),deaths:[],abil:{},bombAt:new Map(),on:false};
{ const ex=explode; explode=b=>{LOG.boom.set(b.id,{o:b.o,type:b.type,t:V.el});LOG.cause=b;return ex(b);};
  const ks=killSlot; killSlot=(s,by)=>{const c=idx(clamp(Math.round(s.x),0,GW-1),clamp(Math.round(s.y),0,GH-1));LOG.deaths.push({v:s.i,by:by==null?-1:by,t:V.el,ch:s.ch,how:V.grid[c]===SOLID?'bloco':Sim.flameGrid[c]?'fogo':'espinho',bt:V.grid[c]!==SOLID&&Sim.flameGrid[c]?(V.flames.filter(f=>(!f.ice||f.ice===2)&&f.cells.some(q=>idx(q[0],q[1])===c)).map(f=>f.ice===2?'raio':f.bt|0).pop()):-1});return ks(s,by);};
  const ra=reqAbility; reqAbility=(i,type,...a)=>{const had=V.slots[i].sw,nb=V.bombs.slice(),r=ra(i,type,...a);if(r&&type==='a'){const k=CHARS[V.slots[i].ch].name;LOG.abil[k]=(LOG.abil[k]|0)+1;if(!had&&V.slots[i].sw)for(const b of nb)if(!V.bombs.includes(b))LOG.eaten.add(b.id);}return r;}; }
return {V,Sim,LOG,CHARS,NCH,GW,GH,N,NMAP,MAPS,EMPTY,PILLAR,BLOCK,SOLID,BURN,SHRINK_AT,FUSE,DX,DY,SPIRAL,SPAWNS,PU_NAMES,idx,clamp,teamOf,mapTiles,blastCells,hookTarget,blinkTarget,stepMove,updateMover,dangerMap,bfs,nearestSafe,
 simSetupMatch,simStartRound,simTick,simTogglePause,reqBomb,reqAbility,reqRevenge,mkBomb,explode,applyPU,killSlot,slipSlot,botPlan,botUpdate,burnBlock,localUpdate,In,Game,bombAtCell,abilWhy,bombWhy,henDist,henStart,fireCells,deathWhy,perimStart,perimMove,punchBomb,simLeave:typeof simLeave==='function'?simLeave:null,...(typeof advSetup==='function'?{potHand:typeof potHand==='function'?potHand:null,advSetup,advScore,ADV,MON,medals,MEDALS,mkMon,monFree,monHit,bossBlast,standUp,hurtSlot,pwOf,cellOf,advTime,rollPU,foesOf}:{})};
`;
const make = new Function('Math', code);
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function load(seed = 1) {
  const M = {}; for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
  let r = rng(seed); M.random = () => r();
  const S = make(M); S.seed = s => { r = rng(s); }; S.rnd = () => r(); return S;
}
export const DT = 1 / (+process.env.BOOM_HZ || 60);   // BOOM_HZ=30|60|120: passo da simulação
// partida com bots: chs = herói de cada vaga, tms = time de cada vaga
export function setup(S, o) {
  const { V } = S;
  for (const s of V.slots) { const on = s.i < o.chs.length; s.k = on ? (o.human && s.i === 0 ? 'h' : 'b') : '-'; s.peer = null; s.ch = on ? o.chs[s.i] : 0; s.nm = on ? 'B' + s.i : ''; s.tm = o.tms ? o.tms[s.i] : s.i & 1; }
  S.simSetupMatch(o.map ?? -1, o.diff ?? 1, o.time, o.wins, o.shuf, !!o.tms, !!o.rev, o.mode | 0, o.soft | 0);
}
