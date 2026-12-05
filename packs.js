/* Modules optionnels (lecture des photos, moteur de l'IA) : téléchargés UNE fois depuis Réglages,
   rangés dans le cache du téléphone et servis par le service worker comme s'ils faisaient partie de l'appli. */
export const CACHE='souscle-vendor';
const J='https://cdn.jsdelivr.net/npm/',T='@huggingface/transformers@3/dist/';
export const PACKS={
 ocr:{nom:'Lecture des photos',mo:20,files:[
  [[J+'tesseract.js@5/dist/tesseract.min.js'],'vendor/ocr/tesseract.min.js'],
  [[J+'tesseract.js@5/dist/worker.min.js'],'vendor/ocr/worker.min.js'],
  [[J+'tesseract.js-core@5/tesseract-core.wasm.js'],'vendor/ocr/core/tesseract-core.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-simd.wasm.js'],'vendor/ocr/core/tesseract-core-simd.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-lstm.wasm.js'],'vendor/ocr/core/tesseract-core-lstm.wasm.js'],
  [[J+'tesseract.js-core@5/tesseract-core-simd-lstm.wasm.js'],'vendor/ocr/core/tesseract-core-simd-lstm.wasm.js'],
  [['https://tessdata.projectnaptha.com/4.0.0_fast/fra.traineddata.gz',J+'@tesseract.js-data/fra@1/4.0.0_fast/fra.traineddata.gz'],'vendor/ocr/fra.traineddata.gz']]},
 ia:{nom:"Moteur de l'IA",mo:60,files:[
  [[J+T+'transformers.web.min.js',J+T+'transformers.web.js',J+T+'transformers.min.js'],'vendor/transformers/transformers.js'],
  /* selon la version, les noms des fichiers ONNX changent : on garde ceux qui existent */
  [[J+T+'ort-wasm-simd-threaded.jsep.mjs'],'vendor/transformers/ort-wasm-simd-threaded.jsep.mjs',1],
  [[J+T+'ort-wasm-simd-threaded.jsep.wasm'],'vendor/transformers/ort-wasm-simd-threaded.jsep.wasm',1],
  [[J+T+'ort-wasm-simd-threaded.asyncify.mjs'],'vendor/transformers/ort-wasm-simd-threaded.asyncify.mjs',1],
  [[J+T+'ort-wasm-simd-threaded.asyncify.wasm'],'vendor/transformers/ort-wasm-simd-threaded.asyncify.wasm',1],
  [[J+T+'ort-wasm-simd-threaded.mjs'],'vendor/transformers/ort-wasm-simd-threaded.mjs',1],
  [[J+T+'ort-wasm-simd-threaded.wasm'],'vendor/transformers/ort-wasm-simd-threaded.wasm',1]]}};
const U=p=>new URL(p,location.href).href,key=n=>PACKS[n].files.find(f=>!f[2])[1];
export async function dispo(n){try{return!!await(await caches.open(CACHE)).match(U(key(n)))}catch(e){return false}}
export async function installer(n,prog){const c=await caches.open(CACHE),F=PACKS[n].files;let i=0,ok=0;
 for(const[urls,dest,opt]of F){let done=false,last='';
  for(const u of urls){try{const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);await c.put(U(dest),r);done=true;break}catch(e){last=e.message}}
  if(done)ok++;else if(!opt){await desinstaller(n);throw new Error('Téléchargement impossible : '+dest.split('/').pop()+' ('+last+')')}
  prog&&prog(Math.round(++i/F.length*100),dest.split('/').pop())}
 return ok}
export async function desinstaller(n){const c=await caches.open(CACHE),pre=U('vendor/'+(n==='ocr'?'ocr/':'transformers/'));
 for(const k of await c.keys())if(k.url.startsWith(pre))await c.delete(k)}
