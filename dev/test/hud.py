# HUD da partida em varios tamanhos e situacoes. python3 test/hud.py <LxA[,LxA]> [prefixo] [notch]   -> test/shots/hud_<prefixo>_<LxA>_<situacao>.png
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True)
sizes = [tuple(int(v) for v in s.split('x')) for s in sys.argv[1].split(',')]; pre = sys.argv[2] if len(sys.argv) > 2 else 'a'; notch = len(sys.argv) > 3
def until(pg, cond, t=60):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.1)
    print('TIMEOUT', cond); return False
B = 'window.__boom'
with sync_playwright() as p:
    b = launch(p)
    for w, h in sizes:
        logs=[]; ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','Vando')}catch(e){}")
        pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000); until(pg, B+'.MD.ready')
        if notch: pg.add_style_tag(content=':root{--sat:%s;--sab:%s;--sal:%s;--sar:%s}' % (('47px','34px','0px','0px') if h > w else ('0px','21px','47px','47px')))
        sh = lambda n: pg.screenshot(path='%s/hud_%s_%dx%d_%s.png' % (out, pre, w, h, n))
        pg.evaluate(B+".Game.qLock=true; Object.assign("+B+".Game.opt,{map:7,bots:3,size:6}); "+B+".Game.ch=9; document.getElementById('b-solo').click()"); until(pg, B+".V.ph==='lobby'"); pg.evaluate(B+".Game.opt.size=6;"+B+".Game.opt.bots=2;"+B+".Game.opt.map=7"); time.sleep(1); pg.evaluate("document.getElementById('b-start').click()"); until(pg, B+".V.ph==='count'"); time.sleep(0.6); sh('0count')
        pg.evaluate(B+".Sim.phT=0.01"); until(pg, B+".V.ph==='play'"); time.sleep(0.9)
        pg.evaluate("(()=>{const b=%s,V=b.V; for(const s of V.slots){s._invT=b.Sim.time+999; if(s.bot){s.bot.t=999;s.bot.path=[];}} const s=V.slots[0]; s.maxB=4;s.range=5;s.spd=3;s.shield=1;s.kick=1;s.pierce=1;s.glove=1;s.punch=1;s.ice=1;s.curse=1;s._curT=b.Sim.time+99;s._cdT=b.Sim.time+7; b.kill(V.slots[1],2); b.kill(V.slots[3],0);})()" % B); time.sleep(1.2); sh('1play')
        pg.evaluate(B+".V.t=59.9;"+B+".V.el=12.0"); time.sleep(0.8); sh('2hurry')
        pg.evaluate(B+".kill("+B+".V.slots[0],2)"); time.sleep(1.9); sh('3spec')
        pg.evaluate("(()=>{const b=%s; b.kill(b.V.slots[4],2); b.kill(b.V.slots[5],2);})()" % B); until(pg, B+".V.ph==='rend'"); time.sleep(1.2); sh('4replay'); until(pg, "!"+B+".G.replay", 20); time.sleep(0.8); sh('5card')
        print(w, h, 'err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'PAGEERROR' in l][:2]); ctx.close()
    b.close()
