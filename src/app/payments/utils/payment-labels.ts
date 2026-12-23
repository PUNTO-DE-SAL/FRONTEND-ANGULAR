import { PaymentType } from '../interfaces/payments.inteface';

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  [PaymentType.MOBILE_WALLET]: 'Billetera Digital',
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
