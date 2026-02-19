import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminUserService } from '../servicesFiles/admin-user.service';

@Component({
  selector: 'app-super-admin-login',
  standalone: false,
  templateUrl: './super-admin-login.component.html',
  styleUrl: './super-admin-login.component.scss'
})
export class SuperAdminLoginComponent {
  loginForm: FormGroup;
  errorMessage: string = '';
  isLoading: boolean = false;
  showPassword: boolean = false;

  constructor(
    private fb: FormBuilder,
    private adminUserService: AdminUserService,
    private router: Router
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  onSubmit() {
    if (this.loginForm.valid) {
      this.isLoading = true;
      this.errorMessage = '';

      this.adminUserService.superAdminLogin(this.loginForm.value).subscribe({
        next: (response) => {
          this.isLoading = false;
          if (response.status === 'Success') {
            // Store token or session if returned, though the PHP snippet provided didn't explicitly show token generation for this hardcoded login, 
            // but usually we might want to navigate.
            // valid hardcoded creds don't generate a token in the snippet provided, 
            // but let's assume valid login allows access.
            // The JSON response is { message: 'Login successful', status: 'Success' }

            // Maybe store a flag in local storage
            localStorage.setItem('superAdminLoggedIn', 'true');

            // Navigate to super admin dashboard or create page
            this.router.navigate(['/super-admin']);
          }
        },
        error: (error) => {
          this.isLoading = false;
          if (error.status === 401) {
            this.errorMessage = 'Invalid credentials';
          } else {
            this.errorMessage = 'An error occurred during login';
          }
          console.error(error);
        }
      });
    } else {
      this.loginForm.markAllAsTouched();
    }
  }
}
