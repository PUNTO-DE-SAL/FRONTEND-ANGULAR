export type UUID = string;

export interface PersonResponse {
  id: number;
  name: string;
  lastname: string;
  phone: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PersonByFullName {
  name: string;
  lastname: string;
}

export interface Order {
  id: UUID;
  mesa: number;
  productos: ProductOrder[];
  estado: OrderStatus | string;
  total: number;
  createdAt: Date;
}

export interface RESTOrder {
  content: ContentOrder[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}

export interface ContentOrder {
  id: UUID;
  orderStatus: OrderStatus;
  comment: string;
  paid: boolean;
  /** Sin mesa cuando es para llevar o cobra una separación. */
  tableId: number | null;
  /** Lo que ve el usuario. El id no coincide con el número en las mesas nuevas o renumeradas. */
  tableNumber: string | null;
  separacionId?: number | null;
  customerName?: string | null;
  /** Aumenta con cada edición: se envía al modificar para no pisar los cambios de otra persona. */
  revision?: number;
  totalItems: number;
  totalPrice: number;
  createdAt: Date;
  updatedAt: Date;
  paidAt: Date | null;
  /** Última vez que volvió a cocina porque le agregaron platos. */
  returnedToKitchenAt?: Date | null;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  cancelledAt?: Date | null;
  productOrders: ProductOrder[];
  orderEmployees: OrderEmployee[];
}

export interface OrderEmployee {
  id: number;
  orderId: UUID;
  employeeId: number;
  employeeName: string;
  employeeLastname: string;
}

export interface ProductOrder {
  id: number;
  productName: string;
  productTypeName: string;
  quantity: number;
  servedQuantity: number;
  unitPrice: number;
  subtotal: number;
  orderId: UUID;
  productId: number;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  PREPARING = 'PREPARING',
  READY = 'READY',
  DELIVERED = 'DELIVERED',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
}

/** Pedidos sin cerrar: ocupan su mesa y se pueden modificar o cancelar. */
export const OPEN_STATUSES: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.DELIVERED,
];

export interface RequestOrder {
  comment: string;
  revision?: number;
  /** Sin mesa el pedido es para llevar y necesita `customerName`. */
  tableId?: number;
  customerName?: string;
  productOrders: RequestProductOrder[];
  orderEmployees: RequestOrderEmployee[];
}

export interface RequestOrderEmployee {
  employeeId: number;
}

export interface RequestProductOrder {
  quantity: number;
  unitPrice: number;
  subtotal: number;
  orderId?: UUID;
  productId: number;
}
