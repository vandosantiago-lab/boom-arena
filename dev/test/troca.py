# troca automatica de anfitriao: bloqueou, fechou, saiu, sumiu sem avisar; o antigo volta como jogador. python3 test/troca.py  (precisa de node test/peersrv.cjs)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
OK = True; ONLY = sys.argv[1:] or ['trava', 'fecha', 'sai', 'some', 'sala']
def ck(n, v, x=''):
    global OK; OK = OK and bool(v); print(('ok    ' if v else 'FALHA ') + n, x, flush=True)
HIDE = "()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));window.__raf=window.requestAnimationFrame;window.__q=[];window.requestAnimationFrame=f=>{window.__q.push(f);return 1}}"
SHOW = "()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});window.requestAnimationFrame=window.__raf;document.dispatchEvent(new Event('visibilitychange'));for(const f of window.__q)window.__raf(f)}"
st = "(()=>{const b=window.__boom;return [b.Game.mode,b.V.ph,b.V.rnd,b.V.mode,b.Net.myI,b.Net.gen,Math.round(b.V.el*10)/10,b.V.slots.map(s=>s.k+(s.al?1:0)+(s.away?'x':'')).join(' '),!document.getElementById('recon').classList.contains('hide')]})()"
def until(q, cond, t=40):
    t0 = time.time()
    while time.time() - t0 < t:
        try:
            if q.evaluate(cond): return round(time.time() - t0, 1)
        except Exception: pass
        time.sleep(.1)
    return None
with sync_playwright() as p:
    b = launch(p); logs = []
    def mk(gid, nm):
        c = b.new_context(viewport={'width': 300, 'height': 480}, device_scale_factor=1, has_touch=True, is_mobile=True); route(c)
        c.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','%s');localStorage.getItem('boom.gid')||localStorage.setItem('boom.gid','%s')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};" % (nm, gid))
        q = newpage(c, False, logs); q.goto('http://localhost:8123/web'); q.wait_for_function('window.__boomReady', timeout=90000); return q
    for case in ONLY:
        mode = {'trava': 0, 'fecha': 2, 'sai': 1, 'some': 0, 'sala': 0}[case]; print('---', case)
        A, B, C = mk('hosthost' + case, 'Host'), mk('guestana' + case, 'Ana'), mk('guestbia' + case, 'Bia'); time.sleep(1)
        A.evaluate("document.getElementById('b-create').click()"); until(A, "window.__boom.Game.mode==='host'"); code = A.evaluate('window.__boom.Net.code')
        join = lambda q: q.evaluate("c=>{document.getElementById('code').value=c;document.getElementById('b-go').disabled=false;document.getElementById('b-go').click()}", code)
        join(B); until(B, "window.__boom.Game.mode==='client'"); time.sleep(.4); join(C); until(C, "window.__boom.Game.mode==='client'")
        for q in (B, C): time.sleep(.3); q.evaluate("document.getElementById('b-ready').click()")
        until(A, "window.__boom.V.slots[2].k==='h'&&window.__boom.V.slots[2].rd")
        A.evaluate("m=>{const g=window.__boom.Game.opt;g.map=1;g.bots=2;g.size=4;g.mode=m;g.wins=3}", mode); time.sleep(.5)
        if case != 'sala':
            A.evaluate("document.getElementById('b-start').click()"); until(A, "window.__boom.V.ph==='count'"); A.evaluate("window.__boom.Sim.phT=0.01"); ck('partida', until(A,"window.__boom.V.ph==='play'") is not None and until(B, "window.__boom.V.ph==='play'") is not None and until(C, "window.__boom.V.ph==='play'") is not None)
            A.evaluate("()=>{const V=window.__boom.V;V.slots[1].maxB=3;V.slots[1].w=1;for(const s of V.slots)s._invT=window.__boom.Sim.time+999}"); time.sleep(1.5)
        g0 = B.evaluate("window.__boom.V.grid.join('')"); e0 = B.evaluate(st)
        if case == 'trava': A.evaluate(HIDE)
        elif case in ('fecha',): A.reload()
        elif case == 'sai': A.evaluate("()=>{const l=document.getElementById('pz-quit');l.click()}")
        elif case == 'some': A.evaluate("()=>{window.__boom.Net.chan.say=()=>{};RTCDataChannel.prototype.send=()=>{}}"); A.goto('about:blank')
        elif case == 'sala': A.evaluate("document.getElementById('b-leave').click()")
        t0 = time.time(); t = None
        while time.time() - t0 < 60 and t is None:
            for q in (B, C):
                if q.evaluate("window.__boom.Game.mode==='host'"): t = round(time.time() - t0, 1); B, C = q, (C if q is B else B); break
            time.sleep(.1)
        ni = 2 if B.evaluate("window.__boom.Net.gid").startswith('guestana') else 1; ck('outro celular assume', t is not None, (t, B.evaluate(st))); t = until(C, "window.__boom.Game.mode==='client'&&window.__boom.Net.gen===1&&window.__boom.Net.lastN>0", 60); ck('os outros entram no novo anfitriao', t is not None, (t, C.evaluate(st)))
        if case == 'sala': ck('sala continua com o mesmo codigo', B.evaluate("window.__boom.Net.code") == code and until(B, "window.__boom.V.slots[0].peer===window.__boom.Net.gid&&window.__boom.V.slots[1].k==='h'", 10) is not None, B.evaluate(st)); D = mk('novo' + case, 'Novo'); time.sleep(.6); join(D); t = until(D, "window.__boom.Game.mode==='client'&&window.__boom.Net.myI>0", 30); ck('gente nova entra com o mesmo codigo', t is not None, t); D.close()
        else:
            ck('mesma partida, placar e itens', B.evaluate("(()=>{const V=window.__boom.V;return V.slots[1].maxB===3&&V.slots[1].w===1&&V.map===1})()") and B.evaluate("window.__boom.V.mode") == mode, B.evaluate(st)); a = B.evaluate(st); time.sleep(1.5); z = B.evaluate(st); ck('o tempo continua andando', z[1] != 'play' or z[6] > a[6], (e0[6], a[6], z[6]))
            x0 = B.evaluate("(()=>{const s=window.__boom.V.slots[%d];return [s.x,s.y,s.away]})()" % ni); 
            for k in ('ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'): C.evaluate("k=>{window.__boom.In.keys={};window.__boom.In.keys[k]=true}", k); time.sleep(.35)
            C.evaluate("window.__boom.In.keys={}"); time.sleep(.4); y = [q.evaluate("(()=>{const b=window.__boom,s=b.Game.mode==='client'?b.Game.me:b.V.slots[%d];return [s.x,s.y]})()" % ni) for q in (B, C)]; ck('convidado anda e o novo anfitriao ve', abs(y[0][0] - y[1][0]) + abs(y[0][1] - y[1][1]) < .4, (x0, y))
        if case == 'trava': time.sleep(2); A.evaluate(SHOW)
        if case in ('trava', 'fecha'):
            t = until(A, "window.__boom&&window.__boom.Game.mode==='client'&&window.__boom.Net.myI===0&&window.__boom.Net.gen===1", 40); ck('antigo anfitriao volta como jogador no lugar dele', t is not None, (t, A.evaluate(st))); ck('so um anfitriao', [q.evaluate("window.__boom.Game.mode") for q in (A, B, C)] == ['client', 'host', 'client']); ck('ele aparece presente', until(B, "!window.__boom.V.slots[0].away", 10) is not None, B.evaluate(st))
            if case == 'trava': B.evaluate(HIDE); t = until(A, "window.__boom.Game.mode==='host'&&window.__boom.Net.gen===2", 40); ck('segunda troca seguida', t is not None and until(C, "window.__boom.Net.gen===2&&window.__boom.Net.lastN>0", 30) is not None, (t, A.evaluate(st), C.evaluate(st)))
        if case == 'fecha': ck('robo e modo continuam', until(C, "window.__boom.V.boss&&window.__boom.V.boss.mh>0", 5) is not None, C.evaluate("JSON.stringify(window.__boom.V.boss)"))
        if case == 'sai': ck('batata continua', until(C, "window.__boom.V.pot", 5) is not None or C.evaluate("window.__boom.V.ph") != 'play', C.evaluate("JSON.stringify(window.__boom.V.pot)"))
        for q in (A, B, C): 
            e = None
            try: e = q.evaluate("window.__boomErr||window.__boom.Net.snapErr||null")
            except Exception: pass
            if e: ck('sem erro interno', False, e)
            q.context.close()
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:6], 'TUDO CERTO' if OK else 'COM FALHAS'); b.close()
