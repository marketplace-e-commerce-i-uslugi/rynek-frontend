import type { BookingStatus, OrderStatus } from '../../core/api/models';

/** Klasa .r-status dla statusu (kolor jest dodatkiem — status zawsze ma słowo). */
export function statusClass(status: OrderStatus | BookingStatus): string {
  switch (status) {
    case 'Do wysłania':
    case 'Czeka na zaliczkę':
    case 'Oczekuje':
    case 'Oczekuje na płatność':
    case 'Inny termin':
      return 'warn';
    case 'Zrealizowane':
    case 'Potwierdzona':
    case 'Wykonana':
      return 'ok';
    case 'Anulowane':
    case 'Anulowana':
      return 'bad';
    default:
      return '';
  }
}
