# custo de cada passada da batata (estilo, pintura, programas novos na placa): python3 test/batata_perf.py
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
import json, collections
with sync_playwright() as p:
    b = launch(p); logs = []; ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=3); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.nm','V');localStorage.setItem('boom.ob','1');localStorage.setItem('boom.in.m1','1')}catch(e){}")
    pg = newpage(ctx, False, logs); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=150000); pg.wait_for_function("window.__boom.MD.ready", timeout=90000); time.sleep(3)
    pg.evaluate("document.getElementById('b-solo').click()"); time.sleep(1); pg.evaluate("(()=>{const b=window.__boom;b.V.slots.forEach(s=>{s.k=s.i<4?(s.i?'b':'h'):'-'});b.simSetupMatch(1,0,120,2,false,false,false,1,0,45)})()"); time.sleep(1); pr0 = pg.evaluate("window.__boom.G.ri.programs.length")
    pg.evaluate("window.__boom.Sim.phT=.01"); pg.wait_for_function("window.__boom.V.ph==='play'"); time.sleep(1)
    pg.evaluate("()=>{const b=window.__boom,V=b.V;V.slots.forEach(s=>{if(s.k==='b')s.k='h'});V.nl=1;V.pot.n=99;V.slots[0].x=6;V.slots[0].y=0;V.slots[1].x=12;V.slots[1].y=0;V.slots[2].x=0;V.slots[2].y=10}"); time.sleep(2)
    ex = pg.evaluate("window.__boom.G.ri.programs.length"); c = ctx.new_cdp_session(pg); ev = []; c.on('Tracing.dataCollected', lambda d: ev.extend(d['value'])); done = []; c.on('Tracing.tracingComplete', lambda d: done.append(1))
    c.send('Tracing.start', {'categories': 'devtools.timeline,disabled-by-default-devtools.timeline', 'transferMode': 'ReportEvents'})
    pg.evaluate("()=>{const V=window.__boom.V;V.pot.n=0;V.pot.h=1;V.pot.t=40;V.pot.lock=1e9}"); time.sleep(2.5); ex2 = pg.evaluate("window.__boom.G.ri.programs.length")
    for k in range(8): pg.evaluate("k=>{performance.mark('pass');window.__boom.V.pot.h=k%2?1:0}", k); time.sleep(1.2)
    c.send('Tracing.end'); t0 = time.time()
    while not done and time.time() - t0 < 20: pg.wait_for_timeout(100)
    D = collections.defaultdict(list)
    for e in ev:
        if e.get('ph') == 'X' and e['name'] in ('UpdateLayoutTree', 'Layout', 'Paint', 'PrePaint', 'Layerize', 'RasterTask', 'Commit', 'FireAnimationFrame', 'ParseHTML', 'ImageDecodeTask', 'RasterizerTaskImpl::RunOnWorkerThread'): D[e['name']].append(e['dur'] / 1000)
    print('programas antes', pr0, 'jogo', ex, 'com a batata', ex2)
    for k, v in D.items(): v.sort(); print('%-20s n=%4d total=%7.1f ms  mediana=%6.2f  p95=%6.2f  max=%6.1f' % (k, len(v), sum(v), v[len(v) // 2], v[int(len(v) * .95)], v[-1]))
    print(errs(logs) if 'errs' in globals() else [l for l in logs if 'rror' in l][:3]); b.close()
