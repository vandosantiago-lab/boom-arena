# miniaturas dos mapas tiradas do proprio jogo: python3 test/ab_thumbs.py  -> regrava --mapas em src/index.html (rode de novo se os cenarios mudarem, depois python3 build.py)
import sys, os, base64, io, re; sys.path.insert(0, os.path.dirname(__file__))
from run import *
from PIL import Image, ImageEnhance
W, H, ims = 184, 110, []
with sync_playwright() as p:
    b = launch(p); ctx = b.new_context(viewport={'width': 636, 'height': 384}, device_scale_factor=1); route(ctx)
    ctx.add_init_script("try{localStorage.setItem('boom.q','1');localStorage.setItem('boom.auto','0');localStorage.setItem('boom.intro','1')}catch(e){}")
    pg = newpage(ctx, True); pg.goto('http://localhost:8123/web'); pg.wait_for_function('window.__boomReady||window.__boomErr', timeout=60000)
    while not pg.evaluate("window.__boom.MD.ready"): time.sleep(.4)
    pg.evaluate("document.head.insertAdjacentHTML('beforeend','<style>body>*:not(#c){display:none!important}</style>');document.getElementById('home').classList.add('hide');window.__boom.Game.qLock=true")
    for m in (0, 1, 3, 5, 6, 7):
        pg.evaluate("(m)=>{const b=window.__boom;b.Game.abMap=m;b.V.ph='mend'}", m); time.sleep(3)
        pg.evaluate("()=>{const G=window.__boom.G;G.elev=.62;G.camD=17;G.camT.set(0,0,-1.6);window.__boom.V.slots.forEach(s=>s.bot&&(s.bot.t=99))}"); time.sleep(1.2)
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((W, H), Image.LANCZOS)
        ims.append(ImageEnhance.Color(ImageEnhance.Brightness(im).enhance(1.35 if m == 7 else 1.12)).enhance(1.2)); print(m, pg.evaluate("window.__boom.V.map"))
    b.close()
s = Image.new('RGB', (W * 6, H))
for k, i in enumerate(ims): s.paste(i, (k * W, 0))
s.save(os.path.join(ROOT, 'test', 'shots', 'mapas.png')); o = io.BytesIO(); s.save(o, 'WEBP', quality=32, method=6); d = base64.b64encode(o.getvalue()).decode(); print('bytes', len(d))
f = os.path.join(ROOT, 'src', 'index.html'); t = open(f, encoding='utf-8').read()
t = re.sub(r'--mapas:url\([^)]*\);', '', t).replace('--haz:', '--mapas:url(data:image/webp;base64,' + d + ');--haz:', 1); open(f, 'w', encoding='utf-8').write(t)
