# falas online: anfitriao e convidado mostram a mesma fala.  e sem caminho livre: recusa com aviso, sem gastar; depois abre o caminho e ela sai. python3 test/hen_guest_why.py 16.667   (precisa de node test/peersrv.cjs rodando)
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
    B.bring_to_front(); B.fill('#nm', 'Guest'); B.evaluate('window.__boom.UI.pickChar(3)'); B.click('#b-join'); B.fill('#code', code.lower()); B.click('#b-go'); B.wait_for_function("window.__boom.Game.mode==='client'", timeout=60000); time.sleep(1.0)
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
    pg=A; A.bring_to_front(); A.evaluate("window.__boom.Game.opt.map=1"); A.click('#b-start'); until(A,"window.__boom.V.ph==='count'"); A.evaluate("window.__boom.Sim.phT=0.01"); until(A,"window.__boom.V.ph==='play'"); pump(4)
    A.evaluate("(()=>{for(const s of window.__boom.V.slots){s._invT=window.__boom.Sim.time+999;if(s.bot){s.bot.t=999;s.bot.path=[]}}})()"); gi=B.evaluate("window.__boom.Net.myI")
    A.evaluate("g=>{const b=window.__boom,V=b.V;for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;const s=V.slots[g];s.ch=9;V.el=0.5;const o=V.slots.find(q=>q.al&&q.i!==g);o.x=s.x<6?s.x+2:s.x-2;o.y=s.y<5?s.y+2:s.y-2;b.Game.me.x=o.x;b.Game.me.y=o.y;}", gi); pump(4)
    B.bring_to_front(); print('heroi no convidado', B.evaluate("window.__boom.V.slots[window.__boom.Net.myI].ch")); time.sleep(.4); B.evaluate("(()=>{const m=window.__boom.Game.me;m.d=m.y<5?0:2})()"); B.keyboard.press('KeyE')
    for k in range(14):
        pump(2,0.15)
        if k in (0,1,3,6,12):
            for q,n in ((A,'A'),(B,'B')): print(k,n, q.evaluate("(()=>{const b=window.__boom,V=b.V,F=b.Fala;return JSON.stringify([V.ph,V.rnd,F.rn,V.slots.filter(s=>s.al).map(s=>[s.i,s.ch,+s.x.toFixed(1),+s.y.toFixed(1),+s.cd.toFixed(1),F.cdP[s.i]]),F.miss,F.seen,V.flames.length])})()"))
    print('falas vistas  anfitriao', A.evaluate("window.__boom.Fala.seen"), ' convidado', B.evaluate("window.__boom.Fala.seen"), 'buf', B.evaluate("[Object.keys(window.__boom.Fala.buf),Object.keys(window.__boom.Fala.raw)]"), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
