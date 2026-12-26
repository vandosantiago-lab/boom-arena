# quem cai volta: recarregar a pagina, outro aparelho com autorizacao do anfitriao, anfitriao recarregado, servidor de salas que esqueceu alguem. python3 test/volta.py  (precisa de node test/peersrv.cjs)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
OK = True
def ck(n, v, x=''):
    global OK; OK = OK and bool(v); print(('ok    ' if v else 'FALHA ') + n, x)
with sync_playwright() as p:
    b = launch(p); logs = []
    def mk(gid, nm):
        c = b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=1, has_touch=True, is_mobile=True); route(c)
        c.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','%s');localStorage.getItem('boom.gid')||localStorage.setItem('boom.gid','%s')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};" % (nm, gid))
        q = newpage(c, False, logs); q.goto('http://localhost:8123/web'); q.wait_for_function('window.__boomReady', timeout=90000); return q
    A = mk('hosthost', 'Host'); B = mk('guest1aaa', 'Ana'); time.sleep(1.5)
    st = "(()=>{const b=window.__boom;return [b.Game.mode,b.V.ph,b.V.rnd,b.Net.myI,!document.getElementById('recon').classList.contains('hide')]})()"
    def until(q, cond, t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            try:
                if q.evaluate(cond): return round(time.time() - t0, 1)
            except Exception: pass
            time.sleep(.2)
        return None
    A.evaluate("document.getElementById('b-create').click()"); until(A, "window.__boom.Game.mode==='host'"); code = A.evaluate('window.__boom.Net.code')
    def join(q): q.evaluate("c=>{document.getElementById('code').value=c;document.getElementById('b-go').disabled=false;document.getElementById('b-go').click()}", code); return until(q, "window.__boom.Game.mode==='client'")
    ck('entra', join(B)); time.sleep(1); B.evaluate("document.getElementById('b-ready').click()"); until(A, "window.__boom.V.slots[1].k==='h'&&window.__boom.V.slots[1].rd")
    A.evaluate("()=>{const g=window.__boom.Game.opt;g.map=1;g.bots=0;g.size=3}"); time.sleep(.5); A.evaluate("document.getElementById('b-start').click()"); until(A, "window.__boom.V.ph==='count'"); A.evaluate("window.__boom.Sim.phT=0.01"); until(A, "window.__boom.V.ph==='play'"); A.evaluate("setInterval(()=>{const V=window.__boom.V;if(V.ph==='play')V.t=100;for(const s of V.slots)s._invT=window.__boom.Sim.time+999},200)"); ck('partida', until(B, "window.__boom.V.ph==='play'") is not None, B.evaluate(st))
    # 1) o celular reiniciou a pagina do convidado
    B.reload(); ck('convidado recarregado volta sozinho', (t := until(B, "window.__boom&&window.__boom.Game.mode==='client'&&window.__boom.V.ph==='play'&&window.__boom.Net.myI===1", 60)) is not None, t); time.sleep(1); ck('anfitriao ve ele de volta', A.evaluate("!window.__boom.V.slots[1].away"))
    # 2) pausa longa: servidor de salas esquece o convidado, conexao morre
    A.evaluate("document.getElementById('b-pause').click()"); time.sleep(.5)
    ck('pausou', B.evaluate("window.__boom.V.pz")); B.evaluate("()=>{for(const c of window.__pcs||[])c.close()}")
    A.evaluate("document.getElementById('b-resume').click()"); time.sleep(1)
    # 3) fecha o jogo de vez e volta por outro aparelho com o mesmo codigo
    B.close(); ck('anfitriao percebe a queda', until(A, "window.__boom.V.slots[1].away", 20) is not None)
    C = mk('guest2bbb', 'Ana'); time.sleep(1); ck('outro aparelho entra na sala no meio da partida', join(C)); ck('pedido aparece para o anfitriao', until(A, "document.querySelector('#hreq .reqcard')", 10) is not None, A.evaluate("(document.querySelector('#hreq')||{}).innerText"))
    ck('convidado ve que esta esperando', until(C, "/Pedido enviado/.test(document.getElementById('spec').innerText)", 10) is not None); A.screenshot(path=os.path.join(ROOT, 'test/shots/volta_pedido.png'))
    A.evaluate("document.getElementById('b-pause').click()"); time.sleep(.8); A.screenshot(path=os.path.join(ROOT, 'test/shots/volta_pausa.png')); ck('pedido tambem na pausa', A.evaluate("!!document.querySelector('#pz-req .reqcard')")); A.evaluate("document.querySelector('#pz-req .rq-y').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))"); ck('aceito volta ao lugar', until(C, "window.__boom.Net.myI===1", 10) is not None); A.evaluate("document.getElementById('b-resume').click()"); time.sleep(1.5)
    pa, pc = A.evaluate("(()=>{const s=window.__boom.V.slots[1];return [s.x,s.y,s.away]})()"), C.evaluate("[window.__boom.Game.me.x,window.__boom.Game.me.y]"); ck('posicao igual dos dois lados', abs(pa[0]-pc[0]) + abs(pa[1]-pc[1]) < .3, (pa, pc))
    C.evaluate("window.__boom.In.keys.ArrowUp=true"); time.sleep(1.2); C.evaluate("window.__boom.In.keys={}"); time.sleep(.6); pa2 = A.evaluate("(()=>{const s=window.__boom.V.slots[1];return [s.x,s.y]})()"); C.evaluate("window.__boom.In.keys.ArrowLeft=true"); time.sleep(1); pa3 = A.evaluate("(()=>{const s=window.__boom.V.slots[1];return [s.x,s.y]})()"); ck('anda e o anfitriao ve', pa3 != pa[:2], (pa, pa2, pa3))
    # 4) anfitriao recarregado no meio da partida: o convidado assume e ele volta como jogador, na mesma partida
    A.reload(); ck('convidado assume', (t := until(C, "window.__boom.Game.mode==='host'&&window.__boom.V.ph==='play'", 60)) is not None, (t, C.evaluate(st))); ck('antigo anfitriao volta no lugar dele', (t := until(A, "window.__boom&&window.__boom.Game.mode==='client'&&window.__boom.Net.myI===0&&window.__boom.V.ph==='play'", 60)) is not None, (t, A.evaluate(st), A.evaluate('window.__boom.Net.code') == code))
    # 5) sai e usa o botao de voltar
    A.evaluate("document.getElementById('pz-quit').click()"); time.sleep(.6); ck('botao de voltar', A.evaluate("!document.getElementById('b-back').classList.contains('hide')"), A.evaluate("document.getElementById('b-back').innerText")); A.evaluate("document.getElementById('b-back').click()"); ck('volta pelo botao', until(A, "window.__boom.Game.mode==='client'&&window.__boom.Net.myI===0", 40) is not None, A.evaluate(st))
    # 6) o anfitriao sai de vez: a sala passa para quem ficou
    C.evaluate("document.getElementById('pz-quit').click()"); ck('anfitriao sai, quem ficou assume', until(A, "window.__boom.Game.mode==='host'", 30) is not None, A.evaluate(st))
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:5], 'TUDO CERTO' if OK else 'COM FALHAS'); b.close()
