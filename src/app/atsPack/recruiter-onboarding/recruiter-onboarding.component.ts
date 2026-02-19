import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, PercentPipe } from '@angular/common';
import { OnboardingService } from '../../servicesFiles/atspack/onboarding.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';


@Component({
  selector: 'app-recruiter-onboarding',
  standalone: false,
  templateUrl: './recruiter-onboarding.component.html',
  styleUrls: ['./recruiter-onboarding.component.scss'], // Ensure this file exists
  providers: [PercentPipe] // Make sure PercentPipe is still provided
})
export class RecruiterOnboardingComponent implements OnInit {

  //new variable
  searchQuery: string = '';
  filteredCandidatesForDisplay: any[] = [];

  // 1. Column Selection Properties
  columnForm!: FormGroup;
  showColumnModal = false;
  activeFilterFields: string[] = [];

  // Map JSON keys to Display Names (Expanded based on your JSON)
  columnDisplayNames: { [key: string]: string } = {
    'mobile_number': 'Mobile Number',
    'email': 'Email',
    'total_experience': 'Total Exp',
    'relevant_experience': 'Relevant Exp',
    'present_organisation': 'Current Org',
    'organisation_type': 'Org Type',
    'current_location': 'Current Loc',
    'preferred_location': 'Preferred Loc',
    'notice_period': 'Notice Period',
    'last_ctc': 'Last CTC',
    'exp_ctc': 'Expected CTC',
    'closed_ctc': 'Closed CTC',
    'offer_in_hand': 'Offer in Hand',
    'edu_qualification': 'Education',
    'recruiter_name': 'Recruiter',
    'email_status': 'Email Status',
    'dv_by': 'DV By',
    'acknowledgement': 'Acknowledgement',
    'interview_date': 'Interview Date',
    'interview_stages': 'Stages',
    'ats_score': 'ATS Score',
    'recruiter_score': 'Recruiter Score',
    'performance_score': 'Performance Score',
    'feedback': 'Feedback',
    'created_at': 'Created At'
  };



  webUserId!: number;
  isBrowser: boolean | undefined;

  totalEmployees: number = 0;
  total_awaiting_employment: number = 0;
  offerAcceptanceRate: number = 0; // Stored as a decimal
  pipelineConversionRate: number = 0; // Stored as a decimal

  candidates: any[] = []; // This will contain candidates with ats_score, overall_score, contact
  allCandidates: any[] = []; // Used for filtering

  filters = {
    name: '',
    role: '',
    status: ''
  };

  filterOptions = {
    names: <string[]>[],
    roles: <string[]>[],
    statuses: <string[]>[]
  };

  // For view modal
  showViewModal = false;
  selectedCandidate: any = null;
  recruiterOnboardingMessages: any = {};

  constructor(
    private onboardingService: OnboardingService,
    private toastr: ToastrService,
    private fb: FormBuilder,
    private globalMessageService: GlobalMessageService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit(): void {
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (!this.isBrowser) return;

    this.globalMessageService.messages$.subscribe(messages => {
      this.recruiterOnboardingMessages = messages.recruiter_onboarding || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        // Use the same logic as interview/hiring component - try multiple ID fields
        this.webUserId = user.id || user.web_user_id || user.admin_user_id;
        if (!this.webUserId) {
          console.error("webUserId not found in user data. User object:", user);
          this.toastr.error(this.recruiterOnboardingMessages.user_id_missing || 'User ID not found. Please log in again.');
          return;
        }
        this.loadOnboardingData();
        this.initColumnForm();
        this.loadSavedColumnPreferences();
      } catch (e) {
        console.error("Failed to parse user data from localStorage", e);
      }
    } else {
      console.warn("User data not found in localStorage. Cannot fetch onboarding statistics.");
    }
  }

  //old code
  // loadOnboardingData(): void {
  //   if (!this.webUserId) {
  //     console.warn("webUserId is not set. Cannot load onboarding data.");
  //     return;
  //   }

  //   this.onboardingService.getOnboardingData(this.webUserId).subscribe({
  //     next: (response) => {
  //       if (response.status === 'Success') {
  //         const data = response.data || {};
  //         const onboardingCandidates = Array.isArray(data.candidates) ? data.candidates : [];

  //         const normalizedCandidates = onboardingCandidates
  //           .map((candidate: any) => this.normalizeCandidate(candidate))
  //           .filter((candidate: any) => {
  //             const hasClosedCtc = candidate.closed_ctc !== null &&
  //                                  candidate.closed_ctc !== undefined &&
  //                                  String(candidate.closed_ctc).trim() !== '';
  //             const isSelected = (candidate.candidate_status || candidate.hiring_status || '').toLowerCase() === 'selected';
  //             return isSelected && hasClosedCtc;
  //           });

  //         this.allCandidates = normalizedCandidates;
  //         this.populateFilterOptions(this.allCandidates);
  //         this.applyLocalFilters();

  //         this.totalEmployees = data.total_employees || normalizedCandidates.length;
  //         this.total_awaiting_employment = data.total_awaiting_employment || normalizedCandidates.length;
  //       } else {
  //         console.error('API Error:', response.message);
  //         alert('Failed to fetch onboarding data: ' + response.message);
  //       }
  //     },
  //     error: (error) => {
  //       console.error('HTTP Error fetching onboarding data:', error);
  //     }
  //   });
  // }

  //new code
  loadOnboardingData(): void {
    if (!this.webUserId) {
      console.warn("webUserId is not set. Cannot load onboarding data.");
      return;
    }

    this.onboardingService.getOnboardingData(this.webUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const data = response.data || {};
          const onboardingCandidates = Array.isArray(data.candidates) ? data.candidates : [];

          const normalizedCandidates = onboardingCandidates
            .map((candidate: any) => this.normalizeCandidate(candidate))
            .filter((candidate: any) => {
              const hasClosedCtc = candidate.closed_ctc !== null &&
                candidate.closed_ctc !== undefined &&
                String(candidate.closed_ctc).trim() !== '';
              const isSelected = (candidate.candidate_status || candidate.hiring_status || '').toLowerCase() === 'selected';
              return isSelected && hasClosedCtc;
            });

          this.allCandidates = normalizedCandidates;

          // === NEW: Initialize Display Array ===
          this.filteredCandidatesForDisplay = [...this.allCandidates];
          this.candidates = [...this.allCandidates]; // Keep for compatibility

          this.totalEmployees = data.total_employees || normalizedCandidates.length;
          this.total_awaiting_employment = data.total_awaiting_employment || normalizedCandidates.length;

          this.populateFilterOptions(this.allCandidates);
          // Removed: this.applyLocalFilters(); -> Search handles filtering now
        } else {
          console.error('API Error:', response.message);
          this.toastr.error((this.recruiterOnboardingMessages.fetch_failure || 'Failed to fetch onboarding data') + ': ' + response.message);
        }
      },
      error: (error) => {
        console.error('HTTP Error fetching onboarding data:', error);
      }
    });
  }

  // 2. SEARCH LOGIC
  onSearchInputChange(): void {
    const query = this.searchQuery.toLowerCase().trim();

    if (!query) {
      this.filteredCandidatesForDisplay = [...this.allCandidates];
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
        matches(candidate.recruiter_name) ||
        matches(candidate.candidate_status) ||
        matches(candidate.job_id) ||
        matches(candidate.closed_ctc)
      );
    });
  }

  // Normalize candidate data to match interview format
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
      overall_score: candidate.performance_score || candidate.overall_performance_score || null,
      ...candidate // Keep all original fields
    };
  }

  // Calculate statistics from candidates
  calculateStats(candidates: any[]): void {
    // Total employees - all selected candidates in onboarding
    this.totalEmployees = candidates.length;

    // Total awaiting employment - all selected candidates (since only selected candidates are shown)
    this.total_awaiting_employment = candidates.filter(c => c.candidate_status === 'selected').length;

    // Calculate offer acceptance rate and pipeline conversion rate if needed
    // These might need to be calculated differently based on your business logic
    this.offerAcceptanceRate = 0;
    this.pipelineConversionRate = 0;
  }

  populateFilterOptions(candidates: any[]): void {
    this.filterOptions.names = this.getUniqueValues(candidates, 'candidate_name');
    this.filterOptions.roles = this.getUniqueValues(candidates, 'role');
    // Only show 'selected' as status option since only selected candidates appear in onboarding
    this.filterOptions.statuses = ['selected'];
  }

  getUniqueValues(array: any[], key: string): any[] {
    if (!array || array.length === 0) {
      return [];
    }
    const values = array.map(item => item[key]).filter(value => value !== null && value !== undefined && value !== '');
    return [...new Set(values)].sort((a, b) => {
      const strA = String(a).toLowerCase();
      const strB = String(b).toLowerCase();
      return strA.localeCompare(strB);
    });
  }

  applyLocalFilters(): void {
    let filtered = [...this.allCandidates];

    if (this.filters.name) {
      filtered = filtered.filter(candidate =>
        (candidate.candidate_name || candidate.name) &&
        (candidate.candidate_name || candidate.name).toLowerCase().includes(this.filters.name.toLowerCase())
      );
    }

    if (this.filters.role) {
      filtered = filtered.filter(candidate =>
        (candidate.role || candidate.job_title) &&
        (candidate.role || candidate.job_title).toLowerCase() === this.filters.role.toLowerCase()
      );
    }

    if (this.filters.status) {
      filtered = filtered.filter(candidate =>
        (candidate.candidate_status || candidate.hiring_status) &&
        (candidate.candidate_status || candidate.hiring_status).toLowerCase() === this.filters.status.toLowerCase()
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
      role: '',
      status: ''
    };
    this.applyLocalFilters();
  }

  openViewModal(candidate: any): void {
    this.selectedCandidate = candidate;
    this.showViewModal = true;
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedCandidate = null;
  }

  //new code

  initColumnForm(): void {
    // Initialize all optional columns (Default: false to keep view clean, or set true for specific ones)
    this.columnForm = this.fb.group({
      mobile_number_check: [false],      // Commonly needed
      email_check: [false],
      total_experience_check: [false],
      relevant_experience_check: [false],
      present_organisation_check: [false],
      organisation_type_check: [false],
      current_location_check: [false],
      preferred_location_check: [false],
      notice_period_check: [false],      // Commonly needed
      last_ctc_check: [false],
      exp_ctc_check: [false],
      closed_ctc_check: [false],        // Matches JSON field
      offer_in_hand_check: [false],
      edu_qualification_check: [false],
      recruiter_name_check: [false],
      email_status_check: [false],
      dv_by_check: [false],
      acknowledgement_check: [false],
      interview_date_check: [false],
      interview_stages_check: [false],
      ats_score_check: [false],
      recruiter_score_check: [false],
      performance_score_check: [false],
      feedback_check: [false],
      created_at_check: [false]
    });
  }

  loadSavedColumnPreferences(): void {
    if (!this.isBrowser) return;
    const saved = localStorage.getItem('recruiterOnboardingColumns');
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

  saveColumnPreferences(): void {
    if (!this.isBrowser) return;
    const prefs: any = {};
    Object.keys(this.columnForm.controls).forEach(key => {
      prefs[key] = this.columnForm.get(key)?.value;
    });
    localStorage.setItem('recruiterOnboardingColumns', JSON.stringify(prefs));
  }

  updateDynamicColumns(): void {
    this.activeFilterFields = [];

    // Map form controls to JSON keys
    const fieldMap: { [key: string]: string } = {
      'mobile_number_check': 'mobile_number',
      'email_check': 'email',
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
      'feedback_check': 'feedback',
      'created_at_check': 'created_at'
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
    this.toastr.success(this.recruiterOnboardingMessages.columns_updated || 'Columns updated successfully');
  }

  resetColumnFilters(): void {
    this.initColumnForm();
    this.updateDynamicColumns();
    this.saveColumnPreferences();
    this.showColumnModal = false;
    this.toastr.info(this.recruiterOnboardingMessages.columns_reset || 'Columns reset to default');
  }

}
