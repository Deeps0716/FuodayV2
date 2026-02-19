import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { InterviewService } from '../../servicesFiles/atspack/interview.service';
import { CandidatesService } from '../../servicesFiles/atspack/candidates.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

@Component({
  selector: 'app-ats-interview',
  standalone: false,
  templateUrl: './ats-interview.component.html',
  styleUrls: ['./ats-interview.component.scss']
})
export class AtsInterviewComponent implements OnInit {


  searchQuery: string = '';
  filteredCandidatesForDisplay: any[] = [];

  columnForm!: FormGroup;
  showColumnModal = false;
  activeFilterFields: string[] = [];

  // Map JSON keys to Display Names (Only for Optional Columns now)
  columnDisplayNames: { [key: string]: string } = {
    'mobile_number': 'Mobile',
    'total_experience': 'Total Exp',
    'relevant_experience': 'Rel Exp',
    'present_organisation': 'Current Org',
    'organisation_type': 'Org Type',
    'current_location': 'Location', // Changed to match JSON key
    'preferred_location': 'Pref Loc',
    'notice_period': 'Notice Period',
    'last_ctc': 'Current CTC',
    'exp_ctc': 'Expected CTC',
    'closed_ctc': 'Closed CTC', // New from JSON
    'offer_in_hand': 'Offer in Hand',
    'edu_qualification': 'Education',
    'recruiter_name': 'Recruiter',
    'recruiter_score': 'Recruiter Score', // New from JSON
    'email_status': 'Email Status',
    'dv_by': 'DV By',
    'disposition': 'Disposition', // New from JSON
    'process': 'Process', // New from JSON
    'candidate_status': 'Status',
    'interview_date': 'Interview Date'
  };


  webUserId!: number;
  isBrowser: boolean | undefined;

  totalInterviewToday: number = 0;
  totalTechnicalCompleted: number = 0;
  totalFinalCompleted: number = 0;
  totalNotScheduled: number = 0;
  currentPage = 1;
  itemsPerPage = 5;
  today: string = new Date().toISOString().split('T')[0];

  candidates: any[] = [];
  allCandidates: any[] = [];

  // New properties for card details popup
  showCardDetailsModal: boolean = false;
  cardDetailsTitle: string = '';
  currentCardCandidates: any[] = [];

  // Pagination for the modal
  modalCurrentPage: number = 1;
  modalItemsPerPage: number = 5; // Adjust as needed for modal table

  // Properties to store lists for each card (from API response)
  interviewTodayList: any[] = [];
  technicalCompletedList: any[] = [];
  finalCompletedList: any[] = [];
  notScheduledList: any[] = [];

  // For stages dropdown
  jobList: any[] = [];
  showEditModal = false;
  showViewModal = false;
  selectedCandidate: any = null;
  candidateForm!: FormGroup;
  interviewRounds: string[] = [];
  interviewStageScores: { [key: string]: number | null } = {};
  candidateStatusOptions: string[] = [];
  atsInterviewMessages: any = {};


  filters = {
    name: '',
    scheduled_date: '',
    role: '',
    scoreRange: 'all'
  };

  filterOptions = {
    names: <string[]>[],
    scheduledDates: <string[]>[],
    roles: <string[]>[],
  };

  constructor(
    private interviewService: InterviewService,
    private candidateService: CandidatesService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit(): void {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (!this.isBrowser) return;

    this.globalMessageService.messages$.subscribe(messages => {
      this.atsInterviewMessages = messages.ats_interview || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.webUserId = user.id;
      this.candidateStatusOptions = ['on interview', 'selected', 'rejected', 'holded'];
      this.initCandidateForm();
      this.loadInterviewData();
      this.loadJobList();
      this.loadCandidateStatusOptions();
      this.initColumnForm();
      this.loadSavedColumnPreferences();
    } else {
      console.warn("User data not found in localStorage. Cannot fetch interview statistics.");
    }
  }

  //old code

  // loadInterviewData(): void {
  //   if (!this.webUserId) {
  //     console.warn("webUserId is not set. Cannot load tracker data.");
  //     return;
  //   }

  //   this.interviewService.getTrackerData(this.webUserId).subscribe({
  //     next: (response) => {
  //       if (response.status === 'Success') {
  //         const data = response.data || {};
  //         const trackerCandidates = Array.isArray(data.resume_downloaed_list) ? data.resume_downloaed_list : [];
  //         const completedCandidates = trackerCandidates
  //           .map((candidate: any) => this.normalizeCandidate(candidate))
  //           .filter((candidate: any) => this.hasCompletedAllRounds(candidate));

  //         this.allCandidates = completedCandidates;
  //         this.refreshCardData(completedCandidates);
  //         this.populateFilterOptions(completedCandidates);
  //         this.applyLocalFilters();

  //       } else {
  //         console.error('API Error:', response.message);
  //         alert('Failed to fetch tracker data: ' + response.message);
  //       }
  //     },
  //     error: (error) => {
  //       console.error('HTTP Error:', error);
  //       alert('An error occurred while fetching tracker data.');
  //     }
  //   });
  // }


  //new code

  loadInterviewData(): void {
    if (!this.webUserId) return;

    this.interviewService.getTrackerData(this.webUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data || {};
          const trackerCandidates = Array.isArray(data.resume_downloaed_list) ? data.resume_downloaed_list : [];
          const completedCandidates = trackerCandidates
            .map((candidate: any) => this.normalizeCandidate(candidate))
            .filter((candidate: any) => this.hasCompletedAllRounds(candidate));

          this.allCandidates = completedCandidates;

          // Initialize display list
          this.filteredCandidatesForDisplay = [...this.allCandidates];

          this.refreshCardData(completedCandidates);
          // Removed: this.populateFilterOptions(completedCandidates);
          // Removed: this.applyLocalFilters();
        } else {
          console.error('API Error:', response.message);
        }
      },
      error: (error) => {
        console.error('HTTP Error:', error);
      }
    });
  }

  populateFilterOptions(candidates: any[]): void {
    this.filterOptions.names = this.getUniqueValues(candidates, 'candidate_name');
    this.filterOptions.scheduledDates = this.getUniqueValues(candidates, 'interview_date')
      .map(dateStr => dateStr ? new Date(dateStr).toISOString().split('T')[0] : '')
      .filter(Boolean)
      .sort();
    this.filterOptions.roles = this.getUniqueValues(candidates, 'role');
  }

  getUniqueValues(array: any[], key: string): any[] {
    const values = array.map(item => item[key]).filter(value => value !== null && value !== undefined && value !== '');
    return [...new Set(values)].sort();
  }

  applyLocalFilters(): void {
    let filtered = [...this.allCandidates];

    if (this.filters.name) {
      filtered = filtered.filter(candidate =>
        (candidate.candidate_name || candidate.name || '') === this.filters.name
      );
    }

    if (this.filters.scheduled_date) {
      filtered = filtered.filter(candidate =>
        candidate.interview_date && new Date(candidate.interview_date).toISOString().split('T')[0] === this.filters.scheduled_date
      );
    }

    if (this.filters.role) {
      filtered = filtered.filter(candidate =>
        (candidate.role || candidate.job_title || '') === this.filters.role
      );
    }

    if (this.filters.scoreRange && this.filters.scoreRange !== 'all') {
      filtered = filtered.filter(candidate =>
        this.matchesScoreRange(candidate.performance_score, this.filters.scoreRange)
      );
    }

    this.candidates = filtered;
  }

  applyFilters(): void {
    this.applyLocalFilters();
  }

  clearFilters(): void {
    this.filters = {
      name: '',
      scheduled_date: '',
      role: '',
      scoreRange: 'all'
    };
    this.applyLocalFilters();
  }

  // --- New methods for card details popups ---
  openCardDetailsPopup(cardType: string) {
    this.showCardDetailsModal = true;
    this.modalCurrentPage = 1; // Always reset to the first page when opening

    switch (cardType) {
      case 'interviewToday':
        this.cardDetailsTitle = 'Candidates Interview Scheduled Today';
        this.currentCardCandidates = this.interviewTodayList;
        break;
      case 'technicalCompleted':
        this.cardDetailsTitle = 'Candidates in Technical Round';
        this.currentCardCandidates = this.technicalCompletedList;
        break;
      case 'finalCompleted':
        this.cardDetailsTitle = 'Candidates in Final Round';
        this.currentCardCandidates = this.finalCompletedList;
        break;
      case 'notScheduled':
        this.cardDetailsTitle = 'Candidates Need to Schedule Interview';
        this.currentCardCandidates = this.notScheduledList;
        break;
      default:
        this.cardDetailsTitle = 'Candidate Details';
        this.currentCardCandidates = [];
    }
  }

  closeCardDetailsPopup() {
    this.showCardDetailsModal = false;
    this.cardDetailsTitle = '';
    this.currentCardCandidates = [];
    this.modalCurrentPage = 1; // Reset current page when closing
  }

  // Pagination for modal
  get paginatedModalCandidates(): any[] {
    const startIndex = (this.modalCurrentPage - 1) * this.modalItemsPerPage;
    const endIndex = startIndex + this.modalItemsPerPage;
    return this.currentCardCandidates.slice(startIndex, endIndex);
  }

  get totalModalPages(): number {
    return Math.ceil(this.currentCardCandidates.length / this.modalItemsPerPage);
  }

  changeModalPage(page: number): void {
    if (page >= 1 && page <= this.totalModalPages) {
      this.modalCurrentPage = page;
    }
  }

  nextModalPage(): void {
    if (this.modalCurrentPage < this.totalModalPages) {
      this.modalCurrentPage++;
    }
  }

  prevModalPage(): void {
    if (this.modalCurrentPage > 1) {
      this.modalCurrentPage--;
    }
  }

  getModalPageNumbers(): number[] {
    const pages: number[] = [];
    for (let i = 1; i <= this.totalModalPages; i++) {
      pages.push(i);
    }
    return pages;
  }

  private hasCompletedAllRounds(candidate: any): boolean {
    return candidate.performance_score !== null && candidate.performance_score !== undefined;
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

  private refreshCardData(candidates: any[]): void {
    const today = this.today;
    this.interviewTodayList = candidates.filter(candidate => this.isSameDate(candidate.interview_date, today));
    this.technicalCompletedList = candidates.filter(candidate => candidate.technical_status && (!candidate.hr_status || candidate.hr_status === ''));
    this.finalCompletedList = candidates.filter(candidate => {
      if (!candidate.hr_status) {
        return false;
      }
      const hrStatus = candidate.hr_status.toLowerCase();
      return hrStatus === 'selected' || hrStatus === 'completed';
    });
    this.notScheduledList = candidates.filter(candidate => !candidate.interview_date);

    this.totalInterviewToday = this.interviewTodayList.length;
    this.totalTechnicalCompleted = this.technicalCompletedList.length;
    this.totalFinalCompleted = this.finalCompletedList.length;
    this.totalNotScheduled = this.notScheduledList.length;
  }

  private isSameDate(dateValue: any, targetISODate: string): boolean {
    if (!dateValue) {
      return false;
    }

    const candidateDate = new Date(dateValue);
    if (isNaN(candidateDate.getTime())) {
      return false;
    }

    return candidateDate.toISOString().split('T')[0] === targetISODate;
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
      candidate_status: ['', Validators.required],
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
      interview_stages: ['']
    });
  }

  // Normalize candidate data to match tracker format
  normalizeCandidate(candidate: any): any {
    return {
      id: candidate.id || Math.random(),
      candidate_name: candidate.candidate_name || candidate.name || candidate.emp_name || 'Unknown',
      name: candidate.candidate_name || candidate.name || candidate.emp_name || 'Unknown',
      email: candidate.email,
      email_status: candidate.email_status || 'not_sent',
      experience: candidate.total_experience || candidate.experience || 'N/A',
      location: candidate.current_location || candidate.location || 'N/A',
      role: candidate.job_title || candidate.role || 'N/A',
      ats_score: candidate.ats_score || 0,
      test_score: candidate.test_score || null,
      performance_score: candidate.performance_score || null,
      ...candidate // Keep all original fields
    };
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

    this.interviewRounds.forEach(round => {
      if (!this.interviewStageScores.hasOwnProperty(round)) {
        this.interviewStageScores[round] = null;
      }
    });
  }

  onStageScoreChange(stageName: string, scoreValue: string | number | null): void {
    if (scoreValue === null || scoreValue === undefined || scoreValue === '') {
      this.interviewStageScores[stageName] = null;
      return;
    }

    const score = typeof scoreValue === 'string' ? parseInt(scoreValue, 10) : scoreValue;
    if (isNaN(score) || score < 0 || score > 100) {
      this.interviewStageScores[stageName] = null;
      this.toastr.warning(this.atsInterviewMessages.score_warning || 'Score must be between 0 and 100');
      return;
    }

    this.interviewStageScores[stageName] = score;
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

  // Get candidate rounds with scores for dropdown display (same as tracker)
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
      this.toastr.error(this.atsInterviewMessages.edit_identifier_error || 'Unable to edit candidate without an identifier.');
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
      candidate_status: candidate.candidate_status ? candidate.candidate_status.toLowerCase() : '',
      organisation_type: candidate.organisation_type || '',
      notice_period: candidate.notice_period || '',
      last_ctc: candidate.last_ctc || '',
      exp_ctc: candidate.exp_ctc || '',
      offer_in_hand: candidate.offer_in_hand || '',
      edu_qualification: candidate.edu_qualification || '',
      recruiter_name: candidate.recruiter_name || '',
      email_status: candidate.email_status || '',
      dv_by: candidate.dv_by || '',
      acknowledgement: candidate.acknowledgement || '',
      interview_date: candidate.interview_date ? candidate.interview_date.split('T')[0] : '',
      feedback: candidate.feedback || '',
      ats_score: candidate.ats_score || '',
      interview_stages: candidate.interview_stages || ''
    });

    this.showEditModal = true;
  }

  submitEditForm(): void {
    if (this.candidateForm.invalid) {
      this.toastr.warning(this.atsInterviewMessages.validation_warning || "Please fill in all required fields (*).");
      this.candidateForm.markAllAsTouched();
      return;
    }

    if (!this.selectedCandidate?.id) {
      this.toastr.error(this.atsInterviewMessages.invalid_candidate_error || 'Invalid candidate selected.');
      return;
    }

    const updatedFeedback = this.candidateForm.get('feedback')?.value ?? '';
    this.selectedCandidate.feedback = updatedFeedback;

    const interviewStagesString = this.buildInterviewStagesString();
    const testScoreString = this.buildTestScoreString();

    const formData = new FormData();
    formData.append('action', 'update');
    formData.append('id', String(this.selectedCandidate.id));
    formData.append('web_user_id', String(this.webUserId));
    formData.append('interview_stages', interviewStagesString);
    formData.append('candidate_status', this.candidateForm.get('candidate_status')?.value || '');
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
    appendIf('last_ctc', candidate.last_ctc);
    appendIf('exp_ctc', candidate.exp_ctc);
    appendIf('offer_in_hand', candidate.offer_in_hand || '');
    appendIf('edu_qualification', candidate.edu_qualification);
    appendIf('recruiter_name', candidate.recruiter_name);
    appendIf('email_status', candidate.email_status);
    appendIf('dv_by', candidate.dv_by || '');
    appendIf('acknowledgement', candidate.acknowledgement);
    appendIf('interview_date', candidate.interview_date);
    appendIf('feedback', candidate.feedback || '');
    appendIf('ats_score', candidate.ats_score);

    this.candidateService.saveCandidate(formData).subscribe({
      next: () => {
        this.toastr.success(this.atsInterviewMessages.update_success || 'Candidate updated successfully');
        this.closeEditModal();
        this.loadInterviewData();
      },
      error: (error) => {
        console.error('Error updating candidate:', error);
        this.toastr.error(this.atsInterviewMessages.update_failure || 'Failed to update candidate');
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

  // Dynamic Table Function

  initColumnForm(): void {
    this.columnForm = this.fb.group({
      mobile_number_check: [false],
      interview_date_check: [false],
      total_experience_check: [false],
      relevant_experience_check: [false],
      present_organisation_check: [false],
      organisation_type_check: [false],
      current_location_check: [false], // Updated
      preferred_location_check: [false],
      notice_period_check: [false],
      last_ctc_check: [false],
      exp_ctc_check: [false],
      closed_ctc_check: [false], // New
      offer_in_hand_check: [false],
      edu_qualification_check: [false],
      recruiter_name_check: [false],
      recruiter_score_check: [false], // New
      email_status_check: [false],
      dv_by_check: [false],
      disposition_check: [false], // New
      process_check: [false], // New
      candidate_status_check: [false]
    });
  }
  // 3. Load preferences from LocalStorage
  loadSavedColumnPreferences(): void {
    if (!this.isBrowser) return;
    const saved = localStorage.getItem('atsInterviewColumns');
    if (saved) {
      const prefs = JSON.parse(saved);
      Object.keys(prefs).forEach(key => {
        if (this.columnForm.get(key)) {
          this.columnForm.get(key)?.setValue(prefs[key]);
        }
      });
    }
    this.updateDynamicColumns();
  }

  // 4. Save preferences to LocalStorage
  saveColumnPreferences(): void {
    if (!this.isBrowser) return;
    const prefs: any = {};
    Object.keys(this.columnForm.controls).forEach(key => {
      prefs[key] = this.columnForm.get(key)?.value;
    });
    localStorage.setItem('atsInterviewColumns', JSON.stringify(prefs));
  }

  updateDynamicColumns(): void {
    this.activeFilterFields = [];

    const fieldMap: { [key: string]: string } = {
      'mobile_number_check': 'mobile_number',
      'interview_date_check': 'interview_date',
      'total_experience_check': 'total_experience',
      'relevant_experience_check': 'relevant_experience',
      'present_organisation_check': 'present_organisation',
      'organisation_type_check': 'organisation_type',
      'current_location_check': 'current_location',
      'preferred_location_check': 'preferred_location',
      'notice_period_check': 'notice_period',
      'last_ctc_check': 'last_ctc',
      'exp_ctc_check': 'exp_ctc',
      'closed_ctc_check': 'closed_ctc', // New
      'offer_in_hand_check': 'offer_in_hand',
      'edu_qualification_check': 'edu_qualification',
      'recruiter_name_check': 'recruiter_name',
      'recruiter_score_check': 'recruiter_score', // New
      'email_status_check': 'email_status',
      'dv_by_check': 'dv_by',
      'disposition_check': 'disposition', // New
      'process_check': 'process', // New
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
    this.toastr.success(this.atsInterviewMessages.columns_updated || 'Columns updated successfully');
  }

  resetColumnFilters(): void {
    // Set your desired defaults here
    this.initColumnForm();
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showColumnModal = false;
    this.toastr.info(this.atsInterviewMessages.columns_reset || 'Columns reset to default');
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
        matches(candidate.role) ||
        matches(candidate.job_title) ||
        matches(candidate.current_location) ||
        matches(candidate.location) ||
        matches(candidate.recruiter_name) ||
        matches(candidate.candidate_status) ||
        matches(candidate.mobile_number) ||
        matches(candidate.ats_score) ||
        matches(candidate.performance_score) ||
        matches(candidate.job_id)
      );
    });

    this.currentPage = 1;
  }

}
