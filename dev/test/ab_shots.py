# telas fora da partida: python3 test/ab_shots.py <pasta> <p|l|s> [filtro]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots', sys.argv[1]); os.makedirs(out, exist_ok=True)
md = sys.argv[2]; flt = sys.argv[3].split(',') if len(sys.argv) > 3 else None
VP = {'p': (390, 800), 'l': (800, 390), 's': (360, 640)}[md]
def want(n): return not flt or n in flt
FAKE = """(n)=>{const b=window.__boom,V=b.V,N=['Vando','Tia Conceição','Miguel','Relampago123','Ana','Wwwwwwwwwwww'];V.slots.forEach((s,i)=>{if(i<n){s.k='h';s.peer='x'+i;s.nm=N[i];s.ch=[0,7,8,9,11,12][i];s.rd=i%2}else s.k='-'})}"""
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': VP[0], 'height': VP[1]}, has_touch=True, is_mobile=True, device_scale_factor=1.5); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg = newpage(ctx, True, logs); pg.goto('http://localhost:8123/web')
    pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=60000)
    def shot(n): pg.screenshot(path=f'{out}/{md}-{n}.png'); print(n, end=' ', flush=True)
    if want('intro'):
        for k in range(7): shot('intro%d' % k)
    t0 = time.time()
    while time.time() - t0 < 40 and not pg.evaluate("window.__boom.MD.ready"): time.sleep(.4)
    pg.evaluate("window.__boom.Game.qLock=true"); time.sleep(4)
    if want('home'): shot('home')
    if want('heroes'):
        pg.evaluate("document.getElementById('b-hero').click()"); time.sleep(1.5); shot('heroes')
        pg.evaluate("window.__boom.UI.pickChar(8)"); time.sleep(1.5); shot('heroes2'); pg.evaluate("window.__boom.UI.openHeroes(false)")
    for n, i, x in (('join', 'b-join', 'b-joinx'), ('how', 'b-how', 'b-howx'), ('set', 'b-hset', 'set-x')):
        if want(n):
            pg.evaluate("document.getElementById('%s').click()" % i); time.sleep(.8); shot(n); pg.evaluate("document.getElementById('%s').click()" % x)
    pg.evaluate("document.getElementById('b-solo').click()"); time.sleep(1.5)
    if want('solo'):
        shot('solo'); pg.evaluate("document.querySelector('#lobby .scroll').scrollTop=9999"); time.sleep(.4); shot('solo2'); pg.evaluate("document.querySelector('#lobby .scroll').scrollTop=0")
    # sala online falsa: congela a montagem da sala e preenche as vagas
    if want('lobby'):
        for n in (2, 6):
            pg.evaluate("(n)=>{const b=window.__boom; b.Net.code='407'; b.Game.opt.size=6; b.Game.opt.bots=0; b.Game.mode='host'; b.Net.chan={peers:()=>['Tia Conceição','Miguel','Relampago123','Ana','Wwwwwwwwwwww'].slice(0,n-1).map((x,i)=>({peer:'x'+i,presence:{v:1,nm:x,ch:[7,8,9,11,12][i],jt:i+1,rd:i%2,pid:'x'+i}})),presence(){},leave(){}}; b.UI.sig.lobby='';}", n); time.sleep(1.2); shot('lobby%d' % n)
        pg.evaluate("document.querySelector('#lobby .scroll').scrollTop=9999"); time.sleep(.4); shot('lobby6b')
        pg.evaluate("window.__boom.Game.opt.teams=1; window.__boom.UI.sig.lobby=''; document.querySelector('#lobby .scroll').scrollTop=0"); time.sleep(.8); shot('lobbyT')
    if want('end'):
        pg.evaluate("""()=>{const b=window.__boom,V=b.V; b.Game.opt.teams=0; b.Game.mode='solo'; V.teams=false; const N=['Vando','Tia Conceição','Miguel','Relampago123','Ana','Wwwwwwwwwwww'];
          V.slots.forEach((s,i)=>{s.k=i?'b':'h';s.nm=N[i];s.ch=[0,7,8,9,11,12][i];s.w=[1,2,0,1,0,0][i];s.kl=[3,5,1,2,0,0][i];s.st=[[12,1,0],[9,1,0],[4,3,2],[7,1,0],[2,3,1],[3,2,0]][i]}); V.wn=2; V.mwin=1; V.win=1; V.ph='mend'; b.Sim.phT=999; V.epoch++; }"""); time.sleep(3.5); shot('end')
        pg.evaluate("document.querySelector('#end .scroll').scrollTop=9999"); time.sleep(.4); shot('end2')
        pg.evaluate("window.__boom.V.mwin=0; window.__boom.V.slots[0].w=2; window.__boom.V.slots[1].w=1; window.__boom.V.epoch++"); time.sleep(3); shot('endwin')
    print('\nerr', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3])
    pg.close(); b.close()
