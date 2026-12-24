import { Voucher, VoucherStatus, VoucherSummary } from '../interfaces/voucher.interface';

export const VOUCHER_STATUS: Record<VoucherStatus, { label: string; icon: string; badge: string }> = {
  PENDING: { label: 'Sin confirmar', icon: 'fa-triangle-exclamation', badge: 'bg-status-pending text-status-text-pending' },
  SENT: { label: 'Esperando a SUNAT', icon: 'fa-clock', badge: 'bg-status-preparing text-status-text-preparing' },
  ACCEPTED: { label: 'Aceptado', icon: 'fa-circle-check', badge: 'bg-status-ready text-status-text-ready' },
  REJECTED: { label: 'Rechazado', icon: 'fa-circle-xmark', badge: 'bg-status-cancelled text-white' },
  VOIDING: { label: 'Anulando', icon: 'fa-clock', badge: 'bg-status-preparing text-status-text-preparing' },
  VOIDED: { label: 'Anulado', icon: 'fa-ban', badge: 'bg-status-cancelled text-white' },
};

export const voucherTypeLabel = (voucher: VoucherSummary): string =>
  voucher.voucherType === 'RECEIPT' ? 'Boleta' : 'Factura';

export const voucherNumber = (voucher: VoucherSummary): string =>
  `${voucher.series}-${voucher.number.padStart(6, '0')}`;

/** Un pago sin comprobante vigente admite emitir otro. */
export const isActive = ({ status }: VoucherSummary): boolean => status !== 'REJECTED' && status !== 'VOIDED';

/** Le falta una respuesta de Nubefact o de SUNAT. */
export const isWaiting = ({ status }: Voucher): boolean =>
  status === 'PENDING' || status === 'SENT' || status === 'VOIDING';

export const canVoid = ({ status }: Voucher): boolean => status === 'SENT' || status === 'ACCEPTED';
