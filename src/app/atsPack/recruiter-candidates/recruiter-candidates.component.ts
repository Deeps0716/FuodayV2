import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CandidatesService } from '../../servicesFiles/atspack/candidates.service';
import { EmailTemplateService } from '../../servicesFiles/atspack/email-template.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

interface EmailBatch {
  candidateId: string;
  candidateNumericId: number; // Actual candidate ID from database
  candidateName: string;
  candidateEmail: string;
  jobId: string | number;
  jobTitle: string;
  availableRounds: string[]; // Interview rounds for this job
  selectedInterviewStage: string; // Selected round/stage for this email
  templateType: 'Interview' | 'Test' | 'Rejection';
  subject: string;
  body: string;
}

@Component({
  selector: 'app-recruiter-candidates',
  standalone: false,
  templateUrl: './recruiter-candidates.component.html',
  styleUrls: ['./recruiter-candidates.component.scss']
})
export class RecruiterCandidatesComponent implements OnInit {

  selectedFilter: string = 'all';
  tableTitle: string = 'Total Applied';
  totalAppliedCount: number = 0;
  shortlistedCount: number = 0;
  holdedCount: number = 0;
  rejectedCount: number = 0;
  draftCount: number = 0;

  // User & System
  isBrowser: boolean;
  webUserId!: number;
  recruiterName: string = '';
  today: string = '';
  jobList: any[] = [];
  selectedJob: any = null;
  interviewStages: string[] = [];

  // Email workflow
  adminUserId!: number;
  showEmailModal = false;
  emailBatches: EmailBatch[] = [];
  batchEditIndex: number | null = null;
  emailTemplatesByType: any = {};
  availableTemplateTypes: string[] = ['Interview', 'Test', 'Rejection'];
  showTemplatesDropdown = false;
  emailSubject: string = '';
  emailBody: string = '';
  currentEmailTab: 'Interview' | 'Test' | 'Rejection' = 'Interview';
  selectedCandidatesSet: Set<string> = new Set();
  candidateSelectionMap: { [key: string]: boolean } = {};
  pendingEmailBatches = 0;

  // Data
  candidates: any[] = [];
  selectedCandidate: any;
  selectedCandidateId: number | null = null;
  searchQuery: string = '';
  filteredCandidatesForDisplay: any[] = [];

  // Pagination
  currentPage = 1;
  itemsPerPage = 5;

  // Modals
  showAddCandidateModal = false;
  showFilterModal = false;
  showUpdateModal = false;
  showViewModal = false;
  showFitcheckModal = false;
  showResumeModal = false;
  showJobDescPopup = false;
  showCandidateListModal = false;
  candidateListModalTitle = '';

  // Forms
  filterForm!: FormGroup;
  candidateForm!: FormGroup;
  fitCheckForm!: FormGroup;

  // File Handling
  resumeFile: File | null = null;
  resumeFileName = '';
  selectedFile: File | null = null;
  selectedFileName = '';

  // AI Fit Check
  jobDescription = '';
  resumeShortList: any = null;
  result: any;
  errorMessage: string | null = null;
  loading = false;
  draft_candidates: any[] = [];
  draft_count: number = 0;
  candidateStatusOptions: string[] = [];
  // Page Data
  filterOptions = {
    candidate_names: [],
    emails: [],
    dispositions: [],
    recruiter_names: []
  };

  counts = {
    applied: 0,
    shortlisted: 0,
    holded: 0,
    rejected: 0
  };

  filteredCandidates: any[] = [];
  isDraftListView = false;

  // DYNAMIC FILTER PROPERTIES
  activeFilterFields: string[] = [];
  dynamicColumns: string[] = [];

  columnDisplayNames: { [key: string]: string } = {
    'last_ctc': 'Last CTC',
    'exp_ctc': 'Expected CTC',
    'total_experience': 'Total Exp',
    'relevant_experience': 'Relevant Exp',
    'notice_period': 'Notice Period',
    'present_organisation': 'Organisation',
    'edu_qualification': 'Education',
    'disposition': 'Disposition',
    'recruiter_name': 'Recruiter',
    'email_status': 'Email Status',
    'interview_date': 'Interview Date',
    'interview_stages': 'Interview Stages',
    'organisation_type': 'Organisation Type',
    'preferred_location': 'Preferred Location',
    'offer_in_hand': 'Offer in Hand',
    'dv_by': 'DV By',
    'acknowledgement': 'Acknowledgement',
    'process': 'Process',
    'feedback': 'Feedback'
  };
  recruiterCandidateMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private candidateService: CandidatesService,
    private http: HttpClient,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private emailTemplateService: EmailTemplateService,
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

  ngOnInit(): void {
    if (!this.isBrowser) return;

    this.globalMessageService.messages$.subscribe(messages => {
      this.recruiterCandidateMessages = messages.recruiter_candidates || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.webUserId = user.employee_details?.web_user_id || user.id;
      this.adminUserId = user.admin_user_id || user.admin_id || user.id;
      this.recruiterName = user.name ||
        user.employee_details?.name ||
        user.first_name ||
        user.full_name ||
        '';
    }

    this.initForms();
    this.loadSavedColumnPreferences(); // Load saved columns
    this.candidateStatusOptions = ['on interview', 'selected', 'rejected', 'holded'];
    this.loadCandidates();
    this.loadJobListForCandidates();
    this.loadEmailTemplates();
  }

  loadJobListForCandidates() {
    const payload = new FormData();
    payload.append('action', 'get_jobs');
    payload.append('web_user_id', String(this.webUserId));

    this.candidateService.saveCandidate(payload).subscribe((res: any) => {
      if (res.status === 'success') {
        this.jobList = res.jobs;
      }
    });
  }

  initForms(): void {
    // Filter form - ONLY for OPTIONAL columns (NOT the default 7)
    this.filterForm = this.fb.group({
      web_user_id: [this.webUserId],

      // OPTIONAL columns only
      last_ctc_check: [false],
      exp_ctc_check: [false],
      total_experience_check: [false],
      relevant_experience_check: [false],
      notice_period_check: [false],
      present_organisation_check: [false],
      edu_qualification_check: [false],
      disposition_check: [false],
      recruiter_name_check: [false],
      email_status_check: [false],
      interview_date_check: [false],
      interview_stages_check: [false],
      offer_in_hand_check: [false],
      dv_by_check: [false],
      organisation_type_check: [false],
      preferred_location_check: [false],
      acknowledgement_check: [false],
      process_check: [false],
      feedback_check: [false]
    });

    // Candidate form for Add and Edit
    this.candidateForm = this.fb.group({
      action: ['create'],
      id: [null],
      web_user_id: [this.webUserId, Validators.required],
      job_id: ['', Validators.required],  // This will store the 2-digit job_id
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
      job_description: [''],
      draft_status: [''],
    });

    // Fit Check form
    this.fitCheckForm = this.fb.group({
      candidate_id: ['', Validators.required],
      job_description: ['', Validators.required],
    });
  }

  // Add this method to search candidates
  searchCandidates(): void {
    const query = this.searchQuery.trim().toLowerCase();

    if (!query) {
      this.filteredCandidatesForDisplay = [...this.candidates];
      this.currentPage = 1;
      return;
    }

    this.filteredCandidatesForDisplay = this.candidates.filter(candidate => {
      // Search across all searchable fields
      return (
        candidate.candidate_name?.toLowerCase().includes(query) ||
        candidate.email?.toLowerCase().includes(query) ||
        candidate.mobile_number?.toLowerCase().includes(query) ||
        candidate.job_title?.toLowerCase().includes(query) ||
        candidate.disposition?.toLowerCase().includes(query) ||
        candidate.present_organisation?.toLowerCase().includes(query) ||
        candidate.current_location?.toLowerCase().includes(query) ||
        candidate.preferred_location?.toLowerCase().includes(query) ||
        candidate.edu_qualification?.toLowerCase().includes(query) ||
        candidate.job_id?.toString().includes(query) ||
        candidate.id?.toString().includes(query) ||
        candidate.process?.toLowerCase().includes(query) ||
        candidate.interview_stages?.toLowerCase().includes(query) ||
        candidate.email_status?.toLowerCase().includes(query) ||
        candidate.recruiter_name?.toLowerCase().includes(query) ||
        candidate.organisation_type?.toLowerCase().includes(query)
      );
    });

    this.currentPage = 1; // Reset to first page after search
  }

  onJobChange(event: any) {
    const selectedJobId = event.target.value;

    const job = this.jobList.find(j => j.job_id == selectedJobId);

    if (job) {
      this.selectedJob = job;

      // Set job title
      this.candidateForm.patchValue({
        job_id: job.job_id,
        job_title: job.job_title
      });

      // Load interview stages (rounds)
      this.interviewStages = job.rounds || [];

      // Clear the previous selection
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


  // NEW: Load saved column preferences from localStorage
  loadSavedColumnPreferences(): void {
    if (!this.isBrowser) return;

    const savedColumns = localStorage.getItem('candidateColumnPreferences');

    if (savedColumns) {
      try {
        const columnPrefs = JSON.parse(savedColumns);

        // Set form values from saved preferences
        Object.keys(columnPrefs).forEach(key => {
          const control = this.filterForm.get(key);
          if (control) {
            control.setValue(columnPrefs[key]);
          }
        });

        // Update active columns
        this.updateDynamicColumns();
      } catch (e) {
        console.error('Error loading column preferences:', e);
      }
    }
  }

  // NEW: Save column preferences to localStorage
  saveColumnPreferences(): void {
    if (!this.isBrowser) return;

    const columnPrefs: any = {};

    const optionalCheckboxes = [
      'last_ctc', 'exp_ctc', 'total_experience', 'relevant_experience',
      'notice_period', 'present_organisation', 'edu_qualification', 'disposition',
      'recruiter_name', 'email_status', 'interview_date', 'interview_stages',
      'offer_in_hand', 'dv_by', 'organisation_type', 'preferred_location',
      'acknowledgement', 'process', 'feedback'
    ];

    optionalCheckboxes.forEach(field => {
      const checkboxName = `${field}_check`;
      columnPrefs[checkboxName] = this.filterForm.get(checkboxName)?.value || false;
    });

    localStorage.setItem('candidateColumnPreferences', JSON.stringify(columnPrefs));
  }

  // Toggle column visibility
  toggleColumn(fieldName: string): void {
    // Angular forms handle the checkbox automatically
    // We just need to update the display
    setTimeout(() => {
      this.updateDynamicColumns();
    }, 0);
  }

  // Remove column from display
  removeFilter(fieldName: string): void {
    const checkboxName = `${fieldName}_check`;
    this.filterForm.get(checkboxName)?.setValue(false);

    this.activeFilterFields = this.activeFilterFields.filter(f => f !== fieldName);
    this.updateDynamicColumns();
    this.saveColumnPreferences(); // Save after removing
  }

  // Close filter modal
  closeFilterModal(): void {
    this.showFilterModal = false;
  }

  // UPDATED: Update dynamic columns based on checked checkboxes
  updateDynamicColumns(): void {
    this.activeFilterFields = [];

    // Only include OPTIONAL columns - NOT the default ones
    const optionalCheckboxes = [
      'last_ctc', 'exp_ctc', 'total_experience', 'relevant_experience',
      'notice_period', 'present_organisation', 'edu_qualification', 'disposition',
      'recruiter_name', 'email_status', 'interview_date', 'interview_stages',
      'offer_in_hand', 'dv_by', 'organisation_type', 'preferred_location',
      'acknowledgement', 'process', 'feedback'
    ];

    optionalCheckboxes.forEach(field => {
      if (this.filterForm.get(`${field}_check`)?.value) {
        this.activeFilterFields.push(field);
      }
    });

    this.dynamicColumns = [...this.activeFilterFields];
  }

  // UPDATED: Apply filters and SAVE preferences
  applyFilters(): void {
    this.updateDynamicColumns();
    this.saveColumnPreferences(); // Save to localStorage
    this.showFilterModal = false;
    this.toastr.success(this.recruiterCandidateMessages.column_prefs_saved || 'Column preferences saved!');
  }

  // UPDATED: Reset all filters
  resetFilters(): void {
    this.filterForm.patchValue({
      web_user_id: this.webUserId,
      last_ctc_check: false,
      exp_ctc_check: false,
      total_experience_check: false,
      relevant_experience_check: false,
      notice_period_check: false,
      present_organisation_check: false,
      edu_qualification_check: false,
      disposition_check: false,
      recruiter_name_check: false,
      email_status_check: false,
      interview_date_check: false,
      interview_stages_check: false,
      offer_in_hand_check: false,
      dv_by_check: false,
      organisation_type_check: false,
      preferred_location_check: false,
      acknowledgement_check: false,
      process_check: false,
      feedback_check: false
    });

    this.updateDynamicColumns();
    this.saveColumnPreferences(); // Save reset state
    this.showFilterModal = false;
    this.toastr.info(this.recruiterCandidateMessages.column_prefs_reset || 'Columns reset to default');
  }

  // Load all candidates
  loadCandidates(): void {
    const formData = new FormData();
    formData.append('action', 'read');
    formData.append('web_user_id', this.webUserId.toString());

    this.candidateService.saveCandidate(formData).subscribe({
      next: (res: any) => {
        this.candidates = res.candidates || [];
        this.draft_candidates = res.draft_candidates || [];
        this.draft_count = res.draft_count || 0;
        this.selectedCandidatesSet.clear();
        this.candidateSelectionMap = {};

        this.filteredCandidatesForDisplay = [...this.candidates];
        this.applyCardFilter();
        if (this.isDraftListView) {
          this.filteredCandidates = this.draft_candidates;
        }
        this.counts = res.counts || {};
        this.filterOptions = res.filter_options || {};

        // ⬇️ Save dropdown values here
        this.candidateStatusOptions = res.candidate_status || [];
        this.totalAppliedCount = this.candidates.length;
        this.shortlistedCount = this.candidates.filter(c => c.candidate_status === 'selected').length;
        this.holdedCount = this.candidates.filter(c => c.candidate_status === 'holded').length;
        this.rejectedCount = this.candidates.filter(c => c.candidate_status === 'rejected').length;
        this.draftCount = res.data.draft_count;

      }
    });
  }




  // Add real-time search as user types
  onSearchInputChange(): void {
    this.searchCandidates();
  }

  // Clear search
  clearSearch(): void {
    this.searchQuery = '';
    this.filteredCandidatesForDisplay = [...this.candidates];
    this.currentPage = 1;
  }
  submitCandidateForm(): void {
    if (this.candidateForm.invalid) {
      this.toastr.warning(this.recruiterCandidateMessages.validation_warning || "Please fill in all required fields (*).");
      this.candidateForm.markAllAsTouched();
      return;
    }

    const submissionValue = { ...this.candidateForm.value };

    if (submissionValue.draft_status === 'added_to_draft') {
      submissionValue.draft_status = '';
      submissionValue.candidate_status = submissionValue.candidate_status || 'on interview';
    }

    const formData = this.prepareFormData(submissionValue);
    formData.append('job_id', submissionValue.job_id || '');
    formData.append('job_title', submissionValue.job_title || '');

    this.candidateService.saveCandidate(formData).subscribe({
      next: res => {
        this.toastr.success(res.message || this.recruiterCandidateMessages.save_success || 'Candidate saved successfully');
        this.loadCandidates();
        this.closeAllModals();
      },
      error: err => {
        let errorMsg = err.error?.message || this.recruiterCandidateMessages.save_failure || 'Failed to save candidate.';
        if (err.error?.errors) {
          errorMsg = Object.values(err.error.errors).flat().join('\n');
        }
        this.toastr.error(errorMsg);
      }
    });
  }

  prepareFormData(formValue: any, includeEmptyFields: boolean = true): FormData {
    const formData = new FormData();
    for (const key in formValue) {
      if (key === 'resume') {
        continue;
      }

      const value = formValue[key];

      if (value === null || value === undefined) {
        continue;
      }

      if (!includeEmptyFields && value === '') {
        continue;
      }

      formData.append(key, value);
    }
    if (this.resumeFile) {
      formData.append('resume', this.resumeFile, this.resumeFile.name);
    }
    return formData;
  }

  openAddCandidateModal(): void {
    this.candidateForm.reset();
    this.candidateForm.patchValue({
      action: 'create',
      date: this.today,
      web_user_id: this.webUserId,
      recruiter_name: this.recruiterName
    });
    this.resumeFile = null;
    this.resumeFileName = '';
    this.showAddCandidateModal = true;
  }

  openEditPopup(candidate: any): void {
    this.showCandidateListModal = false;

    const candidateId = candidate?.id || candidate?.candidate_id || candidate?.draft_id;
    if (!candidateId) {
      this.toastr.error(this.recruiterCandidateMessages.edit_error || 'Unable to edit candidate without an identifier.');
      return;
    }

    this.selectedCandidateId = candidateId;
    this.selectedCandidate = { ...candidate, id: candidateId };
    this.resumeFile = null;
    this.resumeFileName = '';

    const candidateData = { ...candidate, id: candidateId };
    delete candidateData.name;

    this.candidateForm.patchValue({
      ...candidateData,
      action: 'update',
      id: candidateId,
      date: candidate.date ? candidate.date.split('T')[0] : '',
      interview_date: candidate.interview_date ? candidate.interview_date.split('T')[0] : '',
      job_description: candidate.job_description || '',
      recruiter_name: candidate.recruiter_name || this.recruiterName,
      job_id: candidate.job_id,      // 2-digit job_id
      job_title: candidate.job_title,
      candidate_status: candidate.candidate_status ? candidate.candidate_status.toLowerCase() : '',
      interview_stages: candidate.interview_stages,   // ✓ FIXED
      recruiter_score: candidate.recruiter_score || null,
    });

    this.showUpdateModal = true;
  }

  openViewModal(candidate: any): void {
    this.selectedCandidate = candidate;
    this.showViewModal = true;
  }

  // openFitcheckModal(candidate: any): void {
  //   this.showFitcheckModal = true;
  //   this.selectedCandidateId = candidate.id;
  //   this.selectedCandidate = candidate;
  //   this.result = null;
  //   this.errorMessage = null;
  //   this.loading = false;
  //   this.fitCheckForm.patchValue({
  //     candidate_id: candidate.id || '',
  //     job_description: ''
  //   });
  // }

  openResumeModal(): void {
    this.showResumeModal = true;
    this.selectedFileName = '';
    this.jobDescription = '';
  }

  openCandidateListModal(status: 'applied' | 'shortlisted' | 'holded' | 'rejected' | 'draft'): void {
    this.isDraftListView = status === 'draft';

    if (this.isDraftListView) {
      this.candidateListModalTitle = 'Draft Candidates';
      this.filteredCandidates = this.draft_candidates;
      this.showCandidateListModal = true;
      return;
    }

    this.isDraftListView = false;

    let filterDisposition = '';

    switch (status) {
      case 'applied':
        this.candidateListModalTitle = 'Total Applied Candidates';
        this.filteredCandidates = this.candidates;
        break;

      case 'shortlisted':
        filterDisposition = 'Shortlisted';
        this.candidateListModalTitle = 'Shortlisted Candidates';
        break;

      case 'holded':
        filterDisposition = 'Hold';
        this.candidateListModalTitle = 'Holded Candidates';
        break;

      case 'rejected':
        filterDisposition = 'Rejected';
        this.candidateListModalTitle = 'Rejected Candidates';
        break;
    }

    if (status !== 'applied') {
      this.filteredCandidates = this.candidates.filter(c => c.disposition === filterDisposition);
    }

    this.showCandidateListModal = true;
    this.currentPage = 1;
  }

  saveAsDraft(): void {
    const rawValue = this.candidateForm.getRawValue();

    const formData = this.prepareFormData({
      ...rawValue,
      draft_status: 'added_to_draft',
      action: 'create'
    }, false);

    this.candidateService.saveCandidate(formData).subscribe({
      next: res => {
        this.toastr.success(this.recruiterCandidateMessages.draft_save_success || "Candidate added to draft");
        this.loadCandidates();
        this.closeAllModals();
      },
      error: err => {
        this.toastr.error(this.recruiterCandidateMessages.draft_save_failure || "Failed to save draft");
      }
    });
  }

  deleteDraftCandidate(candidate: any): void {
    const candidateId = candidate?.id || candidate?.candidate_id || candidate?.draft_id;
    if (!candidateId) {
      this.toastr.error(this.recruiterCandidateMessages.draft_delete_error || 'Unable to delete draft without an identifier.');
      return;
    }

    if (this.isBrowser && !confirm('Delete this draft candidate?')) {
      return;
    }

    const formData = new FormData();
    formData.append('action', 'delete');
    formData.append('id', String(candidateId));
    formData.append('web_user_id', String(this.webUserId || ''));

    this.candidateService.saveCandidate(formData).subscribe({
      next: () => {
        this.toastr.success(this.recruiterCandidateMessages.draft_delete_success || 'Draft deleted successfully');
        this.loadCandidates();
      },
      error: () => {
        this.toastr.error(this.recruiterCandidateMessages.draft_delete_failure || 'Failed to delete draft');
      }
    });
  }


  closeAllModals(): void {
    if (this.showEmailModal) {
      this.closeEmailModal();
    }
    this.showAddCandidateModal = false;
    this.showUpdateModal = false;
    this.showViewModal = false;
    this.showFitcheckModal = false;
    this.showResumeModal = false;
    this.showJobDescPopup = false;
    this.showCandidateListModal = false;
    this.isDraftListView = false;
    this.selectedCandidate = null;
    this.selectedCandidateId = null;
    this.resumeFile = null;
    this.resumeFileName = '';
    this.selectedFile = null;
    this.selectedFileName = '';
    this.candidateForm.reset();
    this.fitCheckForm.reset();
    this.result = null;
    this.errorMessage = null;
    this.loading = false;
    this.jobDescription = '';
    this.resumeShortList = null;
    this.currentPage = 1;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.resumeFile = input.files[0];
      this.resumeFileName = this.resumeFile.name;
    }
  }

  onResumeFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      this.selectedFileName = this.selectedFile.name;
    }
  }

  submitResume(): void {
    if (!this.selectedFile || !this.jobDescription.trim()) {
      this.toastr.warning(this.recruiterCandidateMessages.resume_upload_warning || "Please upload a resume and enter a job description.");
      return;
    }
    const formData = new FormData();
    formData.append('resume', this.selectedFile);
    formData.append('job_description', this.jobDescription);
    this.http.post<any>('https://ai.fuoday.com/api/fit-check', formData).subscribe({
      next: res => {
        this.resumeShortList = res;
        this.showJobDescPopup = true;
      },
      error: err => {
        console.error(err);
        this.toastr.error(this.recruiterCandidateMessages.resume_check_failure || "Failed to submit resume. Please try again.");
      }
    });
  }

  onSubmitFitCheck(): void {
    if (this.fitCheckForm.invalid) return;
    this.loading = true;
    this.result = null;
    this.errorMessage = null;
    const { candidate_id, job_description } = this.fitCheckForm.value;
    this.candidateService.resumeFitCheck(candidate_id, job_description).subscribe({
      next: (res: any) => {
        this.result = res.data;
        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err?.error?.error || 'Something went wrong';
        this.loading = false;
      },
    });
  }

  objectKeys(obj: any): string[] {
    return obj ? Object.keys(obj) : [];
  }

  isArray(value: any): boolean {
    return Array.isArray(value);
  }

  getDispositionClass(disposition: string): string {
    const classes = 'disposition-badge ';
    switch (disposition?.toLowerCase()) {
      case 'shortlisted':
        return classes + 'badge-success';
      case 'hold':
        return classes + 'badge-warning';
      case 'rejected':
        return classes + 'badge-danger';
      case 'applied':
        return classes + 'badge-info';
      default:
        return classes + 'badge-secondary';
    }
  }

  // ---------------------------------------------------
  //                 EMAIL WORKFLOW
  // ---------------------------------------------------
  getCandidateKey(candidate: any): string {
    if (!candidate) {
      return '';
    }
    if (!candidate.__selectionKey) {
      candidate.__selectionKey =
        candidate.id ??
        candidate.candidate_id ??
        candidate.draft_id ??
        candidate.email ??
        candidate.mobile_number ??
        `${candidate.candidate_name || 'candidate'}-${Date.now()}-${Math.random()}`;
    }
    return String(candidate.__selectionKey);
  }

  get selectedCandidatesCount(): number {
    return this.selectedCandidatesSet.size;
  }

  get isAllFilteredSelected(): boolean {
    if (!this.filteredCandidatesForDisplay.length) {
      return false;
    }
    return this.filteredCandidatesForDisplay.every(candidate =>
      this.selectedCandidatesSet.has(this.getCandidateKey(candidate))
    );
  }

  toggleCandidateSelection(candidate: any): void {
    const key = this.getCandidateKey(candidate);
    if (this.selectedCandidatesSet.has(key)) {
      this.selectedCandidatesSet.delete(key);
      this.candidateSelectionMap[key] = false;
    } else {
      this.selectedCandidatesSet.add(key);
      this.candidateSelectionMap[key] = true;
    }
  }

  toggleSelectAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.filteredCandidatesForDisplay.forEach(candidate => {
      const key = this.getCandidateKey(candidate);
      if (checked) {
        this.selectedCandidatesSet.add(key);
      } else {
        this.selectedCandidatesSet.delete(key);
      }
      this.candidateSelectionMap[key] = checked;
    });
  }

  loadEmailTemplates(): void {
    if (!this.adminUserId) {
      return;
    }

    this.emailTemplateService.getEmailTemplates(this.adminUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success' && response.data?.grouped) {
          this.emailTemplatesByType = response.data.grouped;
          const keys = Object.keys(this.emailTemplatesByType);
          if (keys.length) {
            this.availableTemplateTypes = keys as ('Interview' | 'Test' | 'Rejection')[];
            this.currentEmailTab = this.availableTemplateTypes[0] as 'Interview' | 'Test' | 'Rejection';
          }
        }
      },
      error: () => {
        this.toastr.error(this.recruiterCandidateMessages.template_load_failure || 'Failed to load email templates');
      }
    });
  }

  openEmailModal(): void {
    if (this.selectedCandidatesSet.size === 0) {
      this.toastr.warning(this.recruiterCandidateMessages.candidate_select_warning || 'Please select at least one candidate');
      return;
    }
    this.initializeEmailBatches();
    if (this.emailBatches.length === 0) {
      this.toastr.warning('Selected candidates do not have valid email addresses');
      return;
    }
    this.batchEditIndex = 0;
    this.emailSubject = '';
    this.emailBody = '';
    this.showTemplatesDropdown = false;
    this.showEmailModal = true;
  }

  closeEmailModal(): void {
    this.showEmailModal = false;
    this.emailBatches = [];
    this.batchEditIndex = null;
    this.emailSubject = '';
    this.emailBody = '';
    this.showTemplatesDropdown = false;
    this.currentEmailTab = 'Interview';
    this.pendingEmailBatches = 0;
  }

  initializeEmailBatches(): void {
    this.emailBatches = [];
    this.candidates.forEach(candidate => {
      const key = this.getCandidateKey(candidate);
      if (this.selectedCandidatesSet.has(key) && candidate.email) {
        // Find job info for this candidate
        const jobId = candidate.job_id;
        const job = this.jobList.find(j => j.job_id == jobId);
        const rounds = job?.rounds || [];

        this.emailBatches.push({
          candidateId: key,
          candidateNumericId: candidate.id || candidate.candidate_id || 0,
          candidateName: candidate.candidate_name || candidate.name || 'Candidate',
          candidateEmail: candidate.email,
          jobId: jobId || '',
          jobTitle: candidate.job_title || job?.job_title || '',
          availableRounds: rounds,
          selectedInterviewStage: '', // Will be selected by user
          templateType: 'Interview',
          subject: '',
          body: ''
        });
      }
    });
    this.batchEditIndex = this.emailBatches.length ? 0 : null;
    if (this.batchEditIndex !== null) {
      this.editBatch(this.batchEditIndex);
    } else {
      this.emailSubject = '';
      this.emailBody = '';
    }
  }

  editBatch(index: number): void {
    this.batchEditIndex = index;
    const batch = this.emailBatches[index];
    this.currentEmailTab = batch.templateType;
    this.emailSubject = batch.subject;
    this.emailBody = batch.body;
  }

  saveBatch(): void {
    if (this.batchEditIndex === null) {
      return;
    }
    const batch = this.emailBatches[this.batchEditIndex];
    batch.templateType = this.currentEmailTab;
    batch.subject = this.emailSubject;
    batch.body = this.emailBody;
    // Interview stage is already bound via ngModel, no need to set it here
    this.batchEditIndex = null;
    this.emailSubject = '';
    this.emailBody = '';
  }

  onInterviewStageChange(): void {
    // Interview stage is already updated via ngModel binding
    // This method can be used for additional logic if needed
  }

  cancelBatchEdit(): void {
    this.batchEditIndex = null;
    this.emailSubject = '';
    this.emailBody = '';
  }

  nextBatchEdit(): void {
    if (this.batchEditIndex === null) {
      return;
    }
    if (this.batchEditIndex < this.emailBatches.length - 1) {
      this.saveBatch();
      this.editBatch(this.batchEditIndex + 1);
    }
  }

  changeEmailTab(tab: string): void {
    this.currentEmailTab = tab as 'Interview' | 'Test' | 'Rejection';
    this.showTemplatesDropdown = false;
  }

  toggleTemplatesDropdown(): void {
    this.showTemplatesDropdown = !this.showTemplatesDropdown;
  }

  getCurrentTemplatesList(): any[] {
    return this.emailTemplatesByType?.[this.currentEmailTab] || [];
  }

  applyTemplateToCurrentBatch(template: any): void {
    if (this.batchEditIndex === null) {
      return;
    }
    const batch = this.emailBatches[this.batchEditIndex];
    const candidateName = batch.candidateName || 'Candidate';
    const candidateEmail = batch.candidateEmail || '';

    let processedSubject = template.subject || '';
    let processedBody = template.body || '';

    const placeholders: Record<string, string> = {
      '{{candidateName}}': candidateName,
      '{{candidateEmail}}': candidateEmail
    };

    Object.keys(placeholders).forEach(placeholder => {
      processedSubject = processedSubject.replace(new RegExp(placeholder, 'g'), placeholders[placeholder]);
      processedBody = processedBody.replace(new RegExp(placeholder, 'g'), placeholders[placeholder]);
    });

    this.emailSubject = processedSubject;
    this.emailBody = processedBody;
    this.showTemplatesDropdown = false;
  }

  isBatchComplete(batch: EmailBatch): boolean {
    const hasSubjectAndBody = !!(batch.subject && batch.body);
    // If there are available rounds, interview stage is required
    const hasInterviewStage = batch.availableRounds.length === 0 || !!batch.selectedInterviewStage;
    return hasSubjectAndBody && hasInterviewStage;
  }

  getCompletedCount(): number {
    return this.emailBatches.filter(batch => this.isBatchComplete(batch)).length;
  }

  getCompletionPercentage(): number {
    if (!this.emailBatches.length) {
      return 0;
    }
    return (this.getCompletedCount() / this.emailBatches.length) * 100;
  }

  hasIncompleteBatches(): boolean {
    return this.emailBatches.some(batch => {
      const hasSubjectAndBody = !!(batch.subject && batch.body);
      const hasInterviewStage = batch.availableRounds.length === 0 || !!batch.selectedInterviewStage;
      return !hasSubjectAndBody || !hasInterviewStage;
    });
  }

  sendAllBatchEmails(): void {
    if (!this.emailBatches.length) {
      this.toastr.warning(this.recruiterCandidateMessages.candidate_select_warning || 'No candidates to send emails to.');
      return;
    }
    if (this.hasIncompleteBatches()) {
      this.toastr.warning(this.recruiterCandidateMessages.email_field_warning || 'Please complete subject, body, and interview stage (if applicable) for all emails.');
      return;
    }
    this.pendingEmailBatches = this.emailBatches.length;
    this.emailBatches.forEach(batch => this.sendSingleBatchEmail(batch));
  }

  private sendSingleBatchEmail(batch: EmailBatch): void {
    const userData = this.getUserDataFromStorage();
    const hiringManagerName = userData.name || 'HR Team';

    const placeholders: Record<string, string> = {
      '{{candidateName}}': batch.candidateName,
      '{{candidateEmail}}': batch.candidateEmail,
      '{{hiringManagerName}}': hiringManagerName
    };

    let subject = batch.subject;
    let body = batch.body;
    Object.keys(placeholders).forEach(placeholder => {
      subject = subject.replace(new RegExp(placeholder, 'g'), placeholders[placeholder]);
      body = body.replace(new RegExp(placeholder, 'g'), placeholders[placeholder]);
    });

    const payload = {
      admin_user_id: this.adminUserId,
      recipients: [batch.candidateEmail],
      subject,
      body,
      type: batch.templateType
    };

    this.emailTemplateService.sendEmail(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success' || response.status === 'Partial Success') {
          this.markCandidateEmailStatus(batch.candidateId, 'sent');

          // Save interview stage to candidate_test_credentials table
          if (batch.selectedInterviewStage && batch.candidateNumericId) {
            this.saveInterviewStageToCredentials(batch);
          }

          this.pendingEmailBatches -= 1;
          if (this.pendingEmailBatches <= 0) {
            this.toastr.success(this.recruiterCandidateMessages.email_send_complete || 'Emails have been sent successfully');
            this.closeEmailModal();
          }
        } else {
          this.toastr.error((this.recruiterCandidateMessages.email_failure || 'Failed to send email to candidate').replace('candidate', batch.candidateName));
          this.pendingEmailBatches -= 1;
        }
      },
      error: () => {
        this.markCandidateEmailStatus(batch.candidateId, 'failed');
        this.toastr.error((this.recruiterCandidateMessages.email_failure || 'Error sending email to candidate').replace('candidate', batch.candidateName));
        this.pendingEmailBatches -= 1;
      }
    });
  }

  private saveInterviewStageToCredentials(batch: EmailBatch): void {
    if (!batch.selectedInterviewStage || !batch.candidateNumericId) {
      return;
    }

    // Format: "round name: sent"
    // The backend should handle appending to existing entries with comma separator
    // If multiple rounds are sent, format will be: "round1: sent, round2: sent, round3: sent"
    const newStageEntry = `${batch.selectedInterviewStage}: sent`;

    // Prepare FormData for API call to save to candidate_test_credentials table
    const formData = new FormData();
    formData.append('action', 'save_test_credentials');
    formData.append('candidate_id', String(batch.candidateNumericId));
    formData.append('web_user_id', String(this.webUserId));
    formData.append('job_id', String(batch.jobId));
    formData.append('interview_stage_entry', newStageEntry);
  }

  private markCandidateEmailStatus(candidateKey: string, status: string): void {
    const updateStatus = (list: any[]) => {
      const candidate = list.find(c => this.getCandidateKey(c) === candidateKey);
      if (candidate) {
        candidate.email_status = status;
      }
    };
    updateStatus(this.candidates);
    updateStatus(this.filteredCandidatesForDisplay);
  }

  private getUserDataFromStorage(): any {
    try {
      const userData = localStorage.getItem('userData');
      if (userData) {
        return JSON.parse(userData);
      }
    } catch {
      return { name: 'HR Team' };
    }
    return { name: 'HR Team' };
  }

  //new dropdown code
  applyCardFilter(): void {

    // If user chooses "draft" (from button), show drafts
    if (this.selectedFilter === 'draft') {
      this.isDraftListView = true;
      this.tableTitle = 'Draft Candidates';
      this.filteredCandidatesForDisplay = [...this.draft_candidates];
      this.currentPage = 1;
      return;
    }

    // Any other filter => exit draft view
    this.isDraftListView = false;

    switch (this.selectedFilter) {

      case 'shortlisted':
        this.tableTitle = 'Shortlisted Candidates';
        this.filteredCandidatesForDisplay = this.candidates.filter(
          c => c.candidate_status === 'selected'
        );
        break;

      case 'holded':
        this.tableTitle = 'Holded Candidates';
        this.filteredCandidatesForDisplay = this.candidates.filter(
          c => c.candidate_status === 'holded'
        );
        break;

      case 'rejected':
        this.tableTitle = 'Rejected Candidates';
        this.filteredCandidatesForDisplay = this.candidates.filter(
          c => c.candidate_status === 'rejected'
        );
        break;

      default: // 'all'
        this.tableTitle = 'Total Applied';
        this.filteredCandidatesForDisplay = [...this.candidates];
    }

    this.currentPage = 1;
  }


  showDraftTable(): void {
    this.selectedFilter = 'draft';
    this.applyCardFilter();
  }



}
