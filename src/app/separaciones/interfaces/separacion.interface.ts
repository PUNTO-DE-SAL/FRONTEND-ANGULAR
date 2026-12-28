import { OrderStatus } from '@orders/interfaces/order.interface';

export type SeparacionStatus = 'PENDIENTE' | 'LISTA' | 'ENTREGADA' | 'CANCELADA';

export interface SeparacionItem {
  id: number;
  productId: number;
  productName: string;
  productType: string;
  quantity: number;
  unitPrice: number;
}

export interface Separacion {
  id: number;
  date: string;
  pensionistaId: number | null;
  pensionistaName: string | null;
  customerId: number | null;
  clientName: string;
  status: SeparacionStatus;
  totalPrice: number;
  /** Créditos del pensionista que usa; 0 si paga el cliente. */
  credits: number;
  /** Pedido con el que se cobra, desde que se entrega. */
  orderId: string | null;
  orderStatus: OrderStatus | null;
  notes: string | null;
  createdAt: string;
  items: SeparacionItem[];
}

export interface SeparacionItemRequest {
  productId: number;
  quantity: number;
}

export interface ProductoParaSeparacion {
  productId:         number;
  productName:       string;
  productPrice:      number;
  productType:       string;
  imageUrl:          string | null;
  /** Porciones o unidades que quedan; null si no tiene límite. */
  remainingPortions: number | null;
  soldOut:           boolean;
}

export interface CreateSeparacionRequest {
  pensionistaId?: number | null;
  customerId?: number | null;
  clientName?: string | null;
  notes?: string | null;
  items: SeparacionItemRequest[];
}
