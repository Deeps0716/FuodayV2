import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import * as Highcharts from 'highcharts';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MaindashboardService } from '../../servicesFiles/atspack/maindashboard.service';
import { CandidatesService } from '../../servicesFiles/atspack/candidates.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-recruiter-maindashboard',
  standalone: false,
  templateUrl: './recruiter-maindashboard.component.html',
  styleUrl: './recruiter-maindashboard.component.scss'
})
export class RecruiterMaindashboardComponent implements OnInit {

  selectedTargetType: 'daily' | 'weekly' | 'monthly' = 'daily';

  // Target stats
  dailyTarget: number = 0;
  completedToday: number = 0;
  pending: number = 0;
  conversionRate: number = 0;

  weeklyTarget: number = 0;
  completedWeekly: number = 0;
  weeklyPending: number = 0;
  weeklyConversionRate: number = 0;

  monthlyTarget: number = 0;
  completedMonthly: number = 0;
  monthlyPending: number = 0;
  monthlyConversionRate: number = 0;

  //calendar
  calendarEvents: any[] = [];
  todayEvents: any[] = [];
  upcomingEvents: any[] = [];

  Highcharts = Highcharts;
  chartOptions!: Highcharts.Options;
  isBrowser: boolean;
  userName: string = '';

  candidates: any[] = [];
  allCandidates: any[] = []; // Store all candidates for filtering
  loading = false;
  errorMessage: string | null = null;
  webUserId!: number;
  recruiterName: string = '';

  currentPage = 1;
  pageSize = 5;

  // Date Filter
  showDateFilterModal = false;
  dateFrom: string = '';
  dateTo: string = '';

  // Edit Modal
  showUpdateModal = false;
  selectedCandidate: any = null;
  selectedCandidateId: number | null = null;
  candidateForm!: FormGroup;
  jobList: any[] = [];
  interviewStages: string[] = [];
  candidateStatusOptions: string[] = [];
  resumeFile: File | null = null;
  resumeFileName = '';
  today: string = '';
  showDeleteCandidatePopup: boolean = false;
  candidateToDelete: any = null;

  dashboardStats = {
    totalOpenings: 0,
    totalClosed: 0,
    totalEmployees: 0,
    shortlisted: 0,
    onHold: 0,
    onboarding: 0
  };
  recruiterMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private dashboardService: MaindashboardService,
    private candidateService: CandidatesService,
    private toastr: ToastrService,
    private router: Router,
    private fb: FormBuilder,
    private globalMessageService: GlobalMessageService
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.today = this.getLocalDate();
  }

  getLocalDate(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  ngOnInit() {
    if (this.isBrowser) {
      this.globalMessageService.messages$.subscribe(messages => {
        this.recruiterMessages = messages.recruiter_maindashboard || {};
      });

      const userData = localStorage.getItem('userData');
      const parsedUser = userData ? JSON.parse(userData) : null;

      this.userName =
        parsedUser?.name ||                          // Admin name
        parsedUser?.employee_details?.emp_name ||    // Employee name
        parsedUser?.employee_details?.name ||        // Backup
        'User';                                      // Default

      this.recruiterName = parsedUser?.name ||
        parsedUser?.employee_details?.name ||
        parsedUser?.employee_details?.emp_name ||
        parsedUser?.first_name ||
        parsedUser?.full_name ||
        '';

      this.webUserId = parsedUser?.employee_details?.web_user_id || parsedUser?.id;

      this.initForms();
      this.loadJobList();
      this.loadCandidateStatusOptions();
      this.initChart();
      this.loadDashboardData();
    }
  }

  private loadDashboardData(): void {
    const userData = localStorage.getItem('userData');
    const parsedUser = userData ? JSON.parse(userData) : null;
    this.webUserId = parsedUser?.employee_details?.web_user_id || parsedUser?.id;

    if (!this.webUserId) {
      this.errorMessage = 'Unable to identify recruiter.';
      return;
    }

    this.loading = true;

    this.dashboardService.getDashboardDetails(this.webUserId).subscribe({
      next: (res) => {
        const data = res?.data || {};

        const candidatesData = (data.candidates || []).map((c: any) => ({
          ...c,
          interview_stages: c.interview_stages?.trim() || '',
          interview_rounds: c.interview_rounds?.map((r: string) => r.trim()) || []
        }));

        this.allCandidates = candidatesData;
        this.candidates = candidatesData;

        // Apply date filter if active
        if (this.dateFrom || this.dateTo) {
          this.applyDateFilter();
        }

        // Load candidate status options if available
        if (res.candidate_status) {
          this.candidateStatusOptions = res.candidate_status;
        }

        // Generate calendar events from candidates
        this.calendarEvents = this.allCandidates
          .filter(c => c.interview_date)
          .map(c => {
            const rawDate = c.interview_date.split('T')[0]; // yyyy-mm-dd

            return {
              title: c.job_title || 'No Title',
              subtitle: c.candidate_name || 'Candidate',
              date: this.formatDate(rawDate),   // formatted for display
              rawDate: rawDate,                 // IMPORTANT for filtering
              color: this.randomColor()
            };
          });

        // Split into today + upcoming
        const todayStr = this.today;

        this.todayEvents = this.calendarEvents.filter(
          e => e.rawDate === todayStr
        );

        this.upcomingEvents = this.calendarEvents.filter(
          e => e.rawDate > todayStr
        );



        this.dashboardStats.totalOpenings = Number(data.total_openings || 0);
        this.dashboardStats.totalEmployees = Number(data.total_recruiters || 0);
        this.dashboardStats.shortlisted = Number(data.shortlist_count || 0);
        this.dashboardStats.onHold = Number(data.hold_count || 0);

        this.dashboardStats.onboarding = Number(data.onboarding_count || 0);
        this.dashboardStats.totalClosed = Number(data.totalClosed_count || 0);

        // Daily Stats
        this.dailyTarget = data.daily_target || 0;
        this.pending = data.pending || 0;
        this.completedToday = data.completed_today || 0;
        this.conversionRate = data.conversion_rate || 0;

        // Weekly Stats
        this.weeklyTarget = data.weekly_target || 0;
        this.completedWeekly = data.completed_weekly || 0;
        this.weeklyPending = data.weekly_pending || 0;
        this.weeklyConversionRate = data.weekly_conversion_rate || 0;

        // Monthly Stats
        this.monthlyTarget = data.monthly_target || 0;
        this.completedMonthly = data.completed_monthly || 0;
        this.monthlyPending = data.monthly_pending || 0;
        this.monthlyConversionRate = data.monthly_conversion_rate || 0;

        this.initChart();   // 🔥 re-render donut with updated values


        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Failed to load dashboard data.';
        this.loading = false;
      }
    });
  }
  // ---------------------------------------------------
  //                 EXPORT TO PDF
  // ---------------------------------------------------
  exportToPdf(): void {
    if (!this.candidates || this.candidates.length === 0) {
      this.toastr.warning(this.recruiterMessages.export_no_data || 'No data to export');
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4');

    const headers = [[
      'Name',
      'Email',
      'Req. ID',
      'Job ID',
      'Phone',
      'CV Name',
      'Created Date',
      'Current Stage',
      'Status'
    ]];

    const body = this.candidates.map(c => [
      c.full_name || c.candidate_name || '-',                  // Name
      c.email || '-',                                          // Email
      this.formatRequirementId(c.id || c.req_id),  // Req ID
      this.formatJobId(c.job_id),                              // Job ID
      c.phone || c.mobile_number || '-',                        // Phone
      this.getCvName(c.resume_url || c.resume),                // CV Name
      c.created_at || c.created_date || '-',                   // Created date
      c.interview_stages || '-',                               // Stage
      c.candidate_status || '-'                                // Status
    ]);

    autoTable(doc, {
      head: headers,
      body: body,
      startY: 15,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [75, 85, 99], textColor: 255 },
      margin: { top: 20 },

      didDrawPage: () => {
        doc.setFontSize(14);
        doc.text('Recruiter Dashboard - Applicants Export', 14, 10);
      }
    });

    doc.save('applicants_export.pdf');
  }

  // ---------------------------------------------------
  //                 DATE FILTER
  // ---------------------------------------------------
  openDateFilterModal(): void {
    this.showDateFilterModal = true;
  }

  closeDateFilterModal(): void {
    this.showDateFilterModal = false;
  }

  applyDateFilter(): void {
    if (!this.dateFrom && !this.dateTo) {
      // If no dates selected, show all candidates
      this.candidates = [...this.allCandidates];
      this.currentPage = 1;
      this.closeDateFilterModal();
      return;
    }

    // Validate date range
    if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
      this.toastr.error(this.recruiterMessages.date_error || 'From date cannot be greater than To date');
      return;
    }

    const fromDate = this.dateFrom ? new Date(this.dateFrom + 'T00:00:00') : null;
    const toDate = this.dateTo ? new Date(this.dateTo + 'T23:59:59') : null;

    this.candidates = this.allCandidates.filter(candidate => {
      const candidateDateStr = candidate.created_at || candidate.created_date || candidate.date;
      if (!candidateDateStr) return false;

      // Handle different date formats
      let candidateDate: Date;
      if (typeof candidateDateStr === 'string') {
        // Remove timezone info if present and take only date part
        const datePart = candidateDateStr.split('T')[0].split(' ')[0];
        candidateDate = new Date(datePart + 'T00:00:00');
      } else {
        candidateDate = new Date(candidateDateStr);
      }

      if (isNaN(candidateDate.getTime())) return false;

      if (fromDate && toDate) {
        return candidateDate >= fromDate && candidateDate <= toDate;
      } else if (fromDate) {
        return candidateDate >= fromDate;
      } else if (toDate) {
        return candidateDate <= toDate;
      }
      return true;
    });

    this.currentPage = 1; // Reset to first page after filtering
    this.closeDateFilterModal();
    this.toastr.success((this.recruiterMessages.filter_info || 'Showing candidate(s) in selected date range').replace('candidate(s)', `${this.candidates.length} candidate(s)`));
  }

  clearDateFilter(): void {
    this.dateFrom = '';
    this.dateTo = '';
    this.candidates = [...this.allCandidates];
    this.currentPage = 1;
    this.closeDateFilterModal();
    this.toastr.info(this.recruiterMessages.filter_cleared || 'Date filter cleared');
  }

  // ---------------------------------------------------
  //                 PAGINATION
  // ---------------------------------------------------
  get paginatedCandidates() {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.candidates.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.candidates.length / this.pageSize) || 1;
  }

  get pageNumbers(): number[] {
    return Array(this.totalPages).fill(0).map((_, i) => i + 1);
  }

  nextPage() {
    if (this.currentPage < this.totalPages) this.currentPage++;
  }

  prevPage() {
    if (this.currentPage > 1) this.currentPage--;
  }

  changePage(page: number) {
    this.currentPage = page;
  }

  // ---------------------------------------------------
  //                 HELPERS
  // ---------------------------------------------------
  private countByStatus(status: string): number {
    return this.candidates.filter(c =>
      (c.candidate_status || '').toLowerCase() === status.toLowerCase()
    ).length;
  }

  formatRequirementId(id: any): string {
    if (!id) return '-';
    const num = Number(id);
    return `REQ-${isNaN(num) ? id : num.toString().padStart(3, '0')}`;
  }

  formatJobId(id: any): string {
    if (!id) return '-';
    return id.toString().padStart(3, '0');
  }

  getCvName(url: string | null): string {
    if (!url) return 'N/A';
    try {
      return decodeURIComponent(url.split('/').pop() || 'Resume');
    } catch {
      return 'Resume';
    }
  }

  getInitials(name: string | null | undefined): string {
    if (!name) return 'NA';
    const parts = name.trim().split(' ');
    const fi = parts[0]?.[0]?.toUpperCase() || '';
    const li = parts.length > 1 ? parts[parts.length - 1][0].toUpperCase() : '';
    return fi + li;
  }

  // ---------------------------------------------------
  //                 TARGET TYPE SWITCHING
  // ---------------------------------------------------
  setTargetType(type: 'daily' | 'weekly' | 'monthly'): void {
    this.selectedTargetType = type;
    this.initChart();   // Refresh chart with new stats
  }

  getSelectedTarget(): number {
    switch (this.selectedTargetType) {
      case 'weekly': return this.weeklyTarget;
      case 'monthly': return this.monthlyTarget;
      default: return this.dailyTarget;
    }
  }

  getSelectedCompleted(): number {
    switch (this.selectedTargetType) {
      case 'weekly': return this.completedWeekly;
      case 'monthly': return this.completedMonthly;
      default: return this.completedToday;
    }
  }

  getSelectedPending(): number {
    switch (this.selectedTargetType) {
      case 'weekly': return this.weeklyPending;
      case 'monthly': return this.monthlyPending;
      default: return this.pending;
    }
  }

  private initChart(): void {
    const target = this.getSelectedTarget();
    const completed = this.getSelectedCompleted();
    const pending = this.getSelectedPending();

    this.chartOptions = {
      chart: {
        type: 'pie',
        height: 200,
        backgroundColor: 'transparent'
      },
      title: {
        text: target.toString(),   // 🎯 Dynamic Target in center
        verticalAlign: 'middle',
        floating: true,
        style: {
          fontSize: '22px',
          fontWeight: 'bold',
          color: '#111'
        }
      },
      credits: { enabled: false },

      plotOptions: {
        pie: {
          innerSize: '75%',
          dataLabels: { enabled: false },
          borderWidth: 0
        }
      },

      series: [
        {
          type: 'pie',
          data: [
            { name: 'Pending', y: pending, color: '#8C62FF' },
            { name: 'Completed', y: completed, color: '#FE964A' },
            // { name: 'Conversion', y: this.conversionRate, color: '#2DD4BF' }
          ]
        }
      ]
    };


    if (this.isBrowser) {
      Highcharts.chart('targetDonut', this.chartOptions);
    }
  }

  // ---------------------------------------------------
  //                 FORM INITIALIZATION
  // ---------------------------------------------------
  initForms(): void {
    this.candidateForm = this.fb.group({
      action: ['update'],
      id: [null],
      web_user_id: [this.webUserId, Validators.required],
      job_id: ['', Validators.required],
      job_title: ['', Validators.required],
      date: [this.today, Validators.required],
      resume: [null],
      candidate_name: ['', Validators.required],
      candidate_status: ['', Validators.required],
      mobile_number: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      disposition: [''],
      process: [''],
      total_experience: ['', Validators.required],
      relevant_experience: ['', Validators.required],
      present_organisation: ['', Validators.required],
      organisation_type: [''],
      current_location: ['', Validators.required],
      preferred_location: ['', Validators.required],
      notice_period: ['', Validators.required],
      last_ctc: ['', Validators.required],
      exp_ctc: ['', Validators.required],
      offer_in_hand: [''],
      edu_qualification: ['', Validators.required],
      recruiter_name: [this.recruiterName, Validators.required],
      email_status: [''],
      dv_by: [''],
      acknowledgement: ['', Validators.required],
      interview_date: [''],
      interview_stages: [''],
      recruiter_score: [null, [Validators.min(0), Validators.max(100)]],
      feedback: [''],
      job_description: ['']
    });
  }

  loadJobList(): void {
    if (!this.webUserId) return;

    const payload = new FormData();
    payload.append('action', 'get_jobs');
    payload.append('web_user_id', String(this.webUserId));

    this.candidateService.saveCandidate(payload).subscribe((res: any) => {
      if (res.status === 'success') {
        this.jobList = res.jobs || [];
      }
    });
  }

  loadCandidateStatusOptions(): void {
    if (!this.webUserId || this.candidateStatusOptions.length > 0) return;

    const formData = new FormData();
    formData.append('action', 'read');
    formData.append('web_user_id', this.webUserId.toString());

    this.candidateService.saveCandidate(formData).subscribe({
      next: (res: any) => {
        this.candidateStatusOptions = res.candidate_status || [];
      }
    });
  }

  onJobChange(event: any): void {
    const selectedJobId = event.target.value;
    const job = this.jobList.find(j => j.job_id == selectedJobId);

    if (job) {
      this.candidateForm.patchValue({
        job_id: job.job_id,
        job_title: job.job_title
      });
      this.interviewStages = job.rounds || [];
      this.candidateForm.patchValue({
        interview_stages: ''
      });
    } else {
      this.candidateForm.patchValue({
        job_id: '',
        job_title: '',
        interview_stages: ''
      });
      this.interviewStages = [];
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.resumeFile = input.files[0];
      this.resumeFileName = this.resumeFile.name;
    }
  }

  // ---------------------------------------------------
  //                 EDIT & DELETE CANDIDATE
  // ---------------------------------------------------
  openEditCandidate(candidate: any): void {
    const candidateId = candidate?.id || candidate?.candidate_id;
    if (!candidateId) {
      this.toastr.error(this.recruiterMessages.edit_error || 'Unable to edit candidate without an identifier.');
      return;
    }

    this.selectedCandidateId = candidateId;
    this.selectedCandidate = { ...candidate, id: candidateId };
    this.resumeFile = null;
    this.resumeFileName = '';

    const candidateData = { ...candidate, id: candidateId };
    delete candidateData.name;

    // Load job list if not already loaded
    if (this.jobList.length === 0) {
      this.loadJobList();
    }

    // Set interview stages if job is selected
    if (candidate.job_id) {
      const job = this.jobList.find(j => j.job_id == candidate.job_id);
      if (job) {
        this.interviewStages = job.rounds || [];
      }
    }

    this.candidateForm.patchValue({
      ...candidateData,
      action: 'update',
      id: candidateId,
      date: candidate.date ? candidate.date.split('T')[0] : this.today,
      interview_date: candidate.interview_date ? candidate.interview_date.split('T')[0] : '',
      job_description: candidate.job_description || '',
      recruiter_name: candidate.recruiter_name || this.recruiterName,
      job_id: candidate.job_id,
      job_title: candidate.job_title,
      candidate_status: candidate.candidate_status,
      interview_stages: candidate.interview_stages,
      recruiter_score: candidate.recruiter_score || null
    });

    this.showUpdateModal = true;
  }

  submitCandidateForm(): void {
    if (this.candidateForm.invalid) {
      this.toastr.warning(this.recruiterMessages.validation_warning || "Please fill in all required fields (*).");
      this.candidateForm.markAllAsTouched();
      return;
    }

    const submissionValue = { ...this.candidateForm.value };
    const formData = this.prepareFormData(submissionValue);
    formData.append('job_id', submissionValue.job_id || '');
    formData.append('job_title', submissionValue.job_title || '');

    this.candidateService.saveCandidate(formData).subscribe({
      next: res => {
        this.toastr.success(res.message || this.recruiterMessages.update_success || 'Candidate updated successfully');
        this.loadDashboardData();
        this.closeEditModal();
      },
      error: err => {
        let errorMsg = err.error?.message || this.recruiterMessages.update_failure || 'Failed to update candidate.';
        if (err.error?.errors) {
          errorMsg = Object.values(err.error.errors).flat().join('\n');
        }
        this.toastr.error(errorMsg);
      }
    });
  }

  prepareFormData(formValue: any): FormData {
    const formData = new FormData();
    for (const key in formValue) {
      if (key === 'resume') {
        continue;
      }
      const value = formValue[key];
      if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    }
    if (this.resumeFile) {
      formData.append('resume', this.resumeFile, this.resumeFile.name);
    }
    return formData;
  }

  closeEditModal(): void {
    this.showUpdateModal = false;
    this.selectedCandidate = null;
    this.selectedCandidateId = null;
    this.resumeFile = null;
    this.resumeFileName = '';
    this.candidateForm.reset();
  }

  // ---------------------------------------------------
  //                 STAGE CHANGE HANDLER
  // ---------------------------------------------------
  onStageChange(candidate: any, event: any): void {
    const newStage = event.target.value;
    const candidateId = candidate?.id || candidate?.candidate_id;

    if (!candidateId) {
      this.toastr.error(this.recruiterMessages.stage_update_error || 'Unable to update stage without candidate identifier.');
      return;
    }

    // Store the previous stage in case we need to revert
    const previousStage = candidate.interview_stages;

    // Update the candidate object immediately for UI responsiveness
    candidate.interview_stages = newStage;

    // If edit modal is open for this candidate, update the form as well
    if (this.showUpdateModal && this.selectedCandidateId === candidateId) {
      this.candidateForm.patchValue({
        interview_stages: newStage
      });
      this.selectedCandidate.interview_stages = newStage;
    }

    // Prepare form data for API call - send all candidate data to ensure proper update
    const formData = new FormData();
    formData.append('action', 'update');
    formData.append('id', String(candidateId));
    formData.append('web_user_id', String(this.webUserId || ''));

    // Include all candidate fields to ensure complete update
    if (candidate.candidate_name) formData.append('candidate_name', candidate.candidate_name);
    if (candidate.date) formData.append('date', candidate.date);
    if (candidate.job_id) formData.append('job_id', String(candidate.job_id));
    if (candidate.job_title) formData.append('job_title', candidate.job_title);
    if (candidate.mobile_number) formData.append('mobile_number', candidate.mobile_number);
    if (candidate.email) formData.append('email', candidate.email);
    if (candidate.total_experience) formData.append('total_experience', candidate.total_experience);
    if (candidate.relevant_experience) formData.append('relevant_experience', candidate.relevant_experience);
    if (candidate.present_organisation) formData.append('present_organisation', candidate.present_organisation);
    if (candidate.organisation_type) formData.append('organisation_type', candidate.organisation_type);
    if (candidate.current_location) formData.append('current_location', candidate.current_location);
    if (candidate.preferred_location) formData.append('preferred_location', candidate.preferred_location);
    if (candidate.notice_period) formData.append('notice_period', candidate.notice_period);
    if (candidate.last_ctc) formData.append('last_ctc', candidate.last_ctc);
    if (candidate.exp_ctc) formData.append('exp_ctc', candidate.exp_ctc);
    if (candidate.offer_in_hand) formData.append('offer_in_hand', candidate.offer_in_hand);
    if (candidate.edu_qualification) formData.append('edu_qualification', candidate.edu_qualification);
    if (candidate.recruiter_name) formData.append('recruiter_name', candidate.recruiter_name);
    if (candidate.disposition) formData.append('disposition', candidate.disposition);
    if (candidate.process) formData.append('process', candidate.process);
    if (candidate.email_status) formData.append('email_status', candidate.email_status);
    if (candidate.dv_by) formData.append('dv_by', candidate.dv_by);
    if (candidate.acknowledgement) formData.append('acknowledgement', candidate.acknowledgement);
    if (candidate.interview_date) formData.append('interview_date', candidate.interview_date);
    if (candidate.candidate_status) formData.append('candidate_status', candidate.candidate_status);
    if (candidate.feedback) formData.append('feedback', candidate.feedback);

    // Add the updated stage
    formData.append('interview_stages', newStage);

    // Make API call to update the stage
    this.candidateService.saveCandidate(formData).subscribe({
      next: () => {
        this.toastr.success(this.recruiterMessages.stage_update_success || 'Stage updated successfully');
        // Reload dashboard data to ensure consistency
        this.loadDashboardData();
      },
      error: () => {
        // Revert the change on error
        candidate.interview_stages = previousStage;
        if (this.showUpdateModal && this.selectedCandidateId === candidateId) {
          this.candidateForm.patchValue({
            interview_stages: previousStage
          });
          this.selectedCandidate.interview_stages = previousStage;
        }
        this.toastr.error(this.recruiterMessages.stage_update_failure || 'Failed to update stage');
      }
    });
  }

  deleteCandidate(candidate: any): void {
    const candidateId = candidate?.id || candidate?.candidate_id;
    if (!candidateId) {
      this.toastr.error(this.recruiterMessages.delete_error || 'Unable to delete candidate without an identifier.');
      return;
    }

    this.candidateToDelete = candidate;
    this.showDeleteCandidatePopup = true;
  }

  confirmDeleteCandidate(): void {
    if (!this.candidateToDelete) return;

    const candidateId = this.candidateToDelete.id || this.candidateToDelete.candidate_id;
    const formData = new FormData();
    formData.append('action', 'delete');
    formData.append('id', String(candidateId));
    formData.append('web_user_id', String(this.webUserId || ''));

    this.candidateService.saveCandidate(formData).subscribe({
      next: () => {
        this.toastr.success(this.recruiterMessages.delete_success || 'Candidate deleted successfully');
        this.loadDashboardData(); // Reload the dashboard data
        this.cancelDeleteCandidate();
      },
      error: () => {
        this.toastr.error(this.recruiterMessages.delete_failure || 'Failed to delete candidate');
        this.cancelDeleteCandidate();
      }
    });
  }

  cancelDeleteCandidate(): void {
    this.showDeleteCandidatePopup = false;
    this.candidateToDelete = null;
  }

  //calendar
  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' };
    return date.toLocaleDateString('en-US', options);
  }

  // Random color generator for the event bar
  randomColor(): string {
    const colors = ["#db10ab", "#17d1f2", "#fb8011", "#0caf60", "#7C3AED"];
    return colors[Math.floor(Math.random() * colors.length)];
  }

}
