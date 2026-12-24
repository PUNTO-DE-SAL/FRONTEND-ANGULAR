import { Pipe, PipeTransform } from '@angular/core';

interface OrderPlace {
  tableNumber?: string | null;
  customerName?: string | null;
}

/** Dónde está el pedido: su mesa o, si cobra una separación, a nombre de quién. */
export function orderPlace({ tableNumber, customerName }: OrderPlace): string {
  return tableNumber ? `Mesa ${tableNumber}` : `Separación de ${customerName || 'cliente'}`;
}

@Pipe({ name: 'orderPlace' })
export class OrderPlacePipe implements PipeTransform {
  transform = orderPlace;
}
