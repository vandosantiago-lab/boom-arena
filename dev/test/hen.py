import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
def until(pg, cond, t=150):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.4)
    print('TIMEOUT', cond); return False
m = int(sys.argv[1])
with sync_playwright() as p:
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.ch','11')}catch(e){}")
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 90); time.sleep(1)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(1)
    pg.evaluate("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % m); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(1)
    E = lambda s: pg.evaluate(s)
    for (mx,my,d,ex,ey) in [(0,4,3,6,4),(0,0,3,0,4),(2,4,3,12,4)]:
        E("(()=>{const b=window.__boom,V=b.V; V.el=0.5; V.bombs.length=0; for(const s of V.slots){s._invT=b.Sim.time+99; if(s.bot){s.bot.t=999;s.bot.path=[];}} const s=V.slots[0]; s.x=%d;s.y=%d;s.d=%d; b.Game.me.x=%d;b.Game.me.y=%d;b.Game.me.d=%d; s._cdT=0; V.slots.forEach((q,i)=>{ if(i>1&&q.al){q.x=12;q.y=10;} }); V.slots[1].x=%d;V.slots[1].y=%d;})()" % (mx,my,d,mx,my,d,ex,ey)); time.sleep(0.4)
        print('grid row me', E("(()=>{const V=window.__boom.V; let r=''; for(let y=0;y<11;y++){ for(let x=0;x<13;x++) r+=V.grid[y*13+x]; r+='|'; } return r })()") if mx==0 and my==4 else '')
        pg.keyboard.press('KeyE'); tr=[]
        for k in range(7):
            time.sleep(0.3); E("window.__boom.V.bombs.forEach(b=>{ if(b.hen) b.fuse=5; })"); tr.append(E("JSON.stringify(window.__boom.V.bombs.filter(b=>b.hen||b.type===9).map(b=>[+b.x.toFixed(2),+b.y.toFixed(2),b.hx,b.hy]))"))
        print((mx,my,ex,ey), tr, 'cd', E("window.__boom.V.slots[0].cd"), 'me', E("JSON.stringify([window.__boom.V.slots[0].x,window.__boom.V.slots[0].y,window.__boom.V.slots[0].d])"))
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
