import { Component, HostListener, ChangeDetectorRef } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { trigger, transition, style, animate, query, group } from '@angular/animations';
import { AuthService } from './servicesFiles/auth.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  standalone: false,
  styleUrl: './app.component.scss',
  animations: [
    trigger('routeAnimations', [
      transition('* <=> *', [
        style({ position: 'relative' }),
        query(':enter, :leave', [
          style({
            position: 'absolute',
            width: '100%',
            top: 0,
            left: 0,
          })
        ], { optional: true }),

        query(':enter', [
          style({ transform: 'translateY(-100%)', opacity: 0 })
        ], { optional: true }),

        group([
          query(':leave', [
            animate('800ms ease-in-out', style({ opacity: 0 }))
          ], { optional: true }),
          query(':enter', [
            animate('1000ms ease-in-out', style({ transform: 'translateY(0)', opacity: 1 }))
          ], { optional: true })
        ])
      ])
    ])
  ]
})
export class AppComponent {
  private checkInterval: any;
  // 57 mins (3420000ms) for warning, 60 mins (3600000ms) for logout
  private readonly WARNING_THRESHOLD = 3420000;
  private readonly LOGOUT_THRESHOLD = 3600000;
  private readonly CHECK_FREQUENCY = 1000;

  public showTimeoutPopup = false;
  public remainingSeconds = 0;
  private isLoggingOut = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    this.initIdleMonitoring();
  }

  prepareRoute(outlet: RouterOutlet) {
    return outlet?.activatedRouteData?.['animation'];
  }

  @HostListener('document:mousemove')
  @HostListener('document:keypress')
  @HostListener('document:click')
  @HostListener('document:scroll')
  @HostListener('visibilitychange')
  handleUserActivity() {
    if (!this.showTimeoutPopup) {
      this.updateLastActivity();
    }
  }

  private initIdleMonitoring() {
    this.updateLastActivity();
    if (this.checkInterval) clearInterval(this.checkInterval);
    this.checkInterval = setInterval(() => {
      this.checkInactivity();
    }, this.CHECK_FREQUENCY);
  }

  private updateLastActivity() {
    if (!this.isLoggingOut) {
      localStorage.setItem('lastActivity', Date.now().toString());
    }
  }

  private checkInactivity() {
    if (this.isLoggingOut || !this.authService.isLoggedIn()) {
      return;
    }

    let lastActivity = parseInt(localStorage.getItem('lastActivity') || '0');

    if (isNaN(lastActivity) || lastActivity === 0) {
      lastActivity = Date.now();
      localStorage.setItem('lastActivity', lastActivity.toString());
    }

    const now = Date.now();
    const elapsed = now - lastActivity;

    // Debug log commented out for production
    // console.log(`Inactivity check: ${elapsed}ms / ${this.LOGOUT_THRESHOLD}ms`);

    if (elapsed >= this.LOGOUT_THRESHOLD) {
      // console.log('Session timeout reached. Logging out.');
      this.logout();
    } else if (elapsed >= this.WARNING_THRESHOLD) {
      // console.log('Show Popup');
      this.showTimeoutPopup = true;
      this.remainingSeconds = Math.max(0, Math.ceil((this.LOGOUT_THRESHOLD - elapsed) / 1000));
      this.cdr.detectChanges(); // Force UI update
    } else {
      if (this.showTimeoutPopup) {
        this.showTimeoutPopup = false;
        this.cdr.detectChanges();
      }
    }
  }

  public continueSession() {
    this.showTimeoutPopup = false;
    this.updateLastActivity();
  }

  public cancelSession() {
    this.showTimeoutPopup = false;
    this.logout();
  }

  logout() {
    if (this.isLoggingOut) return;
    this.isLoggingOut = true;

    // Determine redirect URL based on user role
    const isSuperAdmin = !!localStorage.getItem('superAdminLoggedIn');
    const isAdmin = !!localStorage.getItem('adminData');

    let redirectUrl = '/login';
    if (isSuperAdmin) {
      redirectUrl = '/super-admin-login';
    } else if (isAdmin) {
      redirectUrl = '/adminlogin';
    }

    this.showTimeoutPopup = false;
    localStorage.removeItem('lastActivity');

    this.authService.logout().subscribe({
      next: () => {
        this.router.navigate([redirectUrl]);
        this.isLoggingOut = false;
      },
      error: () => {
        this.authService.clearSession();
        this.router.navigate([redirectUrl]);
        this.isLoggingOut = false;
      }
    });
  }
}

