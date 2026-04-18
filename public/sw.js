// ============================================================
// PRONTO - Service Worker (PWA)
// Cache inteligente + notificações push + sync em background
// ============================================================

const CACHE_NAME = 'pronto-v1.0.0';
const STATIC_CACHE = 'pronto-static-v1';
const API_CACHE = 'pronto-api-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

// ── Instalação: pré-cache dos arquivos estáticos ──────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Cacheando assets estáticos...');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// ── Ativação: limpa caches antigos ───────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name !== STATIC_CACHE && name !== API_CACHE)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: estratégia Cache-First para estáticos, Network-First para API ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API calls → Network First (sempre tenta rede, fallback cache)
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Assets estáticos → Cache First
  event.respondWith(cacheFirst(request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, response.clone());
    return response;
  } catch {
    return caches.match('/index.html'); // fallback SPA
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(API_CACHE);
    cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response(JSON.stringify({ error: 'Offline' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// ── Push Notifications ────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const { title, body, icon, badge, tag, url, type } = data;

  const options = {
    body,
    icon: icon || '/icons/icon-192x192.png',
    badge: badge || '/icons/icon-72x72.png',
    tag: tag || 'pronto-notification',
    data: { url: url || '/' },
    vibrate: [200, 100, 200],
    actions: getActionsByType(type),
    requireInteraction: type === 'urgent' || type === 'payment',
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

function getActionsByType(type) {
  switch (type) {
    case 'new_request':
      return [
        { action: 'accept', title: '✅ Aceitar' },
        { action: 'decline', title: '❌ Recusar' },
      ];
    case 'service_confirmed':
      return [
        { action: 'track', title: '📍 Acompanhar' },
      ];
    case 'payment_released':
      return [
        { action: 'view_wallet', title: '💰 Ver Carteira' },
      ];
    default:
      return [{ action: 'open', title: '📱 Abrir PRONTO' }];
  }
}

// ── Clique na notificação ─────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { action } = event;
  const { url } = event.notification.data;

  const targetUrl = action === 'track' ? '/acompanhar' :
                    action === 'view_wallet' ? '/carteira' :
                    action === 'accept' ? '/pedidos/aceitar' : url;

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      const existingClient = clientList.find((c) => c.url === targetUrl && 'focus' in c);
      if (existingClient) return existingClient.focus();
      return clients.openWindow(targetUrl);
    })
  );
});

// ── Background Sync (retry em pedidos offline) ────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncPendingOrders());
  }
  if (event.tag === 'sync-gps') {
    event.waitUntil(syncGPSUpdates());
  }
});

async function syncPendingOrders() {
  const db = await openIndexedDB();
  const pendingOrders = await db.getAll('pending_orders');
  for (const order of pendingOrders) {
    try {
      await fetch('/api/orders', { method: 'POST', body: JSON.stringify(order) });
      await db.delete('pending_orders', order.id);
    } catch (err) {
      console.error('[SW] Falha ao sincronizar pedido:', err);
    }
  }
}

async function syncGPSUpdates() {
  const db = await openIndexedDB();
  const locations = await db.getAll('gps_queue');
  for (const loc of locations) {
    try {
      await fetch('/api/gps/update', { method: 'POST', body: JSON.stringify(loc) });
      await db.delete('gps_queue', loc.id);
    } catch (err) {
      console.error('[SW] Falha ao sincronizar GPS:', err);
    }
  }
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('pronto-offline', 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('pending_orders')) db.createObjectStore('pending_orders', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('gps_queue')) db.createObjectStore('gps_queue', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
