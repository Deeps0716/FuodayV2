import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { isPlatformBrowser } from '@angular/common';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { AuditService } from '../servicesFiles/audit.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-audit',
  standalone: false,
  templateUrl: './audit.component.html',
  styleUrls: ['./audit.component.scss']
})
export class AuditComponent implements OnInit, OnDestroy {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  auditForm: FormGroup;
  submitted = false;
  private isBrowser = false;
  errorMessage = '';
  employee: any = {};
  webUserId: number | null = null;
  auditReportList: any[] = [];
  selectedAudit: any = null;
  isFormLocked = false;
  stars = [1, 2, 3, 4, 5];
  auditMessages: any = {};

  constructor(
    private fb: FormBuilder,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private auditService: AuditService,
    private globalMessageService: GlobalMessageService
  ) {
    // Corrected the FormGroup to match the backend fields
    this.auditForm = this.fb.group({
      key_tasks_completed: ['', Validators.required],
      challenges_faced: [''],
      proud_contribution: [''],
      training_support_needed: [''],
      rating_technical_knowledge: [null, [Validators.required, Validators.min(1), Validators.max(5)]],
      rating_teamwork: [null, [Validators.required, Validators.min(1), Validators.max(5)]],
      rating_communication: [null, [Validators.required, Validators.min(1), Validators.max(5)]],
      rating_punctuality: [null, [Validators.required, Validators.min(1), Validators.max(5)]],
      hike: [''],
      training: [''],
      growth_path: [''],
      acknowledgement: [false, Validators.requiredTrue]
    });
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    this.isBrowser = isPlatformBrowser(this.platformId);


    this.globalMessageService.messages$.subscribe(messages => {
      this.auditMessages = messages.audit || {};
    });

    if (this.isBrowser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        if (user?.employee_details?.web_user_id) {
          this.webUserId = user.employee_details.web_user_id;
        }
      }
    }

    if (!this.webUserId) {
      this.errorMessage = 'web_user_id not found in local storage.';
      console.error(this.errorMessage);
      return;
    }

    this.loadEmployeeDetails();
    this.loadAllAuditReports();
  }

  loadEmployeeDetails(): void {
    if (!this.webUserId) return;

    this.auditService.getEmployeeAudit(this.webUserId).subscribe({
      next: (response) => {
        if (response?.data) {
          this.employee = {
            name: response.data.employee_name,
            empId: response.data.emp_id,
            department: response.data.department,
            designation: response.data.designation,
            doj: response.data.date_of_joining,
          };
        }
      },
      error: (err) => {
        this.errorMessage = this.auditMessages.fetch_audit_failed || 'Failed to fetch employee audit data.';
        console.error(this.errorMessage, err);
      }
    });
  }

  loadAllAuditReports(): void {
    if (!this.webUserId) {
      console.error('web_user_id is missing');
      return;
    }

    this.auditService.getAllAuditReports(this.webUserId).subscribe({
      next: (response) => {
        if (response?.status === 'Success') {
          this.auditReportList = response.data;
        } else {
          console.warn('Unexpected response format while fetching audit reports', response);
        }
      },
      error: (err) => {
        console.error(this.auditMessages.load_reports_failed || 'Failed to load audit reports:', err);
      }
    });
  }

  submitForm(): void {
    this.submitted = true;
    if (this.auditForm.invalid) {
      this.toastr.error(this.auditMessages.form_validation_failed || "Please fill all required fields and confirm the acknowledgement.");
      return;
    }

    if (!this.webUserId) {
      this.errorMessage = 'Cannot submit form without a user ID.';
      console.error(this.errorMessage);
      return;
    }

    // The payload now directly uses the form's value, which matches the backend
    const payload = {
      web_user_id: this.webUserId,
      ...this.auditForm.value
    };
    // The acknowledgement is not part of the backend validation, so we can remove it
    delete payload.acknowledgement;

    this.auditService.submitForm(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.auditMessages.submit_success || "Employee Audit Form submitted successfully!");
        this.isFormLocked = true;
        this.resetForm();
        this.loadAllAuditReports(); // Refresh the list after submission
      },
      error: (err) => {
        console.error('Submission failed', err);
        this.toastr.error(this.auditMessages.submit_failed || "Submission failed. Please try again later.");
      }
    });
  }

  resetForm(): void {
    this.submitted = false;
    this.auditForm.reset({
      key_tasks_completed: '',
      challenges_faced: '',
      proud_contribution: '',
      training_support_needed: '',
      rating_technical_knowledge: null,
      rating_teamwork: null,
      rating_communication: null,
      rating_punctuality: null,
      hike: '',
      training: '',
      growth_path: '',
      acknowledgement: false
    });
  }

  closeOverlay(): void {
    this.isFormLocked = false;
  }

  ngOnDestroy(): void {
    if (this.loadingSubscription) {
      this.loadingSubscription.unsubscribe();
    }
  }
}
