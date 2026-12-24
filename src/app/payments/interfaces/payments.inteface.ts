import { VoucherSummary } from '@vouchers/interfaces/voucher.interface';

export interface RESTPayment {
  content: ContentPayment[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}

/** Cliente embebido en la respuesta de pago (viene completo desde el backend) */
export interface PaymentCustomer {
  id: number;
  name: string;
  lastname: string;
  phone: string;
  documentNumber: string;
  documentType: string;
  email: string;
  departament: string;
  province: string;
  district: string;
  completeAddress: string;
}

export interface ContentPayment {
  id: number;
  provider: string;
  externalId: string;
  amount: number;
  currencyCode: string;
  description: string;
  order: Order;
  paymentType: PaymentType;
  state: string;
  totalFee: null;
  netAmount: null;
  qr: string;
  urlPe: string;
  creationDate: Date;
  expirationDate: Date;
  updatedAt: Date;
  paidAt: Date;
  /** Solo en el detalle, no en el listado. */
  rawResponse: string | null;
  createdAt: Date;
  modifiedAt: Date;
  customerId: number;
  /** Cliente con datos completos (incluido en la respuesta del backend) */
  customer?: PaymentCustomer;
  /** El último emitido, aunque esté anulado o rechazado */
  voucher?: VoucherSummary | null;
}

export interface Order {
  comment: string;
  createdAt: Date;
  id: string;
  orderEmployees: OrderEmployee[];
  orderStatus: string;
  paid: boolean;
  paidAt: Date;
  productOrders: ProductOrder[];
  tableId: number | null;
  tableNumber: string | null;
  customerName?: string | null;
  totalItems: number;
  totalPrice: number;
  updatedAt: Date;
}

export interface OrderEmployee {
  id: number;
  orderId: string;
  employeeId: number;
  employeeName: string;
  employeeLastname: string;
}

export interface ProductOrder {
  id: number;
  orderId: string;
  productId: number;
  productName: string;
  productTypeName: string;
  quantity: number;
  servedQuantity: number;
  subtotal: number;
  unitPrice: number;
}

export enum PaymentStatus {
  PAID = 'PAID',
  PENDING = 'PENDING',
}

export enum PaymentType {
  /** QR de Culqi: se confirma solo, con comisión */
  MOBILE_WALLET = 'MOBILE_WALLET',
  /** Al QR propio del negocio: los confirma el cajero */
  YAPE = 'YAPE',
  PLIN = 'PLIN',
  CASH = 'CASH',
}

/** Métodos que se cobran con el QR propio */
export type DirectWallet = PaymentType.YAPE | PaymentType.PLIN;

/** Cobro que ya recibió el cajero. El monto, el estado y las fechas los define el backend a partir del pedido. */
export interface CreateManualPaymentRequest {
  orderId: string;
  customerId: number | null;
  paymentType: PaymentType.CASH | DirectWallet;
  description: string;
}

/** QR propio de Yape o de Plin */
export interface WalletQr {
  /** Data URL, o `null` si todavía no se cargó */
  image: string | null;
}
