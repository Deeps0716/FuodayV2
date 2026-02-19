import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { EnquiryService } from '../servicesFiles/enquiry.service';
import { ToastrService } from 'ngx-toastr'; // Add this import
import { environment } from '../envirnomentFile/envirnoment';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent implements OnInit {
  loading = false;
  successLoginMessage = '';
  successEnquireMessage = '';
  successTableMessage: string | null = null;
  errorMessage = '';
  formData = { email: '', password: '' };
  loginMessages: any = {};
  selectedTab: 'employee' | 'recruiter' = 'employee';
  showPassword = false;
  showPopup = false;
  enquiryForm!: FormGroup;
  currentTab = {
    title: 'Employee Login',
    description: 'Access employee dashboard',
    buttonText: 'Login',
  };

  constructor(
    private http: HttpClient,
    private router: Router,
    private fb: FormBuilder,
    private enquiryService: EnquiryService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService // Inject GlobalMessageService
  ) { }

  openPopup() {
    this.showPopup = true;
  }

  closePopup() {
    this.showPopup = false;
  }

  ngOnInit() {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');
    const userData = localStorage.getItem('userData');

    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        if (user.role === 'employee') {
          this.router.navigate(['/dashboard'], { replaceUrl: true });
        } else if (user.role === 'recruiter' || user.role === 'hr' || user.role === 'hr_recruiter') {
          this.router.navigate(['/recruiter-dashboard'], { replaceUrl: true });
        }
      } catch (error) {
        console.error('Invalid userData JSON:', error);
      }
    }

    this.enquiryForm = this.fb.group({
      full_name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      contact_number: ['', [Validators.required, Validators.pattern('^[0-9]{10,15}$')]],
      message: ['']
    });

    // Subscribe to global messages so we have them ready
    this.globalMessageService.messages$.subscribe(msgs => {
      this.loginMessages = msgs.login || {};
    });
  }

  switchTab(tab: 'employee' | 'recruiter') {
    this.selectedTab = tab;
    this.errorMessage = ''; // Clear error when switching tabs
    this.successLoginMessage = '';
    this.currentTab = {
      title: `${tab.charAt(0).toUpperCase() + tab.slice(1)} Login`,
      description: `Access ${tab.toLowerCase()} dashboard`,
      buttonText: `Login as ${tab.charAt(0).toUpperCase() + tab.slice(1)}`,
    };
  }

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  onSubmit() {
    // Validate form fields
    if (!this.formData.email.trim() || !this.formData.password.trim()) {
      this.errorMessage = this.loginMessages.enter_email_password || 'Please enter both email and password';
      this.toastr.error(this.errorMessage);
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successLoginMessage = '';

    const loginPayload = {
      email: this.formData.email.trim(),
      password: this.formData.password.trim(),
      role: this.selectedTab === 'recruiter' ? 'recruiter' : 'employee',
    };
    this.http.post<any>(`${environment.apiUrl}/web-users/login`, loginPayload).subscribe({
      next: (response) => {
        // Store token and user data
        localStorage.setItem('authToken', response.token);
        localStorage.setItem('token', response.token); // Keep for compatibility
        localStorage.setItem('userData', JSON.stringify(response.data));

        this.successLoginMessage = this.loginMessages.login_success || 'Login successful!';
        this.toastr.success(this.successLoginMessage);

        setTimeout(() => {
          this.successLoginMessage = '';
          this.loading = false;

          // Redirect based on role
          if (loginPayload.role === 'recruiter') {
            this.router.navigate(['/recruiter-dashboard'], { replaceUrl: true });
          } else {
            this.router.navigate(['/dashboard'], { replaceUrl: true });
          }
        }, 500);
      },
      error: (error) => {
        this.loading = false;
        console.error('Login failed:', error);
        // Handle different HTTP status codes
        if (error.status === 403) {
          const errorStatus = error.error?.status;
          const errorCode = error.error?.error_code;
          const isDeactivated = error.error?.is_deactivated;
          const errorMsg = error.error?.message;

          // CHECK FOR ACCOUNT DEACTIVATION (Multiple ways to check)
          if (errorStatus === 'account_deactivated' ||
            errorCode === 'ACCOUNT_INACTIVE' ||
            isDeactivated === true) {
            this.errorMessage = errorMsg || this.loginMessages.account_deactivated || 'Your account has been deactivated by the administrator. Please contact support.';
            this.toastr.error(this.errorMessage, 'Account Deactivated', {
              timeOut: 5000,
              positionClass: 'toast-top-right'
            });
          } else {
            this.errorMessage = errorMsg || this.loginMessages.unauthorized || 'Unauthorized access';
            this.toastr.error(this.errorMessage);
          }
        } else if (error.status === 401) {
          this.errorMessage = error.error?.message || this.loginMessages.invalid_credentials || 'Invalid email or password';
          this.toastr.error(this.errorMessage);
        } else if (error.status === 422) {
          this.errorMessage = this.loginMessages.validation_error || 'Validation error. Please check your input.';
          this.toastr.error(this.errorMessage);
        } else {
          this.errorMessage = error.error?.message || this.loginMessages.login_failed || 'Login failed. Please try again.';
          this.toastr.error(this.errorMessage);
        }

        // Clear error message after 5 seconds
        setTimeout(() => {
          this.errorMessage = '';
        }, 5000);
      }
    });
  }

  submitForm(): void {
    if (this.enquiryForm.invalid) {
      this.successTableMessage = '⚠️ ' + (this.loginMessages.fill_required_fields || 'Please fill all required fields correctly.');
      this.toastr.warning(this.loginMessages.fill_required_fields || 'Please fill all required fields');
      setTimeout(() => {
        this.successTableMessage = null;
      }, 3000);
      return;
    }

    // Disable form to prevent re-submission
    this.enquiryForm.disable();

    this.enquiryService.submitEnquiry(this.enquiryForm.value).subscribe({
      next: (res) => {
        // Show success message
        this.successTableMessage = '✅ ' + (this.loginMessages.enquiry_success || 'Enquiry submitted successfully.');
        this.toastr.success(this.loginMessages.enquiry_success || 'Enquiry submitted successfully');

        // Close popup after 2 seconds
        setTimeout(() => {
          this.successTableMessage = null;
          this.closePopup();
          this.enquiryForm.enable();
          this.enquiryForm.reset();
        }, 2000);
      },
      error: (err) => {
        console.error('Enquiry Error:', err);
        this.successTableMessage = '❌ ' + (this.loginMessages.enquiry_error || 'Error submitting enquiry.');
        this.toastr.error(this.loginMessages.enquiry_error || 'Error submitting enquiry');

        this.enquiryForm.enable();

        setTimeout(() => {
          this.successTableMessage = null;
        }, 3000);
      }
    });
  }
}
