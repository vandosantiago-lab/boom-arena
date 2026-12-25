# closes do que cruza cada arena: python3 test/carros.py 0,1,5,6
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
from PIL import Image
out = os.path.join(ROOT, 'test', 'shots'); L=[]
def until(pg, cond, t=120):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return
        time.sleep(.3)
    print('TIMEOUT', cond)
with sync_playwright() as p:
    b = launch(p); ctx = b.new_context(viewport={'width': 800, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg = newpage(ctx, False, L); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000); until(pg, "window.__boom.MD.ready")
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'")
    for m in [int(x) for x in sys.argv[1].split(',')]:
        pg.evaluate("(m)=>{const b=window.__boom;b.Game.opt.map=m;if(b.V.ph==='lobby')document.getElementById('b-start').click();else{b.Sim.mapChoice=m;b.V.t=0;b.Sim.endT=0}}", m); until(pg, "window.__boom.V.map===%d&&window.__boom.V.ph==='count'" % m); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(.5)
        for i, el in enumerate((11.2, 12.72, 26.6 if m == 5 else 13.2)):
            pg.evaluate("(e)=>{clearInterval(window.__iv);const b=window.__boom,V=b.V;for(const s of V.slots)s._invT=b.Sim.time+99;window.__iv=setInterval(()=>{V.el=e;V.t=100},2)}", el); time.sleep(1.2); pg.screenshot(path=out+'/car%d_%d.png' % (m, i))
        pg.evaluate("clearInterval(window.__iv);window.__boom.V.slots.forEach((s,i)=>{if(i)s.al=0})"); until(pg, "window.__boom.V.ph!=='play'"); pg.evaluate("window.__boom.Game.opt.map=0;document.querySelector('#b-solo')"); pg.reload(); pg.wait_for_function('window.__boomReady', timeout=150000); until(pg, "window.__boom.MD.ready"); pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'")
    print([l for l in L if 'rror' in l and 'ERR_FAILED' not in l][:4]); b.close()
ims=[Image.open(out+'/car%s_%d.png'%(m,i)).convert('RGB').resize((800,390)) for m in sys.argv[1].split(',') for i in (0,1,2)]
o=Image.new('RGB',(2400,390*(len(ims)//3))); [o.paste(im,((k%3)*800,k//3*390)) for k,im in enumerate(ims)]; o.save(out+'/carros.png')
