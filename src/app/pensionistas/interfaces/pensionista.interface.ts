export interface Pensionista {
  id: number;
  name: string;
  phone: string | null;
  customerId: number | null;
  customerName: string | null;
  planCredits: number;
  planPricePerMeal: number;
  planTotalPaid: number;
  creditsRemaining: number;
  creditsUsed: number;
  /** Comprometidos en separaciones sin entregar. */
  creditsReserved: number;
  startDate: string;
  active: boolean;
  notes: string | null;
}

export interface PensionistaConsumo {
  id: number;
  date: string;
  priceApplied: number;
  credits: number;
  separacionId: number | null;
}

export interface CreatePensionistaRequest {
  customerId: number;
  planCredits: number;
  planPricePerMeal: number;
  notes?: string | null;
}

export interface RESTPensionista {
  content: Pensionista[];
  totalPages: number;
  totalElements: number;
}
