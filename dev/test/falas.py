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
    # Meteoro (sopro de fogo): adversario por perto, fora do alcance -> "Errou!"
    SET="""(a)=>{const b=window.__boom,V=b.V;V.bombs.length=0;for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;V.el=0.5;b.Fala.last=b.Fala.tM=-1e9;V.slots.forEach((s,i)=>{s._cdT=0;s.cd=0;s._invT=a[4]?0:b.Sim.time+999;if(s.bot){s.bot.t=999;s.bot.path=[]}if(i>1){s.x=12;s.y=10}});const s=V.slots[0];s.ch=a[0];s.x=6;s.y=4;s.d=0;b.Game.me.x=6;b.Game.me.y=4;b.Game.me.d=a[1];s.d=a[1];V.slots[1].x=a[2];V.slots[1].y=a[3];}"""
    M=pg.evaluate("(()=>window.__boom.charShot?1:0)()"); IX={'meteoro':9,'galinha':11}
    vis="(e=>e&&e.style.visibility==='visible')(document.querySelector('.fala'))"
    def caso(nm,arg,espera,t=8):
        until(pg,"!document.querySelector('.fala')",20); n0=pg.evaluate(B+".Fala.seen"); pg.evaluate(SET,arg); time.sleep(.5); pg.keyboard.press('KeyE'); t0=time.time()
        while time.time()-t0<t and pg.evaluate(B+".Fala.seen")==n0: time.sleep(.1)
        n=pg.evaluate(B+".Fala.seen")-n0; print('OK ' if n==espera else 'FALHOU', nm, 'falas', n, pg.evaluate("document.querySelector('.fala')?.textContent||''"), 'al1', pg.evaluate(B+".V.slots[1].al"), 'cd', round(pg.evaluate(B+".V.slots[0].cd"),1))
        return n
    print('heroi', pg.evaluate("window.__boom.V.slots[0].ch"))
    caso('erra com adversario a 4 casas',[9,3,4,2,0],1); until(pg,vis,6); pg.screenshot(path=out+'/fala1.png')
    caso('longe de todos: calado',[9,3,0,10,0],0,5)
    pg.evaluate(B+".Fala.on=false"); caso('opcao desligada',[9,3,4,2,0],0,5); pg.evaluate(B+".Fala.on=true")
    caso('acerta: calado',[9,3,7,4,1],0,5)
    pg.evaluate("UIx="+B+".UI;UIx.openSettings()"); time.sleep(.8); pg.screenshot(path=out+'/fala3.png'); print('err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
