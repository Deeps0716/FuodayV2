import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../envirnomentFile/envirnoment';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-admin-login',
  standalone: false,
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.scss'
})
export class AdminLoginComponent implements OnInit {
  isLoading = false;
  // Login Data
  formData = {
    email: '',
    password: '',
  };
  showPassword = false;

  // Forgot Password Data
  currentStep: 'login' | 'forgot-email' | 'verify-otp' | 'reset-password' = 'login';
  forgotData = {
    email: '',
    otp: '',
    password: '',
    password_confirmation: ''
  };
  showResetPassword = false;
  showResetConfirmPassword = false;
  adminLoginMessages: any = {};

  constructor(
    private http: HttpClient,
    private router: Router,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.adminLoginMessages = messages.admin_login || {};
    });
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  toggleResetPasswordVisibility() {
    this.showResetPassword = !this.showResetPassword;
  }

  toggleResetConfirmPasswordVisibility() {
    this.showResetConfirmPassword = !this.showResetConfirmPassword;
  }

  // --- Login ---
  onSubmit() {
    if (this.isLoading) return; // prevent double click
    this.isLoading = true;

    const loginPayload = {
      email: this.formData.email,
      password: this.formData.password,
    };

    this.http.post<any>(`${environment.apiUrl}/admin-users/login`, loginPayload).subscribe({
      next: (response) => {
        localStorage.setItem('token', response.token);
        localStorage.setItem('adminData', JSON.stringify(response.data));
        localStorage.setItem('authToken', response.token);

        // Handle specific redirects if needed
        this.router.navigate(['/admin']);
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Login failed:', error);
        this.toastr.error(error.error.message || this.adminLoginMessages.login_failed || 'Login failed');
        this.isLoading = false;
      },
    });
  }

  // --- Forgot Password Flow ---

  showForgotPassword() {
    this.currentStep = 'forgot-email';
    this.forgotData = { email: '', otp: '', password: '', password_confirmation: '' };
  }

  backToLogin() {
    this.currentStep = 'login';
    this.formData = { email: '', password: '' };
  }

  onSendOtp() {
    if (!this.forgotData.email) return;
    this.isLoading = true;

    this.http.post<any>(`${environment.apiUrl}/admin-users/forgot-password`, {
      action: 'send_otp',
      email: this.forgotData.email
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.toastr.success(res.message || this.adminLoginMessages.default_success || 'Operation successful');
        this.currentStep = 'verify-otp';
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(err.error?.message || this.adminLoginMessages.otp_send_failed || 'Failed to send OTP');
      }
    });
  }

  onResendOtp() {
    if (!this.forgotData.email) return;
    this.isLoading = true;

    this.http.post<any>(`${environment.apiUrl}/admin-users/forgot-password`, {
      action: 'resend_otp',
      email: this.forgotData.email
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.toastr.success(res.message || this.adminLoginMessages.default_success || 'Operation successful');
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(err.error?.message || this.adminLoginMessages.otp_resend_failed || 'Failed to resend OTP');
      }
    });
  }

  onVerifyOtp() {
    if (!this.forgotData.otp) return;
    this.isLoading = true;

    this.http.post<any>(`${environment.apiUrl}/admin-users/forgot-password`, {
      action: 'verify_otp',
      email: this.forgotData.email,
      otp: this.forgotData.otp
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.toastr.success(res.message || this.adminLoginMessages.default_success || 'Operation successful');
        this.currentStep = 'reset-password';
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(err.error?.message || this.adminLoginMessages.otp_invalid || 'Invalid OTP');
      }
    });
  }

  onResetPassword() {
    if (!this.forgotData.password || this.forgotData.password !== this.forgotData.password_confirmation) {
      this.toastr.error(this.adminLoginMessages.password_mismatch || 'Passwords do not match or are empty');
      return;
    }
    this.isLoading = true;

    this.http.post<any>(`${environment.apiUrl}/admin-users/forgot-password`, {
      action: 'reset_password',
      email: this.forgotData.email,
      otp: this.forgotData.otp,
      password: this.forgotData.password,
      password_confirmation: this.forgotData.password_confirmation
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.toastr.success(res.message || this.adminLoginMessages.default_success || 'Operation successful');
        this.backToLogin();
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(err.error?.message || this.adminLoginMessages.reset_password_failed || 'Failed to reset password');
      }
    });
  }

  // Helper to allow digit-only input for OTP if needed, or stick to string
}
