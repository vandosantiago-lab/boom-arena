# mortes marcantes (gritao / me ferrei). python3 test/falas3.py  -- antes: grito, "Você vai morrer!", risada de provocacao e musica da vitoria. python3 test/falas2.py
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots'); os.makedirs(out, exist_ok=True); B='window.__boom'
LOG="""(()=>{const b=window.__boom,F=b.Fala,A=b.Au;window.L=[];const o=F.snd.bind(F);F.snd=(id,d)=>{const r=o(id,d);window.L.push([id,!!r,b.V.ph,+performance.now().toFixed(0)]);return r;};const p=A.play.bind(A);A.play=(n,v)=>{if(['die','sizzle','evil','win','lose','trophy'].includes(n))window.L.push(['~'+n+(n==='sizzle'&&A.noScr?'-semgrito':''),1,b.V.ph,+performance.now().toFixed(0)]);return p(n,v);};})()"""
def until(pg, c, t=90):
    t0=time.time()
    while time.time()-t0<t:
        if pg.evaluate(c): return True
        time.sleep(0.05)
    print('TIMEOUT', c); return False

with sync_playwright() as p:
    b=launch(p); logs=[]; ctx=b.new_context(viewport={'width':390,'height':800},has_touch=True,is_mobile=True); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
    pg=newpage(ctx,False,logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr',timeout=150000); until(pg,B+'.MD.ready'); pg.mouse.click(200,300); time.sleep(3)
    pg.evaluate(B+".Au.init();"+B+".Game.qLock=true;document.getElementById('b-solo').click()"); until(pg,B+".V.ph==='lobby'"); time.sleep(1); pg.evaluate(LOG)
    pg.evaluate(B+".Game.opt.wins=9;0")
    first=[True]
    def caso(nm,mp,js,el,shot=None,seg=5,luck=None):
        if not first[0]:
            pg.evaluate("(()=>{const b="+B+";b.V.ph='lobby';b.V.epoch++;})()"); time.sleep(.6)
        first[0]=False
        pg.evaluate(B+".Game.opt.map=%d;document.getElementById('b-start').click()"%mp); until(pg,B+".V.ph==='count'"); time.sleep(.3); pg.evaluate(B+".Sim.phT=0.01"); until(pg,B+".V.ph==='play'"); time.sleep(.3)
        pg.evaluate("(()=>{const b="+B+",V=b.V,F=b.Fala;for(const s of V.slots){s._invT=0;s.inv=0;if(s.bot){s.bot.t=999;s.bot.path=[]}}for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;V.el="+str(el)+";F.last=F.fT=-1e9;F.busy=0;const P=(i,x,y)=>{const s=V.slots[i];s.x=x;s.y=y;if(i===0){b.Game.me.x=x;b.Game.me.y=y}};P(0,0,0);P(1,12,0);P(2,0,10);P(3,12,10);"+(("let k=0;while(!("+luck+"))F.seed=k++;") if luck else '')+js+";L.length=0})()")
        t0=time.time(); sh=False
        while time.time()-t0<seg:
            time.sleep(.1)
            if shot and not sh and pg.evaluate("L.some(x=>x[0]==='ferrei'||x[0]==='gritao')"): time.sleep(.5); pg.screenshot(path=out+'/'+shot+'.png'); sh=True
        print(nm,'|',pg.evaluate("L.map(x=>x[0]+(x[1]?'':'(nao)')+'@'+x[2]).join(' ')"),'| vivos',pg.evaluate(B+".V.slots.map(s=>s.al).join('')"),'| balao',pg.evaluate("document.querySelector('.fala')?.textContent||''"))
    NS="F.luck(1,60)>=35&&F.luck(2,60)>=35&&F.luck(1,50)>=70&&F.luck(2,50)>=70"
    caso('caminhao',7,"P(1,6,4)",11.8,'g1',5,NS); caso('boiada',3,"P(1,6,6)",11.8,None,5,NS); caso('bola de neve',5,"P(1,6,6)",11.8,None,5,NS)
    caso('canhao',6,"b.kill(V.slots[1])",2.0,None,2,NS)
    caso('atomica',0,"V.bombs.push({id:9001,x:6,y:0,o:2,fuse:1.2,range:5,pierce:1,type:5,sl:-1,slSpd:0,fly:null});P(1,8,0)",0.5,None,4,NS)
    caso('propria bomba',0,"V.bombs.push({id:9002,x:12,y:2,o:1,fuse:0.6,range:2,pierce:0,type:0,sl:-1,slSpd:0,fly:null});P(1,12,1)",0.5,'g2',4,NS)
    caso('encurralado',0,"V.grid[25]=2;V.bombs.push({id:9003,x:11,y:0,o:2,fuse:2.4,range:2,pierce:0,type:0,sl:-1,slSpd:0,fly:null});P(1,12,0)",0.5,'g3',5,NS+"&&F.luck(1,70)<65")
    caso('com saida: calado',0,"V.bombs.push({id:9004,x:11,y:0,o:2,fuse:2.4,range:2,pierce:0,type:0,sl:-1,slSpd:0,fly:null});P(1,12,0)",0.5,None,2,NS+"&&F.luck(1,70)<65")
    caso('primeiro (sorteado)',0,"b.kill(V.slots[1],2)",0.5,None,2,"F.luck(1,60)<35"); caso('primeiro (nao sorteado)',0,"b.kill(V.slots[1],2)",0.5,None,2,NS)
    caso('esmagado',0,"V.grid[12]=3;P(1,12,0)",0.5,None,3,NS)
    caso('duas mortes ridiculas: 1 gritao so',7,"P(1,3,4);P(2,9,4)",11.8,None,5,NS)
    if len(sys.argv)>1:   # partidas de bots de verdade: com que frequencia cada fala aparece
        pg.evaluate("(()=>{const b="+B+";b.V.ph='lobby';b.V.epoch++;b.Game.opt.bots=2})()"); time.sleep(.6); pg.evaluate(B+".Game.opt.map=0;document.getElementById('b-start').click();L.length=0"); rn=0; t0=time.time()
        while time.time()-t0<200:
            time.sleep(.3); r=pg.evaluate("[window.__boom.V.rnd,window.__boom.V.ph]")
            if r[1]=='count': pg.evaluate(B+".Sim.phT=0.01")
            if r[1]=='rend' and r[0]!=rn: rn=r[0]; print('rodada',rn,pg.evaluate("L.splice(0).filter(x=>x[0][0]!=='~'&&x[1]).map(x=>x[0]).join(' ')"), pg.evaluate("window.__boom.V.slots.map(s=>s.st.join('/')).slice(0,4).join(' ')"))
    print('err',pg.evaluate('window.__boomErr||null'),[l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); b.close()
