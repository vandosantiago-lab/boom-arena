# risadas do vencedor: visiveis e clicaveis no replay, na danca e no podio, em pe e deitado
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out=os.path.join(ROOT,'test','shots'); B='window.__boom'; src=open(os.path.join(ROOT,'test','falas2.py')).read(); exec(src[src.index('LOG='):src.index('with sync')])
CH="(()=>['pv-ri','pv-ev'].map(i=>{const r=document.getElementById(i).getBoundingClientRect(),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);let k=0;for(const a of [.2,.5,.8])for(const b of [.2,.5,.8]){const e=document.elementFromPoint(r.x+r.width*a,r.y+r.height*b);k+=!!(e&&e.id===i)}return [i,r.x|0,r.y|0,r.width|0,k+'/9']}))()"
with sync_playwright() as p:
    b=launch(p)
    for vp,tag in (((390,800),'p'),((800,390),'l')):
        logs=[]; ctx=b.new_context(viewport={'width':vp[0],'height':vp[1]},has_touch=True,is_mobile=True); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.ob','1')}catch(e){}")
        pg=newpage(ctx,False,logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr',timeout=150000); until(pg,B+'.MD.ready'); pg.mouse.click(200,300); time.sleep(3)
        pg.evaluate(B+".Au.init();"+B+".Game.qLock=true;document.getElementById('b-solo').click()"); until(pg,B+".V.ph==='lobby'"); time.sleep(1); pg.evaluate(LOG); pg.evaluate(B+".Game.opt.map=1;document.getElementById('b-start').click()")
        def tap(i):
            r=pg.evaluate("i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}",i); n=pg.evaluate("L.length"); pg.touchscreen.tap(*r); time.sleep(.35); return [x for x in pg.evaluate("n=>L.slice(n).map(x=>x[0])",n) if x in('risada','~evil')]
        for rd in (1,2):
            until(pg,B+".V.ph==='count'"); print(tag,rd,'escondido na partida', pg.evaluate("document.getElementById('prov').classList.contains('hide')")); pg.evaluate(B+".Sim.phT=0.01"); until(pg,B+".V.ph==='play'"); time.sleep(.6); pg.evaluate("for(const i of [1,2,3]) "+B+".kill("+B+".V.slots[i],0)"); until(pg,B+".V.ph==='rend'"); time.sleep(1.2)
            rp=pg.evaluate(B+".G.replay"); c=pg.evaluate(CH); print(' replay',rp,c,'fase',pg.evaluate(B+".V.ph"),'replay segue',pg.evaluate(B+".G.replay"))
            until(pg,"!"+B+".G.replay&&!document.getElementById('banner').classList.contains('hide')"); time.sleep(.6); c=pg.evaluate(CH); time.sleep(.5); pg.screenshot(path=out+'/pv%d-%s.png'%(rd,tag)); a=tap('pv-ev') if rd==1 else 'sem tocar'; print(' sumiu depois do toque', pg.evaluate("document.getElementById('prov').classList.contains('hide')")); print(' danca',c,a,'fase',pg.evaluate(B+".V.ph"), 'aviso', pg.evaluate("[...document.querySelectorAll('.lab.emo')].map(e=>e.textContent)"))
        until(pg,B+".V.ph==='mend'"); time.sleep(2); c=pg.evaluate(CH); a=tap('pv-ri'); print(' podio',c,a,'sumiu',pg.evaluate("document.getElementById('prov').classList.contains('hide')"),'fase',pg.evaluate(B+".V.ph")); pg.screenshot(path=out+'/pvf-%s.png'%tag); print(' err',pg.evaluate('window.__boomErr||null'),[l for l in logs if 'rror' in l and 'ERR_FAILED' not in l][:2]); ctx.close()
    b.close()
