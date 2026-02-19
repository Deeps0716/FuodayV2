import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {

  constructor(private router: Router) {}

  canActivate(): boolean {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('userData');

    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        if (user.role === 'employee' || user.role === 'hr') {
          return true;
        } else {
          // Redirect to correct dashboard
          if (user.role === 'recruiter') {
            this.router.navigate(['/recruiter-dashboard']);
          } else {
            this.router.navigate(['/login']);
          }
          return false;
        }
      } catch (err) {
        this.router.navigate(['/login']);
        return false;
      }
    }

    this.router.navigate(['/login']);
    return false;
  }
}
