import os, sys
root = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(root, 'src')
head = """import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import qrcode from 'qrcode-generator';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
"""
import subprocess
os.makedirs(os.path.join(root, 'dist', 'web'), exist_ok=True)
body = '\n'.join(open(os.path.join(src, f), encoding='utf-8').read() for f in ['01-core.js', '02-sim.js', '02b-modos.js', '03-gfx.js', '03b-modos-gfx.js', '03c-vitrine.js', '04-audio-net.js', '04b-anfitriao.js', '06-falas.js', '05a-modos-ui.js', '05-ui.js'])
tpl = open(os.path.join(src, 'index.html'), encoding='utf-8').read()
import time
BUILD = time.strftime('%m%d.%H%M')
body = body.replace('/*__BUILD__*/', BUILD)
open(os.path.join(root, 'dist', 'web', 'version.txt'), 'w').write(BUILD) if os.path.isdir(os.path.join(root, 'dist', 'web')) else None
for name, hosted in (('art', False), ('web', True)):
    js = head + ("import { Peer } from 'peerjs';\n" if hosted else "const Peer = null;\n") + body.replace('/*__HOSTED__*/false', 'true' if hosted else 'false')
    open(os.path.join(root, 'dist', f'game-{name}.mjs'), 'w', encoding='utf-8').write(js)
    subprocess.run(['npx', '--no-install', 'esbuild', f'dist/game-{name}.mjs', '--bundle', '--format=esm', '--minify', '--target=es2020', '--legal-comments=none', f'--outfile=dist/bundle-{name}.js', '--log-level=warning'], cwd=root, check=True)
    bundle = open(os.path.join(root, 'dist', f'bundle-{name}.js'), encoding='utf-8').read()
    assert '</script' not in bundle.lower(), 'script close tag inside bundle'
    out = os.path.join(root, 'dist', 'web', 'index.html') if hosted else os.path.join(root, 'dist', 'index.html')
    open(out, 'w', encoding='utf-8').write(tpl.replace('/*__JS__*/', bundle))
    print('built', name, os.path.getsize(out), 'bytes')

import shutil
if os.path.isdir(os.path.join(root, 'static')):
    shutil.copytree(os.path.join(root, 'static'), os.path.join(root, 'dist', 'web'), dirs_exist_ok=True)
