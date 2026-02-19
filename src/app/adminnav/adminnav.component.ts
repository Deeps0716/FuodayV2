// admin nav ts
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../envirnomentFile/envirnoment';


@Component({
  selector: 'app-adminnav',
  standalone: false,
  templateUrl: './adminnav.component.html',
  styleUrl: './adminnav.component.scss'
})
export class AdminnavComponent {
logo: string = 'assets/images/default-logo.png';
  isBrowser: boolean = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private http: HttpClient,
    public router: Router
  ) {}

  ngOnInit() {
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (this.isBrowser) {
      const adminData = localStorage.getItem('adminData');
      if (adminData) {
        const user = JSON.parse(adminData);
        this.logo = user.logo;
      }
    }
  }

  // Helper function to check if the sidebar should be visible
 isCompanyInfoActive(): boolean {
    return this.router.url.startsWith('/admin/company-info');
  }

  logout(): void {
    this.http.post(`${environment.apiUrl}/admin-users/logout`, {})
      .subscribe({
        next: () => this.clearSessionAndNavigate(),
        error: (err) => {
          console.error('Logout failed:', err);
          this.clearSessionAndNavigate();
        }
      });
  }

  private clearSessionAndNavigate(): void {
    if (this.isBrowser) {
      localStorage.clear();
      sessionStorage.clear();
    }
    this.router.navigate(['/adminlogin']);
  }
}
