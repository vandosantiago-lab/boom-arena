# python3 test/herois_line.py <out.png> : todos os herois de frente + de perto da camera do jogo
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
o = sys.argv[1]
with sync_playwright() as p:
    b = launch(p); logs=[]; ctx = b.new_context(viewport={'width': 1400, 'height': 860}); route(ctx)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    for i in range(60):
        if pg.evaluate("window.__boom && window.__boom.MD.ready"): break
        time.sleep(1)
    pg.evaluate("""()=>{window.__boom.Game.mode='idle'; const d=document.createElement('div'); d.style.cssText='position:fixed;inset:0;z-index:99999;background:#111;display:flex;flex-wrap:wrap;align-content:flex-start'; for(let i=0;i<13;i++){const im=new Image(); im.src=window.__boom.charShot(i,0.3,400,520); im.style.width='200px'; d.appendChild(im);} document.body.appendChild(d);}"""); time.sleep(2)
    pg.screenshot(path=o); print([l for l in logs if 'rror' in l][:5]); 
    pg.evaluate("""()=>{const d=document.createElement('div'); d.style.cssText='position:fixed;inset:0;z-index:999999;background:#111;display:flex;flex-wrap:wrap;align-content:flex-start'; for(let i=0;i<13;i++){const im=new Image(); im.src=window.__boom.G.portraits[i]; im.style.width='200px'; d.appendChild(im);} document.body.appendChild(d);}"""); time.sleep(1)
    pg.screenshot(path=o.replace('.png','_port.png')); b.close()
