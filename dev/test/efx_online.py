# Efeitos vistos por um CONVIDADO (relogio natural): python3 test/efx_online.py  (precisa de node test/peersrv.cjs em 9000)
import sys, os, re; sys.path.insert(0, os.path.dirname(__file__))
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hen_online.py'), encoding='utf-8').read(); i = s.index("    for (me, d, opp, label) in"); s = s[:i].replace("float(sys.argv[1])", "0.0")
s += """
    B.bring_to_front(); B.evaluate('''(()=>{ const g=window.__boom.G,V=window.__boom.V; window.__sn={}; window.__fx={fl:0,part:0,frames:0}; g.Au.init(); const op=g.Au.play; g.Au.play=function(n,v){window.__sn[n]=(window.__sn[n]|0)+1; return op.call(g.Au,n,v)}; const f=()=>{ requestAnimationFrame(f); const x=window.__fx; x.frames++; x.fl=Math.max(x.fl,g.dbg.fl); x.part=Math.max(x.part,g.dbg.P.n); if(!V.flames.length&&g.dbg.fl) x.sobra=(x.sobra|0)+1; }; f(); })()''')
    A.evaluate('''(()=>{ const b=window.__boom,V=b.V,S=b.Sim; for(const s of V.slots) s._invT=S.time+999; for(let k=0;k<6;k++) V.bombs.push({id:S.nextId++,x:4+k,y:4,o:0,fuse:4+k*0.2,range:3,pierce:0,type:[0,1,3,5,6,0][k],sl:-1,slSpd:0,fly:null}); })()''')
    for k in range(40): (A if k%2 else B).bring_to_front(); time.sleep(0.25)
    B.bring_to_front(); print('convidado', B.evaluate('JSON.stringify([window.__fx,window.__sn,window.__boom.G.Au.ctx&&window.__boom.G.Au.ctx.state,window.__boom.G.Mu.playing,window.__boom.G.Mu.map,window.__boomErr||null])')); print('anfitriao', A.evaluate('window.__boomErr||null')); print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
"""
exec(compile(s, 'efx_online', 'exec'))
