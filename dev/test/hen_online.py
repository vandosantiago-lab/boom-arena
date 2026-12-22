# Galinha-bomba online: heroi 11 como CONVIDADO. python3 test/hen_online.py <ms por quadro do anfitriao: 16.667|33.333|0>   (precisa de node test/peersrv.cjs rodando)
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
FMS = float(sys.argv[1]); T0 = time.time()
RAF = """(()=>{ const raf=window.requestAnimationFrame.bind(window); let vt=null; window.__henLog=[]; window.__FMS=0; window.__nf=0;
 window.requestAnimationFrame=cb=>raf(now=>{ const F=window.__FMS; if(F>0){ vt=vt==null?now:vt+F; } else vt=now; window.__nf++; cb(vt);
   try{ const B=window.__boom; if(B&&B.V.ph==='play'){ for(const b of B.V.bombs) if(b.hen||b.type===9){ const o=B.G.bombs.get(b.id); window.__henLog.push([+B.Sim.time.toFixed(3),b.id,+b.x.toFixed(3),+b.y.toFixed(3),o?+o.x.toFixed(2):null,o?+o.y.toFixed(2):null,+b.fuse.toFixed(2),window.__nf]); } } }catch(e){} }); })()"""
def tr(log, col=(2,3), step=6):
    out=[]; 
    for i,r in enumerate(log):
        if i % step == 0 or i == len(log)-1: out.append((r[col[0]], r[col[1]]))
    return out
with sync_playwright() as p:
    b = launch(p); logs = []
    ctx = b.new_context(viewport={'width': 300, 'height': 500}, device_scale_factor=1, has_touch=True, is_mobile=True); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.ob','1')}catch(e){}; window.__peerOpts={host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};"); ctx.add_init_script(RAF)
    A = newpage(ctx, False, logs); A.goto('http://localhost:8123/web'); A.wait_for_function('window.__boomReady', timeout=60000)
    B = newpage(ctx, False, logs); B.goto('http://localhost:8123/web'); B.wait_for_function('window.__boomReady', timeout=60000)
    time.sleep(1.5)
    A.bring_to_front(); A.fill('#nm', 'Host'); A.click('#b-create'); time.sleep(1.5)
    code = A.evaluate('window.__boom.Net.code'); print('code', code)
    B.bring_to_front(); B.fill('#nm', 'Guest'); B.evaluate('window.__boom.UI.pickChar(11)'); B.click('#b-join'); B.fill('#code', code.lower()); B.click('#b-go'); B.wait_for_function("window.__boom.Game.mode==='client'", timeout=60000); time.sleep(1.0)
    def pump(n=4, d=0.3):
        for i in range(n):
            (A if i % 2 == 0 else B).bring_to_front(); time.sleep(d)
    def until(pg, cond, t=60):
        t0 = time.time()
        while time.time() - t0 < t:
            if pg.evaluate(cond): return True
            pump(2, 0.2)
        print('TIMEOUT', cond); return False
    B.bring_to_front(); B.click('#b-ready'); pump(4)
    A.evaluate("Object.assign(window.__boom.Game.opt,{map:7,bots:0}); window.__boom.UI.sig.lobby=''"); until(A, "!document.getElementById('b-start').disabled", 20)
    A.bring_to_front(); A.click('#b-start'); time.sleep(0.8); A.evaluate("window.__boom.Sim.phT=0.01"); until(A, "window.__boom.V.ph==='play'"); until(B, "window.__boom.V.ph==='play'")
    print('host slots', A.evaluate("JSON.stringify(window.__boom.V.slots.filter(s=>s.k!=='-').map(s=>[s.i,s.k,s.nm,s.ch,s.x,s.y]))"), 'guest myI', B.evaluate("window.__boom.Net.myI"), 'map', A.evaluate("window.__boom.V.map"))
    G = A.evaluate("Array.from(window.__boom.V.grid)")
    for y in range(11): print(''.join(str(G[y*13+x]) for x in range(13)))
    A.evaluate("window.__FMS=%f" % FMS)
    gi = B.evaluate("window.__boom.Net.myI")
    for (me, d, opp, label) in [((2,4),3,(6,4),'straight street'), ((2,4),3,(4,3),'turn up at x=4'), ((0,0),0,(2,2),'corner (0,0) facing down, host at (2,2)'), ((6,4),1,(4,6),'street -> down x=4 -> (4,6)')]:
        if time.time()-T0 > 230: print('out of time'); break
        A.evaluate("(()=>{const b=window.__boom,V=b.V; V.el=0.5; V.bombs.length=0; V.flames.length=0; const g=V.slots[%d], h=V.slots[0]; if(V.grid[%d]===2) V.grid[%d]=0; g.x=%d; g.y=%d; g.d=%d; g._cdT=0; g._invT=b.Sim.time+99; h.al=1; h.x=%d; h.y=%d; b.Game.me.x=%d; b.Game.me.y=%d; h._invT=0; h.shield=0; window.__henLog.length=0; })()" % (gi, opp[1]*13+opp[0], opp[1]*13+opp[0], me[0], me[1], d, opp[0], opp[1], opp[0], opp[1]))
        B.evaluate("(()=>{const m=window.__boom.Game.me; m.x=%d; m.y=%d; m.d=%d; window.__henLog.length=0; })()" % (me[0], me[1], d)); pump(4, 0.25)
        A.evaluate("window.__boom.V.slots[0]._invT=0; window.__boom.V.slots[%d]._cdT=0" % gi); pump(2, 0.2)
        B.bring_to_front(); time.sleep(0.2); B.keyboard.press('KeyE'); time.sleep(0.3)
        ok = until(A, "window.__henLog.length>0", 8)
        if ok: until(A, "!window.__boom.V.bombs.some(q=>q.hen)", 60); pump(6, 0.25)
        LA = A.evaluate("window.__henLog.slice()"); LB = B.evaluate("window.__henLog.slice()"); hal = A.evaluate("window.__boom.V.slots[0].al")
        gpos = A.evaluate("JSON.stringify([window.__boom.V.slots[%d].x, window.__boom.V.slots[%d].y, window.__boom.V.slots[%d].d])" % (gi, gi, gi))
        moved = sum(abs(LA[i][2]-LA[i-1][2])+abs(LA[i][3]-LA[i-1][3]) for i in range(1, len(LA)))
        print('%s [%s] guest%s d%d host%s | spawned=%s host-died=%s life=%.2fs moved(net path incl. jitter)=%.2f guestPosOnHost=%s' % ('PASS' if (LA and not hal) else 'FAIL', label, me, d, opp, bool(LA), not hal, (LA[-1][0]-LA[0][0]) if LA else 0, moved, gpos))
        print('   host sim traj (x,y every 6 frames):', tr(LA)[:30]); print('   guest snapshot traj (x,y):', tr(LB)[:30]); print('   guest rendered mesh (x,y):', tr(LB, (4,5))[:30])
        A.evaluate("window.__boom.V.slots[0].al=1; if(window.__boom.V.ph!=='play'){window.__boom.V.ph='play'}"); pump(2,0.2)
    print('\n'.join(l for l in logs if 'GL Driver' not in l and 'ERR_FAILED' not in l and 'rror' in l)[:600])
    b.close()
