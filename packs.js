/* Modules optionnels (lecture des photos, moteur de l'IA) : téléchargés UNE fois depuis Réglages,
   rangés dans le cache du téléphone et servis par le service worker comme s'ils faisaient partie de l'appli. */
export const CACHE='souscle-vendor';
const J='https://cdn.jsdelivr.net/npm/';
export const PACKS={
 ocr:{nom:'Lecture des photos',mo:20,files:[
  [[J+'tesseract.js@5/dist/tesseract.min.js'],'vendor/ocr/tesseract.min.js'],
  [[J+'tesseract.js@5/dist/worker.min.js'],'vendor/ocr/worker.min.js'],
  [[J+'tesseract.js-core@5/tesseract-core.wasm.js'],'vendor/ocr/core/tesseract-core.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-simd.wasm.js'],'vendor/ocr/core/tesseract-core-simd.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-lstm.wasm.js'],'vendor/ocr/core/tesseract-core-lstm.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-simd-lstm.wasm.js'],'vendor/ocr/core/tesseract-core-simd-lstm.wasm.js'],
  [['https://tessdata.projectnaptha.com/4.0.0_fast/fra.traineddata.gz',J+'@tesseract.js-data/fra@1/4.0.0_fast/fra.traineddata.gz'],'vendor/ocr/fra.traineddata.gz']]},
 ia:{nom:"Moteur de l'IA",mo:5,files:[
  [[J+'@wllama/wllama@2.3.1/esm/index.js'],'vendor/wllama/index.js'],
  [[J+'@wllama/wllama@2.3.1/esm/single-thread/wllama.wasm'],'vendor/wllama/single-thread/wllama.wasm'],
  [[J+'@wllama/wllama@2.3.1/esm/multi-thread/wllama.wasm'],'vendor/wllama/multi-thread/wllama.wasm']]}};
const U=p=>new URL('./'+p,import.meta.url).href,MIME=f=>/\.m?js$/.test(f)?'text/javascript':/\.wasm$/.test(f)?'application/wasm':/\.gz$/.test(f)?'application/gzip':'application/octet-stream',key=n=>PACKS[n].files.find(f=>!f[2])[1];
export async function dispo(n){try{return!!await(await caches.open(CACHE)).match(U(key(n)))}catch(e){return false}}
export async function installer(n,prog){const c=await caches.open(CACHE),F=PACKS[n].files;let i=0,ok=0;
 for(const[urls,dest,opt]of F){let done=false,last='';
  for(const u of urls){try{const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);if(/wllama\/index\.js$/.test(dest)){const raw=await r.text(),nu=raw.slice(0,6000).match(/(?:\bfrom|\bimport)\s*\(?\s*["']((?![./]|https?:)[^"']+)["']/);if(nu)throw new Error('moteur inutilisable (module externe "'+nu[1]+'")');
    let t=await localiser(raw,c,{});for(const m of new Set([...raw.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']\.\/([^"'/]+\.m?js)["']/g)].map(x=>x[1]))){const q=await fetch(u.replace(/[^/]+$/,m));if(!q.ok)throw new Error('Fichier du moteur introuvable : '+m);await c.put(U('vendor/wllama/'+m),new Response(await q.text(),{status:200,headers:{'Content-Type':'text/javascript'}}))}
    await c.put(U(dest),new Response(t,{status:200,headers:{'Content-Type':'text/javascript'}}))}
   else await c.put(U(dest),new Response(await r.blob(),{status:200,headers:{'Content-Type':MIME(dest)}}));done=true;break}catch(e){last=e.message}}
  if(done)ok++;else if(!opt){await desinstaller(n);throw new Error('Téléchargement impossible : '+dest.split('/').pop()+' ('+last+')')}
  prog&&prog(Math.round(++i/F.length*100),dest.split('/').pop())}
 const t=await fetch(U(key(n)));if(!t.ok){await desinstaller(n);throw new Error('Fichier enregistré mais illisible (HTTP '+t.status+'). Recharge la page et réessaie.')}
 return ok}
export async function desinstaller(n){const c=await caches.open(CACHE),pre=U('vendor/'+(n==='ocr'?'ocr/':'wllama/'));
 for(const k of await c.keys())if(k.url.startsWith(pre))await c.delete(k)}

/* Si le moteur réclame d'autres fichiers hébergés sur internet, on les télécharge aussi et on les range à côté :
   la sécurité de l'appli interdit de charger du code depuis un autre site. */
async function localiser(text,c,seen,depth=0){const re=/((?:\bfrom|\bimport)\s*\(?\s*)(["'])(https?:\/\/[^"']+)\2/g;
 for(const u of new Set([...text.matchAll(re)].map(m=>m[3]))){if(seen[u])continue;if(depth>3)throw new Error('Trop de dépendances imbriquées');
  const r=await fetch(u);if(!r.ok)throw new Error('Dépendance introuvable : '+u.split('/').pop()+' (HTTP '+r.status+')');
  const name='vendor/wllama/deps/'+(Object.keys(seen).length+1)+'.js';seen[u]=name;
  await c.put(U(name),new Response(await localiser(await r.text(),c,seen,depth+1),{status:200,headers:{'Content-Type':'text/javascript'}}))}
 return text.replace(re,(m,a,q,u)=>a+q+(seen[u]?U(seen[u]):u)+q)}
