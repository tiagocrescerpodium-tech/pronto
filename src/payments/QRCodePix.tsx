// ============================================================
// PRONTO - src/payments/QRCodePix.tsx
// Componente de pagamento via Pix com QR Code + copiar e colar
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import { generatePixPayment, watchPixStatus } from './PaymentService';

interface QRCodePixProps {
  amount: number;       // em centavos
  serviceId: string;
  onSuccess: () => void;
  onExpired?: () => void;
}

type PixState = 'loading' | 'ready' | 'confirmed' | 'expired' | 'error';

export function QRCodePix({ amount, serviceId, onSuccess, onExpired }: QRCodePixProps) {
  const [state, setState] = useState<PixState>('loading');
  const [qrBase64, setQrBase64] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15 * 60); // 15 min

  // Gera o Pix ao montar
  useEffect(() => {
    (async () => {
      try {
        const pix = await generatePixPayment(amount, serviceId);
        setQrBase64(pix.qrCodeBase64);
        setPixKey(pix.pixCopyPaste);
        setPaymentId(pix.id);
        setState('ready');
      } catch (err) {
        console.error(err);
        setState('error');
      }
    })();
  }, [amount, serviceId]);

  // Polling de confirmação
  useEffect(() => {
    if (state !== 'ready' || !paymentId) return;
    const stop = watchPixStatus(
      paymentId,
      () => { setState('confirmed'); onSuccess(); },
      () => { setState('expired'); onExpired?.(); }
    );
    return stop;
  }, [state, paymentId, onSuccess, onExpired]);

  // Countdown timer
  useEffect(() => {
    if (state !== 'ready') return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [state]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }, [pixKey]);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const amountFormatted = (amount / 100).toLocaleString('pt-BR', {
    style: 'currency', currency: 'BRL',
  });

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <PixLogo />
        <span style={styles.headerText}>Pagamento via Pix</span>
      </div>

      <div style={styles.amount}>{amountFormatted}</div>

      {/* States */}
      {state === 'loading' && (
        <div style={styles.center}>
          <div style={styles.spinner} />
          <p style={styles.hint}>Gerando QR Code...</p>
        </div>
      )}

      {state === 'error' && (
        <div style={styles.center}>
          <span style={{ fontSize: 48 }}>⚠️</span>
          <p style={styles.errorText}>Erro ao gerar Pix. Tente novamente.</p>
        </div>
      )}

      {state === 'ready' && (
        <>
          {/* Timer */}
          <div style={styles.timer}>
            <span style={styles.timerIcon}>⏱</span>
            <span style={{ ...styles.timerText, color: timeLeft < 60 ? '#FF4500' : '#333' }}>
              Expira em {formatTime(timeLeft)}
            </span>
          </div>

          {/* QR Code */}
          <div style={styles.qrWrapper}>
            {qrBase64 ? (
              <img
                src={`data:image/png;base64,${qrBase64}`}
                alt="QR Code Pix"
                style={styles.qrImage}
              />
            ) : (
              <div style={styles.qrPlaceholder}>
                <span style={{ fontSize: 64 }}>📱</span>
              </div>
            )}
          </div>

          {/* Instruções */}
          <ol style={styles.steps}>
            <li>Abra o app do seu banco</li>
            <li>Escolha <strong>Pix → Pagar com QR Code</strong></li>
            <li>Aponte a câmera para o código acima</li>
          </ol>

          {/* Copiar chave */}
          <div style={styles.copySection}>
            <p style={styles.copyLabel}>Ou copie a chave Pix:</p>
            <div style={styles.copyBox}>
              <span style={styles.copyKey}>{pixKey.slice(0, 40)}...</span>
              <button style={styles.copyBtn} onClick={handleCopy}>
                {copied ? '✅ Copiado!' : '📋 Copiar'}
              </button>
            </div>
          </div>
        </>
      )}

      {state === 'confirmed' && (
        <div style={styles.center}>
          <div style={styles.successIcon}>✅</div>
          <p style={styles.successText}>Pagamento confirmado!</p>
          <p style={styles.hint}>O dinheiro ficará retido até a conclusão do serviço.</p>
        </div>
      )}

      {state === 'expired' && (
        <div style={styles.center}>
          <span style={{ fontSize: 48 }}>⏰</span>
          <p style={styles.errorText}>QR Code expirado.</p>
          <button style={styles.retryBtn} onClick={() => setState('loading')}>
            Gerar novo QR Code
          </button>
        </div>
      )}

      {/* Escrow badge */}
      <div style={styles.escrowBadge}>
        🔒 Pagamento seguro em Escrow — liberado apenas após conclusão
      </div>
    </div>
  );
}

function PixLogo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <path d="M8 16L16 8L24 16L16 24L8 16Z" fill="#32BCAD" />
    </svg>
  );
}

// ── Estilos inline (compatível com qualquer setup) ────────────
const styles: Record<string, React.CSSProperties> = {
  container: {
    background: '#fff',
    borderRadius: 20,
    padding: '24px 20px',
    maxWidth: 380,
    margin: '0 auto',
    boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
    fontFamily: 'system-ui, sans-serif',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  headerText: {
    fontWeight: 700,
    fontSize: 18,
    color: '#1a1a1a',
  },
  amount: {
    fontSize: 32,
    fontWeight: 800,
    color: '#FF4500',
    textAlign: 'center',
    margin: '12px 0',
  },
  center: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '24px 0',
    gap: 12,
  },
  spinner: {
    width: 40,
    height: 40,
    border: '4px solid #f0f0f0',
    borderTop: '4px solid #32BCAD',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  timer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12,
  },
  timerIcon: { fontSize: 16 },
  timerText: { fontSize: 14, fontWeight: 600 },
  qrWrapper: {
    display: 'flex',
    justifyContent: 'center',
    padding: '12px',
    background: '#f9f9f9',
    borderRadius: 12,
    marginBottom: 16,
  },
  qrImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
  },
  qrPlaceholder: {
    width: 200,
    height: 200,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#eee',
    borderRadius: 8,
  },
  steps: {
    fontSize: 13,
    color: '#555',
    lineHeight: 1.8,
    paddingLeft: 20,
    marginBottom: 16,
  },
  copySection: { marginBottom: 16 },
  copyLabel: { fontSize: 12, color: '#888', marginBottom: 6 },
  copyBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: '#f5f5f5',
    borderRadius: 8,
    padding: '10px 12px',
  },
  copyKey: {
    flex: 1,
    fontSize: 11,
    color: '#333',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  copyBtn: {
    padding: '6px 12px',
    background: '#32BCAD',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  escrowBadge: {
    background: '#f0fff4',
    border: '1px solid #32BCAD',
    borderRadius: 8,
    padding: '10px 14px',
    fontSize: 12,
    color: '#2a9d8f',
    textAlign: 'center',
  },
  successIcon: { fontSize: 64 },
  successText: { fontSize: 22, fontWeight: 800, color: '#2a9d8f' },
  hint: { fontSize: 13, color: '#888', textAlign: 'center' },
  errorText: { fontSize: 16, fontWeight: 600, color: '#FF4500', textAlign: 'center' },
  retryBtn: {
    padding: '12px 24px',
    background: '#FF4500',
    color: '#fff',
    border: 'none',
    borderRadius: 10,
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 15,
  },
};
