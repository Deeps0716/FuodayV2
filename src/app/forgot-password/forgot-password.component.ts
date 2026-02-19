import { Component, OnInit, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ActivatedRoute } from '@angular/router';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { GlobalMessageService } from '../servicesFiles/global-message.service';


@Component({
  selector: 'app-forgot-password',
  standalone: false,
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.scss']
})
export class ForgotPasswordComponent implements OnInit, OnDestroy {
  currentStep: 'email' | 'otp' | 'password' = 'email';
  loading = false;

  emailForm!: FormGroup;
  otpForm!: FormGroup;
  passwordForm!: FormGroup;
  successMessage = '';
  errorMessage = '';
  maskedEmail = '';
  realEmail = '';

  email = '';
  otp = '';

  otpTimer = 0;
  timerInterval: any;
  forgotPasswordMessages: any = {};

  constructor(
    private http: HttpClient,
    private router: Router,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private route: ActivatedRoute,
    private webUserEmpService: WebUserEmpService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit() {
    this.globalMessageService.messages$.subscribe(messages => {
      this.forgotPasswordMessages = messages.forgot_password || {};
    });
    this.initializeForms();

    // 👇 Check if link contains OTP & email
    this.route.queryParams.subscribe(params => {
      const otp = params['otp'];
      const email = params['email'];

      if (otp && email) {
        this.email = email;
        this.otp = otp;
        this.currentStep = 'password'; // 👈 jump directly to reset password step

        // Pre-fill hidden forms (if needed)
        this.emailForm.patchValue({ email: email, confirmEmail: email });
        this.otpForm.patchValue({ otp: otp });
      }
    });
  }

  ngOnDestroy() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
  }


  onEmailInput(event: any) {
    this.realEmail = event.target.value; // keep real value
    this.emailForm.get('email')?.setValue(this.realEmail, { emitEvent: false }); // update form control
    this.maskEmail();
  }

  maskEmail() {
    if (!this.realEmail.includes('@')) {
      this.maskedEmail = this.realEmail;
      return;
    }

    const [user, domain] = this.realEmail.split('@');
    this.maskedEmail = '*'.repeat(user.length) + '@' + domain;
  }

  initializeForms() {
    this.emailForm = this.fb.group(
      {
        email: ['', [Validators.required, Validators.email]],
        confirmEmail: ['', [Validators.required, Validators.email]]
      },
      { validators: this.emailMatchValidator }
    );

    this.otpForm = this.fb.group({
      otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
    });

    this.passwordForm = this.fb.group(
      {
        password: ['', [Validators.required, Validators.minLength(8)]],
        confirmPassword: ['', [Validators.required]]
      },
      { validators: this.passwordMatchValidator }
    );
  }



  // Validators
  emailMatchValidator(form: FormGroup) {
    const email = form.get('email')?.value;
    const confirmEmail = form.get('confirmEmail')?.value;

    if (email && confirmEmail && email !== confirmEmail) {
      return { emailMismatch: true };
    }
    return null;
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('password')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;

    if (password && confirmPassword && password !== confirmPassword) {
      return { passwordMismatch: true };
    }
    return null;
  }

  // Step 1: Send OTP
  sendOtp() {
    if (this.emailForm.invalid) {
      this.markFormGroupTouched(this.emailForm);
      return;
    }

    this.loading = true;

    const payload = {
      action: 'send_otp',
      email: this.emailForm.value.confirmEmail
    };

    this.webUserEmpService.handleForgotPassword(payload).subscribe({
      next: (response) => {
        this.email = payload.email;
        this.toastr.success(response.message, this.forgotPasswordMessages.send_otp_success_title || 'Success');
        this.currentStep = 'otp';
        this.startOtpTimer();
        this.loading = false;
      },
      error: (error) => {
        const message = error.error?.message || this.forgotPasswordMessages.send_otp_failure || 'Failed to send OTP';
        this.toastr.error(message, this.forgotPasswordMessages.send_otp_failure_title || 'Error');
        this.loading = false;
      }
    });
  }


  // Step 2: Verify OTP
  verifyOtp() {
    if (this.otpForm.invalid) {
      this.markFormGroupTouched(this.otpForm);
      return;
    }

    this.loading = true;

    const payload = {
      action: 'verify_otp',
      email: this.email,
      otp: this.otpForm.value.otp
    };

    this.webUserEmpService.handleForgotPassword(payload).subscribe({
      next: (response) => {
        this.otp = payload.otp;
        this.toastr.success(response.message, this.forgotPasswordMessages.verify_otp_success_title || 'Verified');
        this.currentStep = 'password';
        this.clearOtpTimer();
        this.loading = false;
      },
      error: (error) => {
        const message = error.error?.message || this.forgotPasswordMessages.verify_otp_failure || 'Invalid OTP';
        this.toastr.error(message, this.forgotPasswordMessages.verify_otp_failure_title || 'Error');
        this.loading = false;
      }
    });
  }


  // Step 3: Reset Password
  resetPassword() {
    if (this.passwordForm.invalid) {
      this.markFormGroupTouched(this.passwordForm);
      return;
    }

    this.loading = true;

    const payload = {
      action: 'reset_password',
      email: this.email,
      otp: this.otp,
      password: this.passwordForm.value.password,
      password_confirmation: this.passwordForm.value.confirmPassword
    };

    this.webUserEmpService.handleForgotPassword(payload).subscribe({
      next: (response) => {
        this.toastr.success(response.message, this.forgotPasswordMessages.reset_success_title || 'Password Reset');
        this.loading = false;

        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      },
      error: (error) => {
        const message = error.error?.message || this.forgotPasswordMessages.reset_failure || 'Failed to reset password';
        this.toastr.error(message, this.forgotPasswordMessages.reset_failure_title || 'Error');
        this.loading = false;
      }
    });
  }


  // Resend OTP
  resendOtp() {
    this.sendOtp();
  }

  // Navigation
  goBack() {
    if (this.currentStep === 'otp') {
      this.currentStep = 'email';
      this.clearOtpTimer();
    } else if (this.currentStep === 'password') {
      this.currentStep = 'otp';
      this.startOtpTimer();
    }
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }

  // Helpers
  private markFormGroupTouched(formGroup: FormGroup) {
    Object.keys(formGroup.controls).forEach((key) => {
      const control = formGroup.get(key);
      control?.markAsTouched();
    });
  }

  private startOtpTimer() {
    this.otpTimer = 120;
    this.timerInterval = setInterval(() => {
      this.otpTimer--;
      if (this.otpTimer <= 0) {
        this.clearOtpTimer();
      }
    }, 1000);
  }

  private clearOtpTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.otpTimer = 0;
  }

  get timerDisplay(): string {
    const minutes = Math.floor(this.otpTimer / 60);
    const seconds = this.otpTimer % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  get canResend(): boolean {
    return this.otpTimer <= 0 && !this.loading;
  }
}
