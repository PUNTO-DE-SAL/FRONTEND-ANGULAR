import { PaymentType } from '../interfaces/payments.inteface';

/**
 * Culqi está oculto por ahora. Para volver a ofrecerlo: `true` aquí y
 * `CULQI_ENABLED=true` en el backend.
 */
export const CULQI_ENABLED: boolean = false;

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  [PaymentType.MOBILE_WALLET]: 'QR de Culqi',
  [PaymentType.YAPE]: 'Yape',
  [PaymentType.PLIN]: 'Plin',
  [PaymentType.CASH]: 'Efectivo',
};

const PAYMENT_STATES: Record<string, { label: string; badge: string }> = {
  paid: { label: 'Pagado', badge: 'badge-success' },
  pending: { label: 'Pendiente', badge: 'badge-warning' },
  cancelled: { label: 'Cancelado', badge: 'badge-error' },
  expired: { label: 'Expirado', badge: 'badge-error' },
};

export function paymentState(state: string): { label: string; badge: string } {
  return PAYMENT_STATES[state] ?? { label: state, badge: 'badge-ghost' };
}
