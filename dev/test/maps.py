import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True)
def until(pg, cond, t=150):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.4)
    print('TIMEOUT', cond); return False
maps = [int(x) for x in sys.argv[1].split(',')]; land = len(sys.argv) > 2
with sync_playwright() as p:
    for m in maps:
        b = launch(p); logs=[]
        ctx = b.new_context(viewport={'width': 800, 'height': 390} if land else {'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
        pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
        until(pg, "window.__boom.MD.ready", 60)
        pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(1)
        if m == maps[0] and not land: pg.screenshot(path=out+'/lobby.png', full_page=True)
        pg.evaluate("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % m); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(1)
        pg.evaluate("(()=>{const b=window.__boom,V=b.V; for(const s of V.slots){ s._invT=b.Sim.time+999; if(s.bot){s.bot.t=999;s.bot.path=[];} } })()"); time.sleep(3)
        EL = {7: 12.35, 3: 11.7, 5: 12.75, 6: 12.75, 1: 12.75, 0: 12.75}
        if m in EL: pg.evaluate("window.__boom.V.el=%s" % EL[m]); time.sleep(0.25)
        if False:
            for k in range(3): pg.screenshot(path=out+'/w%d.png' % k); print('el', pg.evaluate('window.__boom.V.el'))
        pg.screenshot(path=out+'/m%d%s.png' % (m, 'l' if land else 'p')); print(m, 'map', pg.evaluate("window.__boom.V.map"), 'err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:2]); b.close()
