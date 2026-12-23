// GibiLMS service worker: web push only. Pages are not cached, so nobody sees
// stale grades or statuses.
self.addEventListener('push', (event) => {
    const data = event.data ? event.data.json() : {};

    event.waitUntil(
        self.registration.showNotification(data.title || 'GibiLMS', {
            body: data.body || '',
            icon: '/apple-touch-icon.png',
            data: { url: data.url || '/my-work' },
        }),
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(clients.openWindow(event.notification.data.url));
});
