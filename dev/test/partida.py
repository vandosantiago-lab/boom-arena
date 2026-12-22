# Partida real com bots em tempo natural: procura erros, conta sons e particulas (rodada inteira com replay e fim)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from efx import *
with sync_playwright() as p:
    b = launch(p); logs=[]
    for m in (3,):
        pg = start(b, m, 0, 300, 500, 1, logs=logs)
        print(m, pg.evaluate("""()=>{ const B=window.__boom,V=B.V,G=B.G,P=G.Au,op=P.play,snd={}; P.play=function(n,v){snd[n]=(snd[n]|0)+1;return op.call(P,n,v)}; const r={P:0,qN:0,qA:0,phs:{}}; for(const s of V.slots){s._invT=0;} for(let k=0;k<2400;k++){ if(k===700)V.t=61; window.__step(16.667); r.phs[V.ph]=1; if(G.replay) r.replay=1; const D=G.dbg; r.P=Math.max(r.P,D.P.n); r.qN=Math.max(r.qN,D.qn); r.qA=Math.max(r.qA,D.qa); if(window.__boomErr) break; } P.play=op; return JSON.stringify([r,snd,window.__boomErr||null,V.rnd]); }""")); pg.close()
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
