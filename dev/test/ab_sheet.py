import sys, os
from PIL import Image, ImageDraw
d, o, h = sys.argv[1], sys.argv[2], int(sys.argv[3]); ims = []
for f in sys.argv[4:]:
    im = Image.open(os.path.join(d, f + '.png')).convert('RGB'); im = im.resize((int(im.width * h / im.height), h)); ImageDraw.Draw(im).text((4, 4), f, fill=(255, 0, 255)); ims.append(im)
cols = int(os.environ.get('C', len(ims))); W = max(i.width for i in ims); rows = (len(ims) + cols - 1) // cols
s = Image.new('RGB', (cols * (W + 6), rows * (h + 6)), (90, 90, 90))
for k, i in enumerate(ims): s.paste(i, ((k % cols) * (W + 6), (k // cols) * (h + 6)))
s.save(o)
