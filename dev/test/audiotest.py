# Mede a síntese fora do tempo real (OfflineAudioContext). python3 test/audiotest.py <arquivo 04-audio-net.js> [saida.json]
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from run import *
src = open(sys.argv[1], encoding='utf-8').read(); a = src.index('// ===================== ÁUDIO'); b = src.index('// em segundo plano o laço'); code = src[a:b]
JS = r"""async (code) => {
 const f = new Function('Game','V','SHRINK_AT','G', code + ';return {Au,Mu,SONGS:typeof SONGS!=="undefined"?SONGS:null};'); const V={map:0,ph:'play',t:100}, Game={mode:'solo'};
 const SR=44100; const mk=sec=>new OfflineAudioContext(2,SR*sec,SR);
 const names=['boom','boomR','boomM','boomA','boomS','boomC','boomH','place','land','kick','ping','mine','pick','pick7','pick9','die','evil','streak','splat','truckhorn','trophy','sizzle','thud','slam','moo','stampede','rumble','cannon','thunder','wave','horn','car','cluck','breath','magic','boing','whoosh','slip','hook','charge','zap','beep','go','win','lose','abil','tele','click','emo','crack','crack3','crack5','crack7','spark','clang','shing','alarm','step','freeze','curse','dizzy','tick','gulp','spit','shield','shdown','fuse'];
 const init=(Au,ctx)=>{ window.AudioContext=function(){return ctx}; Au.ctx=null; Au.off=true; Au.init(); };
 const fft=(x)=>{ let n=x.length, re=Float64Array.from(x), im=new Float64Array(n); for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];}} for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l;for(let i=0;i<n;i+=l)for(let k=0;k<l/2;k++){const c=Math.cos(a*k),s=Math.sin(a*k),u=i+k,v=u+l/2,tr=re[v]*c-im[v]*s,ti=re[v]*s+im[v]*c;re[v]=re[u]-tr;im[v]=im[u]-ti;re[u]+=tr;im[u]+=ti;}} return re.map((r,i)=>r*r+im[i]*im[i]); };
 const an=(buf)=>{ const L=buf.getChannelData(0),R=buf.getChannelData(1),n=L.length; let pk=0,over=0,last=0,step=0,first=-1; for(let i=0;i<n;i++){ const v=Math.max(Math.abs(L[i]),Math.abs(R[i])); if(v>pk)pk=v; if(v>=0.999)over++; if(v>0.003){last=i; if(first<0)first=i;} }
  const W=1764; let mx=0; for(let i=0;i+W<=n;i+=W/2|0){ let s=0; for(let k=0;k<W;k++)s+=L[i+k]*L[i+k]; mx=Math.max(mx,Math.sqrt(s/W)); }
  // banda do alto-falante do celular (>350 Hz) e centro do espectro
  let N2=32768, x=new Float64Array(N2); for(let i=0;i<N2&&first+i<n;i++)x[i]=L[Math.max(0,first)+i]; const p=fft(x); let lo=0,hi=0,c=0,t=0; for(let i=1;i<N2/2;i++){const fr=i*SR/N2; t+=p[i]; c+=p[i]*fr; if(fr>350)hi+=p[i]; else lo+=p[i]; }
  // filtro passa-alta p/ "loudness de celular"
  let y=0,px=0,m2=0; const al=1/(1+2*Math.PI*350/SR), hp=new Float32Array(n); for(let i=0;i<n;i++){ y=al*(y+L[i]-px); px=L[i]; hp[i]=y; } const W2=4410; for(let i=0;i+W2<=n;i+=1102){ let s=0; for(let k=0;k<W2;k++)s+=hp[i+k]*hp[i+k]; m2=Math.max(m2,Math.sqrt(s/W2)); }
  let click=0; for(let i=Math.max(1,last-200);i<Math.min(n,last+400);i++) click=Math.max(click,Math.abs(L[i]-L[i-1]));
  const db=v=>+(20*Math.log10(Math.max(v,1e-6))).toFixed(1); return {pk:db(pk),over,rms:db(mx),phone:db(m2),dur:+((last-Math.max(0,first))/SR).toFixed(2),cent:Math.round(c/t),lowPct:Math.round(100*lo/t),endClick:db(click)}; };
 const out={}; const run=async(k,sec,fn,G)=>{ const M=f(Game,V,60,G||{lo:false}); const ctx=mk(sec); init(M.Au,ctx); if(!M.Au.ctx) return; if(k==='CADEIA') fn(M,ctx); else ctx.suspend(0.4).then(()=>{ fn(M,ctx); ctx.resume(); }); out[k]=an(await ctx.startRendering()); };
 for(const nm of names){ let acc=null; await run(nm,3.6,M=>{ let n=nm; if(nm==='pick7'){n='pick';M.Au.it=7} if(nm==='pick9'){n='pick';M.Au.it=9} if(/^crack\d/.test(nm)){V.map=+nm[5];n='crack'} M.Au.play(n,1); V.map=0; }); }
 // cadeia: 12 bombas em 0,6 s + blocos + mortes (o relógio falso libera os intervalos)
 await run('CADEIA',3.6,(M,ctx)=>{ let t=0; Object.defineProperty(ctx,'currentTime',{get:()=>t}); const pn=performance.now; let pt=1e6; performance.now=()=>pt; let mv=0; for(let i=0;i<12;i++){ t=i*0.055; pt=1e6+i*55; M.Au.play('boom',1); M.Au.play('crack',0.8); if(i%4===0)M.Au.play('die',1); M.Au.play('thud',0.5); if(M.Au.vs)mv=Math.max(mv,M.Au.vs.length); } performance.now=pn; out.VOZES=mv; });
 const music=async(k,m,t0,boom)=>{ V.map=m; V.t=t0; const M=f(Game,V,60,{lo:false}), sec=14, ctx=mk(sec); init(M.Au,ctx); let t=0,nodes=0; Object.defineProperty(ctx,'currentTime',{get:()=>t,configurable:true}); Object.defineProperty(ctx,'state',{get:()=>'running'}); const si=window.setInterval; window.setInterval=()=>0; M.Mu.start(); window.setInterval=si; for(;t<sec-0.4;t+=0.07){ M.Mu.tick(); if(boom&&Math.abs(t-7)<0.036) M.Au.play('boom',1); } const b=await ctx.startRendering(); out[k]=an(b); if(boom){ const L=b.getChannelData(0); const r=(a,z)=>{let s=0;for(let i=a*SR|0;i<z*SR;i++)s+=L[i]*L[i];return +(10*Math.log10(s/((z-a)*SR))).toFixed(1)}; out[k].antes=r(5,6.9); out[k].explosao=r(7,7.3); out[k].depois=r(9.5,11.5);} else { const L=b.getChannelData(0); let s=0; for(let i=SR;i<SR*13;i++)s+=L[i]*L[i]; out[k].med=+(10*Math.log10(s/(SR*12))).toFixed(1);} };
 for(const m of [0,1,3,5,6,7]) await music('MUS'+m,m,100); await music('MUS7rapida',7,30); await music('MUS0+boom',0,100,1);
 return out; }"""
with sync_playwright() as p:
    br = launch(p); pg = br.new_page(); pg.goto('about:blank'); r = pg.evaluate(JS, code); br.close()
if len(sys.argv) > 2: json.dump(r, open(sys.argv[2], 'w'))
for k, v in r.items():
    print('%-11s' % k, ' '.join('%s=%s' % (a, b) for a, b in v.items()) if isinstance(v, dict) else v)
