import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from run import *
with sync_playwright() as p:
    b = launch(p); logs = []; ctx = b.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=1); route(ctx); pg = newpage(ctx, True, logs); pg.goto('http://boom.test/index.html'); pg.wait_for_function("window.__boom&&!document.body.classList.contains('ab-wait')", timeout=60000); time.sleep(3)
    pg.screenshot(path=ROOT+'/test/shots/intro/art.png'); print(pg.evaluate('window.__boomErr||null'), logs[:3]); b.close()
