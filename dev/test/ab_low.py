import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots', 'low'); os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=1); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','1')}catch(e){}")
    pg = newpage(ctx, True, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=60000)
    while not pg.evaluate("window.__boom.MD.ready"): time.sleep(.4)
    pg.evaluate("document.getElementById('home').classList.add('hide');window.__boom.Game.qLock=true")
    for m in (0,1,3,5,6,7):
        # sorteia ate cair no mapa: reinicia o attract
        for k in range(200):
            if pg.evaluate("(m)=>{const b=window.__boom;b.UI.x=0;if(b.V.map===m)return 1;b.V.ph='mend';return 0}", m): break
            time.sleep(.15)
        for e, d, z in ((.3, 15, 4), (.55, 17, 3)):
            pg.evaluate("([e,d,z])=>{const G=window.__boom.G;G.elev=e;G.camD=d;G.camT.set(0,1.5,z)}", [e, d, z]); time.sleep(1.2)
            pg.screenshot(path=f'{out}/m{m}-{int(e*100)}.png'); print(m, e, pg.evaluate("[window.__boom.V.map,window.__boom.G.ri.render.calls,window.__boom.G.ri.render.triangles]"))
    b.close()
