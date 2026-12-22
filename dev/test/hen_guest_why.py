# Convidado com a galinha e sem caminho livre: recusa com aviso, sem gastar; depois abre o caminho e ela sai. python3 test/hen_guest_why.py 16.667   (precisa de node test/peersrv.cjs rodando)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
FMS = float(sys.argv[1]); T0 = time.time()
RAF = """(()=>{ const raf=window.requestAnimationFrame.bind(window); let vt=null; window.__henLog=[]; window.__FMS=0; window.__nf=0;
 window.requestAnimationFrame=cb=>raf(now=>{ const F=window.__FMS; if(F>0){ vt=vt==null?now:vt+F; } else vt=now; window.__nf++; cb(vt);
   try{ const B=window.__boom; if(B&&B.V.ph==='play'){ for(const b of B.V.bombs) if(b.hen||b.type===9){ const o=B.G.bombs.get(b.id); window.__henLog.push([+B.Sim.time.toFixed(3),b.id,+b.x.toFixed(3),+b.y.toFixed(3),o?+o.x.toFixed(2):null,o?+o.y.toFixed(2):null,+b.fuse.toFixed(2),window.__nf]); } } }catch(e){} }); })()"""
def tr(log, col=(2,3), step=6):
    out=[]; 
    for i,r in enumerate(log):
        if i % step == 0 or i == len(log)-1: out.append((r[col[0]], r[col[1]]))
    return out
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': 300, 'height': 500}, device_scale_factor=1, has_touch=True, is_mobile=True); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};"); ctx.add_init_script(RAF)
    A = newpage(ctx, False, logs); A.goto('http://localhost:8123/web'); A.wait_for_function('window.__boomReady', timeout=60000)
    B = newpage(ctx, False, logs); B.goto('http://localhost:8123/web'); B.wait_for_function('window.__boomReady', timeout=60000)
    time.sleep(1.5)
    A.bring_to_front(); A.fill('#nm', 'Host'); A.click('#b-create'); time.sleep(1.5)
    code = A.evaluate('window.__boom.Net.code'); print('code', code)
    B.bring_to_front(); B.fill('#nm', 'Guest'); B.evaluate('window.__boom.UI.pickChar(11)'); B.click('#b-join'); B.fill('#code', code.lower()); B.click('#b-go'); B.wait_for_function("window.__boom.Game.mode==='client'", timeout=60000); time.sleep(1.0)
    def pump(n=4, d=0.3):
        for i in range(n):
            (A if i % 2 == 0 else B).bring_to_front(); time.sleep(d)
    def until(pg, cond, t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            if pg.evaluate(cond): return True
            pump(2, 0.2)
        print('TIMEOUT', cond); return False
    B.bring_to_front(); B.click('#b-ready'); pump(4)
    A.evaluate("Object.assign(window.__boom.Game.opt,{map:7,bots:0}); window.__boom.UI.sig.lobby=''"); until(A, "!document.getElementById('b-start').disabled", 20)
    A.bring_to_front(); A.click('#b-start'); time.sleep(0.8); A.evaluate("window.__boom.Sim.phT=0.01"); until(A, "window.__boom.V.ph==='play'"); until(B, "window.__boom.V.ph==='play'")
    print('host slots', A.evaluate("JSON.stringify(window.__boom.V.slots.filter(s=>s.k!=='-').map(s=>[s.i,s.k,s.nm,s.ch,s.x,s.y]))"), 'guest myI', B.evaluate("window.__boom.Net.myI"), 'map', A.evaluate("window.__boom.V.map"))
    G = A.evaluate("Array.from(window.__boom.V.grid)")
    for y in range(11): print(''.join(str(G[y*13+x]) for x in range(13)))
    A.evaluate("window.__FMS=%f" % FMS)
    gi = B.evaluate("window.__boom.Net.myI")
    A.evaluate("(()=>{const b=window.__boom,V=b.V; V.bombs.length=0; const g=V.slots[%d]; g._cdT=0; for(const s of V.slots) s._invT=b.Sim.time+999; for(let i=0;i<143;i++) if(V.grid[i]===2) V.grid[i]=0; const x=Math.round(g.x),y=Math.round(g.y); window.__w=[]; for(const [dx,dy] of [[2,0],[-2,0],[0,2],[0,-2]]){const X=x+dx,Y=y+dy; if(X>=0&&Y>=0&&X<13&&Y<11){V.grid[Y*13+X]=2; window.__w.push(Y*13+X);}} })()" % gi); pump(6, 0.3)
    B.bring_to_front(); B.keyboard.press('KeyE'); time.sleep(0.5); why = B.evaluate("document.getElementById('toast').textContent"); pump(3, 0.3)
    r = A.evaluate("[window.__boom.V.slots[%d].cd, window.__henLog.length]" % gi); print('PASS' if r == [0, 0] and 'caminho' in why else 'FAIL', 'sem caminho:', r, why)
    d = A.evaluate("(()=>{const b=window.__boom; return b.V.slots[%d]._cdT-b.Sim.time})()" % gi); print('recarga no anfitriao', d)
    A.evaluate("window.__w.forEach(c=>window.__boom.V.grid[c]=0)"); pump(6, 0.3); B.bring_to_front(); B.keyboard.press('KeyE'); time.sleep(0.4); pump(4, 0.3)
    n = A.evaluate("window.__henLog.length"); print('PASS' if n else 'FAIL', 'com caminho: quadros da galinha', n)
    print([l for l in logs if 'PAGEERROR' in l][:3]); b.close()
