# Galinha-bomba em condicoes reais. python3 test/hen2.py <mapa> <ms por quadro: 0 = natural, 16.667 = celular 60 Hz> <modo: grid|s1|s2|s3|s4> [seg]
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from run import *
m = int(sys.argv[1]); FMS = float(sys.argv[2]); MODE = sys.argv[3]; T0 = time.time()
RAF = """(()=>{ const FMS=%f, raf=window.requestAnimationFrame.bind(window); let vt=null; window.__henLog=[]; window.__dts=[]; let lastReal=0;
 window.requestAnimationFrame=cb=>raf(now=>{ if(FMS>0){ vt=vt==null?now:vt+FMS; } else vt=now; if(lastReal) window.__dts.push(now-lastReal); lastReal=now; if(window.__dts.length>4000) window.__dts.shift(); cb(vt);
   try{ const B=window.__boom; if(B&&B.V.ph==='play'){ for(const b of B.V.bombs) if(b.hen||b.type===9) window.__henLog.push([+B.Sim.time.toFixed(3),b.id,+b.x.toFixed(3),+b.y.toFixed(3),b.hx,b.hy,+b.fuse.toFixed(2)]); } }catch(e){} }); })()""" % FMS
def until(pg, cond, t=150):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.2)
    print('TIMEOUT', cond); return False
def summarize(log):
    # log: [t,id,x,y,hx,hy,fuse] -> amostras a cada ~0.15 s + maior tempo parado
    if not log: return 'NO CHICKEN', 0, 0
    out=[]; lt=-9; still=0; mx=0; px=None; t_prev=log[0][0]; moved=0
    for r in log:
        if r[0]-lt>=0.15: out.append((round(r[0]-log[0][0],2), r[2], r[3])); lt=r[0]
        if px is not None:
            d=abs(r[2]-px[0])+abs(r[3]-px[1])
            if d<0.045: still+=r[0]-t_prev
            else: still=0
            moved+=d; mx=max(mx,still)
        px=(r[2],r[3]); t_prev=r[0]
    out.append((round(log[-1][0]-log[0][0],2), log[-1][2], log[-1][3]))
    return out, round(mx,2), round(moved,2)
with sync_playwright() as p:
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 300, 'height': 500}, has_touch=True, is_mobile=True); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.ch','11')}catch(e){}")
    ctx.add_init_script(RAF)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 90); time.sleep(0.5)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(0.5)
    pg.evaluate("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % m); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(0.5)
    E = lambda s: pg.evaluate(s)
    print('loaded in %.0fs; map %d; frame ms %s' % (time.time()-T0, m, FMS or 'natural'))
    G = E("Array.from(window.__boom.V.grid)"); GW, GH = 13, 11; g = lambda x,y: G[y*GW+x] if 0<=x<GW and 0<=y<GH else 9
    for y in range(GH): print(''.join(str(G[y*GW+x]) for x in range(GW)))
    DX=[0,-1,0,1]; DY=[1,0,-1,0]
    def bfs(sx,sy):
        D={(sx,sy):0}; Q=[(sx,sy)]
        for (x,y) in Q:
            for d in range(4):
                n=(x+DX[d],y+DY[d])
                if n in D or g(*n) not in (0,2): continue
                D[n]=D[(x,y)]+1; Q.append(n)
        return D
    def trial(me, d, opp, extra='', keepfuse=True, label='', others=None):
        if others is None: others = max([(0,0),(12,0),(0,10),(12,10)], key=lambda c: min(abs(c[0]-me[0])+abs(c[1]-me[1]), abs(c[0]-opp[0])+abs(c[1]-opp[1])))
        if time.time()-T0 > 255: return None
        E("""(()=>{const b=window.__boom,V=b.V; V.el=0.5; V.bombs.length=0; V.flames.length=0; for(const s of V.slots){s._invT=b.Sim.time+99; s._stunT=0; if(s.bot){s.bot.t=999;s.bot.path=[];} s.m=0;} const s=V.slots[0]; s.x=%d;s.y=%d;s.d=%d; b.Game.me.x=%d;b.Game.me.y=%d;b.Game.me.d=%d; s._cdT=0; s.cd=0;
          V.slots.forEach((q,i)=>{ if(i>1&&q.al){q.x=%d;q.y=%d;} }); const o=V.slots[1]; o.al=1; o.x=%d;o.y=%d; o._invT=0; o.shield=0; %s; window.__henLog.length=0; window.__dts.length=0; })()""" % (me[0],me[1],d,me[0],me[1],d,others[0],others[1],opp[0],opp[1],extra))
        time.sleep(0.15); E("window.__boom.V.slots[1]._invT=0"); t_fire = E("window.__boom.Sim.time")
        pg.keyboard.press('KeyE')
        ok = until(pg, "window.__henLog.length>0 || window.__boom.Sim.time > %f" % (t_fire+0.5), 30)
        spawned = E("window.__henLog.length>0"); cd = E("window.__boom.V.slots[0].cd")
        if spawned: until(pg, "!window.__boom.V.bombs.some(b=>b.hen||b.type===9)", 60); until(pg, "window.__boom.Sim.time > %f" % (E("window.__boom.Sim.time")+0.7), 30)
        log = E("window.__henLog.slice()"); dts = E("window.__dts.slice()"); alive = E("window.__boom.V.slots[1].al"); meal = E("window.__boom.V.slots[0].al")
        tr, still, moved = summarize(log); sp = (log[0][2], log[0][3]) if log else None
        dh = bfs(round(sp[0]), round(sp[1])).get(tuple(opp), -1) if sp else None
        res = 'KILL' if not alive else 'no-kill'
        verdict = 'PASS' if (spawned and not alive) else 'FAIL'
        avg = sum(dts)/len(dts) if dts else 0
        print('%s [%s] me%s d%d opp%s front=%d spawned=%s cd=%.1f henDist=%s life=%.2fs moved=%.2f maxStill=%.2fs %s realFrame=%.0fms\n     traj(t,x,y)=%s' % (verdict, label, me, d, opp, g(me[0]+DX[d], me[1]+DY[d]), spawned, cd or 0, dh, (log[-1][0]-log[0][0]) if log else 0, moved, still, res, avg, tr))
        E("window.__boom.V.slots[1].al=1; window.__boom.V.slots[0].al=1; if(window.__boom.V.ph!=='play') window.__boom.V.ph='play'")
        return verdict
    def pick_opps(sp, me, n=2, dmin=2, dmax=4):
        D = bfs(*sp); c = [(k,v) for k,v in D.items() if dmin<=v<=dmax and g(*k)==0 and k!=tuple(me) and k[0]!=sp[0] and k[1]!=sp[1]]
        c.sort(key=lambda kv:(-kv[1], kv[0])); out=[]
        for k,v in c:
            if all(abs(k[0]-o[0])+abs(k[1]-o[1])>1 for o in out): out.append(k)
            if len(out)>=n: break
        if len(out)<n:
            c2 = [(k,v) for k,v in D.items() if dmin<=v<=dmax and g(*k)==0 and k!=tuple(me) and k not in out]; c2.sort(key=lambda kv:-kv[1]); out += [k for k,v in c2][:n-len(out)]
        return out
    if MODE == 's1':
        cells = [(0,0),(12,0),(0,10),(12,10),(0,4),(6,4),(3,4),(10,4),(6,0),(6,10)]
        if len(sys.argv) > 4: cells = cells[int(sys.argv[4]):]
        for me in cells:
            ds = [d for d in range(4) if g(me[0]+DX[d], me[1]+DY[d])==0]
            if not ds: print('no free facing at', me); continue
            d = ds[0]; sp = (me[0]+DX[d], me[1]+DY[d])
            for opp in pick_opps(sp, me, 2): 
                if trial(me, d, opp, label='s1') is None: break
    if MODE in ('s2','s23'):   # frente bloqueada: pilar, bloco, parede
        done=set()
        for me in [(0,0),(12,10),(0,4),(6,4),(2,4),(4,4),(1,4),(6,0),(0,2),(2,0),(12,8)]:
            if g(*me)!=0: continue
            for d in range(4):
                f = g(me[0]+DX[d], me[1]+DY[d])
                if f in (1,2,9) and f not in done:
                    done.add(f); opps = pick_opps(me, me, 1, 2, 3)
                    if opps: trial(me, d, opps[0], label='s2 front=%s' % {1:'pillar',2:'block',9:'wall'}[f])
        # frente ocupada por bomba e por jogador
        me=(6,4); trial(me, 3, (9,4), extra="V.bombs.push({id:b.Sim.nextId++,x:7,y:4,o:0,fuse:9,range:1,pierce:0,type:0,sl:-1,slSpd:0,fly:null})", label='s2 front=bomb')
        trial(me, 3, (7,4), label='s2 front=opponent(adjacent)')
        trial(me, 3, (9,4), extra="V.bombs.push({id:b.Sim.nextId++,x:7,y:4,o:0,fuse:9,range:1,pierce:0,type:0,sl:-1,slSpd:0,fly:null},{id:b.Sim.nextId++,x:6,y:4,o:0,fuse:9,range:1,pierce:0,type:0,sl:-1,slSpd:0,fly:null})", label='s2 front=bomb AND bomb under me')
    if MODE in ('s3','s23'):
        # bomba no corredor entre a galinha e o alvo (rua y=4), dono entre a galinha e o alvo
        trial((2,4), 3, (6,4), extra="V.bombs.push({id:b.Sim.nextId++,x:5,y:4,o:1,fuse:9,range:1,pierce:0,type:0,sl:-1,slSpd:0,fly:null})", label='s3 bomb at (5,4) between')
        trial((2,4), 3, (6,4), extra="V.bombs.push({id:b.Sim.nextId++,x:4,y:4,o:1,fuse:9,range:1,pierce:0,type:0,sl:-1,slSpd:0,fly:null})", label='s3 bomb at (4,4) right in front of chicken')
        trial((4,4), 1, (7,4), label='s3 owner between: me(4,4) facing left, chicken (3,4), opp (7,4)')
        trial((4,4), 1, (6,4), label='s3 owner between, closer')
        trial((0,0), 3, (0,2) if g(0,2)==0 else (0,1), label='s3 corner, owner between')
        trial((2,4), 3, (6,4), label='s3 control: no bomb'); trial((12,10), 1, (12,9), label='s3 corner, owner cell on the path'); trial((12,10), 1, (12,8), label='s3 corner, owner cell on the path, 2 away')
    if MODE == 's4':   # bots soltos; dispara sempre que a recarga deixa (recarga zerada p/ ter mais amostras)
        dur = float(sys.argv[4]) if len(sys.argv) > 4 else 20; t0 = E("window.__boom.Sim.time"); E("window.__henLog.length=0; window.__dts.length=0"); spots=[(0,0,0),(6,4,1),(0,4,3),(12,4,1)]; k=0; fired=0
        while time.time()-T0 < 250:
            st = E("(()=>{const b=window.__boom,V=b.V; for(const s of V.slots) s._invT=b.Sim.time+99; if(V.ph!=='play') return null; return [b.Sim.time, V.bombs.some(q=>q.hen), V.slots.filter(s=>s.al&&s.i>0).map(s=>[s.i,+s.x.toFixed(1),+s.y.toFixed(1)])] })()")
            if st is None or st[0]-t0 > dur: break
            if not st[1]:
                x,y,d = spots[k % len(spots)]; k+=1
                E("(()=>{const b=window.__boom,V=b.V,s=V.slots[0]; if(V.grid[%d]===0){ s.x=%d;s.y=%d; b.Game.me.x=%d;b.Game.me.y=%d; } s.d=%d; b.Game.me.d=%d; s._cdT=0; s.cd=0; })()" % (y*13+x,x,y,x,y,d,d)); time.sleep(0.1)
                pg.keyboard.press('KeyE'); fired+=1; print('  fire #%d t=%.2f me=(%d,%d) d%d opps=%s' % (fired, st[0]-t0, x,y,d, st[2]))
            time.sleep(0.25)
        log = E("window.__henLog.slice()"); dts = E("window.__dts.slice()"); ids = []
        for r in log:
            if r[1] not in ids: ids.append(r[1])
        print('game time %.1fs, real frame avg %.0fms, chickens %d' % (E("window.__boom.Sim.time")-t0, sum(dts)/max(1,len(dts)), len(ids)))
        for i in ids:
            L=[r for r in log if r[1]==i]; tr, still, moved = summarize(L)
            print('%s hen#%d life=%.2fs moved=%.2f maxStill=%.2fs traj=%s' % ('FAIL' if still>0.5 else 'ok  ', i, L[-1][0]-L[0][0], moved, still, tr))
    print([l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
