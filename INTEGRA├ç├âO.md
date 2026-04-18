# 🔧 PRONTO — Adições e Melhorias

> Gerado automaticamente. Integre estes arquivos no seu projeto existente.

---

## 📁 Estrutura de Pastas Adicionadas

```
pronto/
├── public/
│   ├── manifest.json          ✅ NOVO — PWA / Play Store
│   ├── sw.js                  ✅ NOVO — Service Worker (offline + push)
│   └── icons/                 ⚠️  Você precisa adicionar os ícones aqui
│       ├── icon-72x72.png
│       ├── icon-96x96.png
│       ├── icon-128x128.png
│       ├── icon-144x144.png
│       ├── icon-152x152.png
│       ├── icon-192x192.png
│       ├── icon-384x384.png
│       └── icon-512x512.png
│
└── src/
    ├── payments/              ✅ NOVA PASTA
    │   ├── PaymentService.ts  — Escrow + Pix + MercadoPago
    │   └── QRCodePix.tsx      — Componente QR Code
    ├── gps/                   ✅ NOVA PASTA
    │   ├── GPSTracker.ts      — Rastreamento em tempo real
    │   └── MapView.tsx        — Mapa estilo Uber
    ├── notifications/         ✅ NOVA PASTA
    │   └── PushService.ts     — FCM + notificações push
    └── components/            ✅ NOVA PASTA
        └── SOSButton.tsx      — Botão SOS de emergência
```

---

## ⚙️ Variáveis de Ambiente Necessárias (.env.local)

Adicione ao seu `.env.local`:

```env
VITE_GOOGLE_MAPS_KEY=sua_chave_google_maps_aqui
VITE_FIREBASE_VAPID_KEY=sua_vapid_key_firebase_aqui
```

---

## 📱 Como subir no PWA / Play Store

### Passo 1 — Linkar o manifest no index.html
```html
<!-- Adicione no <head> do seu index.html -->
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#FF4500" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="PRONTO" />
```

### Passo 2 — Registrar o Service Worker no main.tsx
```typescript
// Adicione no final do src/main.tsx
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('[SW] Registrado:', reg.scope))
      .catch(err => console.error('[SW] Erro:', err));
  });
}
```

### Passo 3 — Gerar os ícones PWA
Use https://realfavicongenerator.net ou https://pwabuilder.com
com o logo do PRONTO para gerar todos os tamanhos.

### Passo 4 — Publicar na Play Store via PWABuilder
1. Acesse https://pwabuilder.com
2. Cole a URL do seu app publicado
3. Clique em "Package for stores"
4. Escolha Android → gera o APK/AAB pronto para a Play Store

---

## 💳 Integrar Pagamento (PaymentService.ts)

```typescript
import { createEscrowPayment, calculateFees } from './payments/PaymentService';

// Ver taxas antes de confirmar
const fees = calculateFees(5000, false, true); // R$50, sem urgente, com seguro
// fees.total, fees.platformFee, fees.professionalAmount

// Criar pagamento em escrow
const payment = await createEscrowPayment({
  serviceId: 'uuid-do-servico',
  clientId: 'uuid-do-cliente',
  professionalId: 'uuid-do-profissional',
  amount: 5000, // centavos
  method: 'pix',
  isUrgent: false,
  insuranceEnabled: true,
});
```

---

## 📍 Integrar GPS em tempo real

### No app do Profissional:
```typescript
import { ProfessionalTracker } from './gps/GPSTracker';

const tracker = new ProfessionalTracker(serviceId);
tracker.start((loc) => console.log('Minha posição:', loc));

// Ao terminar o serviço:
tracker.stop();
```

### No app do Cliente:
```typescript
import { MapView } from './gps/MapView';

<MapView
  serviceId="uuid-do-servico"
  clientLocation={{ lat: -19.9167, lng: -44.9 }}
  professionalName="João Silva"
  onArrived={() => alert('Profissional chegou!')}
/>
```

### SQL para rodar no Supabase:
```sql
-- Cole o conteúdo de TRACKING_TABLE_SQL do GPSTracker.ts
-- no Supabase SQL Editor e execute
```

---

## 🔔 Integrar Push Notifications

```typescript
import { initPushNotifications, onForegroundMessage } from './notifications/PushService';

// No login do usuário:
await initPushNotifications(userId);

// Para escutar notificações com app aberto:
const unsubscribe = onForegroundMessage((notif) => {
  console.log('Notificação recebida:', notif);
  // Exibir toast/modal no app
});
```

### SQL para rodar no Supabase:
```sql
-- Cole o conteúdo de PUSH_TOKENS_SQL do PushService.ts
-- no Supabase SQL Editor e execute
```

---

## 🆘 Botão SOS

```typescript
import { SOSButton } from './components/SOSButton';

<SOSButton
  serviceId="uuid-do-servico"
  userId={currentUser.id}
  userRole="client"
  otherUserId="uuid-do-profissional"
/>
```

---

## 🚀 Próximos passos sugeridos

- [ ] Criar Edge Function `send-notification` no Supabase
- [ ] Criar Edge Function `create-payment` e `release-payment`
- [ ] Criar Edge Function `notify-admin-sos`
- [ ] Adicionar ícones em `/public/icons/`
- [ ] Configurar domínio HTTPS (obrigatório para PWA + Service Worker)
- [ ] Testar PWA com Lighthouse (Chrome DevTools)
- [ ] Gerar AAB na PWABuilder e submeter à Play Store
