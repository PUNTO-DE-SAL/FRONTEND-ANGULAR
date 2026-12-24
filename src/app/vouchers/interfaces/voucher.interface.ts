export type VoucherType = 'RECEIPT' | 'INVOICE';

/**
 * PENDING: número reservado, sin saber si Nubefact lo recibió.
 * SENT: en Nubefact, a la espera de SUNAT. VOIDING: anulación a la espera de SUNAT.
 */
export type VoucherStatus = 'PENDING' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'VOIDING' | 'VOIDED';

export interface Voucher {
  id: number;
  series: string;
  number: string;
  voucherType: VoucherType;
  status: VoucherStatus;
  sunatMessage: string | null;
  voidReason: string | null;
  customerDocument: string | null;
  customerName: string | null;
  issuedAt: string;
  totalGravada: number;
  totalIgv: number;
  total: number;
  igvPercentage: number;
  currency: string;
  observations: string;
  /** Vacío mientras Nubefact no confirme el comprobante */
  pdfUrl: string;
  xmlUrl: string;
  cdrUrl: string | null;
  paymentId: number | null;
}

/** Último comprobante de un pago, embebido en él. */
export type VoucherSummary = Pick<Voucher, 'id' | 'series' | 'number' | 'voucherType' | 'status' | 'pdfUrl'>;

export interface RESTVoucher {
  content: Voucher[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}

export interface IssueVoucherRequest {
  paymentId: number;
  type: VoucherType;
  /** Reemplaza al cliente del pago */
  customerId: number | null;
}

export interface BillingSettings {
  enabled: boolean;
  /** Qué falta para poder emitir */
  problem: string | null;
  /** En porcentaje; 0 si se vende sin IGV */
  igvRate: number;
  receiptSeries: string;
  /** Vacía si el negocio solo emite boletas */
  invoiceSeries: string;
}
