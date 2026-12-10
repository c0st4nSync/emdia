// Necessário para notificações no Android. Não faz cache.
self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  ev.waitUntil(clients.matchAll({type:'window'}).then(list => list[0] ? list[0].focus() : clients.openWindow('./')));
});
