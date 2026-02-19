import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';
import { environment } from '../envirnomentFile/envirnoment';
@Component({
  selector: 'app-emp-audit',
  standalone: false,
  templateUrl: './emp-audit.component.html',
  styleUrls: ['./emp-audit.component.scss']
})
export class EmpAuditComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  auditReport: any = null;
  errorMessage: string = '';
  selectedAudit: any = null;
  selectedAuditId: number | null = null;

  managerReviewForm!: FormGroup;
  selectedAuditItem: any;
  department: any;
  currentPage = 1;
  itemsPerPage = 5;
  empAuditMessages: any = {};

  constructor(
    private http: HttpClient,
    private loadingService: LoadingService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    this.initManagerReviewForm();
  }

  initManagerReviewForm(): void {
    this.managerReviewForm = this.fb.group({
      // Sales Team Review Fields
      daily_call_attendance: [null],
      leads_generated: [''],
      targets_assigned: [''],
      targets_achieved: [''],
      conversion_ratio: [''],
      revenue_contribution: [''],
      deadline_consistency: [null],
      discipline_accountability: [''],
      rating_proactiveness_ownership: [null],

      // Tech Team Review Fields
      tasks_completed_on_time: [null],
      code_quality_bugs_fixed: [''],
      contribution_to_roadmap: [''],
      innovation_ideas: [''],
      collaboration_with_teams: [null],
      rating_technical_competency: [null],

      // Manager's Final Inputs (Required Fields)
      employee_strengths: ['', Validators.required],
      areas_of_improvement: ['', Validators.required],
      recommendation_probation: ['', Validators.required],
      is_eligible_for_hike: [null, Validators.required],
      hike_percentage_suggestion: [''],

    });
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });
    this.globalMessageService.messages$.subscribe(messages => {
      this.empAuditMessages = messages.emp_audit || {};
    });
    this.fetchAuditReport();
  }

  fetchAuditReport(): void {
    let webUserId: number | null = null;
    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);


      if (user?.employee_details?.web_user_id) {
        webUserId = user.employee_details.web_user_id;
      }
    }

    if (!webUserId) {
      this.errorMessage = 'web_user_id not found in local storage.';
      return;
    }

    this.http.get(`${environment.apiUrl}/hrms/performance/getauditreportingteam/${webUserId}`).subscribe({
      next: (data: any) => {
        this.auditReport = data;
        // Check manager approval status for each item
        if (this.auditReport?.data) {
          this.auditReport.data.forEach((item: any, index: number) => {


            // Check multiple possible field names and values
            const isApproved =
              item.manager_approve === true ||
              item.manager_approve === 1 ||
              item.manager_approve === '1' ||
              item.managerApprove === true ||
              item.managerApprove === 1 ||
              item.managerApprove === '1' ||
              item.is_manager_approved === true ||
              item.is_manager_approved === 1 ||
              item.is_manager_approved === '1' ||
              item.manager_approved === true ||
              item.manager_approved === 1 ||
              item.manager_approved === '1';

            item.reviewCompleted = isApproved;
          });
        }

      },
      error: (err) => {
        this.errorMessage = this.empAuditMessages.fetch_report_failed || 'Failed to fetch audit report.';
      }
    });
  }

  onEdit(webUserId: number, item: any): void {
    // Check if already completed, prevent editing silently
    if (item.reviewCompleted) {
      return;
    }

    this.selectedAudit = null;
    this.selectedAuditId = null;
    this.selectedAuditItem = item;

    // Reset form
    this.initManagerReviewForm();

    const apiUrl = `${environment.apiUrl}/hrms/performance/getauditreport/${webUserId}`;

    this.http.get(apiUrl).subscribe({
      next: (response: any) => {
        if (response?.status === 'Success' && response?.data) {
          this.selectedAudit = response.data;
          this.selectedAuditId = response.data.id;

          // Double check manager approval status
          if (this.selectedAudit.manager_approve === true || this.selectedAudit.manager_approve === 1) {
            this.selectedAudit = null;
            this.selectedAuditId = null;
            return;
          }
        } else {
          this.toastr.error(this.empAuditMessages.no_audit_data || "No audit data found for this user.");
        }
      },
      error: (err) => {
        console.error('Error fetching audit data:', err);
        this.toastr.error(this.empAuditMessages.fetch_audit_failed || "Failed to fetch audit data.");
      }
    });
  }

  submitManagerReview(): void {
    if (this.managerReviewForm.valid && this.selectedAuditId) {
      const formValue = this.managerReviewForm.value;

      // Prepare payload with proper field mappings
      const payload: any = {};

      // Sales fields
      if (formValue.daily_call_attendance !== null) {
        payload.daily_call_attendance = formValue.daily_call_attendance;
      }
      if (formValue.leads_generated) {
        payload.leads_generated = formValue.leads_generated;
      }
      if (formValue.targets_assigned) {
        payload.targets_assigned = formValue.targets_assigned;
      }
      if (formValue.targets_achieved) {
        payload.targets_achieved = formValue.targets_achieved;
      }
      if (formValue.conversion_ratio) {
        payload.conversion_ratio = formValue.conversion_ratio;
      }
      if (formValue.revenue_contribution) {
        payload.revenue_contribution = formValue.revenue_contribution;
      }
      if (formValue.deadline_consistency !== null) {
        payload.deadline_consistency = formValue.deadline_consistency;
      }
      if (formValue.discipline_accountability) {
        payload.discipline_accountability = formValue.discipline_accountability;
      }
      if (formValue.rating_proactiveness_ownership !== null) {
        payload.rating_proactiveness_ownership = formValue.rating_proactiveness_ownership;
      }

      // Tech fields
      if (formValue.tasks_completed_on_time !== null) {
        payload.tasks_completed_on_time = formValue.tasks_completed_on_time;
      }
      if (formValue.code_quality_bugs_fixed) {
        payload.code_quality_bugs_fixed = formValue.code_quality_bugs_fixed;
      }
      if (formValue.contribution_to_roadmap) {
        payload.contribution_to_roadmap = formValue.contribution_to_roadmap;
      }
      if (formValue.innovation_ideas) {
        payload.innovation_ideas = formValue.innovation_ideas;
      }
      if (formValue.collaboration_with_teams !== null) {
        payload.collaboration_with_teams = formValue.collaboration_with_teams;
      }
      if (formValue.rating_technical_competency !== null) {
        payload.rating_technical_competency = formValue.rating_technical_competency;
      }

      // Manager's final inputs (required fields)
      payload.employee_strengths = formValue.employee_strengths;
      payload.areas_of_improvement = formValue.areas_of_improvement;
      payload.recommendation_probation = formValue.recommendation_probation;
      payload.is_eligible_for_hike = formValue.is_eligible_for_hike;

      // Handle hike percentage
      if (formValue.is_eligible_for_hike === true && formValue.hike_percentage_suggestion) {
        payload.hike_percentage_suggestion = formValue.hike_percentage_suggestion;
      }

      // Set manager_approve to true when submitting final review
      payload.manager_approve = true;

      const apiUrl = `${environment.apiUrl}/hrms/performance/updateaudit/${this.selectedAuditId}`;

      this.http.post(apiUrl, payload).subscribe({
        next: (res) => {
          this.toastr.success(this.empAuditMessages.review_submit_success || "Review submitted successfully!");
          if (this.selectedAuditItem) {
            this.selectedAuditItem.reviewCompleted = true;
          }
          this.selectedAudit = null;
          this.selectedAuditId = null;
          this.initManagerReviewForm();

          // Refresh the audit report to get updated status
          this.fetchAuditReport();
        },
        error: (err) => {
          console.error('Error:', err);
          this.toastr.error(this.empAuditMessages.review_submit_failed || "Failed to submit review.");
        }
      });
    } else {
      this.toastr.error(this.empAuditMessages.manager_inputs_required || "Please complete all required fields in Manager\'s Final Inputs section.");
    }
  }

  formatLabel(value: number): string {
    const labels: { [key: number]: string } = {
      1: 'Poor',
      2: 'Below Average',
      3: 'Average',
      4: 'Above Average',
      5: 'Excellent'
    };
    return labels[value];
  }

  ngOnDestroy(): void {
    if (this.loadingSubscription) {
      this.loadingSubscription.unsubscribe();
    }
  }
}
