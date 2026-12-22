# Filma efeitos quadro a quadro com relogio virtual (60 Hz). python3 test/efx.py <saida> <mapa> <q> <cenarios,...> [land]
import sys, os, json, base64; sys.path.insert(0, os.path.dirname(__file__))
from run import *
OUT = os.path.join(ROOT, 'test', 'efx'); os.makedirs(OUT, exist_ok=True)
RAF = """(()=>{ let q=[], vt=null; const raf=window.requestAnimationFrame.bind(window); window.__man=false;
 window.requestAnimationFrame=cb=>{ if(window.__man){ q.push(cb); return 1; } return raf(n=>{ if(window.__man){ q.push(cb); return; } vt=vt==null?n:vt+16.667; cb(vt); }); };
 window.__step=(ms)=>{ const a=q; q=[]; vt+=ms; for(const cb of a) cb(vt); return a.length; }; })()"""
PRE = """window.__S={}; (()=>{ const B=window.__boom,V=B.V,G=B.G,S=B.Sim; const N=143, id=(x,y)=>y*13+x;
 window.F={ at(L){ L=L.slice(); window.__each=t=>{ while(L.length&&t>=L[0][0]){ const a=L.shift(); typeof a[1]==='string'?F.key(a[1]):a[1](); } }; }, key(c){ for(const e of ['keydown','keyup']) document.body.dispatchEvent(new KeyboardEvent(e,{code:c,bubbles:true})); }, clear(keep){ V.el=1; V.t=100; V.ph='play'; V.win=-1; S.endT=0; S.dropT=S.time+99; for(const s of V.slots){ s.al=1; s.dashT=0; s.shield=0; s.sw=0; s.stun=0; s._stunT=0; s._cdT=0; s.cd=0; s.curse=0; } for(let y=0;y<11;y++)for(let x=0;x<13;x++){ if(x&1&&y&1) continue; if(!keep||!keep.some(k=>k[0]===x&&k[1]===y)) V.grid[id(x,y)]=0; else V.grid[id(x,y)]=2; } S.burn.clear(); V.pus.length=0; V.bombs.length=0; V.flames.length=0; G.epoch=-1; },
  me(x,y,d){ const s=V.slots[0]; s.x=x;s.y=y;s.d=d; B.Game.me.x=x;B.Game.me.y=y;B.Game.me.d=d; s._cdT=0; s.cd=0; },
  op(i,x,y){ const o=V.slots[i]; o.x=x;o.y=y; }, inv(on){ for(const s of V.slots){ s._invT=on?S.time+999:0; if(s.bot){s.bot.t=999;s.bot.path=[];} s.m=0; } },
  noinv(){ for(const s of V.slots){ s._invT=0; } },
  bomb(x,y,type,fuse,range,ex){ const b=Object.assign({id:S.nextId++,x,y,o:0,fuse,range,pierce:type===5?1:0,type,sl:-1,slSpd:0,fly:null},ex||{}); V.bombs.push(b); return b; },
  hero(i,k){ const c=%s.indexOf(k); V.slots[i].ch=c; if(i===0) B.Game.ch=c; },
  sheet(w,h,cols,n){ const c=document.createElement('canvas'); c.width=w*cols; c.height=h*Math.ceil(n/cols); this.sc=c; this.sx=c.getContext('2d'); this.w=w;this.h=h;this.cols=cols;this.k=0; },
  snap(x0,y0,x1,y1,label){ const src=document.getElementById('c'), W=src.width,H=src.height, r=(this.k/this.cols)|0,c=this.k%%this.cols; this.k++; this.sx.drawImage(src,x0*W,y0*H,(x1-x0)*W,(y1-y0)*H,c*this.w,r*this.h,this.w,this.h); this.sx.fillStyle='#fff'; this.sx.font='bold 14px sans-serif'; this.sx.strokeStyle='#000'; this.sx.lineWidth=3; this.sx.strokeText(label,c*this.w+5,r*this.h+16); this.sx.fillText(label,c*this.w+5,r*this.h+16); },
  run(ts,box,every){ let t=0,j=0; const st=[]; while(j<ts.length){ window.__step(16.667); t+=16.667; if(window.__each) window.__each(t); const D=G.dbg; if(D) st.push([D.P.n,D.qn,D.qa,D.fl]); if(t>=ts[j]-8){ this.snap(box[0],box[1],box[2],box[3],Math.round(t)+'ms'); j++; } } this.st=st; return st.reduce((a,b)=>a.map((v,i)=>Math.max(v,b[i])),[0,0,0,0]); } }; })()"""
import re
KS = [int(k) for k in re.findall(r"cd: [\d.]+, k: (\d+)", open(os.path.join(ROOT,'src','01-core.js'), encoding='utf-8').read())]
def until(pg, cond, t=120):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(cond): return True
        time.sleep(0.2)
    print('TIMEOUT', cond); return False
def start(b, m, q, vw=390, vh=800, dsf=1.2, extra='', logs=None):
    ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=dsf, reduced_motion='reduce' if 'rm' in extra else 'no-preference'); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','%d');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}" % q); ctx.add_init_script(RAF)
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000)
    until(pg, "window.__boom.MD.ready", 90)
    pg.evaluate("window.__boom.Game.qLock=true; document.getElementById('b-solo').click()"); until(pg, "window.__boom.V.ph==='lobby'"); time.sleep(0.3)
    pg.evaluate("window.__boom.Game.opt.map=%d; document.getElementById('b-start').click()" % m); until(pg, "window.__boom.V.ph==='count'"); pg.evaluate("window.__boom.Sim.phT=0.01"); until(pg, "window.__boom.V.ph==='play'"); time.sleep(0.4)
    pg.evaluate("window.__man=true"); time.sleep(0.3); pg.evaluate(PRE % json.dumps(KS)); return pg
def save(pg, name):
    d = pg.evaluate("F.sc.toDataURL('image/jpeg',0.88)"); f = os.path.join(OUT, name+'.jpg'); open(f,'wb').write(base64.b64decode(d.split(',')[1])); return f
BOX = [0.1, 0.22, 0.9, 0.62]
# nome: (js de preparo, tempos, caixa, colunas)
SC = {
 'boom': ("F.clear([[8,4],[4,4]]);F.inv(1);F.me(6,8,0);F.bomb(6,4,0,0.2,3)", [180,200,217,250,300,400,500,600,700,800,867,950,1100,1300,1700,2300], None),
 'types': ("F.clear();F.inv(1);F.me(6,9,0);F.bomb(2,2,0,1.2,1);F.bomb(6,2,1,1.2,1);F.bomb(10,2,3,1.2,1);F.bomb(2,6,4,1.2,1);F.bomb(6,6,5,1.2,1);F.bomb(10,6,6,1.2,1)", [150,600,1000,1180,1230,1300,1500,1750], [0,0.2,1,0.75]),
 'atom': ("F.clear([[8,4],[4,4],[2,6],[6,6]]);F.inv(1);F.me(6,8,0);F.bomb(6,4,5,0.25,20)", [200,250,267,300,400,550,750,850,950,1200,1700,2400], [0,0.15,1,0.8]),
 'chain': ("F.clear();F.inv(1);F.me(6,10,0);for(let y=0;y<9;y+=2)for(let x=0;x<13;x+=4)F.bomb(x,y,0,0.3+x*0.01,7)", [250,320,350,400,500,650,850,1000,1300,1800,2300,2800], [0,0.1,1,0.8]),
 'blocks': ("F.clear([[4,4],[6,2],[8,4],[6,6],[4,2],[8,2]]);F.inv(1);F.me(6,8,0);F.bomb(6,4,0,0.1,2)", [80,117,150,200,280,380,500,650,800,1000,1300,1600], [0.15,0.25,0.85,0.6]),
 'powA': ("F.clear();F.hero(0,12);F.inv(0);F.noinv();F.me(2,4,3);F.op(1,12,0);F.at([[90,'KeyE']])", [120,250,450,700,950,1150,1220,1300,1450,1600,1700,2000], [0,0.25,1,0.65]),
 'ray': ("F.clear([[7,4]]);F.hero(0,12);F.inv(0);F.me(2,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [120, 250, 450, 700, 950, 1150, 1220, 1300, 1450, 1600, 1700, 2000], [0, 0.25, 1, 0.65]),
 'bomb3': ("F.clear();F.hero(0,13);F.inv(0);F.me(2,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [120, 200, 300, 400, 500, 650, 680, 750], [0, 0.25, 1, 0.65]),
 'throw': ("F.clear([[5,4]]);F.hero(0,1);F.inv(0);F.me(2,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [120, 200, 300, 400, 500, 650, 680, 750], [0, 0.25, 1, 0.65]),
 'blink': ("F.clear([[4,4]]);F.hero(0,6);F.inv(0);F.me(3,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [100, 120, 150, 200, 300, 400, 550, 700], [0, 0.25, 1, 0.65]),
 'shield': ("F.clear();F.hero(0,5);F.inv(0);F.me(6,4,0);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE'],[800,()=>F.bomb(6,4,0,0.01,2)]])", [120, 200, 300, 500, 800, 833, 900, 1000, 1200, 1500, 1700, 2000], [0.1, 0.25, 0.9, 0.65]),
 'breath': ("F.clear([[6,4]]);F.hero(0,19);F.inv(0);F.me(4,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[620,'KeyE']])", [600, 650, 700, 750, 850, 950, 1050, 1120, 1170, 1250, 1400, 1700], [0.15, 0.25, 0.85, 0.6]),
 'hat': ("F.clear([[5,4],[7,4],[6,3],[6,5]]);F.hero(0,21);F.inv(0);F.me(6,4,0);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [100, 150, 200, 280, 350, 400, 430, 480, 600, 750, 1000, 1300], [0.15, 0.25, 0.85, 0.6]),
 'swallow': ("F.clear();F.hero(0,16);F.inv(0);F.me(4,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.bomb(5,4,0,2.4,3);F.at([[90,'KeyE'],[900,'KeyE']])", [80, 117, 150, 220, 400, 890, 930, 1000, 1150, 1350, 1500, 2300], [0, 0.25, 1, 0.65]),
 'rico': ("F.clear();F.hero(0,18);F.inv(0);F.me(2,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [150, 400, 800, 1300, 1550, 1600, 1700, 2000, 2800, 3000, 3100, 3300], [0, 0.25, 1, 0.65]),
 'clone': ("F.clear([[9,4]]);F.hero(0,15);F.inv(0);F.me(4,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.at([[90,'KeyE']])", [150, 400, 900, 1400, 1900, 2500, 2560, 2600, 2700, 2900, 3200, 3600], [0, 0.25, 1, 0.65]),
 'hen': ("F.clear();F.hero(0,20);F.inv(0);F.me(4,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.op(1,8,4);F.at([[90,'KeyE']])", [150, 400, 900, 1300, 1500, 1700, 1900, 2100, 2250, 2400, 2600, 2900], [0, 0.25, 1, 0.65]),
 'pick': ("F.clear();F.hero(0,12);F.inv(0);F.me(4,4,3);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;window.__boom.V.pus.push({x:5,y:4,type:10,fresh:0.35},{x:6,y:4,type:0,fresh:0.35},{x:7,y:4,type:11,fresh:0.35},{x:8,y:4,type:7,fresh:0.35});window.__boom.V.slots[1].maxB=3;F.op(1,10,4);const M=x=>()=>{window.__boom.V.slots[0].x=x;window.__boom.Game.me.x=x};F.at([[400,M(5)],[900,M(6)],[1400,M(7)],[1900,M(8)]])", [380, 420, 470, 530, 620, 750, 930, 1000, 1430, 1500, 1930, 2050], [0, 0.25, 1, 0.65]),
 'close': ("F.clear();F.hero(0,12);F.inv(0);F.me(6,6,0);for(let i=1;i<6;i++)F.op(i,12,i<3?0:10);window.__boom.V.slots[1]._cdT=0;F.bomb(4,4,0,2.3,1);F.bomb(6,4,1,2.3,1);F.bomb(8,4,3,2.3,1);F.bomb(4,2,6,2.3,1);F.bomb(6,2,5,2.3,1);F.bomb(8,2,4,2.3,1)", [200, 900, 1700, 2150], [0.2, 0.28, 0.8, 0.52]),
 'items': ("F.clear();F.inv(1);F.me(4,8,0);for(let k=0;k<15;k++){V0=window.__boom.V;V0.pus.push({x:(k%5)*2+2,y:((k/5)|0)*2+2,type:k,fresh:9,o:1})}", [100,300,600], [0,0.2,1,0.75]),
}
if __name__ == '__main__':
    out, m, q, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(','); land = 'land' in sys.argv; t0=time.time()
    with sync_playwright() as p:
        b = launch(p); logs=[]; pg = start(b, m, q, *((800,390) if land else (390,800)), extra=' '.join(sys.argv[5:]), logs=logs)
        for n in names:
            js, ts, box = SC[n]; box = box or [0.1,0.25,0.9,0.65]
            if land: box=[0.2,0,0.8,1]
            pg.evaluate('window.__each=null'); pg.evaluate(js); pg.evaluate("window.__step(16.667);window.__step(16.667)")
            asp=(box[2]-box[0])*(800 if land else 390)/((box[3]-box[1])*(390 if land else 800)); w=300; h=int(w/asp)
            pg.evaluate("F.sheet(%d,%d,4,%d)" % (w,h,len(ts))); r=pg.evaluate("F.run(%s,%s)" % (json.dumps(ts), json.dumps(box))); f=save(pg, out+'_'+n); print(n, 'max[P,qN,qA,FL]', r, 'calls', pg.evaluate("window.__boom.G.ri.render.calls"), f, '%.0fs'%(time.time()-t0))
        print('err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
