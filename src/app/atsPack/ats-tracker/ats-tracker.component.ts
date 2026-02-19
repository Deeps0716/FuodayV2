import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TrackerService } from '../../servicesFiles/atspack/tracker.service';
import { EmailTemplateService } from '../../servicesFiles/atspack/email-template.service';
import { CandidatesService } from '../../servicesFiles/atspack/candidates.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

interface EmailBatch {
  candidateId: number;
  candidateName: string;
  candidateEmail: string;
  templateType: 'Interview' | 'Test' | 'Rejection';
  subject: string;
  body: string;
}

@Component({
  selector: 'app-ats-tracker',
  standalone: false,
  templateUrl: './ats-tracker.component.html',
  styleUrls: ['./ats-tracker.component.scss']
})
export class AtsTrackerComponent implements OnInit {

  searchQuery: string = '';
  filteredCandidatesForDisplay: any[] = [];

  // 1. Column Selection Properties
  activeFilterFields: string[] = [];
  filterForm!: FormGroup;
  showFilterModal = false;

  // Map JSON Keys to Display Names
  columnDisplayNames: { [key: string]: string } = {
    'mobile_number': 'Mobile',
    'total_experience': 'Total Exp',
    'relevant_experience': 'Rel Exp',
    'present_organisation': 'Current Org',
    'organisation_type': 'Org Type',
    'current_location': 'Current Loc',
    'preferred_location': 'Pref Loc',
    'notice_period': 'Notice Period',
    'last_ctc': 'Last CTC',
    'exp_ctc': 'Exp CTC',
    'closed_ctc': 'Closed CTC',
    'offer_in_hand': 'Offer',
    'edu_qualification': 'Education',
    'recruiter_name': 'Recruiter',
    'email_status': 'Email Status',
    'dv_by': 'DV By',
    'acknowledgement': 'Acknowledgement',
    'interview_date': 'Interview Date',
    'interview_stages': 'Interview Stages',
    'ats_score': 'ATS Score',
    'recruiter_score': 'Recruiter Score',
    'performance_score': 'Perf Score',
    'test_score': 'Test Score',
    'feedback': 'Feedback',
    'candidate_status': 'Status',
    'created_at': 'Created At',
    'disposition': 'Disposition',
    'process': 'Process'
  };

  showModal = false;
  showEmailComposer = false;
  currentTab: 'Interview' | 'Test' | 'Rejection' = 'Interview';

  totalResumeDownloaded: number = 0;
  totalAbove80: number = 0;
  totalBetween50_80: number = 0;
  totalBelow40: number = 0;
  candidates: any[] = [];
  allCandidates: any[] = [];
  currentPage = 1;
  itemsPerPage = 5;

  emailedCandidateIds: Set<number> = new Set();
  selectedCandidates: Set<number> = new Set();
  candidateSelectionMap: { [key: number]: boolean } = {};

  emailBatches: EmailBatch[] = [];
  batchEditIndex: number | null = null;

  showCardDetailsModal: boolean = false;
  cardDetailsTitle: string = '';
  currentCardCandidates: any[] = [];

  modalCurrentPage: number = 1;
  modalItemsPerPage: number = 5;

  resumeDownloadedList: any[] = [];
  above80List: any[] = [];
  between50_80List: any[] = [];
  below40List: any[] = [];

  filters = {
    role: '',
    experience: '',
    name: '',
    ats_score: '',
    location: ''
  };

  filterOptions = {
    names: <string[]>[],
    roles: <string[]>[],
    experiences: <string[]>[],
    ats_scores: <number[]>[],
    locations: <string[]>[]
  };

  interview = {
    stage: 'Technical Round',
    type: 'Offline',
    datetime: '',
    location: 'Physical',
    interviewers: ''
  };

  emailTemplatesByType: any = {};
  selectedTemplate: any = null;
  availableTemplateTypes: string[] = [];
  currentTemplatesList: any[] = [];
  showTemplatesDropdown: boolean = false;

  emailSubject: string = '';
  emailBody: string = '';
  toEmails: string = '';

  webUserId!: number;
  adminUserId!: number;
  isBrowser: boolean | undefined;

  // Edit/View Modals
  showEditModal = false;
  showViewModal = false;
  selectedCandidate: any = null;
  candidateForm!: FormGroup;
  jobList: any[] = [];
  interviewRounds: string[] = [];
  interviewStageScores: { [key: string]: number | null } = {}; // Store scores for each round
  candidateStatusOptions: string[] = [];
  atsTrackerMessages: any = {};

  constructor(
    private trackerService: TrackerService,
    private emailTemplateService: EmailTemplateService,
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
      this.atsTrackerMessages = messages.ats_tracker || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.webUserId = user.id;
      this.adminUserId = user.admin_user_id;
    } else {
      console.warn("User data not found in localStorage. Cannot fetch tracker data.");
    }

    this.initForm();
    this.loadEmailedCandidates();
    this.candidateStatusOptions = ['on interview', 'selected', 'rejected', 'holded'];
    this.fetchTrackerData();
    this.loadEmailTemplates();
    this.loadJobList();
    this.initFilterForm();
    this.loadSavedColumnPreferences();
  }

  initForm(): void {
    this.candidateForm = this.fb.group({
      action: ['update'],
      id: [null],
      web_user_id: [this.webUserId || ''],
      // All fields will be readonly except interview_stages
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

  loadEmailedCandidates(): void {
    const key = `emailed_candidates_${this.adminUserId}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        const ids = JSON.parse(stored);
        this.emailedCandidateIds = new Set(ids);
      } catch (e) {
        console.error('Error parsing emailed candidates:', e);
      }
    }
  }

  saveEmailedCandidates(): void {
    const key = `emailed_candidates_${this.adminUserId}`;
    localStorage.setItem(key, JSON.stringify(Array.from(this.emailedCandidateIds)));
  }

  loadEmailTemplates(): void {
    if (!this.adminUserId) {
      console.warn("adminUserId is not set. Cannot fetch email templates.");
      return;
    }

    this.emailTemplateService.getEmailTemplates(this.adminUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success' && response.data.grouped) {
          this.emailTemplatesByType = response.data.grouped;
          this.availableTemplateTypes = Object.keys(this.emailTemplatesByType);
        } else {
          console.error('Failed to load email templates:', response.message);
          this.toastr.error(this.atsTrackerMessages.load_templates_failure || 'Failed to load email templates', 'Error');
        }
      },
      error: (error) => {
        console.error('Error loading email templates:', error);
        this.toastr.error(this.atsTrackerMessages.load_templates_failure || 'Error loading email templates', 'Error');
      }
    });
  }

  selectTemplate(template: any): void {
    this.selectedTemplate = template;
    this.emailSubject = template.subject;
    this.emailBody = template.body;
    this.showTemplatesDropdown = false;
  }

  onTemplateTypeChange(type: string): void {
    this.currentTab = type as 'Interview' | 'Test' | 'Rejection';
    this.currentTemplatesList = this.emailTemplatesByType[type] || [];
    this.selectedTemplate = null;
    this.emailSubject = '';
    this.emailBody = '';
    this.showTemplatesDropdown = false;
  }

  toggleCandidateSelection(candidateId: number, candidateEmail: string): void {
    if (this.selectedCandidates.has(candidateId)) {
      this.selectedCandidates.delete(candidateId);
      this.candidateSelectionMap[candidateId] = false;
      this.emailBatches = this.emailBatches.filter(b => b.candidateId !== candidateId);
    } else {
      this.selectedCandidates.add(candidateId);
      this.candidateSelectionMap[candidateId] = true;
    }
    this.updateToEmails();
  }

  updateToEmails(): void {
    const selectedEmails: string[] = [];
    this.candidates.forEach(candidate => {
      if (this.selectedCandidates.has(candidate.id)) {
        selectedEmails.push(candidate.email);
      }
    });
    this.toEmails = selectedEmails.join('; ');
  }

  isCandidateSelected(candidateId: number): boolean {
    return this.selectedCandidates.has(candidateId);
  }

  fetchTrackerData(): void {
    if (!this.webUserId) return;

    // Remove the 'this.filters' argument if the API doesn't need strict server-side filtering anymore
    // or pass an empty object if required: this.trackerService.getTrackerData(this.webUserId, {}).subscribe(...)
    this.trackerService.getTrackerData(this.webUserId, {}).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data;

          this.totalResumeDownloaded = data.total_resume_downloaded;
          this.totalAbove80 = data.total_above_80;
          this.totalBetween50_80 = data.total_between_50_80;
          this.totalBelow40 = data.total_below_40;

          // Combine Logic (Same as before)
          let combinedCandidates: any[] = [];
          this.resumeDownloadedList = data.resume_downloaed_list || [];
          this.above80List = data.above_80_list || [];
          this.between50_80List = data.between_50_80_list || [];
          this.below40List = data.below_40_list || [];

          const candidateMap = new Map();
          [...this.resumeDownloadedList, ...this.above80List, ...this.between50_80List, ...this.below40List].forEach(candidate => {
            const key = candidate.email || candidate.id;
            if (!candidateMap.has(key)) {
              candidateMap.set(key, this.normalizeCandidate(candidate));
            }
          });

          combinedCandidates = Array.from(candidateMap.values());

          if (combinedCandidates.length === 0 && data.candidates && data.candidates.length > 0) {
            combinedCandidates = data.candidates.map((c: any) => this.normalizeCandidate(c));
          }

          this.allCandidates = combinedCandidates;

          // INITIALIZE DISPLAY LIST
          this.filteredCandidatesForDisplay = [...this.allCandidates];

          // Remove calls to populateFilterOptions or applyLocalFilters that used the old dropdowns
        } else {
          this.toastr.error(this.atsTrackerMessages.fetch_data_failure || 'Failed to fetch tracker data');
        }
      },
      error: (error) => {
        console.error(error);
      }
    });
  }


  /**
   * Normalize candidate data to ensure consistent structure
   */
  normalizeCandidate(candidate: any): any {
    return {
      id: candidate.id || Math.random(),
      name: candidate.name || candidate.candidate_name || candidate.emp_name || 'Unknown',
      email: candidate.email,
      email_status: candidate.email_status || 'not_sent',
      experience: candidate.total_experience || candidate.experience || 'N/A',
      location: candidate.current_location || candidate.location || 'N/A',
      role: candidate.job_title || candidate.role || 'N/A',
      ats_score: candidate.ats_score || 0,
      test_score: candidate.test_score || null, // Add test_score from candidate_test_credentials
      ...candidate // Keep all original fields
    };
  }

  populateFilterOptions(candidates: any[]): void {
    this.filterOptions.names = this.getUniqueValues(candidates, 'name');
    this.filterOptions.roles = this.getUniqueValues(candidates, 'role');
    this.filterOptions.experiences = this.getUniqueValues(candidates, 'experience');
    this.filterOptions.ats_scores = this.getUniqueValues(candidates, 'ats_score').map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b);
    this.filterOptions.locations = this.getUniqueValues(candidates, 'location');
  }

  getUniqueValues(array: any[], key: string): any[] {
    return [...new Set(array.map(item => item[key]).filter(value => value !== null && value !== undefined && value !== ''))].sort();
  }

  applyLocalFilters(): void {
    let filtered = [...this.allCandidates];

    if (this.filters.role) {
      filtered = filtered.filter(candidate => candidate.role === this.filters.role);
    }

    if (this.filters.experience) {
      filtered = filtered.filter(candidate => candidate.experience === this.filters.experience);
    }

    if (this.filters.ats_score) {
      const score = Number(this.filters.ats_score);
      if (!isNaN(score)) {
        filtered = filtered.filter(candidate => candidate.ats_score === score);
      }
    }

    if (this.filters.location) {
      filtered = filtered.filter(candidate => candidate.location === this.filters.location);
    }

    if (this.filters.name) {
      filtered = filtered.filter(candidate => candidate.name === this.filters.name);
    }

    this.candidates = filtered;
  }

  applyFilters(): void {
    this.applyLocalFilters();
  }

  clearFilters(): void {
    this.filters = {
      role: '',
      experience: '',
      name: '',
      ats_score: '',
      location: ''
    };
    this.fetchTrackerData();
  }

  openPopup() {
    this.showModal = true;
    this.showEmailComposer = false;
    this.emailBatches = [];
  }

  closePopup() {
    this.showModal = false;
    this.showEmailComposer = false;
    this.currentTab = 'Interview';
    this.selectedTemplate = null;
    this.showTemplatesDropdown = false;
    this.emailSubject = '';
    this.emailBody = '';
    this.toEmails = '';
    this.selectedCandidates.clear();
    this.candidateSelectionMap = {};
    this.emailBatches = [];
    this.batchEditIndex = null;
  }

  submitSchedule() {
    if (this.selectedCandidates.size === 0) {
      this.toastr.warning(this.atsTrackerMessages.select_candidate_warning || 'Please select at least one candidate', 'No Selection');
      return;
    }

    if (this.interview.type === 'Online') {
      this.showEmailComposer = true;
      this.initializeEmailBatches();
    } else {
      this.sendInterviewDetails();
    }
  }

  sendInterviewDetails(): void {
    const selectedEmails: string[] = [];
    this.candidates.forEach(candidate => {
      if (this.selectedCandidates.has(candidate.id)) {
        selectedEmails.push(candidate.email);
      }
    });

    if (selectedEmails.length === 0) {
      this.toastr.error(this.atsTrackerMessages.no_candidates_error || 'No candidates selected', 'Error');
      return;
    }

    const payload = {
      admin_user_id: this.adminUserId,
      recipients: selectedEmails,
      subject: `Interview Scheduled - ${this.interview.stage}`,
      body: `Interview Details:\nStage: ${this.interview.stage}\nType: ${this.interview.type}\nDate & Time: ${this.interview.datetime}\nLocation: ${this.interview.location}\nInterviewers: ${this.interview.interviewers}`,
      type: 'Interview'
    };

    this.emailTemplateService.sendEmail(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success' || response.status === 'Partial Success') {
          this.toastr.success(this.atsTrackerMessages.schedule_success || 'Interview scheduled successfully!', 'Success');

          this.selectedCandidates.forEach(candidateId => {
            this.emailedCandidateIds.add(candidateId);
          });
          this.saveEmailedCandidates();
          this.closePopup();
        } else {
          this.toastr.error((this.atsTrackerMessages.schedule_failure || 'Failed to schedule interview') + ': ' + response.message, 'Error');
        }
      },
      error: (error) => {
        console.error('Error scheduling interview:', error);
        this.toastr.error(this.atsTrackerMessages.schedule_error || 'Error scheduling interview', 'Error');
      }
    });
  }

  initializeEmailBatches(): void {
    this.emailBatches = [];
    this.candidates.forEach(candidate => {
      if (this.selectedCandidates.has(candidate.id)) {
        this.emailBatches.push({
          candidateId: candidate.id,
          candidateName: candidate.name,
          candidateEmail: candidate.email,
          templateType: 'Interview',
          subject: '',
          body: ''
        });
      }
    });
    this.currentTab = 'Interview';
  }

  changeTab(tab: string) {
    this.currentTab = tab as 'Interview' | 'Test' | 'Rejection';
  }

  editBatch(index: number): void {
    this.batchEditIndex = index;
    const batch = this.emailBatches[index];
    this.currentTab = batch.templateType;
    this.emailSubject = batch.subject;
    this.emailBody = batch.body;
  }

  saveBatch(): void {
    if (this.batchEditIndex !== null) {
      this.emailBatches[this.batchEditIndex].templateType = this.currentTab;
      this.emailBatches[this.batchEditIndex].subject = this.emailSubject;
      this.emailBatches[this.batchEditIndex].body = this.emailBody;
      this.batchEditIndex = null;
      this.emailSubject = '';
      this.emailBody = '';
    }
  }

  cancelEdit(): void {
    this.batchEditIndex = null;
    this.emailSubject = '';
    this.emailBody = '';
  }

  nextBatchEdit(): void {
    if (this.batchEditIndex !== null && this.batchEditIndex < this.emailBatches.length - 1) {
      this.saveBatch();
      this.editBatch(this.batchEditIndex + 1);
    }
  }

  openCardDetailsPopup(cardType: string) {
    this.showCardDetailsModal = true;
    this.modalCurrentPage = 1;
    switch (cardType) {
      case 'resumeDownloaded':
        this.cardDetailsTitle = 'Resume Downloaded Candidates';
        this.currentCardCandidates = this.resumeDownloadedList;
        break;
      case 'above80':
        this.cardDetailsTitle = 'Candidates with Above 80% Score';
        this.currentCardCandidates = this.above80List;
        break;
      case 'between50_80':
        this.cardDetailsTitle = 'Candidates with Between 50% - 80% Score';
        this.currentCardCandidates = this.between50_80List;
        break;
      case 'below40':
        this.cardDetailsTitle = 'Candidates with Below 40% Score';
        this.currentCardCandidates = this.below40List;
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
    this.modalCurrentPage = 1;
  }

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

  toggleAllCandidates(): void {
    const selectAllCheckbox = document.getElementById('selectAll') as HTMLInputElement;

    if (selectAllCheckbox.checked) {
      this.candidates.forEach(candidate => {
        this.selectedCandidates.add(candidate.id);
        this.candidateSelectionMap[candidate.id] = true;
      });
    } else {
      this.selectedCandidates.clear();
      this.candidateSelectionMap = {};
    }

    this.updateToEmails();
  }

  isBatchComplete(batch: EmailBatch): boolean {
    return !!(batch.subject && batch.body);
  }

  getCompletionPercentage(): number {
    if (this.emailBatches.length === 0) return 0;
    const completed = this.emailBatches.filter(b => b.subject && b.body).length;
    return (completed / this.emailBatches.length) * 100;
  }

  getCompletedCount(): number {
    return this.emailBatches.filter(b => b.subject && b.body).length;
  }

  hasIncompleteBatches(): boolean {
    return this.emailBatches.some(b => !b.subject || !b.body);
  }

  getEmailPreview(batch: EmailBatch): string {
    let preview = batch.body;

    if (batch.templateType === 'Test') {
      const placeholder = `[Credentials will be auto-generated: userId & password]`;
      preview = preview + '\n\n---\n' + placeholder;
    }

    return preview;
  }

  getTemplateHelpText(): string {
    const baseHelp = `
Available placeholders:
- {{candidateName}} - Candidate name
- {{candidateEmail}} - Candidate email address
  `;

    if (this.currentTab === 'Test') {
      return baseHelp + `
- {{userId}} - Auto-generated Test ID (e.g., TEST000001)
- {{password}} - Auto-generated password (6-8 digit)

These credentials are generated automatically when the email is sent.`;
    }

    return baseHelp;
  }

  applyTemplateToCurrentBatch(template: any): void {
    if (this.batchEditIndex !== null) {
      const batch = this.emailBatches[this.batchEditIndex];

      const candidateName = batch.candidateName || 'Candidate';
      const candidateEmail = batch.candidateEmail || '';

      let processedSubject = template.subject;
      let processedBody = template.body;

      const placeholders = {
        '{{candidateName}}': candidateName,
        '{{candidateEmail}}': candidateEmail
      };

      Object.keys(placeholders).forEach(placeholder => {
        processedSubject = processedSubject.replace(
          new RegExp(placeholder, 'g'),
          placeholders[placeholder as keyof typeof placeholders]
        );
        processedBody = processedBody.replace(
          new RegExp(placeholder, 'g'),
          placeholders[placeholder as keyof typeof placeholders]
        );
      });

      this.emailSubject = processedSubject;
      this.emailBody = processedBody;
      this.showTemplatesDropdown = false;
    }
  }

  getTemplatePreview(template: any): string {
    if (this.batchEditIndex === null) {
      return template.body;
    }

    const batch = this.emailBatches[this.batchEditIndex];
    const candidateName = batch.candidateName || 'Candidate';
    const candidateEmail = batch.candidateEmail || '';

    let preview = template.body;

    preview = preview.replace(/{{candidateName}}/g, candidateName);
    preview = preview.replace(/{{candidateEmail}}/g, candidateEmail);

    return preview;
  }

  getTemplateSubjectPreview(template: any): string {
    if (this.batchEditIndex === null) {
      return template.subject;
    }

    const batch = this.emailBatches[this.batchEditIndex];
    const candidateName = batch.candidateName || 'Candidate';
    const candidateEmail = batch.candidateEmail || '';

    let preview = template.subject;

    preview = preview.replace(/{{candidateName}}/g, candidateName);
    preview = preview.replace(/{{candidateEmail}}/g, candidateEmail);

    return preview;
  }

  toggleTemplatesDropdown(): void {
    this.showTemplatesDropdown = !this.showTemplatesDropdown;
    if (this.showTemplatesDropdown) {
      this.currentTemplatesList = this.emailTemplatesByType[this.currentTab] || [];

      this.currentTemplatesList = this.currentTemplatesList.map((template: any) => ({
        ...template,
        preview: this.getTemplatePreview(template),
        subjectPreview: this.getTemplateSubjectPreview(template)
      }));
    }
  }

  getCurrentTemplatesList(): any[] {
    const templates = this.emailTemplatesByType[this.currentTab] || [];

    if (this.batchEditIndex !== null) {
      const batch = this.emailBatches[this.batchEditIndex];
      return templates.map((template: any) => {
        let subjectPreview = template.subject;
        let bodyPreview = template.body;

        subjectPreview = subjectPreview.replace(/{{candidateName}}/g, batch.candidateName);
        subjectPreview = subjectPreview.replace(/{{candidateEmail}}/g, batch.candidateEmail);

        bodyPreview = bodyPreview.replace(/{{candidateName}}/g, batch.candidateName);
        bodyPreview = bodyPreview.replace(/{{candidateEmail}}/g, batch.candidateEmail);

        return {
          ...template,
          subjectPreview,
          bodyPreview
        };
      });
    }

    return templates;
  }

  sendSingleBatchEmail(batch: EmailBatch, index: number): void {
    if (!batch.subject || !batch.body) {
      this.toastr.warning(`Email ${index + 1}: ${this.atsTrackerMessages.email_incomplete_warning || 'Subject and body are required'}`, 'Incomplete Email');
      return;
    }

    const userData = this.getUserDataFromStorage();
    const hiringManagerName = userData.name || 'HR Team';

    let processedSubject = batch.subject;
    let processedBody = batch.body;

    const candidatePlaceholders = {
      '{{candidateName}}': batch.candidateName,
      '{{candidateEmail}}': batch.candidateEmail,
      '{{hiringManagerName}}': hiringManagerName
    };

    Object.keys(candidatePlaceholders).forEach(placeholder => {
      processedSubject = processedSubject.replace(
        new RegExp(placeholder, 'g'),
        candidatePlaceholders[placeholder as keyof typeof candidatePlaceholders]
      );
      processedBody = processedBody.replace(
        new RegExp(placeholder, 'g'),
        candidatePlaceholders[placeholder as keyof typeof candidatePlaceholders]
      );
    });

    const emailPayload = {
      admin_user_id: this.adminUserId,
      recipients: [batch.candidateEmail],
      subject: processedSubject,
      body: processedBody,
      type: batch.templateType
    };


    this.emailTemplateService.sendEmail(emailPayload).subscribe({
      next: (response) => {
        if (response.status === 'Success' || response.status === 'Partial Success') {


          const candidate = this.candidates.find(c => c.id === batch.candidateId);
          if (candidate) {
            candidate.email_status = 'sent';
          }

          this.emailedCandidateIds.add(batch.candidateId);
          this.saveEmailedCandidates();

          if (index === this.emailBatches.length - 1) {
            this.toastr.success(`All ${this.emailBatches.length} ${this.atsTrackerMessages.email_batch_success || 'emails sent successfully!'}`, 'Success');
            this.closePopup();
          }
        } else {
          console.warn(`Failed to send email:`, response.message);
          this.toastr.error(`${this.atsTrackerMessages.email_send_failure || 'Failed to send email to'} ${batch.candidateName}`, 'Error');
        }
      },
      error: (error) => {
        console.error(`Error sending email:`, error);
        this.toastr.error(`${this.atsTrackerMessages.email_send_error || 'Error sending email to'} ${batch.candidateName}`, 'Error');

        const candidate = this.candidates.find(c => c.id === batch.candidateId);
        if (candidate) {
          candidate.email_status = 'failed';
        }
      }
    });
  }

  private getUserDataFromStorage(): any {
    try {
      const userData = localStorage.getItem('userData');
      if (userData) {
        return JSON.parse(userData);
      }
    } catch (e) {
      console.error('Error parsing userData from localStorage:', e);
    }

    return {
      name: 'HR Team'
    };
  }

  sendAllBatchEmails() {
    const invalidBatches = this.emailBatches.filter(
      b => !b.subject || !b.body || !b.candidateEmail
    );

    if (invalidBatches.length > 0) {
      this.toastr.warning(this.atsTrackerMessages.email_incomplete_data || 'Please fill in subject and body for all candidates', 'Incomplete Data');
      return;
    }


    this.emailBatches.forEach((batch, index) => {
      this.sendSingleBatchEmail(batch, index);
    });
  }

  // Open Edit Modal
  // In AtsTrackerComponent class

  openEditModal(candidate: any): void {
    const candidateId = candidate?.id || candidate?.candidate_id;
    if (!candidateId) {
      this.toastr.error(this.atsTrackerMessages.edit_identifier_error || 'Unable to edit candidate without an identifier.');
      return;
    }

    this.selectedCandidate = { ...candidate, id: candidateId };

    // Find job to get interview rounds
    const job = this.jobList.find(j => j.job_id == candidate.job_id);
    this.interviewRounds = job?.rounds || [];

    // Parse existing interview stages with scores
    this.parseInterviewStages(candidate.interview_stages);

    // Populate form
    const candidateData = { ...candidate, id: candidateId };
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

      // *** FIX: Force lowercase to match HTML Select options ***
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

  // Open View Modal
  openViewModal(candidate: any): void {
    this.selectedCandidate = candidate;
    this.showViewModal = true;
  }

  // Close Modals
  closeEditModal(): void {
    this.showEditModal = false;
    this.selectedCandidate = null;
    this.interviewRounds = [];
    this.interviewStageScores = {};
    this.candidateForm.reset();
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedCandidate = null;
  }

  // Parse interview stages string to extract scores
  parseInterviewStages(stagesString: string): void {
    this.interviewStageScores = {};

    if (!stagesString) return;

    // Format: "FacetoFace: 85, Coding: 90" or "FacetoFace: sent, Coding: sent"
    const stagesArray = stagesString.split(',').map(s => s.trim());

    stagesArray.forEach(stageEntry => {
      if (stageEntry.includes(':')) {
        const [stageName, statusOrScore] = stageEntry.split(':').map(s => s.trim());
        const score = parseInt(statusOrScore);
        if (!isNaN(score)) {
          this.interviewStageScores[stageName] = score;
        } else {
          this.interviewStageScores[stageName] = null;
        }
      }
    });

    // Initialize scores for all rounds
    this.interviewRounds.forEach(round => {
      if (!this.interviewStageScores.hasOwnProperty(round)) {
        this.interviewStageScores[round] = null;
      }
    });
  }

  // Update interview stage score
  onStageScoreChange(stageName: string, scoreValue: string | number | null): void {
    if (scoreValue === null || scoreValue === undefined || scoreValue === '') {
      this.interviewStageScores[stageName] = null;
      return;
    }

    const score = typeof scoreValue === 'string' ? parseInt(scoreValue, 10) : scoreValue;

    // Validate score range
    if (isNaN(score) || score < 0 || score > 100) {
      this.interviewStageScores[stageName] = null;
      return;
    }

    this.interviewStageScores[stageName] = score;
  }

  // Build interview stages string from scores (for interview_stages column)
  buildInterviewStagesString(): string {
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

  // Build test_score string from scores (format: "FacetoFace: 26,Coding: 40,HR Screening: 50")
  buildTestScoreString(): string {
    const scoresArray: string[] = [];

    Object.keys(this.interviewStageScores).forEach(stageName => {
      const score = this.interviewStageScores[stageName];
      if (score !== null && score !== undefined) {
        scoresArray.push(`${stageName}: ${score}`);
      }
    });

    return scoresArray.join(','); // No spaces after comma
  }

  // Submit Edit Form
  submitEditForm(): void {
    if (this.candidateForm.invalid) {
      this.toastr.warning(this.atsTrackerMessages.validation_warning || "Please fill in all required fields (*).");
      this.candidateForm.markAllAsTouched();
      return;
    }

    if (!this.selectedCandidate?.id) {
      this.toastr.error(this.atsTrackerMessages.invalid_candidate_error || 'Invalid candidate selected.');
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
    formData.append('test_score', testScoreString); // For candidate_test_credentials table
    formData.append('candidate_status', this.candidateForm.get('candidate_status')?.value || '');

    // Include all existing candidate fields
    const candidate = this.selectedCandidate;
    if (candidate.candidate_name) formData.append('candidate_name', candidate.candidate_name);
    if (candidate.email) formData.append('email', candidate.email);
    if (candidate.mobile_number) formData.append('mobile_number', candidate.mobile_number);
    if (candidate.job_id) formData.append('job_id', String(candidate.job_id));
    if (candidate.job_title) formData.append('job_title', candidate.job_title);
    if (candidate.total_experience) formData.append('total_experience', candidate.total_experience);
    if (candidate.relevant_experience) formData.append('relevant_experience', candidate.relevant_experience);
    if (candidate.current_location) formData.append('current_location', candidate.current_location);
    if (candidate.preferred_location) formData.append('preferred_location', candidate.preferred_location);
    if (candidate.present_organisation) formData.append('present_organisation', candidate.present_organisation);
    if (candidate.organisation_type) formData.append('organisation_type', candidate.organisation_type || '');
    if (candidate.notice_period) formData.append('notice_period', candidate.notice_period);
    if (candidate.last_ctc) formData.append('last_ctc', candidate.last_ctc);
    if (candidate.exp_ctc) formData.append('exp_ctc', candidate.exp_ctc);
    if (candidate.offer_in_hand) formData.append('offer_in_hand', candidate.offer_in_hand || '');
    if (candidate.edu_qualification) formData.append('edu_qualification', candidate.edu_qualification);
    if (candidate.recruiter_name) formData.append('recruiter_name', candidate.recruiter_name);
    if (candidate.email_status) formData.append('email_status', candidate.email_status);
    if (candidate.dv_by) formData.append('dv_by', candidate.dv_by || '');
    if (candidate.acknowledgement) formData.append('acknowledgement', candidate.acknowledgement);
    if (candidate.interview_date) formData.append('interview_date', candidate.interview_date);
    if (candidate.feedback) formData.append('feedback', candidate.feedback || '');
    if (candidate.ats_score) formData.append('ats_score', String(candidate.ats_score));

    this.candidateService.saveCandidate(formData).subscribe({
      next: (response) => {
        this.toastr.success(this.atsTrackerMessages.update_success || 'Candidate updated successfully');
        this.closeEditModal();
        this.fetchTrackerData(); // Reload data
      },
      error: (error) => {
        console.error('Error updating candidate:', error);
        this.toastr.error(this.atsTrackerMessages.update_failure || 'Failed to update candidate');
      }
    });
  }

  // Get candidate rounds with scores for dropdown display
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

  // Get formatted stages display for table column (keeping for backward compatibility)
  getFormattedStages(candidate: any): string {
    const rounds = this.getCandidateRounds(candidate);
    if (rounds.length === 0) {
      return '-';
    }

    return rounds.map(round => {
      return round.score ? `${round.roundName}=${round.score}` : `${round.roundName}=empty`;
    }).join(', ');
  }

  initFilterForm(): void {
    // Only Optional Fields
    this.filterForm = this.fb.group({
      mobile_number_check: [false],
      total_experience_check: [false],
      relevant_experience_check: [false],
      present_organisation_check: [false],
      organisation_type_check: [false],
      current_location_check: [false], // Fixed column usually, but can be optional extra detail
      preferred_location_check: [false],
      notice_period_check: [false],
      last_ctc_check: [false],
      exp_ctc_check: [false],
      closed_ctc_check: [false],
      offer_in_hand_check: [false],
      edu_qualification_check: [false],
      recruiter_name_check: [false],
      email_status_check: [false],
      dv_by_check: [false],
      acknowledgement_check: [false],
      interview_date_check: [false],
      interview_stages_check: [false],
      ats_score_check: [false], // Can be optional if not fixed
      recruiter_score_check: [false],
      performance_score_check: [false],
      test_score_check: [false],
      feedback_check: [false],
      candidate_status_check: [false],
      created_at_check: [false],
      disposition_check: [false],
      process_check: [false]
    });
  }

  loadSavedColumnPreferences(): void {
    if (!this.isBrowser) return;
    const saved = localStorage.getItem('atsTrackerColumnPreferences');
    if (saved) {
      const prefs = JSON.parse(saved);
      Object.keys(prefs).forEach(key => {
        if (this.filterForm.get(key)) {
          this.filterForm.get(key)?.setValue(prefs[key]);
        }
      });
    }
    this.updateDynamicColumns();
  }

  saveColumnPreferences(): void {
    if (!this.isBrowser) return;
    const prefs: any = {};
    Object.keys(this.filterForm.controls).forEach(key => {
      prefs[key] = this.filterForm.get(key)?.value;
    });
    localStorage.setItem('atsTrackerColumnPreferences', JSON.stringify(prefs));
  }

  updateDynamicColumns(): void {
    this.activeFilterFields = [];
    const fieldMap: { [key: string]: string } = {
      'mobile_number_check': 'mobile_number',
      'total_experience_check': 'total_experience',
      'relevant_experience_check': 'relevant_experience',
      'present_organisation_check': 'present_organisation',
      'organisation_type_check': 'organisation_type',
      'current_location_check': 'current_location',
      'preferred_location_check': 'preferred_location',
      'notice_period_check': 'notice_period',
      'last_ctc_check': 'last_ctc',
      'exp_ctc_check': 'exp_ctc',
      'closed_ctc_check': 'closed_ctc',
      'offer_in_hand_check': 'offer_in_hand',
      'edu_qualification_check': 'edu_qualification',
      'recruiter_name_check': 'recruiter_name',
      'email_status_check': 'email_status',
      'dv_by_check': 'dv_by',
      'acknowledgement_check': 'acknowledgement',
      'interview_date_check': 'interview_date',
      'interview_stages_check': 'interview_stages',
      'ats_score_check': 'ats_score',
      'recruiter_score_check': 'recruiter_score',
      'performance_score_check': 'performance_score',
      'test_score_check': 'test_score',
      'feedback_check': 'feedback',
      'candidate_status_check': 'candidate_status',
      'created_at_check': 'created_at',
      'disposition_check': 'disposition',
      'process_check': 'process'
    };

    Object.keys(this.filterForm.controls).forEach(key => {
      if (this.filterForm.get(key)?.value) {
        this.activeFilterFields.push(fieldMap[key]);
      }
    });
  }

  toggleColumn(field: string): void {
    // Logic handled by form change, just update array
  }

  applyColumnFilters(): void {
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showFilterModal = false;
    this.toastr.success(this.atsTrackerMessages.columns_updated || 'Columns updated');
  }

  resetColumnFilters(): void {
    this.initFilterForm(); // Reset form to initial state (all false)
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showFilterModal = false;
    this.toastr.info(this.atsTrackerMessages.columns_reset || 'Columns reset');
  }

  closeFilterModal(): void {
    this.showFilterModal = false;
  }


  // 3. SEARCH FUNCTIONALITY
  onSearchInputChange(): void {
    const query = this.searchQuery.toLowerCase().trim();

    if (!query) {
      this.filteredCandidatesForDisplay = [...this.allCandidates];
      this.currentPage = 1;
      return;
    }

    this.filteredCandidatesForDisplay = this.allCandidates.filter(candidate => {
      // Helper function to safely check inclusion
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
        matches(candidate.present_organisation) ||
        matches(candidate.recruiter_name) ||
        matches(candidate.ats_score) ||
        matches(candidate.candidate_status) ||
        matches(candidate.job_id) ||
        matches(candidate.disposition)
      );
    });

    this.currentPage = 1; // Reset pagination on search
  }
}
