export const STAFF_ROLES = ['MESERO', 'CAJERO', 'COCINERO', 'GERENTE', 'ADMINISTRADOR'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  MESERO: 'Mesero',
  CAJERO: 'Cajero',
  COCINERO: 'Cocinero',
  GERENTE: 'Gerente',
  ADMINISTRADOR: 'Administrador',
};

/** Qué puede hacer cada puesto, para elegir bien al crear la cuenta. */
export const STAFF_ROLE_HINTS: Record<StaffRole, string> = {
  MESERO: 'Mesas, pedidos y separaciones.',
  CAJERO: 'Mesas, pedidos, pagos, comprobantes, clientes y turno de caja.',
  COCINERO: 'Pedidos, cocina, separaciones e inventario.',
  GERENTE: 'Todo, menos las cuentas del personal.',
  ADMINISTRADOR: 'Todo, incluidas las cuentas del personal.',
};

export interface StaffMember {
  id: number;
  name: string;
  lastname: string;
  phone: string | null;
  username: string;
  email: string;
  role: StaffRole;
  active: boolean;
  lastLogin: string | null;
}

export interface StaffRequest {
  name: string;
  lastname: string;
  phone: string;
  username: string;
  email: string;
  role: StaffRole;
  active: boolean;
  /** Al editar, sin valor se conserva la actual. */
  password: string | null;
}
