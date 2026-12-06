/* Répare l'appli : oublie l'ancien code gardé en mémoire. Ne touche PAS aux papiers (coffre) ni aux sauvegardes. */
(async()=>{const o=document.getElementById('o');
 try{let s=0,n=0;if('serviceWorker' in navigator)for(const r of await navigator.serviceWorker.getRegistrations()){await r.unregister();s++}
  for(const k of await caches.keys())if(/^souscle(?!-inbox|-models)|transformers|onnx/i.test(k)){await caches.delete(k);n++}
  localStorage.removeItem('ia');
  o.textContent='Terminé : '+s+' ancien(s) programme(s) retiré(s), '+n+' mémoire(s) vidée(s). Tes papiers n\'ont pas été touchés.';document.getElementById('go').hidden=false}
 catch(e){o.textContent='Échec : '+e.message}})();
