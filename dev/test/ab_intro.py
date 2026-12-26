# abertura quadro a quadro (tempo controlado), porta de entrada da partida, custos e tempo de quem volta
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots', 'intro'); os.makedirs(out, exist_ok=True)
FREEZE = "(()=>{const o=Element.prototype;window.__hold=0})()"
with sync_playwright() as p:
    b = launch(p); logs = []
    for tag, vp, seen, calm in (('p', (390, 800), 0, 0), ('v', (390, 800), 1, 0), ('c', (390, 800), 1, 1)):
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=True, is_mobile=True, device_scale_factor=1, reduced_motion='reduce' if calm else 'no-preference'); route(ctx)
        ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.abm','%d');%s}catch(e){}" % (0 if tag == 'v' else 1, "localStorage.setItem('boom.intro','1')" if seen else ''))
        pg = newpage(ctx, True, logs)
        if tag == 'p': pg.add_init_script("window.__cap=.2;let bb;Object.defineProperty(window,'__boom',{get:()=>bb,set:x=>{bb=x;let v=0;Object.defineProperty(x.AB,'t',{get:()=>v,set:q=>{v=Math.min(q,window.__cap)}})}})")
        pg.goto('http://localhost:8123/web')
        if tag == 'p':
            pg.screenshot(path=out + '/p-load.png')
            pg.wait_for_function("__boom.AB.phase==='abre'", timeout=60000); time.sleep(1)
            for k, t in enumerate((0.2, 0.6, 1.5, 1.8, 1.95, 2.3)):
                pg.evaluate("(t)=>{__boom.G.tSlow=t>1.7?.12:1;window.__cap=t}", t); pg.wait_for_function("(t)=>__boom.AB.t>=t-.001", arg=t); time.sleep(.02 if t > 1.7 else .4); pg.screenshot(path=f'{out}/p-{k}.png')
            pg.evaluate("window.__cap=99;__boom.G.tSlow=1")
            pg.evaluate("clearInterval(window.__iv)"); pg.add_style_tag(content='#ab-wipe,#ab-wipe .bd{animation-play-state:paused!important;animation-delay:-.24s!important}'); pg.evaluate("document.getElementById('ab-wipe').classList.add('go')"); pg.screenshot(path=out + '/p-door.png')
        else:
            r = pg.evaluate("""()=>new Promise(res=>{const t0=performance.now();let a=0,h=0;const f=()=>{const A=window.__boom&&__boom.AB;if(A&&A.phase!=='espera'&&!a)a=performance.now();if(a&&!document.body.classList.contains('ab-wait')&&!h)h=performance.now();if(h&&!document.getElementById('boot'))return res([a-t0|0,h-a|0,performance.now()-a|0]);requestAnimationFrame(f)};f()})""")
            print(tag, 'espera/ate o logo/ate a porta sair (ms):', r); time.sleep(1); pg.screenshot(path=f'{out}/{tag}-end.png')
        ctx.close()
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=1); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.intro','1');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg = newpage(ctx, True, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function("window.__boom&&__boom.MD.ready&&!__boom.AB.pq", timeout=60000); time.sleep(3)
    inf = "(()=>{const r=__boom.G.ri;return [r.render.calls,r.render.triangles,r.memory.geometries,r.memory.textures,r.programs.length]})()"
    print('inicio', pg.evaluate(inf))
    pg.click('#b-hero'); [pg.click('#hs-next') for _ in range(3)]; time.sleep(.5)
    for k in range(39): pg.evaluate("(k)=>__boom.UI.pickChar(k)", k % 11); time.sleep(.06)
    time.sleep(1); print('herois apos 39 trocas', pg.evaluate(inf)); pg.click('#b-hok')
    pg.evaluate("__boom.Game.opt.map=7"); pg.click('#b-solo'); pg.wait_for_selector('#b-start:not([disabled])'); time.sleep(.6); pg.click('#b-start')
    pg.wait_for_function("__boom.V.ph==='count'"); pg.screenshot(path=out + '/wipe.png'); time.sleep(1.5); pg.screenshot(path=out + '/count.png')
    pg.wait_for_function("__boom.V.ph==='play'"); time.sleep(1); print('partida', pg.evaluate(inf), 'camera', pg.evaluate("[__boom.G.fitX,__boom.G.fitY,__boom.AB.vo]")); pg.screenshot(path=out + '/play.png')
    pg.evaluate("__boom.V.slots[0].w=__boom.V.wn-1;__boom.V.slots.forEach(s=>{if(s.i)s.al=0})"); pg.wait_for_function("__boom.V.ph==='mend'", timeout=60000); time.sleep(2); pg.screenshot(path=out + '/mend.png'); print('fim', pg.evaluate(inf))
    pg.click('#b-exit'); time.sleep(2); pg.screenshot(path=out + '/back.png'); print('volta', pg.evaluate(inf), 'err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
