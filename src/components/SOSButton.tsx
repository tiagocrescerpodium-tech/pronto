// ============================================================
// PRONTO - src/components/SOSButton.tsx
// Botão SOS de emergência durante execução do serviço
// ============================================================

import React, { useState, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { sendNotificationToUser, Notifications } from '../notifications/PushService';

interface SOSButtonProps {
  serviceId: string;
  userId: string;
  userRole: 'client' | 'professional';
  otherUserId: string;
}

type SOSState = 'idle' | 'confirming' | 'sending' | 'sent' | 'error';

export function SOSButton({ serviceId, userId, userRole, otherUserId }: SOSButtonProps) {
  const [state, setState] = useState<SOSState>('idle');
  const [countdown, setCountdown] = useState(5);
  const [timer, setTimer] = useState<NodeJS.Timeout | null>(null);

  const startCountdown = useCallback(() => {
    setState('confirming');
    let count = 5;
    setCountdown(count);

    const t = setInterval(() => {
      count--;
      setCountdown(count);
      if (count <= 0) {
        clearInterval(t);
        triggerSOS();
      }
    }, 1000);

    setTimer(t);
  }, []);

  const cancelSOS = useCallback(() => {
    if (timer) clearInterval(timer);
    setTimer(null);
    setState('idle');
    setCountdown(5);
  }, [timer]);

  const triggerSOS = useCallback(async () => {
    setState('sending');
    try {
      // 1. Registrar SOS no banco
      await supabase.from('sos_alerts').insert({
        service_id: serviceId,
        triggered_by: userId,
        role: userRole,
        location: await getCurrentLocation(),
        created_at: new Date().toISOString(),
      });

      // 2. Notificar a outra parte
      await sendNotificationToUser(otherUserId, {
        type: 'dispute_opened',
        title: '🚨 ALERTA SOS ATIVADO!',
        body: `${userRole === 'client' ? 'O cliente' : 'O profissional'} acionou o SOS. Suporte ativado.`,
        serviceId,
        url: `/servico/${serviceId}`,
      });

      // 3. Notificar suporte PRONTO (admin)
      await supabase.functions.invoke('notify-admin-sos', {
        body: { service_id: serviceId, triggered_by: userId, role: userRole },
      });

      setState('sent');
    } catch (err) {
      console.error('[SOS] Erro:', err);
      setState('error');
    }
  }, [serviceId, userId, userRole, otherUserId]);

  async function getCurrentLocation(): Promise<string> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) { resolve(''); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(`${pos.coords.latitude},${pos.coords.longitude}`),
        () => resolve('')
      );
    });
  }

  if (state === 'sent') {
    return (
      <div style={styles.sentBox}>
        <span style={{ fontSize: 28 }}>🚨</span>
        <div>
          <div style={styles.sentTitle}>SOS Enviado!</div>
          <div style={styles.sentSub}>Suporte PRONTO foi notificado e entrará em contato em breve.</div>
        </div>
      </div>
    );
  }

  if (state === 'confirming') {
    return (
      <div style={styles.confirmBox}>
        <div style={styles.confirmText}>Acionando SOS em {countdown}s...</div>
        <div style={styles.confirmButtons}>
          <button style={styles.cancelBtn} onClick={cancelSOS}>Cancelar</button>
          <button style={styles.urgentTriggerBtn} onClick={() => { if(timer) clearInterval(timer); triggerSOS(); }}>
            Acionar agora
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      style={{
        ...styles.sosBtn,
        ...(state === 'sending' ? styles.sosBtnDisabled : {}),
      }}
      onClick={startCountdown}
      disabled={state === 'sending'}
    >
      <span style={styles.sosIcon}>🆘</span>
      <span style={styles.sosText}>SOS</span>
    </button>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sosBtn: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: 72,
    height: 72,
    borderRadius: '50%',
    background: '#FF4500',
    border: 'none',
    cursor: 'pointer',
    boxShadow: '0 0 0 4px rgba(255,69,0,0.3)',
    gap: 2,
  },
  sosBtnDisabled: { opacity: 0.6, cursor: 'not-allowed' },
  sosIcon: { fontSize: 24 },
  sosText: { color: '#fff', fontWeight: 800, fontSize: 12, letterSpacing: 1 },
  confirmBox: {
    background: '#fff3f0',
    border: '2px solid #FF4500',
    borderRadius: 16,
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  confirmText: { fontWeight: 700, fontSize: 16, color: '#FF4500', textAlign: 'center' },
  confirmButtons: { display: 'flex', gap: 10 },
  cancelBtn: {
    flex: 1, padding: '10px', borderRadius: 10, border: '2px solid #ccc',
    background: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 14,
  },
  urgentTriggerBtn: {
    flex: 1, padding: '10px', borderRadius: 10, border: 'none',
    background: '#FF4500', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 14,
  },
  sentBox: {
    background: '#fff3f0',
    border: '2px solid #FF4500',
    borderRadius: 16,
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  sentTitle: { fontWeight: 800, fontSize: 16, color: '#FF4500' },
  sentSub: { fontSize: 13, color: '#555', marginTop: 4 },
};
