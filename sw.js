// Показывает уведомления, даже когда Azerta закрыта
self.addEventListener("push", (event) => {
  const data = event.data?.json()?.data || {};
  event.waitUntil(self.registration.showNotification(data.title || "Azerta", { body: data.body || "Новое уведомление", icon: "icon.png", tag: data.tag, renotify: Boolean(data.tag), vibrate: [300, 150, 300] }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : clients.openWindow("./"))));
});
