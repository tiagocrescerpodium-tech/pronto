// ============================================================
// PRONTO - src/payments/PaymentService.ts
// Serviço de pagamentos com Escrow + MercadoPago + Pix
// ============================================================

import { supabase } from '../lib/supabaseClient';

export type PaymentMethod = 'pix' | 'credit_card' | 'debit_card' | 'wallet';
export type PaymentStatus = 'pending' | 'held' | 'released' | 'refunded' | 'disputed';

export interface PaymentIntent {
  serviceId: string;
  clientId: string;
  professionalId: string;
  amount: number;           // em centavos
  method: PaymentMethod;
  isUrgent?: boolean;
  insuranceEnabled?: boolean;
}

export interface EscrowPayment {
  id: string;
  serviceId: string;
  totalAmount: number;
  platformFee: number;
  professionalAmount: number;
  status: PaymentStatus;
  pixQRCode?: string;
  pixCopyPaste?: string;
  createdAt: string;
  expiresAt: string;
}

// ── Taxas da plataforma ───────────────────────────────────────
const FEES = {
  platform: 0.10,          // 10% padrão
  urgent: 0.05,            // +5% modo urgente
  insurance: 500,          // R$ 5,00 em centavos
  urgentProfessionalBonus: 0.05, // +5% ao profissional no urgente
};

export function calculateFees(amount: number, isUrgent = false, hasInsurance = false) {
  const platformFee = Math.round(amount * (FEES.platform + (isUrgent ? FEES.urgent : 0)));
  const insurance = hasInsurance ? FEES.insurance : 0;
  const professionalAmount = amount - platformFee + (isUrgent ? Math.round(amount * FEES.urgentProfessionalBonus) : 0);
  return {
    total: amount + insurance,
    platformFee,
    professionalAmount,
    insurance,
    urgentBonus: isUrgent ? Math.round(amount * FEES.urgentProfessionalBonus) : 0,
  };
}

// ── Criar pagamento em Escrow ─────────────────────────────────
export async function createEscrowPayment(intent: PaymentIntent): Promise<EscrowPayment> {
  const fees = calculateFees(intent.amount, intent.isUrgent, intent.insuranceEnabled);

  const { data, error } = await supabase.functions.invoke('create-payment', {
    body: {
      service_id: intent.serviceId,
      client_id: intent.clientId,
      professional_id: intent.professionalId,
      amount: fees.total,
      platform_fee: fees.platformFee,
      professional_amount: fees.professionalAmount,
      payment_method: intent.method,
      is_urgent: intent.isUrgent ?? false,
      insurance_enabled: intent.insuranceEnabled ?? false,
    },
  });

  if (error) throw new Error(`Erro ao criar pagamento: ${error.message}`);
  return data as EscrowPayment;
}

// ── Liberar pagamento ao profissional (após conclusão) ────────
export async function releaseEscrowPayment(paymentId: string, serviceId: string) {
  const { data, error } = await supabase.functions.invoke('release-payment', {
    body: { payment_id: paymentId, service_id: serviceId },
  });
  if (error) throw new Error(`Erro ao liberar pagamento: ${error.message}`);
  return data;
}

// ── Reembolso ─────────────────────────────────────────────────
export async function refundPayment(paymentId: string, reason: string, partial = false) {
  const { data, error } = await supabase.functions.invoke('refund-payment', {
    body: { payment_id: paymentId, reason, partial },
  });
  if (error) throw new Error(`Erro ao reembolsar: ${error.message}`);
  return data;
}

// ── Gerar QR Code Pix ─────────────────────────────────────────
export async function generatePixPayment(amount: number, serviceId: string) {
  const { data, error } = await supabase.functions.invoke('mercadopago-webhook', {
    body: {
      action: 'create_pix',
      transaction_amount: amount / 100, // converte centavos para reais
      description: `PRONTO - Serviço #${serviceId}`,
      external_reference: serviceId,
    },
  });
  if (error) throw new Error(`Erro ao gerar Pix: ${error.message}`);
  return {
    qrCode: data.point_of_interaction?.transaction_data?.qr_code,
    qrCodeBase64: data.point_of_interaction?.transaction_data?.qr_code_base64,
    pixCopyPaste: data.point_of_interaction?.transaction_data?.qr_code,
    id: data.id,
    expiresAt: data.date_of_expiration,
  };
}

// ── Verificar status do pagamento ─────────────────────────────
export async function getPaymentStatus(paymentId: string): Promise<PaymentStatus> {
  const { data, error } = await supabase
    .from('payments')
    .select('status')
    .eq('id', paymentId)
    .single();
  if (error) throw error;
  return data.status as PaymentStatus;
}

// ── Polling de status Pix (confirma em tempo real) ───────────
export function watchPixStatus(
  paymentId: string,
  onConfirmed: () => void,
  onExpired: () => void,
  intervalMs = 3000
): () => void {
  const interval = setInterval(async () => {
    try {
      const status = await getPaymentStatus(paymentId);
      if (status === 'held') {
        clearInterval(interval);
        onConfirmed();
      }
    } catch {
      // silent retry
    }
  }, intervalMs);

  // timeout 15 minutos
  const timeout = setTimeout(() => {
    clearInterval(interval);
    onExpired();
  }, 15 * 60 * 1000);

  return () => {
    clearInterval(interval);
    clearTimeout(timeout);
  };
}
