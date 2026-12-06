/* IA locale optionnelle — même moteur que l'appli « Mémoire » (wllama = llama.cpp en WebAssembly, format GGUF).
   Modèles Qwen 2.5 téléchargés UNE fois depuis Hugging Face, puis tout tourne sur le téléphone (processeur). */
export const MODELS=[
 {id:'rapide',nom:'Rapide et léger',url:'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q3_k_m.gguf',mo:900,
  note:'Qwen 2.5 de 1,5 milliard de paramètres, très compressé. Le plus rapide ; réponses plus approximatives.'},
 {id:'equilibre',nom:'Équilibré',url:'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',mo:1120,
  note:'Qwen 2.5 de 1,5 milliard de paramètres. Bon compromis vitesse / justesse.'},
 {id:'gros',nom:'Précis',url:'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',mo:2100,
  note:'Qwen 2.5 de 3 milliards de paramètres. Le plus juste, mais plus lent et plus lourd (2,1 Go). Pour un téléphone avec beaucoup de mémoire.'}];
const KEY='ia',CM='souscle-models';let wl,wlM;
export const info=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
export const installe=()=>!!info();
export async function capacites(){const c={mem:navigator.deviceMemory||0,cpu:navigator.hardwareConcurrency||0,rapide:!!self.crossOriginIsolated,libre:0};
 try{const e=await navigator.storage.estimate();c.libre=Math.round(((e.quota||0)-(e.usage||0))/1e6)}catch(e){}
 c.reco=c.mem&&c.mem<4?'rapide':'equilibre';return c}
export const moteurDispo=async()=>(await import('./packs.js')).dispo('ia');

async function telecharger(m,prog){const c=await caches.open(CM);if(await c.match(m.url))return;
 const r=await fetch(m.url);if(!r.ok)throw new Error('Téléchargement impossible (HTTP '+r.status+')');
 const total=+r.headers.get('content-length')||m.mo*1e6,rd=r.body.getReader();let got=0;
 await c.put(m.url,new Response(new ReadableStream({async pull(k){const{done,value}=await rd.read();if(done)return k.close();got+=value.length;prog&&prog(10+Math.min(80,Math.round(got/total*80)),Math.round(got/1e6)+' Mo');k.enqueue(value)}}),{headers:{'Content-Type':'application/octet-stream'}}))}
async function charger(m){if(wl&&wlM===m.id)return wl;if(wl){try{await wl.exit()}catch(e){}wl=wlM=null}
 const B=new URL('./vendor/wllama/',import.meta.url).href,{Wllama}=await import(B+'index.js');
 wl=new Wllama({'single-thread/wllama.wasm':B+'single-thread/wllama.wasm','multi-thread/wllama.wasm':B+'multi-thread/wllama.wasm'});
 const r=await(await caches.open(CM)).match(m.url);if(!r)throw new Error("Le modèle n'est plus sur le téléphone : réinstalle l'IA.");
 await wl.loadModel([await r.blob()],{n_ctx:3072,n_threads:Math.max(2,Math.min(6,(navigator.hardwareConcurrency||4)-2))});wlM=m.id;return wl}
export async function installer(id,prog){const m=MODELS.find(x=>x.id===id);if(!m)throw new Error('Modèle inconnu');
 const P=await import('./packs.js');await P.desinstaller('ia');await P.installer('ia',(p,f)=>prog&&prog(Math.round(p/10),'moteur · '+f));
 try{await telecharger(m,prog);prog&&prog(92,'chargement en mémoire');await charger(m)}
 catch(e){try{await desinstaller()}catch(x){}throw new Error(explique(e,m))}
 localStorage.setItem(KEY,JSON.stringify({id,at:Date.now()}));prog&&prog(100,'');return m}
async function pret(){const i=info();if(!i)throw new Error("L'IA n'est pas installée (Réglages).");const m=MODELS.find(x=>x.id===i.id);if(!m)throw new Error('Modèle inconnu : réinstalle l\'IA.');return charger(m)}
/* le modèle attend ce format (ChatML) */
const chatml=ms=>ms.map(x=>'<|im_start|>'+x.role+'\n'+x.content+'<|im_end|>\n').join('')+'<|im_start|>assistant\n';
export async function demander(messages,max=350){const w=await pret();
 return String(await w.createCompletion(chatml(messages),{nPredict:max,sampling:{temp:0,penalty_repeat:1.1}})).trim()}
export async function desinstaller(){try{if(wl)await wl.exit()}catch(e){}wl=wlM=null;await caches.delete(CM);localStorage.removeItem(KEY)}
function explique(e,m){const msg=e&&e.message?e.message:(typeof e==='number'?'code '+e:String(e));
 if(typeof e==='number'||/memory|alloc|abort|oom|out of/i.test(msg))return 'Mémoire insuffisante pour « '+m.nom+' » ('+msg+'). Le modèle a été retiré. Essaie « Rapide et léger ».';
 return msg}
