# Confere, quadro a quadro, se as casas com fogo desenhadas sao exatamente as que matam; mede particulas e tempo de CPU em cadeias grandes
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from efx import *
JS = """()=>{ const B=window.__boom,V=B.V,G=B.G,S=B.Sim,D=G.dbg; const r={frames:0,fire:0,extra:0,missing:0,minTh:9,maxP:0,maxQN:0,maxQA:0,maxFL:0,ms:0,msMax:0,warnFire:0,kinds:{}}; let bad=[];
 for(let c=0;c<143;c++) if(!((c%13)&1&&((c/13)|0)&1)&&V.grid[c]!==1) V.grid[c]=Math.random()<0.35?2:0; F.inv(1);
 for(let k=0;k<700;k++){ if(k%12===0){ const x=(Math.random()*7|0)*2,y=(Math.random()*11|0),t=[0,0,1,3,4,5,6,9][Math.random()*8|0]; if(V.grid[y*13+x]===0&&!V.bombs.some(b=>b.x===x&&b.y===y)) F.bomb(x,y,t===9?0:t,0.4+Math.random()*1.5,t===5?20:1+(Math.random()*5|0)); }
  if(k%90===0){ const i=k/90%3, sl=V.slots[1]; F.hero(1,[12,19,13][i]); sl.x=6;sl.y=(i*2+2);sl.d=3;sl._cdT=0;sl.cd=0; if(V.grid[sl.y*13+7]!==0) V.grid[sl.y*13+7]=0; V._r=B.Sim; }
  for(const s of V.slots){s._invT=S.time+9;s.al=1} V.ph='play'; V.t=100; V.el=1; if(k%50===0) for(let c=0;c<143;c++) if(V.grid[c]===0&&Math.random()<0.1&&!((c%13)&1&&((c/13)|0)&1)&&!V.bombs.some(b=>Math.round(b.x)===c%13&&Math.round(b.y)===(c/13|0))) V.grid[c]=2;
  window.__step(16.667);
  const draw=new Uint8Array(143),n=D.FL.g.instanceCount; for(let i=0;i<n;i++){ const x=Math.round(D.FL.A.array[i*4]+6),y=Math.round(D.FL.A.array[i*4+1]+5); draw[y*13+x]=1; r.minTh=Math.min(r.minTh,D.FL.A.array[i*4+3]); }
  r.frames++; for(let c=0;c<143;c++){ const L=V.flames.some(f=>(!f.ice||f.ice===2)&&f.cells.some(q=>q[0]+q[1]*13===c)); if(L)r.fire++; if(draw[c]&&!L)r.extra++; if(L&&!draw[c])r.missing++; if(L!==!!S.flameGrid[c]) r.warnFire++; }
  for(const f of V.flames) r.kinds[(f.ice|0)+':'+(f.bt|0)]=1;
  r.maxP=Math.max(r.maxP,D.P.n); r.maxQN=Math.max(r.maxQN,D.qn); r.maxQA=Math.max(r.maxQA,D.qa); r.maxFL=Math.max(r.maxFL,D.fl); }
 r.minTh=+r.minTh.toFixed(2); r.err=window.__boomErr||null; return r; }"""
CH = """(n)=>{ F.clear(); F.inv(1); F.me(6,10,0); window.__step(16.667); const G=window.__boom.G,D=G.dbg; const L=[]; for(let y=0;y<11;y++)for(let x=0;x<13;x++) if(!(x&1&&y&1)) L.push([x,y]); for(let i=0;i<n;i++){ const q=L[(i*7)%L.length]; F.bomb(q[0],q[1],0,0.1+i*0.02,7); } let p=0,cpu=0,mx=0,calls=0,tri=0; G.prof[0]=G.prof[1]=0; for(let k=0;k<70;k++){ const a=G.prof[1]; window.__step(16.667); const d=G.prof[1]-a; cpu+=d; mx=Math.max(mx,d); p=Math.max(p,D.P.n); calls=Math.max(calls,G.ri.render.calls); tri=Math.max(tri,G.ri.render.triangles);} return {n,p,cpuMedia:+(cpu/70).toFixed(2),cpuMax:+mx.toFixed(1),calls,tri}; }"""
with sync_playwright() as p:
    b = launch(p); logs=[]; q=int(sys.argv[1]) if len(sys.argv)>1 else 1; pg = start(b, 0, q, 300, 500, 1, logs=logs)
    print(pg.evaluate("F.clear()")); print(pg.evaluate(CH, 1)); print(pg.evaluate(CH, 12)); print(pg.evaluate(CH, 30)); print(pg.evaluate("("+JS+")()"));
    for hk,blk in ((12,'[[7,4]]'),(19,'[[5,4]]'),(18,''),(15,''),(16,'')):
        print('poder', hk, pg.evaluate('''([hk,blk])=>{ F.clear(blk); F.hero(0,hk); F.me(3,4,3); F.inv(1); const B=window.__boom,V=B.V,D=B.G.dbg; if(hk===16)F.bomb(4,4,0,2,2); let ex=0,mi=0,fi=0,snd={}; const P=D.Au||B.G.Au, op=P.play; P.play=function(n,v){snd[n]=(snd[n]|0)+1;return op.call(P,n,v)}; for(let k=0;k<290;k++){ if(k===3||(hk===16&&k===60)) F.key('KeyE'); V.el=1; window.__step(16.667); const n=D.FL.g.instanceCount,dr=new Set(); for(let i=0;i<n;i++) dr.add(Math.round(D.FL.A.array[i*4]+6)+13*Math.round(D.FL.A.array[i*4+1]+5)); for(let c=0;c<143;c++){ const L=!!B.Sim.flameGrid[c]; if(L)fi++; if(dr.has(c)&&!L)ex++; if(L&&!dr.has(c))mi++; } } P.play=op; return JSON.stringify({casasQuadros:fi,sobra:ex,falta:mi,snd,err:window.__boomErr||null}); }''', [hk, eval(blk) if blk else None]))
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
