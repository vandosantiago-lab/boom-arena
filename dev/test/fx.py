import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True)
def until(pg, cond, t=150):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.3)
    print('TIMEOUT', cond); return False
with sync_playwright() as p:
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 800, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 60)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(1)
    pg.evaluate("window.__boom.Game.opt.map=7; document.getElementById('b-start').click()"); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(1)
    pg.evaluate("(()=>{const b=window.__boom,V=b.V; for(const s of V.slots){ if(s.bot){s.bot.t=999;s.bot.path=[];} } })()")
    pg.evaluate("window.__boom.V.el=26.5"); time.sleep(0.2); pg.screenshot(path=out+'/truck.png')
    pg.evaluate("window.__boom.V.el=30"); 
    print('kill', pg.evaluate("(()=>{const b=window.__boom; b.G.tSlow=0.12; const n=[]; b.V.slots.forEach((s,i)=>{ if(i>0&&s.al&&n.length<1){ b.kill(s,0); n.push(i);} }); return n; })()"))
    [(time.sleep(0.02), pg.screenshot(path=out+'/d%d.png' % k)) for k in range(6)]; pg.evaluate('window.__boom.G.tSlow=1'); print(pg.evaluate("(()=>{const c=window.__boom.G.chars[1]; return JSON.stringify({v:c.g.visible, rv:c.rig.visible, dead:c.dead, fl:c.fl, p:c.g.position, rp:c.rig.position, sc:c.rig.scale.x, alive:c.alive, al:window.__boom.V.slots[1].al, rev:window.__boom.V.slots[1].rev})})()")); pg.screenshot(path=out+'/death1.png'); time.sleep(1.3); pg.screenshot(path=out+'/death2.png')
    pg.evaluate("(()=>{const b=window.__boom; b.V.slots.forEach((s,i)=>{ if(i>0&&s.al) b.kill(s,0); }); })()")
    until(pg, "window.__boom.V.ph==='rend'||window.__boom.V.ph==='mend'", 20); time.sleep(0.5); pg.evaluate("(()=>{const e=document.getElementById('stage')||document.body; })()"); until(pg, "!window.__boom.G.replay", 40); time.sleep(1.5); pg.screenshot(path=out+'/win.png')
    print('ph', pg.evaluate("window.__boom.V.ph"), 'err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
