import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class RecruiterGuard implements CanActivate {

  constructor(private router: Router) {}

  canActivate(): boolean {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('userData');

    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        if (user.role === 'recruiter') {
          return true;
        } else {
          if (user.role === 'employee' || user.role === 'hr') {
            this.router.navigate(['/dashboard']);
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
