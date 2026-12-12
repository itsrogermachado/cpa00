// Custom Service Worker for Web Push Notifications
// Injected into the Workbox-generated SW via injectManifest strategy.

import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

const SW_VERSION = 'v5';

// Guarda no aparelho os arquivos do app (para abrir rápido e sem internet)
// e apaga só as cópias de versões ANTIGAS do app.
cleanupOutdatedCaches();
// @ts-ignore: __WB_MANIFEST is injected at build time
precacheAndRoute(self.__WB_MANIFEST || []);

// --- Push event: simple, universally supported fields only ---
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Dashboard', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'Dashboard';
  const targetUrl = data.url || '/dashboard';

  const options = {
    body: data.body || '',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: data.tag || 'nova-era-notification',
    data: { url: targetUrl },
    ...(data.silent === true ? {} : { vibrate: data.vibrate || [100, 50, 100] }),
    silent: data.silent === true,
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// --- Notification click: focus existing window or open new one ---
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/dashboard';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Prefer a same-origin client we can navigate.
        for (const client of clientList) {
          if ('focus' in client && 'navigate' in client) {
            // Navigate FIRST, then focus — focusing first can race the
            // navigation in some browsers and leave the user on the old route.
            return Promise.resolve()
              .then(() => {
                try {
                  return client.navigate(targetUrl);
                } catch (_) {
                  return null;
                }
              })
              .then(() => client.focus())
              .catch(() => client.focus());
          }
        }
        // Fallback: just focus whatever window exists.
        for (const client of clientList) {
          if ('focus' in client) return client.focus();
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});

// --- Versão nova: espera a pessoa pedir ---
// Antes, a versão nova assumia assim que era baixada e a página recarregava sozinha.
// Agora ela fica esperando até o app mandar a mensagem SKIP_WAITING, o que acontece quando
// a pessoa clica em "Atualizar" (ou quando o app acabou de abrir). Enquanto isso, a versão
// antiga continua funcionando normalmente, com os próprios arquivos guardados.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
// Ao ativar, assume o controle das abas abertas. A limpeza das versões antigas é feita pelo
// cleanupOutdatedCaches() lá em cima (antes este trecho apagava TODOS os caches e o app
// instalado não abria sem internet).
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      console.log('[sw-push] activated', SW_VERSION);
    })(),
  );
});