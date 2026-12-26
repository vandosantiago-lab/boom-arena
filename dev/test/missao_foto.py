# missão: abertura com bicho novo, chefe, arena cheia, combo e nota, em pé e deitado: python3 test/missao_foto.py [WxH]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); w, h = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '390x844').split('x')]; T = '%dx%d' % (w, h)
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1.5); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','2');localStorage.setItem('boom.nm','Vando');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.in.adv','1');if(!localStorage.getItem('boom.adv2'))localStorage.setItem('boom.adv2',JSON.stringify({u:23,s:Array(24).fill(2),pw:Array(24).fill({maxB:4,range:4,spd:2,kick:1}),win:1}))}catch(e){}")
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    def until(c, t=90):
        t0 = time.time()
        while time.time() - t0 < t:
            if pg.evaluate(c): return True
            time.sleep(.1)
        print('TIMEOUT', c, pg.evaluate("[window.__boomErr||null,window.__boom.V.ph]")); return False
    shot = lambda n: (pg.screenshot(path=out + '/m_%s_%s.png' % (T, n)), pg.evaluate("window.__boomErr||''") and print('ERRO em', n, pg.evaluate("window.__boomErr")[:1200]) or 0); click = lambda i: pg.evaluate("i=>document.getElementById(i).click()", i)
    until("window.__boom.MD.ready"); time.sleep(3); pg.evaluate("window.__boom.Game.qLock=true"); click('b-adv'); time.sleep(5); shot('mapa')
    until("window.__boom.MB.st.filter(q=>q===2).length===11", 60)
    for n, k in (('novo', 8), ('chefe', 15), ('cheia', 20)):
        pg.evaluate("k=>document.querySelector('#adv-l button[data-k=\"'+k+'\"]').click()", k); until("window.__boom.V.ph==='count'"); until("window.__boom.UI.miT<1.3", 20); shot(n + '_abre')
        if n == 'cheia': until("window.__boom.V.ph==='play'"); pg.evaluate("(()=>{const V=window.__boom.V;V.slots[0]._invT=1e9;V.slots[0].star=window.__boom.Sim.time+8;for(let c=0;c<143;c++)if(V.grid[c]===2&&c!==V.door.c)V.grid[c]=0;V.slots[0].x=6;V.slots[0].y=6})()"); time.sleep(2); shot(n + '_jogo'); pg.evaluate("(()=>{const V=window.__boom.V;V.mons.slice(0,3).forEach(m=>window.__boom.monHit(m,0))})()"); time.sleep(.35); shot(n + '_combo'); time.sleep(3); shot(n + '_onda')
        else: pg.evaluate("window.__boom.UI.miT=0"); click('pz-quit'); time.sleep(.6)
    pg.evaluate("(()=>{const b=window.__boom,V=b.V;b.Sim.sc.p=9000;b.Sim.sc.kb=6000;b.Sim.sc.cb=3000;V.mons.length=0;b.Sim.wv=[];V.grid[V.door.c]=0;V.door.on=1;V.door.open=1;V.slots[0].x=V.door.x;V.slots[0].y=V.door.y})()"); until("window.__boom.V.ph==='rend'", 10); time.sleep(.35); shot('porta'); until("window.__boom.V.ph==='mend'", 20); time.sleep(.9); shot('soma'); time.sleep(5); shot('nota')
    print(pg.evaluate("[window.__boomErr||null]"), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:4]); b.close()
