/* IA locale optionnelle. Téléchargée UNE fois depuis Hugging Face (Réglages), puis tout tourne sur le téléphone.
   Moteur : Transformers.js (fichiers dans vendor/transformers/, ajoutés avec outils/installateur.html).
   CPU (wasm) ou GPU (WebGPU) selon le téléphone. */
export const MODELS=[
 {id:'q05cpu',nom:'Léger — CPU',repo:'onnx-community/Qwen2.5-0.5B-Instruct',dtype:'q4',device:'wasm',mo:790,gpu:false,
  note:'Pour tous les téléphones, même anciens. Compatible partout, mais lent et réponses simples.'},
 {id:'q15gpu',nom:'Équilibré — GPU',repo:'onnx-community/Qwen2.5-1.5B-Instruct',dtype:'q4f16',device:'webgpu',mo:1250,gpu:true,
  note:'Téléphones récents avec WebGPU (Android Chrome récent, iPhone sous iOS 26 ou plus). Plus rapide, plus juste.'},
 {id:'q15cpu',nom:'Costaud — CPU',repo:'onnx-community/Qwen2.5-1.5B-Instruct',dtype:'q4',device:'wasm',mo:1800,gpu:false,
  note:'Sans GPU compatible, avec au moins 6 Go de mémoire. Plus juste que le léger, mais lent.'}];
const KEY='ia';let T,gen;
export const info=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
export const installe=()=>!!info();
export async function capacites(){const c={gpu:false,mem:navigator.deviceMemory||0,cpu:navigator.hardwareConcurrency||0,ios:/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),libre:0};
 try{if(navigator.gpu){const a=await navigator.gpu.requestAdapter();c.gpu=!!a}}catch(e){}
 try{const e=await navigator.storage.estimate();c.libre=Math.round(((e.quota||0)-(e.usage||0))/1e6)}catch(e){}
 c.reco=c.gpu&&(c.mem===0||c.mem>=4)&&!c.ios?'q15gpu':c.gpu&&c.ios?'q15gpu':'q05cpu';
 if(!c.gpu&&!c.ios&&c.mem>=6)c.reco='q15cpu';return c}
export const moteurDispo=async()=>(await import('./packs.js')).dispo('ia');
async function lib(){if(T)return T;T=await import('./vendor/transformers/transformers.js');const e=T.env;
 e.allowLocalModels=false;e.allowRemoteModels=true;e.useBrowserCache=true;
 e.backends.onnx.wasm.wasmPaths=new URL('./vendor/transformers/',location.href).href;e.backends.onnx.wasm.numThreads=1;e.backends.onnx.wasm.proxy=false;return T}
export async function installer(id,prog){const m=MODELS.find(x=>x.id===id);if(!m)throw new Error('Modèle inconnu');
 if(m.device==='webgpu'&&!(navigator.gpu&&await navigator.gpu.requestAdapter()))throw new Error("Ce téléphone n'a pas de WebGPU : choisis un modèle CPU.");
 const P=await import('./packs.js');
 if(!await P.dispo('ia')){await P.installer('ia',(p,f)=>prog&&prog(Math.round(p/10),'moteur · '+f))}
 const t=await lib(),f={};
 gen=await t.pipeline('text-generation',m.repo,{dtype:m.dtype,device:m.device,progress_callback:p=>{
  if(p.file&&p.total){f[p.file]=[p.loaded||0,p.total];let l=0;for(const v of Object.values(f))l+=v[0];prog&&prog(10+Math.min(89,Math.round(l/(m.mo*1e6)*90)),p.file)}}});
 localStorage.setItem(KEY,JSON.stringify({id,at:Date.now()}));prog&&prog(100,'');return m}
async function pret(){if(gen)return gen;const i=info();if(!i)throw new Error("L'IA n'est pas installée (Réglages).");
 const m=MODELS.find(x=>x.id===i.id),t=await lib();gen=await t.pipeline('text-generation',m.repo,{dtype:m.dtype,device:m.device});return gen}
export async function demander(messages,max=350){const g=await pret();const o=await g(messages,{max_new_tokens:max,do_sample:false});
 const r=o[0].generated_text;return Array.isArray(r)?String(r.at(-1).content||''):String(r)}
export async function desinstaller(){try{if(gen&&gen.dispose)await gen.dispose()}catch(e){}gen=null;
 for(const k of await caches.keys())if(/transformers|onnx/i.test(k))await caches.delete(k);localStorage.removeItem(KEY)}
