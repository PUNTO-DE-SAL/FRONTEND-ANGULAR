export type ShiftStatus = 'OPEN' | 'CLOSED';

export interface Shift {
  id: number;
  employeeId: number;
  employeeName: string;
  openedAt: string;
  closedAt: string | null;
  initialAmount: number;
  finalAmount: number | null;
  expectedAmount: number | null;
  difference: number | null;
  status: ShiftStatus;
  notes: string | null;
  createdAt: string;
}

export interface OpenShiftRequest {
  employeeId: number;
  initialAmount: number;
  notes?: string;
}

export interface CloseShiftRequest {
  finalAmount: number;
  notes?: string;
}

export interface RESTShift {
  content: Shift[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}
