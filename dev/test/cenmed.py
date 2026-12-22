# captura todos os mapas: python3 test/cen.py <saida> <mapas> <p|l> [el] [q]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
tag, maps, ori = sys.argv[1], [int(x) for x in sys.argv[2].split(',')], sys.argv[3]
els = [float(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 and sys.argv[4] else [None]; q = sys.argv[5] if len(sys.argv) > 5 else '1'
out = '/tmp/ag/cenario/shots'; os.makedirs(out, exist_ok=True)
def until(pg, cond, t=60):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.15)
    print('TIMEOUT', cond, pg.evaluate('window.__boomErr||null')); return False
def ready(pg):
    return pg.evaluate("window.__boom.G.map===window.__boom.V.map && window.__boom.G.epoch===window.__boom.V.epoch")
with sync_playwright() as p:
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 800, 'height': 390} if ori == 'l' else {'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','%s');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}" % q)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 60)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(.5)
    first = True
    for m in maps:
        # sorteio fixo dos blocos: antes e depois ficam comparaveis
        pg.evaluate("(()=>{window.__rnd=window.__rnd||Math.random;let s=%d;Math.random=()=>{s=(s*16807)%%2147483647;return s/2147483647}})()" % (1234 + m))
        if first: pg.evaluate("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % m); first = False
        else: pg.evaluate("(()=>{const b=window.__boom;b.V.pz=false;b.Sim.mapChoice=%d;b.V.ph='rend';b.V.win=-1;b.Sim.phT=0.001})()" % m)
        until(pg, "window.__boom.V.ph==='count' && window.__boom.V.map===%d" % m); pg.evaluate("Math.random=window.__rnd; window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'")
        pg.evaluate("""(()=>{const b=window.__boom,V=b.V; for(const s of V.slots){ s._invT=b.Sim.time+9999; if(s.bot){s.bot.t=9999;s.bot.path=[];} }
          const free=[]; for(let y=0;y<11;y++)for(let x=0;x<13;x++)if(V.grid[y*13+x]===0)free.push([x,y]);
          const pick=k=>free[(k*7+5)%free.length]; V.pus.length=0; [0,1,2,3,6].forEach((ty,i)=>{const c=pick(i);V.pus.push({x:c[0],y:c[1],type:ty,fresh:0})}); })()""")
        time.sleep(0.5)
        pg.add_style_tag(content='.toast,#toast,#banner,.banner,#pause,#p-pause{opacity:0!important}')
        r = pg.evaluate('''async()=>{const b=window.__boom,G=b.G;b.Game.cam=1;b.V.el=%s;b.V.pz=true;await new Promise(r=>setTimeout(r,2500));G.shUntil=G.time+99;G.shPend=true;let c=0,t=0;const p=G.prof.slice();for(let i=0;i<25;i++){await new Promise(r=>requestAnimationFrame(r));c=Math.max(c,G.ri.render.calls);t=Math.max(t,G.ri.render.triangles)}G.shUntil=0;const n=G.prof[3]-p[3];return [c,t,G.ri.memory.textures,((G.prof[1]-p[1])/n).toFixed(2)]}''' % (els[0] if els[0] else 5))
        pg.screenshot(path='%s/%s-%d%s-far.png' % (out, tag, m, ori)); print(tag, m, ori, 'max calls/tris/tex/ms-sync', r, pg.evaluate('window.__boomErr||null'), flush=True)
    b.close()
