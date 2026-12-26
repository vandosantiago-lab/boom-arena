# fotos dos modos: python3 test/modos_foto.py bichos|chefao|batata|aventura [land]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True); W = sys.argv[1]; land = 'land' in sys.argv
Q = os.environ.get('Q', '2')
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': 844, 'height': 390} if land else {'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','%s');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','Vando');for(const k of ['m1','m2','adv','b7','b8','b9','b10','b0','b1','b2','b3','b4','b5','b6'])localStorage.setItem('boom.in.'+k,'1')}catch(e){}" % Q)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    def until(c, t=120):
        t0 = time.time()
        while time.time() - t0 < t:
            if pg.evaluate(c): return True
            time.sleep(.2)
        print('TIMEOUT', c); return False
    until("window.__boom.MD.ready"); shot = lambda n: (pg.screenshot(path=out + '/md_' + n + ('l' if land else '') + '.png'), print(n))
    def solo(js): pg.evaluate("window.__boom.Game.qLock=true;document.getElementById('b-solo').click()"); until("window.__boom.V.ph==='lobby'"); pg.evaluate(js); until("window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until("window.__boom.V.ph==='play'"); time.sleep(1)
    if W == 'bichos':
        solo("(()=>{const b=window.__boom;for(const s of b.V.slots)s.k=s.i?'-':'h';b.advSetup(%s,0)})()" % (sys.argv[3] if len(sys.argv) > 3 else '0'))
        pg.evaluate("(()=>{const b=window.__boom,V=b.V;b.Game.cam=2;for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;V.mons.length=0;V.slots[0]._invT=1e9;V.slots[0].x=6;V.slots[0].y=6;const P=[[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4]];P.forEach((q,i)=>{const m=b.mkMon(i,q[0],q[1],0);m.tm=1e9;m.d=0;V.mons.push(m)});b.Sim.time+=0;V.door={c:6+13*2,x:6,y:2,on:1,open:1}})()"); time.sleep(2.5); shot('bichos')
        pg.evaluate("(()=>{const V=window.__boom.V,b=window.__boom;V.mons.length=0;[0,1,2,3].forEach((t,i)=>{const m=b.mkMon(t,2+i*2.6|0,4,1);m.tm=1e9;m.d=0;V.mons.push(m)});V.slots[0].x=5})()"); time.sleep(2.5); shot('grandes1')
        pg.evaluate("(()=>{const V=window.__boom.V,b=window.__boom;V.mons.length=0;[4,5,6,3].forEach((t,i)=>{const m=b.mkMon(t,2+i*2.6|0,4,i<3?1:0);m.tm=1e9;m.d=0;if(i===3)m.st=1;V.mons.push(m)})})()"); time.sleep(2.5); shot('grandes2')
    if W == 'chefao':
        solo("(()=>{const b=window.__boom;b.V.slots.forEach(s=>{s.k=s.i<3?'h':'-';s.nm=['Vando','Ana','Bia'][s.i]||'';s.ch=[0,4,8][s.i]||0});b.simSetupMatch(%s,0,120,2,false,false,false,2,0)})()" % (sys.argv[3] if len(sys.argv) > 3 else '0'))
        pg.evaluate("for(const s of window.__boom.V.slots)s._invT=1e9"); time.sleep(1.2); shot('robo_parado')
        pg.evaluate("(()=>{const b=window.__boom;b.V.slots[1].x=9;b.V.slots[1].y=8;b.V.slots[2].x=2;b.V.slots[2].y=8;b.Sim.bq=['c'];b.V.boss.t=9})()"); time.sleep(1.1); shot('robo_chuva')
        pg.evaluate("(()=>{const b=window.__boom;b.Sim.bq=['p'];b.bossSt(0);b.V.boss.t=9})()"); time.sleep(1.4); shot('robo_pulo'); until("window.__boom.V.boss.st===3", 20); shot('robo_pisao')
        pg.evaluate("(()=>{const b=window.__boom;b.Sim.bq=['o'];b.bossSt(0);b.V.boss.t=9;const s=b.V.slots[1];s._invT=0;b.kill(s,-1);s.dn=0.5;s.x=4;s.y=8;b.V.slots[0].x=4;b.V.slots[0].y=9;b.V.slots[0]._invT=0})()"); time.sleep(1.6); shot('robo_aberto')
        pg.evaluate("(()=>{const b=window.__boom;b.V.boss.rg=2;b.Sim.bq=['l'];b.bossSt(0);b.V.boss.t=9})()"); time.sleep(1.2); shot('robo_raio')
    if W == 'batata':
        solo("(()=>{const b=window.__boom;b.V.slots.forEach(s=>{s.k=s.i<4?(s.i?'b':'h'):'-'});b.simSetupMatch(1,0,120,2,false,false,false,1,0)})()"); pg.evaluate("window.__boom.V.pot.n=0;window.__boom.V.pot.last=-1"); time.sleep(2); shot('batata1'); pg.evaluate("(()=>{const b=window.__boom,V=b.V;V.pot.h=0;V.pot.t=2.2;b.Game.cam=2})()"); time.sleep(1); shot('batata2')
    if W == 'aventura':
        w, q = [int(x) for x in sys.argv[3].split('-')]; solo("(()=>{const b=window.__boom;for(const s of b.V.slots)s.k=s.i?'-':'h';b.advSetup(%d,%d)})()" % (w, q)); pg.evaluate("window.__boom.V.slots[0]._invT=1e9"); time.sleep(2); shot('av%d%d' % (w, q))
    print(pg.evaluate("[window.__boomErr||null,window.__boom.Net.snapErr||null]"), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:4]); b.close()
