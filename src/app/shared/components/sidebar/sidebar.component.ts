import { Component, computed, inject, input, output } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@auth/services/auth.service';
import { AWAY_TIMEOUT_MINUTES, InactivityService } from '@shared/services/inactivity.service';
import { ThemeService } from '@shared/services/theme.service';
import { WebSocketService, WsConnectionStatus } from '@shared/services/websocket.service';
import { environment } from '@environments/environment';

const CONNECTION_LABELS: Record<WsConnectionStatus, string> = {
  connecting: 'Conectando...',
  connected: 'Tiempo real activo',
  disconnected: 'Sin conexión',
};

interface NavLink {
  icon: string;
  label: string;
  route: string;
  exact: boolean;
  color: string;
  allowedRoles?: string[];
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, LowerCasePipe],
  templateUrl: './sidebar.component.html',
  host: { style: 'display: contents' },
})
export class SidebarComponent {
  readonly isOpen = input<boolean>(false);
  readonly closed = output<void>();

  themeService = inject(ThemeService);
  wsService    = inject(WebSocketService);
  authService  = inject(AuthService);
  private router = inject(Router);

  protected readonly sessionSecondsLeft = inject(InactivityService).secondsLeft;
  protected readonly awayMinutes = AWAY_TIMEOUT_MINUTES;
  envs = environment;

  protected readonly connectionLabel = computed(() => CONNECTION_LABELS[this.wsService.connectionStatus()]);

  readonly currentUser = this.authService.user;

  readonly navLinks: NavLink[] = [
    { icon: 'fa-solid fa-gauge-high',   label: 'Dashboard',    route: '/dashboard',    exact: true,  color: 'text-brand' },
    { icon: 'fa-solid fa-table',        label: 'Mesas',        route: '/tables',       exact: false, color: 'text-table-available',       allowedRoles: ['MESERO', 'CAJERO', 'GERENTE'] },
    { icon: 'fa-solid fa-receipt',      label: 'Pedidos',      route: '/orders',       exact: false, color: 'text-status-preparing',      allowedRoles: ['MESERO', 'CAJERO', 'COCINERO', 'GERENTE'] },
    { icon: 'fa-solid fa-utensils',     label: 'Cocina',       route: '/kitchen',      exact: false, color: 'text-status-to-preparation', allowedRoles: ['COCINERO', 'GERENTE'] },
    { icon: 'fa-solid fa-credit-card',  label: 'Pagos',        route: '/payments',     exact: false, color: 'text-brand',                 allowedRoles: ['CAJERO', 'GERENTE'] },
    { icon: 'fa-solid fa-file-invoice', label: 'Comprobantes', route: '/vouchers',     exact: false, color: 'text-status-paid',           allowedRoles: ['CAJERO', 'GERENTE'] },
    { icon: 'fa-solid fa-warehouse',    label: 'Inventario',   route: '/inventory',    exact: false, color: 'text-status-ready',          allowedRoles: ['GERENTE', 'COCINERO'] },
    { icon: 'fa-solid fa-bookmark',     label: 'Separaciones', route: '/separaciones', exact: false, color: 'text-yellow-400',            allowedRoles: ['MESERO', 'COCINERO', 'GERENTE'] },
    { icon: 'fa-solid fa-id-card',      label: 'Pensionistas', route: '/pensionistas', exact: false, color: 'text-purple-400',            allowedRoles: ['GERENTE'] },
    { icon: 'fa-solid fa-users',        label: 'Clientes',     route: '/clients',      exact: false, color: 'text-blue-400',               allowedRoles: ['CAJERO', 'GERENTE'] },
    { icon: 'fa-solid fa-cash-register', label: 'Turno de Caja', route: '/shifts',      exact: false, color: 'text-status-pending',         allowedRoles: ['CAJERO', 'GERENTE'] },
    { icon: 'fa-solid fa-chart-bar',    label: 'Reportes',     route: '/reports',      exact: false, color: 'text-status-paid',            allowedRoles: ['GERENTE'] },
    { icon: 'fa-solid fa-user-gear',    label: 'Personal',     route: '/personal',     exact: false, color: 'text-brand',                 allowedRoles: ['ADMINISTRADOR'] },
  ];

  visibleLinks = computed(() => {
    const role = (this.currentUser()?.role ?? '').toUpperCase();
    if (!role) return this.navLinks;
    if (role === 'ADMINISTRADOR') return this.navLinks;
    return this.navLinks.filter(l =>
      !l.allowedRoles?.length || l.allowedRoles.includes(role)
    );
  });

  close() { this.closed.emit(); }

  formatCountdown(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  sessionPercent(secs: number): number {
    return Math.round((secs / (AWAY_TIMEOUT_MINUTES * 60)) * 100);
  }

  onLogout() {
    this.closed.emit();
    this.authService.logout();
  }

  onLogin() {
    this.closed.emit();
    this.router.navigateByUrl('/auth/login');
  }
}
