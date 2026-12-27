# passada da batata entre dois convidados, com atraso de rede: python3 test/batata_online.py  (precisa de node test/peersrv.cjs)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
OK = True
def ck(n, v, x=''):
    global OK; OK = OK and bool(v); print(('ok    ' if v else 'FALHA ') + n, x, flush=True)
def until(q, cond, t=40):
    t0 = time.time()
    while time.time() - t0 < t:
        if q.evaluate(cond): return round(time.time() - t0, 1)
        time.sleep(.1)
    return None
with sync_playwright() as p:
    b = launch(p); logs = []
    def mk(gid, nm):
        c = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1, has_touch=True, is_mobile=True); route(c)
        c.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','%s');localStorage.getItem('boom.gid')||localStorage.setItem('boom.gid','%s')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};" % (nm, gid))
        q = newpage(c, False, logs); q.goto('http://localhost:8123/web'); q.wait_for_function('window.__boomReady', timeout=90000); return q
    A, B, C = mk('hosthost', 'Vando'), mk('guest1aaa', 'Ana'), mk('guest2bbb', 'Bia'); time.sleep(1); shot = lambda q, n: q.screenshot(path=os.path.join(ROOT, 'test/shots/on_' + n + '.png'))
    A.evaluate("document.getElementById('b-create').click()"); until(A, "window.__boom.Game.mode==='host'"); code = A.evaluate('window.__boom.Net.code')
    for q in (B, C): q.evaluate("c=>{document.getElementById('code').value=c;document.getElementById('b-go').disabled=false;document.getElementById('b-go').click()}", code); until(q, "window.__boom.Game.mode==='client'"); time.sleep(.5)
    A.evaluate("()=>{const g=window.__boom.Game.opt;g.map=1;g.size=3;g.bots=0;g.wins=1;g.mode=1;g.pot=45}"); time.sleep(.6)
    until(A, "window.__boom.V.slots[1].k==='h'&&window.__boom.V.slots[2].k==='h'")
    for q in (B, C): q.evaluate("document.getElementById('b-ready').click()")
    until(A, "window.__boom.V.slots[1].rd&&window.__boom.V.slots[2].rd"); time.sleep(1); A.evaluate("document.getElementById('b-start').click()"); until(B, "window.__boom.V.ph==='count'"); A.evaluate("window.__boom.Sim.phT=0.01"); until(B, "window.__boom.V.ph==='play'"); until(C, "window.__boom.V.ph==='play'"); print('modo', A.evaluate("[window.__boom.V.mode,window.__boom.V.ph,window.__boom.Game.opt.mode,window.__boom.V.slots.map(s=>s.k)]")); until(A, "!!window.__boom.V.pot", 10)
    A.evaluate("()=>{const V=window.__boom.V;V.nl=1;for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;V.slots[0].x=0;V.slots[0].y=0;V.pot.h=1;V.pot.n=0;V.pot.t=44;V.pot.lock=0;V.pot.imm=0}")
    # atraso: os pacotes do anfitriao chegam 180 ms depois
    for q in (B, C): q.evaluate("()=>{const c=window.__boom.Net.chan;const t=c.take&&c.take.bind(c);if(t){const Q=[];c.take=()=>{const n=performance.now();for(const g of t())Q.push([n+180,g]);const o=[];while(Q.length&&Q[0][0]<=n)o.push(Q.shift()[1]);return o}}}")
    REC = "()=>{const b=window.__boom;window.R=[];let h=-9;const f=()=>{const v=b.V.pot?b.V.pot.h:-1;if(v!==h){R.push([Math.round(performance.now()),v]);h=v}requestAnimationFrame(f)};f()}"
    for q in (A, B, C): q.evaluate(REC)
    until(B, "window.__boom.V.pot.h===1&&document.getElementById('hotv').className==='on'"); time.sleep(1)
    # Ana (12,10?) anda ate a Bia; mede o instante do encostar na tela da Ana
    print('lugares', A.evaluate("window.__boom.V.slots.slice(0,3).map(s=>[s.x,s.y])"))
    A.evaluate("()=>{const b=window.__boom,s=b.V.slots[2]}"); C.evaluate("()=>{const m=window.__boom.Game.me;const o=window.__boom.V.slots[1];m.x=Math.max(0,o.x-6);m.y=o.y}"); time.sleep(1.2)
    B.evaluate("()=>{const b=window.__boom;window.K=0;const f=()=>{const c=b.G.chars[2],m=b.Game.me,d=Math.abs(c.x-m.x)+Math.abs(c.y-m.y);if(!K&&d<1.02)K=performance.now();requestAnimationFrame(f)};f();const o=b.G.chars[2],m=b.Game.me;b.In.keys[o.x<m.x?'ArrowLeft':'ArrowRight']=true}")
    ck('passou', until(B, "window.__boom.V.pot.h===2", 12) is not None); B.evaluate("window.__boom.In.keys={}"); k = B.evaluate("Math.round(K)"); r = B.evaluate("R"); ck('na tela de quem passa e na hora', k and abs(r[-1][0] - k) < 120, (k, r)); time.sleep(.9); shot(B, 'bat_passou')
    ck('anfitriao e Bia receberam', A.evaluate("window.__boom.V.pot.h") == 2 and C.evaluate("window.__boom.V.pot.h") == 2); time.sleep(.4)
    r = [q.evaluate("R.map(v=>v[1])") for q in (A, B, C)]; print(r); ck('sem ir e voltar', all(v.count(1) == 1 for v in r) and all(v[-1] == 2 for v in r) or r[0][-1] == 1, r)
    time.sleep(1.6); r = [q.evaluate("R.map(v=>v[1])") for q in (A, B, C)]; print('depois', r); ck('todos concordam', until(A, "true") is not None and len({q.evaluate("window.__boom.V.pot.h") for q in (A, B, C)}) == 1)
    e = [l for l in logs if 'rror' in l and 'vibrate' not in l and 'ERR_FAILED' not in l]; ck('sem erro', not e, e[:2]); ck('sem erro interno', not any(q.evaluate("window.__boomErr||window.__boom.G.err||null") for q in (A, B, C)))
    print('TUDO CERTO' if OK else 'COM FALHAS'); b.close()
