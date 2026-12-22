# Galinha sem caminho: aviso na tela, sem gastar a recarga. python3 test/galinha_hud.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); B='window.__boom'
with sync_playwright() as p:
    b = launch(p)
    for w,h in [(390,800),(800,390)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.ob','1')}catch(e){}")
        pg = newpage(ctx, False); pg.goto('http://localhost:8123/web'); pg.wait_for_function(B+'&&'+B+'.MD.ready', timeout=90000)
        pg.evaluate(B+".Game.qLock=true;"+B+".Game.ch=11;document.getElementById('b-solo').click()"); pg.wait_for_function(B+".V.ph==='lobby'"); pg.evaluate(B+".Game.opt.map=0"); time.sleep(1); pg.evaluate("document.getElementById('b-start').click()"); pg.wait_for_function(B+".V.ph==='count'"); pg.evaluate(B+".Sim.phT=0.01"); pg.wait_for_function(B+".V.ph==='play'"); time.sleep(1)
        pg.evaluate("(()=>{const V=%s.V;V.slots.forEach(s=>{if(s.bot){s.bot.t=999;s.bot.path=[];}s._invT=%s.Sim.time+999;});V.grid[2]=2;V.grid[26]=2;})()" % (B,B)); time.sleep(0.4)
        pg.touchscreen.tap(*pg.evaluate("(()=>{const r=document.getElementById('bt-ab').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")); time.sleep(0.7)
        print(w,h,pg.evaluate("[%s.V.slots[0].cd,%s.V.bombs.filter(q=>q.hen).length,document.getElementById('toast').textContent,document.getElementById('toast').classList.contains('on')]" % (B,B)), pg.evaluate('window.__boomErr||null')); pg.evaluate("(()=>{const t=document.getElementById('toast');t.style.opacity=1;t.style.transform='translate(-50%,0)';})()"); pg.screenshot(path=out+'/galinha_%dx%d.png'%(w,h)); ctx.close()
    b.close()
