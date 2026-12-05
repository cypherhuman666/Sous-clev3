/* Lecture des photos et scans (OCR) 100 % locale, via Tesseract.js hébergé dans vendor/ocr/.
   Les fichiers sont ajoutés avec outils/installateur.html (voir README). */
const abs=p=>new URL(p,location.href).href,BASE='./vendor/ocr/';
let ready;
export async function dispo(){if(ready!==undefined)return ready;
 try{const a=await fetch(BASE+'tesseract.min.js',{method:'HEAD'}),b=await fetch(BASE+'fra.traineddata.gz',{method:'HEAD'});ready=a.ok&&b.ok}catch(e){ready=false}return ready}
function charger(){return window.Tesseract?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src=BASE+'tesseract.min.js';s.onload=ok;s.onerror=()=>ko(new Error('tesseract.min.js introuvable'));document.head.append(s)})}
/* réduit la photo (≈ 2000 px) et la passe en niveaux de gris contrastés : plus rapide et plus fiable sur un ticket */
async function preparer(file){const bmp=await createImageBitmap(file),k=Math.min(1,2000/Math.max(bmp.width,bmp.height)),w=Math.round(bmp.width*k),h=Math.round(bmp.height*k);
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(bmp,0,0,w,h);
 const d=x.getImageData(0,0,w,h),p=d.data;for(let i=0;i<p.length;i+=4){let g=.3*p[i]+.59*p[i+1]+.11*p[i+2];g=Math.max(0,Math.min(255,(g-128)*1.35+128));p[i]=p[i+1]=p[i+2]=g}
 x.putImageData(d,0,0);return await new Promise(r=>c.toBlob(r,'image/png'))}
export async function lire(file,say){await charger();const img=await preparer(file);
 const w=await window.Tesseract.createWorker('fra',1,{workerPath:abs(BASE+'worker.min.js'),corePath:abs(BASE+'core'),langPath:abs(BASE.slice(0,-1)),workerBlobURL:false,gzip:true,
  logger:m=>{if(say&&m.status==='recognizing text')say('Lecture de la photo… '+Math.round(m.progress*100)+' %')}});
 try{const{data}=await w.recognize(img);return data.text||''}finally{await w.terminate()}}
