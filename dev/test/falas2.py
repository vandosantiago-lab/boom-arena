# grito, "Você vai morrer!", risada de provocacao e musica da vitoria. python3 test/falas2.py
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
    b=launch(p)
    for vp,tag in (((390,800),'p'),((800,390),'l')):
        logs=[]; ctx=b.new_context(viewport={'width':vp[0],'height':vp[1]},has_touch=True,is_mobile=True); route(ctx)
        ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
        pg=newpage(ctx,False,logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr',timeout=150000); until(pg,B+'.MD.ready')
        pg.mouse.click(200,300); time.sleep(3); pg.evaluate(B+".Au.init();"+B+".Game.qLock=true;document.getElementById('b-solo').click()"); until(pg,B+".V.ph==='lobby'"); time.sleep(1); pg.evaluate(LOG)
        pg.evaluate(B+".Game.opt.map=1;document.getElementById('b-start').click()"); until(pg,B+".V.ph==='count'"); pg.evaluate(B+".Sim.phT=0.01"); until(pg,B+".V.ph==='play'"); time.sleep(1)
        pg.evaluate("(()=>{for(const s of "+B+".V.slots){s._invT="+B+".Sim.time+999;if(s.bot){s.bot.t=999;s.bot.path=[]}}})()"); time.sleep(.5)
        print(tag,'sorteio do grito em 3000 rodadas (%)', pg.evaluate("(()=>{const F="+B+".Fala,s=F.seed;let g=0,e=0;for(let k=0;k<3000;k++){F.seed=(k*2654435761)>>>0;g+=F.luck(k%6,50)<35;e+=F.luck(k%6,1+k%4)<25}F.seed=s;return [g/30,e/30]})()"))
        pg.evaluate("(()=>{const F="+B+".Fala;let k=0;while(!(F.luck(1,50)<35&&F.luck(2,50)>=35))F.seed=k++;})()")
        pg.evaluate("L.length=0;"+B+".kill("+B+".V.slots[1],0)"); until(pg,"document.getElementById('bt-emo').classList.contains('evil')",10); time.sleep(.5); pg.screenshot(path=out+'/ri-'+tag+'.png'); print('morte com grito', pg.evaluate('JSON.stringify(L.map(x=>x.slice(0,2)))'))
        print('botao', pg.evaluate("(()=>{const r=document.getElementById('bt-ri').getBoundingClientRect(),q=document.getElementById('bt-emo').getBoundingClientRect(),c=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [r.x|0,r.y|0,r.width|0,q.y|0,c&&c.id]})()"))
        time.sleep(2.2); pg.evaluate("L.length=0"); r=pg.evaluate("(()=>{const r=document.getElementById('bt-ri').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); pg.touchscreen.tap(*r); time.sleep(.6)
        print('risada', pg.evaluate('JSON.stringify(L.map(x=>x.slice(0,2)))'), pg.evaluate("[...document.querySelectorAll('.lab.emo')].map(e=>e.textContent)"), 'escondeu', pg.evaluate("document.getElementById('bt-ri').classList.contains('hide')"))
        pg.evaluate("L.length=0;"+B+".kill("+B+".V.slots[2],2)"); time.sleep(1.2); print('morte sem grito', pg.evaluate('JSON.stringify(L.map(x=>x.slice(0,2)))'))
        pg.evaluate("(()=>{const b="+B+",F=b.Fala,V=b.V;let k=0;while(F.luck(0,(F.uses[0]|0)+1)>=25)F.seed=k++;F.last=F.tE=-1e9;F.busy=0;for(let c=0;c<143;c++)if(V.grid[c]===2)V.grid[c]=0;const s=V.slots[0];s.ch=9;s._cdT=0;s.cd=0;s.x=6;s.y=4;b.Game.me.x=6;b.Game.me.y=4;b.Game.me.d=s.d=3;L.length=0;V.slots[3].x=0;V.slots[3].y=10;})()"); time.sleep(.5); pg.keyboard.press('KeyE'); time.sleep(1.2); pg.screenshot(path=out+'/esp-'+tag+'.png'); print('especial', pg.evaluate('JSON.stringify(L.map(x=>x.slice(0,2)))'), pg.evaluate("document.querySelector('.fala')?.textContent"))
        pg.evaluate("L.length=0;window.T0=performance.now();"+B+".kill("+B+".V.slots[3],0)"); until(pg,B+".Fala.songOn()",40); time.sleep(1.5); pg.screenshot(path=out+'/vit-'+tag+'.png'); print('vitoria ph', pg.evaluate(B+".V.ph"), 'phT', pg.evaluate(B+".Sim.phT"))
        t=pg.evaluate("performance.now()"); until(pg,B+".V.ph!=='rend'",40); print('fim da fase', pg.evaluate(B+".V.ph"), 'depois de', round((pg.evaluate("performance.now()")-t)/1000+1.5,1),'s; tocando ainda:', pg.evaluate(B+".Fala.songOn()")); time.sleep(.4)
        print('  sons', pg.evaluate('JSON.stringify(L.map(x=>[x[0],x[1],x[2],Math.round((x[3]-T0)/100)/10]))'))
        if tag=='p':
            until(pg,B+".V.ph==='count'"); pg.evaluate(B+".Sim.phT=0.01"); until(pg,B+".V.ph==='play'"); time.sleep(.6); pg.evaluate("L.length=0;"+B+".Fala.on=false;for(const i of [1,2,3]) "+B+".kill("+B+".V.slots[i],0)"); until(pg,B+".V.ph==='mend'",60); time.sleep(.3); print('falas desligadas', pg.evaluate("JSON.stringify([...new Set(L.map(x=>x[0]+':'+x[1]))])"))
        print('err', pg.evaluate('window.__boomErr||null'), [l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:3]); ctx.close()
    b.close()
