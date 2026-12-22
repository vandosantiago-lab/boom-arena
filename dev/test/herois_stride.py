import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
with sync_playwright() as p:
    b = launch(p); ctx = b.new_context(viewport={'width': 400, 'height': 400}); route(ctx)
    pg = newpage(ctx, False); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boom&&window.__boom.MD.ready', timeout=150000); time.sleep(1)
    print(pg.evaluate("""()=>{const B=window.__boom,G=B.G,o=[]; const chars=G.chars.filter(Boolean); const seen={}; for(const c of chars){ if(seen[c.root.name+c.ch]) continue; seen[c.root.name+c.ch]=1; const m=c.root, T=m.getObjectByName('toesl')||m.getObjectByName('toes.l'), F=m.getObjectByName('footl'), hp=m.getObjectByName('hips');
      const names=[]; m.traverse(q=>{if(q.isBone) names.push(q.name)}); if(!o.length) o.push(names.join(' '));
      for(const n of ['Running_A','Walking_A']){ c.mixer.stopAllAction(); const a=c.acts[n]; a.reset().play(); a.setEffectiveWeight(1); const D=a.getClip().duration, r=[]; const V=T.position.constructor; m.updateMatrixWorld(true); const inv=m.matrixWorld.clone().invert(); for(let k=0;k<=24;k++){ a.time=D*k/24*0.9999; c.mixer.update(0); m.updateMatrixWorld(true); const v=T.getWorldPosition(new V()).applyMatrix4(m.matrixWorld.clone().invert()), h=hp.getWorldPosition(new V()).applyMatrix4(m.matrixWorld.clone().invert()); r.push([+v.y.toFixed(2),+v.z.toFixed(2),+h.y.toFixed(2)].join('/')); } o.push(c.ch+' '+n+' '+D.toFixed(2)+' '+r.join('  ')); } }
      return o.join('\\n'); }""")); b.close()
