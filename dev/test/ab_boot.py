# tela de carregamento, convite por link, rotacao, alvos de toque e texto cortado
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
out = os.path.join(ROOT, 'test', 'shots', 'intro')
JS = """()=>{const bad=[];for(const b of document.querySelectorAll('button,input')){const r=b.getBoundingClientRect();if(!r.width||getComputedStyle(b).visibility=='hidden')continue;let h=r.height,w=r.width;if(b.classList.contains('tmb')){h+=20;w+=12}if(h<43.5||w<43.5)bad.push((b.id||b.className)+' '+(w|0)+'x'+(h|0));if(r.right>innerWidth+1&&!b.closest('.strip'))bad.push('fora '+(b.id||b.className))}for(const e of document.querySelectorAll('.btn,.chip,.mapc b,.go,h2'))if(e.offsetWidth&&e.scrollWidth>e.clientWidth+1)bad.push('corta '+e.textContent.slice(0,30));return bad}"""
with sync_playwright() as p:
    b = launch(p)
    for w, h in ((390, 800), (360, 640), (320, 568), (800, 390), (640, 360)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1); route(ctx); ctx.add_init_script("try{localStorage.setItem('boom.q','0');localStorage.setItem('boom.intro','1')}catch(e){}")
        pg = newpage(ctx, True)
        if w == 390:
            pg.goto('http://localhost:8123/web', wait_until='commit'); pg.wait_for_selector('#ab-bar'); pg.screenshot(path=out + '/boot.png')
        else: pg.goto('http://localhost:8123/web')
        pg.wait_for_function("window.__boom&&__boom.MD.ready&&!__boom.AB.pq&&!document.body.classList.contains('ab-wait')", timeout=60000); time.sleep(1.5)
        print(w, h, 'inicio', pg.evaluate(JS)); pg.screenshot(path=f'{out}/tam{w}.png')
        pg.evaluate("document.getElementById('b-hero').click()"); time.sleep(.6); print('  herois', pg.evaluate(JS)); pg.screenshot(path=f'{out}/tamh{w}.png'); pg.evaluate("document.getElementById('b-hok').click();document.getElementById('b-hset').click()"); time.sleep(.4); print('  config', pg.evaluate(JS)); pg.evaluate("document.getElementById('set-x').click();document.getElementById('b-solo').click()"); time.sleep(.8); pg.evaluate("document.getElementById('b-adj').click()"); time.sleep(.6); print('  sala', pg.evaluate(JS)); ctx.close()
    ctx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True); route(ctx); pg = newpage(ctx, True); pg.goto('http://localhost:8123/web#sala-123'); pg.wait_for_function("window.__boom&&!document.body.classList.contains('ab-wait')", timeout=60000); time.sleep(1)
    print('convite: caixa', pg.is_visible('#joinbox'), 'codigo', pg.input_value('#code'), 'pular visivel', pg.is_visible('#ab-skip')); b.close()
