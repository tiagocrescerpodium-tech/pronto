// ============================================================
// PRONTO - src/notifications/PushService.ts
// Notificações push via Firebase Cloud Messaging (FCM)
// ============================================================

import { getMessaging, getToken, onMessage, MessagePayload } from 'firebase/messaging';
import { initializeApp } from 'firebase/app';
import { supabase } from '../lib/supabaseClient';

// Config lida do firebase-applet-config.json (já existe no projeto)
import firebaseConfig from '../../firebase-applet-config.json';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;

let messagingInstance: ReturnType<typeof getMessaging> | null = null;

function getMessagingInstance() {
  if (!messagingInstance) {
    const app = initializeApp(firebaseConfig, 'pronto-messaging');
    messagingInstance = getMessaging(app);
  }
  return messagingInstance;
}

// ── Registrar Service Worker + obter token FCM ───────────────
export async function initPushNotifications(userId: string): Promise<string | null> {
  try {
    // 1. Verificar suporte
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      console.warn('[Push] Notificações não suportadas neste navegador.');
      return null;
    }

    // 2. Pedir permissão
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('[Push] Permissão negada pelo usuário.');
      return null;
    }

    // 3. Registrar Service Worker
    const swReg = await navigator.serviceWorker.register('/sw.js');

    // 4. Obter token FCM
    const messaging = getMessagingInstance();
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swReg,
    });

    // 5. Salvar token no Supabase
    if (token) {
      await saveFCMToken(userId, token);
      console.log('[Push] Token FCM registrado:', token.slice(0, 20) + '...');
    }

    return token;
  } catch (error) {
    console.error('[Push] Erro ao inicializar notificações:', error);
    return null;
  }
}

// ── Salvar/atualizar token no banco ──────────────────────────
async function saveFCMToken(userId: string, token: string) {
  const { error } = await supabase
    .from('push_tokens')
    .upsert(
      {
        user_id: userId,
        token,
        platform: getPlatform(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,platform' }
    );
  if (error) console.error('[Push] Erro ao salvar token:', error);
}

// ── Escutar mensagens enquanto app está em foreground ────────
export function onForegroundMessage(
  callback: (payload: NotificationPayload) => void
): () => void {
  const messaging = getMessagingInstance();
  const unsubscribe = onMessage(messaging, (payload: MessagePayload) => {
    const notif = parsePayload(payload);
    callback(notif);
    // Exibe toast/in-app notification (não push nativo)
  });
  return unsubscribe;
}

// ── Tipos de notificações do PRONTO ─────────────────────────
export type NotificationType =
  | 'new_request'          // Profissional: novo pedido disponível
  | 'request_accepted'     // Cliente: profissional aceitou
  | 'professional_arriving'// Cliente: profissional a caminho
  | 'service_started'      // Ambos: serviço iniciado
  | 'service_completed'    // Cliente: confirmar conclusão
  | 'payment_released'     // Profissional: pagamento liberado
  | 'payment_received'     // Cliente: pagamento confirmado
  | 'urgent_request'       // Profissional: pedido urgente
  | 'dispute_opened'       // Ambos: disputa iniciada
  | 'dispute_resolved'     // Ambos: disputa resolvida
  | 'review_reminder'      // Cliente: lembrar de avaliar
  | 'promo'                // Promoção / desconto;

export interface NotificationPayload {
  type: NotificationType;
  title: string;
  body: string;
  serviceId?: string;
  amount?: number;
  url?: string;
  urgent?: boolean;
}

function parsePayload(payload: MessagePayload): NotificationPayload {
  const data = payload.data ?? {};
  return {
    type: (data.type as NotificationType) ?? 'promo',
    title: payload.notification?.title ?? 'PRONTO',
    body: payload.notification?.body ?? '',
    serviceId: data.service_id,
    amount: data.amount ? Number(data.amount) : undefined,
    url: data.url,
    urgent: data.urgent === 'true',
  };
}

// ── Enviar notificação via Supabase Edge Function ─────────────
export async function sendNotificationToUser(
  targetUserId: string,
  payload: Omit<NotificationPayload, 'type'> & { type: NotificationType }
) {
  const { error } = await supabase.functions.invoke('send-notification', {
    body: { target_user_id: targetUserId, ...payload },
  });
  if (error) console.error('[Push] Erro ao enviar notificação:', error);
}

// ── Notificações pré-definidas do PRONTO ─────────────────────
export const Notifications = {
  newRequest: (serviceId: string, serviceType: string, amount: number) => ({
    type: 'new_request' as NotificationType,
    title: '🔔 Novo pedido disponível!',
    body: `${serviceType} — R$ ${(amount / 100).toFixed(2)} — Aceite em até 2h`,
    serviceId,
    amount,
    url: `/pedidos/${serviceId}`,
  }),

  requestAccepted: (professionalName: string, serviceId: string) => ({
    type: 'request_accepted' as NotificationType,
    title: '✅ Pedido aceito!',
    body: `${professionalName} aceitou seu pedido e está a caminho.`,
    serviceId,
    url: `/acompanhar/${serviceId}`,
  }),

  paymentReleased: (amount: number) => ({
    type: 'payment_released' as NotificationType,
    title: '💰 Pagamento liberado!',
    body: `R$ ${(amount / 100).toFixed(2)} foram enviados para sua carteira PRONTO.`,
    url: '/carteira',
  }),

  urgentRequest: (serviceId: string, serviceType: string, bonus: number) => ({
    type: 'urgent_request' as NotificationType,
    title: '🚨 PEDIDO URGENTE!',
    body: `${serviceType} urgente! +${bonus}% de bônus. Aceite agora!`,
    serviceId,
    urgent: true,
    url: `/pedidos/${serviceId}`,
  }),

  serviceCompleted: (serviceId: string) => ({
    type: 'service_completed' as NotificationType,
    title: '🎉 Serviço concluído!',
    body: 'Confirme a conclusão e avalie o profissional para liberar o pagamento.',
    serviceId,
    url: `/avaliar/${serviceId}`,
  }),
};

// ── Utilitário: detecta plataforma ───────────────────────────
function getPlatform(): string {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  return 'web';
}

// ── SQL para criar tabela de tokens no Supabase ───────────────
export const PUSH_TOKENS_SQL = `
-- Execute no Supabase SQL Editor
CREATE TABLE IF NOT EXISTS push_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token       TEXT NOT NULL,
  platform    TEXT NOT NULL DEFAULT 'web',
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, platform)
);

ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_tokens" ON push_tokens
  FOR ALL USING (user_id = auth.uid());
`;
