# os 6 mapas sem painel, em pé (arena inteira) e deitado: python3 test/mapas_foto.py p|l|t [mapas]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
K = sys.argv[1]; M = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '0,1,3,5,6,7').split(',')]; out = os.path.join(ROOT, 'test', 'shots')
with sync_playwright() as p:
    b = launch(p); logs = []; vp = {'p': {'width': 390, 'height': 844}, 'l': {'width': 844, 'height': 390}, 't': {'width': 1000, 'height': 620}}[K]
    ctx = b.new_context(viewport=vp, has_touch=True, is_mobile=True, device_scale_factor=1.5 if K != 't' else 1.4); route(ctx); ctx.add_init_script("localStorage.setItem('boom.q','2');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.nm','V')")
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady', timeout=150000); pg.wait_for_function('window.__boom.MD.ready', timeout=90000); time.sleep(1)
    pg.evaluate("()=>{const b=window.__boom;b.Game.qLock=true;b.Game.cam=1;b.G.auto=false;document.getElementById('b-solo').click()}"); time.sleep(1); pg.add_style_tag(content='body>*:not(#c){visibility:hidden!important}body>* *{visibility:hidden!important}')
    for m in M:
        pg.evaluate("m=>{const b=window.__boom;b.V.slots.forEach((s,i)=>{s.k=i<4?(i?'b':'h'):'-';s.ch=[0,3,6,9][i]||0});b.simSetupMatch(m,1,120,2,false,false,false,0,0);b.Sim.phT=.01}", m); time.sleep(1.5)
        pg.evaluate("()=>{const b=window.__boom;for(const s of b.V.slots){s._invT=0;if(s.bot){s.bot.t=999;s.bot.path=[]}}b.V.pz=true}"); K == 't' and pg.evaluate("()=>{const g=window.__boom.G;g.kk=g.kk||g.camD;g.elev=.66;g.camD=g.kk*.74;g.camT.z=-1.2}"); time.sleep(2.5); pg.screenshot(path=out + '/mp_%s%d.png' % (K, m)); pg.evaluate("window.__boom.V.pz=false"); print(m, pg.evaluate("window.__boomErr||null"))
    b.close()
