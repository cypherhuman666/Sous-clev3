'use strict';
const APP_V='4.3.0';
const $=s=>document.querySelector(s),uid=()=>crypto.randomUUID(),enc=new TextEncoder(),dec=new TextDecoder();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nz=s=>[...String(s||'').normalize('NFC')].map(c=>c.normalize('NFD').replace(/[\u0300-\u036f]/g,'')).join('').toLowerCase();
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const days=d=>Math.round((new Date(d+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5);
const fr=d=>d?new Date(d+'T12:00:00').toLocaleDateString('fr-FR'):'';
const addM=(d,m)=>{const [y,mo,da]=d.split('-').map(Number);const t=new Date(Date.UTC(y,mo-1+m,1));const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();t.setUTCDate(Math.min(da,last));return t.toISOString().slice(0,10)};
const addD=(d,n)=>{const t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')};
const when=j=>j<0?`dépassé de ${-j} j`:j===0?"aujourd'hui":`dans ${j} j`;
const b64=b=>{const u=new Uint8Array(b.buffer||b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let db,KEY=null,CFG=null,DB=[],tab='home',last=Date.now(),q='';
/* ---------- stockage local (IndexedDB) ---------- */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('rtvem',1);r.onupgradeneeded=()=>['meta','recs','blobs'].forEach(n=>r.result.createObjectStore(n));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const tx=(s,m,f)=>new Promise((res,rej)=>{const t=db.transaction(s,m);const o=f(t.objectStore(s));t.oncomplete=()=>res(o&&o.result);t.onerror=()=>rej(t.error)});
const iget=(s,k)=>tx(s,'readonly',o=>o.get(k)),iput=(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)),idel=(s,k)=>tx(s,'readwrite',o=>o.delete(k)),iall=s=>tx(s,'readonly',o=>o.getAll());
/* ---------- chiffrement AES-256-GCM, clé dérivée du mot de passe (jamais stockée) ---------- */
async function derive(pw,salt,it=600000){const m=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:it,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(buf){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv,d:await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,buf)}}
const open=o=>crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},KEY,o.d);
async function save(r){if(!r.at)r.at=Date.now();const i=DB.findIndex(x=>x.id===r.id);i<0?DB.push(r):DB[i]=r;await persist(r)}
async function rm(r){if(r.f)await idel('blobs',r.f);DB=DB.filter(x=>x.id!==r.id);await idel('recs',r.id)}
async function saveFile(file){const id=uid(),buf=await file.arrayBuffer();await iput('blobs',id,KEY?{id,...await seal(buf)}:{id,iv:null,d:buf});return id}
async function showFile(id,mime){const o=await iget('blobs',id);if(!o)return alert('Fichier introuvable.');const buf=o.iv?await open(o):o.d;const u=URL.createObjectURL(new Blob([buf],{type:mime||'application/octet-stream'}));const m=document.createElement('div');m.className='modal v';m.innerHTML=(mime||'').startsWith('image/')?`<img class=view src="${u}" alt="Document">`:`<a class="pri lnk" href="${u}" download>Télécharger le fichier</a>`;m.onclick=e=>{if(e.target.tagName==='A')return;URL.revokeObjectURL(u);m.remove()};document.body.append(m)}
async function load(){DB=[];TRASH=[];const lim=Date.now()-30*864e5;for(const o of await iall('recs')){let r;try{r=o.plain||JSON.parse(dec.decode(await open(o)))}catch(e){continue}if(r.del){if(r.del<lim)await rm(r);else TRASH.push(r)}else DB.push(r)}navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}
async function unlock(pw){try{KEY=await derive(pw,CFG.salt,CFG.it||310000);if(dec.decode(await open(CFG.chk))!=='ok')throw 0;await load();render();return true}catch(e){KEY=null;return false}}
async function enablePw(pw){const salt=crypto.getRandomValues(new Uint8Array(16));KEY=await derive(pw,salt);for(const b of await iall('blobs'))if(!b.iv)await iput('blobs',b.id,{id:b.id,...await seal(b.d)});for(const r of [...DB])await save(r);for(const r of [...TRASH])await persist(r);CFG={...(CFG||{}),mode:'pw',salt,it:600000,chk:await seal(enc.encode('ok')),stade:(CFG&&CFG.stade)||1};await iput('meta','cfg',CFG)}
async function changePw(op,np){try{const k0=await derive(op,CFG.salt,CFG.it||310000);if(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:CFG.chk.iv},k0,CFG.chk.d))!=='ok')return false}catch(e){return false}
 const bl=[];for(const b of await iall('blobs'))bl.push([b.id,b.iv?await open(b):b.d]);
 const salt=crypto.getRandomValues(new Uint8Array(16));KEY=await derive(np,salt);
 for(const [id,buf] of bl)await iput('blobs',id,{id,...await seal(buf)});
 for(const r of [...DB])await save(r);for(const r of [...TRASH])await persist(r);
 CFG={...CFG,mode:'pw',salt,it:600000,chk:await seal(enc.encode('ok'))};await iput('meta','cfg',CFG);return true}
function lock(){KEY=null;DB=[];TRASH=[];document.querySelectorAll('.modal').forEach(m=>m.remove());lockScreen()}
/* ---------- catalogue : biens à vérifier dans un contrat d'assurance habitation ---------- */
const BIENS=[
['Extérieurs (souvent regroupés sous « jardin »)',[['Clôture / barrière',['cloture','barriere','grillage']],['Portail',['portail']],['Motorisation du portail',['motorisation','automatisme']],['Portillon',['portillon']],['Interphone / visiophone',['interphone','visiophone','portier']],['Brise-vue / canisses',['brise-vue','brise vue','canisse','occultation']],['Abri de jardin',['abri de jardin','cabanon','remise']],['Terrasse / pergola',['terrasse','pergola','store banne']],['Piscine / spa',['piscine','spa','bassin']],['Arbres et plantations',['arbre','plantation','vegetaux','haie','pelouse']],['Mobilier de jardin / barbecue',['mobilier de jardin','salon de jardin','barbecue']],['Panneaux solaires',['panneau solaire','panneaux solaires','photovoltaique']],['Antenne / parabole',['antenne','parabole']],['Boîte aux lettres',['boite aux lettres']]]],
['Dans la maison',[['Informatique / TV',['informatique','multimedia','television','ordinateur']],['Outils / atelier',['outillage','outil','atelier']],['Objets de valeur',['objet de valeur','objets de valeur','bijou']],['Dépendances / garage',['dependance','garage','annexe']]]],
['Événements',[['Grêle',['grele']],['Tempête / vent',['tempete','vent']],['Vol / vandalisme',['vol','vandalisme','cambriolage']],['Incendie / foudre',['incendie','foudre']],['Dégât des eaux',['degat des eaux','degats des eaux','fuite']],['Catastrophe naturelle',['catastrophe naturelle','catastrophes naturelles','catnat']]]]];
const house=()=>DB.find(r=>r.kind==='h')||{id:'house',kind:'h',owned:{},text:''};
function cross(){const h=house(),raw=h.text.normalize('NFC'),t=nz(raw),out=[];
 for(const [g,items] of BIENS)for(const [n,kws] of items){if(!h.owned[g+'|'+n])continue;const hits=[];
  for(const kw of kws){const re=new RegExp('(?<![a-z0-9])'+kw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:s|x)?(?![a-z0-9])','g');let m;while((m=re.exec(t))&&hits.length<3)hits.push(raw.slice(Math.max(0,m.index-90),m.index+kw.length+110).replace(/\s+/g,' '))}
  out.push({n,hits})}
 return out.sort((a,b)=>!a.hits.length===!b.hits.length?0:!a.hits.length?-1:1)}
function xHtml(R,h){if(!h.text.trim())return '<p class=warn>Colle d\'abord le texte de ton contrat.</p>';if(!R.length)return '<p class=warn>Coche au moins un bien.</p>';
 const jar=/\bjardin\b/.test(nz(h.text)),miss=R.filter(r=>!r.hits.length).length;
 return(jar?'<div class="card am"><b>Le mot « jardin » apparaît dans ton contrat.</b><br><span class=mu>Cherche sa définition : il peut englober clôtures, portail, motorisation, interphone, brise-vue… et pas forcément les arbres ou les plantes.</span></div>':'')+
 R.map(r=>r.hits.length?`<div class="card ok"><b>${esc(r.n)}</b> <span class="bd b-ok">mention trouvée</span>${r.hits.map(x=>`<q>…${esc(x)}…</q>`).join('')}</div>`:`<div class="card wr"><b>⚠ ${esc(r.n)}</b><br><span class=err>Aucune mention trouvée dans le texte collé.</span> <span class=mu>Demande à ton assureur, par écrit, si ce bien est couvert.</span></div>`).join('')+
 `<p class=mu>${R.length-miss} bien(s) mentionné(s), ${miss} sans mention. Une mention ne prouve pas la couverture : lis l'extrait en entier (exclusions, plafonds, franchises). L'outil cherche des mots, il ne remplace pas ton assureur.</p>`}
/* ---------- formulaires ---------- */
const CATS=['Contrat','Assurance','Fiche de paie','Impôts','Facture','Santé','Logement','Autre'];
const DF={'Fiche de paie':[['mois','Mois concerné','month'],['brut','Salaire brut (€)','number'],['net','Net à payer (€)','number'],['pas','Prélèvement à la source (%)','number'],['tr','Titres-restaurant (€)','number'],['cv','Chèques-vacances (€)','number']],
'Assurance':[['assureur','Assureur','text'],['numc','N° de contrat','text'],['tel','Téléphone assistance / sinistre','tel'],['ech','Échéance annuelle','date'],['prime','Prime annuelle (€)','number']],
'Impôts':[['annee','Année','number'],['rfr','Revenu fiscal de référence (€)','number'],['impot','Impôt (€)','number']],
'Facture':[['four','Fournisseur','text'],['mont','Montant (€)','number']],
'Santé':[['prat','Praticien / organisme','text'],['mont','Montant (€)','number']],
'Logement':[['bailleur','Bailleur / agence','text'],['mont','Loyer ou montant (€)','number']]};
const dd=r=>r.date||(r.mois?r.mois+'-01':'')||'';
const eur=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n||0);
const num=s=>{const v=parseFloat(String(s||'').replace(/\s/g,'').replace(',','.'));return isNaN(v)?'':String(v)};
function guess(cat,t){const T=t.replace(/\s+/g,' '),g=re=>{const m=T.match(re);return m?m[1]:''},o={};
 if(cat==='Fiche de paie'){o.net=num(g(/net\s+(?:à|a)\s+payer(?:\s+avant\s+imp[oô]t)?[^0-9]{0,30}(\d[\d\s]*[.,]\d{2})/i));o.brut=num(g(/salaire\s+brut[^0-9]{0,30}(\d[\d\s]*[.,]\d{2})/i));o.pas=num(g(/taux[^0-9]{0,40}(\d{1,2}[.,]\d{1,2})\s*%/i));
  const mo=T.match(/(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)\s+(20\d\d)/i);if(mo)o.mois=mo[2]+'-'+String(['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'].indexOf(nz(mo[1]))+1).padStart(2,'0')}
 if(cat==='Assurance')o.numc=g(/contrat\s*(?:n[°o]|num[ée]ro)?\s*:?\s*([A-Z0-9][A-Z0-9\-\/]{4,})/i);
 if(cat==='Facture'||cat==='Santé'||cat==='Logement')o.mont=num(g(/(?:total|montant)\s+(?:ttc|à payer|a payer|net)?[^0-9]{0,20}(\d[\d\s]*[.,]\d{2})/i));
 return Object.fromEntries(Object.entries(o).filter(([k,v])=>v))}
let pdfjs;async function pdfText(file){pdfjs=pdfjs||await import('./pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs';
 const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:false}).promise;let t='';
 for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);t+=(await pg.getTextContent()).items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('')+'\n'}return t}
const postit=r=>(DF[r.cat]||[]).filter(([k])=>r[k]!==undefined&&String(r[k]).trim()!=='').map(([k,l,t])=>`<div class=pr><span>${esc(l.replace(/ \(.*\)$/,''))}</span><b>${esc(t==='date'?fr(r[k]):t==='month'?r[k].slice(5)+'/'+r[k].slice(0,4):r[k]+(l.includes('(€)')?' €':l.includes('(%)')?' %':''))}</b></div>`).join('');
const F={cat:'',year:'',sort:'desc',q:'',n:30};
const mlab=k=>k?new Date(k+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}):'Sans date';
function dList(){let D=DB.filter(x=>x.kind==='d');const k=nz(F.q);
 if(F.cat)D=D.filter(x=>x.cat===F.cat);if(F.year)D=D.filter(x=>dd(x).slice(0,4)===F.year);if(k)D=D.filter(x=>hay(x).includes(k));
 D.sort((a,b)=>F.sort==='asc'?dd(a).localeCompare(dd(b)):dd(b).localeCompare(dd(a)));
 if(!D.length)return '<p class=mu>Aucun papier ne correspond.</p>';
 let cur=null,out='<p class=mu>'+D.length+' papier(s)</p>';
 for(const r of D.slice(0,F.n)){const m=dd(r).slice(0,7);if(m!==cur){cur=m;out+=`<h4>${esc(mlab(m))}</h4>`}
  out+=`<div class="card${pop(r)}"><b>${esc(r.title)}</b> <span class=mu>${esc(r.cat)}${dd(r)?' · '+fr(dd(r)):''}</span>${postit(r)}${r.note?`<div class=mu>${esc(r.note.slice(0,160))}</div>`:''}${actions(r)}</div>`}
 return out+(D.length>F.n?`<div class=row><button class=ghost data-a=more>Afficher plus (${D.length-F.n} restants)</button></div>`:'')}
const bud=()=>{let b=DB.find(r=>r.kind==='b');if(!b){b={id:'bud',kind:'b',rev:'',projet:'',epargne:''};DB.push(b)}return b};
function bData(){const b=bud(),paies=DB.filter(x=>x.kind==='d'&&x.cat==='Fiche de paie'&&+x.net>0).sort((a,c)=>dd(c).localeCompare(dd(a))),t3=paies.slice(0,3),auto=t3.length?t3.reduce((s,x)=>s+ +x.net,0)/t3.length:0;
 const R=+b.rev>0?+b.rev:auto,sum=c=>DB.filter(x=>x.kind==='c'&&x.cat===c).reduce((s,x)=>s+(+x.m||0),0);
 return{b,paies,auto,R,I:sum('Indispensable'),A:sum('Ajustable'),S:sum('Superflu'),C:sum('Crédit'),P:+b.projet||0,E:+b.epargne||0}}
function bResult(){const{R,I,A,S,C,P,E}=bData();if(!R)return '<p class=warn>Indique ton revenu mensuel net, ou ajoute tes fiches de paie dans Papiers.</p>';
 const T=I+A+S+C,reste=R-T,apres=reste-P,taux=(C+P)/R*100,ess=I+C,m3=ess*3,m6=ess*6;
 return `<div class="card ${apres<0?'wr':apres<R*.1?'am':'ok'}"><b>Reste à vivre</b><div class=pr><span>Revenu net</span><b>${eur(R)}</b></div><div class=pr><span>Charges</span><b>− ${eur(T)}</b></div><div class=pr><span>Reste à vivre actuel</span><b>${eur(reste)}</b></div>${P?`<div class=pr><span>Après ton projet (${eur(P)}/mois)</span><b>${eur(apres)}</b></div>`:''}${A+S?`<div class=pr><span>Marge de manœuvre (ajustable + superflu)</span><b>${eur(A+S)}</b></div>`:''}</div>
 <div class="card ${taux>35?'wr':'ok'}"><b>Taux d'endettement : ${taux.toFixed(1)} %</b><br><span class=mu>${taux>35?'Au-dessus du repère de 35 % que les banques utilisent souvent : un crédit risque d\'être refusé ou tendu.':'Sous le repère de 35 % que les banques utilisent souvent.'} Repère indicatif, pas une règle pour tous les crédits.</span></div>
 <div class="card ${E&&E<m3?'am':'ok'}"><b>Matelas de sécurité</b><br><span class=mu>Besoins essentiels : ${eur(ess)}/mois. Cible : 3 à 6 mois, soit ${eur(m3)} à ${eur(m6)}.</span>${E?`<br>${E<m3?'Il manque '+eur(m3-E)+' pour atteindre 3 mois.':E>m6?eur(E-m6)+' dorment au-delà de 6 mois : de quoi envisager de l\'épargne.':'Ton épargne est dans la cible.'}`:''}</div>
 <p class=mu>Estimation indicative, pas un conseil financier.</p>`}
const FORMS={
 g:['Garantie',[['obj','Objet','text'],['shop','Magasin','text'],['date',"Date d'achat",'date'],['prix','Prix payé (€), pour le compteur de biens sous garantie','number'],['cm','Garantie commerciale en mois (0 si aucune)','number'],['note','Notes (numéro de série, extension…)','area'],['file','Photo du ticket de caisse','file']],['obj','date']],
 v:['Véhicule',[['name','Nom','text'],['type','Type','select',['Voiture','Moto','Autre']]],['name']],
 e:['Entretien',[['date','Date','date'],['type','Intervention','select',['Vidange','Pneus','Freins','Contrôle technique','Distribution','Batterie','Réparation','Autre']],['km','Kilométrage','number'],['cost','Coût (€)','number'],['next','Prochaine échéance (date)','date'],['note','Notes','area'],['file','Facture ou photo','file']],['date']],
 d:['Papier',[['cat','Catégorie','select',CATS],['title','Titre','text'],['date','Date du document','date'],['note','Notes / infos importantes','area'],['file','Fichier ou photo','file']],['title']],
 c:['Charge mensuelle',[['nom','Nom (ex. Loyer, assurance auto)','text'],['m','Montant par mois (€)','number'],['cat','Type','select',['Indispensable','Ajustable','Superflu','Crédit']],['jour','Jour de prélèvement (1 à 31, facultatif)','number']],['nom','m']],
 f:['Proche',[['nom','Nom / prénom','text'],['role','Lien','select',['Conjoint','Enfant','Parent','Ami','Animal']],['date','Date de naissance','date'],['note','Idées de cadeaux, notes','area']],['nom']],
 env:['Enveloppe (projet)',[['nom','Nom du projet (Noël, vacances…)','text'],['icon','Icône','select',['🎄 Noël','🎂 Anniversaires','🏖️ Vacances','🚗 Voiture','🏠 Travaux','🎁 Autre']],['objectif','Objectif (€)','number'],['actuel','Déjà mis de côté (€)','number'],['echeance','Date cible (facultatif)','date']],['nom','objectif']]};
function openForm(kind,rec){const [title,f0,req]=FORMS[kind],fields=kind==='d'?[f0[0],f0[1],f0[2],...(DF[rec.cat]||[]),f0[3],f0[4]]:f0,m=document.createElement('div');m.className='modal';
 m.innerHTML=`<form class=sheet><h3>${esc(title)}</h3>`+fields.map(([k,l,t,o])=>`<label>${esc(l)}`+(t==='select'?`<select name=${k}>${o.map(x=>`<option${rec[k]===x?' selected':''}>${esc(x)}</option>`).join('')}</select>`:t==='area'?`<textarea name=${k} rows=3>${esc(rec[k]||'')}</textarea>`:t==='file'?`<input type=file name=${k} accept="image/*,application/pdf">${rec.f?'<span class=mu>Un fichier est déjà enregistré ; en choisir un autre le remplace.</span>':''}`:`<input name=${k} type=${t}${t==='number'?' step=any':''} value="${esc(rec[k]??'')}">`)+'</label>').join('')+'<p class=err id=er></p><div class=row><button type=button class=ghost>Annuler</button><button class=pri>Enregistrer</button></div></form>';
 m.querySelector('.ghost').onclick=()=>m.remove();
 if(kind==='d'){const cs=m.querySelector('select[name=cat]');cs.value=rec.cat||'Contrat';
  cs.onchange=()=>{const fd=new FormData(m.querySelector('form')),v={};for(const f of fields)if(f[2]!=='file')v[f[0]]=fd.get(f[0]);m.remove();openForm(kind,{...rec,...v})};
 }
 const fi=m.querySelector('input[type=file]');
 if(fi&&['d','g','e'].includes(kind))fi.onchange=async()=>{const f=fi.files[0],st=m.querySelector('#er');if(!f)return;
  const old=m.querySelector('.scanbox');if(old){const i0=old.querySelector('img');if(i0)URL.revokeObjectURL(i0.src);old.remove()}
  let beam=null;if(f.type.startsWith('image/')){const bx=document.createElement('div');bx.className='scanbox';const im=document.createElement('img');im.className='prev';im.alt='Aperçu';im.src=URL.createObjectURL(f);beam=document.createElement('div');beam.className='scan-overlay';bx.append(im,beam);fi.after(bx)}
  st.className='mu';st.textContent='Lecture…';
  try{const tx=await lireTexte(f,t=>st.textContent=t);if(beam)beam.remove();if(tx&&tx.trim().length>=30&&navigator.vibrate)navigator.vibrate(50);
   if(tx===null){st.textContent='Photo enregistrée mais non lue : saisis les infos clés à la main (lecture automatique non installée, voir Réglages).';return}
   if(tx.trim().length<30){st.textContent='Aucun texte lisible (scan ou photo floue) : saisis les infos à la main.';return}
   rec.txt=tx.slice(0,30000);const cs=m.querySelector('select[name=cat]'),n=await remplir(m,kind,cs?cs.value:'',tx);
   st.textContent=n?'Fichier lu : '+n+' champ(s) pré-rempli(s). Vérifie-les avant d\'enregistrer.':'Fichier lu (texte gardé pour la recherche). Aucun champ reconnu : remplis-les à la main.'}
  catch(x){if(beam)beam.remove();st.className='err';st.textContent='Lecture impossible : '+x.message}};
 m.querySelector('form').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),r={...rec,kind};
  for(const f of fields)if(f[2]!=='file')r[f[0]]=fd.get(f[0]);
  const miss=fields.filter(f=>req.includes(f[0])&&!String(r[f[0]]||'').trim());
  if(miss.length)return $('#er').textContent='À remplir : '+miss.map(f=>f[1]).join(', ');
  const fl=fd.get('file');if(fl&&fl.size){if(rec.f)await idel('blobs',rec.f);r.f=await saveFile(fl);r.mime=fl.type;r.fn=fl.name}
  const nu=!rec.id;r.id=rec.id||uid();await save(r);if(kind==='d'&&r.cat==='Assurance'&&+r.prime>0)await proposeCharge(r);if(nu)juice();m.remove();render()};
 document.body.append(m)}
/* ---------- vues ---------- */
const TABS=[['home','Accueil'],['d','Papiers'],['g','Garanties'],['v','Véhicules'],['h','Maison'],['b','Budget'],['f','Famille']];
const label=x=>x.kind==='g'?x.obj:x.kind==='v'?x.name:x.kind==='e'?x.type+' · '+((DB.find(v=>v.id===x.vid)||{}).name||''):x.kind==='c'||x.kind==='f'||x.kind==='env'?x.nom:x.title;
const sub=x=>x.kind==='g'?'Garantie · '+(x.shop||'')+' · '+fr(x.date):x.kind==='v'?'Véhicule · '+x.type:x.kind==='e'?'Entretien · '+fr(x.date):x.kind==='c'?'Charge · '+x.cat:x.kind==='f'?'Famille · '+x.role:x.kind==='env'?'Enveloppe · '+eur(x.objectif):'Papier · '+x.cat;
const hay=r=>nz([r.obj,r.shop,r.note,r.name,r.title,r.cat,r.type,r.fn,r.assureur,r.numc,r.four,r.prat,r.bailleur,r.nom,r.txt,(DB.find(x=>x.id===r.vid)||{}).name].join(' '));
const bd=(t,d)=>{const j=days(d);return `<span class="bd ${j<0?'b-wr':j<90?'b-am':'b-ok'}">${t} : jusqu'au ${fr(d)}${j<0?' (expirée)':' ('+j+' j)'}</span>`};
const actions=r=>`<div class=row>${r.f?`<button class="sm ghost" data-a=file data-id=${r.id}>Voir le fichier</button>`:''}${r.kind==='g'?`<button class="sm ghost" data-a=claim data-id=${r.id}>Écrire au vendeur</button>`:''}<button class="sm ghost" data-a=edit data-id=${r.id}>Modifier</button><button class="sm ghost" data-a=del data-id=${r.id}>Supprimer</button></div>`;
function echeances(){const a=[];for(const r of DB){
 if(r.kind==='g'){a.push({k:'g',t:'Garantie légale',n:r.obj,d:addM(r.date,24)});if(+r.cm>0)a.push({k:'g',t:'Garantie commerciale',n:r.obj,d:addM(r.date,+r.cm)})}
 if(r.kind==='e'&&r.next&&!DB.some(x=>x.kind==='e'&&x.vid===r.vid&&x.type===r.type&&x.date>r.date)){const v=DB.find(x=>x.id===r.vid);a.push({k:'e',t:r.type,n:v?v.name:'',d:r.next})}
 if(r.kind==='f'&&r.date&&r.role!=='Animal')a.push({k:'f',t:'Anniversaire',n:r.nom,d:nextBday(r.date)})}
 return a.map(x=>({...x,j:days(x.d)})).sort((x,y)=>x.j-y.j)}
const alerts=()=>echeances().filter(x=>x.k==='f'?x.j<=30:x.j<=90&&(x.j>=-30||x.k==='e'));
/* ---------- recherche intelligente (locale) ---------- */
function smart(query){const toks=nz(query).split(/\s+/).filter(Boolean);if(!toks.length)return[];
 const W=[['title',5],['nom',5],['obj',5],['name',5],['cat',3],['type',3],['shop',3],['assureur',3],['four',3],['prat',3],['bailleur',3],['numc',3],['fn',2],['note',2],['txt',1]];
 const out=[];for(const r of DB){if(r.kind==='h'||r.kind==='b')continue;let sc=0,all=true;
  for(const t of toks){let ok=false;for(const[f,w]of W){if(r[f]&&nz(r[f]).includes(t)){sc+=w;ok=true}}const v=DB.find(x=>x.id===r.vid);if(v&&nz(v.name).includes(t)){sc+=2;ok=true}if(!ok){all=false;break}}
  if(all)out.push([sc,r])}
 return out.sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
function snip(r,query){const t=String(r.txt||r.note||'').replace(/\s+/g,' '),k=nz(query).split(/\s+/).filter(Boolean)[0];if(!t||!k)return '';const i=nz(t).indexOf(k);return i<0?'':'<q>…'+esc(t.slice(Math.max(0,i-60),i+100))+'…</q>'}
const homeV=()=>`<div class=row><button class="pri sm" data-a=recu>+ Ticket ou facture</button><button class="ghost sm" data-a=photo>Photographier</button><button class="ghost sm" data-a=assist>Assistant</button></div><input type=file id=rcf accept="image/*,application/pdf,text/plain" multiple hidden><input type=file id=rcc accept="image/*" capture=environment hidden><div id=inb></div><input id=q type=search placeholder="Cherche un papier, un objet, une garantie…" value="${esc(q)}"><div id=hm>${homeBody()}</div>`;
function gView(){const G=DB.filter(x=>x.kind==='g').sort((a,b)=>b.date.localeCompare(a.date));
 return '<div class=row><button class=pri data-a=add data-k=g>+ Ajouter une garantie</button></div>'+(G.length?G.map(r=>{const l=addM(r.date,24),c=+r.cm>0?addM(r.date,+r.cm):null;
  return `<div class="card ${days(l)<0&&(!c||days(c)<0)?'wr':''}${pop(r)}"><b>${esc(r.obj)}</b> <span class=mu>${esc(r.shop||'')} · acheté le ${fr(r.date)}</span><br>${bd('Légale (2 ans, vendeur)',l)}${c?bd('Commerciale '+r.cm+' mois',c):''}${r.note?`<div class=mu>${esc(r.note)}</div>`:''}${actions(r)}</div>`}).join(''):'<p class=mu>Ajoute un achat avec sa date : l\'app calcule la garantie légale de 2 ans chez le vendeur et ta garantie commerciale éventuelle.</p>')+
 '<p class=mu>Garantie légale de conformité : 2 ans à partir de la livraison, auprès du vendeur professionnel. Cas particuliers (achat entre particuliers, usage professionnel) : à vérifier.</p>'}
function vView(){const V=DB.filter(x=>x.kind==='v');
 return '<div class=row><button class=pri data-a=add data-k=v>+ Ajouter un véhicule</button></div>'+(V.length?V.map(v=>{const E=DB.filter(x=>x.kind==='e'&&x.vid===v.id).sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class=card><b>${esc(v.name)}</b> <span class=mu>${esc(v.type)}${E[0]&&E[0].km?' · '+esc(E[0].km)+' km':''}</span>`+E.slice(0,6).map(e=>`<div class=card data-a=edit data-id=${e.id}><b>${esc(e.type)}</b> <span class=mu>${fr(e.date)}${e.km?' · '+esc(e.km)+' km':''}${e.cost?' · '+esc(e.cost)+' €':''}</span>${e.next?`<br><span class=mu>Prochaine : ${fr(e.next)}</span>`:''}${e.f?` <button class="sm ghost" data-a=file data-id=${e.id}>Facture</button>`:''}</div>`).join('')+`<div class=row><button class="sm pri" data-a=add data-k=e data-vid=${v.id}>+ Entretien</button><button class="sm ghost" data-a=edit data-id=${v.id}>Modifier</button><button class="sm ghost" data-a=del data-id=${v.id}>Supprimer</button></div></div>`}).join(''):'<p class=mu>Ajoute ta voiture ou ta moto, puis chaque entretien (vidange, pneus, contrôle technique…) avec la date de la prochaine échéance pour être prévenu.</p>')}
function hView(){const h=house();
 return '<h2>1. Ce que tu possèdes</h2><p class=mu>Coche ce qui existe chez toi.</p>'+BIENS.map(([g,items])=>`<h4>${esc(g)}</h4>`+items.map(([n])=>`<label class=chk><input type=checkbox data-k="${esc(g+'|'+n)}" ${h.owned[g+'|'+n]?'checked':''}> ${esc(n)}</label>`).join('')).join('')+
 `<h2>2. Ton contrat</h2><p class=mu>Copie le texte du contrat (depuis le PDF ou l'e-mail) et colle-le ici.</p><textarea id=ct rows=8>${esc(h.text)}</textarea><label>Ou lis un PDF numérique (contrat)<input type=file id=cpdf accept="application/pdf"></label><div class=row><button class=pri data-a=cross>Vérifier mes biens</button></div><div id=xr></div>`}
function dView(){const all=DB.filter(x=>x.kind==='d'),yrs=[...new Set(all.map(x=>dd(x).slice(0,4)).filter(Boolean))].sort().reverse();
 return '<div class=row><button class=pri data-a=add data-k=d>+ Ajouter un papier</button></div>'+(all.length?`<input id=dq type=search placeholder="Cherche dans tes papiers…" value="${esc(F.q)}"><div class=row><select data-f=cat aria-label="Catégorie"><option value="">Toutes catégories</option>${CATS.map(c=>`<option${F.cat===c?' selected':''}>${esc(c)}</option>`).join('')}</select><select data-f=year aria-label="Année"><option value="">Toutes années</option>${yrs.map(y=>`<option${F.year===y?' selected':''}>${y}</option>`).join('')}</select><select data-f=sort aria-label="Tri"><option value=desc${F.sort==='desc'?' selected':''}>Plus récents</option><option value=asc${F.sort==='asc'?' selected':''}>Plus anciens</option></select></div><div id=dl>${dList()}</div>`:'<p class=mu>Contrats, fiches de paie, avis d\'impôts, factures : ajoute-les ici avec leurs infos clés, elles s\'affichent en post-it. Un PDF numérique est lu automatiquement.</p>')}
function sView(){return '<h2>Protection</h2>'+(CFG.mode==='pw'?'<div class="card ok">Chiffrement AES-256-GCM actif. La clé est dérivée de ton mot de passe et n\'est jamais stockée.</div><div class=row><button class=ghost data-a=lock>Verrouiller maintenant</button><button class=ghost data-a=chpw>Changer le mot de passe</button></div>':'<div class="card wr">Données non chiffrées sur cet appareil.</div><form id=ep><label>Nouveau mot de passe (12 caractères min.)<input type=password id=np autocomplete=new-password></label><p class=warn>Mot de passe perdu = données perdues. Aucune récupération n\'est possible.</p><p class=err id=er></p><button class=pri>Activer le chiffrement</button></form>')+
 '<h2>Sauvegarde</h2><p class=mu>Tout reste dans ce navigateur. Si tu vides les données du navigateur ou changes de téléphone, il te faut une sauvegarde.</p><div class=row><button class=pri data-a=exp>Exporter une sauvegarde</button><button class=ghost data-a=imp>Importer</button></div><input type=file id=imf accept=".json" hidden>'+
 '<h2>Photos, tickets et assistant IA</h2><div id=iap><p class=mu>Chargement…</p></div><h2>Corbeille</h2>'+trashHtml()+'<h2>Dossier et partage</h2><p class=mu>Prépare un dossier à imprimer ou à enregistrer en PDF (sinistre, location, banque), ou envoie des papiers chiffrés à un proche : il les ouvre dans son Sous Clé avec le mot de passe que tu lui donnes à part.</p><div class=row><button class=ghost data-a=dossier>Dossier à imprimer (PDF)</button><button class=ghost data-a=share>Envoyer des papiers chiffrés</button></div><div class=row><button class=ghost data-a=impshare>Importer un dossier reçu</button></div><input type=file id=shf accept=".souscle,.json" hidden><h2>Affichage</h2><label class=chk><input type=checkbox data-all=1 '+(CFG.all?'checked':'')+'> Afficher toutes les rubriques dès le départ</label><h2>Partager mon bilan</h2><p class=mu>Crée une image avec tes totaux (jamais de noms ni de documents) à partager.</p><div class=row><button class=ghost data-a=bilan>Créer l\'image de mon bilan</button></div><h2>Essayer avec des exemples</h2><p class=mu>Remplit l\'app avec de faux exemples pour découvrir les fonctions. Tu peux les supprimer d\'un geste.</p><div class=row><button class=ghost data-a=demo>Charger des exemples</button><button class=ghost data-a=undemo>Supprimer les exemples</button></div><h2>Réparer</h2><p class=mu>Si une fonction ne marche pas après une mise à jour, vide la mémoire interne de l\'appli. Tes papiers ne sont pas touchés.</p><div class=row><button class=ghost data-a=repair>Réparer l\'appli</button></div><h2>Zone sensible</h2><div class=row><button class=ghost data-a=wipe>Tout effacer de cet appareil</button></div><h2>À savoir</h2><p class=mu>Sous Clé version '+APP_V+'. Les PDF numériques sont lus sur ton téléphone ; les photos le sont aussi si la lecture automatique est installée (voir ci-dessus). Aucune donnée ne quitte l\'appareil, sauf le téléchargement unique du modèle d\'IA si tu l\'actives.</p>'}
const KEYHOLE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a5 5 0 0 0-2.3 9.4L8.5 21h7l-1.2-8.1A5 5 0 0 0 12 3.5z"/></svg>';
const ICONS={home:'<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',g:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',v:'<path d="M3 16v-4l2-5h14l2 5v4zM3 16v2h3v-2M18 16v2h3v-2M5 12h14"/>',h:'<path d="M4 20V10l8-6 8 6v10zM10 20v-6h4v6"/>',d:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',b:'<path d="M3 7h16a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2zM3 7l2-3h12M16 13h3"/>',f:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',s:'<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>'};
const hero=t=>`<div class=hero><div class=mark>${KEYHOLE}</div><h1>Sous Clé</h1><p class=mu>${t}</p></div>`;
function render(){const st=stageNow();
 if(CFG.stade&&st>CFG.stade)toast(st===2?'🔓 Papiers, Garanties, Budget et Famille débloqués':'🔓 Maison et Véhicules débloqués');
 if(!CFG.stade||st>CFG.stade){CFG.stade=Math.max(st,CFG.stade||1);iput('meta','cfg',CFG)}
 const tabs=visibleTabs();if(tab!=='s'&&!tabs.some(t=>t[0]===tab))tab='home';
 const v={home:homeV,g:gView,v:vView,h:hView,d:dView,s:sView,b:bView,f:fView}[tab];
 $('#app').innerHTML=`<header><div class=brand>${KEYHOLE}<h1>Sous Clé</h1></div><span class="pill${CFG.mode==='pw'?'':' bad'}">${CFG.mode==='pw'?'Chiffré':'Non protégé'}</span><button class=gear data-a=tab data-t=s aria-label="Réglages"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.s}</svg></button></header><main>${v()}</main><nav>${tabs.map(([k,l])=>`<button class="${k===tab?'on':''}" data-a=tab data-t=${k}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${l}</span></button>`).join('')}</nav>`;
 if(PULSE){PULSE=0;const b=$('.brand');b.classList.add('glow');setTimeout(()=>b.classList.remove('glow'),1400)}
 dyn();checkBadges();if(tab==='home')refreshInbox();if(tab==='s')iaPanel()}
/* ---------- écrans d'entrée ---------- */
function setup(){$('#app').innerHTML='<div class=center>'+hero('Tes papiers restent sous clé. Rien n\'est envoyé nulle part.')+'<form id=sf><label>Mot de passe (12 caractères min.)<input type=password id=p1 autocomplete=new-password></label><label>Confirme le mot de passe<input type=password id=p2 autocomplete=new-password></label><p class=warn>Mot de passe perdu = données perdues. Personne ne peut les récupérer. Fais des sauvegardes.</p><p class=mu>Astuce : une phrase de 4 ou 5 mots est plus solide et plus facile à retenir.</p><p class=err id=er></p><button class=pri>Créer mon coffre chiffré</button></form></div>';
 $('#sf').onsubmit=async e=>{e.preventDefault();const p=$('#p1').value;if(p.length<12)return $('#er').textContent='12 caractères minimum.';if(p!==$('#p2').value)return $('#er').textContent='Les deux mots de passe sont différents.';await enablePw(p);render()};
}
function lockScreen(){$('#app').innerHTML='<div class=center>'+hero('Saisis ton mot de passe pour ouvrir le coffre.')+'<form id=lf><label>Mot de passe<input type=password id=lp autocomplete=current-password></label><p class=err id=er></p><button class=pri>Ouvrir</button></form></div>';
 $('#lf').onsubmit=async e=>{e.preventDefault();const er=$('#er'),n=+localStorage.getItem('fa')||0,w=(+localStorage.getItem('ft')||0)-Date.now();if(w>0)return er.textContent='Trop d\'essais. Réessaie dans '+Math.ceil(w/1000)+' s.';er.textContent='';if(await unlock($('#lp').value)){localStorage.removeItem('fa');localStorage.removeItem('ft');return}localStorage.setItem('fa',n+1);if(n+1>=3)localStorage.setItem('ft',Date.now()+Math.min(15e3*2**(n-2),9e5));er.textContent='Mot de passe incorrect.'}}
/* ---------- actions ---------- */
function ics(){const ev=echeances().filter(x=>x.j>=0);if(!ev.length)return alert('Aucune échéance à venir.');
 const t=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',e=s=>String(s).replace(/[\\;,]/g,'\\$&'),d8=d=>d.replace(/-/g,''),al=(tr,tx)=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+e(tx),'TRIGGER:'+tr,'END:VALARM'];
 const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sous Cle//FR','CALSCALE:GREGORIAN'];
 for(const x of ev){L.push('BEGIN:VEVENT','UID:'+uid()+'@sous-cle','DTSTAMP:'+t,'DTSTART;VALUE=DATE:'+d8(x.d),'DTEND;VALUE=DATE:'+d8(addD(x.d,1)),'SUMMARY:'+e(x.t+' : '+x.n));
  if(x.k==='f')L.push('RRULE:FREQ=YEARLY');
  if(x.k!=='f')L.push(...al('-P29DT15H','Dans 30 jours : '+x.t+' '+x.n));
  L.push(...al('-P6DT15H','Dans 7 jours : '+x.t+' '+x.n),...al('-PT15H','Demain : '+x.t+' '+x.n),'END:VEVENT')}
 L.push('END:VCALENDAR');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([L.join('\r\n')],{type:'text/calendar'}));a.download='echeances-sous-cle.ics';a.click();
 alert(ev.length+' échéance(s) exportée(s), avec des rappels 30 jours, 7 jours et 1 jour avant (9 h). Ouvre le fichier pour les ajouter à ton agenda. Il contient les noms de tes objets : supprime-le ensuite si tu veux.')}
function claim({id}){const r=DB.find(x=>x.id===id);if(!r)return;
 const txt=`Objet : Défaut de conformité – ${r.obj}\n\nMadame, Monsieur,\n\nJ'ai acheté « ${r.obj} »${r.shop?' dans votre enseigne '+r.shop:''} le ${fr(r.date)} (preuve d'achat jointe). Cet article présente un défaut : [décris précisément la panne et depuis quand].\n\nAu titre de la garantie légale de conformité, qui s'applique pendant 2 ans à compter de la livraison du bien et indépendamment de toute garantie commerciale, je vous demande de procéder à sa réparation ou à son remplacement.\n\nDans l'attente de votre réponse sous 15 jours, je vous prie d'agréer, Madame, Monsieur, mes salutations distinguées.\n\n[Ton nom et ton numéro de téléphone]`;
 const m=document.createElement('div');m.className='modal';m.innerHTML='<div class=sheet><h3>Message au vendeur</h3><p class=mu>Modèle à adapter. En cas de doute sur tes droits, vérifie sur service-public.fr.</p><textarea id=cl rows=12></textarea><div class=row><button class=ghost id=cx>Fermer</button><button class=ghost id=cs>Partager</button><button class=pri id=cc>Copier</button></div></div>';
 document.body.append(m);const ta=m.querySelector('#cl');ta.value=txt;
 m.querySelector('#cx').onclick=()=>m.remove();
 m.querySelector('#cc').onclick=async e=>{try{await navigator.clipboard.writeText(ta.value);e.target.textContent='Copié ✓'}catch(x){ta.select()}};
 m.querySelector('#cs').onclick=()=>navigator.share?navigator.share({text:ta.value}).catch(()=>{}):ta.select()}
async function demo(){if(DB.some(x=>x.demo))return alert('Les exemples sont déjà chargés.');const t=today(),v=uid(),mk=o=>({id:uid(),demo:true,...o});
 const L=[mk({kind:'g',obj:'Cafetière (exemple)',shop:'Magasin Exemple',date:addM(t,-8),cm:12,prix:89,note:'Exemple : garantie commerciale de 1 an'}),
 mk({kind:'g',obj:'Aspirateur (exemple)',shop:'Magasin Exemple',date:addD(addM(t,-24),20),cm:0,prix:199,note:'Exemple : la garantie légale se termine bientôt'}),
 {id:v,demo:true,kind:'v',name:'Voiture (exemple)',type:'Voiture'},
 mk({kind:'e',vid:v,date:addM(t,-11),type:'Vidange',km:84200,cost:120,next:addD(t,25),note:'Exemple'}),
 mk({kind:'e',vid:v,date:addM(t,-3),type:'Pneus',km:91500,cost:380}),
 mk({kind:'f',nom:'Léa (exemple)',role:'Enfant',date:addM(t,-96),note:'Rêve d\'un vélo rouge'}),
 mk({kind:'env',nom:'Noël (exemple)',icon:'🎄 Noël',objectif:500,actuel:150,echeance:addM(t,3)}),
 mk({kind:'d',cat:'Impôts',title:'Avis d\'impôt (exemple)',date:addM(t,-5),annee:'2025',rfr:'19500',impot:'320'})];
 for(const r of L)await save(r);render()}
async function undemo(){for(const r of DB.filter(x=>x.demo))await rm(r);render()}
const act={
 tab:({t})=>{tab=t;q='';render()},
 add:({k,vid})=>openForm(k,vid?{vid}:{}),
 edit:({id})=>{const r=DB.find(x=>x.id===id);if(r)openForm(r.kind,r)},
 del:async({id})=>{const r=DB.find(x=>x.id===id);if(!r||!confirm('Mettre « '+label(r)+' » à la corbeille ? Tu pourras le restaurer pendant 30 jours.'))return;if(r.kind==='v')for(const e of DB.filter(x=>x.vid===id))await trash(e);await trash(r);render()},
 file:({id})=>{const r=DB.find(x=>x.id===id);if(r&&r.f)showFile(r.f,r.mime)},
 lock,
 cross:async()=>{const h=house();h.text=$('#ct').value;await save(h);$('#xr').innerHTML=xHtml(cross(),h)},
 exp:async()=>{if(CFG.mode==='none'&&!confirm('Cette sauvegarde ne sera pas chiffrée. Continuer ?'))return;
  const s=JSON.stringify({v:1,cfg:CFG,recs:await iall('recs'),blobs:await iall('blobs')},(k,v)=>v instanceof ArrayBuffer||ArrayBuffer.isView(v)?{__b:b64(v)}:v);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'application/json'}));a.download='sauvegarde-sous-cle-'+today()+'.json';a.click();localStorage.setItem('lb',today());render()},
 imp:()=>$('#imf').click(),ics,claim,demo,undemo,more:()=>{F.n+=30;$('#dl').innerHTML=dList()},
 chpw:()=>{const m=document.createElement('div');m.className='modal';m.innerHTML='<form class=sheet><h3>Changer le mot de passe</h3><label>Actuel<input type=password name=o autocomplete=current-password></label><label>Nouveau (12 caractères min.)<input type=password name=n autocomplete=new-password></label><label>Confirme<input type=password name=c autocomplete=new-password></label><p class=warn>Exporte une sauvegarde avant, et ne ferme pas l\'app pendant le changement.</p><p class=err id=er></p><div class=row><button type=button class=ghost>Fermer</button><button class=pri>Changer</button></div></form>';m.querySelector('.ghost').onclick=()=>m.remove();m.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(f.get('n').length<12)return $('#er').textContent='12 caractères minimum.';if(f.get('n')!==f.get('c'))return $('#er').textContent='Les deux saisies sont différentes.';$('#er').textContent='Chiffrement en cours…';$('#er').textContent=await changePw(f.get('o'),f.get('n'))?'Mot de passe changé.':'Mot de passe actuel incorrect.'};document.body.append(m)},
 wipe:async()=>{if(!confirm('Effacer définitivement tous les papiers de cet appareil ? Sans sauvegarde, c\'est irréversible.'))return;if(prompt('Tape EFFACER pour confirmer.')!=='EFFACER')return;db.close();await new Promise(r=>{const x=indexedDB.deleteDatabase('rtvem');x.onsuccess=x.onerror=x.onblocked=r});localStorage.clear();for(const k of await caches.keys())if(/transformers|onnx|souscle-inbox|souscle-models/i.test(k))await caches.delete(k);location.reload()}};
/* ======== V3 : œil sur les mots de passe, réception de tickets, lecture des photos, assistant IA ======== */
const EYE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
EYEX='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 4.1-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
function eyeify(){document.querySelectorAll('input[type=password]:not([data-eye])').forEach(i=>{i.dataset.eye='1';const w=document.createElement('span');w.className='pwf';i.replaceWith(w);
 const b=document.createElement('button');b.type='button';b.className='eye';b.setAttribute('aria-label','Afficher le mot de passe');b.innerHTML=EYE;
 b.onclick=()=>{const s=i.type==='password';i.type=s?'text':'password';b.setAttribute('aria-label',s?'Masquer le mot de passe':'Afficher le mot de passe');b.innerHTML=s?EYEX:EYE;i.focus()};w.append(i,b)})}
new MutationObserver(eyeify).observe(document.body,{childList:true,subtree:true});

let _R,_O,_I;const recuMod=()=>_R||(_R=import('./recu.js')),ocrMod=()=>_O||(_O=import('./ocr.js')),iaMod=()=>_I||(_I=import('./ia.js'));
const e2=n=>Number(n).toFixed(2).replace('.',',')+' €';
/* texte d'un fichier : PDF numérique, photo (OCR) ou texte. null = impossible de le lire ici */
async function lireTexte(f,say){if(f.type==='application/pdf')return await pdfText(f);
 if(f.type.startsWith('image/')){const o=await ocrMod();if(!await o.dispo())return null;say&&say('Lecture de la photo…');return await o.lire(f,say)}
 if(f.type.startsWith('text/'))return await f.text();return null}
async function remplir(m,kind,cat,T){const R=await recuMod(),a=R.analyse(T);let g={};
 if(kind==='d'){g=guess(cat,T);if(a.date&&!g.date)g.date=a.date;
  if(cat==='Facture'){if(a.shop){g.four=g.four||a.shop;g.title='Ticket '+a.shop}if(a.total&&!g.mont)g.mont=String(a.total)}}
 if(kind==='g'){if(a.shop)g.shop=a.shop;if(a.date)g.date=a.date;const it=[...a.items].filter(x=>x.p>=15).sort((x,y)=>y.p-x.p)[0];if(it){g.obj=it.n;g.prix=String(it.p)}}
 if(kind==='e'){if(a.date)g.date=a.date;if(a.total)g.cost=String(a.total)}
 let n=0;for(const[k,v]of Object.entries(g)){const el=m.querySelector('[name='+k+']');if(el&&!el.value&&v){el.value=v;n++}}return n}

/* ---- boîte de réception : fichiers envoyés via « Partager → Sous Clé » ---- */
const INB='souscle-inbox';
async function inboxItems(){try{const c=await caches.open(INB),out=[];for(const k of await c.keys()){const r=await c.match(k);if(!r)continue;const b=await r.blob();out.push({key:k.url,name:decodeURIComponent(r.headers.get('X-Name')||'partage'),type:b.type||r.headers.get('Content-Type')||'',blob:b})}return out}catch(e){return[]}}
async function inboxDel(k){try{await(await caches.open(INB)).delete(k)}catch(e){}}
async function refreshInbox(){const el=$('#inb');if(!el)return;const L=await inboxItems();
 el.innerHTML=L.length?`<div class="card am"><b>${L.length} fichier(s) reçu(s)</b><br><span class=mu>Envoyés vers Sous Clé depuis une autre appli.</span><div class=row><button class="pri sm" data-a=inbox>Les traiter</button></div></div>`:'';
 if(L.length&&/[?&]partage/.test(location.search)){history.replaceState(null,'',location.pathname);traiterFichiers(L)}}
async function traiterFichiers(L){for(const it of L){const m=document.createElement('div');m.className='modal';const iu=it.type.startsWith('image/')?URL.createObjectURL(it.blob):'';m.innerHTML='<div class=sheet><p class=mu id=pg>Lecture de « '+esc(it.name)+' »…</p>'+(iu?'<div class=scanbox><img class=prev alt="" src="'+iu+'"><div class=scan-overlay></div></div>':'')+'</div>';document.body.append(m);
  let T=null,err='';try{T=await lireTexte(it.blob,s=>{const p=$('#pg');if(p)p.textContent=s})}catch(x){err=x.message}
  m.remove();if(iu)URL.revokeObjectURL(iu);if(await propose(it,T,err)==='stop')break}
 render()}
function propose(it,T,err){return new Promise(async res=>{const R=await recuMod(),a=R.analyse(T||''),m=document.createElement('div');m.className='modal';
 const img=it.type.startsWith('image/')?`<img class=prev alt="Aperçu" src="${URL.createObjectURL(it.blob)}">`:'';
 const cand=a.cand.length?a.cand:[{n:'',p:0,on:false}];
 const msg=T===null?'Photo non lue (lecture automatique non installée) : remplis les infos à la main.':err?'Lecture impossible : '+esc(err):T.trim().length<30?'Aucun texte lisible : remplis les infos à la main.':a.shop?'Détecté : '+esc(a.shop)+(a.date?' · '+fr(a.date):'')+(a.total?' · '+e2(a.total):'')+'. Vérifie avant d\'enregistrer.':'Texte lu, enseigne non reconnue : vérifie les champs.';
 m.innerHTML=`<form class=sheet><h3>Ticket reçu</h3>${img}<p class=mu>${msg}</p><label>Magasin<input name=shop value="${esc(a.shop)}"></label><label>Date d'achat<input type=date name=date value="${esc(a.date)}"></label><label>Total (€)<input name=total type=number step=any value="${a.total||''}"></label><label class=chk><input type=checkbox name=arch checked> Ranger le ticket dans Papiers (facture)</label><h4>Garanties à créer</h4><p class=mu>Coche les achats durables dont tu veux suivre la garantie légale de 2 ans.</p>${cand.map((c,i)=>`<div class=gr><input type=checkbox name=on${i}${c.on?' checked':''}><input name=n${i} value="${esc(c.n)}" placeholder="Objet acheté"><span class=mu>${c.p?e2(c.p):''}</span></div>`).join('')}<p class=err id=er></p><div class=row><button type=button class=ghost data-x=skip>Supprimer</button><button type=button class=ghost data-x=stop>Plus tard</button><button class=pri>Enregistrer</button></div></form>`;
 const f=m.querySelector('form'),done=r=>{if(img)URL.revokeObjectURL(m.querySelector('.prev').src);m.remove();res(r)};
 f.querySelector('[data-x=stop]').onclick=()=>done('stop');
 f.querySelector('[data-x=skip]').onclick=async()=>{if(!confirm('Supprimer ce fichier sans l\'enregistrer ?'))return;if(it.key)await inboxDel(it.key);done('skip')};
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f),shop=String(d.get('shop')).trim(),date=d.get('date'),total=d.get('total'),G=[];
  for(let i=0;i<cand.length;i++)if(d.get('on'+i)&&String(d.get('n'+i)).trim())G.push({n:String(d.get('n'+i)).trim(),p:cand[i].p});
  if(G.length&&!date)return $('#er').textContent='Indique la date d\'achat pour créer une garantie.';
  if(!G.length&&!d.get('arch'))return $('#er').textContent='Rien à enregistrer : coche au moins une case.';
  const mk=()=>saveFile(new File([it.blob],it.name,{type:it.type}));
  if(d.get('arch'))await save({id:uid(),kind:'d',cat:'Facture',title:('Ticket '+shop+' '+(date?fr(date):'')).trim(),date,four:shop,mont:total?num(total):'',txt:(T||'').slice(0,30000),note:'Reçu via la réception de tickets',f:await mk(),mime:it.type,fn:it.name});
  for(const g of G)await save({id:uid(),kind:'g',obj:g.n,shop,date,cm:0,prix:g.p||'',note:g.p?'Prix : '+e2(g.p):'',f:await mk(),mime:it.type,fn:it.name});
  if(it.key)await inboxDel(it.key);juice();done('ok')};
 document.body.append(m)})}

/* ---- IA locale (Réglages) ---- */
async function iaPanel(){const el=$('#iap');if(!el)return;let I=null;try{I=await iaMod()}catch(e){}
 const P=await import('./packs.js'),o=await P.dispo('ocr');
 let h=o?`<div class="card ok"><b>Lecture des photos et scans : installée</b><label class=chk><input type=checkbox data-pk=ocr checked> Installée (décoche pour désinstaller, ~20 Mo)</label></div>`:`<div class="card am"><b>Lecture des photos et scans</b><br><span class=mu>Pas installée : les photos de tickets sont à saisir à la main. Téléchargement unique, environ 20 Mo.</span><div class=row><button class=pri data-a=pkinst>Installer la lecture des photos</button></div><p class=mu id=pkt></p></div>`;
 if(!I){el.innerHTML=h;return}
 const cap=await I.capacites(),inst=I.info(),cur=localStorage.getItem('iam')||cap.reco;
 h+=`<h4>Assistant IA local</h4><p class=mu>Téléchargé une seule fois, puis 100 % sur ton téléphone. Prévois du Wi-Fi. Cet appareil : ${cap.cpu?cap.cpu+' cœurs':'processeur'}${cap.mem?', ~'+cap.mem+(cap.mem>=8?' Go ou plus':' Go')+' de mémoire':''}${cap.libre?', '+(cap.libre/1000).toFixed(1).replace('.',',')+' Go libres':''}. ${cap.rapide?'Mode rapide (multi-cœur) actif':'Mode lent (1 cœur) : ferme complètement l\'appli et rouvre-la pour activer le multi-cœur'}.</p>`;
 if(inst){const m=I.MODELS.find(x=>x.id===inst.id);h+=`<div class="card ok"><b>IA installée : ${esc(m?m.nom:inst.id)}</b><label class=chk><input type=checkbox data-ia=keep checked> IA installée (décoche pour la désinstaller${m?' et libérer ~'+(m.mo/1000).toFixed(1).replace('.',',')+' Go':''})</label></div><div class=row><button class=pri data-a=assist>Ouvrir l'assistant</button></div>`}
 else h+=I.MODELS.map(x=>`<label class=chk><input type=radio name=iam value=${x.id}${x.id===cur?' checked':''}><span><b>${esc(x.nom)}</b> · ~${(x.mo/1000).toFixed(2).replace('.',',')} Go${x.id===cap.reco?' · <b>conseillé</b>':''}${x.gpu&&cap.gpuRisque?' · <b>GPU instable ici</b>':''}<br><span class=mu>${esc(x.note)}</span></span></label>`).join('')+'<div class=row><button class=pri data-a=iainst>Télécharger l\'IA</button></div><div class=pbar hidden><div id=iab></div></div><p class=mu id=iat></p><p class=mu>Les petits modèles se trompent parfois : l\'IA propose, c\'est toi qui valides.</p>';
 el.innerHTML=h}
async function iaDesinstaller(){if(!confirm('Désinstaller l\'IA ? Elle sera supprimée du téléphone (il faudra la retélécharger pour la réutiliser).')){iaPanel();return}
 const I=await iaMod();await I.desinstaller();await(await import('./packs.js')).desinstaller('ia');iaPanel()}

/* ---- assistant : réponses sûres d'abord, IA ensuite, toute action est à confirmer ---- */
function actionOK(a){const D=/^\d{4}-\d{2}-\d{2}$/;if(!a||typeof a!=='object')return null;
 if(a.action==='garantie'&&a.obj&&D.test(a.date||''))return{kind:'g',obj:String(a.obj).slice(0,80),shop:String(a.shop||'').slice(0,60),date:a.date,cm:Math.max(0,+a.cm||0),note:'Ajouté par l\'assistant',lbl:'Garantie « '+a.obj+' » achetée le '+fr(a.date)};
 if(a.action==='charge'&&a.nom&&+a.m>0)return{kind:'c',nom:String(a.nom).slice(0,60),m:String(+a.m),cat:['Indispensable','Ajustable','Superflu','Crédit'].includes(a.cat)?a.cat:'Indispensable',lbl:'Charge « '+a.nom+' » : '+e2(+a.m)+' par mois'};
 if(a.action==='papier'&&a.title)return{kind:'d',cat:CATS.includes(a.cat)?a.cat:'Autre',title:String(a.title).slice(0,80),date:D.test(a.date||'')?a.date:'',note:String(a.note||'').slice(0,300),lbl:'Papier « '+a.title+' »'};
 return null}
function assist(){const m=document.createElement('div');m.className='modal';
 m.innerHTML='<div class=sheet><h3>Assistant</h3><div id=ch class=chat></div><div class=row><button class="sm ghost" data-q=alertes>À surveiller</button><button class="sm ghost" data-q=budget>Mon budget</button></div><form id=af class=row><input id=aq placeholder="Ex. : j\'ai acheté un four hier chez Boulanger" autocomplete=off><button class="pri sm">Envoyer</button></form><div class=row><button class=ghost data-x=close>Fermer</button></div></div>';
 const ch=m.querySelector('#ch'),say=(who,html)=>{const d=document.createElement('div');d.className='msg '+who;d.innerHTML=html;ch.append(d);ch.scrollTop=ch.scrollHeight;return d};
 say('bot','Bonjour ! Je peux te dire ce qu\'il faut surveiller, résumer ton budget, chercher un papier'+(localStorage.getItem('ia')?', ou ajouter une garantie, un papier ou une charge. Je te demande toujours confirmation.':'. Installe l\'IA dans Réglages pour que je comprenne aussi les demandes libres.'));
 const alertes=()=>{const A=alerts();return A.length?A.map(x=>'• <b>'+esc(x.t)+'</b> '+esc(x.n)+' : '+fr(x.d)+' ('+when(x.j)+')').join('<br>'):'Rien d\'urgent à surveiller.'};
 m.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{say('me',esc(b.textContent));say('bot',b.dataset.q==='alertes'?alertes():bResult())});
 m.querySelector('[data-x=close]').onclick=()=>{m.remove();render()};
 m.querySelector('#af').onsubmit=async e=>{e.preventDefault();const inp=m.querySelector('#aq'),qq=inp.value.trim();if(!qq)return;inp.value='';say('me',esc(qq));
  const I=await iaMod().catch(()=>null);
  if(!I||!I.installe()){const r=smart(qq).slice(0,5);say('bot',r.length?'L\'IA n\'est pas installée. Voici ce que je trouve :<br>'+r.map(x=>'• <b>'+esc(label(x))+'</b> <span class=mu>'+esc(sub(x))+'</span>').join('<br>'):'L\'IA n\'est pas installée et je ne trouve rien. Essaie avec d\'autres mots.');return}
  const w=say('bot','<span class=mu>Je réfléchis… (peut prendre un moment)</span>');
  try{const ctx='Échéances : '+(alerts().map(x=>x.t+' '+x.n+' le '+x.d).join(' ; ')||'aucune')+'\nDocuments : '+DB.filter(x=>!['h','b'].includes(x.kind)).slice(0,25).map(label).join(' ; ');
   const sys='Tu es l\'assistant de l\'application Sous Clé (papiers, garanties, véhicules, budget). Nous sommes le '+today()+'. Réponds en français, en trois phrases maximum, sans rien inventer.\nSi l\'utilisateur veut AJOUTER quelque chose, réponds UNIQUEMENT par un JSON sur une ligne :\n{"action":"garantie","obj":"...","shop":"...","date":"AAAA-MM-JJ","cm":0}\nou {"action":"charge","nom":"...","m":0,"cat":"Indispensable"}\nou {"action":"papier","cat":"Contrat","title":"...","date":"AAAA-MM-JJ","note":"..."}\nContexte :\n'+ctx;
   const out=await I.demander([{role:'system',content:sys},{role:'user',content:qq}]);let p=null;
   const j=out.match(/\{[\s\S]*\}/);if(j){try{p=actionOK(JSON.parse(j[0]))}catch(x){}}
   if(p){w.innerHTML='Je propose : <b>'+esc(p.lbl)+'</b><div class=row><button class="pri sm" data-ok>Confirmer</button><button class="ghost sm" data-no>Annuler</button></div>';
    w.querySelector('[data-ok]').onclick=async()=>{const{lbl,...r}=p;r.id=uid();await save(r);w.innerHTML='✓ Ajouté : '+esc(lbl)};w.querySelector('[data-no]').onclick=()=>{w.innerHTML='Annulé.'}}
   else w.textContent=out.trim()||'Je n\'ai pas de réponse.'}
  catch(x){w.innerHTML='<span class=err>'+esc(x.message)+'</span>'}};
 document.body.append(m)}

Object.assign(act,{
 pkinst:async()=>{const t=$('#pkt');if(!confirm('Télécharger la lecture des photos (environ 20 Mo) ? Utilise le Wi-Fi.'))return;try{await(await import('./packs.js')).installer('ocr',(p,f)=>{if(t)t.textContent=p+' % · '+f});iaPanel()}catch(x){if(t){t.className='err';t.textContent=x.message}}},
 recu:()=>$('#rcf').click(),photo:()=>$('#rcc').click(),
 inbox:async()=>{const L=await inboxItems();if(L.length)traiterFichiers(L)},
 assist,
 iainst:async()=>{const I=await iaMod(),r=document.querySelector('input[name=iam]:checked');if(!r)return;const m=I.MODELS.find(x=>x.id===r.value);
  if(!confirm('Télécharger « '+m.nom+' » (~'+(m.mo/1000).toFixed(2).replace('.',',')+' Go) ? Utilise le Wi-Fi et garde l\'écran allumé.'))return;
  const bar=document.querySelector('.pbar');bar.hidden=false;
  try{await I.installer(m.id,(p,f)=>{const b=$('#iab'),t=$('#iat');if(b)b.style.width=p+'%';if(t)t.textContent=p+' % '+(f?'· '+f.split('/').pop():'')});iaPanel()}
  catch(x){const t=$('#iat');if(t){t.className='err';t.textContent='Échec : '+((x&&x.message)||String(x))}}}});

/* ======== V4 : corbeille, déblocage progressif, score, badges, enveloppes, famille, dossier, partage chiffré, bilan ======== */
let TRASH=[],PULSE=0;
const pop=r=>Date.now()-(r.at||0)<8000?' pop':'';
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3800)}
function juice(){PULSE=1;if(navigator.vibrate)navigator.vibrate([40,30,40])}
/* les styles « dynamiques » passent par le DOM (la CSP interdit les attributs style) */
function dyn(r=document){r.querySelectorAll('[data-w]').forEach(e=>e.style.width=e.dataset.w+'%');r.querySelectorAll('[data-p]').forEach(e=>e.style.setProperty('--p',e.dataset.p+'%'))}
async function persist(r){await iput('recs',r.id,KEY?{id:r.id,...await seal(enc.encode(JSON.stringify(r)))}:{id:r.id,plain:r})}
async function trash(r){r.del=Date.now();await persist(r);DB=DB.filter(x=>x.id!==r.id);TRASH.push(r)}
async function restore(r){delete r.del;TRASH=TRASH.filter(x=>x.id!==r.id);await save(r)}
async function purge(r){await rm(r);TRASH=TRASH.filter(x=>x.id!==r.id)}
function trashHtml(){if(!TRASH.length)return '<p class=mu>La corbeille est vide. Un élément supprimé y reste 30 jours.</p>';
 return TRASH.map(r=>`<div class=card><b>${esc(label(r))}</b> <span class=mu>${esc(sub(r))} · supprimé il y a ${Math.max(0,Math.floor((Date.now()-r.del)/864e5))} j</span><div class=row><button class="sm ghost" data-a=restore data-id=${r.id}>Restaurer</button><button class="sm ghost" data-a=purge data-id=${r.id}>Supprimer pour de bon</button></div></div>`).join('')+'<div class=row><button class=ghost data-a=trashall>Vider la corbeille</button></div>'}

/* ---- déblocage progressif : jamais de données cachées, jamais de retour en arrière ---- */
const realRecs=()=>DB.filter(x=>x.kind==='h'?(x.text||Object.values(x.owned||{}).some(Boolean)):x.kind==='b'?(x.rev||x.projet||x.epargne):true);
const stageNow=()=>{const n=realRecs().length;return n>=3?3:n>=1?2:1};
const TAB_STAGE={home:1,d:2,g:2,b:2,f:2,h:3,v:3},KIND_TAB={d:'d',g:'g',e:'v',v:'v',c:'b',env:'b',f:'f',b:'b',h:'h'};
function visibleTabs(){const st=Math.max(stageNow(),CFG.stade||1),has=new Set(realRecs().map(x=>KIND_TAB[x.kind]));return TABS.filter(([k])=>CFG.all||TAB_STAGE[k]<=st||has.has(k))}

/* ---- score, valeur protégée, badges ---- */
function score(){const n=k=>DB.filter(x=>x.kind===k).length,d=DB.filter(x=>x.kind==='d'),lb=localStorage.getItem('lb'),b=DB.find(x=>x.kind==='b');
 const it=[[CFG.mode==='pw',20,'Protège ton coffre par un mot de passe (Réglages).'],[d.length>0,15,'Ajoute ton premier papier : assurance, fiche de paie, avis d\'impôt…'],[n('g')>0,15,'Ajoute une garantie : un ticket de caisse suffit.'],[!!house().text,15,'Colle ton contrat d\'assurance habitation dans Maison.'],[n('v')>0,10,'Ajoute ton véhicule et sa prochaine échéance.'],[!!(b&&+b.rev>0)||d.some(x=>x.cat==='Fiche de paie')||n('c')>0,10,'Renseigne ton budget (fiche de paie ou charges).'],[!!lb&&-days(lb)<=60,15,'Fais une sauvegarde dans Réglages.']];
 const nx=it.find(i=>!i[0]);return{pct:it.reduce((s,i)=>s+(i[0]?i[1]:0),0),next:nx?nx[2]:''}}
function valeur(){let sum=0,n=0;for(const r of DB)if(r.kind==='g'&&+r.prix>0&&r.date){const l=addM(r.date,24),c=+r.cm>0?addM(r.date,+r.cm):null;if(days(l)>=0||(c&&days(c)>=0)){sum+=+r.prix;n++}}return{sum,n}}
const cnt=k=>DB.filter(x=>x.kind===k).length;
const BADGES=[['bouclier','🛡️','Le Bouclier','Coffre protégé par mot de passe',()=>CFG.mode==='pw'],['archiviste','📁','L\'Archiviste','10 papiers rangés',()=>cnt('d')>=10],['garant','✅','Le Garant','3 garanties suivies',()=>cnt('g')>=3],['pilote','🚗','Le Pilote','Véhicule et un entretien',()=>cnt('v')>0&&cnt('e')>0],['prevoyant','💾','Le Prévoyant','Sauvegarde de moins de 30 jours',()=>{const l=localStorage.getItem('lb');return !!l&&-days(l)<=30}],['proche','👨‍👩‍👧','Le Proche','2 proches ajoutés',()=>cnt('f')>=2],['epargnant','🐷','L\'Épargnant','Une enveloppe créée',()=>cnt('env')>0]];
function checkBadges(){let got=[];try{got=JSON.parse(localStorage.getItem('bdg')||'[]')}catch(e){}
 const now=BADGES.filter(b=>b[4]()),nw=now.filter(b=>!got.includes(b[0]));if(nw.length&&got.length)toast(nw[0][1]+' Badge débloqué : '+nw[0][2]);
 localStorage.setItem('bdg',JSON.stringify([...new Set([...got,...now.map(b=>b[0])])]))}
const monthAdds=()=>{const d=new Date(),a=new Date(d.getFullYear(),d.getMonth(),1).getTime();return DB.filter(x=>x.at>=a&&x.kind!=='h'&&x.kind!=='b').length};

/* ---- famille ---- */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function nextBday(d){const t=new Date(today()+'T12:00:00'),b=new Date(d+'T12:00:00');let n=new Date(t.getFullYear(),b.getMonth(),b.getDate(),12);if(n<t)n=new Date(t.getFullYear()+1,b.getMonth(),b.getDate(),12);return iso(n)}
function fView(){const F=DB.filter(x=>x.kind==='f').map(m=>({m,nb:m.date&&m.role!=='Animal'?nextBday(m.date):''})).sort((a,b)=>(a.nb||'9').localeCompare(b.nb||'9'));
 return '<h2>Famille et proches</h2><p class=mu>Anniversaires, idées de cadeaux, animaux. Les anniversaires apparaissent dans « À surveiller ».</p><div class=row><button class=pri data-a=add data-k=f>+ Ajouter un proche</button></div>'+
 (F.length?F.map(({m,nb})=>{const ic=m.role==='Animal'?'🐾':m.role==='Enfant'?'👶':m.role==='Conjoint'?'💑':m.role==='Parent'?'🧓':'🙂',j=nb?days(nb):null,ag=nb&&m.date?(+nb.slice(0,4)-+m.date.slice(0,4)):null;
  return `<div class="card fam${pop(m)}"><div class=fic>${ic}</div><div class=fin><b>${esc(m.nom)}</b> <span class=mu>${esc(m.role)}${m.date?' · '+fr(m.date):''}</span>${nb?`<br><span class=mu>Prochain anniversaire ${when(j)}${ag>0?' · '+ag+' ans':''}</span>`:''}${m.note?`<div class=gift>🎁 ${esc(m.note)}</div>`:''}${actions(m)}</div></div>`}).join(''):'<p class=mu>Ajoute tes proches pour ne plus oublier un anniversaire ni une idée de cadeau.</p>')}

/* ---- budget : enveloppes, prélèvements, droits ---- */
function monthsTo(d){const a=new Date(today()+'T12:00:00'),b=new Date(d+'T12:00:00');return Math.max(1,(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth())}
function envCard(e){const o=+e.objectif||0,a=+e.actuel||0,p=o>0?Math.min(100,Math.round(a/o*100)):0,mens=e.echeance&&o>a?(o-a)/monthsTo(e.echeance):0;
 return `<div class="card${p>=100?' ok':''}${pop(e)}"><b>${esc(e.icon||'🎁')} ${esc(e.nom)}</b> <span class=mu>${eur(a)} / ${eur(o)}${e.echeance?' · pour le '+fr(e.echeance):''}</span><div class=pbar><div data-w=${p}></div></div>${mens>0?`<span class=mu>Pour y arriver : environ ${eur(mens)} par mois.</span>`:p>=100?'<span class=mu>Objectif atteint 🎉</span>':''}<div class=row><button class="sm pri" data-a=verse data-id=${e.id}>+ Verser</button><button class="sm ghost" data-a=edit data-id=${e.id}>Modifier</button><button class="sm ghost" data-a=del data-id=${e.id}>Supprimer</button></div></div>`}
function prelev(){const d0=new Date().getDate(),L=DB.filter(x=>x.kind==='c'&&+x.jour>=1&&+x.jour<=31).map(x=>{let j=+x.jour-d0;if(j<0)j+=30;return{...x,j}}).sort((a,b)=>a.j-b.j).slice(0,4);
 return L.length?'<div class=card><b>Prochains prélèvements</b>'+L.map(x=>`<div class=pr><span>${esc(x.nom)} · le ${esc(x.jour)}</span><b>${eur(+x.m)} <span class=mu>(${when(x.j)})</span></b></div>`).join('')+'</div>':''}
function aides(b){const imp=DB.filter(x=>x.kind==='d'&&x.cat==='Impôts'&&+x.rfr>0).sort((a,c)=>String(c.annee||'').localeCompare(String(a.annee||'')))[0];
 if(!imp)return '<p class=mu>Ajoute ton avis d\'impôt (Papiers, catégorie Impôts) avec ton revenu fiscal de référence : l\'appli te dit si tu peux ouvrir un LEP.</p>';
 const parts=Math.max(1,parseFloat(String(b.parts||1).replace(',','.'))||1),seuil=23028+Math.round((parts-1)*2)*6149,rfr=+imp.rfr,ok=rfr<=seuil;
 return `<div class="card ${ok?'ok':''}"><b>Livret d'épargne populaire (LEP)</b><br><span class=mu>Revenu fiscal de référence : ${eur(rfr)} · ${parts} part(s) · plafond 2026 en métropole : ${eur(seuil)}.<br>${ok?'Tu es sous le plafond : tu peux probablement ouvrir un LEP (versements jusqu\'à 10 000 €, intérêts sans impôt, taux fixé par l\'État). Compare avec ton livret actuel.':'Tu es au-dessus du plafond : pas de LEP avec ce revenu.'}</span><label>Nombre de parts fiscales (1, 1,5, 2…)<input type=number step=.5 min=1 inputmode=decimal data-b=parts value="${esc(b.parts||1)}"></label><p class=mu>Information indicative (barème 2026, métropole ; la banque contrôle ton revenu de référence récent). Vérifie sur service-public.gouv.fr. Chèque énergie : l'administration calcule l'éligibilité, teste le simulateur officiel.</p></div>`}
function bView(){const{b,paies,auto}=bData(),C=DB.filter(x=>x.kind==='c'),E=DB.filter(x=>x.kind==='env'),y=paies.filter(x=>dd(x)>=addM(today(),-12)),cum=y.reduce((s,x)=>s+ +x.net,0);
 return `<h2>Revenus</h2><div class=card><span class=mu>${paies.length?`D'après tes ${Math.min(3,paies.length)} dernière(s) fiche(s) de paie : <b>${eur(auto)}</b> par mois.<br>12 derniers mois : <b>${eur(cum)}</b> net sur ${y.length} fiche(s)${y.length<12?' (il en manque pour couvrir 12 mois)':''}.`:'Ajoute tes fiches de paie dans Papiers (catégorie « Fiche de paie ») pour calculer ton revenu automatiquement.'}</span><label>Revenu mensuel net à utiliser (vide = calcul automatique)<input type=number step=any inputmode=decimal data-b=rev value="${esc(b.rev)}"></label></div>
 <h2>Reste à vivre</h2><div id=br>${bResult()}</div>
 <h2>Enveloppes (projets)</h2>${E.length?E.map(envCard).join(''):'<p class=mu>Noël, vacances, anniversaires, travaux… mets un peu de côté chaque mois.</p>'}<div class=row><button class=pri data-a=add data-k=env>+ Créer une enveloppe</button></div>
 <h2>Charges mensuelles</h2>${prelev()}${C.length?C.map(x=>`<div class="card${pop(x)}"><b>${esc(x.nom)}</b> <span class=mu>${esc(x.cat)}${x.jour?' · prélevé le '+esc(x.jour):''}</span><div class=pr><span>Par mois</span><b>${eur(+x.m)}</b></div>${actions(x)}</div>`).join(''):'<p class=mu>Ajoute tes charges : loyer, assurances, abonnements, crédits…</p>'}<div class=row><button class=pri data-a=add data-k=c>+ Ajouter une charge</button></div>
 <h2>Droits et épargne</h2>${aides(b)}
 <h2>Ton projet de crédit</h2><div class=card><label>Mensualité envisagée (€/mois)<input type=number step=any inputmode=decimal data-b=projet value="${esc(b.projet)}"></label><label>Épargne disponible (€)<input type=number step=any inputmode=decimal data-b=epargne value="${esc(b.epargne)}"></label></div>`}
async function proposeCharge(r){if(DB.some(x=>x.kind==='c'&&x.from===r.id))return;const m=(+r.prime/12).toFixed(2);
 if(confirm('Ajouter « Assurance '+(r.assureur||r.title)+' » ('+m.replace('.',',')+' € par mois) à tes charges mensuelles ?'))await save({id:uid(),kind:'c',nom:'Assurance '+(r.assureur||r.title),m,cat:'Indispensable',from:r.id})}

/* ---- accueil ---- */
function homeBody(){if(q){const r=smart(q);return r.length?r.slice(0,40).map(x=>`<div class=card data-a=edit data-id=${x.id}><b>${esc(label(x))}</b><br><span class=mu>${esc(sub(x))}</span>${snip(x,q)}${x.f?` <button class="sm ghost" data-a=file data-id=${x.id}>Voir le fichier</button>`:''}</div>`).join(''):`<p class=mu>Aucun résultat pour « ${esc(q)} ».</p>`}
 const A=alerts(),lb=localStorage.getItem('lb'),dl=lb?-days(lb):null,S=score(),V=valeur(),got=BADGES.filter(b=>b[4]()),ma=monthAdds();
 return `<div class="card sc"><div class=score data-p=${S.pct}><span>${S.pct} %</span></div><div><b>Ton coffre est prêt à ${S.pct} %</b><br><span class=mu>${S.next?esc(S.next):'Il est complet. Bravo !'}</span>${V.n?`<br><span class=mu>🛡️ ${eur(V.sum)} de biens sous garantie (${V.n})</span>`:''}${ma?`<br><span class=mu>Ce mois-ci : ${ma} ajout(s)</span>`:''}</div></div>`+
 (got.length?'<div class=bdgs>'+got.map(b=>`<span class=bdg title="${esc(b[3])}">${b[1]} ${esc(b[2])}</span>`).join('')+'</div>':'')+
 (realRecs().length?'':'<div class="card am"><b>Premier pas</b><br><span class=mu>Ajoute un papier ou un ticket pour commencer. Les autres rubriques se débloquent au fur et à mesure.</span><div class=row><button class="pri sm" data-a=add data-k=d>+ Ajouter un papier</button><button class="ghost sm" data-a=demo>Voir avec des exemples</button></div></div>')+
 '<h2>À surveiller</h2>'+(A.length?A.map(x=>`<div class="card ${x.j<0?'wr':x.j<30?'am':''}"><b>${esc(x.t)}</b> ${esc(x.n)}<br><span class=mu>${fr(x.d)} · ${when(x.j)}</span></div>`).join(''):'<p class=mu>Rien d\'urgent. Ajoute tes garanties et ton entretien pour être prévenu avant l\'échéance.</p>')+(echeances().some(x=>x.j>=0)?'<div class=row><button class="sm ghost" data-a=ics>Ajouter mes échéances à l\'agenda (avec rappels)</button></div>':'')+
 (dl===null||dl>60?`<div class="card am"><b>Sauvegarde</b><br><span class=mu>${dl===null?'Aucune sauvegarde faite.':'Dernière sauvegarde il y a '+dl+' j.'} Exporte-en une dans Réglages.</span></div>`:'')+
 (CFG.mode==='none'?'<div class="card wr"><b>Application non protégée</b><br><span class=mu>Active le mot de passe dans Réglages.</span></div>':'')}

/* ---- fenêtres utilitaires ---- */
function askPw(title,msg,twice){return new Promise(res=>{const m=document.createElement('div');m.className='modal';
 m.innerHTML=`<form class=sheet><h3>${esc(title)}</h3><p class=mu>${esc(msg)}</p><label>Mot de passe<input type=password name=p autocomplete=off></label>${twice?'<label>Confirme<input type=password name=c autocomplete=off></label>':''}<p class=err id=er2></p><div class=row><button type=button class=ghost>Annuler</button><button class=pri>OK</button></div></form>`;
 m.querySelector('.ghost').onclick=()=>{m.remove();res(null)};
 m.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),p=String(f.get('p')),er=m.querySelector('#er2');if(twice&&p.length<8)return er.textContent='8 caractères minimum.';if(twice&&p!==f.get('c'))return er.textContent='Les deux saisies sont différentes.';m.remove();res(p)};document.body.append(m)})}
function pick(title,kinds,ok){return new Promise(res=>{const L=DB.filter(x=>kinds.includes(x.kind)).sort((a,b)=>(b.at||0)-(a.at||0)),m=document.createElement('div');m.className='modal';
 m.innerHTML=`<form class=sheet><h3>${esc(title)}</h3>${L.length?L.map(x=>`<label class=chk><input type=checkbox name=i value=${x.id}><span>${esc(label(x))}<br><span class=mu>${esc(sub(x))}${x.f?' · fichier joint':''}</span></span></label>`).join(''):'<p class=mu>Rien à choisir pour l\'instant.</p>'}<p class=err id=er2></p><div class=row><button type=button class=ghost>Annuler</button><button class=pri>${esc(ok)}</button></div></form>`;
 m.querySelector('.ghost').onclick=()=>{m.remove();res(null)};
 m.querySelector('form').onsubmit=e=>{e.preventDefault();const ids=new FormData(e.target).getAll('i');if(!ids.length)return m.querySelector('#er2').textContent='Coche au moins un élément.';m.remove();res(ids)};document.body.append(m)})}

/* ---- dossier à imprimer / enregistrer en PDF (sinistre, location, banque…) ---- */
async function dossier(){const ids=await pick('Dossier à imprimer (PDF)',['d','g'],'Générer');if(!ids)return;
 const w=window.open('about:blank','_blank');if(!w)return alert('Autorise les fenêtres pop-up pour Sous Clé, puis réessaie.');
 const L=DB.filter(x=>ids.includes(x.id));let body='';
 for(const r of L){let img='';if(r.f&&(r.mime||'').startsWith('image/')){const o=await iget('blobs',r.f);if(o)img=`<img src="${URL.createObjectURL(new Blob([o.iv?await open(o):o.d],{type:r.mime}))}" alt="">`}
  body+=`<section><h2>${esc(label(r))}</h2><p>${esc(sub(r))}${r.note?' · '+esc(r.note):''}</p>${r.f&&!img?'<p class=n>Pièce jointe non imprimable ici (PDF) : '+esc(r.fn||'fichier')+'. À joindre séparément.</p>':''}${img}</section>`}
 const css=new URL('print.css',location.href).href;
 w.document.open();w.document.write(`<!doctype html><html lang=fr><head><meta charset=utf-8><title>Dossier Sous Clé</title><link rel=stylesheet href="${css}"></head><body><h1>Dossier — ${esc(fr(today()))}</h1><p class=n>${L.length} pièce(s). Pour l'enregistrer en PDF : Imprimer → Enregistrer au format PDF.</p>${body}</body></html>`);w.document.close();
 setTimeout(()=>{try{w.print()}catch(e){}},900)}

/* ---- papiers chiffrés pour un proche (mot de passe à lui donner à part) ---- */
async function exportShare(ids,pw){const recs=DB.filter(x=>ids.includes(x.id)),blobs=[];
 for(const r of recs)if(r.f){const o=await iget('blobs',r.f);if(o)blobs.push({id:r.f,mime:r.mime||'',b:b64(o.iv?await open(o):o.d)})}
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await derive(pw,salt,300000);
 const d=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify({recs:recs.map(({id,...r})=>r),blobs})));
 return JSON.stringify({souscle:1,it:300000,salt:b64(salt),iv:b64(iv),d:b64(d)})}
async function importShare(file){let o;try{o=JSON.parse(await file.text())}catch(e){}if(!o||!o.souscle)return alert('Ce fichier n\'est pas un dossier Sous Clé.');
 const pw=await askPw('Dossier reçu','Saisis le mot de passe que l\'expéditeur t\'a donné.');if(pw===null)return;let P;
 try{P=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv)},await derive(pw,unb64(o.salt),o.it||300000),unb64(o.d))))}catch(e){return alert('Mot de passe incorrect ou fichier abîmé.')}
 const map={};for(const b of P.blobs)map[b.id]=await saveFile(new File([unb64(b.b)],'piece',{type:b.mime}));
 let n=0;for(const r of P.recs){const x={...r,id:uid(),at:Date.now()};delete x.demo;if(x.f){if(map[x.f])x.f=map[x.f];else delete x.f}await save(x);n++}
 juice();alert(n+' élément(s) importé(s).');render()}
async function partager(){const ids=await pick('Papiers à envoyer (chiffrés)',['d','g'],'Continuer');if(!ids)return;
 const pw=await askPw('Mot de passe du dossier','Choisis un mot de passe et donne-le à ton proche par un autre moyen (appel, message). Sans lui, personne ne peut ouvrir le fichier.',true);if(pw===null)return;
 const s=await exportShare(ids,pw),f=new File([s],'dossier-sous-cle.souscle',{type:'application/json'});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],text:'Dossier chiffré Sous Clé'});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()}

/* ---- image « mon bilan » (aucune donnée sensible : seulement des totaux) ---- */
async function bilan(){const V=valeur(),S=score(),nd=cnt('d'),ng=cnt('g'),mt=V.sum>0&&confirm('Afficher le montant de biens sous garantie ('+eur(V.sum)+') sur l\'image ?');
 const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,1920);g.addColorStop(0,'#18394a');g.addColorStop(1,'#0d1b24');x.fillStyle=g;x.fillRect(0,0,1080,1920);
 x.fillStyle='#14262f';x.strokeStyle='#d8a94a';x.lineWidth=6;x.beginPath();x.arc(540,540,170,0,7);x.fill();x.stroke();
 x.fillStyle='#d8a94a';x.beginPath();x.arc(540,505,52,0,7);x.fill();x.beginPath();x.moveTo(508,535);x.lineTo(572,535);x.lineTo(596,670);x.lineTo(484,670);x.closePath();x.fill();
 x.textAlign='center';x.fillStyle='#e9efea';x.font='bold 84px Georgia,serif';x.fillText('Mon coffre est prêt',540,900);x.fillStyle='#d8a94a';x.font='bold 220px Georgia,serif';x.fillText(S.pct+' %',540,1130);
 x.fillStyle='#e9efea';x.font='52px system-ui,sans-serif';const ln=[nd+' papier'+(nd>1?'s':'')+' rangé'+(nd>1?'s':''),ng+' garantie'+(ng>1?'s':'')+' suivie'+(ng>1?'s':'')];if(mt)ln.push(eur(V.sum)+' de biens sous garantie');
 ln.forEach((t,i)=>x.fillText(t,540,1290+i*80));x.fillStyle='#8fa6af';x.font='44px system-ui,sans-serif';x.fillText('Sous Clé · mes papiers, 100 % privés',540,1800);
 const blob=await new Promise(r=>c.toBlob(r,'image/png')),f=new File([blob],'mon-bilan-sous-cle.png',{type:'image/png'});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],text:'Mon coffre Sous Clé'});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click()}

Object.assign(act,{
 repair:async()=>{if(!confirm('Vider la mémoire interne de l\'appli (ancien code, modules téléchargés) ? Tes papiers ne sont pas touchés.'))return;for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())if(/^souscle(?!-inbox|-models)|transformers|onnx/i.test(k))await caches.delete(k);localStorage.removeItem('ia');location.reload()},
 restore:async({id})=>{const r=TRASH.find(x=>x.id===id);if(r){await restore(r);render()}},
 purge:async({id})=>{const r=TRASH.find(x=>x.id===id);if(r&&confirm('Supprimer définitivement « '+label(r)+' » ?')){await purge(r);render()}},
 trashall:async()=>{if(!TRASH.length||!confirm('Vider la corbeille ? Ces éléments seront perdus.'))return;for(const r of [...TRASH])await purge(r);render()},
 verse:async({id})=>{const r=DB.find(x=>x.id===id);if(!r)return;const n=parseFloat(String(prompt('Montant versé (€)')||'').replace(',','.'));if(!(n>0))return;r.actuel=String((+r.actuel||0)+n);await save(r);juice();render()},
 dossier,share:partager,impshare:()=>$('#shf').click(),bilan});

async function importFile(f){if(!f)return;try{const o=JSON.parse(await f.text(),(k,v)=>v&&v.__b!==undefined?unb64(v.__b):v);if(!o.cfg||!o.recs)throw 0;
 if(!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?'))return;
 for(const s of ['recs','blobs','meta'])await tx(s,'readwrite',x=>x.clear());
 for(const r of o.recs)await iput('recs',r.id,r);for(const b of o.blobs)await iput('blobs',b.id,b);await iput('meta','cfg',o.cfg);location.reload()}catch(e){alert('Fichier de sauvegarde invalide.')}}
document.addEventListener('click',e=>{last=Date.now();const t=e.target.closest('[data-a]');if(t&&act[t.dataset.a]){e.preventDefault();act[t.dataset.a](t.dataset)}});
document.addEventListener('keydown',()=>last=Date.now());
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){q=t.value;$('#hm').innerHTML=homeBody();dyn($('#hm'))}if(t.id==='dq'){F.q=t.value;F.n=30;$('#dl').innerHTML=dList()}if(t.dataset.b!==undefined){bud()[t.dataset.b]=t.value;$('#br').innerHTML=bResult()}});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='rcf'||t.id==='rcc'){const L=[...t.files];t.value='';if(L.length)traiterFichiers(L.map(f=>({name:f.name||'photo.jpg',type:f.type,blob:f})));return}
 if(t.name==='iam'){localStorage.setItem('iam',t.value);return}
 if(t.dataset.ia==='keep'&&!t.checked){iaDesinstaller();return}
 if(t.dataset.pk&&!t.checked){if(confirm('Désinstaller la lecture des photos ?'))await(await import('./packs.js')).desinstaller('ocr');iaPanel();return}
 if(t.dataset.f){F[t.dataset.f]=t.value;F.n=30;$('#dl').innerHTML=dList();return}
 if(t.dataset.all){CFG.all=t.checked;await iput('meta','cfg',CFG);render();return}
 if(t.id==='shf'){const f=t.files[0];t.value='';if(f)importShare(f);return}
 if(t.dataset.b!==undefined){bud()[t.dataset.b]=t.value;await save(bud());if(t.dataset.b==='parts')render();return}
 if(t.id==='cpdf'&&t.files[0]){const st=$('#xr');st.innerHTML='<p class=mu>Lecture du PDF…</p>';try{const tx=await pdfText(t.files[0]);if(tx.trim().length<50)throw new Error('ce PDF ne contient pas de texte (scan)');const h=house();h.text=tx;await save(h);$('#ct').value=tx;st.innerHTML='<p class=mu>PDF lu ('+tx.length+' caractères). Appuie sur « Vérifier mes biens ».</p>'}catch(x){st.innerHTML='<p class=err>Lecture impossible : '+esc(x.message)+'</p>'}t.value='';return}
 if(t.dataset.k&&t.type==='checkbox'){const h=house();h.owned={...h.owned,[t.dataset.k]:t.checked};await save(h)}
 if(t.id==='ct'){const h=house();h.text=t.value;await save(h)}
 if(t.id==='imf')importFile(t.files[0])});
document.addEventListener('submit',async e=>{if(e.target.id==='ep'){e.preventDefault();const p=$('#np').value;if(p.length<12)return $('#er').textContent='12 caractères minimum.';await enablePw(p);render()}});
setInterval(()=>{if(CFG&&CFG.mode==='pw'&&KEY&&Date.now()-last>3e5)lock()},15000);
let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hid=Date.now();else if(hid&&CFG&&CFG.mode==='pw'&&KEY&&Date.now()-hid>6e4)lock()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
(async()=>{db=await idb();CFG=await iget('meta','cfg');if(!CFG)return setup();if(CFG.mode==='none'){await load();return render()}lockScreen()})();
