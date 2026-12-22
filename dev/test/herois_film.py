# Filma o jogo com relogio controlado e monta tiras de quadros. python3 test/herois_film.py <pasta de saida> <cenas separadas por virgula> [heroi=0] [mapa=7] [fps=60] [q=1]
# cenas: idle run turn bomb power stun pick conv ice burn win lose
import sys, os, json, base64; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = sys.argv[1]; os.makedirs(out, exist_ok=True); scenes = sys.argv[2].split(',')
opt = dict(a.split('=') for a in sys.argv[3:]); CH = int(opt.get('heroi', 0)); MAP = int(opt.get('mapa', 7)); FPS = int(opt.get('fps', 60)); Q = opt.get('q', '1'); TAG = opt.get('tag', '')
JS = """(()=>{ const real=window.requestAnimationFrame.bind(window); const F=window.__film={q:[],man:false,vt:0,ms:1000/%d};
 window.requestAnimationFrame=cb=>{ if(F.man){ F.q.push(cb); return 1; } return real(t=>{ F.vt=t; cb(t); }); };
 F.go=()=>{ F.man=true; };
 F.tick=()=>{ F.vt+=F.ms; const q=F.q; F.q=[]; for(const c of q) c(F.vt); };
 F.skip=n=>{ const B=window.__boom,G=B.G,o=G.comp; G.comp={render(){},setSize(){},dispose(){}}; for(let i=0;i<n;i++){ if(F.hook) F.hook(); F.tick(); } G.comp=o; };
 // tira: n quadros, um a cada "every" passos; opts: el (elevacao), d (distancia), i (jogador), w,h, cols
 F.strip=(n,every,o)=>{ const B=window.__boom,G=B.G,D=B.charShot.dbg(),V3=D.cam.position.constructor; const cw=o.w||150,ch=o.h||190,cols=o.cols||n,cv=document.createElement('canvas'); cv.width=cw*cols; cv.height=ch*Math.ceil(n/cols); const x=cv.getContext('2d');
   const old=G.comp; for(let k=0;k<n;k++){ for(let e=0;e<every;e++){ const last=e===every-1; G.comp={setSize(){},dispose(){},render(){ if(!last) return; const c=G.chars[o.i||0]; if(o.hen) for(const q of G.bombs.values()) if(q.hen) o.at=[q.g.position.x,q.g.position.z]; const g=(o.at?{x:o.at[0],z:o.at[1]}:c.g.position), cam=D.cam, P=cam.position.clone(), Q0=cam.quaternion.clone(), asp=cam.aspect, fov=cam.fov;
       if(!o.game){ const d=o.d||5, el=o.el==null?1.15:o.el, az=o.az||0; cam.aspect=cw/ch; cam.fov=o.fov||26; cam.updateProjectionMatrix(); cam.position.set(g.x+Math.sin(az)*Math.cos(el)*d,0.75+Math.sin(el)*d,g.z+Math.cos(az)*Math.cos(el)*d); cam.lookAt(g.x,o.ly||0.75,g.z); cam.updateMatrixWorld(); }
       D.ren.render(D.scene,cam); const S=D.ren.domElement; const dx=(k%%cols)*cw, dy=((k/cols)|0)*ch;
       if(!o.game){ const sh=S.height, sw=S.width; x.drawImage(S,0,0,sw,sh,dx,dy,cw,ch); } else { const v=new V3(g.x,0.6,g.z).project(cam), px=(v.x+1)/2*S.width, py=(1-v.y)/2*S.height, r=o.r||60; x.drawImage(S,px-r*cw/ch,py-r,2*r*cw/ch,2*r,dx,dy,cw,ch); }
       cam.position.copy(P); cam.quaternion.copy(Q0); cam.aspect=asp; cam.fov=fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); x.fillStyle='#fff'; x.font='11px sans-serif'; x.fillText(String(k),dx+3,dy+12); }}; if(F.hook) F.hook(); F.tick(); } } G.comp=old; return cv.toDataURL('image/png'); }; })()""" % FPS
def until(pg, cond, t=100):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.2)
    print('TIMEOUT', cond); return False
with sync_playwright() as p:
    b = launch(p); logs=[]
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','%s');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.ch','%d')}catch(e){}" % (Q, CH)); ctx.add_init_script(JS)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 90); E = pg.evaluate
    E("window.__boom.Game.qLock=true; window.__boom.Game.ch=%d; document.getElementById('b-solo').click()" % CH); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(0.4)
    E("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % MAP); until(pg, "window.__boom.V.ph==='count'"); E("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(0.3)
    E("window.__film.go()"); time.sleep(0.3)
    E("""()=>{const b=window.__boom,V=b.V; window.__film.hook=()=>{ if(!window.__film.free){ V.el=Math.min(V.el,window.__film.el||1); V.t=119; } for(const s of V.slots) if(s.bot){s.bot.t=999;s.bot.path=[];s.m=0;} }; V.slots[0].ch=%d; b.Game.ch=%d; }""" % (CH, CH))
    def put(x, y, d=0, clear=True):
        E("""([x,y,d,c])=>{const b=window.__boom,V=b.V,s=V.slots[0]; V.bombs.length=0; V.flames.length=0; if(c) for(let k=0;k<143;k++) if(V.grid[k]===2) V.grid[k]=0; s.x=x;s.y=y;s.d=d;b.Game.me.x=x;b.Game.me.y=y;b.Game.me.d=d; s._stunT=0; s._cdT=0; s.cd=0; s._invT=0; }""", [x, y, d, clear])
        E("window.__film.skip(20)")
    def film(name, n, every, **o):
        u = E("([n,e,o])=>window.__film.strip(n,e,o)", [n, every, o]); f = os.path.join(out, name + TAG + '.png'); open(f, 'wb').write(base64.b64decode(u.split(',')[1])); print(f)
    K = {0: 'ArrowDown', 1: 'ArrowLeft', 2: 'ArrowUp', 3: 'ArrowRight'}; e60 = lambda k: max(1, round(k * FPS / 60))
    mid = (6, 4)
    for sc in scenes:
        if sc == 'idle': put(*mid); film('idle', 12, e60(12), d=4.2, el=0.9, cols=6); film('idle_game', 4, e60(20), game=1, r=70, w=140, h=140)
        if sc == 'run':
            for d in range(4):
                put(*((3, 4) if d == 3 else (9, 4) if d == 1 else (6, 2) if d == 0 else (6, 8))); pg.keyboard.down(K[d]); E("window.__film.skip(%d)" % e60(14)); film('run%d' % d, 8, e60(3), d=4.2, el=0.9 if d != 3 else 0.35); pg.keyboard.up(K[d])
        if sc == 'turn':
            put(3, 4, 3); pg.keyboard.down(K[3]); E("window.__film.skip(%d)" % e60(20)); pg.keyboard.up(K[3]); pg.keyboard.down(K[1]); film('turn', 12, e60(2), d=4.2, el=0.9); pg.keyboard.up(K[1]); film('stop', 10, e60(3), d=4.2, el=0.5)
        if sc == 'bomb':
            put(*mid); pg.keyboard.press('Space'); film('bomb', 12, e60(3), d=4.4, el=0.7); film('fear', 8, e60(10), d=4.4, el=0.9)
        if sc == 'power':
            put(3, 4, 3); pg.keyboard.press('KeyE'); film('power', 14, e60(4), d=4.8, el=0.8, cols=7)
        if sc == 'hen':
            put(3, 4, 3); E("(()=>{const V=window.__boom.V,o=V.slots[1]; o.al=1;o.x=9;o.y=4;})()"); pg.keyboard.press('KeyE'); film('hen', 16, e60(5), d=3.4, el=0.7, hen=1, cols=8, at=[-2, -1])
        if sc == 'stun':
            put(*mid); E("(()=>{const b=window.__boom; b.V.slots[0]._stunT=b.Sim.time+1.5})()"); film('stun', 12, e60(6), d=4.2, el=0.9, cols=6)
        if sc == 'pick':
            put(4, 4, 3); E("window.__boom.V.pus.push({x:5,y:4,type:0})"); pg.keyboard.down(K[3]); E("window.__film.skip(%d)" % e60(10)); film('pick', 12, e60(3), d=4.4, el=0.8); pg.keyboard.up(K[3])
        if sc == 'conv': put(4, 4, 0); film('conv', 10, e60(5), d=4.4, el=0.7)
        if sc == 'ice': put(3, 2, 3); pg.keyboard.down(K[3]); E("window.__film.skip(%d)" % e60(22)); pg.keyboard.up(K[3]); film('ice', 10, e60(3), d=4.4, el=0.7)
        if sc == 'burn': put(*mid); E("window.__boom.V.slots[0]._invT=0; window.__boom.kill(window.__boom.V.slots[0],1)"); film('burn', 32, e60(6), d=5.4, el=1.0, cols=8)
        if sc in ('win', 'lose', 'champ'):
            put(*mid)
            if sc == 'champ': E("window.__boom.V.slots[0].w=window.__boom.V.wn-1")
            E("window.__film.free=1; (()=>{const b=window.__boom; b.V.slots.forEach((s,i)=>{ if(s.al&&i!==%d) b.kill(s,%d); }); })()" % ((1, 1) if sc == 'lose' else (0, 0))); E("window.__film.skip(%d)" % e60(20))
            seen = False
            if sc == 'champ':
                for _ in range(120):
                    if E("window.__boom.V.ph==='mend'"): break
                    E("window.__film.skip(%d)" % e60(12))
                E("window.__film.skip(%d)" % e60(40)); film('champ', 8, e60(12), d=6.5, el=0.6, w=190, h=230); pg.screenshot(path=out + '/champ_ui.png'); film('champ_game', 3, e60(12), game=1, r=230, w=260, h=300); continue
            for _ in range(90):
                r = E("window.__boom.G.replay?1:0"); w = E("window.__boom.G.chars.some(c=>c&&c.wasWin)")
                if r: seen = True
                if seen and not r and w: break
                E("window.__film.skip(%d)" % e60(12))
            print('replay visto', seen, E("window.__boom.V.ph"))
            film(sc, 24, e60(5), d=5.4, el=0.6, cols=8, i=1 if sc == 'lose' else 0); film(sc + '_game', 6, e60(12), game=1, r=230, w=260, h=300)
    print('err', E("window.__boomErr||null"), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:4], 'calls', E("window.__boom.charShot.dbg().ren.info.render.calls")); b.close()
