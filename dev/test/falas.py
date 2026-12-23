# falas: morte na propria bomba e primeira morte da rodada; confere audio carregado, balao e a opcao de desligar
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True); B='window.__boom'
def until(pg, c, t=90):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(c): return True
        time.sleep(0.1)
    print('TIMEOUT', c); return False
with sync_playwright() as p:
    b=launch(p); logs=[]; ctx=b.new_context(viewport={'width':390,'height':800},has_touch=True,is_mobile=True); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg=newpage(ctx,False,logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr',timeout=150000); until(pg,B+'.MD.ready')
    pg.mouse.click(200,300); time.sleep(3); pg.evaluate(B+".Au.init();"+B+".Game.qLock=true;document.getElementById('b-solo').click()"); until(pg,B+".V.ph==='lobby'"); time.sleep(1)
    pg.evaluate(B+".Game.opt.map=1;document.getElementById('b-start').click()"); until(pg,B+".V.ph==='count'"); pg.evaluate(B+".Sim.phT=0.01"); until(pg,B+".V.ph==='play'"); time.sleep(1)
    pg.evaluate("(()=>{for(const s of "+B+".V.slots){s._invT="+B+".Sim.time+999;if(s.bot){s.bot.t=999;s.bot.path=[]}}})()"); time.sleep(.6)
    print('audio', pg.evaluate("(()=>{const F="+B+".Fala;return [Object.keys(F.buf),Object.values(F.buf).map(b=>+b.duration.toFixed(2)),"+B+".Au.ctx&&"+B+".Au.ctx.state]})()"))
    pg.evaluate(B+".kill("+B+".V.slots[1],1)"); ok=until(pg,"(e=>e&&e.style.visibility==='visible')(document.querySelector('.fala'))",15)
    print('propria bomba', ok, pg.evaluate("document.querySelector('.fala')?.textContent"), pg.evaluate("JSON.stringify(document.querySelector('.fala')?.getBoundingClientRect())")); pg.screenshot(path=out+'/fala1.png')
    until(pg,"!document.querySelector('.fala')",20); pg.evaluate(B+".Fala.last=-1e9;"+B+".Fala.on=false;"+B+".kill("+B+".V.slots[2],2)"); time.sleep(2.5); print('desligada', pg.evaluate("document.querySelectorAll('.fala').length")); pg.evaluate(B+".Fala.on=true;"+B+".Fala.say('paciencia',0,0)")
    until(pg,"(e=>e&&e.style.visibility==='visible')(document.querySelector('.fala'))",15); pg.screenshot(path=out+'/fala2.png'); print('canto', pg.evaluate("JSON.stringify(document.querySelector('.fala')?.getBoundingClientRect())"))
    pg.evaluate("UIx="+B+".UI;UIx.openSettings()"); time.sleep(.8); pg.screenshot(path=out+'/fala3.png'); print('err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
