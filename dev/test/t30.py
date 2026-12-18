import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True)
def until(pg, cond, t=150):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.4)
    print('TIMEOUT', cond); return False
PREP="(()=>{const b=window.__boom,V=b.V; for(let i=0;i<V.grid.length;i++) if(V.grid[i]===2) V.grid[i]=0; V.pus.length=0; for(const s of V.slots){s._invT=0; if(s.bot){s.bot.t=999;s.bot.path=[];}} const s=V.slots[0]; s.x=0;s.y=0;s.d=3; b.Game.me.x=0;b.Game.me.y=0;b.Game.me.d=3; s._cdT=0; s._invT=b.Sim.time+99; V.slots[2].x=12;V.slots[2].y=10;V.slots[3].x=12;V.slots[3].y=8;})()"
def run(p, ch):
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.ch','%d')}catch(e){}" % ch)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 90); time.sleep(1)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(1)
    pg.evaluate("window.__boom.Game.opt.map=0; document.getElementById('b-start').click()"); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(1)
    pg.evaluate(PREP); time.sleep(0.6); E = lambda s: pg.evaluate(s)
    if ch == 7:   # ricochete
        E("window.__boom.V.slots[1].x=12; window.__boom.V.slots[1].y=6"); pg.keyboard.press('KeyE'); time.sleep(0.5); print('ricochete', E("JSON.stringify(window.__boom.V.bombs.map(b=>[b.type,+b.x.toFixed(1),b.y,b.sl,b.rc]))")); time.sleep(2.5); print('  depois', E("JSON.stringify(window.__boom.V.bombs.map(b=>[+b.x.toFixed(1),b.sl,b.rc,+b.fuse.toFixed(1)]))"), 'cd', E("window.__boom.V.slots[0].cd>0"))
    if ch == 9:   # sopro de fogo
        E("(()=>{const V=window.__boom.V; V.slots[1].x=1;V.slots[1].y=0;V.slots[1]._invT=0; V.grid[2]=2;})()"); time.sleep(0.3); pg.keyboard.press('KeyE'); time.sleep(0.3); pg.screenshot(path=out+'/n-fogo.png'); time.sleep(0.5)
        print('fogo: inimigo na diagonal vivo?', E("window.__boom.V.slots[1].al"), 'bloco(2,0)=', E("window.__boom.V.grid[2]"), 'feed', E("JSON.stringify(window.__boom.V.feed)"))
    if ch == 11:  # galinha
        E("(()=>{const V=window.__boom.V; V.slots[1].x=4;V.slots[1].y=2;V.slots[1]._invT=0;})()"); time.sleep(0.3); pg.keyboard.press('KeyE'); time.sleep(0.5)
        E("window.__boom.V.bombs.forEach(b=>{ if(b.hen) b.fuse=9; })"); print('galinha', E("JSON.stringify(window.__boom.V.bombs.map(b=>[b.type,+b.x.toFixed(1),+b.y.toFixed(1),b.hx,b.hy]))")); time.sleep(0.7); pg.screenshot(path=out+'/n-galinha.png'); E("window.__boom.V.bombs.forEach(b=>{ if(b.hen) b.fuse=3; })"); time.sleep(3)
        print('  depois: inimigo vivo?', E("window.__boom.V.slots[1].al"), 'bombas', E("window.__boom.V.bombs.length"), 'feed', E("JSON.stringify(window.__boom.V.feed)"))
    if ch == 12:  # cartola
        E("(()=>{const V=window.__boom.V; V.grid[1]=2; V.grid[13]=2;})()"); time.sleep(0.3); pg.keyboard.press('KeyE'); time.sleep(1.6); print('cartola: grid', E("[window.__boom.V.grid[1],window.__boom.V.grid[13]]"), 'itens', E("JSON.stringify(window.__boom.V.pus.map(p=>[p.x,p.y,p.type]))"), 'cd', E("window.__boom.V.slots[0].cd")); pg.screenshot(path=out+'/n-cartola.png')
    if ch == 0:   # bomba saltitante + destaques
        E("window.__boom.V.pus.push({x:1,y:0,type:14})"); time.sleep(0.4); E("(()=>{const b=window.__boom; b.Game.me.x=1; b.V.slots[0].x=1;})()"); time.sleep(1.0); print('pegou saltitante', E("window.__boom.V.slots[0].bnc")); pg.keyboard.press('Space'); time.sleep(0.5); print('  dbg', E("(()=>{const b=window.__boom; const t0=b.Sim.time; try{ simTick(0.05); }catch(e){ return 'ERRO '+(e&&e.stack||e).toString().slice(0,300); } return [t0,b.Sim.time,b.V.ph,b.V.pz]; })()"))
        for k in range(4): print('  salto', E("JSON.stringify(window.__boom.V.bombs.map(b=>[b.x,b.y,b.hop,!!b.fly,+b.fuse.toFixed(1)]))")); time.sleep(0.8)
        E("(()=>{const V=window.__boom.V; V.slots[0].w=V.wn-1; V.slots[0].st=[7,1,0]; V.slots[1].st=[3,4,2]; for(const s of V.slots) if(s.i>0) s.al=0;})()"); until(pg, "window.__boom.V.ph==='mend'", 60); time.sleep(2); print('destaques:', pg.inner_text('#end-hl').replace('\n',' | ')[:200]); pg.screenshot(path=out+'/n-fim.png', full_page=True)
    print(ch, 'err', E('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
with sync_playwright() as p:
    for ch in [int(x) for x in sys.argv[1].split(',')]: run(p, ch)
