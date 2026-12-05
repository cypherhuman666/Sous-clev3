const C='souscle-v3-1',INB='souscle-inbox';
const FILES=['./','index.html','app.js','recu.js','ocr.js','ia.js','packs.js','style.css','manifest.json','icon-192.png','icon-512.png','pdf.min.mjs','pdf.worker.min.mjs'];
const scope=()=>self.registration.scope;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==INB&&x!=='souscle-vendor'&&!/transformers|onnx/i.test(x)).map(x=>caches.delete(x)))).then(()=>clients.claim())));

/* Réception d'un fichier partagé depuis une autre appli (Partager → Sous Clé). Rien ne quitte le téléphone :
   le fichier est mis de côté ici, puis chiffré et rangé par l'appli une fois le coffre déverrouillé. */
async function recevoir(req){
 try{const fd=await req.formData(),c=await caches.open(INB);let n=0;const t=Date.now();
  for(const f of fd.getAll('fichiers')){if(f&&f.size){await c.put(new URL('inbox/'+t+'-'+(n++),scope()).href,new Response(f,{headers:{'Content-Type':f.type||'application/octet-stream','X-Name':encodeURIComponent(f.name||'partage')}}))}}
  const txt=[fd.get('title'),fd.get('text'),fd.get('url')].filter(Boolean).join('\n');
  if(txt.trim()){await c.put(new URL('inbox/'+t+'-txt',scope()).href,new Response(txt,{headers:{'Content-Type':'text/plain','X-Name':encodeURIComponent('texte-partage.txt')}}));n++}
  return Response.redirect(new URL('./?partage='+n,scope()).href,303)}
 catch(x){return Response.redirect(new URL('./',scope()).href,303)}}

self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/partage')){e.respondWith(recevoir(r));return}
 if(r.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.match(r).then(h=>h||fetch(r).then(res=>{if(res.ok&&u.pathname.includes('/vendor/')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})))});
