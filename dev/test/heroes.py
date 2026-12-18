import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True)
ids = [int(x) for x in sys.argv[1].split(',')]
with sync_playwright() as p:
    b = launch(p); logs=[]; ctx = b.new_context(viewport={'width': 1200, 'height': 860}); route(ctx)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    for i in range(60):
        if pg.evaluate("window.__boom && window.__boom.MD.ready"): break
        time.sleep(1)
    print('modelos', pg.evaluate("window.__boom.MD.ready"))
    pg.evaluate("""(ids)=>{const d=document.createElement('div'); d.style.cssText='position:fixed;inset:0;z-index:99999;background:#111;display:flex;flex-wrap:wrap;align-content:flex-start'; for(const i of ids){const im=new Image(); im.src=window.__boom.charShot(i,0.3,440,600); im.style.width='290px'; d.appendChild(im);} document.body.appendChild(d);}""", ids); time.sleep(2)
    pg.screenshot(path=out+'/heroes.png'); print([l for l in logs if 'rror' in l][:3]); b.close()
