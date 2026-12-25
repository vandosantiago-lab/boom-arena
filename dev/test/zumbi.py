# conexao morre calada enquanto o celular esta bloqueado (o servidor de salas tambem esquece o aparelho): tem de religar ao voltar. python3 test/zumbi.py
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
W = """(()=>{window.__pcs=[];window.__ws=[];const R=window.RTCPeerConnection;window.RTCPeerConnection=function(...a){const p=new R(...a);window.__pcs.push(p);return p};window.RTCPeerConnection.prototype=R.prototype;Object.assign(window.RTCPeerConnection,{generateCertificate:R.generateCertificate});
const S=window.WebSocket;window.WebSocket=function(...a){const s=new S(...a);window.__ws.push(s);return s};window.WebSocket.prototype=S.prototype;for(const k of ['CONNECTING','OPEN','CLOSING','CLOSED'])window.WebSocket[k]=S[k];
let hid=false;Object.defineProperty(document,'hidden',{get:()=>hid});window.__lock=v=>{hid=v;document.dispatchEvent(new Event('visibilitychange'))};
window.__die=()=>{for(const s of window.__ws){s.send=()=>{};s.onmessage=null;s.onclose=null}for(const p of window.__pcs)p.close()}})();"""
with sync_playwright() as p:
    b = launch(p); logs = []
    def mk(gid, nm):
        c = b.new_context(viewport={'width': 300, 'height': 500}, device_scale_factor=1, has_touch=True, is_mobile=True); route(c); c.add_init_script(W)
        c.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','%s');localStorage.setItem('boom.gid','%s')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};" % (nm, gid))
        q = newpage(c, False, logs); q.goto('http://localhost:8123/web'); q.wait_for_function('window.__boomReady', timeout=90000); return q
    A = mk('hosthost', 'Host'); B = mk('guest1aaa', 'Ana'); time.sleep(1.5)
    def until(q, cond, t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            if q.evaluate(cond): return round(time.time() - t0, 1)
            time.sleep(.1)
        return None
    A.evaluate("document.getElementById('b-create').click()"); until(A, "window.__boom.Game.mode==='host'"); code = A.evaluate('window.__boom.Net.code')
    B.evaluate("c=>{document.getElementById('code').value=c;document.getElementById('b-go').disabled=false;document.getElementById('b-go').click()}", code); print('entrou', until(B, "window.__boom.Game.mode==='client'")); time.sleep(1); B.evaluate("document.getElementById('b-ready').click()"); until(A, "window.__boom.V.slots[1].rd")
    A.evaluate("()=>{const g=window.__boom.Game.opt;g.map=1;g.bots=0;g.size=2}"); time.sleep(.5); A.evaluate("document.getElementById('b-start').click()"); until(A, "window.__boom.V.ph==='count'"); A.evaluate("window.__boom.Sim.phT=0.01"); until(B, "window.__boom.V.ph==='play'"); A.evaluate("setInterval(()=>{const V=window.__boom.V;if(V.ph==='play')V.t=100;for(const s of V.slots)s._invT=window.__boom.Sim.time+999},200)")
    fresh = "performance.now()-window.__boom.Net.seenT<700&&document.getElementById('recon').classList.contains('hide')&&!window.__boom.Net.frozen"
    for who in ('convidado', 'anfitriao', 'convidado', 'anfitriao', 'convidado', 'convidado', 'anfitriao'):
        q = B if who == 'convidado' else A
        q.evaluate("window.__lock(true)"); q.evaluate("window.__die()"); time.sleep(12); q.evaluate("window.__lock(false)"); t = until(B, fresh, 25); time.sleep(1.5); t2 = until(B, fresh, 60); print(who, 'bloqueado 12 s com a conexao morta: voltou em', t, '| estavel', t2, '| lugar', B.evaluate('window.__boom.Net.myI'), 'ausente', A.evaluate('window.__boom.V.slots[1].away'))
    print('ws host', A.evaluate('window.__ws.map(s=>s.readyState)'), 'ws conv', B.evaluate('window.__ws.map(s=>s.readyState)'), 'erros', A.evaluate('window.__boom.Net.lastErr'), B.evaluate('window.__boom.Net.lastErr')); print([l[:200] for l in logs][-6:]); b.close()
