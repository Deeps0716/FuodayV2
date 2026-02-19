import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, PercentPipe } from '@angular/common';
import { HiringService } from '../../servicesFiles/atspack/hiring.service';
import { InterviewService } from '../../servicesFiles/atspack/interview.service';
import { CandidatesService } from '../../servicesFiles/atspack/candidates.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

@Component({
  selector: 'app-ats-hiring',
  standalone: false, // Set to true if it's a standalone component and imported directly
  templateUrl: './ats-hiring.component.html',
  styleUrls: ['./ats-hiring.component.scss'], // Ensure you create this CSS file
  providers: [PercentPipe] // Provide PercentPipe for formatting percentages in template
})
export class AtsHiringComponent implements OnInit {
  // Dynamic Select column

  searchQuery: string = '';
  filteredCandidatesForDisplay: any[] = [];

  columnForm!: FormGroup;
  showColumnModal = false;
  activeFilterFields: string[] = [];

  // Map JSON keys to Display Names
  // UPDATE: Added 'recruiter_score', 'disposition', 'process' based on JSON
  columnDisplayNames: { [key: string]: string } = {
    'mobile_number': 'Mobile',
    'total_experience': 'Total Exp',
    'relevant_experience': 'Rel Exp',
    'present_organisation': 'Current Org',
    'organisation_type': 'Org Type',
    'preferred_location': 'Pref Loc',
    'notice_period': 'Notice Period',
    'last_ctc': 'Current CTC',
    'closed_ctc': 'Closed CTC',
    'exp_ctc': 'Expected CTC',
    'offer_in_hand': 'Offer in Hand',
    'edu_qualification': 'Education',
    'recruiter_name': 'Recruiter',
    'recruiter_score': 'Recruiter Score', // Added
    'email_status': 'Email Status',
    'dv_by': 'DV By',
    'disposition': 'Disposition', // Added
    'process': 'Process', // Added
    'candidate_status': 'Status',
    'interview_date': 'Interview Date'
  };


  webUserId!: number;
  isBrowser: boolean | undefined;

  // Data for the sidebar (Interviews Scheduled Today)
  interviewsTodayNames: string[] = [];

  // Pagination

  currentPage = 1;
  itemsPerPage = 5;

  // Data for the "Available Positions" cards
  totalAvailablePositions: number = 0;
  availablePositionsList: any[] = [];

  // Data for the main "Candidates List" table
  candidates: any[] = []; // This will hold the filtered candidates for the table
  allCandidates: any[] = []; // This will hold all candidates fetched from the API (for filtering)

  // Properties for filters (can be extended if you add filter inputs later)
  filters = {
    candidateName: '',
    candidateRole: '',
    positionTitle: '',
    scoreRange: 'all'
  };

  // Options for filter dropdowns (if implemented)
  filterOptions = {
    candidateNames: <string[]>[],
    candidateRoles: <string[]>[],
    positionTitles: <string[]>[]
  };

  // For stages dropdown and modals
  jobList: any[] = [];
  showEditModal = false;
  showViewModal = false;
  selectedCandidate: any = null;
  candidateForm!: FormGroup;
  interviewRounds: string[] = [];
  interviewStageScores: { [key: string]: number | null } = {};
  candidateStatusOptions: string[] = [];
  atsHiringMessages: any = {};

  constructor(
    private hiringService: HiringService,
    private interviewService: InterviewService,
    private candidateService: CandidatesService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit(): void {
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (!this.isBrowser) {
      console.warn("Component running in non-browser environment. Skipping localStorage access.");
      return; // Do not proceed if not in browser (e.g., during SSR)
    }

    this.globalMessageService.messages$.subscribe(messages => {
      this.atsHiringMessages = messages.ats_hiring || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        this.webUserId = user.id || user.web_user_id || user.admin_user_id;
        this.candidateStatusOptions = ['on interview', 'selected', 'rejected', 'holded'];
        this.initCandidateForm();
        this.fetchHiringOverview();
        this.loadJobList();
        this.loadCandidateStatusOptions();

        this.initColumnForm();
        this.loadSavedColumnPreferences();
      } catch (e) {
        console.error("Failed to parse user data from localStorage", e);
      }
    } else {
      console.warn("User data not found in localStorage. Cannot fetch hiring overview.");
      // Optionally redirect to login or show an error
    }
  }

  //old code
  // fetchHiringOverview(): void {
  //   if (!this.webUserId) {
  //     console.error("webUserId is not set. Cannot fetch hiring overview.");
  //     return;
  //   }

  //   this.hiringService.getHiringOverview(this.webUserId).subscribe({
  //     next: (response) => {
  //       if (response.status === 'Success') {
  //         const data = response.data;
  //         // Populate sidebar data
  //         this.interviewsTodayNames = data.interviews_today || [];

  //         // Populate Available Positions card data
  //         this.totalAvailablePositions = data.total_available_positions || 0;
  //         this.availablePositionsList = data.available_positions_list || [];

  //         // Populate Candidates List table data
  //         this.allCandidates = data.candidates || []; // Store all candidates for filtering
  //         this.populateFilterOptions(); // Populate filter options based on all candidates
  //         this.applyLocalFilters(); // Apply filters to set `this.candidates` for display

  //         // console.log('Hiring Overview Data fetched successfully:', data);
  //       } else {
  //         console.error('API Error:', response.message);
  //         alert('Failed to fetch hiring overview: ' + (response.message || 'Unknown error.'));
  //       }
  //     },
  //     error: (error) => {
  //       console.error('HTTP Error fetching hiring overview:', error);
  //       alert('An error occurred while fetching hiring data. Please check the API URL and network connection.');
  //     }
  //   });
  // }

  //new code

  fetchHiringOverview(): void {
    if (!this.webUserId) {
      console.error("webUserId is not set. Cannot fetch hiring overview.");
      return;
    }

    this.hiringService.getHiringOverview(this.webUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data;

          // Existing assignments
          this.interviewsTodayNames = data.interviews_today || [];
          this.totalAvailablePositions = data.total_available_positions || 0;
          this.availablePositionsList = data.available_positions_list || [];
          this.allCandidates = data.candidates || [];

          // === NEW: Initialize Display Array for Search ===
          this.filteredCandidatesForDisplay = [...this.allCandidates];
          this.candidates = [...this.allCandidates]; // Keep 'candidates' for compatibility if used elsewhere

          // Existing helper calls
          this.populateFilterOptions();
          this.applyLocalFilters();

        } else {
          console.error('API Error:', response.message);
          this.toastr.error((this.atsHiringMessages.fetch_failure || 'Failed to fetch hiring overview') + ': ' + (response.message || 'Unknown error.'));
        }
      },
      error: (error) => {
        console.error('HTTP Error fetching hiring overview:', error);
        this.toastr.error(this.atsHiringMessages.fetch_failure || 'An error occurred while fetching hiring data.');
      }
    });
  }

  // 2. SEARCH LOGIC
  onSearchInputChange(): void {
    const query = this.searchQuery.toLowerCase().trim();

    if (!query) {
      this.filteredCandidatesForDisplay = [...this.allCandidates];
      this.currentPage = 1;
      return;
    }

    this.filteredCandidatesForDisplay = this.allCandidates.filter(candidate => {
      const matches = (val: any) => val && String(val).toLowerCase().includes(query);

      return (
        matches(candidate.candidate_name) ||
        matches(candidate.name) ||
        matches(candidate.email) ||
        matches(candidate.mobile_number) ||
        matches(candidate.job_title) ||
        matches(candidate.role) ||
        matches(candidate.location) ||
        matches(candidate.current_location) ||
        matches(candidate.candidate_status) ||
        matches(candidate.recruiter_name) ||
        matches(candidate.ats_score) ||
        matches(candidate.performance_score) ||
        matches(candidate.job_id)
      );
    });

    this.currentPage = 1; // Reset pagination
  }




  populateFilterOptions(): void {
    this.filterOptions.candidateNames = this.getUniqueValues(this.allCandidates, 'candidate_name');
    this.filterOptions.candidateRoles = this.getUniqueValues(this.allCandidates, 'role');
    this.filterOptions.positionTitles = this.getUniqueValues(this.availablePositionsList, 'title');
  }


  getUniqueValues(array: any[], key: string): string[] {
    if (!array || array.length === 0) {
      return [];
    }
    const values = array.map(item => item[key]).filter(value => value !== null && value !== undefined && value !== '');
    return [...new Set(values)].sort((a, b) => {
      // Handle potential non-string values gracefully, converting to string for comparison
      const strA = String(a).toLowerCase();
      const strB = String(b).toLowerCase();
      return strA.localeCompare(strB);
    });
  }



  applyLocalFilters(): void {
    let filteredCandidates = [...this.allCandidates];

    if (this.filters.candidateName) {
      filteredCandidates = filteredCandidates.filter(candidate =>
        (candidate.candidate_name || candidate.name || '').toLowerCase().includes(this.filters.candidateName.toLowerCase())
      );
    }
    if (this.filters.candidateRole) {
      filteredCandidates = filteredCandidates.filter(candidate =>
        (candidate.role || '').toLowerCase() === this.filters.candidateRole.toLowerCase()
      );
    }
    if (this.filters.scoreRange && this.filters.scoreRange !== 'all') {
      filteredCandidates = filteredCandidates.filter(candidate =>
        this.matchesScoreRange(candidate.performance_score, this.filters.scoreRange)
      );
    }
    this.candidates = filteredCandidates;
  }


  applyFilters(): void {
    this.applyLocalFilters();
  }


  clearFilters(): void {
    this.filters = {
      candidateName: '',
      candidateRole: '',
      positionTitle: '',
      scoreRange: 'all'
    };
    this.applyLocalFilters();
  }

  /**
   * Determines the class for the position card based on index for color variation.
   * @param index The index of the item in the loop.
   * @returns A string containing the CSS class for the card.
   */
  getCardColorClass(index: number): string {
    const colors = ['pink', 'blue', 'purple', 'orange'];
    return colors[index % colors.length];
  }

  // Load candidates from the Interview API and filter for Hiring criteria
  private loadCandidatesFromInterview(): void {
    if (!this.webUserId) {
      return;
    }

    this.interviewService.getTrackerData(this.webUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data || {};
          const trackerCandidates = Array.isArray(data.candidates) ? data.candidates : [];

          const normalized = trackerCandidates.map((c: any) => this.normalizeCandidate(c));
          const eligibleForHiring = normalized.filter((c: any) => this.isEligibleForHiring(c));

          this.allCandidates = eligibleForHiring;
          const today = new Date().toISOString().split('T')[0];
          this.interviewsTodayNames = normalized
            .filter((c: any) => c.interview_date && new Date(c.interview_date).toISOString().split('T')[0] === today)
            .map((c: any) => c.candidate_name || c.name)
            .filter(Boolean);
          this.populateFilterOptions();
          this.applyLocalFilters();
        }
      },
      error: () => {
        // Silent fail to avoid interrupting other parts of the page
      }
    });
  }

  // Determine if candidate should be in Hiring based on performance threshold
  private isEligibleForHiring(candidate: any): boolean {
    const perf = this.safeNumber(candidate.performance_score);
    const threshold = this.getThreshold(candidate);
    if (perf === null || threshold === null) {
      return false;
    }
    return perf >= threshold;
  }

  private matchesScoreRange(score: number | null, range: string): boolean {
    if (score === null || score === undefined) {
      return range === 'no_score';
    }
    switch (range) {
      case '90_plus':
        return score >= 90;
      case '80_89':
        return score >= 80 && score < 90;
      case '70_79':
        return score >= 70 && score < 80;
      case 'below70':
        return score < 70;
      default:
        return true;
    }
  }

  // Normalize candidate fields to align with Interview component
  private normalizeCandidate(candidate: any): any {
    return {
      id: candidate.id ?? Math.random(),
      candidate_name: candidate.candidate_name ?? candidate.name ?? candidate.emp_name ?? 'Unknown',
      name: candidate.candidate_name ?? candidate.name ?? candidate.emp_name ?? 'Unknown',
      role: candidate.job_title ?? candidate.role ?? 'N/A',
      email: candidate.email ?? '',
      phone: candidate.mobile_number ?? candidate.phone ?? '',
      contact: candidate.contact ?? '',
      ats_score: candidate.ats_score ?? 0,
      performance_score: candidate.performance_score ?? null,
      overall_performance_score: candidate.overall_performance_score ?? candidate.overall_score ?? null,
      technical_feedback: candidate.technical_feedback ?? candidate.feedback ?? '',
      job_id: candidate.job_id ?? candidate.req_id ?? '',
      location: candidate.location ?? candidate.current_location ?? '',
      test_score: candidate.test_score ?? '',
      interview_stages: candidate.interview_stages ?? '',
      ...candidate
    };
  }

  private safeNumber(value: any): number | null {
    if (value === null || value === undefined) return null;
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return isNaN(num) ? null : num;
  }

  private getThreshold(candidate: any): number | null {
    const fromCandidate = this.safeNumber(candidate.overall_performance_score ?? candidate.overall_score);
    if (fromCandidate !== null) return fromCandidate;
    const job = this.jobList.find(j => j.job_id == candidate.job_id);
    if (!job) return null;
    return this.safeNumber(job.overall_performance_score ?? job.overall_score ?? job.threshold);
  }

  // Stages and modals support
  private initCandidateForm(): void {
    this.candidateForm = this.fb.group({
      action: ['update'],
      id: [null],
      web_user_id: [this.webUserId || ''],
      candidate_name: [{ value: '', disabled: true }],
      email: [{ value: '', disabled: true }],
      mobile_number: [{ value: '', disabled: true }],
      job_title: [{ value: '', disabled: true }],
      job_id: [{ value: '', disabled: true }],
      total_experience: [{ value: '', disabled: true }],
      relevant_experience: [{ value: '', disabled: true }],
      current_location: [{ value: '', disabled: true }],
      preferred_location: [{ value: '', disabled: true }],
      present_organisation: [{ value: '', disabled: true }],
      organisation_type: [{ value: '', disabled: true }],
      notice_period: [{ value: '', disabled: true }],
      last_ctc: [{ value: '', disabled: true }],
      exp_ctc: [{ value: '', disabled: true }],
      offer_in_hand: [{ value: '', disabled: true }],
      edu_qualification: [{ value: '', disabled: true }],
      recruiter_name: [{ value: '', disabled: true }],
      email_status: [{ value: '', disabled: true }],
      dv_by: [{ value: '', disabled: true }],
      acknowledgement: [{ value: '', disabled: true }],
      interview_date: [{ value: '', disabled: true }],
      feedback: [''],
      ats_score: [{ value: '', disabled: true }],
      interview_stages: [''],
      closed_ctc: [''],
      candidate_status: ['', Validators.required]
    });
  }

  private parseInterviewStages(stagesString: string): void {
    this.interviewStageScores = {};
    if (!stagesString) {
      this.interviewRounds.forEach(round => {
        this.interviewStageScores[round] = null;
      });
      return;
    }
    const stagesArray = stagesString.split(',').map(s => s.trim());
    stagesArray.forEach(stageEntry => {
      if (stageEntry.includes(':')) {
        const [stageName, statusOrScore] = stageEntry.split(':').map(s => s.trim());
        const score = parseInt(statusOrScore, 10);
        if (!isNaN(score)) {
          this.interviewStageScores[stageName] = score;
        } else {
          this.interviewStageScores[stageName] = null;
        }
      }
    });
  }

  private buildInterviewStagesString(): string {
    const stagesArray: string[] = [];
    Object.keys(this.interviewStageScores).forEach(stageName => {
      const score = this.interviewStageScores[stageName];
      if (score !== null && score !== undefined) {
        stagesArray.push(`${stageName}: ${score}`);
      } else {
        stagesArray.push(`${stageName}: pending`);
      }
    });
    return stagesArray.join(', ');
  }

  private buildTestScoreString(): string {
    const scoresArray: string[] = [];
    Object.keys(this.interviewStageScores).forEach(stageName => {
      const score = this.interviewStageScores[stageName];
      if (score !== null && score !== undefined) {
        scoresArray.push(`${stageName}: ${score}`);
      }
    });
    return scoresArray.join(',');
  }

  // Load job list for getting interview rounds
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

  // Load candidate status options
  loadCandidateStatusOptions(): void {
    if (!this.webUserId) return;

    // Set default values immediately so dropdown works even if API is slow
    if (this.candidateStatusOptions.length === 0) {
      this.candidateStatusOptions = ['on interview', 'selected', 'rejected', 'holded'];
    }

    // Fetch from API to get updated list (backend now always returns all enum values)
    const formData = new FormData();
    formData.append('action', 'read');
    formData.append('web_user_id', String(this.webUserId));
    this.candidateService.saveCandidate(formData).subscribe({
      next: (res: any) => {
        if (res.candidate_status && Array.isArray(res.candidate_status) && res.candidate_status.length > 0) {
          this.candidateStatusOptions = res.candidate_status;
        }
      },
      error: (error) => {
        console.warn('Failed to load candidate status options, using defaults:', error);
        // Keep default values already set above
      }
    });
  }

  getCandidateRounds(candidate: any): Array<{ roundName: string, score: string | null }> {
    if (!candidate.job_id) {
      return [];
    }

    // Find job to get interview rounds
    const job = this.jobList.find(j => j.job_id == candidate.job_id);
    if (!job || !job.rounds || job.rounds.length === 0) {
      return [];
    }

    const rounds = job.rounds; // Array of round names like ["HR", "Tech", "Coding"]

    // Parse test_score from candidate (format: "FacetoFace: 26,Coding: 40,HR Screening: 50")
    const scoresMap: { [key: string]: string } = {};
    if (candidate.test_score) {
      const scoreEntries = candidate.test_score.split(',');
      scoreEntries.forEach((entry: string) => {
        const trimmed = entry.trim();
        if (trimmed.includes(':')) {
          const [roundName, score] = trimmed.split(':').map(s => s.trim());
          if (roundName && score) {
            scoresMap[roundName] = score;
          }
        }
      });
    }

    // Return array of rounds with scores
    return rounds.map((round: string) => {
      return {
        roundName: round,
        score: scoresMap[round] || null
      };
    });
  }

  openEditModal(candidate: any): void {
    const candidateId = candidate?.id || candidate?.candidate_id;
    if (!candidateId) {
      this.toastr.error(this.atsHiringMessages.edit_identifier_error || 'Unable to edit candidate without an identifier.');
      return;
    }
    this.selectedCandidate = { ...candidate, id: candidateId };
    const job = this.jobList.find(j => j.job_id == candidate.job_id);
    this.interviewRounds = job?.rounds || [];
    this.parseInterviewStages(candidate.interview_stages);
    this.candidateForm.patchValue({
      action: 'update',
      id: candidateId,
      web_user_id: this.webUserId,
      candidate_name: candidate.candidate_name || candidate.name || '',
      email: candidate.email || '',
      mobile_number: candidate.mobile_number || '',
      job_title: candidate.job_title || candidate.role || '',
      job_id: candidate.job_id || '',
      total_experience: candidate.total_experience || candidate.experience || '',
      relevant_experience: candidate.relevant_experience || '',
      current_location: candidate.current_location || candidate.location || '',
      preferred_location: candidate.preferred_location || '',
      present_organisation: candidate.present_organisation || '',
      organisation_type: candidate.organisation_type || '',
      notice_period: candidate.notice_period || '',
      last_ctc: candidate.last_ctc || '',
      exp_ctc: candidate.exp_ctc || '',
      closed_ctc: candidate.closed_ctc || '',
      offer_in_hand: candidate.offer_in_hand || '',
      edu_qualification: candidate.edu_qualification || '',
      recruiter_name: candidate.recruiter_name || '',
      email_status: candidate.email_status || '',
      dv_by: candidate.dv_by || '',
      acknowledgement: candidate.acknowledgement || '',
      interview_date: candidate.interview_date ? candidate.interview_date.split('T')[0] : '',
      feedback: candidate.feedback || '',
      ats_score: candidate.ats_score || '',
      interview_stages: candidate.interview_stages || '',
      candidate_status: candidate.candidate_status ? candidate.candidate_status.toLowerCase() : ''
    });
    this.showEditModal = true;
  }

  submitEditForm(): void {
    if (this.candidateForm.invalid) {
      this.toastr.warning(this.atsHiringMessages.validation_warning || "Please fill in all required fields (*).");
      this.candidateForm.markAllAsTouched();
      return;
    }

    if (!this.selectedCandidate?.id) {
      this.toastr.error(this.atsHiringMessages.invalid_candidate_error || 'Invalid candidate selected.');
      return;
    }
    // Get editable fields from form
    const updatedFeedback = this.candidateForm.get('feedback')?.value ?? '';
    const updatedClosedCtc = this.candidateForm.get('closed_ctc')?.value ?? '';
    const updatedCandidateStatus = this.candidateForm.get('candidate_status')?.value ?? '';

    // Validate candidate_status is selected
    if (!updatedCandidateStatus || updatedCandidateStatus.trim() === '') {
      this.toastr.error(this.atsHiringMessages.status_warning || 'Please select a candidate status.');
      return;
    }

    this.selectedCandidate.feedback = updatedFeedback;
    this.selectedCandidate.closed_ctc = updatedClosedCtc;
    this.selectedCandidate.candidate_status = updatedCandidateStatus;

    const interviewStagesString = this.buildInterviewStagesString();
    const testScoreString = this.buildTestScoreString();
    const formData = new FormData();
    formData.append('action', 'update');
    formData.append('id', String(this.selectedCandidate.id));
    formData.append('web_user_id', String(this.webUserId));
    formData.append('interview_stages', interviewStagesString);
    if (testScoreString) {
      formData.append('test_score', testScoreString);
    }
    const candidate = this.selectedCandidate;
    const appendIf = (key: string, value: any) => {
      if (value !== null && value !== undefined && value !== '') {
        formData.append(key, value);
      }
    };
    appendIf('candidate_name', candidate.candidate_name);
    appendIf('email', candidate.email);
    appendIf('mobile_number', candidate.mobile_number);
    appendIf('job_id', candidate.job_id);
    appendIf('job_title', candidate.job_title);
    appendIf('total_experience', candidate.total_experience);
    appendIf('relevant_experience', candidate.relevant_experience);
    appendIf('current_location', candidate.current_location);
    appendIf('preferred_location', candidate.preferred_location);
    appendIf('present_organisation', candidate.present_organisation);
    appendIf('organisation_type', candidate.organisation_type || '');
    appendIf('notice_period', candidate.notice_period);
    appendIf('exp_ctc', candidate.exp_ctc);
    appendIf('offer_in_hand', candidate.offer_in_hand || '');
    appendIf('edu_qualification', candidate.edu_qualification);
    appendIf('recruiter_name', candidate.recruiter_name);
    appendIf('email_status', candidate.email_status);
    appendIf('dv_by', candidate.dv_by || '');
    appendIf('acknowledgement', candidate.acknowledgement);
    appendIf('interview_date', candidate.interview_date);
    // Always send editable fields (candidate_status, feedback, last_ctc) even if empty
    formData.append('feedback', updatedFeedback || '');
    formData.append('candidate_status', updatedCandidateStatus || '');
    formData.append('closed_ctc', updatedClosedCtc || '');
    appendIf('ats_score', candidate.ats_score);
    appendIf('last_ctc', candidate.last_ctc);
    this.candidateService.saveCandidate(formData).subscribe({
      next: () => {
        this.toastr.success(this.atsHiringMessages.update_success || 'Candidate updated successfully');
        this.closeEditModal();
        this.fetchHiringOverview();
      },
      error: (error) => {
        console.error('Error updating candidate:', error);
        this.toastr.error(this.atsHiringMessages.update_failure || 'Failed to update candidate');
      }
    });
  }

  openViewModal(candidate: any): void {
    this.selectedCandidate = candidate;
    this.showViewModal = true;
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedCandidate = null;
  }

  closeEditModal(): void {
    this.showEditModal = false;
    this.selectedCandidate = null;
    this.interviewRounds = [];
    this.interviewStageScores = {};
    this.candidateForm.reset();
  }
  // 2. Initialize Form - Updated with new JSON fields
  initColumnForm(): void {
    this.columnForm = this.fb.group({
      mobile_number_check: [false],
      interview_date_check: [false],
      total_experience_check: [false],
      relevant_experience_check: [false],
      present_organisation_check: [false],
      organisation_type_check: [false],
      preferred_location_check: [false],
      notice_period_check: [false],
      last_ctc_check: [false],
      closed_ctc_check: [false],
      exp_ctc_check: [false],
      offer_in_hand_check: [false],
      edu_qualification_check: [false],
      recruiter_name_check: [false],
      recruiter_score_check: [false], // Added
      email_status_check: [false],
      dv_by_check: [false],
      disposition_check: [false], // Added
      process_check: [false], // Added
      candidate_status_check: [false]
    });
  }

  loadSavedColumnPreferences(): void {
    if (!this.isBrowser) return;
    const saved = localStorage.getItem('atsHiringColumns');
    if (saved) {
      const prefs = JSON.parse(saved);
      Object.keys(prefs).forEach(key => {
        if (this.columnForm.get(key)) this.columnForm.get(key)?.setValue(prefs[key]);
      });
    }
    this.updateDynamicColumns();
  }

  saveColumnPreferences(): void {
    if (!this.isBrowser) return;
    const prefs: any = {};
    Object.keys(this.columnForm.controls).forEach(key => prefs[key] = this.columnForm.get(key)?.value);
    localStorage.setItem('atsHiringColumns', JSON.stringify(prefs));
  }

  // 3. Update Dynamic Columns Logic
  updateDynamicColumns(): void {
    this.activeFilterFields = [];
    const fieldMap: { [key: string]: string } = {
      'mobile_number_check': 'mobile_number',
      'interview_date_check': 'interview_date',
      'total_experience_check': 'total_experience',
      'relevant_experience_check': 'relevant_experience',
      'present_organisation_check': 'present_organisation',
      'organisation_type_check': 'organisation_type',
      'preferred_location_check': 'preferred_location',
      'notice_period_check': 'notice_period',
      'last_ctc_check': 'last_ctc',
      'closed_ctc_check': 'closed_ctc',
      'exp_ctc_check': 'exp_ctc',
      'offer_in_hand_check': 'offer_in_hand',
      'edu_qualification_check': 'edu_qualification',
      'recruiter_name_check': 'recruiter_name',
      'recruiter_score_check': 'recruiter_score', // Added
      'email_status_check': 'email_status',
      'dv_by_check': 'dv_by',
      'disposition_check': 'disposition', // Added
      'process_check': 'process', // Added
      'candidate_status_check': 'candidate_status'
    };

    Object.keys(this.columnForm.controls).forEach(key => {
      if (this.columnForm.get(key)?.value) {
        this.activeFilterFields.push(fieldMap[key]);
      }
    });
  }

  applyColumnFilters(): void {
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showColumnModal = false;
    this.toastr.success(this.atsHiringMessages.columns_updated || 'Columns updated successfully');
  }

  resetColumnFilters(): void {
    this.initColumnForm();
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showColumnModal = false;
    this.toastr.info(this.atsHiringMessages.columns_reset || 'Columns reset to default');
  }


}
