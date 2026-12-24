# falas online: anfitriao e convidado mostram a mesma fala.  e sem caminho livre: recusa com aviso, sem gastar; depois abre o caminho e ela sai. python3 test/falas_online2.py 16.667   (precisa de node test/peersrv.cjs rodando)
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
    LOG="""(()=>{const F=window.__boom.Fala;window.L=[];const o=F.snd.bind(F);F.snd=(id,d)=>{const r=o(id,d);window.L.push(id+':'+(r?1:0)+':'+window.__boom.V.ph);return r;};})()"""
    for q in (A,B): q.bring_to_front(); q.mouse.click(150,250); q.evaluate("window.__boom.Au.init()"); q.evaluate(LOG); time.sleep(.3)
    print('sementes', A.evaluate("window.__boom.Fala.seed"), B.evaluate("window.__boom.Fala.seed"), 'audio', A.evaluate("window.__boom.Au.ctx.state"), B.evaluate("window.__boom.Au.ctx.state"))
    vs=A.evaluate("g=>window.__boom.V.slots.filter(s=>s.al&&s.i&&s.i!==g).map(s=>s.i)", gi)
    for q in (A,B): q.evaluate("v=>{const F=window.__boom.Fala;let k=0;while(F.luck(v,50)>=70)F.seed=k++;}", vs[0])
    A.evaluate("a=>window.__boom.kill(window.__boom.V.slots[a[0]],a[1])", [vs[0],gi]); pump(8,.2); B.bring_to_front(); print('convidado ve a risada', B.evaluate("!document.getElementById('bt-ri').classList.contains('hide')")); B.evaluate("window.__boom.Fala.busy=0"); B.click('#bt-ri', force=True); pump(6,.2)
    A.evaluate("g=>{window.__boom.V.slots[g].w=window.__boom.V.wn-1}", gi)
    for v in vs[1:]+[0]: A.evaluate("a=>window.__boom.kill(window.__boom.V.slots[a[0]],a[1])", [v,gi])
    until(A,"window.__boom.V.ph==='rend'",30); B.bring_to_front(); until(B,"window.__boom.V.ph==='rend'",10); time.sleep(.6); print('vencedor convidado', B.evaluate("!document.getElementById('prov').classList.contains('hide')"), 'anfitriao', A.evaluate("!document.getElementById('prov').classList.contains('hide')"))
    for q in (A,B): q.evaluate("L.length=0")
    B.bring_to_front(); B.evaluate("window.__boom.Fala.busy=0"); B.click('#pv-ri',force=True); pump(6,.25); print('replay/danca', A.evaluate("L.join(' ')"), '|', B.evaluate("L.join(' ')"))
    until(A,"window.__boom.V.ph==='mend'",40); pump(6,.25)
    for q in (A,B): q.evaluate("L.length=0")
    print('podio: botoes convidado/anfitriao escondidos', [q.evaluate("document.getElementById('prov').classList.contains('hide')") for q in (B,A)], A.evaluate("L.join(' ')"), '|', B.evaluate("L.join(' ')"))
    for q,n in ((A,'anfitriao'),(B,'convidado')): print(n, q.evaluate("L.join(' ')"), q.evaluate("window.__boomErr||null"))
    b.close()
