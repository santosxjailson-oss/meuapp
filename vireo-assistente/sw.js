// Só o aviso do descanso. Sem handler de fetch: nada fica em cache.
self.addEventListener('push',e=>e.waitUntil((async()=>{
  const open=(await clients.matchAll({type:'window',includeUncontrolled:true})).some(c=>c.visibilityState==='visible');
  // Sempre mostra: o iOS cancela a inscrição de quem recebe push sem avisar.
  await registration.showNotification('Descanso terminado',{body:'Próxima série',tag:'descanso',renotify:true,
    icon:'pwa/icone-192.png',silent:open,...(!open&&{vibrate:[150,80,150]})});
})()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>w[0]?w[0].focus():clients.openWindow('./')));
});
