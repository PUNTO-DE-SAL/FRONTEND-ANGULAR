/** Días completos del restaurante en formato `YYYY-MM-DD`; vacío no limita. */
export interface DateRange {
  from: string;
  to: string;
}

export const ANY_DATE: DateRange = { from: '', to: '' };

const LIMA_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });
const DAY = 24 * 60 * 60 * 1000;

/** Fecha en Lima de hace `days` días (Perú no cambia de hora). */
export const daysAgo = (days: number): string => LIMA_DATE.format(Date.now() - days * DAY);

/** Parámetros de la petición: solo las fechas elegidas. */
export const dateParams = ({ from, to }: DateRange) => ({ ...(from && { from }), ...(to && { to }) });
