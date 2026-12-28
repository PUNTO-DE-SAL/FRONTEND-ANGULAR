import { Pipe, PipeTransform } from '@angular/core';

interface OrderPlace {
  tableNumber?: string | null;
  customerName?: string | null;
  separacionId?: number | null;
}

/** Dónde está el pedido: su mesa o, si es para llevar o cobra una separación, a nombre de quién. */
export function orderPlace({ tableNumber, customerName, separacionId }: OrderPlace): string {
  if (tableNumber) return `Mesa ${tableNumber}`;
  return `${separacionId ? 'Separación de' : 'Para llevar:'} ${customerName || 'cliente'}`;
}

export function orderPlaceIcon({ tableNumber, separacionId }: OrderPlace): string {
  if (tableNumber) return 'fa-table';
  return separacionId ? 'fa-bookmark' : 'fa-bag-shopping';
}

@Pipe({ name: 'orderPlace' })
export class OrderPlacePipe implements PipeTransform {
  transform = orderPlace;
}

@Pipe({ name: 'orderPlaceIcon' })
export class OrderPlaceIconPipe implements PipeTransform {
  transform = orderPlaceIcon;
}
