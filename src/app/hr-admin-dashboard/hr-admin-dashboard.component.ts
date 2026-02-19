import { Component, OnInit, OnDestroy, ViewChild, Inject, PLATFORM_ID, ElementRef, } from '@angular/core';
import * as Highcharts from 'highcharts';
import { PayrollViewService } from '../servicesFiles/payrollview.service';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { AttendanceService } from '../servicesFiles/attendance.service';
import { AuthService } from '../servicesFiles/auth.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Observable, forkJoin } from 'rxjs'; // Make sure forkJoin is imported
import { HrService } from '../servicesFiles/hr.service';
import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl, ValidatorFn, } from '@angular/forms';
import { ProfileService } from '../servicesFiles/profile.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import * as XLSX from 'xlsx';
import * as FileSaver from 'file-saver';
import { WebuserService } from '../servicesFiles/webuser.service';
import { OverviewService } from '../servicesFiles/overview.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { environment } from '../envirnomentFile/envirnoment';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

Highcharts.setOptions({
  time: { useUTC: false },
  chart: {
    style: { fontFamily: '"Quicksand", serif' },
  },
  accessibility: { enabled: false },
} as unknown as Highcharts.Options);

@Component({
  selector: 'app-hr-admin-dashboard',
  standalone: false,
  templateUrl: './hr-admin-dashboard.component.html',
  styleUrls: ['./hr-admin-dashboard.component.scss'],
})
export class HrAdminDashboardComponent implements OnInit, OnDestroy {
  // UPDATED Properties for Card Counts
  totalEmployees: number = 0;
  totalAttendanceRecords: number | string = 0; // Allow string for "0/5" format
  totalLateArrivals: number = 0;
  totalPayrollRecords: number = 0; // This property will now be controlled automatically by the LoadingService


  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  getObjectKeys(obj: any): string[] {
    return obj ? Object.keys(obj) : [];
  }
  Object = Object;
  webUsers: any[] = [];
  assets: any[] = [];
  totalAssets = 0;
  message: string | null = null;
  isAssetsModalOpen: boolean = false;
  isEditModalOpen: boolean = false;
  isUpdating: boolean = false;
  editAssetForm: FormGroup;
  currentAsset: any = null;
  allAssets: any[] = [];
  assetCurrentPage: number = 1;
  assetItemsPerPage: number = 5;
  searchComponent: string = '';
  searchEmployee: string = '';
  selectedStatus: string = '';
  onboardingFileNames: { [key: string]: string } = {};
  uploadedFlags: { [key: string]: boolean } = {
    photo: false,
    pan: false,
    passbook: false,
    payslip: false,
    offer_letter: false,
    adhaar: false,
    close_letter: false
  };
  fileFields = [
    { name: 'photo', label: 'Photo' },
    { name: 'pan', label: 'PAN' },
    { name: 'passbook', label: 'Passbook' },
    { name: 'payslip', label: 'Payslip' },
    { name: 'offer_letter', label: 'Offer Letter' },
    { name: 'adhaar', label: 'Adhaar' },
    { name: 'close_letter', label: 'Close Letter' }
  ];
  recognitionForm!: FormGroup;
  displayBadges: any[] = [];
  isEditBadgeModalOpen = false;
  editingBadge: any = null;
  selectedEditImage: File | null = null;
  showDeleteConfirmation = false;
  teamLeads: any[] = [];
  selectedAccessLevels: string[] = [];
  availableAccessLevels: string[] = [
    'employee',
    'hr',
    'hr admin',
    'manager',
    'team lead',
    'management',
  ];
  userId!: number;
  attendanceData: any = null;
  attendanceViewData: any[] = [];
  bloodGroups: string[] = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  lateArrivalData: any = null;
  lateArrivalStats: any = {
    total_late_arrivals: 0,
    total_late_minutes: 0,
    average_late_minutes: 0,
    late_arrival_percentage: 0,
    late_arrivals_details: [],
  };
  allEmployeesLateData: any[] = [];
  allEmployeesLateStats: any = {
    total_employees: 0,
    total_late_arrivals: 0,
    total_late_minutes: 0,
    average_late_minutes: 0,
    employees_with_late_arrivals: 0,
  };
  isLoadingAllEmployees: boolean = false;
  allEmployeesError: string = '';
  activeTab: string = 'my-late-arrivals';
  lateArrivalFilters = {
    selectedMonth: 0,
    selectedYear: new Date().getFullYear(),
    employeeName: '',
    employeeId: '',
    startDate: '',
    endDate: '',
  };
  employeeCurrentPage: number = 1;
  attendanceCurrentPage: number = 1;
  hrEmployeesLateData: any[] = [];
  filteredHrEmployeesLateData: any[] = []; // Manager Section

  managerEmployeesLateData: any[] = [];
  filteredManagerEmployeesLateData: any[] = [];

  // Variables for System Access and Permissions (Integrated from webuser.component.ts)
  systemTypes: string[] = []; // hrms, ats
  hrmsAccess = ['employee', 'hr', 'hr admin', 'manager', 'tl', 'management'];
  atsAccess = ['recruiter', 'admin recruiter'];

  // --- NEW DROPDOWN PROPERTIES for Access Permissions ---
  isHrmsDropdownOpen: boolean = false;
  hrmsSearchText: string = '';
  filteredHrmsLevels: string[] = [];

  isAtsDropdownOpen: boolean = false;
  atsSearchText: string = '';
  filteredAtsLevels: string[] = [];

  selectedWebUser: any = null;
  selectedEmployeePayslips: any[] = [];
  selectedEmployeeName: string = '';
  selectedEmployeeEmail: string = ''; // NEW: track email for saveWebUser update
  allEmployeesFilterBy: string = 'name';
  allEmployeesSearchTerm: string = '';
  allEmployeesStartDate: string = '';
  allEmployeesEndDate: string = '';
  allEmployeesSelectedMonth: number = 0;
  allEmployeesSelectedYear: number = 0;
  allEmployeesCurrentPage: number = 1;
  allAttendanceData: any[] = [];
  filteredAttendanceData: any[] = [];
  isLoadingAttendance: boolean = false;
  showDeleteSkillPopup: boolean = false;
  skillToDeleteIndex: number | null = null;
  skillToDeletePayload: any = null;
  showDeleteExperiencePopup: boolean = false;
  experienceToDeleteIndex: number | null = null;
  experienceToDeletePayload: any = null;
  showDeleteEducationPopup: boolean = false;
  educationToDeleteIndex: number | null = null;
  educationToDeletePayload: any = null;
  attendanceError: string = '';

  attendanceFilterBy: string = 'name';
  attendanceSearchTerm: string = '';
  attendanceStartDate: string = '';
  attendanceEndDate: string = '';
  attendanceSelectedMonth: number = 0;
  attendanceSelectedYear: number = 0;
  filteredMyLateArrivals: any[] = [];
  filteredAllEmployeesLateData: any[] = [];
  lateArrivalYears: number[] = [];
  errorMessage: string = '';
  currentPage = 1;
  itemsPerPage = 5;
  graph: any[] = [];
  currentDate: string = '';
  Highcharts: typeof Highcharts = Highcharts;
  chartOptions: Highcharts.Options = {};
  currentTime: string = '';
  greeting: string = '';
  private intervalId: any;

  @ViewChild('attendanceModal') attendanceModal: any;
  @ViewChild('lateArrivalModal') lateArrivalModal: any;
  @ViewChild('limitModal') limitModal: any;
  limitErrorMessage: string = '';
  @ViewChild('allEmployeesAttendanceModal') allEmployeesAttendanceModal: any;
  @ViewChild('employeeAttendanceDetails') employeeAttendanceDetails: any;
  @ViewChild('allEmployeesModal') allEmployeesModal: any;
  @ViewChild('addEmployeeModal') addEmployeeModal: any;
  @ViewChild('employeeEditModal') employeeEditModal: any;
  @ViewChild('payrollModal') payrollModal: any;
  @ViewChild('updateModal') updateModal: any;
  private allEmployeesModalRef: NgbModalRef | null = null;
  private addEmployeeOrEditModalRef: NgbModalRef | null = null;
  private employeeEditModalRef: NgbModalRef | null = null;
  public employeeToEdit: any = null;
  payslipData: any = null;
  payrollSalaryComponents: {
    Earnings: { [key: string]: number };
    Deductions: { [key: string]: number };
  } | null = null;
  months = [
    { name: 'January', value: '01' },
    { name: 'February', value: '02' },
    { name: 'March', value: '03' },
    { name: 'April', value: '04' },
    { name: 'May', value: '05' },
    { name: 'June', value: '06' },
    { name: 'July', value: '07' },
    { name: 'August', value: '08' },
    { name: 'September', value: '09' },
    { name: 'October', value: '10' },
    { name: 'November', value: '11' },
    { name: 'December', value: '12' },
  ];

  allEmployeeNames: string[] = [];
  filteredNameSuggestions: string[] = [];
  showNameSuggestions: boolean = false;

  allAttendanceEmployeeNames: string[] = [];
  filteredAttendanceNameSuggestions: string[] = [];
  showAttendanceNameSuggestions: boolean = false;
  attendanceIdSearchTerm: string = '';
  attendanceDepartmentSearchTerm: string = '';

  allLateArrivalEmployeeNames: string[] = [];
  filteredLateArrivalNameSuggestions: string[] = [];
  showAllEmployeesNameSuggestions: boolean = false;

  allPayrollEmployeeNames: string[] = [];
  filteredPayrollNameSuggestions: string[] = [];
  showPayrollNameSuggestions: boolean = false;
  togglingUserId: number | null = null;
  years: number[] = [];
  selectedMonth: number = 0;
  selectedYear: number = 0;
  filteredDays: any[] = [];
  filterStartDate: string = '';
  filterEndDate: string = '';
  selectedEmployee: any = null;
  allEmployeesList: any[] = [];
  isLoadingAllEmployeesList: boolean = false;
  allEmployeesListError: string = '';
  editingEmployee: any = null;
  profileData: any = null;
  isEditing = false;
  isAboutEditing = false;
  isSkillEditing = false;
  isOnboardEditing = false;
  isEmploymentEditing = false;
  isExperienceEditing = false;
  isEducationEditing = false;
  isPayrollEditing = false;
  editingEducationIndex: number | null = null;
  editingExperienceIndex: number | null = null;
  profileForm: FormGroup;
  aboutForm: FormGroup;
  skillForm: FormGroup;
  onboardForm: FormGroup;
  onexperienceForm: FormGroup;
  educationForm: FormGroup;
  employmentForm!: FormGroup;
  payrollForm: FormGroup;
  employeeFilterRole: string = '';
  employeeFilterName: string = '';
  employeeFilterId: string = '';
  employeeFilterDesignation: string = '';
  employeeFilterDepartment: string = '';
  filteredAllEmployeesList: any[] = [];
  private namePattern = /^(?!.*\s{2,})[a-zA-Z]+(?:[ ,][a-zA-Z]+)*$/;
  private emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  private addressPattern = /^[a-zA-Z0-9\s.,'\/\\-]*$/;
  wordOnlyPattern = /^[a-zA-Z\s,]+$/;
  educationPattern = /^[a-zA-Z\s.,]+$/;
  yearOfPassingPattern = /^[0-9\-\/]+$/;
  numberDecimalPattern = /^[0-9]+(\.[0-9]{1,2})?$/;
  webUserData: any; // Added Payroll properties to resolve the error

  showPayrollPopup = false;
  allPayrollData: any[] = [];
  filteredPayrollData: any[] = [];
  isLoadingPayroll: boolean = false;
  payrollError: string = '';
  selectedPayroll: any = null;
  payrollSearchTerm: string = '';
  payrollEmpIdFilter: string = '';
  payrollStatusFilter: string = '';
  payrollMonthFilter: string = '';
  payrollYearFilter: string = '';
  allEarningComponents: string[] = [];
  allDeductionComponents: string[] = [];
  allEarningAtComponents: string[] = [];
  allDeductionAtComponents: string[] = [];
  payrollCurrentPage: number = 1;
  payrollItemsPerPage: number = 5; // New properties from webuser.component.ts

  addEmployeeForm: FormGroup;
  reportingManagers: any[] = [];
  currentUserId: number | null = null; // New properties from webuseremp.component.ts

  adminUserId!: number;
  webUserId!: number;
  userPerson: any;
  name: string = '';
  phone: string = '';
  email: string = '';
  department: string = '';
  netpay: string = '';
  ctc: string = '';
  profileFile: any = null;
  currentProfileUrl: string = '';
  selectedFilePreview: string | null = null;
  payrollList: { salary_component: string; amount: number; type: string }[] =
    [];
  error: string | null = null;
  successMessage: string | null = null;
  isSubmitting: boolean = false;
  activeEmployeeTab: 'add' | 'edit' = 'add'; // ======================================================= // == PROPERTIES FOR RECOGNITION BADGE MANAGEMENT == // =======================================================

  @ViewChild('badgeSlider') badgeSlider!: ElementRef;
  @ViewChild('wallBadgeSlider') wallBadgeSlider!: ElementRef;

  isModalOpen = false; // For the main recognition modal
  isRecognitionModalOpen = false;
  selectedUserId: number | null = null;


  // New Properties for the Dropdown and Emp ID Filter
  isAttendanceDropdownOpen: boolean = false;
  attendanceEmployeeSearchText: string = '';
  selectedAttendanceEmployees: any[] = [];
  filteredAttendanceEmployeesForDropdown: any[] = [];
  attendanceEmpIdFilter: string = '';

  // --- Properties for the "All Employees" Modal Dropdown ---
  isAllEmployeesDropdownOpen: boolean = false;
  allEmployeesSearchText: string = '';
  selectedAllEmployees: any[] = [];
  filteredAllEmployeesForDropdown: any[] = [];

  // --- Properties for the Late Arrival Modal ---
  isLateArrivalDropdownOpen: boolean = false;
  lateArrivalSearchText: string = '';
  selectedLateArrivalEmployees: any[] = [];
  filteredLateArrivalEmployeesForDropdown: any[] = [];
  uniqueLateArrivalEmployeeNames: any[] = [];
  lateArrivalDepartmentFilter: string = '';

  // New properties for the dropdown
  isPayrollDropdownOpen: boolean = false;
  payrollEmployeeSearchText: string = '';
  selectedPayrollEmployees: any[] = [];
  filteredPayrollEmployeesForDropdown: any[] = [];
  uniquePayrollEmployeeNames: any[] = [];

  hrAdminMessages: any = {};
  systemUsageStats: any = null;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private attendanceService: AttendanceService,
    private authService: AuthService,
    private modalService: NgbModal,
    private hrService: HrService,
    private formBuilder: FormBuilder,
    private fb: FormBuilder,
    private profileService: ProfileService,
    private http: HttpClient,
    private webuserService: WebuserService,
    private overviewService: OverviewService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private webUserEmpService: WebUserEmpService,
    private globalMessageService: GlobalMessageService,
    private payrollService: PayrollViewService
  ) {
    const today = new Date();
    this.currentDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    this.editAssetForm = this.formBuilder.group({
      emp_name: ['', [Validators.required, Validators.minLength(2)]],
      department: ['', [Validators.required]],
      components: ['', [Validators.required]],
      serial_number: ['', [Validators.required]],
      status: ['', [Validators.required]],
    });

    this.profileForm = this.fb.group({
      web_user_id: [''],
      first_name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(this.namePattern),
        ],
      ],
      last_name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(this.namePattern),
        ],
      ],
      dob: ['', [Validators.required, this.dobValidator()]],
      official_email: [
        '',
        [Validators.required, Validators.pattern(this.emailPattern)],
      ],
      address: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(255),
          Validators.pattern(this.addressPattern),
        ],
      ],
    });
    this.aboutForm = this.fb.group({
      web_user_id: [''],
      about: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(255),
          Validators.pattern(this.wordOnlyPattern),
        ],
      ],
    });
    this.skillForm = this.fb.group({
      web_user_id: [''],
      skills: this.fb.array([]),
    });
    this.onboardForm = this.fb.group({
      web_user_id: [''],
      welcome_email_sent: [''],
      scheduled_date: [''],
      photo: [''],
      pan: [''],
      passbook: [''],
      payslip: [''],
      offer_letter: [''],
      adhaar: [''],
      close_letter: [''],

    });
    this.onexperienceForm = this.fb.group({
      experiences: this.fb.array([]),
    });
    this.educationForm = this.fb.group({
      web_user_id: [''],
      educations: this.fb.array([]),
    });
    this.employmentForm = this.fb.group({
      department: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(100),
          this.englishLettersOnly,
        ],
      ],
      designation: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(100),
          this.englishLettersOnly,
        ],
      ],
      date_of_joining: [
        '',
        [Validators.required, this.dateOfJoiningValidator()],
      ],
      reporting_manager_name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(100),
          this.englishLettersOnly,
        ],
      ],
      emp_id: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(50),
          this.numbersAndLettersOnly,
          Validators.pattern(/^[a-zA-Z0-9\s]+$/),
        ],
      ],
    });
    this.payrollForm = this.fb.group({
      id: [null],
      payroll_id: [null],
      web_user_id: [''],
      date: ['', Validators.required],
      time: [''],
      month: ['', Validators.required],
      basic: [
        '',
        [Validators.required, Validators.pattern(this.numberDecimalPattern)],
      ],
      overtime: ['', Validators.pattern(this.numberDecimalPattern)],
      total_paid_days: [
        '',
        [Validators.required, Validators.pattern(/^[0-9]+$/)],
      ],
      lop: ['', Validators.pattern(/^[0-9]+$/)],
      gross: [
        '',
        [Validators.required, Validators.pattern(this.numberDecimalPattern)],
      ],
      total_deductions: [
        '',
        [Validators.required, Validators.pattern(this.numberDecimalPattern)],
      ],
      total_salary: [
        '',
        [Validators.required, Validators.pattern(this.numberDecimalPattern)],
      ],
      status: ['Generated', Validators.required],
      earnings: this.fb.array([]),
      deductions: this.fb.array([]),
    }); // Initialize the addEmployeeForm from the webuser component

    this.addEmployeeForm = this.fb.group({
      admin_user_id: [''],
      first_name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(/^[a-zA-Z ]+$/),
        ],
      ],
      last_name: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.pattern(/^[a-zA-Z ]+$/),
        ],
      ],
      email: ['', [Validators.required, Validators.email]],
      role: ['', Validators.required],
      role_location: [''],
      gender: [''],
      designation: ['', Validators.required],
      department: ['', Validators.required],
      place: [''],
      emp_id: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9]+$/)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      group: [''],
      blood_group: [''],
      dob: [''],
      personal_contact_no: [''],
      emergency_contact_no: [''],
      official_contact_no: [''],
      employment_type: [''],
      work_module: [''],
      date_of_joining: [''],
      reporting_manager: [null],
      ctc: [''],
      actual_salary: [''],
      earnings: this.fb.array([]),
      deductions: this.fb.array([]),
      team_lead: [null],
      type: [[]],
    });
  }

  ngOnInit(): void {
    // Subscribe to the loading service
    this.loadingSubscription = this.loadingService.loading$.subscribe(
      (isLoading) => {
        this.isLoading = isLoading;
      }
    );

    // Subscribe to global messages
    this.globalMessageService.messages$.subscribe(msgs => {
      this.hrAdminMessages = msgs.hr_admin_dashboard || {};
    });

    // Fetch all dashboard stats on init
    this.loadDashboardStats();

    // Keep other initializations
    this.getAllAssets();
    this.updateTimeAndGreeting();
    this.intervalId = setInterval(() => {
      this.updateTimeAndGreeting();
    }, 1000);

    // These fetches are for specific modals, so they can remain
    this.fetchAttendanceData();
    // this.fetchLateArrivalData();
    this.initializeLateArrivalYears();
    this.applyLateArrivalFilters();
    this.initializeYears();
    const user = this.authService.getUserData();
    if (user) {
      this.adminUserId = user.admin_user_id || user.id;
    }

    this.resetAddEmployeeForm();
    this.loadReportingManagers();
    this.updateAccessDropdowns();
    this.fetchSystemUsageStats(); // Pre-fetch stats
  }


  isOurTeamModalOpen: boolean = false;

  openOurTeam() {
    this.isOurTeamModalOpen = true;
  }

  closeOurTeamModal() {
    this.isOurTeamModalOpen = false;
  }

  loadDashboardStats(): void {
    forkJoin({
      employees: this.hrService.getAllEmployeesWithUser(),
      attendance: this.attendanceService.getAllEmployeeAttendance(),
      lateArrivals: this.attendanceService.getAllLateArrivals(),
      payroll: this.hrService.getAllEmployeePayrollSummaries(),
    }).subscribe({
      next: (results) => {
        if (results.employees && results.employees.status === 'success') {
          this.totalEmployees = results.employees.total_count || 0;
          this.allEmployeesList = results.employees.data || [];
        }

        if (results.attendance && results.attendance.status === 'success') {
          this.totalAttendanceRecords = results.attendance.display_count || '0/0';
        }

        if (
          results.lateArrivals &&
          results.lateArrivals.status.toLowerCase() === 'success'
        ) {
          this.totalLateArrivals = results.lateArrivals.hr_section?.total_count || 0;
        }

        if (results.payroll && results.payroll.status === 'Success') {
          this.totalPayrollRecords = results.payroll.total_count || 0;
        }
      },
      error: (err) => {
        console.error('Error loading dashboard stats:', err);
        this.toastr.error('Could not load dashboard statistics.', 'Error');
        this.totalEmployees = 0;
        this.totalAttendanceRecords = 0;
        this.totalLateArrivals = 0;
        this.totalPayrollRecords = 0;
      },
    });
  }

  getAllAssets(): void {

    this.isLoading = true;

    const payload = { action: "read" };

    this.hrService.assetsCRUD(payload).subscribe(
      (response) => {
        if (response.status === "Success") {

          this.allAssets = response.data.flatMap((user: any) =>
            user.assets.map((item: any) => ({
              id: item.id,
              emp_name: user.emp_name,
              emp_id: user.emp_id,
              department: user.department,
              web_user_id: user.web_user_id,
              components: item.components,
              serial_number: item.serial_number,
              status: item.status
            }))
          );

          this.assets = [...this.allAssets];
          this.totalAssets = this.allAssets.length;
          this.applyFilters();
        } else {
          this.toastr.error(this.hrAdminMessages.asset_load_failed || "Failed to load assets.");
        }

        this.isLoading = false;
      },
      (error) => {
        console.error("❌ API ERROR:", error);
        this.showMessage("Failed to fetch assets.");
        this.isLoading = false;
      }
    );
  }





  applyFilters(): void {
    let filteredData = [...this.allAssets];
    if (this.searchComponent) {
      filteredData = filteredData.filter((asset) =>
        asset.components
          .toLowerCase()
          .includes(this.searchComponent.toLowerCase())
      );
    }
    if (this.searchEmployee) {
      filteredData = filteredData.filter((asset) =>
        asset.emp_name.toLowerCase().includes(this.searchEmployee.toLowerCase())
      );
    }
    if (this.selectedStatus) {
      filteredData = filteredData.filter(
        (asset) => asset.status === this.selectedStatus
      );
    }
    this.assets = filteredData;
  }

  resetFilters(): void {
    this.searchComponent = '';
    this.searchEmployee = '';
    this.selectedStatus = '';
    this.applyFilters();
  }

  onEditAsset(asset: any): void {
    this.currentAsset = { ...asset };
    this.editAssetForm.patchValue({
      emp_name: asset.emp_name || '',
      department: asset.department || '',
      components: asset.components || '',
      serial_number: asset.serial_number || '',
      status: asset.status || '',
    });
    this.isEditModalOpen = true;
  }

  onSaveAsset(): void {
    if (this.editAssetForm.invalid || !this.currentAsset) {
      Object.values(this.editAssetForm.controls).forEach(ctrl => ctrl.markAsTouched());
      return;
    }

    this.isUpdating = true;

    const payload = {
      action: "update",
      employees: [
        {
          web_user_id: this.currentAsset.web_user_id,
          emp_name: this.currentAsset.emp_name,
          emp_id: this.currentAsset.emp_id,
          assets: [
            {
              components: this.editAssetForm.value.components,
              serial_number: this.editAssetForm.value.serial_number,
              status: this.editAssetForm.value.status
            }
          ]
        }
      ]
    };

    this.hrService.assetsCRUD(payload).subscribe(
      (response) => {
        if (response.status === "Success") {
          this.showMessage("Asset updated successfully!");
          this.getAllAssets();
          this.closeEditModal();
        } else {
          this.showMessage("Failed to update asset.");
        }
        this.isUpdating = false;
      },
      (error) => {
        console.error("❌ Update error:", error);
        this.showMessage("An error occurred while updating the asset.");
        this.isUpdating = false;
      }
    );
  }



  onDeleteAsset(id: number): void {
    const payload = {
      action: "delete",
      asset_ids: [id]
    };

    this.hrService.assetsCRUD(payload).subscribe(
      (response) => {
        if (response.status === "Success") {
          this.showMessage("Asset deleted successfully!");

          // Remove from frontend list
          this.allAssets = this.allAssets.filter(asset => asset.id !== id);
          this.totalAssets = this.allAssets.length;

          this.applyFilters();
        } else {
          this.showMessage("Failed to delete asset.");
        }
      },
      (error) => {
        console.error("❌ Delete error:", error);
        this.showMessage("An error occurred while deleting asset.");
      }
    );
  }



  openAssetsModal(): void {
    setTimeout(() => {
      this.isAssetsModalOpen = true;
      this.getAllAssets();
    }, 0);
  }

  closeAssetsModal(): void {
    this.isAssetsModalOpen = false;
  }

  closeEditModal(): void {
    this.isEditModalOpen = false;
    this.currentAsset = null;
    this.editAssetForm.reset();
    this.isUpdating = false;
  }

  private showMessage(text: string): void {
    this.message = text;
    setTimeout(() => {
      this.message = null;
    }, 3000);
  }

  downloadPdf(): void {
    if (this.assets.length === 0) {
      this.toastr.error('There is no data to download.');
      return;
    }

    const doc = new jsPDF();
    const columns = [
      [
        'ID',
        'Employee Name',
        'Department',
        'Components',
        'Serial Number',
        'Status',
      ],
    ];
    const rows: any[] = [];

    this.assets.forEach((asset) => {
      const rowData = [
        asset.id,
        asset.emp_name,
        asset.department,
        asset.components,
        asset.serial_number,
        asset.status,
      ];
      rows.push(rowData);
    });

    doc.text('Asset List Report', 14, 15);
    autoTable(doc, {
      head: columns,
      body: rows,
      startY: 20,
      theme: 'grid',
      styles: {
        fontSize: 8,
        halign: 'left',
      },
      headStyles: {
        fillColor: [0, 70, 243],
        halign: 'left',
      },
    });

    doc.save('assets-list.pdf');
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    if (this.loadingSubscription) {
      this.loadingSubscription.unsubscribe();
    }
  }

  updateTimeAndGreeting(): void {
    const now = new Date();
    this.currentTime = now.toLocaleTimeString();
    const hour = now.getHours();
    if (hour < 12) {
      this.greeting = 'Good Morning';
    } else if (hour < 18) {
      this.greeting = 'Good Afternoon';
    } else {
      this.greeting = 'Good Evening';
    }
  }

  dobValidator(): ValidatorFn {
    return (control: AbstractControl): { [key: string]: any } | null => {
      if (!control.value) {
        return null;
      }
      const birthDate = new Date(control.value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(birthDate.getTime())) {
        return { invalidDate: true };
      }
      if (birthDate.getFullYear() < 1900) {
        return { yearTooOld: true };
      }
      if (birthDate >= today) {
        return { futureOrPresentDate: true };
      }
      return null;
    };
  }

  dateOfJoiningValidator(): ValidatorFn {
    return (control: AbstractControl): { [key: string]: any } | null => {
      if (!control.value) {
        return null;
      }
      const joinDate = new Date(control.value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(joinDate.getTime())) {
        return { invalidDate: true };
      }
      if (joinDate > today) {
        return { futureDate: true };
      }
      return null;
    };
  }

  yearOfPassingValidator(): ValidatorFn {
    return (control: AbstractControl): { [key: string]: any } | null => {
      if (!control.value) {
        return null;
      }
      const passingDate = new Date(control.value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(passingDate.getTime())) {
        return { invalidDate: true };
      }
      if (passingDate.getFullYear() < 1999) {
        return { yearBefore1999: true };
      }
      if (passingDate > today) {
        return { futureOrPresentDate: true };
      }
      return null;
    };
  }

  englishLettersOnly(control: AbstractControl): { [key: string]: any } | null {
    const pattern = /^[a-zA-Z\s.,]+$/;
    if (control.value && !pattern.test(control.value)) {
      return { englishLettersOnly: true };
    }
    if (control.value && /\s\s+/.test(control.value)) {
      return { multipleSpaces: true };
    }
    return null;
  }

  numbersAndLettersOnly(
    control: AbstractControl
  ): { [key: string]: any } | null {
    const pattern = /^[a-zA-Z0-9\s]+$/;
    if (control.value && !pattern.test(control.value)) {
      return { numbersAndLettersOnly: true };
    }
    if (control.value && /\s\s+/.test(control.value)) {
      return { multipleSpaces: true };
    }
    return null;
  }

  durationPattern(control: AbstractControl): { [key: string]: any } | null {
    const pattern = /^[0-9\s\-\/]+$/;
    if (control.value && !pattern.test(control.value)) {
      return { durationPattern: true };
    }
    if (control.value && /\s\s+/.test(control.value)) {
      return { multipleSpaces: true };
    }
    return null;
  }

  achievementsPattern(control: AbstractControl): { [key: string]: any } | null {
    const pattern = /^[a-zA-Z0-9%\s]+$/;
    if (control.value && !pattern.test(control.value)) {
      return { achievementsPattern: true };
    }
    if (control.value && /\s\s+/.test(control.value)) {
      return { multipleSpaces: true };
    }
    return null;
  }

  createExperienceGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      web_user_id: [
        this.editingEmployee?.web_user_id || this.editingEmployee?.id || '',
      ],
      company_name: [
        data.company_name || '',
        [Validators.required, Validators.minLength(2), this.englishLettersOnly],
      ],
      no_of_yrs: [
        data.no_of_yrs || '',
        [
          Validators.required,
          Validators.minLength(1),
          this.numbersAndLettersOnly,
        ],
      ],
      role: [
        data.role || '',
        [Validators.required, Validators.minLength(2), this.englishLettersOnly],
      ],
      duration: [
        data.duration || '',
        [Validators.required, Validators.minLength(2), this.durationPattern],
      ],
      responsibilities: [
        data.responsibilities || '',
        [Validators.required, Validators.minLength(2), this.englishLettersOnly],
      ],
      achievements: [
        data.achievements || '',
        [Validators.minLength(2), this.achievementsPattern],
      ],
    });
  }

  createEducationGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      web_user_id: [
        this.editingEmployee?.web_user_id || this.editingEmployee?.id || '',
      ],
      qualification: [
        data.qualification || '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(150),
          Validators.pattern(this.educationPattern),
        ],
      ],
      university: [
        data.university || '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(150),
          Validators.pattern(this.educationPattern),
        ],
      ],
      year_of_passing: [
        data.year_of_passing || '',
        [
          Validators.required,
          Validators.pattern(this.yearOfPassingPattern),
          this.yearOfPassingValidator(),
        ],
      ],
    });
  }

  createSalaryComponentGroup(): FormGroup {
    return this.fb.group({
      salary_component: ['', Validators.required],
      amount: [
        '',
        [Validators.required, Validators.pattern(/^[0-9]+(\.[0-9]{1,2})?$/)],
      ],
    });
  }

  get earningsControl(): FormArray {
    return this.payrollForm.get('earnings') as FormArray;
  }

  get deductionsControl(): FormArray {
    return this.payrollForm.get('deductions') as FormArray;
  }

  addEarning(): void {
    this.earningsControl.push(this.createSalaryComponentGroup());
  }

  removeEarning(index: number): void {
    if (this.earningsControl.length > 0) {
      this.earningsControl.removeAt(index);
    }
  }

  addDeduction(): void {
    this.deductionsControl.push(this.createSalaryComponentGroup());
  }

  removeDeduction(index: number): void {
    if (this.deductionsControl.length > 0) {
      this.deductionsControl.removeAt(index);
    }
  }

  get experiences(): FormArray {
    return this.onexperienceForm.get('experiences') as FormArray;
  }

  get skills(): FormArray {
    return this.skillForm.get('skills') as FormArray;
  }

  get educations(): FormArray {
    return this.educationForm.get('educations') as FormArray;
  }

  // New methods from webuser.component.ts
  openAddEmployeeModal(): void {
    this.resetAddEmployeeForm();
    this.loadReportingManagers();
    this.fetchWebUser();
    // Only fetch if not already loaded or outdated, but here we enforce refresh to be safe
    this.fetchSystemUsageStats();
    this.modalService.open(this.addEmployeeModal, {
      size: 'xl',
      backdrop: 'static',
    });
  }

  fetchSystemUsageStats(): void {
    this.webuserService.getSystemUsageStats().subscribe({
      next: (res) => {
        if (res.status === 'success') {
          this.systemUsageStats = res.data;
        }
      },
      error: (err) => {
        console.error('Failed to fetch system usage stats:', err);
      }
    });
  }

  onAccessChange(accessLevel: string, event: any): void {
    if (event.target.checked) {
      if (!this.selectedAccessLevels.includes(accessLevel)) {
        this.selectedAccessLevels.push(accessLevel);
      }
    } else {
      const index = this.selectedAccessLevels.indexOf(accessLevel);
      if (index > -1) {
        this.selectedAccessLevels.splice(index, 1);
      }
    }
  }

  isAccessSelected(accessLevel: string): boolean {
    return this.selectedAccessLevels.includes(accessLevel);
  }

  // --- NEW SYSTEM ACCESS METHODS (Integrated from webuser.component.ts) ---

  onSystemTypeChange(type: string, event: any): void {
    if (event.target.checked) {
      // Check Limit Locally - Matches Admin Logic
      if (this.systemUsageStats && this.systemUsageStats[type]) {
        if (this.systemUsageStats[type].remaining <= 0) {
          event.target.checked = false; // Uncheck immediately
          this.limitErrorMessage = `You have reached your ${type.toUpperCase()} limit (${this.systemUsageStats[type].used}/${this.systemUsageStats[type].limit}). Only ${type === 'hrms' ? 'ATS' : 'HRMS'} credentials (${this.systemUsageStats[type === 'hrms' ? 'ats' : 'hrms'].remaining} remaining) can be created.`;

          // Open the simple limit modal
          this.modalService.open(this.limitModal, { centered: true });
          return;
        }
      }

      if (!this.systemTypes.includes(type)) this.systemTypes.push(type);
    } else {
      this.systemTypes = this.systemTypes.filter((t) => t !== type);
      this.deselectAccessForSystem(type);
    }
    this.updateAccessDropdowns();
  }

  deselectAccessForSystem(type: string): void {
    const accessListToDeselect =
      type === 'hrms' ? this.hrmsAccess : this.atsAccess;
    this.selectedAccessLevels = this.selectedAccessLevels.filter(
      (level) => !accessListToDeselect.includes(level)
    );
  }

  isSystemTypeSelected(type: string): boolean {
    return this.systemTypes.includes(type);
  }

  updateAccessDropdowns(): void {
    if (this.systemTypes.includes('hrms')) {
      this.filteredHrmsLevels = [...this.hrmsAccess];
    } else {
      this.filteredHrmsLevels = [];
    }

    if (this.systemTypes.includes('ats')) {
      this.filteredAtsLevels = [...this.atsAccess];
    } else {
      this.filteredAtsLevels = [];
    }
  }

  toggleHrmsDropdown(): void {
    this.isHrmsDropdownOpen = !this.isHrmsDropdownOpen;
    if (this.isHrmsDropdownOpen) {
      this.hrmsSearchText = '';
      this.filterHrmsLevelsForDropdown();
    }
    this.isAtsDropdownOpen = false;
  }

  filterHrmsLevelsForDropdown(): void {
    if (!this.hrmsSearchText) {
      this.filteredHrmsLevels = [...this.hrmsAccess];
    } else {
      const searchTextLower = this.hrmsSearchText.toLowerCase();
      this.filteredHrmsLevels = this.hrmsAccess.filter((access) =>
        access.toLowerCase().includes(searchTextLower)
      );
    }
    if (!this.isSystemTypeSelected('hrms')) {
      this.filteredHrmsLevels = [];
    }
  }

  toggleAtsDropdown(): void {
    this.isAtsDropdownOpen = !this.isAtsDropdownOpen;
    if (this.isAtsDropdownOpen) {
      this.atsSearchText = '';
      this.filterAtsLevelsForDropdown();
    }
    this.isHrmsDropdownOpen = false;
  }

  filterAtsLevelsForDropdown(): void {
    if (!this.atsSearchText) {
      this.filteredAtsLevels = [...this.atsAccess];
    } else {
      const searchTextLower = this.atsSearchText.toLowerCase();
      this.filteredAtsLevels = this.atsAccess.filter((access) =>
        access.toLowerCase().includes(searchTextLower)
      );
    }
    if (!this.isSystemTypeSelected('ats')) {
      this.filteredAtsLevels = [];
    }
  }

  getSelectedHrmsAccessCount(): number {
    return this.selectedAccessLevels.filter((access) =>
      this.hrmsAccess.includes(access)
    ).length;
  }

  getSelectedAtsAccessCount(): number {
    return this.selectedAccessLevels.filter((access) =>
      this.atsAccess.includes(access)
    ).length;
  }

  loadReportingManagers(): void {
    const user = this.authService.getUserData();
    if (user) {
      this.currentUserId = user.id;
      this.webuserService.getAllEmployeesName(this.currentUserId).subscribe({
        next: (response) => {
          if (response.status === 'Success' && response.data) {
            const employees = response.data.filter(
              (employee: any) => employee.web_user_id !== this.currentUserId
            );
            this.reportingManagers = employees;
            this.teamLeads = employees;
          } else {
            console.error(
              'Failed to load reporting managers:',
              response.message
            );
          }
        },
        error: (error) => {
          console.error('Error fetching reporting managers:', error);
        },
      });
    }
  }

  getManagerDisplayName(manager: any): string {
    const name = manager.emp_name || manager.name || 'N/A';
    const id = manager.emp_id || manager.web_user_id || manager.id;
    return `${name} (ID: ${id})`;
  }

  get webuserEarnings(): FormArray {
    return this.addEmployeeForm.get('earnings') as FormArray;
  }

  get webuserDeductions(): FormArray {
    return this.addEmployeeForm.get('deductions') as FormArray;
  }

  webuserAddEarning(): void {
    this.webuserEarnings.push(this.createSalaryComponentGroup());
  }

  webuserRemoveEarning(index: number): void {
    if (this.webuserEarnings.length > 1) {
      this.webuserEarnings.removeAt(index);
    } else {
      this.toastr.error('At least one earning component is required.');
    }
  }

  webuserAddDeduction(): void {
    this.webuserDeductions.push(this.createSalaryComponentGroup());
  }

  webuserRemoveDeduction(index: number): void {
    this.webuserDeductions.removeAt(index);
  }

  addEmployee(): void {
    if (this.addEmployeeForm.invalid) {
      this.addEmployeeForm.markAllAsTouched();
      this.toastr.error('Please fill out all required fields correctly.');
      return;
    }

    const formValue = { ...this.addEmployeeForm.value };

    const selectedManager = formValue.reporting_manager;
    const selectedTeamLead = formValue.team_lead;

    if (selectedManager && selectedManager.web_user_id) {
      formValue.reporting_manager_id = Number(selectedManager.web_user_id);
      formValue.reporting_manager_name = selectedManager.emp_name;
    } else {
      formValue.reporting_manager_id = null;
      formValue.reporting_manager_name = null;
    }
    if (selectedTeamLead && selectedTeamLead.web_user_id) {
      formValue.team_id = String(selectedTeamLead.web_user_id);
    } else {
      formValue.team_id = null;
    }

    delete formValue.reporting_manager;
    delete formValue.team_lead;

    if (formValue.dob) {
      formValue.dob = new Date(formValue.dob).toISOString().split('T')[0];
    }
    if (formValue.date_of_joining) {
      formValue.date_of_joining = new Date(formValue.date_of_joining)
        .toISOString()
        .split('T')[0];
    }

    formValue.earnings = formValue.earnings.map((e: any) => ({
      salary_component: e.salary_component,
      amount: String(e.amount),
    }));

    formValue.deductions = formValue.deductions.map((d: any) => ({
      salary_component: d.salary_component,
      amount: String(d.amount),
    }));

    const payload = {
      action: this.employeeToEdit ? 'update' : 'create',
      admin_user_id: formValue.admin_user_id,
      first_name: formValue.first_name,
      last_name: formValue.last_name,
      email: formValue.email,
      role: formValue.role,
      role_location: formValue.role_location,
      gender: formValue.gender,
      designation: formValue.designation,
      department: formValue.department,
      place: formValue.place,
      emp_id: formValue.emp_id,
      password: formValue.password,
      group: formValue.group,
      blood_group: formValue.blood_group,
      dob: formValue.dob,
      personal_contact_no: formValue.personal_contact_no,
      emergency_contact_no: formValue.emergency_contact_no,
      official_contact_no: formValue.official_contact_no,
      employment_type: formValue.employment_type,
      work_module: formValue.work_module,
      date_of_joining: formValue.date_of_joining,
      reporting_manager_id: formValue.reporting_manager_id,
      reporting_manager_name: formValue.reporting_manager_name,
      ctc: formValue.ctc,
      actual_salary: formValue.actual_salary,
      earnings: formValue.earnings,
      deductions: formValue.deductions,
      access: this.selectedAccessLevels,
      type: this.systemTypes,
      team_id: formValue.team_id,
    };

    this.webuserService.saveWebUser(payload).subscribe({
      next: (response) => {
        if (response.status === 'success') {
          const action = this.employeeToEdit ? 'updated' : 'added';
          this.toastr.success(`Employee ${action} successfully!`, 'Success');
          this.resetAddEmployeeForm();
          this.modalService.dismissAll();
          this.fetchAttendanceData();
        } else {
          const action = this.employeeToEdit ? 'update' : 'add';
          this.toastr.error(
            `Failed to ${action} employee: ${response.message || 'Unknown error.'
            }`,
            'Error'
          );
          console.error('API Error:', response.message);
        }
      },
      error: (error) => {
        console.error('Error saving employee:', error);
        this.toastr.error(
          'Something went wrong while saving employee.',
          'Error'
        );
        this.handleSaveError(error);
      },
    });
  }

  private resetAddEmployeeForm(): void {
    this.addEmployeeForm.reset();
    this.webuserEarnings.clear();
    this.webuserDeductions.clear();
    this.webuserAddEarning();
    this.employeeToEdit = null;
    this.selectedAccessLevels = [];
    this.systemTypes = [];
    this.updateAccessDropdowns();

    const user = this.authService.getUserData();
    if (user) {
      // Use admin_user_id if available (for Web Users), otherwise fallback to id (for Admin Users)
      const adminId = user.admin_user_id || user.id;
      this.addEmployeeForm.patchValue({ admin_user_id: adminId });
    }
  }

  private handleSaveError(error: any): void {
    if (error.status === 403) {
      this.limitErrorMessage = error.error?.message || 'Limit exceeded. Please upgrade your plan.';
      this.modalService.open(this.limitModal, { centered: true }).result.then((result) => {
        if (result === 'Yes') {
          // Create a toast message as a placeholder for navigation to subscription/addon page
          this.toastr.info('Redirecting to Addon Plan...', 'Upgrade');
          // If you have a route: this.router.navigate(['/subscription']);
        }
      }, (reason) => {
        // Dismissed
      });
      return;
    }

    let detailedErrorMessage =
      'An unexpected error occurred. Please try again.';

    if (error.error) {
      if (error.error.errors) {
        const validationErrors = error.error.errors;
        detailedErrorMessage = 'Validation failed: \n';
        for (const key in validationErrors) {
          if (validationErrors.hasOwnProperty(key)) {
            detailedErrorMessage += `- ${validationErrors[key].join(', ')}\n`;
          }
        }
      } else if (error.error.message) {
        detailedErrorMessage = error.error.message;
      } else if (error.error.error) {
        detailedErrorMessage = error.error.error;
      }
    } else if (error.message) {
      detailedErrorMessage = error.message;
    }
    this.toastr.error('Error:' + detailedErrorMessage, 'Error');
  }

  // All other existing methods of HrAdminDashboardComponent below

  // fetchLateArrivalData(): void {
  //   const user = this.authService.getUserData();
  //   if (!user) return;
  //   this.userId = user.id;
  //   this.attendanceService.getAttendanceAnalytics(this.userId, 'late').subscribe({
  //     next: (response) => {
  //       if (response.status === 'Success') {
  //         this.lateArrivalData = response.data;
  //         this.lateArrivalStats = {
  //           total_late_arrivals: response.data.total_late_arrivals || 0,
  //           total_late_minutes: response.data.total_late_minutes || 0,
  //           average_late_minutes: response.data.average_late_minutes || 0,
  //           late_arrival_percentage: response.data.late_arrival_percentage || 0,
  //           late_arrivals_details: response.data.late_arrivals_details || [],
  //         };
  //         this.applyLateArrivalFilters();
  //       }
  //     },
  //     error: (err) => {
  //       console.error('Failed to fetch late arrival data:', err);
  //       this.lateArrivalStats = {
  //         total_late_arrivals: 0,
  //         total_late_minutes: 0,
  //         average_late_minutes: 0,
  //         late_arrival_percentage: 0,
  //         late_arrivals_details: [],
  //       };
  //       this.applyLateArrivalFilters();
  //     },
  //   });
  // }

  fetchAllEmployeesLateData(): void {
    this.isLoadingAllEmployees = true;
    this.allEmployeesError = '';

    this.attendanceService.getAllLateArrivals().subscribe({
      next: (response) => {
        if (response && response.status === 'Success') {
          const hrEmployees = response.hr_section?.employees || [];

          // Your existing mapping logic is correct
          this.hrEmployeesLateData = hrEmployees.map((employee: any) => ({
            employee_id: employee.employee_id || employee.emp_id || employee.id,
            name: employee.employee_name || employee.name || employee.emp_name || 'Unknown',
            department: employee.department || employee.dept || 'N/A',
            total_late_arrivals: employee.late_count || employee.total_late_arrivals || 0,
            total_late_minutes: employee.total_late_minutes || 0,
            average_late_minutes: Number(employee.average_late_minutes) || 0,
            late_arrival_percentage: Number(employee.late_arrival_percentage) || 0,
            late_arrivals_details: employee.late_arrivals || [],
          }));

          // **NEW STEP 1:** Create the unique list of names for the dropdown
          this.uniqueLateArrivalEmployeeNames = this.getUniqueLateArrivalNames(this.hrEmployeesLateData);

          // **NEW STEP 2:** Apply all filters to set the initial view of the table
          this.applyLateArrivalFilters();

          // (The 'manager' section can remain if you use it elsewhere)
          const managerEmployees = response.manager_section?.employees || [];
          this.managerEmployeesLateData = managerEmployees.map(/* ... your mapping logic ... */);
          this.filteredManagerEmployeesLateData = [...this.managerEmployeesLateData];

        } else {
          this.allEmployeesError = 'No data received from server';
          this.hrEmployeesLateData = [];
          this.filteredHrEmployeesLateData = [];
        }
        this.isLoadingAllEmployees = false;
      },
      error: (err) => {
        this.isLoadingAllEmployees = false;
        this.allEmployeesError = 'Failed to load data. Please try again.';
        this.hrEmployeesLateData = [];
        this.filteredHrEmployeesLateData = [];
        console.error('Error fetching late arrival data:', err);
      },
    });
  }
  processLateArrivalDetails(details: any): any[] {
    if (!details) {
      return [];
    }
    if (Array.isArray(details)) {
      return details.map((detail, index) => {
        if (typeof detail === 'string') {
          const dateMatch = detail.match(/(\d{4}-\d{2}-\d{2})/);
          const timeMatch = detail.match(/(\d+)\s*min/i);
          return {
            date: dateMatch ? dateMatch[1] : detail,
            minutes_late: timeMatch ? parseInt(timeMatch[1]) : 0,
            formatted_date: this.formatDateForDisplay(
              dateMatch ? dateMatch[1] : detail
            ),
          };
        } else if (typeof detail === 'object' && detail !== null) {
          const processedDetail = {
            date:
              detail.date ||
              detail.late_date ||
              detail.attendance_date ||
              detail.day ||
              detail.check_in_date,
            minutes_late:
              detail.minutes_late ||
              detail.late_minutes ||
              detail.late_time ||
              detail.duration ||
              0,
            time:
              detail.time ||
              detail.late_time ||
              detail.checkin_time ||
              detail.arrival_time ||
              '',
            formatted_date: '',
          };
          if (processedDetail.date) {
            processedDetail.formatted_date = this.formatDateForDisplay(
              processedDetail.date
            );
          }
          return processedDetail;
        }
        return {
          date: detail.toString(),
          minutes_late: 0,
          formatted_date: this.formatDateForDisplay(detail.toString()),
        };
      });
    }
    if (typeof details === 'string') {
      const dates = details
        .split(',')
        .map((date) => date.trim())
        .filter((date) => date.length > 0);
      return dates.map((date) => ({
        date: date,
        minutes_late: 0,
        formatted_date: this.formatDateForDisplay(date),
      }));
    }
    if (typeof details === 'object' && details !== null) {
      const keys = Object.keys(details);
      return keys.map((key) => ({
        date: key,
        minutes_late: typeof details[key] === 'number' ? details[key] : 0,
        formatted_date: this.formatDateForDisplay(key),
      }));
    }
    return [];
  }

  getLateArrivalCount(employee: any): number {
    if (employee.total_late_arrivals && employee.total_late_arrivals > 0) {
      return employee.total_late_arrivals;
    }
    if (
      employee.late_arrivals_details &&
      Array.isArray(employee.late_arrivals_details)
    ) {
      return employee.late_arrivals_details.length;
    }
    return 0;
  }

  hasLateArrivalDetails(employee: any): boolean {
    const hasDetails =
      employee.late_arrivals_details &&
      Array.isArray(employee.late_arrivals_details) &&
      employee.late_arrivals_details.length > 0;
    return hasDetails;
  }

  formatDateForDisplay(dateString: string): string {
    try {
      if (!dateString) return '';
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        const formats = [
          /(\d{2})\/(\d{2})\/(\d{4})/,
          /(\d{4})\/(\d{2})\/(\d{2})/,
          /(\d{2})-(\d{2})-(\d{4})/,
          /(\d{4})-(\d{2})-(\d{2})/,
        ];
        for (const format of formats) {
          const match = dateString.match(format);
          if (match) {
            const parsedDate = new Date(match[0]);
            if (!isNaN(parsedDate.getTime())) {
              return parsedDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
            }
          }
        }
        return dateString;
      }
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return dateString;
    }
  }

  resetAllEmployeesData(): void {
    this.allEmployeesLateData = [];
    this.allEmployeesLateStats = {
      total_employees: 0,
      total_late_arrivals: 0,
      total_late_minutes: 0,
      average_late_minutes: 0,
      employees_with_late_arrivals: 0,
    };
  }

  openLateArrivalModal(): void {
    this.modalService.open(this.lateArrivalModal, { size: 'xl', backdrop: 'static' });
    this.isLateArrivalDropdownOpen = false;
    this.selectedLateArrivalEmployees = [];
    this.fetchAllEmployeesLateData();
  }


  loadLateArrivalEmployeesForDropdown(): void {
    this.attendanceService.getAllLateArrivals().subscribe({
      next: (response) => {


        if (response && response.status === 'Success' && response.data) {
          // Find the correct array containing employee data
          const employees =
            response.data.employees ||
            response.data.results ||
            response.data.users ||
            response.data ||
            [];



          if (Array.isArray(employees) && employees.length > 0) {
            const uniqueNames = new Set(
              employees.map(
                (emp: any) =>
                  emp.name || emp.emp_name || emp.employee_name || 'Unknown'
              )
            );

            this.allLateArrivalEmployeeNames = Array.from(uniqueNames).sort();
            this.filteredLateArrivalNameSuggestions =
              this.allLateArrivalEmployeeNames;

          } else {
            console.warn(
              this.hrAdminMessages.employee_data_empty || 'Employee data array is empty or not found in the response.'
            );
            this.allLateArrivalEmployeeNames = [];
            this.filteredLateArrivalNameSuggestions = [];
          }
        } else {
          console.error(this.hrAdminMessages.employee_data_fetch_dropdown_error || 'Failed to fetch employee data for dropdown.');
          this.allLateArrivalEmployeeNames = [];
          this.filteredLateArrivalNameSuggestions = [];
        }
      },
      error: (err) => {
        console.error(this.hrAdminMessages.employee_data_fetch_error || 'Error fetching employee data:', err);
        this.allLateArrivalEmployeeNames = [];
        this.filteredLateArrivalNameSuggestions = [];
      },
    });
  }
  onFocusAllEmployeesNameInput(): void {
    this.showAllEmployeesNameSuggestions = true;
    if (!this.allEmployeesSearchTerm) {
      this.filteredLateArrivalNameSuggestions =
        this.allLateArrivalEmployeeNames;
    }
  }

  onAllEmployeesNameInput(): void {
    const searchTerm = this.allEmployeesSearchTerm.toLowerCase();
    this.filteredLateArrivalNameSuggestions =
      this.allLateArrivalEmployeeNames.filter((name) =>
        name.toLowerCase().includes(searchTerm)
      );
    this.showAllEmployeesNameSuggestions = true;
    this.onAllEmployeesFilterChange();
  }

  selectAllEmployeesNameFromSuggestion(name: string): void {
    this.allEmployeesSearchTerm = name;
    this.showAllEmployeesNameSuggestions = false;
    this.onAllEmployeesFilterChange();
  }

  hideAllEmployeesNameSuggestions(): void {
    setTimeout(() => {
      this.showAllEmployeesNameSuggestions = false;
    }, 200);
  }

  switchTab(tab: string): void {
    this.activeTab = tab;
    if (
      tab === 'all-employees-late' &&
      this.allEmployeesLateData.length === 0 &&
      !this.isLoadingAllEmployees
    ) {
      this.fetchAllEmployeesLateData();
    }
  }

  getLatePercentageTrend(): string {
    const percentage = this.lateArrivalStats?.late_arrival_percentage || 0;
    if (percentage > 15) return 'High';
    if (percentage > 8) return 'Medium';
    return 'Low';
  }

  getTrendColorClass(): string {
    const percentage = this.lateArrivalStats?.late_arrival_percentage || 0;
    if (percentage > 15) return 'text-danger';
    if (percentage > 8) return 'text-warning';
    return 'text-success';
  }

  getEmployeeLatePercentageTrend(percentage: number): string {
    if (percentage > 15) return 'High';
    if (percentage > 8) return 'Medium';
    return 'Low';
  }

  getEmployeeTrendColorClass(percentage: number): string {
    if (percentage > 15) return 'text-danger';
    if (percentage > 8) return 'text-warning';
    return 'text-success';
  }

  formatLateDuration(minutes: number): string {
    if (!minutes || minutes <= 0) {
      return '0m';
    }
    if (minutes < 60) {
      return `${Math.round(minutes)}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  openAttendanceModal(): void {
    this.isAttendanceDropdownOpen = false;
    this.selectedAttendanceEmployees = [];
    this.clearAttendanceFilters();
    this.fetchAllEmployeesAttendanceData();
    // This assumes you have fetched the master employee list into `allEmployeesList` or `webUsers`
    const sourceList = this.allEmployeesList.length > 0 ? this.allEmployeesList : (this.webUsers || []);
    this.filteredAttendanceEmployeesForDropdown = [...sourceList];
    this.modalService.open(this.allEmployeesAttendanceModal, { size: 'xl', backdrop: 'static' });
  }

  // Methods for the attendance modal's searchable name dropdown
  onFocusAttendanceNameInput(): void {
    this.showAttendanceNameSuggestions = true;
    if (!this.attendanceSearchTerm) {
      this.filteredAttendanceNameSuggestions = this.allAttendanceEmployeeNames;
    }
  }

  onAttendanceNameInput(): void {
    const searchTerm = this.attendanceSearchTerm.toLowerCase();
    this.filteredAttendanceNameSuggestions =
      this.allAttendanceEmployeeNames.filter((name) =>
        name.toLowerCase().includes(searchTerm)
      );
    this.showAttendanceNameSuggestions = true;
    this.onAttendanceFilterChange();
  }

  selectAttendanceNameFromSuggestion(name: string): void {
    this.attendanceSearchTerm = name;
    this.showAttendanceNameSuggestions = false;
    this.onAttendanceFilterChange();
  }

  hideAttendanceNameSuggestions(): void {
    setTimeout(() => {
      this.showAttendanceNameSuggestions = false;
    }, 200);
  }

  applyFilter(): void {
    this.filteredDays = this.attendanceViewData.filter((d: any) => {
      const date = new Date(d.date);
      return (
        (!this.selectedMonth || date.getMonth() + 1 === +this.selectedMonth) &&
        (!this.selectedYear || date.getFullYear() === +this.selectedYear)
      );
    });
  }

  clearFilters(): void {
    this.selectedMonth = 0;
    this.selectedYear = 0;
    this.filteredDays = this.attendanceViewData;
  }

  downloadCSV(): void {
    const isAll = this.selectedMonth === 0 && this.selectedYear === 0;
    const dataToExport = isAll ? this.attendanceViewData : this.filteredDays;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.hrAdminMessages.no_data_export || 'No data available to export.');
      return;
    }
    const rows = dataToExport.map((day: any, index: number) => ({
      'S.No': index + 1,
      Date: new Date(day.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      Name: day.emp_name || day.name || 'Unknown',
      'Log on': day.checkin || '',
      'Log off': day.checkout || '',
      'Total Hours': day.worked_hours || '',
      Status: day.status || '',
    }));
    let csv = 'S.No,Date,Name,Log on,Log off,Total Hours,Status\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Date']},${row['Name']},${row['Log on']},${row['Log off']},${row['Total Hours']},${row['Status']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'Attendance_Report.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  downloadPDF(): void {
    const isAll = this.selectedMonth === 0 && this.selectedYear === 0;
    const dataToExport = isAll
      ? this.attendanceViewData || []
      : this.filteredDays || [];
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.hrAdminMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Attendance Report', 14, 15);
    const headers = [
      ['S.No', 'Date', 'Name', 'Log on', 'Log off', 'Total Hours', 'Status'],
    ];
    const rows = dataToExport.map((day: any, index: number) => [
      index + 1,
      new Date(day.date).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      day.emp_name || day.name || 'Unknown',
      day.checkin || '',
      day.checkout || '',
      day.worked_hours || '',
      day.status || '',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: {
        fontSize: 10,
        halign: 'left',
      },
    });
    doc.save('Attendance_Report.pdf');
  }

  fetchAttendanceData(): void {
    const user = this.authService.getUserData();
    if (!user) return;
    this.userId = user.id;
    this.attendanceService.getAttendance(this.userId).subscribe({
      next: (response: any) => {
        if (response && response.status === 'Success' && response.data) {
          this.attendanceData = response.data;
          this.graph = response.data.graph || [];

          if (this.graph && this.graph.length > 0) {
            const { months, present, absent, leave, permission } =
              this.transformData(this.graph);
            this.chartOptions = {
              chart: { type: 'column' },
              title: { text: 'Attendance Chart' },
              xAxis: { categories: months, crosshair: true },
              yAxis: {
                min: 0,
                title: {
                  text: 'Days',
                  style: { fontSize: '18px', fontWeight: '700' },
                },
              },
              credits: { enabled: false },
              tooltip: {
                shared: true,
                valueSuffix: ' days',
              },
              series: [
                { name: 'Present', data: present, type: 'column' },
                { name: 'Absent', data: absent, type: 'column' },
                { name: 'Leave', data: leave, type: 'column' },
                { name: 'Permission', data: permission, type: 'column' },
              ],
            };
          }
          this.allAttendanceData = response.data.days || [];
          this.applyAttendanceFilters();
        }
      },
      error: (err: any) => {
        this.errorMessage = this.hrAdminMessages.attendance_fetch_error || 'Failed to fetch attendance data.';
        console.error(err);
      },
    });
  }

  parseAttendanceValue(value: any): number {
    if (value == null || value === '') return 0;
    const str = String(value).trim();
    const parts = str.split(' ');
    let total = 0;
    for (let part of parts) {
      if (part.includes('/')) {
        const [num, den] = part.split('/').map(Number);
        if (!isNaN(num) && !isNaN(den) && den !== 0) {
          total += num / den;
        }
      } else {
        const num = parseFloat(part);
        if (!isNaN(num)) {
          total += num;
        }
      }
    }
    return total;
  }

  transformData(graph: any[]): any {
    const months: string[] = [];
    const present: number[] = [];
    const absent: number[] = [];
    const leave: number[] = [];
    const permission: number[] = [];
    if (graph && Array.isArray(graph)) {
      graph.forEach((entry) => {
        if (entry) {
          months.push(entry.month || '');
          present.push(this.parseAttendanceValue(entry.present));
          absent.push(this.parseAttendanceValue(entry.absent));
          leave.push(this.parseAttendanceValue(entry.leave));
          permission.push(this.parseAttendanceValue(entry.permission));
        }
      });
    }
    return { months, present, absent, leave, permission };
  }

  initializeLateArrivalYears(): void {
    const currentYear = new Date().getFullYear();
    this.lateArrivalYears = [];
    for (let year = currentYear; year >= currentYear - 5; year--) {
      this.lateArrivalYears.push(year);
    }
  }

  applyLateArrivalFilters(): void {
    let filtered = [...this.hrEmployeesLateData];

    // 1. Filter by selected names from dropdown
    if (this.selectedLateArrivalEmployees.length > 0) {
      const selectedNames = new Set(this.selectedLateArrivalEmployees.map(e => e.name));
      filtered = filtered.filter(employee => selectedNames.has(employee.name));
    }

    // 2. Filter by department text input
    if (this.lateArrivalDepartmentFilter) {
      const deptFilter = this.lateArrivalDepartmentFilter.toLowerCase();
      filtered = filtered.filter(employee => employee.department?.toLowerCase().includes(deptFilter));
    }

    // 3. Filter by date range
    if (this.allEmployeesStartDate || this.allEmployeesEndDate) {
      // ... (your existing date filtering logic)
    }

    // 4. Filter by month
    if (this.allEmployeesSelectedMonth > 0) {
      // ... (your existing month filtering logic)
    }

    this.filteredHrEmployeesLateData = filtered;
    this.allEmployeesCurrentPage = 1;
  }

  clearLateArrivalFilters(): void {
    this.lateArrivalFilters = {
      selectedMonth: 0,
      selectedYear: new Date().getFullYear(),
      employeeName: '',
      employeeId: '',
      startDate: '',
      endDate: '',
    };
    this.applyLateArrivalFilters();
  }

  filterMyLateArrivals(): void {
    if (!this.lateArrivalStats?.late_arrivals_details) {
      this.filteredMyLateArrivals = [];
      return;
    }
    this.filteredMyLateArrivals =
      this.lateArrivalStats.late_arrivals_details.filter((lateDay: any) => {
        if (!lateDay) return false;
        if (
          this.lateArrivalFilters?.selectedMonth > 0 ||
          this.lateArrivalFilters?.selectedYear > 0
        ) {
          const lateDate = new Date(lateDay.date);
          const lateMonth = lateDate.getMonth() + 1;
          const lateYear = lateDate.getFullYear();
          if (
            this.lateArrivalFilters?.selectedMonth > 0 &&
            lateMonth !== this.lateArrivalFilters.selectedMonth
          ) {
            return false;
          }
          if (
            this.lateArrivalFilters?.selectedYear > 0 &&
            lateYear !== this.lateArrivalFilters.selectedYear
          ) {
            return false;
          }
        }
        if (
          this.lateArrivalFilters?.startDate ||
          this.lateArrivalFilters?.endDate
        ) {
          const lateDate = new Date(lateDay.date);
          const startDate = this.lateArrivalFilters?.startDate
            ? new Date(this.lateArrivalFilters.startDate)
            : null;
          const endDate = this.lateArrivalFilters?.endDate
            ? new Date(this.lateArrivalFilters.endDate)
            : null;
          if (startDate && lateDate < startDate) {
            return false;
          }
          if (endDate && lateDate > endDate) {
            return false;
          }
          return true;
        }
        return true;
      });
  }

  filterAllEmployeesLateData(): void {
    if (!this.allEmployeesLateData) {
      this.filteredAllEmployeesLateData = [];
      return;
    }
    this.filteredAllEmployeesLateData = this.allEmployeesLateData.filter(
      (employee: any) => {
        let matches = true;
        if (this.allEmployeesSearchTerm) {
          const searchTerm = this.allEmployeesSearchTerm.toLowerCase();
          matches =
            matches && employee.name?.toLowerCase().includes(searchTerm);
        }
        if (this.allEmployeesStartDate || this.allEmployeesEndDate) {
          const hasLateArrivalsInDateRange =
            employee.late_arrivals_details?.some((lateDay: any) => {
              if (!lateDay) return false;
              const lateDate = new Date(lateDay.date);
              const startDate = this.allEmployeesStartDate
                ? new Date(this.allEmployeesStartDate)
                : null;
              const endDate = this.allEmployeesEndDate
                ? new Date(this.allEmployeesEndDate)
                : null;
              if (startDate && lateDate < startDate) {
                return false;
              }
              if (endDate && lateDate > endDate) {
                return false;
              }
              return true;
            });
          matches = matches && hasLateArrivalsInDateRange;
        }
        if (
          this.allEmployeesSelectedMonth > 0 ||
          this.allEmployeesSelectedYear > 0
        ) {
          const hasLateArrivalsInPeriod = employee.late_arrivals_details?.some(
            (lateDay: any) => {
              if (!lateDay) return false;
              const lateDate = new Date(lateDay.date);
              const lateMonth = lateDate.getMonth() + 1;
              const lateYear = lateDate.getFullYear();
              if (
                this.allEmployeesSelectedMonth > 0 &&
                lateMonth !== this.allEmployeesSelectedMonth
              ) {
                return false;
              }
              if (
                this.allEmployeesSelectedYear > 0 &&
                lateYear !== this.allEmployeesSelectedYear
              ) {
                return false;
              }
              return true;
            }
          );
          matches = matches && hasLateArrivalsInPeriod;
        }
        return matches;
      }
    );
  }
  clearAllEmployeesLateFilters(): void {
    this.allEmployeesSearchTerm = '';
    this.allEmployeesStartDate = '';
    this.allEmployeesEndDate = '';
    this.allEmployeesSelectedMonth = 0;
    this.allEmployeesSelectedYear = 0;
    this.onAllEmployeesFilterChange();
  }

  onAllEmployeesFilterChange(): void {
    this.allEmployeesCurrentPage = 1;
    this.filterAllEmployeesLateData();
  }

  downloadAllEmployeesLateCSV(): void {
    if (
      !this.filteredHrEmployeesLateData ||
      this.filteredHrEmployeesLateData.length === 0
    ) {
      this.toastr.error('No data available to export.');
      return;
    }
    const rows = this.filteredHrEmployeesLateData.map(
      (employee: any, index: number) => ({
        'S.No': index + 1,
        'Employee ID': employee.employee_id || 'N/A',
        Name: employee.name || 'Unknown',
        Department: employee.department || 'N/A',
        'Late Days': this.getLateArrivalCount(employee),
        'Total Late Time': this.formatLateDuration(
          employee.total_late_minutes || 0
        ),
        'Average Late Time': this.formatLateDuration(
          employee.average_late_minutes || 0
        ),
        'Late Percentage': `${(employee.late_arrival_percentage || 0).toFixed(
          1
        )}%`,
        Trend: this.getEmployeeLatePercentageTrend(
          employee.late_arrival_percentage || 0
        ),
      })
    );
    let csv =
      'S.No,Employee ID,Name,Department,Late Days,Total Late Time,Average Late Time,Late Percentage,Trend\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Employee ID']},${row['Name']},${row['Department']},${row['Late Days']},${row['Total Late Time']},${row['Average Late Time']},${row['Late Percentage']},${row['Trend']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'All_Employees_Late_Arrivals_Report.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  downloadAllEmployeesLatePDF(): void {
    if (
      !this.filteredHrEmployeesLateData ||
      this.filteredHrEmployeesLateData.length === 0
    ) {
      this.toastr.error('No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('All Employees Late Arrivals Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Employee ID',
        'Name',
        'Department',
        'Late Days',
        'Total Late Time',
        'Late Percentage',
        'Trend',
      ],
    ];
    const rows = this.filteredHrEmployeesLateData.map(
      (employee: any, index: number) => [
        index + 1,
        employee.employee_id || 'N/A',
        employee.name || 'Unknown',
        employee.department || 'N/A',
        this.getLateArrivalCount(employee),
        this.formatLateDuration(employee.total_late_minutes || 0),
        `${(employee.late_arrival_percentage || 0).toFixed(1)}%`,
        this.getEmployeeLatePercentageTrend(
          employee.late_arrival_percentage || 0
        ),
      ]
    );
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: {
        fontSize: 10,
        halign: 'left',
      },
    });
    doc.save('All_Employees_Late_Arrivals_Report.pdf');
  }

  getTotalLateArrivals(): number {
    return this.filteredAllEmployeesLateData.reduce(
      (sum, emp) => sum + (emp.total_late_arrivals || 0),
      0
    );
  }

  getTotalLateMinutes(): number {
    return this.filteredAllEmployeesLateData.reduce(
      (sum, emp) => sum + (emp.total_late_minutes || 0),
      0
    );
  }

  getAverageLatePercentage(): number {
    if (this.filteredAllEmployeesLateData.length === 0) return 0;
    const totalPercentage = this.filteredAllEmployeesLateData.reduce(
      (sum, employee) => sum + (employee.late_arrival_percentage || 0),
      0
    );
    return totalPercentage / this.filteredAllEmployeesLateData.length;
  }

  fetchAllEmployeesAttendanceData(): void {
    this.isLoadingAttendance = true;
    this.attendanceError = '';
    this.attendanceService.getAllEmployeeAttendance().subscribe({
      next: (response) => {
        this.isLoadingAttendance = false;
        if (response.status === 'Success' || response.status === 'success') {
          this.allAttendanceData = response.data || [];
          this.applyAttendanceFilters(); // Apply initial empty filters
        } else {
          this.attendanceError = this.hrAdminMessages.attendance_fetch_error || 'Failed to fetch attendance data';
        }
      },
      error: (error) => {
        this.isLoadingAttendance = false;
        this.attendanceError = this.hrAdminMessages.attendance_fetch_error_retry || 'Failed to fetch attendance data. Please try again.';
        console.error('Attendance fetch failed:', error);
      },
    });
  }

  applyAttendanceFilters(): void {
    let filtered = [...this.allAttendanceData];

    // 1. Filter by employees selected in the name dropdown
    if (this.selectedAttendanceEmployees.length > 0) {
      // Create a Set of names from the selected employees (using 'emp_name')
      const selectedNames = new Set(this.selectedAttendanceEmployees.map(e => e.emp_name));

      // Filter the attendance records by checking if the record's 'name' is in the Set
      filtered = filtered.filter(record => selectedNames.has(record.name));
    }

    // 2. Filter by Employee ID text input
    if (this.attendanceEmpIdFilter) {
      const idFilter = this.attendanceEmpIdFilter.toLowerCase();
      filtered = filtered.filter(record => record.emp_id?.toLowerCase().includes(idFilter));
    }

    // 3. Filter by date range
    if (this.attendanceStartDate) {
      filtered = filtered.filter(record => new Date(record.date) >= new Date(this.attendanceStartDate));
    }
    if (this.attendanceEndDate) {
      filtered = filtered.filter(record => new Date(record.date) <= new Date(this.attendanceEndDate));
    }

    // 4. Filter by month
    if (this.attendanceSelectedMonth > 0) {
      filtered = filtered.filter(record => new Date(record.date).getMonth() + 1 === +this.attendanceSelectedMonth);
    }

    // 5. Filter by year
    if (this.attendanceSelectedYear > 0) {
      filtered = filtered.filter(record => new Date(record.date).getFullYear() === +this.attendanceSelectedYear);
    }

    this.filteredAttendanceData = filtered;
    this.attendanceCurrentPage = 1; // Reset pagination
  }

  toggleAttendanceEmployeeDropdown(): void {
    this.isAttendanceDropdownOpen = !this.isAttendanceDropdownOpen;
    if (this.isAttendanceDropdownOpen) {
      this.attendanceEmployeeSearchText = '';
      const sourceList = this.allEmployeesList.length > 0 ? this.allEmployeesList : (this.webUsers || []);
      this.filteredAttendanceEmployeesForDropdown = [...sourceList];
    }
  }

  filterAttendanceEmployeesForDropdown(): void {
    const searchText = this.attendanceEmployeeSearchText.toLowerCase();
    const sourceList = this.allEmployeesList.length > 0 ? this.allEmployeesList : (this.webUsers || []);
    if (!searchText) {
      this.filteredAttendanceEmployeesForDropdown = [...sourceList];
      return;
    }
    this.filteredAttendanceEmployeesForDropdown = sourceList.filter((emp: any) =>
      emp.emp_name.toLowerCase().includes(searchText)
    );
  }

  isAttendanceEmployeeSelected(employee: any): boolean {
    // Check against a unique ID, like web_user_id or emp_id
    return this.selectedAttendanceEmployees.some(e => e.web_user_id === employee.web_user_id);
  }

  onAttendanceEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedAttendanceEmployees.push(employee);
    } else {
      this.selectedAttendanceEmployees = this.selectedAttendanceEmployees.filter(
        e => e.web_user_id !== employee.web_user_id
      );
    }
    this.applyAttendanceFilters();
  }

  onAttendanceFilterChange(): void {
    this.applyAttendanceFilters();
  }

  clearAttendanceFilters(): void {
    this.selectedAttendanceEmployees = [];
    this.attendanceEmpIdFilter = '';
    this.attendanceStartDate = '';
    this.attendanceEndDate = '';
    this.attendanceSelectedMonth = 0;
    this.attendanceSelectedYear = 0;
    this.isAttendanceDropdownOpen = false;
    this.applyAttendanceFilters();
  }

  getPresentDays(employee: any): number {
    return (
      employee.days?.filter((day: any) =>
        ['Present', 'Late', 'Early'].includes(day.status)
      )?.length || 0
    );
  }

  getAbsentDays(employee: any): number {
    return (
      employee.days?.filter((day: any) =>
        ['Absent', 'Leave'].includes(day.status)
      )?.length || 0
    );
  }

  getLateDays(employee: any): number {
    return (
      employee.days?.filter((day: any) => day.status === 'Late')?.length || 0
    );
  }

  getTotalDays(employee: any): number {
    return employee.days?.length || 0;
  }

  getAttendancePercentage(employee: any): number {
    const totalDays = this.getTotalDays(employee);
    if (totalDays === 0) return 0;
    const presentDays = this.getPresentDays(employee);
    return (presentDays / totalDays) * 100;
  }

  getTotalPresentDays(): number {
    return this.filteredAttendanceData.reduce(
      (sum, employee) => sum + this.getPresentDays(employee),
      0
    );
  }

  getTotalAbsentDays(): number {
    return this.filteredAttendanceData.reduce(
      (sum, employee) => sum + this.getAbsentDays(employee),
      0
    );
  }

  getAverageAttendancePercentage(): number {
    if (this.filteredAttendanceData.length === 0) return 0;
    const totalPercentage = this.filteredAttendanceData.reduce(
      (sum, employee) => sum + this.getAttendancePercentage(employee),
      0
    );
    return totalPercentage / this.filteredAttendanceData.length;
  }

  viewEmployeeDetails(employee: any): void {
    this.selectedEmployee = employee;
    this.modalService.open(this.employeeAttendanceDetails, { size: 'lg' });
  }

  downloadAttendanceCSV(): void {
    if (!this.filteredAttendanceData.length) {
      this.toastr.error('No data available to export.');
      return;
    }
    const rows = this.filteredAttendanceData.map((record, index) => ({
      'S.No': index + 1,
      'Employee Name': record.name || 'N/A',
      Date: record.date ? new Date(record.date).toLocaleDateString() : 'N/A',
      'Check-in': record.checkin || 'N/A',
      'Check-out': record.checkout || 'N/A',
      Status: record.status || 'N/A',
      'Worked Hours': record.worked_hours || 'N/A',
    }));
    let csv =
      'S.No,Employee Name,Date,Check-in,Check-out,Status,Worked Hours\n';
    rows.forEach((row) => {
      csv += `${row['S.No']},${row['Employee Name']},${row['Date']},${row['Check-in']},${row['Check-out']},${row['Status']},${row['Worked Hours']}\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'Attendance_Report.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  downloadAttendancePDF(): void {
    if (!this.filteredAttendanceData.length) {
      this.toastr.error('No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Attendance Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Employee Name',
        'Date',
        'Check-in',
        'Check-out',
        'Status',
        'Worked Hours',
      ],
    ];
    const rows = this.filteredAttendanceData.map((record, index) => [
      index + 1,
      record.name || 'N/A',
      record.date ? new Date(record.date).toLocaleDateString() : 'N/A',
      record.checkin || 'N/A',
      record.checkout || 'N/A',
      record.status || 'N/A',
      record.worked_hours || 'N/A',
    ]);
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
      },
      bodyStyles: {
        fontSize: 10,
        halign: 'left',
      },
    });
    doc.save('Attendance_Report.pdf');
  }


  openAllEmployeesModal(): void {
    this.isLoadingAllEmployeesList = true;
    this.allEmployeesListError = '';
    this.hrService.getAllEmployeesWithUser().subscribe({
      next: (response: any) => {
        this.allEmployeesList = response.data || [];
        this.clearEmployeeFilters(); // This will also apply the initial filter
        this.isLoadingAllEmployeesList = false;
        this.allEmployeesModalRef = this.modalService.open(this.allEmployeesModal, { size: 'xl', backdrop: 'static' });
      },
      error: (err: any) => {
        this.allEmployeesListError = 'Failed to load employees.';
        this.isLoadingAllEmployeesList = false;
      },
    });
  }

  // Add this new method to handle the focus event
  onFocusNameInput(): void {
    this.showNameSuggestions = true;
    // If the input is empty, show all names
    if (!this.employeeFilterName) {
      this.filteredNameSuggestions = this.allEmployeeNames;
    }
  }

  // The onEmployeeNameInput() method now only filters based on the search term
  onEmployeeNameInput(): void {
    const searchTerm = this.employeeFilterName.toLowerCase();
    this.filteredNameSuggestions = this.allEmployeeNames.filter((name) =>
      name.toLowerCase().includes(searchTerm)
    );
    this.showNameSuggestions = true;
    this.onEmployeeFilterChange(); // Filter the main table with the current input value
  }

  // Select a name from the suggestion list
  selectNameFromSuggestion(name: string): void {
    this.employeeFilterName = name;
    this.showNameSuggestions = false;
    this.onEmployeeFilterChange(); // Filter the table with the selected name
  }

  // Hide the dropdown list when the input loses focus
  hideNameSuggestions(): void {
    // Use a slight delay to allow the click event on the suggestion to register
    setTimeout(() => {
      this.showNameSuggestions = false;
    }, 200);
  }

  editEmployee(emp: any): void {
    if (this.allEmployeesModalRef) {
      this.allEmployeesModalRef.dismiss('Closed to open edit employee modal');
      this.allEmployeesModalRef = null;
    }
    this.editingEmployee = emp;
    this.employeeEditModalRef = this.modalService.open(this.employeeEditModal, {
      size: 'xl',
      backdrop: 'static',
    });
    this.profileData = null;
    this.isEditing = false;
    this.isAboutEditing = false;
    this.isSkillEditing = false;
    this.isOnboardEditing = false;
    this.isEmploymentEditing = false;
    this.isExperienceEditing = false;
    this.isEducationEditing = false;
    this.isPayrollEditing = false;
    this.overviewService
      .getCurrentOverview(emp.web_user_id || emp.id)
      .subscribe({
        next: (response) => {
          if (response.status === 'Success' && response.data) {
            this.payslipData = response.data.payslip;
            this.payrollSalaryComponents = response.data.salary_components;
            this.patchPayrollForm(
              this.payslipData,
              this.payrollSalaryComponents
            );
          } else {
            this.payslipData = null;
            this.payrollSalaryComponents = null;
            this.payrollForm.reset();
            this.earningsControl.clear();
            this.deductionsControl.clear();
            this.payrollForm.patchValue({
              web_user_id: emp.web_user_id || emp.id,
            });
            console.warn(
              'Payslip data not available for this employee:',
              response.status
            );
          }
        },
        error: (err) => {
          this.payslipData = null;
          this.payrollSalaryComponents = null;
          this.payrollForm.reset();
          this.earningsControl.clear();
          this.deductionsControl.clear();
          this.payrollForm.patchValue({
            web_user_id: emp.web_user_id || emp.id,
          });
          console.error('Error fetching payslip for employee:', err);
        },
      });
    this.profileService.getProfile(emp.web_user_id || emp.id).subscribe({
      next: (response) => {
        if (response.status !== 'Success') return;
        this.profileData = response.data;
        const [firstName, lastName] = (response.data.name || '').split(' ');
        this.profileForm.patchValue({
          web_user_id: emp.web_user_id || emp.id,
          first_name: firstName,
          last_name: lastName,
          dob: response.data.dob,
          official_email: response.data.email,
          address: response.data.address,
        });
        this.aboutForm.patchValue({
          web_user_id: emp.web_user_id || emp.id,
          about: response.data.about,
        });
        this.skillForm.patchValue({ web_user_id: emp.web_user_id || emp.id });
        this.skills.clear();
        (response.data.skills || []).forEach((skill: any) =>
          this.skills.push(
            this.fb.group({
              id: [skill.id],
              skill: [skill.skill],
              level: [skill.level],
            })
          )
        );
        this.experiences.clear();
        (response.data.experiences || []).forEach((exp: any) => {
          this.experiences.push(this.createExperienceGroup(exp));
        });
        this.educations.clear();
        (response.data.education || []).forEach((edu: any) => {
          this.educations.push(this.createEducationGroup(edu));
        });
        if (
          response.data?.onboardings &&
          response.data.onboardings.length > 0
        ) {
          const onboarding = response.data.onboardings[0];
          this.onboardForm.patchValue({
            web_user_id: emp.web_user_id || emp.id,
            welcome_email_sent: onboarding.welcome_email_sent ?? '',
            scheduled_date: onboarding.scheduled_date ?? '',
          });
        }
        this.employmentForm.patchValue({
          department: response.data.department || '',
          designation: response.data.designation || '',
          date_of_joining: response.data.date_of_joining || '',
          reporting_manager_name: response.data.reporting_manager_name || '',
          emp_id: response.data.emp_id || '',
        });
      },
      error: (err) => {
        this.toastr.error('Failed to load employee profile');
        if (this.employeeEditModalRef) {
          this.employeeEditModalRef.dismiss('Error loading profile');
          this.employeeEditModalRef = null;
        }
      },
    });
  }

  patchPayrollForm(payslip: any, salaryComponents: any): void {
    if (!payslip) {
      this.payrollForm.reset();
      this.earningsControl.clear();
      this.deductionsControl.clear();
      return;
    }
    this.payrollForm.patchValue({
      id: payslip.id,
      payroll_id: payslip.payroll_id,
      web_user_id:
        this.editingEmployee?.web_user_id || this.editingEmployee?.id,
      date: payslip.date,
      month: payslip.month,
      basic: parseFloat(payslip.basic),
      overtime: parseFloat(payslip.overtime),
      total_paid_days: parseFloat(payslip.total_paid_days),
      lop: parseFloat(payslip.lop),
      gross: parseFloat(payslip.gross),
      total_deductions: parseFloat(payslip.total_deductions),
      total_salary: parseFloat(payslip.total_salary),
      status: payslip.status,
    });
    this.earningsControl.clear();
    if (salaryComponents?.Earnings) {
      Object.entries(salaryComponents.Earnings).forEach(
        ([component, amount]) => {
          this.earningsControl.push(this.createSalaryComponentGroup());
        }
      );
    }
    this.deductionsControl.clear();
    if (salaryComponents?.Deductions) {
      Object.entries(salaryComponents.Deductions).forEach(
        ([component, amount]) => {
          this.deductionsControl.push(this.createSalaryComponentGroup());
        }
      );
    }
  }

  async downloadPayslipAdmin(): Promise<void> {
    try {
      if (!this.payslipData || !this.profileData) {
        console.error('Missing required payslip data for download');
        this.toastr.error(
          'Payslip data not available for download. Please ensure the data is loaded properly.'
        );
        return;
      }

      const doc = new jsPDF();
      const payroll = this.payslipData;
      const employeeData = this.profileData;

      // Prioritize 'logo' over 'brand_logo'
      let logoValue = employeeData?.admin_user?.logo || employeeData?.admin_user?.brand_logo;
      let companyLogoUrl = '';

      // --- Header (Left Aligned) ---
      doc.setFontSize(18);
      doc.setTextColor(40, 40, 40);
      doc.setFont('helvetica', 'bold');
      doc.text('PAYROLL', 14, 15);

      const payPeriod = (payroll.month || '').toUpperCase();
      if (payPeriod) {
        const payrollTextWidth = doc.getTextWidth('PAYROLL');
        const xPositionForPeriod = 14 + payrollTextWidth + 2;

        doc.setFontSize(17);
        doc.setTextColor(90, 90, 90);
        doc.setFont('helvetica', 'normal');
        doc.text(` ${payPeriod}`, xPositionForPeriod, 15);
      }

      // Reset font to avoid carrying 'bold' to the next text elements
      doc.setFont('helvetica', 'normal');

      // Fallback: Check localStorage if logo is missing in current state
      if (!logoValue) {
        try {
          const userData = localStorage.getItem('userData');
          if (userData) {
            const parsedUserData = JSON.parse(userData);
            const adminUser = parsedUserData?.admin_user || parsedUserData?.employee_details?.admin_user;
            logoValue = adminUser?.logo || adminUser?.brand_logo;
          }
        } catch (error) {
          console.error('Error parsing userData from localStorage for logo:', error);
        }
      }

      if (logoValue) {
        if (logoValue.startsWith('http')) {
          companyLogoUrl = logoValue;
        }
      }

      if (companyLogoUrl) {
        try {
          const base64 = await this.getBase64ImageFromURL(companyLogoUrl);
          doc.addImage(base64, "PNG", 150, 10, 40, 40);
        } catch (err) {
          console.error("⚠️ Error loading logo:", err);
        }
      } else if (logoValue && logoValue.startsWith('data:image')) {
        try {
          doc.addImage(logoValue, "PNG", 150, 10, 40, 20);
        } catch (err) {
          console.error("⚠️ Error adding Base64 logo:", err);
        }
      }

      let companyAddress = employeeData?.admin_user?.address || 'Company Address Not Available';

      // If address is not found in employeeDetails, get it directly from localStorage
      if (companyAddress === 'Company Address Not Available') {
        try {
          const userData = localStorage.getItem('userData');
          if (userData) {
            const parsedUserData = JSON.parse(userData);
            companyAddress = parsedUserData?.admin_user?.address || 'Company Address Not Available';
          }
        } catch (error) {
          console.error('Error parsing userData from localStorage:', error);
        }
      }

      // --- Company Info ---
      const companyName = (employeeData?.admin_user?.company_name || 'Thikse Software Solution Private Limited').toUpperCase();
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      doc.setFont('helvetica', 'bold');
      doc.text(companyName, 14, 28);

      // Address
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      doc.setFont('helvetica', 'bold');

      const maxAddressWidth = 90;
      const wrappedAddress = doc.splitTextToSize(companyAddress.toUpperCase(), maxAddressWidth);
      doc.text(wrappedAddress, 14, 34);

      // --- Employee Name ---
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text(`${employeeData.name || 'N/A'}`.toUpperCase(), 14, 50);

      // Top horizontal line
      doc.setLineWidth(0.5);
      doc.line(14, 52, 200, 52);

      // --- Enhanced Employee Details Grid ---
      (doc as any).autoTable({
        startY: 55,
        theme: 'plain',
        styles: {
          cellPadding: { top: 2, right: 2, bottom: 5, left: 2 },
          lineWidth: { bottom: 0.2 },
          lineColor: [200, 200, 200],
          minCellHeight: 14
        },
        columnStyles: {
          0: { cellWidth: 46 },
          1: { cellWidth: 46 },
          2: { cellWidth: 46 },
          3: { cellWidth: 46 },
        },
        body: [
          [
            `Employee ID\n${employeeData.emp_id || 'N/A'}`,
            `Employee Name\n${employeeData.name || 'N/A'}`,
            `Designation\n${employeeData.designation || 'N/A'}`,
            `Date of Joining\n${employeeData.date_of_joining || 'N/A'}`
          ],
          [
            `Pay Period\n${(payroll.month || 'N/A').toUpperCase()}`,
            `Pay Date\n${payroll.date || 'N/A'}`,
            `PF A/C No.\n${employeeData.onboardings?.[0]?.pf_account_no || 'N/A'}`,
            `UAN\n${employeeData.onboardings?.[0]?.uan || 'N/A'}`
          ],
          [
            `Paid Days\n${payroll.total_paid_days || '30'}`,
            `LOP Days\n${payroll.lop || '0'}`,
            ''
          ]
        ],
        willDrawCell: (data: any) => {
          if (data.section === 'body') {
            const isLastRow = data.row.index === data.table.body.length - 1;
            if (data.cell.raw === '' || isLastRow) {
              data.cell.styles.lineWidth = 0;
            }
          }
        },
        didDrawCell: (data: any) => {
          if (data.section === 'body') {
            if (data.row.index === 0 || data.row.index === 1) {
              doc.setDrawColor(200, 200, 200);
              doc.setLineWidth(0.1);
              doc.line(
                data.cell.x,
                data.cell.y + data.cell.height,
                data.cell.x + data.cell.width,
                data.cell.y + data.cell.height
              );
            }
          }
          if (data.section === 'body' && data.cell.text && data.cell.text[0].includes('\n')) {
            const [label, value] = data.cell.text[0].split('\n');
            doc.setFillColor(255, 255, 255);
            doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
            const textX = data.cell.x + data.cell.padding('left');
            const textY = data.cell.y + data.cell.padding('top');
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.setFont('helvetica', 'normal');
            doc.text(label, textX, textY + 2);
            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text(value, textX, textY + 8);
          }
        }
      });

      // Divider line
      doc.setLineWidth(0.5);
      doc.line(14, (doc as any).lastAutoTable.finalY + 2, 200, (doc as any).lastAutoTable.finalY + 2);

      let y = (doc as any).lastAutoTable.finalY + 10;

      // --- Earnings & Deductions Side by Side ---
      doc.setFontSize(14);
      doc.text('Earnings', 14, y);
      doc.text('Deductions', 115, y);

      // --- Earnings and Deductions Tables (Side by Side with Blue Headers) ---

      // Prepare earnings data
      const earningsData: any[] = [['Component', 'Amount']];
      if (this.payrollSalaryComponents?.Earnings) {
        Object.entries(this.payrollSalaryComponents.Earnings).forEach(([key, value]) => {
          earningsData.push([key, `Rs. ${Number(value).toFixed(2)}`]);
        });
      }
      const totalEarnings = payroll.gross || 0;
      earningsData.push([
        { content: 'Total Earnings (A)', styles: { fontStyle: 'bold' } },
        { content: `Rs. ${Number(totalEarnings).toFixed(2)}`, styles: { fontStyle: 'bold' } }
      ]);

      // Prepare deductions data
      const deductionsData: any[] = [['Component', 'Amount']];
      if (this.payrollSalaryComponents?.Deductions) {
        Object.entries(this.payrollSalaryComponents.Deductions).forEach(([key, value]) => {
          deductionsData.push([key, `Rs. ${Number(value).toFixed(2)}`]);
        });
      }
      const totalDeductions = payroll.total_deductions || 0;
      deductionsData.push([
        { content: 'Total Deductions (B)', styles: { fontStyle: 'bold' } },
        { content: `Rs. ${Number(totalDeductions).toFixed(2)}`, styles: { fontStyle: 'bold' } }
      ]);

      // Earnings Table
      (doc as any).autoTable({
        startY: y + 5,
        margin: { left: 14 },
        tableWidth: 90,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 55, halign: 'left' },
          1: { cellWidth: 35, halign: 'right' },
        },
        body: earningsData,
      });

      // Deductions Table
      (doc as any).autoTable({
        startY: y + 5,
        margin: { left: 115 },
        tableWidth: 90,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 55, halign: 'left' },
          1: { cellWidth: 35, halign: 'right' },
        },
        body: deductionsData,
      });

      // Vertical divider
      doc.setLineWidth(0.5);
      doc.line(110, y - 2, 110, (doc as any).lastAutoTable.finalY + 2);

      // Add more spacing before the Summary section
      y = (doc as any).lastAutoTable.finalY + 20;

      // --- Summary Section ---
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('SUMMARY', 14, y);

      // Top horizontal line
      doc.setLineWidth(0.5);
      doc.line(14, y + 2, 200, y + 2);

      (doc as any).autoTable({
        startY: y + 5,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
        columnStyles: {
          0: { cellWidth: 48, halign: 'left' },
          1: { cellWidth: 48, halign: 'left' },
          2: { cellWidth: 48, halign: 'left' },
          3: { cellWidth: 48, halign: 'left' },
        },
        body: [['Total Earnings', 'Total Deductions', 'Net Salary', 'Annual CTC']],
      });

      const annualCTC = (Number(payroll.total_salary) || 0) * 12;

      (doc as any).autoTable({
        startY: (doc as any).lastAutoTable.finalY,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 2, lineWidth: 0, textColor: [0, 0, 0], fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 48, halign: 'left' },
          1: { cellWidth: 48, halign: 'left' },
          2: { cellWidth: 48, halign: 'left' },
          3: { cellWidth: 48, halign: 'left' },
        },
        body: [[
          `Rs. ${Number(totalEarnings).toFixed(2)}`,
          `Rs. ${Number(totalDeductions).toFixed(2)}`,
          `Rs. ${Number(payroll.total_salary).toFixed(2)}`,
          `Rs. ${annualCTC.toFixed(2)}`,
        ]],
      });

      // --- Net Pay Section with Background ---
      let yPosition = (doc as any).lastAutoTable.finalY + 10;

      const formatCurrency = (amount: any): string => {
        const num = Number(amount) || 0;
        return `Rs. ${num.toFixed(2)}`;
      };

      const netSalary = Number(payroll.total_salary) || 0;
      const netPay = formatCurrency(netSalary);

      // Number to words helper
      const numberToWordsLocal = (num: number): string => {
        const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        num = Math.round(num);
        if (num < 20) return a[num];
        if (num < 100) return b[Math.floor(num / 10)] + (num % 10 ? ' ' + a[num % 10] : '');
        if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred ' + (num % 100 ? numberToWordsLocal(num % 100) : '');
        if (num < 100000) return numberToWordsLocal(Math.floor(num / 1000)) + ' Thousand ' + (num % 1000 ? numberToWordsLocal(num % 1000) : '');
        if (num < 10000000) return numberToWordsLocal(Math.floor(num / 100000)) + ' Lakh ' + (num % 100000 ? numberToWordsLocal(num % 100000) : '');
        return num.toString();
      };

      const netSalaryInWords = numberToWordsLocal(netSalary) + ' Rupees Only';

      // Background Box
      doc.setFillColor(245, 247, 250);
      doc.rect(14, yPosition, 182, 25, 'F');

      // Line 1: Net Salary Payable
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      doc.text('Net Salary Payable', 20, yPosition + 8);

      doc.setFont('helvetica', 'bold');
      doc.text(netPay, 60, yPosition + 8);

      // Line 2: Net Salary in words
      doc.setFont('helvetica', 'normal');
      doc.text('Net Salary in words', 20, yPosition + 18);

      doc.setFont('helvetica', 'bold');
      const wrappedWords = doc.splitTextToSize(netSalaryInWords, 120);
      doc.text(wrappedWords, 60, yPosition + 18);

      // --- Note ---
      doc.setFontSize(10);
      doc.setTextColor(120, 120, 120);
      doc.text('Note: All amounts displayed in this payslip are in INR', 14, yPosition + 35);

      // --- Save PDF ---
      const fileName = `Payslip_${employeeData.name?.replace(/\s+/g, '_') || 'Employee'}_${payroll.month?.replace(/\s+/g, '_') || 'Unknown'}.pdf`;
      doc.save(fileName);

      this.toastr.success('Payslip downloaded successfully!');
    } catch (error) {
      console.error('Error generating payslip PDF:', error);
      this.toastr.error('Failed to generate payslip PDF');
    }
  }





  saveProfile() {
    if (this.profileForm.valid) {
      const formData = { ...this.profileForm.value };
      formData.name = `${formData.first_name} ${formData.last_name}`;
      delete formData.first_name;
      delete formData.last_name;
      this.profileService.updateEmployeeProfile(formData).subscribe({
        next: (res) => {
          if (res.status === 'Success') {
            const employeeId =
              this.editingEmployee.web_user_id || this.editingEmployee.id;
            this.profileService.getProfile(employeeId).subscribe({
              next: (profileResponse) => {
                if (profileResponse.status === 'Success') {
                  this.profileData = profileResponse.data;
                  this.isEditing = false;
                  this.toastr.success(this.hrAdminMessages.personal_details_update_success || 'Personal details updated successfully!');
                } else {
                  console.error(
                    'Failed to re-fetch profile data after profile update.'
                  );
                  this.toastr.error(
                    this.hrAdminMessages.profile_save_refresh_error || 'Profile saved, but failed to refresh display. Please reload the page.'
                  );
                  this.isEditing = false;
                }
              },
              error: (fetchError) => {
                console.error('Failed to re-fetch profile data:', fetchError);
                this.toastr.error(
                  this.hrAdminMessages.profile_save_refresh_error || 'Profile saved, but failed to refresh display. Please reload the page.'
                );
                this.isEditing = false;
              },
            });
          } else {
            console.error('Failed to update profile:', res.message);
            this.toastr.error(
              (this.hrAdminMessages.update_failed || 'Update failed: ') + `${res.message || 'Please try again.'}`,
              'Error'
            );
          }
        },
        error: (err) => {
          console.error('Error updating profile:', err);
          this.toastr.error(
            this.hrAdminMessages.profile_save_error || 'An error occurred while saving profile. Please check your connection and try again.'
          );
        },
      });
    } else {
      this.profileForm.markAllAsTouched();
      this.toastr.error(this.hrAdminMessages.form_error || 'Please correct the form errors before saving.');
    }
  }

  saveAbout() {
    if (this.aboutForm.valid) {
      this.profileService
        .updateEmployeeProfile(this.aboutForm.value)
        .subscribe({
          next: (res) => {
            if (res.status === 'Success') {
              this.profileData.about = this.aboutForm.value.about;
              this.isAboutEditing = false;
            } else {
              console.error('Failed to update about section:', res.message);
              this.toastr.error(
                (this.hrAdminMessages.update_failed_try_again || 'Update failed.') + ` ${res.message || 'Please try again.'}`,
                'Error'
              );
            }
          },
          error: (err) => {
            console.error('Error updating about section:', err);
            this.toastr.error(
              this.hrAdminMessages.generic_error_try_again || 'An error occurred. Please check your connection and try again.'
            );
          },
        });
    } else {
      this.aboutForm.markAllAsTouched();
    }
  }

  saveSkill() {
    if (this.skillForm.valid) {
      const payloads = this.skills.controls.map((skillGroup) => {
        const skillValue = skillGroup.value;
        return {
          web_user_id:
            this.editingEmployee.web_user_id || this.editingEmployee.id,
          id: skillValue.id || null,
          skill: skillValue.skill,
          level: skillValue.level,
        };
      });

      const requests = payloads.map((payload) =>
        this.profileService.updateOrCreateSkill(payload)
      );
      forkJoin(requests).subscribe({
        next: (responses) => {

          const employeeId =
            this.editingEmployee.web_user_id || this.editingEmployee.id;
          this.profileService.getProfile(employeeId).subscribe({
            next: (profileResponse) => {
              if (profileResponse.status === 'Success') {
                this.profileData = profileResponse.data;
                this.isSkillEditing = false;
                this.skills.clear();
                (this.profileData.skills || []).forEach((skill: any) =>
                  this.skills.push(
                    this.fb.group({
                      id: [skill.id],
                      skill: [skill.skill],
                      level: [skill.level],
                    })
                  )
                );
                this.toastr.success('Skills updated successfully!');
              } else {
                console.error(
                  'Failed to re-fetch profile data after skill update.'
                );
                this.toastr.error(
                  this.hrAdminMessages.skills_save_refresh_error || 'Skills saved, but failed to refresh display. Please reload the page.'
                );
                this.isSkillEditing = false;
              }
            },
            error: (fetchError) => {
              console.error('Failed to re-fetch profile data:', fetchError);
              this.toastr.error(
                this.hrAdminMessages.skills_save_refresh_error || 'Skills saved, but failed to refresh display. Please reload the page.'
              );
              this.isSkillEditing = false;
            },
          });
        },
        error: (err) => {
          console.error('Error saving skills:', err);
          this.errorMessage = this.hrAdminMessages.skills_save_error || 'Failed to save skills. Please try again.';
          this.toastr.error(this.errorMessage, 'Error');
        },
      });
    } else {
      this.skillForm.markAllAsTouched();
      this.toastr.error(
        'Please correct the errors in the skill form before saving.'
      );
    }
  }

  saveonboard() {
    if (this.onboardForm.valid) {
      const formData = new FormData();

      // 1. This is your single source of truth for the ID
      formData.append(
        'web_user_id',
        this.editingEmployee.web_user_id || this.editingEmployee.id.toString()
      );

      Object.entries(this.onboardForm.value).forEach(([key, value]) => {

        // 2. 🚨 THE FIX: Skip the 'web_user_id' from the form value
        if (key === 'web_user_id') {
          return;
        }

        // 3. The rest of your logic remains the same
        if (value instanceof File) {
          formData.append(key, value);
        } else if (
          typeof value === 'string' ||
          typeof value === 'number' ||
          typeof value === 'boolean'
        ) {
          formData.append(key, value.toString());
        }
      });

      this.profileService.updateOnboardingDocuments(formData).subscribe({
        next: (res) => {
          if (res.status === 'Success') {

            const employeeId =
              this.editingEmployee.web_user_id || this.editingEmployee.id;
            this.profileService.getProfile(employeeId).subscribe({
              next: (profileResponse) => {
                if (profileResponse.status === 'Success') {
                  this.profileData = profileResponse.data;
                  this.isOnboardEditing = false;
                  this.toastr.success(
                    'Onboarding documents updated successfully!'
                  );
                } else {
                  console.error(
                    'Failed to re-fetch profile data after onboarding update.'
                  );
                  this.toastr.error(
                    this.hrAdminMessages.onboarding_save_refresh_error || 'Onboarding data saved, but failed to refresh display. Please reload the page.'
                  );
                  this.isOnboardEditing = false;
                }
              },
              error: (fetchError) => {
                console.error('Failed to re-fetch profile data:', fetchError);
                this.toastr.error(
                  this.hrAdminMessages.onboarding_save_refresh_error || 'Onboarding data saved, but failed to refresh display. Please reload the page.'
                );
                this.isOnboardEditing = false;
              },
            });
          } else {
            console.error(
              'Failed to update onboarding documents:',
              res.message
            );
            this.toastr.error(
              (this.hrAdminMessages.update_failed || 'Update failed: ') + `${res.message || 'Please try again.'}`,
              'Error'
            );
          }
        },
        error: (err) => {
          console.error('Error updating onboarding documents:', err);
          this.toastr.error(
            this.hrAdminMessages.onboarding_save_error || 'An error occurred while saving onboarding documents. Please check your connection and try again.'
          );
        },
      });
    } else {
      this.onboardForm.markAllAsTouched();
      this.toastr.error(this.hrAdminMessages.form_error || 'Please correct the form errors before saving.');
    }
  }

  saveEmploymentDetails() {
    if (this.employmentForm.valid) {
      const webUserId =
        this.editingEmployee.web_user_id || this.editingEmployee.id;
      const payload = this.employmentForm.value;
      this.profileService
        .updateEmploymentDetails(webUserId, payload)
        .subscribe({
          next: (res: any) => {
            if (res.status === 'Success') {
              this.profileService
                .getProfile(webUserId)
                .subscribe((profileResponse) => {
                  if (profileResponse.status === 'Success') {
                    this.profileData = profileResponse.data;
                    this.isEmploymentEditing = false;
                    this.employmentForm.patchValue(this.profileData);
                    this.toastr.success(
                      this.hrAdminMessages.employment_update_success || 'Employment details updated successfully!'
                    );
                  } else {
                    console.error(
                      'Failed to re-fetch profile after employment update.'
                    );
                    this.toastr.error(
                      this.hrAdminMessages.employment_save_refresh_error || 'Employment details saved, but failed to refresh display.'
                    );
                  }
                });
            } else {
              this.toastr.error(
                (this.hrAdminMessages.update_failed_try_again || 'Update failed.') + ` ${res.message || 'Unknown error.'}`,
                'Error'
              );
            }
          },
          error: (err: any) => {
            console.error('Failed to update employment details:', err);
            this.toastr.error(
              this.hrAdminMessages.employment_update_failed || 'Failed to update employment details. Please try again.'
            );
          },
        });
    } else {
      this.toastr.warning(
        this.hrAdminMessages.employment_form_error || 'Please fill all required employment fields correctly.'
      );
      this.employmentForm.markAllAsTouched();
    }
  }

  saveExperience() {
    if (this.onexperienceForm.valid) {
      const experiencesToSave = this.experiences.controls.map((group) => {
        const value = group.value;
        return {
          id: value.id || null,
          web_user_id:
            this.editingEmployee?.web_user_id || this.editingEmployee?.id,
          company_name: value.company_name,
          no_of_yrs: value.no_of_yrs,
          role: value.role,
          duration: value.duration,
          responsibilities: value.responsibilities,
          achievements: value.achievements || '',
        };
      });
      if (experiencesToSave.length === 0) {
        this.toastr.error(this.hrAdminMessages.no_experiences_save || 'No experiences to save.');
        return;
      }
      const requests = experiencesToSave.map((payload) =>
        this.profileService.updateOrCreateExperience(payload)
      );
      forkJoin(requests).subscribe({
        next: (responses) => {
          const employeeId =
            this.editingEmployee?.web_user_id || this.editingEmployee?.id;
          this.profileService
            .getProfile(employeeId)
            .subscribe((profileResponse) => {
              if (profileResponse.status === 'Success') {
                this.profileData = profileResponse.data;
                this.isExperienceEditing = false;
                this.editingExperienceIndex = null;
                this.experiences.clear();
                (this.profileData.experiences || []).forEach((exp: any) =>
                  this.experiences.push(this.createExperienceGroup(exp))
                );
                this.toastr.success(this.hrAdminMessages.experience_update_success || 'Experience entries updated successfully!');
              } else {
                console.error(
                  'Failed to re-fetch profile after experience update.'
                );
                this.toastr.error(
                  this.hrAdminMessages.experience_save_refresh_error || 'Experience saved, but failed to refresh display. Please reload the page.'
                );
              }
            });
        },
        error: (error) => {
          console.error('Error saving experiences:', error);
          this.toastr.error(this.hrAdminMessages.experience_save_error || 'Error saving experiences');
        },
      });
    } else {
      this.toastr.error(
        this.hrAdminMessages.experience_form_error || 'Please fill in all required fields and ensure they meet the validation rules.'
      );
      this.onexperienceForm.markAllAsTouched();
    }
  }

  saveEducation() {
    if (this.educationForm.valid) {
      const educationsToSave = this.educations.controls.map((group) => {
        const value = group.value;
        return {
          id: value.id || null,
          web_user_id:
            this.editingEmployee?.web_user_id || this.editingEmployee?.id,
          qualification: value.qualification,
          university: value.university,
          year_of_passing: value.year_of_passing,
        };
      });
      if (educationsToSave.length === 0) {
        this.toastr.error(this.hrAdminMessages.no_education_save || 'No education entries to save.');
        return;
      }
      const requests = educationsToSave.map((payload) =>
        this.profileService.updateOrCreateEducation(payload)
      );
      forkJoin(requests).subscribe({
        next: (responses) => {
          const employeeId =
            this.editingEmployee?.web_user_id || this.editingEmployee?.id;
          this.profileService
            .getProfile(employeeId)
            .subscribe((profileResponse) => {
              if (profileResponse.status === 'Success') {
                this.profileData = profileResponse.data;
                this.isEducationEditing = false;
                this.editingEducationIndex = null;
                this.educations.clear();
                (this.profileData.education || []).forEach((edu: any) =>
                  this.educations.push(this.createEducationGroup(edu))
                );
                this.toastr.success(this.hrAdminMessages.education_update_success || 'Education entries updated successfully!');
              } else {
                console.error(
                  'Failed to re-fetch profile after education update.'
                );
                this.toastr.error(
                  this.hrAdminMessages.education_save_refresh_error || 'Education saved, but failed to refresh display. Please reload the page.'
                );
              }
            });
        },
        error: (error) => {
          console.error('Error saving education entries:', error);
          this.toastr.error(this.hrAdminMessages.education_save_error || 'Error saving education entries');
        },
      });
    } else {
      this.toastr.error(
        this.hrAdminMessages.education_form_error || 'Please fill in all required fields for education and ensure they meet the validation rules.'
      );
      this.educationForm.markAllAsTouched();
    }
  }

  savePayroll(): void {
    if (this.payrollForm.invalid) {
      this.payrollForm.markAllAsTouched();
      this.toastr.error(this.hrAdminMessages.payroll_form_error || 'Please fill all required payroll fields correctly.');
      console.error('Payroll form is invalid:', this.payrollForm.errors);
      return;
    }
    const payrollData = this.payrollForm.value;
    const webUserId =
      this.editingEmployee?.web_user_id || this.editingEmployee?.id;
    const payload = {
      id: payrollData.id,
      payroll_id: payrollData.payroll_id,
      web_user_id: webUserId,
      date: payrollData.date,
      time: payrollData.time || new Date().toLocaleTimeString('en-GB'),
      month: payrollData.month,
      basic: payrollData.basic,
      overtime: payrollData.overtime,
      total_paid_days: payrollData.total_paid_days,
      lop: payrollData.lop,
      gross: payrollData.gross,
      total_deductions: payrollData.total_deductions,
      total_salary: payrollData.total_salary,
      status: payrollData.status,
      salary_components: {
        Earnings: this.earningsControl.controls.reduce(
          (acc: { [key: string]: number }, group) => {
            acc[group.get('component')?.value] = parseFloat(
              group.get('amount')?.value
            );
            return acc;
          },
          {}
        ),
        Deductions: this.deductionsControl.controls.reduce(
          (acc: { [key: string]: number }, group) => {
            acc[group.get('component')?.value] = parseFloat(
              group.get('amount')?.value
            );
            return acc;
          },
          {}
        ),
      },
    };
    this.profileService.updatePayslip(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.toastr.success(this.hrAdminMessages.payroll_update_success || 'Payroll data updated successfully!');
          this.isPayrollEditing = false;
          this.overviewService
            .getCurrentOverview(webUserId)
            .subscribe((overviewResponse) => {
              if (
                overviewResponse.status === 'Success' &&
                overviewResponse.data
              ) {
                this.payslipData = overviewResponse.data.payslip;
                this.payrollSalaryComponents =
                  overviewResponse.data.salary_components;
                this.patchPayrollForm(
                  this.payslipData,
                  this.payrollSalaryComponents
                );
              } else {
                console.error('Failed to re-fetch payroll data after update.');
                this.toastr.error(
                  this.hrAdminMessages.payroll_save_refresh_error || 'Payroll data saved, but failed to refresh display.'
                );
              }
            });
        } else {
          this.toastr.error(
            (this.hrAdminMessages.payroll_update_failed || 'Failed to update payroll data: ') + `${res.message || 'Unknown error.'}`,
            'Error'
          );
        }
      },
      error: (err) => {
        console.error('Error updating payroll data:', err);
        this.toastr.error(this.hrAdminMessages.payroll_update_error || 'Error updating payroll data. Please try again.');
      },
    });
  }

  cancelAboutEdit() {
    this.isAboutEditing = false;
    this.aboutForm.patchValue({ about: this.profileData.about });
  }

  cancelSkillEdit() {
    this.isSkillEditing = false;
    this.skills.clear();
    if (this.profileData?.skills) {
      (this.profileData.skills || []).forEach((skill: any) =>
        this.skills.push(
          this.fb.group({
            id: [skill.id],
            skill: [skill.skill],
            level: [skill.level],
          })
        )
      );
    }
  }

  cancelPersonalEdit() {
    this.isEditing = false;
    if (this.profileData) {
      const [firstName, lastName] = (this.profileData.name || '').split(' ');
      this.profileForm.patchValue({
        first_name: firstName,
        last_name: lastName,
        dob: this.profileData.dob,
        official_email: this.profileData.email,
        address: this.profileData.address,
      });
    }
  }

  cancelExperienceEdit() {
    this.isExperienceEditing = false;
    this.editingExperienceIndex = null;
    this.experiences.clear();
    if (this.profileData?.experiences) {
      (this.profileData.experiences || []).forEach((exp: any) => {
        this.experiences.push(this.createExperienceGroup(exp));
      });
    }
  }

  cancelEducationEdit() {
    this.isEducationEditing = false;
    this.editingEducationIndex = null;
    this.educations.clear();
    if (this.profileData?.education) {
      (this.profileData.education || []).forEach((edu: any) => {
        this.educations.push(this.createEducationGroup(edu));
      });
    }
  }

  cancelPayrollEdit(): void {
    this.isPayrollEditing = false;
    if (this.payslipData) {
      this.patchPayrollForm(this.payslipData, this.payrollSalaryComponents);
    } else {
      this.payrollForm.reset();
      this.earningsControl.clear();
      this.deductionsControl.clear();
    }
  }

  addSkill(skill: any = { id: null, skill: '', level: '' }): void {
    this.skills.push(
      this.fb.group({
        id: [skill.id],
        skill: [
          skill.skill,
          [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(100),
            this.englishLettersOnly,
          ],
        ],
        level: [skill.level, Validators.required],
      })
    );
  }

  removeSkill(index: number): void {
    const skillGroup = this.skills.at(index);
    const skillId = skillGroup.get('id')?.value;
    const skillName = skillGroup.get('skill')?.value;
    const skillLevel = skillGroup.get('level')?.value;

    if (!skillId) {
      this.skills.removeAt(index);
      return;
    }

    const payload = {
      web_user_id: this.editingEmployee.web_user_id || this.editingEmployee.id,
      id: skillId,
      skill: skillName,
      level: skillLevel,
    };

    this.skillToDeletePayload = payload;
    this.skillToDeleteIndex = index;
    this.showDeleteSkillPopup = true;
    // Removed old confirm dialog
    /*
    if (confirm('Are you sure you want to delete this skill?')) {
      this.profileService.deleteSkill(payload).subscribe({
        next: (response) => {
          if (response) {
            this.skills.removeAt(index);
          }
        },
      });
    }
    */
  }

  confirmDeleteSkill(): void {
    if (!this.skillToDeletePayload || this.skillToDeleteIndex === null) return;

    this.profileService.deleteSkill(this.skillToDeletePayload).subscribe({
      next: (response) => {
        if (response) {
          if (this.skillToDeleteIndex !== null) {
            this.skills.removeAt(this.skillToDeleteIndex);
          }
          // Reset state
          this.cancelDeleteSkill();
        }
      },
      error: (err) => {
        console.error('Error deleting skill:', err);
        // Optionally show toast error here
        this.cancelDeleteSkill();
      }
    });
  }

  cancelDeleteSkill(): void {
    this.showDeleteSkillPopup = false;
    this.skillToDeleteIndex = null;
    this.skillToDeletePayload = null;
  }
  removeSkillFromView(index: number): void {
    if (
      !this.profileData ||
      !this.profileData.skills ||
      !this.profileData.skills[index]
    ) {
      return;
    }
    const skill = this.profileData.skills[index];
    const payload = {
      web_user_id: this.editingEmployee.web_user_id || this.editingEmployee.id,
      id: skill.id,
      skill: skill.skill,
      level: skill.level,
    };
    this.profileService.deleteSkill(payload).subscribe({
      next: (response) => {
        if (response) {
          this.profileData.skills.splice(index, 1);
          this.refreshProfileData();
        }
      },
      error: (error) => {
        console.error('Error deleting skill:', error);
        this.toastr.error(this.hrAdminMessages.skill_delete_failed || 'Failed to delete skill. Please try again.');
      },
    });
  }

  refreshProfileData(): void {
    if (this.editingEmployee) {
      const userId =
        this.editingEmployee.web_user_id || this.editingEmployee.id;
      this.profileService.getProfile(userId).subscribe({
        next: (data) => {
          this.profileData = data.data;
          this.skills.clear();
          (this.profileData.skills || []).forEach((skill: any) =>
            this.skills.push(
              this.fb.group({
                id: [skill.id],
                skill: [skill.skill],
                level: [skill.level],
              })
            )
          );
          this.experiences.clear();
          (this.profileData.experiences || []).forEach((exp: any) => {
            this.experiences.push(this.createExperienceGroup(exp));
          });
          this.educations.clear();
          (this.profileData.education || []).forEach((edu: any) => {
            this.educations.push(this.createEducationGroup(edu));
          });
        },
        error: (error) => {
          console.error('Error refreshing profile data:', error);
        },
      });
    }
  }

  addExperience(): void {
    const newExperienceGroup = this.createExperienceGroup();
    this.experiences.push(newExperienceGroup);
    this.editingExperienceIndex = this.experiences.length - 1;
  }

  // removeExperience(index: number): void {
  //   const expGroup = this.experiences.at(index);
  //   const expId = expGroup.get('id')?.value;
  //   if (!expId) {
  //     this.experiences.removeAt(index);
  //     this.editingExperienceIndex = null;
  //     return;
  //   }
  //   const payload = {
  //     web_user_id: this.editingEmployee.web_user_id || this.editingEmployee.id,
  //     id: expId,
  //   };
  //   this.profileService.deleteExperience(payload).subscribe({
  //     next: (response) => {
  //       if (response) {
  //         this.experiences.removeAt(index);
  //         this.editingExperienceIndex = null;
  //         this.editEmployee(this.editingEmployee);
  //         // console.log('Experience deleted successfully');
  //       } else {
  //         this.toastr.error('Failed to delete experience');
  //       }
  //     },
  //     error: (err) => {
  //       console.error('Error deleting experience:', err);
  //       this.toastr.error('Error deleting experience');
  //     },
  //   });
  // }
  removeExperience(index: number): void {
    const expGroup = this.experiences.at(index);
    const expId = expGroup.get('id')?.value;

    if (!expId) {
      this.experiences.removeAt(index);

      // ALSO remove from profileData immediately
      if (this.profileData?.experiences) {
        this.profileData.experiences.splice(index, 1);
      }

      this.editingExperienceIndex = null;
      return;
    }

    const payload = {
      web_user_id: this.userId,
      id: expId
    };

    this.experienceToDeletePayload = payload;
    this.experienceToDeleteIndex = index;
    this.showDeleteExperiencePopup = true;
  }

  confirmDeleteExperience(): void {
    if (!this.experienceToDeletePayload || this.experienceToDeleteIndex === null) return;

    this.profileService.deleteExperience(this.experienceToDeletePayload).subscribe({
      next: (response) => {
        if (response) {

          // 1️⃣ Remove from FormArray
          if (this.experienceToDeleteIndex !== null) {
            this.experiences.removeAt(this.experienceToDeleteIndex);
          }

          const expId = this.experienceToDeletePayload.id;

          // 2️⃣ REMOVE FROM LOADED PROFILE DATA
          if (this.profileData?.experiences) {
            this.profileData.experiences =
              this.profileData.experiences.filter((exp: any) => exp.id !== expId);
          }

          // 3️⃣ Reset editing
          this.editingExperienceIndex = null;

          // ❌ DO NOT reload profile here → it overwrites form!
          // this.loadProfile();
          this.cancelDeleteExperience();
        }
      },
      error: (err) => {
        console.error('Error deleting experience:', err);
        this.toastr.error(this.hrAdminMessages.experience_delete_error || 'Error deleting experience');
        this.cancelDeleteExperience();
      }
    });
  }

  cancelDeleteExperience(): void {
    this.showDeleteExperiencePopup = false;
    this.experienceToDeleteIndex = null;
    this.experienceToDeletePayload = null;
  }


  addEducation(): void {
    this.educations.push(this.createEducationGroup());
    this.editingEducationIndex = this.educations.length - 1;
  }
  // Updated onFileSelected method with PDF validation
  onFileSelected(event: any, fieldName: string): void {
    const file = event.target.files[0];

    if (file) {
      // Validate file type - only PDF allowed
      if (file.type !== 'application/pdf') {
        this.toastr.error(this.hrAdminMessages.only_pdf_allowed || 'Only PDF files are allowed. Please select a PDF file.');
        event.target.value = ''; // Clear the input
        return;
      }

      // Optional: Validate file size (e.g., max 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB in bytes
      if (file.size > maxSize) {
        this.toastr.error(this.hrAdminMessages.file_size_error_5mb || 'File size must be less than 5MB. Please select a smaller file.');
        event.target.value = ''; // Clear the input
        return;
      }

      // If validation passes, proceed with file handling
      this.onboardForm.patchValue({ [fieldName]: file });
      this.onboardingFileNames[fieldName] = file.name; // Store the name for display
      this.uploadedFlags[fieldName] = true;
    }
  }

  getWidth(level: string): string {
    switch (level) {
      case 'Expert':
        return '100%';
      case 'Advanced':
        return '80%';
      case 'Intermediate':
        return '50%';
      case 'Beginner':
        return '30%';
      default:
        return '0%';
    }
  }

  enableEmploymentEdit() {
    this.isEmploymentEditing = true;
    if (this.profileData) {
      this.employmentForm.patchValue({
        department: this.profileData.department || '',
        designation: this.profileData.designation || '',
        date_of_joining: this.profileData.date_of_joining || '',
        reporting_manager_name: this.profileData.reporting_manager_name || '',
        emp_id: this.profileData.emp_id || '',
      });
    }
  }

  enableEdit() {
    this.isEditing = true;
    if (this.profileData) {
      const [firstName, lastName] = (this.profileData.name || '').split(' ');
      this.profileForm.patchValue({
        first_name: firstName || '',
        last_name: lastName || '',
        dob: this.profileData.dob || '',
        official_email: this.profileData.email || '',
        address: this.profileData.address || '',
      });
    }
  }

  enableAboutEdit() {
    this.isAboutEditing = true;
    if (this.profileData) {
      this.aboutForm.patchValue({
        about: this.profileData.about || '',
      });
    }
  }

  enableSkillEdit() {
    this.isSkillEditing = true;
    if (this.profileData && this.profileData.skills) {
      this.skillForm.patchValue({
        web_user_id:
          this.profileData.web_user_id ||
          this.editingEmployee?.web_user_id ||
          this.editingEmployee?.id,
      });
      this.skills.clear();
      (this.profileData.skills || []).forEach((skill: any) =>
        this.skills.push(
          this.fb.group({
            id: [skill.id],
            skill: [
              skill.skill,
              [
                Validators.required,
                Validators.minLength(2),
                Validators.maxLength(100),
                this.englishLettersOnly,
              ],
            ],
            level: [skill.level, Validators.required],
          })
        )
      );
    }
  }
  enableOnboardEdit() {
    this.isOnboardEditing = true;
    this.onboardingFileNames = {}; // Reset file names each time edit is clicked

    if (this.profileData && this.profileData.onboardings && this.profileData.onboardings.length > 0) {
      // Access the first element of the onboardings array
      const onboarding = this.profileData.onboardings[0];
      this.onboardForm.patchValue({
        welcome_email_sent: onboarding.welcome_email_sent || '',
        scheduled_date: onboarding.scheduled_date || ''
      });

      // Populate file names from the existing URLs for display
      this.fileFields.forEach(field => {
        const fileUrl = onboarding[field.name];
        if (fileUrl && fileUrl !== 'not uploaded') {
          this.onboardingFileNames[field.name] = this.getFileName(fileUrl);
        }
      });
    }
  }

  enablePayrollEdit(): void {
    this.isPayrollEditing = true;
    if (this.payslipData) {
      this.patchPayrollForm(this.payslipData, this.payrollSalaryComponents);
    } else {
      this.payrollForm.reset();
      this.earningsControl.clear();
      this.deductionsControl.clear();
      this.payrollForm.patchValue({
        web_user_id:
          this.editingEmployee?.web_user_id || this.editingEmployee?.id,
        date: new Date().toISOString().substring(0, 10),
        month: new Date().toLocaleString('en-US', {
          month: 'long',
          year: 'numeric',
        }),
        status: 'Generated',
        basic: 0,
        overtime: 0,
        total_paid_days: 0,
        lop: 0,
        gross: 0,
        total_deductions: 0,
        total_salary: 0,
      });
      this.addEarning();
    }
  }

  enableExperienceEdit() {
    this.isExperienceEditing = true;
    this.editingExperienceIndex = null;
    this.experiences.clear();
    if (this.profileData?.experiences?.length > 0) {
      this.profileData.experiences.forEach((exp: any) => {
        this.experiences.push(this.createExperienceGroup(exp));
      });
    } else {
      this.addExperience();
    }
  }

  enableEducationEdit() {
    this.isEducationEditing = true;
    this.editingEducationIndex = null;
    this.educations.clear();
    if (this.profileData?.education?.length > 0) {
      this.profileData.education.forEach((edu: any) => {
        this.educations.push(this.createEducationGroup(edu));
      });
    } else {
      this.addEducation();
    }
  }

  onEmployeeFilterChange() {
    let filtered = [...this.allEmployeesList];

    // 1. Filter by employees selected in the name dropdown
    if (this.selectedAllEmployees.length > 0) {
      const selectedIds = new Set(this.selectedAllEmployees.map(e => e.web_user_id));
      filtered = filtered.filter(emp => selectedIds.has(emp.web_user_id));
    }

    // 2. Filter by Employee ID
    if (this.employeeFilterId) {
      const idFilter = this.employeeFilterId.toLowerCase();
      filtered = filtered.filter(emp => emp.emp_id?.toLowerCase().includes(idFilter));
    }

    // 3. Filter by Department
    if (this.employeeFilterDepartment) {
      const deptFilter = this.employeeFilterDepartment.toLowerCase();
      filtered = filtered.filter(emp => emp.department?.toLowerCase().includes(deptFilter));
    }

    this.filteredAllEmployeesList = filtered;
    this.employeeCurrentPage = 1; // Reset pagination
  }

  /**
   * REWRITTEN: Clears all filters for the modal.
   */
  clearEmployeeFilters() {
    this.selectedAllEmployees = [];
    this.employeeFilterId = '';
    this.employeeFilterDepartment = '';
    this.isAllEmployeesDropdownOpen = false;
    this.onEmployeeFilterChange(); // Re-apply filters to show all data
  }

  downloadEmployeesExcel() {
    const data = this.filteredAllEmployeesList.map((emp, i) => ({
      'S.No': i + 1,
      Name: emp.emp_name,
      'Employee ID': emp.emp_id,
      DOB: emp.dob,
      'Official Contact No': emp.official_contact_no,
      'Official Email':
        emp.web_user?.email || emp.email || emp.official_email || 'N/A',
      Designation: emp.designation,
      Department: emp.department,
      'Personal Contact No': emp.personal_contact_no,
      Role: emp.web_user?.role || emp.role,
    }));
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = {
      Sheets: { Employees: worksheet },
      SheetNames: ['Employees'],
    };
    const excelBuffer: any = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });
    const blob: Blob = new Blob([excelBuffer], {
      type: 'application/octet-stream',
    });
    FileSaver.saveAs(blob, 'employees.xlsx');
  }

  editEducation(index: number) {
    this.editingEducationIndex = index;
    const eduGroup = this.educations.at(index) as FormGroup;
    this.educationForm.patchValue({
      qualification: eduGroup.get('qualification')?.value,
      university: eduGroup.get('university')?.value,
      year_of_passing: eduGroup.get('year_of_passing')?.value,
    });
    this.isEducationEditing = true;
  }

  // removeEducation(index: number): void {
  //   const eduGroup = this.educations.at(index);
  //   const eduId = eduGroup.get('id')?.value;
  //   if (!eduId) {
  //     this.educations.removeAt(index);
  //     this.editingEducationIndex = null;
  //     return;
  //   }
  //   const payload = {
  //     web_user_id:
  //       this.editingEmployee?.web_user_id || this.editingEmployee?.id,
  //     id: eduId,
  //   };
  //   this.profileService.deleteEducation(payload).subscribe({
  //     next: (response) => {
  //       if (response.status === 'Success') {
  //         this.educations.removeAt(index);
  //         this.editingEducationIndex = null;
  //         this.editEmployee(this.editingEmployee);
  //         // console.log('Education deleted successfully');
  //       } else {
  //         this.toastr.error(
  //           `Failed to delete education: ${response.message}`,
  //           'Error'
  //         );
  //       }
  //     },
  //     error: (err) => {
  //       console.error('Error deleting education:', err);
  //       this.toastr.error('Error deleting education');
  //     },
  //   });
  // }

  removeEducation(index: number): void {
    const eduGroup = this.educations.at(index);
    const eduId = eduGroup.get('id')?.value;


    // If unsaved entry
    if (!eduId) {
      this.educations.removeAt(index);

      if (this.profileData?.education) {
        this.profileData.education.splice(index, 1);
      }

      this.editingEducationIndex = null;
      return;
    }

    const payload = {
      web_user_id: this.editingEmployee?.web_user_id || this.editingEmployee?.id,
      id: eduId
    };

    this.educationToDeletePayload = payload;
    this.educationToDeleteIndex = index;
    this.showDeleteEducationPopup = true;
  }

  confirmDeleteEducation(): void {
    if (!this.educationToDeletePayload || this.educationToDeleteIndex === null) return;

    this.profileService.deleteEducation(this.educationToDeletePayload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {

          // 1) Remove entry from FormArray
          if (this.educationToDeleteIndex !== null) {
            this.educations.removeAt(this.educationToDeleteIndex);
          }

          const eduId = this.educationToDeletePayload.id;

          // 2) Remove entry from profileData (View mode)
          if (this.profileData?.education) {
            this.profileData.education =
              this.profileData.education.filter((e: any) => e.id !== eduId);
          }

          this.editingEducationIndex = null;
          this.cancelDeleteEducation();

        } else {
          this.toastr.error((this.hrAdminMessages.education_delete_failed || 'Failed to delete education: ') + response.message);
          this.cancelDeleteEducation();
        }
      },
      error: (err) => {
        console.error("Error deleting education:", err);
        this.toastr.error(this.hrAdminMessages.education_delete_error || "Error deleting education");
        this.cancelDeleteEducation();
      }
    });
  }

  cancelDeleteEducation(): void {
    this.showDeleteEducationPopup = false;
    this.educationToDeleteIndex = null;
    this.educationToDeletePayload = null;
  }



  editExperience(index: number) {
    this.editingExperienceIndex = index;
    const expGroup = this.experiences.at(index) as FormGroup;
    this.onexperienceForm.patchValue({
      company_name: expGroup.get('company_name')?.value,
      no_of_yrs: expGroup.get('no_of_yrs')?.value,
      role: expGroup.get('role')?.value,
      duration: expGroup.get('duration')?.value,
      responsibilities: expGroup.get('responsibilities')?.value,
      achievements: expGroup.get('achievements')?.value,
    });
    this.isExperienceEditing = true;
  }

  saveEditExperience(index: number) {
    const expGroup = this.experiences.at(index);
    if (expGroup.valid) {
      const value = expGroup.value;
      const payload = {
        id: value.id || null,
        web_user_id:
          this.editingEmployee?.web_user_id || this.editingEmployee?.id,
        company_name: value.company_name,
        no_of_yrs: value.no_of_yrs,
        role: value.role,
        duration: value.duration,
        responsibilities: value.responsibilities,
        achievements: value.achievements || '',
      };
      this.profileService.updateOrCreateExperience(payload).subscribe({
        next: (response) => {
          if (response.data && response.data.id) {
            expGroup.patchValue({ id: response.data.id });
          }
          const employeeId =
            this.editingEmployee?.web_user_id || this.editingEmployee?.id;
          this.profileService
            .getProfile(employeeId)
            .subscribe((profileResponse) => {
              if (profileResponse.status === 'Success') {
                this.profileData = profileResponse.data;
                this.editingExperienceIndex = null;
                this.experiences.clear();
                (this.profileData.experiences || []).forEach((exp: any) =>
                  this.experiences.push(this.createExperienceGroup(exp))
                );
                this.toastr.success(this.hrAdminMessages.experience_entry_update_success || 'Experience entry updated successfully!');
              } else {
                console.error(
                  'Failed to re-fetch profile after single experience update.'
                );
                this.toastr.error(
                  this.hrAdminMessages.experience_entry_save_refresh_error || 'Experience entry saved, but failed to refresh display. Please reload the page.'
                );
              }
            });
        },
        error: (error) => {
          this.toastr.error(this.hrAdminMessages.experience_save_error_single || 'Error saving experience');
          console.error(error);
        },
      });
    } else {
      this.toastr.error(
        this.hrAdminMessages.experience_form_error_single || 'Please fill in all required fields and ensure they meet the validation rules for the experience being edited.'
      );
      expGroup.markAllAsTouched();
    }
  }

  saveEditEducation(index: number) {
    const eduGroup = this.educations.at(index);
    if (eduGroup.valid) {
      const value = eduGroup.value;
      const payload = {
        id: value.id || null,
        web_user_id:
          this.editingEmployee?.web_user_id || this.editingEmployee?.id,
        qualification: value.qualification,
        university: value.university,
        year_of_passing: value.year_of_passing,
      };
      this.profileService.updateOrCreateEducation(payload).subscribe({
        next: (response) => {
          if (response.data && response.data.id) {
            eduGroup.patchValue({ id: response.data.id });
          }
          const employeeId =
            this.editingEmployee?.web_user_id || this.editingEmployee?.id;
          this.profileService
            .getProfile(employeeId)
            .subscribe((profileResponse) => {
              if (profileResponse.status === 'Success') {
                this.profileData = profileResponse.data;
                this.editingEducationIndex = null;
                this.educations.clear();
                (this.profileData.education || []).forEach((edu: any) =>
                  this.educations.push(this.createEducationGroup(edu))
                );
                this.toastr.success(this.hrAdminMessages.education_entry_update_success || 'Education entry updated successfully!');
              } else {
                console.error(
                  'Failed to re-fetch profile after single education update.'
                );
                this.toastr.error(
                  this.hrAdminMessages.education_entry_save_refresh_error || 'Education entry saved, but failed to refresh display. Please reload the page.'
                );
              }
            });
        },
        error: (error) => {
          this.toastr.error(this.hrAdminMessages.education_save_error_single || 'Error saving education');
          console.error(error);
        },
      });
    } else {
      this.toastr.error(
        this.hrAdminMessages.education_form_error_single || 'Please fill in all required fields and ensure they meet the validation rules for the education entry being edited.'
      );
      eduGroup.markAllAsTouched();
    }
  }

  downloadEmployeesPDF() {
    const doc = new jsPDF();
    const columns = [
      'S.No',
      'Name',
      'Employee ID',
      'DOB',
      'Official Contact No',
      'Official Email',
      'Designation',
      'Department',
      'Personal Contact No',
      'Role',
    ];
    const rows = this.filteredAllEmployeesList.map((emp, i) => [
      i + 1,
      emp.emp_name,
      emp.emp_id,
      emp.dob,
      emp.official_contact_no,
      emp.web_user?.email || emp.email || emp.official_email || 'N/A',
      emp.designation,
      emp.department,
      emp.personal_contact_no,
      emp.web_user?.role || emp.role,
    ]);
    autoTable(doc, {
      head: [columns],
      body: rows,
      startY: 20,
      styles: { fontSize: 8, halign: 'left' },
      headStyles: {
        fillColor: [0, 70, 243],
        halign: 'left',
      },
    });
    doc.save('employees.pdf');
  }

  viewDocument(filePath: string): void {
    if (filePath && filePath !== 'not uploaded') {
      const baseUrl = 'http://localhost:8000/storage/onboarding/1';
      const fileUrl = `${baseUrl}${filePath}`;
      window.open(fileUrl, '_blank');
    } else {
      this.toastr.error(this.hrAdminMessages.no_document_view || 'No document available to view.');
    }
  }

  getFileName(filePath: string): string {
    if (!filePath) return '';
    const parts = filePath.split('/');
    return parts[parts.length - 1];
  }

  getFileType(filePath: string): string {
    if (!filePath) return '';
    const fileName = this.getFileName(filePath);
    const parts = fileName.split('.');
    if (parts.length > 1) {
      return parts[parts.length - 1].toUpperCase();
    }
    return 'File';
  }

  initializeYears(): void {
    const currentYear = new Date().getFullYear();
    this.years = [];
    for (let year = currentYear; year >= currentYear - 10; year--) {
      this.years.push(year);
    }
  }

  openPayrollPopup(): void {
    this.isPayrollDropdownOpen = false;
    this.selectedPayrollEmployees = [];
    this.clearPayrollFilters();
    this.loadAllPayrollData();
    this.modalService.open(this.payrollModal, { size: 'xl', scrollable: true, backdrop: 'static' });
  }

  loadAllPayrollDataForDropdown(): void {
    this.hrService.getAllEmployeePayrollSummaries().subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const employees = response.data || [];
          const uniqueNames = new Set(
            employees.map((payroll: any) => payroll.name)
          );
          this.allPayrollEmployeeNames = Array.from(uniqueNames) as string[];
          this.filteredPayrollNameSuggestions = this.allPayrollEmployeeNames;
        }
      },
    });
  }

  // New methods for the payroll modal's searchable name dropdown
  onFocusPayrollNameInput(): void {
    this.showPayrollNameSuggestions = true;
    if (!this.payrollSearchTerm) {
      this.filteredPayrollNameSuggestions = this.allPayrollEmployeeNames;
    }
  }

  onPayrollNameInput(): void {
    const searchTerm = this.payrollSearchTerm.toLowerCase();
    this.filteredPayrollNameSuggestions = this.allPayrollEmployeeNames.filter(
      (name) => name.toLowerCase().includes(searchTerm)
    );
    this.showPayrollNameSuggestions = true;
    this.applyPayrollFilters();
  }

  selectPayrollNameFromSuggestion(name: string): void {
    this.payrollSearchTerm = name;
    this.showPayrollNameSuggestions = false;
    this.applyPayrollFilters();
  }

  hidePayrollNameSuggestions(): void {
    setTimeout(() => {
      this.showPayrollNameSuggestions = false;
    }, 200);
  }

  closePayrollPopup(): void {
    this.modalService.dismissAll();
    this.clearPayrollFilters(); // Ensure state is reset on close
  }


  loadAllPayrollData(): void {
    this.isLoadingPayroll = true;
    this.payrollError = '';
    this.hrService.getAllEmployeePayrollSummaries().subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const earningsSet = new Set<string>();
          const deductionsSet = new Set<string>();
          this.allPayrollData = (response.data || []).map((payroll: any) => {
            const earnings = payroll.salary_components?.earnings || [];
            const deductions = payroll.salary_components?.deductions || [];
            earnings.forEach((e: any) => earningsSet.add(e.component));
            deductions.forEach((d: any) => deductionsSet.add(d.component));
            const earningsMap: any = {};
            earnings.forEach((e: any) => (earningsMap[e.component] = e.amount));
            const deductionsMap: any = {};
            deductions.forEach((d: any) => (deductionsMap[d.component] = d.amount));
            return { ...payroll, earningsMap, deductionsMap };
          });
          this.allEarningComponents = Array.from(earningsSet);
          this.allDeductionComponents = Array.from(deductionsSet);

          // Prepare unique names for the dropdown
          this.uniquePayrollEmployeeNames = this.getUniquePayrollNames(this.allPayrollData);
          this.applyPayrollFilters(); // Apply initial filters
        } else {
          this.payrollError = this.hrAdminMessages.payroll_load_failed || 'Failed to load payroll data';
          this.allPayrollData = [];
        }
        this.isLoadingPayroll = false;
      },
      error: (err) => {
        this.isLoadingPayroll = false;
        this.payrollError = this.hrAdminMessages.payroll_load_failed_retry || 'Failed to load payroll data. Please try again.';
      },
    });
  }
  applyPayrollFilters(): void {
    let filtered = [...this.allPayrollData];

    // 1. Filter by selected names from the dropdown
    if (this.selectedPayrollEmployees.length > 0) {
      const selectedNames = new Set(this.selectedPayrollEmployees.map(e => e.name));
      filtered = filtered.filter(payroll => selectedNames.has(payroll.name));
    }

    // 2. Filter by Employee ID
    if (this.payrollEmpIdFilter.trim()) {
      const empIdFilter = this.payrollEmpIdFilter.toLowerCase().trim();
      filtered = filtered.filter(payroll => payroll.emp_id?.toLowerCase().includes(empIdFilter));
    }

    // ... (Keep your other filters for Status, Month, and Year)
    if (this.payrollStatusFilter) {
      filtered = filtered.filter(payroll => payroll.status === this.payrollStatusFilter);
    }
    if (this.payrollMonthFilter) {
      filtered = filtered.filter(payroll => {
        const date = payroll.latest_payslip_date ? new Date(payroll.latest_payslip_date) : null;
        const payrollMonth = date ? (date.getMonth() + 1).toString().padStart(2, '0') : null;
        return payrollMonth === this.payrollMonthFilter;
      });
    }
    if (this.payrollYearFilter) {
      filtered = filtered.filter(payroll => {
        const payrollYear = payroll.latest_payslip_date ? new Date(payroll.latest_payslip_date).getFullYear().toString() : payroll.year?.toString();
        return payrollYear === this.payrollYearFilter;
      });
    }

    this.filteredPayrollData = filtered;
    this.payrollCurrentPage = 1;
  }

  clearPayrollFilters(): void {
    this.selectedPayrollEmployees = [];
    this.payrollEmpIdFilter = '';
    this.payrollStatusFilter = '';
    this.payrollYearFilter = '';
    this.payrollMonthFilter = '';
    this.isPayrollDropdownOpen = false; // Close dropdown on clear
    this.applyPayrollFilters();
  }
  get paginatedPayrollData(): any[] {
    const startIndex = (this.payrollCurrentPage - 1) * this.payrollItemsPerPage;
    const endIndex = startIndex + this.payrollItemsPerPage;
    return this.filteredPayrollData.slice(startIndex, endIndex);
  }

  getTotalPayrollPages(): number {
    return Math.ceil(
      this.filteredPayrollData.length / this.payrollItemsPerPage
    );
  }

  getPayrollPageNumbers(): number[] {
    const totalPages = this.getTotalPayrollPages();
    const pages: number[] = [];
    const maxPagesToShow = 5;
    let startPage = Math.max(
      1,
      this.payrollCurrentPage - Math.floor(maxPagesToShow / 2)
    );
    let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
    if (endPage - startPage + 1 < maxPagesToShow) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  }

  changePayrollPage(page: number): void {
    if (page >= 1 && page <= this.getTotalPayrollPages()) {
      this.payrollCurrentPage = page;
    }
  }

  getPayrollSerialNumber(index: number): number {
    return (this.payrollCurrentPage - 1) * this.payrollItemsPerPage + index + 1;
  }

  downloadPayrollAsExcel(): void {
    if (this.filteredPayrollData.length === 0) {
      this.toastr.error(this.hrAdminMessages.no_data_export || 'No data available to export.');
      return;
    }
    const headers = [
      'S.No',
      'Emp ID',
      'Name',
      'Designation',
      'Date of Joining',
      'Total CTC',
      'Gross',
      ...this.allEarningComponents,
      ...this.allDeductionComponents,
      'Net Pay',
    ];
    const rows = this.filteredPayrollData.map((payroll: any, index: number) => {
      const row: any[] = [
        index + 1,
        payroll.emp_id || 'N/A',
        payroll.name || 'N/A',
        payroll.designation || 'N/A',
        this.formatDate(payroll.date_of_joining),
        this.formatCurrency(payroll.total_ctc || 0),
        this.formatCurrency(payroll.monthly_salary || 0),
      ];
      this.allEarningComponents.forEach((earnHead) => {
        row.push(this.formatCurrency(payroll.earningsMap[earnHead] || 0));
      });
      this.allDeductionComponents.forEach((deductHead) => {
        row.push(this.formatCurrency(payroll.deductionsMap[deductHead] || 0));
      });
      row.push(this.formatCurrency(payroll.monthly_salary));
      return row;
    });
    const worksheet: XLSX.WorkSheet = XLSX.utils.aoa_to_sheet([
      headers,
      ...rows,
    ]);
    const workbook: XLSX.WorkBook = {
      Sheets: { 'Payroll Summary': worksheet },
      SheetNames: ['Payroll Summary'],
    };
    const excelBuffer: any = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });
    const blob: Blob = new Blob([excelBuffer], {
      type: 'application/octet-stream',
    });
    FileSaver.saveAs(
      blob,
      `Payroll_Summary_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  }

  downloadPayrollAsPDF(): void {
    if (this.filteredPayrollData.length === 0) {
      this.toastr.error(this.hrAdminMessages.no_data_export || 'No data available to export.');
      return;
    }
    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Employee Payroll Summary Report', 14, 15);
    const headers = [
      [
        'S.No',
        'Emp ID',
        'Name',
        'Designation',
        'Date of Joining',
        'Total CTC',
        'Gross',
        ...this.allEarningComponents,
        ...this.allDeductionComponents,
        'Net Pay',
      ],
    ];
    const rows = this.filteredPayrollData.map((payroll: any, index: number) => {
      const row = [
        index + 1,
        payroll.emp_id || '',
        payroll.name || '',
        payroll.designation || '',
        this.formatDate(payroll.date_of_joining),
        this.formatCurrency(payroll.total_ctc || 0),
        this.formatCurrency(payroll.monthly_salary || 0),
      ];
      this.allEarningComponents.forEach((earnHead) => {
        row.push(this.formatCurrency(payroll.earningsMap[earnHead] || 0));
      });
      this.allDeductionComponents.forEach((deductHead) => {
        row.push(this.formatCurrency(payroll.deductionsMap[deductHead] || 0));
      });
      row.push(this.formatCurrency(payroll.monthly_salary || 0));
      return row;
    });
    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: [255, 255, 255],
        halign: 'left',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 7,
        valign: 'top',
        halign: 'left',
      },
      styles: {
        cellPadding: 2,
        fontSize: 7,
        overflow: 'linebreak',
        halign: 'left',
      },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 20 },
        2: { cellWidth: 30 },
        3: { cellWidth: 25 },
        4: { cellWidth: 22 },
        5: { cellWidth: 25, halign: 'right' },
        6: { cellWidth: 25, halign: 'right' },
      },
    });
    doc.save(`Payroll_Summary_${new Date().toISOString().split('T')[0]}.pdf`);
  }

  formatCurrency(value: number | string): string {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return 'Rs 0';
    return 'Rs ' + num.toLocaleString('en-IN');
  }

  formatDate(dateString: string | null): string {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }

  setActiveEmployeeTab(tab: 'add' | 'edit'): void {
    this.activeEmployeeTab = tab;
    if (tab === 'edit') {
      this.fetchWebUser();
    }
  }

  // ✅ FIXED CODE
  fetchWebUser(): void {
    // Get the logged-in user's auth data
    const authUser = this.authService.getUserData();

    if (!authUser) {
      this.error = this.hrAdminMessages.user_not_authenticated || 'User not authenticated. Please login again.';
      console.error('Auth user data not found');
      return;
    }

    // ✅ The key fix: Get the admin_user_id from the auth user data
    // This should be returned during login and stored properly
    const adminUserId = authUser.admin_user_id;

    if (!adminUserId) {
      this.error = this.hrAdminMessages.admin_id_not_found || 'Admin user ID not found. Please login again.';
      console.error('Admin user ID missing from auth data');
      return;
    }



    // ✅ Use the correct admin_user_id to fetch users
    this.webUserEmpService.getWebUserById(adminUserId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.userPerson = res.data?.user_data || [];

        } else {
          this.error = res.message || this.hrAdminMessages.user_data_load_failed || 'Failed to load user data';
        }
      },
      error: (err) => {
        this.error = err.error?.message || this.hrAdminMessages.user_data_load_failed || 'Failed to load user data';
        console.error('Error fetching web users:', err);
      },
    });
  }

  setUserDataForEdit(user: any): void {
    this.webUserId = user.id;
    this.name = user.name || '';
    this.email = user.email || '';
    this.phone = user.employee_details?.personal_contact_no || '';
    this.department = user.employee_details?.department || '';
    this.currentProfileUrl = user.employee_details?.profile_photo || '';
    this.profileFile = null;
    this.selectedFilePreview = null;
    this.error = null;
    this.successMessage = null;

    if (
      user.payroll &&
      Array.isArray(user.payroll) &&
      user.payroll.length > 0
    ) {
      this.ctc = user.payroll[0].ctc || '';
      this.netpay = user.payroll[0].monthly_salary || '';
      this.payrollList = user.payroll.map((item: any) => ({
        salary_component: item.salary_component || '',
        amount: item.amount || 0,
        type: item.type || 'Earnings',
      }));
    } else {
      this.ctc = '';
      this.netpay = '';
      this.payrollList = [];
    }
  }
  openUpdateUserModal(user: any): void {
    this.setUserDataForEdit(user);

    this.modalService.open(this.updateModal, {
      size: 'lg',
      backdrop: 'static',
    });
  }

  isImageUrl(value: any): boolean {
    return typeof value === 'string' && value.startsWith('http');
  }

  onFileChange(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        this.error = this.hrAdminMessages.invalid_image_file || 'Please select a valid image file';
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.error = this.hrAdminMessages.file_size_error || 'File size should be less than 5MB';
        return;
      }
      this.profileFile = file;
      this.error = null;
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.selectedFilePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      this.profileFile = null;
      this.selectedFilePreview = null;
    }
  }

  addPayroll(): void {
    this.payrollList.push({
      salary_component: '',
      amount: 0,
      type: 'Earnings',
    });
  }

  removePayroll(index: number): void {
    this.payrollList.splice(index, 1);
  }

  updateUser(): void {
    if (this.isSubmitting) return;
    this.error = null;
    this.successMessage = null;

    if (!this.name.trim()) {
      this.error = this.hrAdminMessages.name_required || 'Name is required';
      return;
    }
    if (!this.email.trim()) {
      this.error = this.hrAdminMessages.email_required || 'Email is required';
      return;
    }

    const invalidComponents = this.payrollList.filter(
      (item) => !item.salary_component.trim() || item.amount <= 0
    );

    if (invalidComponents.length > 0) {
      this.error = this.hrAdminMessages.payroll_component_error || 'Please fill all payroll component fields with valid values';
      return;
    }

    this.updateWithSaveEndpoint();
  }

  updateWithSaveEndpoint(): void {
    this.isSubmitting = true;
    const earnings = this.payrollList.filter(
      (item) => item.type === 'Earnings'
    );
    const deductions = this.payrollList.filter(
      (item) => item.type === 'Deductions'
    );

    if (earnings.length === 0) {
      this.error = this.hrAdminMessages.earning_component_required || 'At least one earning component is required';
      this.isSubmitting = false;
      return;
    }

    const formData = new FormData();
    formData.append('action', 'update');
    formData.append('admin_user_id', this.adminUserId.toString());
    formData.append('name', this.name.trim());
    formData.append('email', this.email.trim());
    formData.append('personal_contact_no', this.phone.trim());
    formData.append('department', this.department.trim());
    formData.append('designation', this.department.trim());
    formData.append('ctc', this.ctc.trim());
    formData.append('actual_salary', this.netpay.trim());

    if (this.profileFile && this.profileFile instanceof File) {
      formData.append('profile', this.profileFile);
    }

    earnings.forEach((earning, index) => {
      if (earning.salary_component.trim() && earning.amount > 0) {
        formData.append(
          `earnings[${index}][salary_component]`,
          earning.salary_component.trim()
        );
        formData.append(
          `earnings[${index}][amount]`,
          earning.amount.toString()
        );
      }
    });
    deductions.forEach((deduction, index) => {
      if (deduction.salary_component.trim() && deduction.amount > 0) {
        formData.append(
          `deductions[${index}][salary_component]`,
          deduction.salary_component.trim()
        );
        formData.append(
          `deductions[${index}][amount]`,
          deduction.amount.toString()
        );
      }
    });

    this.webUserEmpService.updateWebUser(this.webUserId, formData).subscribe({
      next: (res) => {
        this.successMessage = res.message || this.hrAdminMessages.update_success || 'Updated successfully';
        this.error = null;
        this.isSubmitting = false;
        this.fetchWebUser();

        setTimeout(() => {
          const modal = document.getElementById('updateModal');
          if (modal) {
            const bootstrapModal = (
              window as any
            ).bootstrap?.Modal?.getInstance(modal);
            if (bootstrapModal) {
              bootstrapModal.hide();
            }
          }
          this.successMessage = null;
        }, 1500);
      },
      error: (err) => {
        console.error('Update error:', err);
        this.error = err.error?.message || this.hrAdminMessages.update_failed_try_again || 'Update failed';
        this.successMessage = null;
        this.isSubmitting = false;
      },
    });
  }

  deleteUser(id: number): void {
    this.webUserEmpService.deleteWebUser(id).subscribe({
      next: (res) => {
        this.toastr.error(res.message);
        this.userPerson = this.userPerson.filter((user: any) => user.id !== id);
        localStorage.removeItem('web_user');
      },
      error: (err) => {
        this.error = err.error?.message || this.hrAdminMessages.delete_failed || 'Delete failed';
      },
    });
  }

  // ===============================================
  // RECOGNITION WALL METHODS
  // ===============================================

  openRecognitionModal(userId: number): void {
    this.selectedUserId = userId;
    this.isRecognitionModalOpen = true;
    this.initializeRecognitionForm();
    this.loadBadgesForUser(userId);
  }

  closeRecognitionModal(): void {
    this.isRecognitionModalOpen = false;
    this.selectedUserId = null;
    this.displayBadges = [];
  }

  initializeRecognitionForm(): void {
    this.recognitionForm = this.fb.group({
      badges: this.fb.array([]),
    });
  }

  get badges(): FormArray {
    return this.recognitionForm.get('badges') as FormArray;
  }

  createNewBadgeGroup(): FormGroup {
    return this.fb.group({
      title: ['', Validators.required],
      description: ['', Validators.required],
      count: [1, [Validators.required, Validators.min(1), Validators.max(999)]],
      image: [null],
    });
  }

  addNewBadge(): void {
    this.badges.push(this.createNewBadgeGroup());
  }

  removeBadge(index: number): void {
    this.badges.removeAt(index);
  }

  loadBadgesForUser(userId: number): void {
    const token = localStorage.getItem('token');
    if (!token) {
      console.error('No authentication token found');
      this.toastr.error(this.hrAdminMessages.auth_token_missing || 'Authentication token not found');
      return;
    }

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    const apiUrl = `${environment.apiUrl}/hrms/home/recognitions/${userId}`;

    this.http.get(apiUrl, { headers }).subscribe({
      next: (response: any) => {
        if (response.data && response.data.length > 0) {
          this.displayBadges = response.data.map((recognition: any) => ({
            id: recognition.id,
            title: recognition.title,
            description: recognition.description,
            count: recognition.count,
            image_path: recognition.image_url,
            image_url: recognition.image_url,
          }));
        } else {
          this.displayBadges = [];
        }
      },
      error: (error) => {
        console.error('Error loading badges:', error);
        this.toastr.error(this.hrAdminMessages.badges_load_failed || 'Failed to load recognition badges');
        this.displayBadges = [];
      },
    });
  }

  onSubmitRecognition(): void {
    if (this.recognitionForm.invalid) {
      this.recognitionForm.markAllAsTouched();
      return;
    }
    this.submitAllRecognitions();
  }

  submitAllRecognitions(updatedImageFile: File | null = null): void {
    const formData = new FormData();

    if (!this.selectedUserId) {
      this.toastr.error(this.hrAdminMessages.no_user_selected || 'No user selected');
      return;
    }

    formData.append('web_user_id', this.selectedUserId.toString());

    // Process existing badges
    let badgeIndex = 0;
    this.displayBadges.forEach((badge) => {
      formData.append(`badges[${badgeIndex}][id]`, badge.id.toString());
      formData.append(`badges[${badgeIndex}][title]`, badge.title);
      formData.append(`badges[${badgeIndex}][description]`, badge.description);
      formData.append(`badges[${badgeIndex}][count]`, badge.count.toString());

      if (
        updatedImageFile &&
        this.editingBadge &&
        this.editingBadge.id === badge.id
      ) {
        formData.append(`badges[${badgeIndex}][image]`, updatedImageFile);
      }
      badgeIndex++;
    });

    // Process new badges from form
    const newBadges = this.recognitionForm.get('badges')?.value || [];
    newBadges.forEach((newBadge: any) => {
      if (newBadge.title && newBadge.title.trim() !== '') {
        formData.append(`badges[${badgeIndex}][title]`, newBadge.title);
        formData.append(
          `badges[${badgeIndex}][count]`,
          newBadge.count.toString()
        );

        if (newBadge.description) {
          formData.append(`badges[${badgeIndex}][description]`, newBadge.description);
        }
        if (newBadge.image) {
          formData.append(`badges[${badgeIndex}][image]`, newBadge.image);
        }
        badgeIndex++;
      }
    });

    const token = localStorage.getItem('token');
    if (!token) {
      this.toastr.error(this.hrAdminMessages.auth_token_missing || 'Authentication token not found');
      return;
    }

    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });

    this.loadingService.show();
    this.http
      .post(`${environment.apiUrl}/hrms/home/recognitions`, formData, {
        headers,
      })
      .subscribe({
        next: (response: any) => {
          this.loadingService.hide();
          this.toastr.success(this.hrAdminMessages.badges_save_success || 'Recognition badges saved successfully!');
          this.loadBadgesForUser(this.selectedUserId!);
          this.closeRecognitionModal();
          this.closeEditBadgeModal();
        },
        error: (error) => {
          this.loadingService.hide();
          console.error('Error response:', error.error);
          this.toastr.error(this.hrAdminMessages.badges_save_failed || 'Failed to save recognition badges.');
        },
      });
  }

  editBadge(badge: any): void {
    this.editingBadge = { ...badge };
    this.isEditBadgeModalOpen = true;
  }

  closeEditBadgeModal(): void {
    this.isEditBadgeModalOpen = false;
    this.editingBadge = null;
    this.selectedEditImage = null;
    this.showDeleteConfirmation = false;
  }

  onEditImageSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedEditImage = file;
    }
  }

  saveEditedBadge(): void {
    if (!this.editingBadge || !this.editingBadge.title.trim()) {
      this.toastr.error(this.hrAdminMessages.badge_title_required || 'Badge title is required');
      return;
    }

    if (!this.selectedUserId) {
      this.toastr.error(this.hrAdminMessages.no_user_selected || 'No user selected');
      return;
    }

    // Update the badge in displayBadges array
    const index = this.displayBadges.findIndex(
      (b) => b.id === this.editingBadge.id
    );
    if (index !== -1) {
      this.displayBadges[index] = { ...this.editingBadge };
    }

    // Call the specific update method for single badge
    this.updateSingleRecognition();
  }

  updateSingleRecognition(): void {
    const formData = new FormData();

    if (!this.selectedUserId || !this.editingBadge) {
      this.toastr.error(this.hrAdminMessages.update_data_missing || 'Missing required data for update');
      return;
    }

    // Add user ID
    formData.append('web_user_id', this.selectedUserId.toString());

    // Add the edited badge data with its ID for update
    formData.append('badges[0][id]', this.editingBadge.id.toString());
    formData.append('badges[0][title]', this.editingBadge.title);
    formData.append('badges[0][description]', this.editingBadge.description);
    formData.append('badges[0][count]', this.editingBadge.count.toString());

    // Add image if a new one was selected
    if (this.selectedEditImage) {
      formData.append('badges[0][image]', this.selectedEditImage);
    } else if (this.editingBadge.image_url) {
      // Keep existing image by sending existing_image parameter
      formData.append('badges[0][existing_image]', this.editingBadge.image_url);
    }

    const token = localStorage.getItem('token');
    if (!token) {
      this.toastr.error(this.hrAdminMessages.auth_token_missing || 'Authentication token not found');
      return;
    }

    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });

    this.loadingService.show();
    this.http
      .post(`${environment.apiUrl}/hrms/home/recognitions`, formData, {
        headers,
      })
      .subscribe({
        next: (response: any) => {
          this.loadingService.hide();
          this.toastr.success(this.hrAdminMessages.badge_update_success || 'Recognition badge updated successfully!');
          this.loadBadgesForUser(this.selectedUserId!);
          this.closeEditBadgeModal();
        },
        error: (error) => {
          this.loadingService.hide();
          console.error('Error updating recognition:', error.error);
          this.toastr.error(this.hrAdminMessages.badge_update_failed || 'Failed to update recognition badge.');
        },
      });
  }

  confirmDeleteBadge(): void {
    this.showDeleteConfirmation = true;
  }

  cancelDeleteBadge(): void {
    this.showDeleteConfirmation = false;
  }

  deleteBadge(): void {
    if (!this.editingBadge) return;

    const token = localStorage.getItem('token');
    if (!token) {
      this.toastr.error(this.hrAdminMessages.auth_token_missing || 'Authentication token not found');
      return;
    }

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });

    this.loadingService.show();
    this.http
      .delete(
        `${environment.apiUrl}/hrms/home/recognitions/${this.editingBadge.id}`,
        { headers }
      )
      .subscribe({
        next: (response: any) => {
          this.loadingService.hide();
          this.toastr.success(this.hrAdminMessages.badge_delete_success || 'Badge deleted successfully!');
          this.loadBadgesForUser(this.selectedUserId!);
          this.closeEditBadgeModal();
        },
        error: (error) => {
          this.loadingService.hide();
          console.error('Error deleting badge:', error);
          this.toastr.error(this.hrAdminMessages.badge_delete_failed || 'Failed to delete badge');
        },
      });
  }

  onBadgeImageSelected(event: any, index: number): void {
    const file = event.target.files[0];
    if (file) {
      const badgeControl = this.badges.at(index);
      badgeControl.patchValue({ image: file });
    }
  }

  applyAllEmployeesFilters(): void {
    if (!this.allEmployeesLateData) {
      this.filteredAllEmployeesLateData = [];
      return;
    }
    this.filteredAllEmployeesLateData = this.allEmployeesLateData.filter(
      (employee: any) => {
        if (!employee) return false;
        // Filter by search term
        if (this.allEmployeesSearchTerm) {
          const searchTerm = this.allEmployeesSearchTerm.toLowerCase();
          let matches = false;
          switch (this.allEmployeesFilterBy) {
            case 'name':
              matches = employee.name?.toLowerCase().includes(searchTerm);
              break;
            case 'id':
              matches = employee.employee_id?.toString().includes(searchTerm);
              break;
            case 'department':
              matches = employee.department?.toLowerCase().includes(searchTerm);
              break;
            default:
              matches =
                employee.name?.toLowerCase().includes(searchTerm) ||
                employee.employee_id?.toString().includes(searchTerm) ||
                employee.department?.toLowerCase().includes(searchTerm);
          }
          if (!matches) return false;
        }
        // Filter by date range
        if (this.allEmployeesStartDate || this.allEmployeesEndDate) {
          const hasLateArrivalsInDateRange =
            employee.late_arrivals_details?.some((lateDay: any) => {
              if (!lateDay) return false;
              const lateDate = new Date(lateDay.date);
              const startDate = this.allEmployeesStartDate
                ? new Date(this.allEmployeesStartDate)
                : null;
              const endDate = this.allEmployeesEndDate
                ? new Date(this.allEmployeesEndDate)
                : null;
              if (startDate && lateDate < startDate) return false;
              if (endDate && lateDate > endDate) return false;
              return true;
            });
          if (!hasLateArrivalsInDateRange) return false;
        }
        // Filter by month
        if (this.allEmployeesSelectedMonth > 0) {
          const hasLateArrivalsInPeriod = employee.late_arrivals_details?.some(
            (lateDay: any) => {
              if (!lateDay) return false;
              const lateDate = new Date(lateDay.date);
              const lateMonth = lateDate.getMonth() + 1;
              if (
                this.allEmployeesSelectedMonth > 0 &&
                lateMonth !== this.allEmployeesSelectedMonth
              ) {
                return false;
              }
              return true;
            }
          );
          if (!hasLateArrivalsInPeriod) return false;
        }
        return true;
      }
    );
  }

  clearAllEmployeesFilters(): void {
    this.selectedLateArrivalEmployees = [];
    this.lateArrivalDepartmentFilter = '';
    this.allEmployeesStartDate = '';
    this.allEmployeesEndDate = '';
    this.allEmployeesSelectedMonth = 0;
    this.isLateArrivalDropdownOpen = false;
    this.applyLateArrivalFilters();
  }


  viewFile(url: string): void {
    if (url && url !== 'not uploaded') {
      window.open(url, '_blank');
    } else {
      this.toastr.warning(this.hrAdminMessages.no_file_view || 'No file available to view.');
    }
  }
  // --- Methods for the new dropdown component ---

  toggleAllEmployeesDropdown(): void {
    this.isAllEmployeesDropdownOpen = !this.isAllEmployeesDropdownOpen;
    if (this.isAllEmployeesDropdownOpen) {
      this.allEmployeesSearchText = '';
      this.filteredAllEmployeesForDropdown = [...this.allEmployeesList];
    }
  }

  filterAllEmployeesForDropdown(): void {
    const searchText = this.allEmployeesSearchText.toLowerCase();
    if (!searchText) {
      this.filteredAllEmployeesForDropdown = [...this.allEmployeesList];
      return;
    }
    this.filteredAllEmployeesForDropdown = this.allEmployeesList.filter((emp: any) =>
      emp.emp_name.toLowerCase().includes(searchText)
    );
  }

  isAllEmployeeSelected(employee: any): boolean {
    return this.selectedAllEmployees.some(e => e.web_user_id === employee.web_user_id);
  }

  onAllEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedAllEmployees.push(employee);
    } else {
      this.selectedAllEmployees = this.selectedAllEmployees.filter(
        e => e.web_user_id !== employee.web_user_id
      );
    }
    this.onEmployeeFilterChange(); // Re-apply table filters
  }

  private getUniqueLateArrivalNames(employeeList: any[]): any[] {
    if (!employeeList || employeeList.length === 0) return [];
    const names = new Set<string>();
    employeeList.forEach(emp => names.add(emp.name));
    return Array.from(names).map(name => ({ name: name }));
  }

  toggleLateArrivalDropdown(): void {
    this.isLateArrivalDropdownOpen = !this.isLateArrivalDropdownOpen;
    if (this.isLateArrivalDropdownOpen) {
      this.lateArrivalSearchText = '';
      this.filteredLateArrivalEmployeesForDropdown = [...this.uniqueLateArrivalEmployeeNames];
    }
  }

  filterLateArrivalEmployeesForDropdown(): void {
    const searchText = this.lateArrivalSearchText.toLowerCase();
    if (!searchText) {
      this.filteredLateArrivalEmployeesForDropdown = [...this.uniqueLateArrivalEmployeeNames];
      return;
    }
    this.filteredLateArrivalEmployeesForDropdown = this.uniqueLateArrivalEmployeeNames.filter((emp: any) =>
      emp.name.toLowerCase().includes(searchText)
    );
  }

  isLateArrivalEmployeeSelected(employee: any): boolean {
    return this.selectedLateArrivalEmployees.some(e => e.name === employee.name);
  }

  onLateArrivalEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedLateArrivalEmployees.push(employee);
    } else {
      this.selectedLateArrivalEmployees = this.selectedLateArrivalEmployees.filter(
        e => e.name !== employee.name
      );
    }
    this.applyLateArrivalFilters();
  }


  private getUniquePayrollNames(payrollList: any[]): any[] {
    if (!payrollList || payrollList.length === 0) return [];
    const names = new Set<string>();
    payrollList.forEach(item => names.add(item.name));
    return Array.from(names).map(name => ({ name: name }));
  }

  togglePayrollEmployeeDropdown(): void {
    this.isPayrollDropdownOpen = !this.isPayrollDropdownOpen;
    if (this.isPayrollDropdownOpen) {
      this.payrollEmployeeSearchText = '';
      this.filteredPayrollEmployeesForDropdown = [...this.uniquePayrollEmployeeNames];
    }
  }

  filterPayrollEmployeesForDropdown(): void {
    const searchText = this.payrollEmployeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredPayrollEmployeesForDropdown = [...this.uniquePayrollEmployeeNames];
      return;
    }
    this.filteredPayrollEmployeesForDropdown = this.uniquePayrollEmployeeNames.filter((emp: any) =>
      emp.name.toLowerCase().includes(searchText)
    );
  }

  isPayrollEmployeeSelected(employee: any): boolean {
    return this.selectedPayrollEmployees.some(e => e.name === employee.name);
  }

  onPayrollEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedPayrollEmployees.push(employee);
    } else {
      this.selectedPayrollEmployees = this.selectedPayrollEmployees.filter(
        e => e.name !== employee.name
      );
    }
    this.applyPayrollFilters();
  }/**
 * Toggle user active/inactive status
 * Works for BOTH Admin and HR users
 */
  toggleUserStatus(userId: number, isActive: boolean): void {
    this.togglingUserId = userId;
    const statusText = isActive ? 'activate' : 'deactivate';

    // ✅ Step 1: Try to get ADMIN data (for direct admins)
    let adminUserId: number | null = null;
    const adminData = JSON.parse(localStorage.getItem('adminData') || 'null');

    if (adminData && adminData.id) {
      // This is a DIRECT ADMIN
      adminUserId = adminData.id;
    } else {
      // ✅ Step 2: If not direct admin, get HR user's admin_user_id
      const userData = JSON.parse(localStorage.getItem('userData') || 'null');

      if (userData && userData.admin_user_id) {
        // This is an HR USER under an organization
        adminUserId = userData.admin_user_id;
      }
    }

    // ✅ Step 3: Validate we have admin_user_id
    if (!adminUserId) {
      console.error('❌ Admin user ID not found in either adminData or userData');
      this.toastr.error(this.hrAdminMessages.admin_auth_data_missing || 'Admin authentication data not found. Please login again.');
      this.togglingUserId = null;
      return;
    }

    // ✅ Step 4: Build payload and send request
    const payload = {
      admin_user_id: adminUserId,
      is_active: isActive
    };


    this.webUserEmpService.toggleUserStatus(userId, payload).subscribe({
      next: (res) => {
        this.toastr.success(res.message || this.hrAdminMessages.user_status_update_success || `User has been ${statusText}d successfully`);
        this.togglingUserId = null;
        this.fetchWebUser(); // Refresh the data to update the UI
      },
      error: (err) => {
        console.error('❌ Toggle error:', err);
        console.error('Error details:', err.error);
        this.toastr.error(err.error?.message || this.hrAdminMessages.user_status_update_failed || `Failed to ${statusText} user`);
        this.togglingUserId = null;
      }
    });
  }

  /**
   * Get user status display text
   */
  getStatusText(isActive: any): string {
    const isActiveBool = isActive === true || isActive === 1 || isActive === '1';
    return isActiveBool ? 'Active' : 'Inactive';
  }

  /**
   * Get status badge CSS class
   */
  getStatusBadgeClass(isActive: any): string {
    const isActiveBool = isActive === true || isActive === 1 || isActive === '1';
    return isActiveBool ? 'badge bg-success' : 'badge bg-danger';
  }

  /**
   * Get status badge text class
   */
  getStatusBadgeTextClass(isActive: any): string {
    const isActiveBool = isActive === true || isActive === 1 || isActive === '1';
    return isActiveBool ? 'text-success' : 'text-danger';
  }

  // ===============================================
  // PAYSLIP MODAL METHODS
  // ===============================================

  /**
   * Opens the Payslip Modal
   * Extracts nested payslip data from the user's payroll array
   */
  openPayslipModal(content: any, user: any): void {
    this.selectedEmployeeName = user.name;
    this.selectedEmployeeEmail = user.email; // used for update lookup
    this.selectedWebUser = user;
    this.selectedEmployeePayslips = [];

    // 1. Flatten the nested JSON structure
    // The JSON has payslips inside 'payroll' array objects.
    if (user.payroll && user.payroll.length > 0) {
      user.payroll.forEach((payrollItem: any) => {
        if (payrollItem.payslips && payrollItem.payslips.length > 0) {
          // Add payslips to our list
          // We also attach the web_user_id just in case it's needed for the update payload
          const slips = payrollItem.payslips.map((slip: any) => ({
            ...slip,
            web_user_id: user.id || user.web_user_id
          }));
          this.selectedEmployeePayslips.push(...slips);
        }
      });
    }

    // 2. Remove duplicates (if any) based on payslip ID
    this.selectedEmployeePayslips = this.selectedEmployeePayslips.filter(
      (slip, index, self) => index === self.findIndex((t) => t.id === slip.id)
    );

    // 3. Sort by date (Newest first)
    this.selectedEmployeePayslips.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // 4. Open the modal
    this.payslipStatusTab = 'All';
    this.modalService.open(content, { size: 'xl', centered: true });
  }

  // Payslip Tab State
  payslipStatusTab: string = 'All';

  get filteredPayslipsList(): any[] {
    if (!this.selectedEmployeePayslips) return [];
    if (this.payslipStatusTab === 'All') return this.selectedEmployeePayslips;
    return this.selectedEmployeePayslips.filter(slip => slip.status === this.payslipStatusTab);
  }

  /**
   * Updates just the status of the payslip
   */
  updatePayslipStatus(payslip: any): void {
    this.isSubmitting = true;

    // Build saveWebUser payload for status-only update (minimal payload)
    const payload = {
      action: 'update',
      admin_user_id: this.adminUserId,
      email: this.selectedEmployeeEmail,
      payslip_id: payslip.id,
      payslip_status: payslip.status
    };

    this.webuserService.saveWebUser(payload).subscribe({
      next: (res) => {
        this.isSubmitting = false;
        if (res.status === 'success') {
          this.toastr.success((this.hrAdminMessages.payslip_status_update_success_prefix || 'Status updated to ') + `${payslip.status}`);
        } else {
          this.toastr.error(res.message || this.hrAdminMessages.payslip_status_update_failed || 'Failed to update status.');
        }
      },
      error: (err) => {
        this.isSubmitting = false;
        console.error('Error updating payslip status:', err);
        this.toastr.error(err.error?.message || this.hrAdminMessages.payslip_status_update_error || 'Error updating status.');
      }
    });
  }

  // --- NEW PROPERTIES FOR PDF GENERATION ---
  filteredSalaryComponents: any = null;
  // salaryComponents: any = null; // Already declared in some contexts? If not, valid (checked, it is not)
  salaryComponents: any = null;
  onboardingDetails: any = null;


  // --- HELPER METHODS FOR PDF GENERATION ---

  /**
   * Updates the 'filteredSalaryComponents' based on a specific payroll record.
   * This correctly applies LOP deductions only for that payroll.
   */
  updateFilteredComponents(payroll: any): void {
    // If no payroll or no base components, set to empty
    if (!payroll || !this.salaryComponents) {
      this.filteredSalaryComponents = { earnings: [], deductions: [] };
      return;
    }

    // Create a deep copy to avoid modifying the original 'salaryComponents' template
    const components = JSON.parse(JSON.stringify(this.salaryComponents));

    // NEW LOGIC TO ADD LOP DEDUCTION - applied to the *selected* payroll
    const lopAmount = parseFloat(payroll.total_deductions);
    const lopDays = payroll.lop;

    // Check if LOP exists and is a positive number
    // Note: The original logic in payrollview uses total_deductions as LOP amount if strict LOP wasn't separated.
    // Ensure we are consistent with how payrollview assumes LOP.
    if (lopDays > 0 && lopAmount > 0) {
      // Check if an LOP entry *already* exists in the base template
      const lopExists = components.deductions.some(
        (d: any) => d.component.toUpperCase().includes('LOP')
      );

      // If it doesn't exist, add it
      if (!lopExists) {
        components.deductions.push({
          component: `LOP (${lopDays} Day/s)`,
          amount: lopAmount
        });
      }
    }

    // Set the global filtered components to our new computed object
    this.filteredSalaryComponents = components;
  }

  getFilteredTotalEarnings(): number {
    if (!this.filteredSalaryComponents?.earnings) return 0;
    return this.filteredSalaryComponents.earnings.reduce((total: number, earning: any) =>
      total + (Number(earning.amount) || 0), 0 // Ensure 'amount' is treated as a number
    );
  }

  getFilteredTotalDeductions(): number {
    if (!this.filteredSalaryComponents?.deductions) return 0;
    return this.filteredSalaryComponents.deductions.reduce((total: number, deduction: any) =>
      total + (Number(deduction.amount) || 0), 0 // Ensure 'amount' is treated as a number
    );
  }

  async getBase64ImageFromURL(url: string): Promise<string> {
    // 1. Try Direct Load (with CORS headers)
    try {
      return await this.loadImageDirectly(url);
    } catch (directError) {
      console.warn("Direct image load failed (CORS?), trying proxy...", directError);

      // 2. Fallback to Backend Proxy
      try {
        return await this.loadImageViaProxy(url);
      } catch (proxyError) {
        console.error("Proxy image load failed as well:", proxyError);
        throw proxyError;
      }
    }
  }

  loadImageDirectly(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.setAttribute('crossOrigin', 'anonymous');
      const corsUrl = url + (url.includes('?') ? '&' : '?') + 't=' + new Date().getTime();

      // Timeout safety: if image hangs, reject faster so we can try proxy
      const timer = setTimeout(() => reject(new Error('Image load timeout')), 2000);

      img.onload = () => {
        clearTimeout(timer);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          try {
            const dataURL = canvas.toDataURL('image/png');
            resolve(dataURL);
          } catch (e) {
            reject(e);
          }
        } else {
          reject(new Error('Could not get canvas context'));
        }
      };

      img.onerror = (error) => {
        clearTimeout(timer);
        reject(new Error(`Failed to load image from ${corsUrl}`));
      };

      img.src = corsUrl;
    });
  }

  loadImageViaProxy(url: string): Promise<string> {
    return new Promise((resolve, reject) => {
      this.payrollService.fetchImageProxy(url).subscribe({
        next: (res) => {
          if (res.status === 'Success' && res.base64) {
            resolve(res.base64);
          } else {
            reject(new Error('Proxy returned invalid data'));
          }
        },
        error: (err) => reject(err)
      });
    });
  }

  downloadPayslipPdf(slip: any): void {
    const userId = this.selectedWebUser?.id || this.selectedWebUser?.web_user_id;

    if (!userId) {
      this.toastr.error("User ID not found for this employee.");
      return;
    }

    this.loadingService.show();
    // Fetch full payroll details to get components and full data
    this.payrollService.getPayrollDetails(userId).subscribe({
      next: async (response) => {
        this.loadingService.hide();
        if (response.status === 'Success') {
          const data = response.data;
          this.salaryComponents = data.salary_components;
          this.onboardingDetails = data.onboarding_details;
          // Note: create a local totalCTC if we don't want to overwrite the dashboard's totalCTC
          // But for PDF generation, we use 'this.totalCTC' in the code below.
          // Let's rely on data.total_ctc.
          const currentTotalCTC = data.total_ctc;

          const employeeDetails = data.employee_details || this.selectedWebUser;

          // Find specific payroll
          // slip might have 'id' which corresponds to payroll 'id' (or 'payroll_id')
          let payroll = data.payrolls.find((p: any) => p.id === slip.id);
          if (!payroll) {
            // Try matching by month/year/date if ID match fails
            payroll = data.payrolls.find((p: any) =>
              (p.month === slip.month && p.year === slip.year) || p.date === slip.date
            );
          }

          if (!payroll) {
            this.toastr.error("Detailed payroll record not found for this payslip.");
            return;
          }

          // Use the helper to populate filteredSalaryComponents
          this.updateFilteredComponents(payroll);

          // --- PDF GENERATION LOGIC ---
          const doc = new jsPDF();

          // Prioritize 'logo' over 'brand_logo'
          let logoValue = employeeDetails?.admin_user?.logo || employeeDetails?.admin_user?.brand_logo;
          let companyLogoUrl = '';

          // --- Header (Left Aligned) ---
          doc.setFontSize(18);
          doc.setTextColor(40, 40, 40);
          doc.setFont('helvetica', 'bold'); // Set to normal for the first part
          doc.text('PAYSLIP', 14, 15);

          const payPeriod = (payroll.month || '').toUpperCase();
          if (payPeriod) {
            const payrollTextWidth = doc.getTextWidth('PAYSLIP');
            const xPositionForPeriod = 14 + payrollTextWidth + 2;

            doc.setFontSize(17);
            doc.setTextColor(90, 90, 90);
            doc.setFont('helvetica', 'normal');
            doc.text(` ${payPeriod}`, xPositionForPeriod, 15);
          }


          doc.setFont('helvetica', 'normal');

          if (!logoValue) {
            try {
              const userData = localStorage.getItem('userData');
              if (userData) {
                const parsedUserData = JSON.parse(userData);
                // Check possible locations for the logo
                const adminUser = parsedUserData?.admin_user || parsedUserData?.employee_details?.admin_user;
                // Prioritize logo here as well
                logoValue = adminUser?.logo || adminUser?.brand_logo;
              }
            } catch (error) {
              console.error('Error parsing userData from localStorage for logo:', error);
            }
          }

          if (logoValue) {
            // Check if the logo value is already a full URL
            if (logoValue.startsWith('http')) {
              companyLogoUrl = logoValue; // Use the full URL directly
            }
          }
          if (companyLogoUrl) {
            try {
              const base64 = await this.getBase64ImageFromURL(companyLogoUrl);
              doc.addImage(base64, "PNG", 150, 10, 40, 40); // smaller width/height for testing
            } catch (err) {
              console.error("⚠️ Error loading logo:", err);
            }
          }
          // Handle Base64 directly
          else if (logoValue && logoValue.startsWith('data:image')) {
            try {
              doc.addImage(logoValue, "PNG", 150, 10, 40, 20);
            } catch (err) {
              console.error("⚠️ Error adding Base64 logo:", err);
            }
          }

          // --- RESOLVE COMPANY ADDRESS ---
          let companyAddress = employeeDetails?.admin_user?.address || 'Company Address Not Available';

          // If address is not found in employeeDetails, get it directly from localStorage
          if (companyAddress === 'Company Address Not Available') {
            try {
              const userData = localStorage.getItem('userData');
              if (userData) {
                const parsedUserData = JSON.parse(userData);
                // Check direct admin_user and nested employee_details.admin_user (Robust fallback)
                const adminUser = parsedUserData?.admin_user || parsedUserData?.employee_details?.admin_user;
                if (adminUser && adminUser.address) {
                  companyAddress = adminUser.address;
                }
              }
            } catch (error) {
              console.error('Error parsing userData from localStorage:', error);
            }
          }

          // --- Company Info ---
          // Company Name
          const companyName = (employeeDetails?.admin_user?.company_name || 'Thikse Software Solution Private Limited').toUpperCase();
          doc.setFontSize(10);
          doc.setTextColor(40, 40, 40);
          doc.setFont('helvetica', 'bold');
          doc.text(companyName, 14, 28);

          // Address
          doc.setFontSize(10);
          doc.setTextColor(40, 40, 40);
          doc.setFont('helvetica', 'bold');

          const maxAddressWidth = 90;
          const wrappedAddress = doc.splitTextToSize(companyAddress.toUpperCase(), maxAddressWidth);
          doc.text(wrappedAddress, 14, 34);

          // --- Employee Name ---
          // Adjust logic for name
          let empName = payroll.employee_name || payroll.emp_name;

          if (!empName) {
            if (employeeDetails.first_name) {
              empName = employeeDetails.first_name + (employeeDetails.last_name ? ' ' + employeeDetails.last_name : '');
            } else if (employeeDetails.name) {
              empName = employeeDetails.name;
            } else {
              empName = this.selectedEmployeeName || 'N/A';
            }
          }

          doc.setFontSize(12);

          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.text(`${empName}`.toUpperCase(), 14, 50);

          // Top horizontal line
          doc.setLineWidth(0.5);
          doc.line(14, 52, 200, 52);

          // --- Enhanced Employee Details Grid (Similar to downloadPayslip) ---
          autoTable(doc, {
            startY: 55,
            theme: 'plain',
            styles: {
              cellPadding: { top: 2, right: 2, bottom: 5, left: 2 },
              // This style applies a bottom line to ALL cells by default
              lineWidth: { bottom: 0.2 },
              lineColor: [200, 200, 200],
              minCellHeight: 14
            },
            columnStyles: {
              0: { cellWidth: 46 },
              1: { cellWidth: 46 },
              2: { cellWidth: 46 },
              3: { cellWidth: 46 },
            },
            body: [
              [
                `Employee ID\n${employeeDetails.emp_id || 'N/A'}`,
                `Employee Name\n${empName}`,
                `Designation\n${payroll?.designation || employeeDetails?.designation || 'N/A'}`,
                `Date of Joining\n${employeeDetails?.date_of_joining || 'N/A'}`
              ],
              [
                `Pay Period\n${(payroll?.month || 'N/A').toUpperCase()}`,
                `Pay Date\n${payroll?.date || 'N/A'}`,
                `PF A/C No.\n${this.onboardingDetails?.pf_account_no || employeeDetails?.pf_account_no || 'N/A'}`,
                `UAN\n${this.onboardingDetails?.uan || employeeDetails?.uan || 'N/A'}`
              ],
              [
                `Paid Days\n${payroll?.total_paid_days || payroll?.paid_days || '30'}`,
                `LOP Days\n${payroll?.lop || payroll?.lop_days || '0'}`,
                ''
              ]
            ],
            // CHANGE IS HERE
            willDrawCell: (data) => {
              if (data.section === 'body') {
                const isLastRow = data.row.index === data.table.body.length - 1;
                // If the cell is empty OR it's in the last row, remove its border
                if (data.cell.raw === '' || isLastRow) {
                  data.cell.styles.lineWidth = 0;
                }
              }
            },
            didDrawCell: (data) => {
              if (data.section === 'body') {
                // Draw bottom line for first two rows
                if (data.row.index === 0 || data.row.index === 1) {
                  doc.setDrawColor(200, 200, 200); // Light gray
                  doc.setLineWidth(0.1);
                  doc.line(
                    data.cell.x,
                    data.cell.y + data.cell.height,
                    data.cell.x + data.cell.width,
                    data.cell.y + data.cell.height
                  );
                }
              }
              if (data.section === 'body' && data.cell.text && data.cell.text[0].includes('\n')) {
                const [label, value] = data.cell.text[0].split('\n');
                doc.setFillColor(255, 255, 255);
                doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
                const textX = data.cell.x + data.cell.padding('left');
                const textY = data.cell.y + data.cell.padding('top');
                doc.setFontSize(9);
                doc.setTextColor(100, 100, 100);
                doc.setFont('helvetica', 'normal');
                doc.text(label, textX, textY + 2);
                doc.setFontSize(10);
                doc.setTextColor(0, 0, 0);
                doc.setFont('helvetica', 'bold');
                doc.text(value, textX, textY + 8);
              }
            }
          });

          // Divider line
          doc.setLineWidth(0.5);
          doc.line(14, (doc as any).lastAutoTable.finalY + 2, 200, (doc as any).lastAutoTable.finalY + 2);

          let y = (doc as any).lastAutoTable.finalY + 10;

          // --- Earnings & Deductions Side by Side ---
          doc.setFontSize(14);
          doc.text('Earnings', 14, y);
          doc.text('Deductions', 115, y);

          // Earnings Table
          autoTable(doc, {
            startY: y + 5,
            margin: { left: 14 },
            tableWidth: 90,
            theme: 'plain',
            styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
            columnStyles: {
              0: { cellWidth: 55, halign: 'left' },
              1: { cellWidth: 35, halign: 'right' },
            },
            body: [
              ['Component', 'Amount'],
              ...this.filteredSalaryComponents?.earnings.map((e: any) => [
                e.component,
                `Rs. ${Number(e.amount).toFixed(2)}`,
              ]),
              [
                { content: `Total Earnings (A)`, styles: { fontStyle: 'bold' } },
                { content: `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`, styles: { fontStyle: 'bold' } },
              ],
            ],
          });

          // Deductions Table
          autoTable(doc, {
            startY: y + 5,
            margin: { left: 115 },
            tableWidth: 90,
            theme: 'plain',
            styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
            columnStyles: {
              0: { cellWidth: 55, halign: 'left' },
              1: { cellWidth: 35, halign: 'right' },
            },
            body: [
              ['Component', 'Amount'],
              ...this.filteredSalaryComponents?.deductions.map((d: any) => [
                d.component,
                `Rs. ${Number(d.amount).toFixed(2)}`,
              ]),
              [
                { content: `Total Deductions (B)`, styles: { fontStyle: 'bold' } },
                { content: `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`, styles: { fontStyle: 'bold' } },
              ],
            ],
          });

          // Vertical divider
          doc.setLineWidth(0.5);
          doc.line(110, y - 2, 110, (doc as any).lastAutoTable.finalY + 2);

          // FIX: Add more spacing before the Summary section
          y = (doc as any).lastAutoTable.finalY + 20;
          // --- Summary Section (Styled like Employee Details Grid) ---
          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.text('SUMMARY', 14, y);

          // Top horizontal line
          doc.setLineWidth(0.5);
          doc.line(14, y + 2, 200, y + 2);

          autoTable(doc, {
            startY: y + 5,
            theme: 'plain',
            styles: { fontSize: 9, cellPadding: 2, lineWidth: 0, textColor: [100, 100, 100] },
            columnStyles: {
              0: { cellWidth: 48, halign: 'left' },
              1: { cellWidth: 48, halign: 'left' },
              2: { cellWidth: 48, halign: 'left' },
              3: { cellWidth: 48, halign: 'left' },
            },
            body: [['Total Earnings', 'Total Deductions', 'Net Salary', 'Annual CTC']],
          });

          autoTable(doc, {
            startY: (doc as any).lastAutoTable.finalY,
            theme: 'plain',
            styles: { fontSize: 10, cellPadding: 2, lineWidth: 0, textColor: [0, 0, 0], fontStyle: 'bold' },
            columnStyles: {
              0: { cellWidth: 48, halign: 'left' },
              1: { cellWidth: 48, halign: 'left' },
              2: { cellWidth: 48, halign: 'left' },
              3: { cellWidth: 48, halign: 'left' },
            },
            body: [[
              `Rs. ${this.getFilteredTotalEarnings().toFixed(2)}`,
              `Rs. ${this.getFilteredTotalDeductions().toFixed(2)}`,
              `Rs. ${Number(payroll?.total_salary).toFixed(2)}`,
              `Rs. ${Number(currentTotalCTC).toFixed(2)}`,
            ]],
          });

          // --- Net Pay Section with Background ---
          let yPosition = (doc as any).lastAutoTable.finalY + 10;

          // Formatting helper
          const formatCurrency = (amount: any): string => {
            const num = Number(amount) || 0;
            return `Rs. ${num.toFixed(2)}`;
          };
          const netSalary = Number(payroll?.total_salary) || 0;
          const netPay = formatCurrency(netSalary);

          // Helper needed for words inside this function scope as it's defined below in original code
          // Moving helper function up
          const numberToWordsLocal = (num: number): string => {
            const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
            const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
            num = Math.round(num);
            if (num < 20) return a[num];
            if (num < 100) return b[Math.floor(num / 10)] + (num % 10 ? ' ' + a[num % 10] : '');
            if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred ' + (num % 100 ? numberToWordsLocal(num % 100) : '');
            if (num < 100000) return numberToWordsLocal(Math.floor(num / 1000)) + ' Thousand ' + (num % 1000 ? numberToWordsLocal(num % 1000) : '');
            if (num < 10000000) return numberToWordsLocal(Math.floor(num / 100000)) + ' Lakh ' + (num % 100000 ? numberToWordsLocal(num % 100000) : '');
            return num.toString();
          };

          const netSalaryInWords = numberToWordsLocal(netSalary) + ' Rupees Only';

          // Background Box
          doc.setFillColor(245, 247, 250); // Light Gray Background
          doc.rect(14, yPosition, 182, 25, 'F');

          // Line 1: Net Salary Payable
          doc.setFontSize(10);
          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'normal');
          doc.text('Net Salary Payable', 20, yPosition + 8);

          doc.setFont('helvetica', 'bold');
          doc.text(netPay, 60, yPosition + 8);

          // Line 2: Net Salary in words
          doc.setFont('helvetica', 'normal');
          doc.text('Net Salary in words', 20, yPosition + 18);

          doc.setFont('helvetica', 'bold');
          // Handle potentially long words string
          const wrappedWords = doc.splitTextToSize(netSalaryInWords, 120);
          doc.text(wrappedWords, 60, yPosition + 18);

          // --- Note ---
          doc.setFontSize(10);
          doc.setTextColor(120, 120, 120);
          doc.text('Note: All amounts displayed in this payslip are in INR', 14, yPosition + 35);

          // --- Save PDF ---
          doc.save(`Payslip_${empName}_${payroll.month}.pdf`);

        }
      },
      error: (err) => {
        this.loadingService.hide();
        console.error("Error fetching payroll details:", err);
        this.toastr.error("Failed to fetch payroll details for PDF.");
      }
    });
  }


}