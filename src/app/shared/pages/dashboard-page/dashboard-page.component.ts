import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationsComponent } from '@shared/components/notifications/notifications.component';
import { SessionWarningComponent } from '@shared/components/session-warning/session-warning.component';
import { SidebarComponent } from '@shared/components/sidebar/sidebar.component';
import { NavigationProgressService } from '@shared/services/navigation-progress.service';
import { environment } from '@environments/environment';
import { ConnectionBannerComponent } from '@shared/components/connection-banner/connection-banner.component';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [ConnectionBannerComponent, SkeletonComponent, RouterOutlet, SidebarComponent, NotificationsComponent, SessionWarningComponent],
  templateUrl: './dashboard-page.component.html',
})
export default class DashboardPageComponent {
  envs = environment;
  protected readonly navigating = inject(NavigationProgressService).pending;
  sidebarOpen = signal(false);

  toggleSidebar() { this.sidebarOpen.update(v => !v); }
  closeSidebar()  { this.sidebarOpen.set(false); }
}
