import { Component, OnInit, Inject, PLATFORM_ID, ViewChild, HostListener, ElementRef } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { HrService } from '../servicesFiles/hr.service';
import { AuthService } from '../servicesFiles/auth.service';
import { EnquiryService } from '../servicesFiles/enquiry.service';
import { LeaveService } from '../servicesFiles/leave.service';
import { AttendanceService } from '../servicesFiles/attendance.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AdminUserService } from '../servicesFiles/admin-user.service';
import * as XLSX from 'xlsx';
import * as FileSaver from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-hr',
  standalone: false,
  templateUrl: './hr.component.html',
  styleUrl: './hr.component.scss',
})
export class HrComponent implements OnInit {
  activeAuditTab: 'employee' | 'manager' | 'management' = 'employee';
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  userId!: number;
  admin_userId!: number;
  stats: any = {
    totalEmployees: 0,
    totalLeaveRequests: 0,
    totalAttendance: 0,
    totalPermissions: 0,
    totalLateArrival: 0,
    totalAudits: 0,
    totalEvent: 0,
  };
  today: string = '';
  hrUsers: any[] = [];
  managerUsers: any[] = [];
  hrAttendance: any[] = [];
  managerAttendance: any[] = [];
  filterStartDate: string = '';
  filterEndDate: string = '';
  attendanceToday: any;
  employeeChart: any;
  projects: any;
  permission: any;
  recentEmployees: any;
  openPositions: any;
  userName!: string;
  profilePhoto!: string | null;
  userRole: string = '';
  is_active: string = '';
  designation: string = '';
  empId: string = '';
  enquiries: any[] = [];
  loading: boolean = false;
  error: string | null = null;
  successMessage!: string | null;
  leaveData: any;
  leaveReport: any;
  showLeavePopup = false;
  showPermissionPopup = false;
  showEmployeePopup = false;
  showAuditPopup = false;
  showEnquiryPopup = false;
  showEventPopup = false;
  showAttendanceModal = false;
  styleName: string = '';
  backgroundStyle: string = '';
  errorMessage: string = '';
  currentPage = 1;
  itemsPerPage = 5;
  eventForm!: FormGroup;
  isEditMode = false;
  selectedEventId: number | null = null;
  eventOptions = ['Celebration', 'Operation', 'Announcement'];
  payrollMonthFilter: string = '';
  payrollData: any[] = [];

  @ViewChild('lateArrivalModal') lateArrivalModal: any;

  allEmployeesLateData: any[] = [];
  filteredAllEmployeesLateData: any[] = [];
  isLoadingAllEmployees: boolean = false;
  allEmployeesError: string = '';
  // allEmployeesFilterBy: string = 'name';
  // allEmployeesSearchTerm: string = '';
  allEmployeesStartDate: string = '';
  allEmployeesEndDate: string = '';
  allEmployeesSelectedMonth: number = 0;
  allEmployeesCurrentPage: number = 1;
  hrEmployeesLateData: any[] = [];
  filteredHrEmployeesLateData: any[] = [];
  managerEmployeesLateData: any[] = [];
  filteredManagerEmployeesLateData: any[] = [];

  showAuditDetailsPopup = false;
  allAudits: any[] = [];
  selectedAudit: any = null;
  isLoadingAudits = false;
  auditError: string = '';
  auditCurrentPage = 1;
  auditItemsPerPage = 5;

  webUsers: any;
  filteredWebUsers: any = [];
  searchTerm: string = '';
  empIdFilter: string = '';
  nameFilter: string = '';

  leaveReportApproved: any[] = [];
  leaveReportRejected: any[] = [];
  leaveReportPending: any[] = [];
  selectedCategory: 'approved' | 'rejected' | 'pending' = 'pending';
  access: 'HR' | 'Manager' = 'HR';

  showPayrollPopup = false;
  allPayrollData: any[] = [];
  filteredPayrollData: any[] = [];
  isLoadingPayroll: boolean = false;
  payrollError: string = '';
  selectedPayroll: any = null;


  regulationsHR: any[] = [];
  filteredRegulationsHR: any[] = [];
  hrRegulationCount: number = 0;

  regulationsManager: any[] = [];
  filteredRegulationsManager: any[] = [];
  managerRegulationCount: number = 0;

  showRegulationPopup: boolean = false;
  selectedRegulationCategory: 'attendance' | 'leave' = 'attendance';
  selectedRegulationTab: 'pending' | 'approved' | 'rejected' = 'pending';
  regulationStats: any = {};
  regulations: any[] = [];
  filteredRegulations: any[] = [];
  regulationSearchTerm: string = '';
  isRegulationDropdownOpen: boolean = false;
  selectedRegulationEmployees: any[] = [];
  regulationEmployeeSearchText: string = '';
  filteredRegulationEmployeesForDropdown: any[] = [];
  uniqueRegulationEmployeeNames: any[] = [];

  leaveReportApprovedHR: any[] = [];
  leaveReportApprovedManager: any[] = [];
  filteredApprovedHR: any[] = [];
  filteredApprovedManager: any[] = [];

  leaveReportRejectedHR: any[] = [];
  leaveReportRejectedManager: any[] = [];
  filteredRejectedHR: any[] = [];
  filteredRejectedManager: any[] = [];

  leaveReportPendingHR: any[] = [];
  leaveReportPendingManager: any[] = [];
  filteredPendingHR: any[] = [];
  filteredPendingManager: any[] = [];

  payrollSearchTerm: string = '';
  payrollEmpIdFilter: string = '';
  payrollStatusFilter: string = '';
  payrollYearFilter: string = '';
  allEarningComponents: string[] = [];
  allDeductionComponents: string[] = [];
  allEarningAtComponents: string[] = [];
  allDeductionAtComponents: string[] = [];

  permissionSearchTerm: string = '';
  filteredPermission: any[] = [];

  auditSearchTerm: string = '';
  filteredAudits: any[] = [];

  enquirySearchTerm: string = '';
  filteredEnquiries: any[] = [];

  payrollCurrentPage: number = 1;
  payrollItemsPerPage: number = 5;
  filterName: string = '';
  filterMonth: string = '';
  filterYear: string = '';
  allAttendanceData: any[] = [];
  filteredAttendanceData: any[] = [];
  approvedSearch: string = '';
  rejectedSearch: string = '';
  pendingSearch: string = '';
  filteredApproved: any[] = [];
  filteredRejected: any[] = [];
  filteredPending: any[] = [];

  months = [
    { name: 'January', value: '1' },
    { name: 'February', value: '2' },
    { name: 'March', value: '3' },
    { name: 'April', value: '4' },
    { name: 'May', value: '5' },
    { name: 'June', value: '6' },
    { name: 'July', value: '7' },
    { name: 'August', value: '8' },
    { name: 'September', value: '9' },
    { name: 'October', value: '10' },
    { name: 'November', value: '11' },
    { name: 'December', value: '12' },
  ];

  years: number[] = [];

  private isBrowser: boolean = false;

  pendingRegulations: any[] = [];
  success: string | null = null;



  // Properties for the new filterable employee dropdown
  isEmployeeDropdownOpen: boolean = false;
  employeeSearchText: string = '';
  selectedEmployees: any[] = [];
  filteredEmployeesForDropdown: any[] = [];

  // --- Properties for the Attendance Name Filter Dropdown ---
  isAttendanceDropdownOpen: boolean = false;
  attendanceEmployeeSearchText: string = '';
  selectedAttendanceEmployees: any[] = [];
  filteredAttendanceEmployeesForDropdown: any[] = [];

  // --- Properties for the Payroll Name Filter Dropdown ---
  isPayrollDropdownOpen: boolean = false;
  payrollEmployeeSearchText: string = '';
  selectedPayrollEmployees: any[] = [];
  filteredPayrollEmployeesForDropdown: any[] = [];
  uniquePayrollEmployeeNames: any[] = [];

  // --- Properties for the Late Arrival Name Filter Dropdown ---
  isLateArrivalDropdownOpen: boolean = false;
  lateArrivalSearchText: string = '';
  selectedLateArrivalEmployees: any[] = [];
  filteredLateArrivalEmployeesForDropdown: any[] = [];
  uniqueLateArrivalEmployeeNames: any[] = [];
  lateArrivalDepartmentFilter: string = '';

  // --- Properties for the Leave Request Name Filter Dropdown ---
  isLeaveDropdownOpen: boolean = false;
  leaveEmployeeSearchText: string = '';

  selectedLeaveEmployees: any[] = [];
  filteredLeaveEmployeesForDropdown: any[] = [];
  uniqueLeaveEmployeeNames: any[] = [];

  // --- Properties for the Audit Name Filter Dropdown ---
  isAuditDropdownOpen: boolean = false;
  auditEmployeeSearchText: string = '';
  selectedAuditEmployees: any[] = [];
  filteredAuditEmployeesForDropdown: any[] = [];
  uniqueAuditEmployeeNames: any[] = [];

  // --- Properties for the Permission Name Filter Dropdown ---
  isPermissionDropdownOpen: boolean = false;
  permissionEmployeeSearchText: string = '';
  selectedPermissionEmployees: any[] = [];
  filteredPermissionEmployeesForDropdown: any[] = [];
  uniquePermissionEmployeeNames: any[] = [];

  hrMessages: any = {};

  constructor(
    private fb: FormBuilder,
    private hrService: HrService,
    private authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private http: HttpClient,
    private enquiryService: EnquiryService,
    private modalservice: NgbModal,
    private leaveService: LeaveService,
    private attendanceService: AttendanceService,
    private adminUserService: AdminUserService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService,
    private el: ElementRef
  ) { }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const containers = this.el.nativeElement.querySelectorAll('.employee-selection-container');

    let isInside = false;
    containers.forEach((container: any) => {
      if (container.contains(target)) {
        isInside = true;
      }
    });

    if (!isInside) {
      this.isEmployeeDropdownOpen = false;
      this.isAttendanceDropdownOpen = false;
      this.isPayrollDropdownOpen = false;
      this.isLateArrivalDropdownOpen = false;
      this.isLeaveDropdownOpen = false;
      this.isAuditDropdownOpen = false;
      this.isRegulationDropdownOpen = false;
      this.isPermissionDropdownOpen = false;
    }
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(
      (isLoading) => {
        this.isLoading = isLoading;
      }
    );

    // Subscribe to global messages
    this.globalMessageService.messages$.subscribe(msgs => {
      this.hrMessages = msgs.hr || {};
    });

    const currentDate = new Date();
    this.today = currentDate.toISOString().split('T')[0];
    this.filteredApproved = [...this.leaveReportApproved];
    this.filteredRejected = [...this.leaveReportRejected];
    this.filteredPending = [...this.leaveReportPending];

    this.eventForm = this.fb.group({
      event: [''],
      title: ['', Validators.required],
      date: ['', Validators.required],
      description: [''],
    });

    this.isBrowser = isPlatformBrowser(this.platformId);
    this.generateYearList();

    if (this.isBrowser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.userId = user.id;
        this.admin_userId = user.admin_user_id;
        this.userName = user.name;
        this.userRole = user.role;
        this.is_active = user.is_active;
        this.empId = user.emp_id;
        this.profilePhoto = user.employee_details.profile_photo;
        this.designation = user.employee_details.designation;
        this.styleName = user.admin_user.company_word;
        if (this.styleName === 'ar') {
          this.backgroundStyle =
            'url("/assets/images/fuoday/bg/welbg-areg.png")';
        } else {
          this.backgroundStyle = 'url("/assets/images/fuoday/bg/welbg.png")';
        }

        this.loadDashboard();
        this.loadCardCounts();
        this.loadLeaveStatus();
        this.loadEmployeeStatus(this.userId);
        this.fetchRegulations();
        this.fetchAudits();
      } else {
        console.error(this.hrMessages.user_data_missing || 'User data not found or missing ID.');
      }
    }

    this.fetchEnquiries();
  }

  loadCardCounts(): void {

    this.hrService.getAllEmployeeAttendance({}, this.userId).subscribe({
      next: (res) => {

        if (res.status?.toLowerCase() === 'success') {

          const hr = res.hr_logged_in_status;

          if (hr) {
            this.stats.totalAttendanceDisplay = hr.display || '0/0';
            this.stats.totalCheckedIn = hr.logged_in_users || 0;
            this.stats.totalUsers = hr.total_users || 0;
          } else {
            this.stats.totalAttendanceDisplay = '0/0';
            this.stats.totalCheckedIn = 0;
            this.stats.totalUsers = 0;
          }

        }

        this.attendanceService.getAllLateArrivals().subscribe({
          next: (res) => {
            if (res.status.toLowerCase() === 'success' && res.hr_section?.summary_stats) {
              this.stats.totalLateArrival = res.hr_section.summary_stats.employees_with_late_arrivals;
            }
          },
          error: (err) =>
            console.error('Error fetching total late arrival count:', err),
        });

      },
      error: (err) => {
        console.error('Error fetching HR attendance:', err);
        this.stats.totalAttendanceDisplay = '0/0';
        this.stats.totalCheckedIn = 0;
        this.stats.totalUsers = 0;
      }

    });

  }



  loadDashboard(): void {
    this.hrService.getHrDashboard(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.stats = response.data.stats;
          this.attendanceToday = response.data.attendanceToday;
          this.employeeChart = response.data.employeeChart;
          this.projects = response.data.projects;
          this.permission = response.data.permissions;
          this.filteredPermission = [...this.permission];
          this.uniquePermissionEmployeeNames = this.getUniquePermissionNames(this.permission);
          this.filteredPermissionEmployeesForDropdown = [...this.uniquePermissionEmployeeNames];
          this.recentEmployees = response.data.recentEmployees.map((emp: any) => ({ ...emp, bgColor: this.getRandomColor() }));
          this.openPositions = response.data.openPositions;
          if (this.stats) {
            this.stats.totalPermissions = this.permission?.length || 0;
            this.stats.totalAudits = response.data.audits?.length || 0;
            this.stats.totalEvent = response.data.events?.length || 0;
          }
        }
      },
      error: (err) => {
        console.error('Error fetching dashboard data:', err);
      },
    });
  }


  onAllEmployeesFilterChange(): void {
    this.allEmployeesCurrentPage = 1;
    this.applyLateArrivalFilters();
  }


  applyLateArrivalFilters(): void {
    let filtered = [...this.hrEmployeesLateData];
    if (this.selectedLateArrivalEmployees.length > 0) {
      const selectedNames = new Set(this.selectedLateArrivalEmployees.map(e => e.name));
      filtered = filtered.filter(employee => selectedNames.has(employee.name));
    }

    if (this.lateArrivalDepartmentFilter) {
      const deptFilter = this.lateArrivalDepartmentFilter.toLowerCase();
      filtered = filtered.filter(employee => employee.department?.toLowerCase().includes(deptFilter));
    }

    if (this.allEmployeesStartDate || this.allEmployeesEndDate) {
      filtered = filtered.filter(employee => {
        return employee.late_arrivals_details?.some((lateDay: any) => {
          if (!lateDay) return false;
          const lateDate = new Date(lateDay.date);
          const startDate = this.allEmployeesStartDate ? new Date(this.allEmployeesStartDate) : null;
          const endDate = this.allEmployeesEndDate ? new Date(this.allEmployeesEndDate) : null;

          if (startDate && lateDate < startDate) return false;
          if (endDate && lateDate > endDate) return false;

          return true;
        });
      });
    }

    // 4. Filter by month (existing logic)
    if (this.allEmployeesSelectedMonth > 0) {
      filtered = filtered.filter(employee => {
        return employee.late_arrivals_details?.some((lateDay: any) => {
          if (!lateDay) return false;
          const lateMonth = new Date(lateDay.date).getMonth() + 1;
          return lateMonth === this.allEmployeesSelectedMonth;
        });
      });
    }

    // 5. Update the final list for the table and reset pagination
    this.filteredHrEmployeesLateData = filtered;
    this.allEmployeesCurrentPage = 1;
  }


  clearAllEmployeesFilters(): void {
    this.selectedLateArrivalEmployees = []; // Add this
    this.lateArrivalDepartmentFilter = ''; // Add this
    this.allEmployeesStartDate = '';
    this.allEmployeesEndDate = '';
    this.allEmployeesSelectedMonth = 0;
    this.allEmployeesCurrentPage = 1;
    this.isLateArrivalDropdownOpen = false; // Add this line

    this.applyLateArrivalFilters(); // Call the new filter function
  }

  getLateArrivalCount(employee: any): number {
    return Array.isArray(employee.late_arrivals_details)
      ? employee.late_arrivals_details.length
      : 0;
  }

  hasLateArrivalDetails(employee: any): boolean {
    return (
      Array.isArray(employee.late_arrivals_details) &&
      employee.late_arrivals_details.length > 0
    );
  }
  formatLateDuration(minutes: number): string {
    if (!minutes || minutes <= 0) return '0m';

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);

    if (hours > 0 && remainingMinutes > 0) {
      return `${hours}h ${remainingMinutes}m`;
    } else if (hours > 0) {
      return `${hours}h`;
    } else {
      return `${remainingMinutes}m`;
    }
  }

  getEmployeeLatePercentageTrend(percentage: number): string {
    if (percentage > 15) return 'High';
    if (percentage > 8) return 'Medium';
    return 'Low';
  }

  openDatePicker(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.showPicker?.();
  }

  generateYearList(): void {
    const currentYear = new Date().getFullYear();
    for (let year = currentYear; year >= currentYear - 10; year--) {
      this.years.push(year);
    }
  }

  clearFilter(category: string) {
    if (category === 'approved') {
      this.approvedSearch = '';
      this.filteredApprovedHR = [...this.leaveReportApprovedHR];
    } else if (category === 'rejected') {
      this.rejectedSearch = '';
      this.filteredRejectedHR = [...this.leaveReportRejectedHR];
    } else if (category === 'pending') {
      this.pendingSearch = '';
      this.filteredPendingHR = [...this.leaveReportPendingHR];
    }
  }
  download(category: string, format: 'excel' | 'pdf') {
    let data: any[] = [];
    if (category === 'approved') data = this.filteredApprovedHR;
    else if (category === 'rejected') data = this.filteredRejectedHR;
    else if (category === 'pending') data = this.filteredPendingHR;

    const formatDate = (dateString: string): string => {
      if (!dateString) return '';
      const date = new Date(dateString);
      return date.toISOString().split('T')[0];
    };

    const formattedData = data.map((item, index) => ({
      SNo: index + 1,
      Name: item.name,
      Type: item.type,
      From: formatDate(item.from),
      To: formatDate(item.to),
      Reason: item.reason,
      Status: category.charAt(0).toUpperCase() + category.slice(1),
    }));

    if (format === 'excel') {
      const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(formattedData);
      const workbook: XLSX.WorkBook = {
        Sheets: { data: worksheet },
        SheetNames: ['data'],
      };
      const excelBuffer: any = XLSX.write(workbook, {
        bookType: 'xlsx',
        type: 'array',
      });
      FileSaver.saveAs(
        new Blob([excelBuffer], { type: 'application/octet-stream' }),
        `${category}_leave_report.xlsx`
      );
    }

    if (format === 'pdf') {
      const doc = new jsPDF();
      doc.text(
        `${category.charAt(0).toUpperCase() + category.slice(1)} Leave Report`,
        10,
        10
      );
      autoTable(doc, {
        head: [['S.No', 'Name', 'Type', 'From', 'To', 'Reason', 'Status']],
        body: formattedData.map((item) => [
          item.SNo,
          item.Name,
          item.Type,
          item.From,
          item.To,
          item.Reason,
          item.Status,
        ]),
        startY: 20,
        headStyles: {
          fillColor: [0, 70, 243],
          textColor: [255, 255, 255],
          halign: 'center',
        },
        bodyStyles: {
          halign: 'center',
        },
      });
      doc.save(`${category}_leave_report.pdf`);
    }
  }


  fetchAllEmployeesLateData(): void {
    this.isLoadingAllEmployees = true;
    this.allEmployeesError = '';
    this.attendanceService.getAllLateArrivals().subscribe({
      next: (response) => {
        if (response && response.status === 'Success') {
          const hrEmployees = response.hr_section?.employees || [];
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
          this.filteredHrEmployeesLateData = [...this.hrEmployeesLateData];
          this.uniqueLateArrivalEmployeeNames = this.getUniqueLateArrivalNames(this.hrEmployeesLateData);
          this.applyLateArrivalFilters();


          // Manager Section
          const managerEmployees = response.manager_section?.employees || [];
          this.managerEmployeesLateData = managerEmployees.map(
            (employee: any) => ({
              employee_id:
                employee.employee_id || employee.emp_id || employee.id,
              name:
                employee.employee_name ||
                employee.name ||
                employee.emp_name ||
                'Unknown',
              reporting_manager_id: employee.reporting_manager_id || null,
              reporting_manager_name: employee.reporting_manager_name || 'N/A',
              department: employee.department || employee.dept || 'N/A',
              total_late_arrivals:
                employee.late_count || employee.total_late_arrivals || 0,
              total_late_minutes: employee.total_late_minutes || 0,
              average_late_minutes: Number(employee.average_late_minutes) || 0,
              late_arrival_percentage:
                Number(employee.late_arrival_percentage) || 0,
              late_arrivals_details: employee.late_arrivals || [],
            })
          );
          this.filteredManagerEmployeesLateData = [
            ...this.managerEmployeesLateData,
          ];
        } else {
          this.allEmployeesError = 'No data received from server';
          this.hrEmployeesLateData = [];
          this.managerEmployeesLateData = [];
          this.filteredHrEmployeesLateData = [];
          this.filteredManagerEmployeesLateData = [];
        }

        this.isLoadingAllEmployees = false;
      },
      error: (err) => {
        this.isLoadingAllEmployees = false;
        this.allEmployeesError = 'Failed to load data. Please try again.';
        this.hrEmployeesLateData = [];
        this.managerEmployeesLateData = [];
        this.filteredHrEmployeesLateData = [];
        this.filteredManagerEmployeesLateData = [];
      },
    });
  }

  fetchEnquiries(): void {
    this.loading = true;
    this.enquiryService.getEnquiries().subscribe({
      next: (response) => {
        this.enquiries = response.data || response;
        this.filteredEnquiries = [...this.enquiries];
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load enquiries';
        console.error(err);
        this.loading = false;
      },
    });
  }

  fetchAudits(): void {
    this.isLoadingAudits = true;
    this.auditError = '';
    this.hrService.getAllAudits().subscribe({
      next: (response) => {
        if (response.status?.toLowerCase() === 'success') {
          this.allAudits = response.data || [];
          this.filteredAudits = [...this.allAudits];
          this.stats.totalAudits = this.allAudits.length;

          // Extract unique employee names for dropdown
          const employeeMap = new Map();
          this.allAudits.forEach((audit: any) => {
            if (audit.employee && audit.employee.web_user_id) {
              employeeMap.set(audit.employee.web_user_id, {
                web_user_id: audit.employee.web_user_id,
                emp_name: audit.employee.emp_name,
                emp_id: audit.employee.emp_id
              });
            }
          });
          this.uniqueAuditEmployeeNames = Array.from(employeeMap.values());
          this.filteredAuditEmployeesForDropdown = [...this.uniqueAuditEmployeeNames];
        } else {
          this.allAudits = [];
          this.filteredAudits = [];
          this.stats.totalAudits = 0;
          this.uniqueAuditEmployeeNames = [];
          this.filteredAuditEmployeesForDropdown = [];
        }
        this.isLoadingAudits = false;
      },
      error: (err) => {
        this.auditError = 'Failed to load audit data';
        console.error('Error fetching audits:', err);
        this.allAudits = [];
        this.filteredAudits = [];
        this.stats.totalAudits = 0;
        this.uniqueAuditEmployeeNames = [];
        this.filteredAuditEmployeesForDropdown = [];
        this.isLoadingAudits = false;
      },
    });
  }

  applyEnquiryFilters(): void {
    const searchLower = this.enquirySearchTerm.toLowerCase().trim();
    if (!searchLower) {
      this.filteredEnquiries = [...this.enquiries];
    } else {
      this.filteredEnquiries = this.enquiries.filter(e =>
        e.full_name?.toLowerCase().includes(searchLower) ||
        e.email?.toLowerCase().includes(searchLower) ||
        e.contact_number?.toLowerCase().includes(searchLower)
      );
    }
    this.currentPage = 1;
  }

  clearEnquiryFilters(): void {
    this.enquirySearchTerm = '';
    this.applyEnquiryFilters();
  }

  // Load payroll data - Updated method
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
            deductions.forEach(
              (d: any) => (deductionsMap[d.component] = d.amount)
            );
            return {
              ...payroll,
              earningsMap,
              deductionsMap,
            };
          });
          this.allEarningComponents = Array.from(earningsSet);
          this.allDeductionComponents = Array.from(deductionsSet);
          this.uniquePayrollEmployeeNames = this.getUniquePayrollNames(this.allPayrollData);
          this.applyPayrollFilters();
          this.payrollCurrentPage = 1;
        } else {
          this.payrollError = 'Failed to load payroll data';
          this.allPayrollData = [];
          this.filteredPayrollData = [];
        }
        this.isLoadingPayroll = false;
      },
      error: (err) => {
        this.isLoadingPayroll = false;
        this.payrollError = 'Failed to load payroll data. Please try again.';
        this.allPayrollData = [];
        this.filteredPayrollData = [];
        console.error('Payroll data error:', err);
      },
    });
  }
  // Filter methods - Updated
  applyPayrollFilters(): void {
    let filtered = [...this.allPayrollData];

    if (this.selectedPayrollEmployees.length > 0) {
      const selectedNames = new Set(this.selectedPayrollEmployees.map(e => e.name));
      filtered = filtered.filter((payroll: any) => selectedNames.has(payroll.name));
    }


    if (this.payrollEmpIdFilter.trim()) {
      const empIdFilter = this.payrollEmpIdFilter.toLowerCase().trim();
      filtered = filtered.filter((payroll: any) =>
        payroll.emp_id?.toLowerCase().includes(empIdFilter)
      );
    }

    if (this.payrollStatusFilter) {
      filtered = filtered.filter(
        (payroll: any) => payroll.status === this.payrollStatusFilter
      );
    }

    if (this.payrollMonthFilter) {
      filtered = filtered.filter((payroll: any) => {
        const date = payroll.latest_payslip_date
          ? new Date(payroll.latest_payslip_date)
          : null;
        const payrollMonth = date
          ? (date.getMonth() + 1).toString().padStart(2, '0')
          : null;
        return payrollMonth === this.payrollMonthFilter;
      });
    }

    // Apply year filter
    if (this.payrollYearFilter) {
      filtered = filtered.filter((payroll: any) => {
        const payrollYear = payroll.latest_payslip_date
          ? new Date(payroll.latest_payslip_date).getFullYear().toString()
          : payroll.year?.toString();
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
    this.filteredPayrollData = [...this.allPayrollData];
    this.payrollCurrentPage = 1;
    this.isPayrollDropdownOpen = false; // Add this line

    this.applyPayrollFilters();
  }

  // Pagination methods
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

  formatCurrencyForPDF(amount: any): string {
    if (!amount || amount === 0) return '0';
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return numAmount.toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  // Update the method that loads employee data
  loadEmployeeStatus(id: number): void {
    this.hrService.getAllWebUsers(id).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          // Only use HR data
          const hrData = response.data.hr?.data || [];

          this.webUsers = hrData;
          this.filteredWebUsers = [...hrData];
          this.hrUsers = [...hrData]; // For pagination
        }
      },
      error: (err) => {
        console.error('Error loading employee data:', err);
        this.errorMessage = 'Failed to load employee data';
      }
    });
  }


  editUser(user: any): void { }
  applyFilters(): void {
    let filtered = [...this.webUsers];
    if (this.empIdFilter) {
      const empIdLower = this.empIdFilter.toLowerCase().trim();
      filtered = filtered.filter((user: any) =>
        user.emp_id?.toLowerCase().includes(empIdLower)
      );
    }
    if (this.selectedEmployees.length > 0) {
      const selectedIds = new Set(this.selectedEmployees.map(e => e.web_user_id));
      filtered = filtered.filter((user: any) => selectedIds.has(user.web_user_id));
    }
    this.filteredWebUsers = filtered;
    this.onSearchChange();
    this.currentPage = 1;
  }

  onSearchChange(): void {
    const searchLower = this.searchTerm.toLowerCase();

    this.hrUsers = this.filteredWebUsers.filter((user: any) => {
      return (
        user.emp_name?.toLowerCase().includes(searchLower) ||
        user.emp_id?.toLowerCase().includes(searchLower) ||
        user.email?.toLowerCase().includes(searchLower) ||
        user.role?.toLowerCase().includes(searchLower)
      );
    });

    this.currentPage = 1;
  }

  clearFilters(): void {
    this.empIdFilter = '';
    this.nameFilter = '';
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.applyFilters();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.hrUsers = [...this.filteredWebUsers];
  }

  getAllAttendance(): void {
    const params: any = {};

    this.hrService.getAllEmployeeAttendance(params).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.allAttendanceData = res.hr_section?.data || [];
          this.filteredAttendanceData = [...this.allAttendanceData];
        }
      },
      error: (err) => {
        console.error('Error fetching attendance:', err);
        this.allAttendanceData = [];
        this.filteredAttendanceData = [];
      },
    });
  }



  applyAttendanceFilter(): void {
    let filtered = [...this.allAttendanceData];
    const startDate = this.filterStartDate ? new Date(this.filterStartDate) : null;
    const endDate = this.filterEndDate ? new Date(this.filterEndDate) : null;
    if (startDate) startDate.setHours(0, 0, 0, 0);
    if (endDate) endDate.setHours(0, 0, 0, 0);
    filtered = filtered.filter(att => {
      if (this.selectedAttendanceEmployees.length > 0) {
        const selectedNames = new Set(this.selectedAttendanceEmployees.map(e => e.emp_name));
        if (!selectedNames.has(att.name)) {
          return false;
        }
      }

      const attDate = new Date(att.date);
      attDate.setHours(0, 0, 0, 0);
      if (startDate && attDate < startDate) {
        return false;
      }
      if (endDate && attDate > endDate) {
        return false;
      }

      if (!startDate && !endDate) {
        if (this.filterMonth) {
          const attMonth = new Date(att.date).getMonth() + 1;
          if (attMonth.toString() !== this.filterMonth) {
            return false;
          }
        }
        if (this.filterYear) {
          const attYear = new Date(att.date).getFullYear();
          if (attYear.toString() !== this.filterYear) {
            return false;
          }
        }
      }
      return true;
    });

    this.filteredAttendanceData = filtered;
    this.currentPage = 1;
  }

  clearAttendanceFilters(): void {
    this.filterName = '';
    this.filterMonth = '';
    this.filterYear = '';
    this.selectedAttendanceEmployees = [];
    this.isAttendanceDropdownOpen = false;
    this.filterStartDate = '';
    this.filterEndDate = '';
    this.applyAttendanceFilter();
  }

  downloadAsExcel(event: Event): void {
    event.preventDefault();

    const data = this.filteredWebUsers.map((user: any, index: number) => ({
      'S.No': index + 1,
      'Employee ID': user.emp_id || '',
      Name: user.name || '',
      Email: user.email || '',
      Role: user.role || '',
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
    FileSaver.saveAs(
      blob,
      `employees_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  }

  downloadAsPDF(event: Event): void {
    event.preventDefault();

    const dataToExport = this.filteredWebUsers;

    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.error(this.hrMessages.no_employee_data_export || 'No employee data available to export.');
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Employee Details Report', 14, 15);

    const headers = [['S.No', 'Employee ID', 'Name', 'Email', 'Role']];
    const rows = dataToExport.map((user: any, index: number) => [
      index + 1,
      user.emp_id || '',
      user.emp_name || '',
      user.email || '',
      user.role || '',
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

    doc.save('Employee_Details_Report.pdf');
  }

  downloadAttendanceAsExcel(): void {
    const data = this.filteredAttendanceData.map((row: any, index: number) => ({
      'S.No': index + 1,
      Date: row.date || '',
      Name: row.name || '',
      'Emp ID': row.emp_id || '',
      Checkin: row.checkin || '',
      Checkout: row.checkout || '',
      'Worked Hours': row.worked_hours || '',
      'Break Time': row.break_time || '-',
      Status: row.status || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = {
      Sheets: { Attendance: worksheet },
      SheetNames: ['Attendance'],
    };
    const excelBuffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });
    const blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(
      blob,
      `Attendance_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  }

  downloadAttendanceAsPDF(): void {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Employee Attendance Report', 14, 15);

    const headers = [
      [
        'S.No',
        'Date',
        'Name',
        'Emp ID',
        'Checkin',
        'Checkout',
        'Worked Hours',
        'Break Time',
        'Status',
      ],
    ];
    const rows = this.filteredAttendanceData.map((row: any, index: number) => [
      index + 1,
      row.date,
      row.name,
      row.emp_id,
      row.checkin,
      row.checkout,
      row.worked_hours,
      row.break_time || '-',
      row.status,
    ]);

    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: {
        fillColor: [0, 70, 243],
        textColor: 255,
        halign: 'left',
      },
      bodyStyles: {
        fontSize: 10,
        halign: 'left',
      },
    });

    doc.save('Attendance_Report.pdf');
  }
  downloadAllEmployeesLateCSV(): void {
    // Use the correct variable name here
    if (this.filteredHrEmployeesLateData.length === 0) {
      this.toastr.error(this.hrMessages.no_data_export || 'No data available to export.');
      return;
    }

    // And also here
    const dataToExport = this.filteredHrEmployeesLateData.map((employee, index) => ({
      'S.No': index + 1,
      'Employee': employee.name || 'N/A',
      'Department': employee.department || 'N/A',
      'Late Days': this.getLateArrivalCount(employee),
      'Total Late Time': this.formatLateDuration(employee.total_late_minutes || 0),
      'Average Late Time': this.formatLateDuration(employee.average_late_minutes || 0),
      'Late %': `${(employee.late_arrival_percentage || 0).toFixed(1)}%`,
      'Trend': this.getEmployeeLatePercentageTrend(employee.late_arrival_percentage || 0),
    }));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook: XLSX.WorkBook = {
      Sheets: { 'Late Arrivals': worksheet },
      SheetNames: ['Late Arrivals'],
    };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

    const blob: Blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(blob, `Late_Arrivals_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadAllEmployeesLatePDF(): void {
    // Use the correct variable name here
    if (this.filteredHrEmployeesLateData.length === 0) {
      this.toastr.error(this.hrMessages.no_data_export || 'No data available to export.');
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('All Employees Late Arrivals Report', 14, 15);

    const headers = [[
      'S.No', 'Employee', 'Department', 'Late Days',
      'Total Late Time', 'Average Late Time', 'Late %', 'Trend'
    ]];

    // And also here
    const rows = this.filteredHrEmployeesLateData.map((employee, index) => [
      index + 1,
      employee.name || 'N/A',
      employee.department || 'N/A',
      this.getLateArrivalCount(employee),
      this.formatLateDuration(employee.total_late_minutes || 0),
      this.formatLateDuration(employee.average_late_minutes || 0),
      `${(employee.late_arrival_percentage || 0).toFixed(1)}%`,
      this.getEmployeeLatePercentageTrend(employee.late_arrival_percentage || 0),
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
      styles: {
        fontSize: 8,
        halign: 'left',
      },
      bodyStyles: {
        halign: 'left',
      },
    });

    doc.save(`Late_Arrivals_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  }
  downloadPayrollAsExcel(): void {
    if (this.filteredPayrollData.length === 0) {
      this.toastr.error(this.hrMessages.no_data_export || 'No data available to export.');
      return;
    }

    const earningComponents = new Set<string>();
    const deductionComponents = new Set<string>();

    this.filteredPayrollData.forEach((payroll: any) => {
      (payroll.salary_components?.earnings || []).forEach((e: any) => {
        earningComponents.add(e.salary_component || e.component || 'N/A');
      });
      (payroll.salary_components?.deductions || []).forEach((d: any) => {
        deductionComponents.add(d.salary_component || d.component || 'N/A');
      });
    });

    const data = this.filteredPayrollData.map((payroll: any, index: number) => {
      const row: any = {
        'S.No': index + 1,
        'Emp ID': payroll.emp_id || '',
        'Name': payroll.name || '',
        'Designation': payroll.designation || '',
        'Date of Joining': this.formatDate(payroll.date_of_joining),
        'Total CTC': this.formatCurrencyForPDF(payroll.total_ctc || 0),
        'Gross': this.formatCurrencyForPDF(payroll.monthly_salary || 0),
      };

      const earnings = payroll.salary_components?.earnings || [];
      const deductions = payroll.salary_components?.deductions || [];

      const earningMap = new Map<string, string>();
      earnings.forEach((e: any) =>
        earningMap.set(e.salary_component || e.component || 'N/A', this.formatCurrencyForPDF(e.amount))
      );
      earningComponents.forEach(comp => {
        row[`(E) ${comp}`] = earningMap.get(comp) || '0';
      });

      const deductionMap = new Map<string, string>();
      deductions.forEach((d: any) =>
        deductionMap.set(d.salary_component || d.component || 'N/A', this.formatCurrencyForPDF(d.amount))
      );
      deductionComponents.forEach(comp => {
        row[`(D) ${comp}`] = deductionMap.get(comp) || '0';
      });

      row['Status'] = payroll.status || 'N/A';
      return row;
    });

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = {
      Sheets: { Payroll: worksheet },
      SheetNames: ['Payroll'],
    };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob: Blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(blob, `Payroll_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadPayrollAsPDF(): void {
    if (this.filteredPayrollData.length === 0) {
      this.toastr.error(this.hrMessages.no_data_export || 'No data available to export.');
      return;
    }

    const earningComponents = new Set<string>();
    const deductionComponents = new Set<string>();

    this.filteredPayrollData.forEach((payroll: any) => {
      (payroll.salary_components?.earnings || []).forEach((e: any) => {
        earningComponents.add(e.salary_component || e.component || 'N/A');
      });
      (payroll.salary_components?.deductions || []).forEach((d: any) => {
        deductionComponents.add(d.salary_component || d.component || 'N/A');
      });
    });

    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Employee Payroll Summary Report', 14, 15);

    const earningCols = Array.from(earningComponents);
    const deductionCols = Array.from(deductionComponents);

    const headers = [
      [
        'S.No', 'Emp ID', 'Name', 'Designation', 'Joining Date', 'Total CTC', 'Gross',
        ...earningCols.map(c => `(E) ${c}`),
        ...deductionCols.map(c => `(D) ${c}`),
        'Status'
      ]
    ];

    const rows = this.filteredPayrollData.map((payroll: any, index: number) => {
      const row = [
        index + 1,
        payroll.emp_id || '',
        payroll.name || '',
        payroll.designation || '',
        this.formatDate(payroll.date_of_joining),
        this.formatCurrencyForPDF(payroll.total_ctc || 0),
        this.formatCurrencyForPDF(payroll.monthly_salary || 0),
      ];

      const earnings = payroll.salary_components?.earnings || [];
      const deductions = payroll.salary_components?.deductions || [];

      const earningMap = new Map<string, string>();
      earnings.forEach((e: any) =>
        earningMap.set(e.salary_component || e.component || 'N/A', this.formatCurrencyForPDF(e.amount))
      );
      earningCols.forEach(comp => {
        row.push(earningMap.get(comp) || '0');
      });

      const deductionMap = new Map<string, string>();
      deductions.forEach((d: any) =>
        deductionMap.set(d.salary_component || d.component || 'N/A', this.formatCurrencyForPDF(d.amount))
      );
      deductionCols.forEach(comp => {
        row.push(deductionMap.get(comp) || '0');
      });

      row.push(payroll.status || 'N/A');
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
      },
      styles: {
        fontSize: 7,
        halign: 'left',
      },
      bodyStyles: {
        halign: 'left',
      },
    });

    doc.save(`Payroll_Summary_${new Date().toISOString().split('T')[0]}.pdf`);
  }

  downloadRegulationsAsExcel(): void {
    if (this.filteredRegulations.length === 0) {
      this.toastr.error(this.hrMessages.regulation_no_data_export || 'No regulation data available to export.');
      return;
    }

    const data = this.filteredRegulations.map(
      (regulation: any, index: number) => {
        const baseData = {
          'S.No': index + 1,
          'Employee ID': regulation.emp_id || '',
          Name: regulation.emp_name || '',
          Date: regulation.regulation_date
            ? new Date(regulation.regulation_date).toLocaleDateString('en-IN')
            : '',
          'Regulation Status': regulation.regulation_status || '',
          Reason: regulation.reason || '',
        };
        if (regulation.module === 'attendance') {
          return {
            ...baseData,
            Checkin: regulation.checkin || '',
            Checkout: regulation.checkout || '',
          };
        } else if (regulation.module === 'leave') {
          return {
            ...baseData,
            'Leave Type': regulation.module || '',
            'From Date': regulation.from
              ? new Date(regulation.from).toLocaleDateString('en-IN')
              : '',
            'To Date': regulation.to
              ? new Date(regulation.to).toLocaleDateString('en-IN')
              : '',
            Days: regulation.days || '',
          };
        }
        return baseData;
      }
    );

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = {
      Sheets: { Regulations: worksheet },
      SheetNames: ['Regulations'],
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
      `regulations_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  }

  downloadRegulationsAsPDF(): void {
    if (this.filteredRegulations.length === 0) {
      this.toastr.error(this.hrMessages.regulation_no_data_export || 'No regulation data available to export.');
      return;
    }

    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Regulation Approval Report', 14, 15);

    let headers: string[][] = [];
    let rows: any[][] = [];

    if (this.selectedRegulationCategory === 'attendance') {
      headers = [
        [
          'S.No',
          'Employee ID',
          'Name',
          'Date',
          'Checkin',
          'Checkout',
          'Regulation Status',
          'Reason',
        ],
      ];
      rows = this.filteredRegulations.map((regulation: any, index: number) => [
        index + 1,
        regulation.emp_id || '',
        regulation.emp_name || '',
        regulation.regulation_date
          ? new Date(regulation.regulation_date).toLocaleDateString('en-IN')
          : '',
        regulation.checkin || '',
        regulation.checkout || '',
        regulation.regulation_status || '',
        regulation.reason || '',
      ]);
    } else if (this.selectedRegulationCategory === 'leave') {
      headers = [
        [
          'S.No',
          'Employee ID',
          'Name',
          'Leave Type',
          'From',
          'To',
          'Days',
          'Regulation Status',
          'Reason',
        ],
      ];
      rows = this.filteredRegulations.map((regulation: any, index: number) => [
        index + 1,
        regulation.emp_id || '',
        regulation.emp_name || '',
        regulation.module || '',
        regulation.from
          ? new Date(regulation.from).toLocaleDateString('en-IN')
          : '',
        regulation.to
          ? new Date(regulation.to).toLocaleDateString('en-IN')
          : '',
        regulation.days || '',
        regulation.regulation_status || '',
        regulation.reason || '',
      ]);
    } else {
      headers = [
        [
          'S.No',
          'Employee ID',
          'Name',
          'Date',
          'Type',
          'Regulation Status',
          'Reason',
        ],
      ];
      rows = this.filteredRegulations.map((regulation: any, index: number) => [
        index + 1,
        regulation.emp_id || '',
        regulation.emp_name || '',
        regulation.regulation_date
          ? new Date(regulation.regulation_date).toLocaleDateString('en-IN')
          : '',
        regulation.module || '',
        regulation.regulation_status || '',
        regulation.reason || '',
      ]);
    }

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
        fontSize: 8,
        halign: 'left',
      },
    });

    doc.save('Regulation_Approval_Report.pdf');
  }
  onSubmit(): void {
    if (this.eventForm.invalid) return;

    const payload: any = {
      admin_user_id: this.admin_userId,
      ...this.eventForm.value,
      action: this.isEditMode ? 'update' : 'create',
    };

    if (this.isEditMode && this.selectedEventId) {
      payload.id = this.selectedEventId;
    }

    this.adminUserService.saveEvent(payload).subscribe({
      next: () => {
        this.successMessage = this.isEditMode
          ? (this.hrMessages.event_update_success || 'Event updated successfully.')
          : (this.hrMessages.event_create_success || 'Event created successfully.');
        this.resetForm();
        setTimeout(() => (this.successMessage = null), 3000);
      },
      error: (err: HttpErrorResponse) => {
        console.error(
          'Error saving event:',
          err?.error?.message || err.message
        );
      },
    });
  }


  resetForm(): void {
    this.eventForm.reset();
    this.selectedEventId = null;
    this.isEditMode = false;
  }

  getRandomColor(): string {
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
      color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
  }

  openEmployeePopup(): void {
    this.showEmployeePopup = true;
    this.searchTerm = '';
    this.empIdFilter = '';
    this.nameFilter = '';
    this.filteredWebUsers = [...this.webUsers];
    this.currentPage = 1;
    this.loadEmployeeStatus(this.userId);
  }

  closeEmployeePopup(): void {
    this.showEmployeePopup = false;
    this.isEmployeeDropdownOpen = false;
    this.searchTerm = '';
    this.empIdFilter = '';
    this.nameFilter = '';
    this.currentPage = 1;
    this.selectedEmployees = [];
  }


  openPermissionPopup(): void {
    this.showPermissionPopup = true;
    this.filteredPermission = [...this.permission];
  }

  closePermissionPopup(): void {
    this.showPermissionPopup = false;
    this.clearPermissionFilters();
  }

  applyPermissionFilters(): void {
    const searchLower = this.permissionEmployeeSearchText.toLowerCase().trim();

    let filtered = [...this.permission];

    if (this.selectedPermissionEmployees.length > 0) {
      const selectedNames = new Set(this.selectedPermissionEmployees.map(e => e.name));
      filtered = filtered.filter(p => selectedNames.has(p.emp_name));
    }

    if (searchLower) {
      filtered = filtered.filter((p: any) =>
        p.emp_name?.toLowerCase().includes(searchLower) ||
        p.emp_id?.toLowerCase().includes(searchLower) ||
        p.department?.toLowerCase().includes(searchLower)
      );
    }

    this.filteredPermission = filtered;
    this.currentPage = 1;
  }

  clearPermissionFilters(): void {
    this.permissionSearchTerm = '';
    this.selectedPermissionEmployees = [];
    this.isPermissionDropdownOpen = false;
    this.applyPermissionFilters();
  }

  togglePermissionDropdown(): void {
    this.isPermissionDropdownOpen = !this.isPermissionDropdownOpen;
  }

  filterPermissionEmployeesForDropdown(): void {
    const search = this.permissionEmployeeSearchText.toLowerCase();
    this.filteredPermissionEmployeesForDropdown = this.uniquePermissionEmployeeNames.filter(emp =>
      emp.name.toLowerCase().includes(search)
    );
  }

  isPermissionEmployeeSelected(employee: any): boolean {
    return this.selectedPermissionEmployees.some(e => e.name === employee.name);
  }

  onPermissionEmployeeSelectionChange(employee: any, event: any): void {
    if (event.target.checked) {
      this.selectedPermissionEmployees.push(employee);
    } else {
      this.selectedPermissionEmployees = this.selectedPermissionEmployees.filter(e => e.name !== employee.name);
    }
    this.applyPermissionFilters();
  }

  getUniquePermissionNames(permissions: any[]): any[] {
    const uniqueNames = new Set<string>();
    const employees: any[] = [];
    permissions?.forEach(p => {
      if (p.emp_name && !uniqueNames.has(p.emp_name)) {
        uniqueNames.add(p.emp_name);
        employees.push({ name: p.emp_name });
      }
    });
    return employees.sort((a, b) => a.name.localeCompare(b.name));
  }

  fetchAllAudits(): void {
    this.isLoadingAudits = true;
    this.auditError = '';
    this.hrService.getAllAudits().subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.allAudits = response.data || [];
          this.filteredAudits = [...this.allAudits];
        } else {
          this.auditError = response.message || this.hrMessages.audit_fetch_error || 'Failed to load audit data.';
          this.allAudits = [];
          this.filteredAudits = [];
        }
        this.isLoadingAudits = false;
      },
      error: (err: HttpErrorResponse) => {
        this.auditError =
          err.error?.message ||
          this.hrMessages.audit_fetch_error ||
          'An error occurred while fetching audit records.';
        this.allAudits = [];
        this.isLoadingAudits = false;
        console.error('Error fetching audits:', err);
      },
    });
  }

  openAuditPopup(): void {
    this.showAuditPopup = true;
    this.selectedAuditEmployees = [];
    this.auditEmployeeSearchText = '';
    this.filteredAuditEmployeesForDropdown = [...this.uniqueAuditEmployeeNames];
    this.applyAuditFilters();
  }

  toggleAuditDropdown(): void {
    this.isAuditDropdownOpen = !this.isAuditDropdownOpen;
  }

  filterAuditEmployeesForDropdown(): void {
    if (!this.auditEmployeeSearchText) {
      this.filteredAuditEmployeesForDropdown = [...this.uniqueAuditEmployeeNames];
      return;
    }
    const searchLower = this.auditEmployeeSearchText.toLowerCase();
    this.filteredAuditEmployeesForDropdown = this.uniqueAuditEmployeeNames.filter(
      (emp: any) =>
        emp.emp_name?.toLowerCase().includes(searchLower) ||
        emp.emp_id?.toLowerCase().includes(searchLower)
    );
  }

  isAuditEmployeeSelected(employee: any): boolean {
    return this.selectedAuditEmployees.some(
      (emp) => emp.web_user_id === employee.web_user_id
    );
  }

  onAuditEmployeeSelectionChange(employee: any, event: any): void {
    if (event.target.checked) {
      if (!this.isAuditEmployeeSelected(employee)) {
        this.selectedAuditEmployees.push(employee);
      }
    } else {
      this.selectedAuditEmployees = this.selectedAuditEmployees.filter(
        (emp) => emp.web_user_id !== employee.web_user_id
      );
    }
    this.applyAuditFilters();
  }

  applyAuditFilters(): void {
    if (this.selectedAuditEmployees.length === 0) {
      this.filteredAudits = [...this.allAudits];
    } else {
      const selectedIds = this.selectedAuditEmployees.map((emp) => emp.web_user_id);
      this.filteredAudits = this.allAudits.filter((audit: any) =>
        selectedIds.includes(audit.employee?.web_user_id)
      );
    }
    this.auditCurrentPage = 1;
  }

  clearAuditFilters(): void {
    this.selectedAuditEmployees = [];
    this.auditEmployeeSearchText = '';
    this.filteredAuditEmployeesForDropdown = [...this.uniqueAuditEmployeeNames];
    this.applyAuditFilters();
  }

  closeAuditPopup(): void {
    this.showAuditPopup = false;
    this.allAudits = [];
    this.auditCurrentPage = 1;
  }

  openAuditDetails(audit: any): void {
    this.selectedAudit = audit;
    this.showAuditDetailsPopup = true;
    this.activeAuditTab = 'employee';
  }

  closeAuditDetailsPopup(): void {
    this.showAuditDetailsPopup = false;
    this.selectedAudit = null;
  }

  downloadAuditAsPDF(): void {
    if (!this.selectedAudit) {
      console.error('No audit selected for download.');
      return;
    }

    const doc = new jsPDF();
    const employee = this.selectedAudit.employee;
    const manager = this.selectedAudit.manager;
    const management = this.selectedAudit.management;
    let finalY = 20;
    const createSection = (title: string, data: any[][]) => {
      if (finalY > 250) {
        doc.addPage();
        finalY = 20;
      }

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(title, 14, finalY);
      finalY += 8;

      autoTable(doc, {
        body: data,
        startY: finalY,
        theme: 'plain',
        columnStyles: {
          0: { fontStyle: 'bold', cellWidth: 70, textColor: '#333' },
          1: { cellWidth: 'auto', textColor: '#555' },
        },
        styles: {
          fontSize: 10,
          cellPadding: 2,
          overflow: 'linebreak',
        },
        didDrawPage: (data) => {
          finalY = data.cursor?.y || 20;
        },
      });
      const autoTableInstance = (doc as any).lastAutoTable;
      finalY = autoTableInstance.finalY + 10;
    };

    doc.setFontSize(18);
    doc.setTextColor('#333');
    doc.text('Performance Audit Report', 105, finalY, { align: 'center' });
    finalY += 10;
    doc.setFontSize(12);
    doc.setTextColor('#666');
    doc.text(`Employee: ${employee.emp_name}`, 14, finalY);
    doc.text(`Employee ID: ${employee.emp_id}`, 196, finalY, {
      align: 'right',
    });
    finalY += 6;
    doc.setDrawColor('#ddd');
    doc.line(14, finalY, 196, finalY);
    finalY += 10;
    const employeeData = [
      ['Key Tasks Completed', employee.key_tasks_completed || 'N/A'],
      ['Challenges Faced', employee.challenges_faced || 'N/A'],
      ['Proud Contribution', employee.proud_contribution || 'N/A'],
      ['Training/Support Needed', employee.training_support_needed || 'N/A'],
      [
        'Technical Knowledge Rating',
        `${employee.rating_technical_knowledge || 'N/A'}/5`,
      ],
      ['Teamwork Rating', `${employee.rating_teamwork || 'N/A'}/5`],
      ['Communication Rating', `${employee.rating_communication || 'N/A'}/5`],
      ['Punctuality Rating', `${employee.rating_punctuality || 'N/A'}/5`],
      ['Requested Training', employee.training || 'N/A'],
      ['Hike Expectation', employee.hike || 'N/A'],
      ['Growth Path Expectation', employee.growth_path || 'N/A'],
    ];
    createSection('Employee Self-Appraisal', employeeData);
    const managerData = [
      ['Daily Call Attendance', manager.daily_call_attendance ? 'Yes' : 'No'],
      ['Leads Generated', manager.leads_generated || 'N/A'],
      ['Targets Assigned', manager.targets_assigned || 'N/A'],
      ['Targets Achieved', manager.targets_achieved || 'N/A'],
      ['Conversion Ratio', manager.conversion_ratio || 'N/A'],
      ['Revenue Contribution', manager.revenue_contribution || 'N/A'],
      ['Deadline Consistency', manager.deadline_consistency ? 'Yes' : 'No'],
      [
        'Discipline & Accountability',
        manager.discipline_accountability || 'N/A',
      ],
      [
        'Proactiveness & Ownership Rating',
        `${manager.rating_proactiveness_ownership || 'N/A'}/5`,
      ],
      [
        'Tasks Completed on Time',
        manager.tasks_completed_on_time ? 'Yes' : 'No',
      ],
      ['Code Quality / Bugs Fixed', manager.code_quality_bugs_fixed || 'N/A'],
      ['Contribution to Roadmap', manager.contribution_to_roadmap || 'N/A'],
      ['Innovation Ideas', manager.innovation_ideas || 'N/A'],
      [
        'Collaboration with Teams',
        manager.collaboration_with_teams ? 'Yes' : 'No',
      ],
      [
        'Technical Competency Rating',
        `${manager.rating_technical_competency || 'N/A'}/5`,
      ],
      ['Employee Strengths', manager.employee_strengths || 'N/A'],
      ['Areas of Improvement', manager.areas_of_improvement || 'N/A'],
      ['Probation Recommendation', manager.recommendation_probation || 'N/A'],
      ['Eligible for Hike', manager.is_eligible_for_hike ? 'Yes' : 'No'],
      ['Hike Suggestion', `${manager.hike_percentage_suggestion || '0'}%`],
      [
        'Manager Approval',
        manager.manager_approve ? 'Approved' : 'Not Approved',
      ],
    ];
    createSection("Manager's Evaluation", managerData);
    if (management) {
      const managementData = [
        [
          'Manager Evaluation Validation',
          management.manager_evaluation_validation || 'N/A',
        ],
        ['Cross Team Comparison', management.cross_team_comparison || 'N/A'],
        ['PCA Audit Score', management.pca_audit_score || 'N/A'],
        ['Hike Decision', management.hike_decision || 'N/A'],
        ['Final Hike %', `${management.final_hike_percentage || '0'}%`],
        ['Probation Decision', management.probation_decision || 'N/A'],
        [
          'Future Role/Growth Plan',
          management.future_role_growth_plan || 'N/A',
        ],
        ['Management Review', management.management_review || 'N/A'],
        ['Final Remarks', management.final_remarks || 'N/A'],
      ];
      createSection('Management Review', managementData);
    }
    const fileName = `Audit_Report_${employee.emp_name.replace(/ /g, '_')}_${employee.emp_id
      }.pdf`;
    doc.save(fileName);
  }

  downloadAuditListAsExcel(): void {
    if (this.filteredAudits.length === 0) {
      this.toastr.error('No audit data available to export.');
      return;
    }

    const data = this.filteredAudits.map((audit: any, index: number) => ({
      'S.No': index + 1,
      'Employee ID': audit.employee?.emp_id || '',
      'Name': audit.employee?.emp_name || '',
    }));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = {
      Sheets: { 'Audit List': worksheet },
      SheetNames: ['Audit List'],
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
      `Audit_List_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  }

  downloadAuditListAsPDF(): void {
    if (this.filteredAudits.length === 0) {
      this.toastr.error('No audit data available to export.');
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Completed Audit List Report', 14, 15);

    const headers = [['S.No', 'Employee ID', 'Name']];
    const rows = this.filteredAudits.map((audit: any, index: number) => [
      index + 1,
      audit.employee?.emp_id || '',
      audit.employee?.emp_name || '',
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

    doc.save(`Audit_List_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  }

  openEventPopup(): void {
    this.showEventPopup = true;
  }

  closeEventPopup(): void {
    this.showEventPopup = false;
  }

  openEnquiryPopup(): void {
    this.showEnquiryPopup = true;
  }

  closeEnquiryPopup(): void {
    this.showEnquiryPopup = false;
  }

  openAttendanceModal(): void {
    this.showAttendanceModal = true;
    this.getAllAttendance();
    this.selectedAttendanceEmployees = [];
    this.isAttendanceDropdownOpen = false;
  }

  closeAttendanceModal(): void {
    this.showAttendanceModal = false;
    this.selectedAttendanceEmployees = [];
    this.isAttendanceDropdownOpen = false;
  }
  openPayrollPopup(): void {
    this.showPayrollPopup = true;
    this.selectedPayrollEmployees = [];
    this.isPayrollDropdownOpen = false;
    this.loadAllPayrollData();
  }

  closePayrollPopup(): void {
    this.showPayrollPopup = false;
    // Also reset state on close
    this.selectedPayrollEmployees = [];
    this.isPayrollDropdownOpen = false;
    this.clearPayrollFilters();
  }

  openLateArrivalModal(): void {
    this.modalservice.open(this.lateArrivalModal, { size: 'xl' });
    this.fetchAllEmployeesLateData();
  }

  openRegulationPopup(): void {
    this.showRegulationPopup = true;
    this.selectedRegulationCategory = 'attendance';
    this.selectedRegulationTab = 'pending';
    this.fetchRegulations();
  }

  closeRegulationPopup(): void {
    this.showRegulationPopup = false;
    this.regulationSearchTerm = '';
    this.selectedRegulationCategory = 'attendance';
    this.selectedRegulationTab = 'pending';
    this.filteredRegulations = [];
    this.regulations = [];
  }


  fetchRegulations(): void {
    if (this.userId) {
      this.hrService.getRegulations(this.userId).subscribe({
        next: (response) => {
          this.regulationsHR = response.hr_section?.data || [];
          this.regulations = [...this.regulationsHR];
          this.hrRegulationCount = response.hr_section?.total_count || 0;
          this.regulationsManager = response.manager_section?.data || [];
          this.managerRegulationCount = response.manager_section?.total_count || 0;
          this.uniqueRegulationEmployeeNames = this.getUniqueRegulationNames(this.regulationsHR);
          this.applyRegulationFilters();
        },
        error: (error) => {
          console.error('Error fetching regulations:', error);
          this.regulationsHR = [];
          this.filteredRegulationsHR = [];
          this.regulations = [];
          this.updateRegulationStats();
        },
      });
    } else {
      console.warn('User ID not available to fetch regulations.');
    }
  }

  updateRegulationStats(): void {
    const attendanceRegulations = this.regulations.filter(
      (r) => r.type === 'attendance'
    );
    const leaveRegulations = this.regulations.filter(
      (r) => r.type === 'leave'
    );

    this.regulationStats = {
      pendingCount: this.regulations.filter(
        (r) => r.regulation_status === 'Pending'
      ).length,
      approvedCount: this.regulations.filter(
        (r) => r.regulation_status === 'Approved'
      ).length,
      rejectedCount: this.regulations.filter(
        (r) => r.regulation_status === 'Rejected'
      ).length,
      totalCount: this.regulations.length,

      attendancePending: attendanceRegulations.filter(
        (r) => r.regulation_status === 'Pending'
      ).length,
      attendanceApproved: attendanceRegulations.filter(
        (r) => r.regulation_status === 'Approved'
      ).length,
      attendanceRejected: attendanceRegulations.filter(
        (r) => r.regulation_status === 'Rejected'
      ).length,
      attendanceTotal: attendanceRegulations.length,

      leavePending: leaveRegulations.filter(
        (r) => r.regulation_status === 'Pending'
      ).length,
      leaveApproved: leaveRegulations.filter(
        (r) => r.regulation_status === 'Approved'
      ).length,
      leaveRejected: leaveRegulations.filter(
        (r) => r.regulation_status === 'Rejected'
      ).length,
      leaveTotal: leaveRegulations.length,
    };
  }

  selectRegulationCategory(category: 'attendance' | 'leave'): void {
    this.selectedRegulationCategory = category;
    this.regulationSearchTerm = '';
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
    this.applyRegulationFilters();
  }

  selectRegulationTab(tab: 'pending' | 'approved' | 'rejected'): void {
    this.selectedRegulationTab = tab;
    this.regulationSearchTerm = '';
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
    this.applyRegulationFilters();
  }

  applyRegulationFilters(): void {
    const filterFn = (regulation: any) => {
      const categoryMatch = regulation.type === this.selectedRegulationCategory;
      let statusMatch = true;
      if (this.selectedRegulationTab === 'pending') {
        statusMatch = regulation.regulation_status === 'Pending';
      } else if (this.selectedRegulationTab === 'approved') {
        statusMatch = regulation.regulation_status === 'Approved';
      } else if (this.selectedRegulationTab === 'rejected') {
        statusMatch = regulation.regulation_status === 'Rejected';
      }

      let employeeMatch = true;
      if (this.selectedRegulationEmployees.length > 0) {
        const selectedNames = new Set(this.selectedRegulationEmployees.map(e => e.name));
        employeeMatch = selectedNames.has(regulation.emp_name);
      }

      return categoryMatch && statusMatch && employeeMatch;
    };

    this.filteredRegulationsHR = this.regulationsHR.filter(filterFn);
    this.filteredRegulationsManager = this.regulationsManager.filter(filterFn);

    // For general usage
    this.regulations = [...this.regulationsHR];
    this.filteredRegulations = [...this.filteredRegulationsHR];

    this.updateRegulationStats();
    this.currentPage = 1;
  }


  updateRegulation(
    regulationId: number,
    module: 'attendance' | 'leave',
    status: 'Approved' | 'Rejected'
  ): void {
    this.hrService
      .updateRegulationStatus(regulationId, status, module, this.access, '')
      .subscribe({
        next: (response) => {
          this.toastr.success(response.message || this.hrMessages.regulation_update_success);
          this.fetchRegulations();
        },
        error: (error) => {
          console.error(`Error ${status.toLowerCase()} regulation:`, error);
          this.toastr.error(this.hrMessages.regulation_update_error || `Error ${status.toLowerCase()} regulation. Please try again.`);
        },
      });
  }

  updateStatus(leaveRequestId: number, status: 'Approved' | 'Rejected'): void {
    const payload = {
      leave_request_id: leaveRequestId,
      access: 'HR',
      status: status,
      comment: '',
    };

    this.leaveService.updateLeaveStatus(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.toastr.success(res.message || this.hrMessages.leave_update_success);
          this.loadLeaveStatus();
        }
      },
      error: (err) => {
        console.error('Error updating leave status:', err);
        this.toastr.error(this.hrMessages.leave_update_error || 'Failed to update leave status.');
      },
    });
  }
  getRegulationTableColspan(): number {
    let baseColumns = 7;
    if (this.selectedRegulationTab === 'pending') {
      baseColumns += 1;
    }

    if (this.selectedRegulationCategory === 'attendance') {
      baseColumns += 3;
    } else if (this.selectedRegulationCategory === 'leave') {
      baseColumns += 4;
    }
    return baseColumns;
  }

  downloadPermissionAsExcel(): void {
    if (this.filteredPermission.length === 0) {
      this.toastr.error('No permission data available to export.');
      return;
    }

    const data = this.filteredPermission.map((permission, index) => ({
      'S.No': index + 1,
      'Date': permission.date ? new Date(permission.date).toLocaleDateString('en-IN') : '',
      'Emp ID': permission.emp_id || '',
      'Name': permission.emp_name || '',
      'Designation': permission.department || '',
      'Type': permission.type || '',
      'From': permission.from ? new Date(permission.from).toLocaleDateString('en-IN') : '',
      'To': permission.to ? new Date(permission.to).toLocaleDateString('en-IN') : '',
      'Reason': permission.reason || '',
      'Day': permission.days || '',
      'Regulation': permission.regulation_date ? new Date(permission.regulation_date).toLocaleDateString('en-IN') : '',
      'Status': permission.status || ''
    }));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = {
      Sheets: { Permissions: worksheet },
      SheetNames: ['Permissions'],
    };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob: Blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(blob, `Permissions_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadPermissionAsPDF(): void {
    if (this.filteredPermission.length === 0) {
      this.toastr.error('No permission data available to export.');
      return;
    }

    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Permission Requests Report', 14, 15);

    const headers = [[
      'S.No', 'Date', 'Emp ID', 'Name', 'Designation', 'Type', 'From', 'To', 'Reason', 'Day', 'Regulation', 'Status'
    ]];

    const rows = this.filteredPermission.map((permission, index) => [
      index + 1,
      permission.date ? new Date(permission.date).toLocaleDateString('en-IN') : '',
      permission.emp_id || '',
      permission.emp_name || '',
      permission.department || '',
      permission.type || '',
      permission.from ? new Date(permission.from).toLocaleDateString('en-IN') : '',
      permission.to ? new Date(permission.to).toLocaleDateString('en-IN') : '',
      permission.reason || '',
      permission.days || '',
      permission.regulation_date ? new Date(permission.regulation_date).toLocaleDateString('en-IN') : '',
      permission.status || ''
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
      styles: {
        fontSize: 8,
        halign: 'left',
      },
      bodyStyles: {
        halign: 'left',
      },
    });

    doc.save(`Permissions_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  }



  toggleEmployeeDropdown(): void {
    this.isEmployeeDropdownOpen = !this.isEmployeeDropdownOpen;
    if (this.isEmployeeDropdownOpen) {
      this.employeeSearchText = '';
      this.filterEmployeesForDropdown();
    }
  }
  filterEmployeesForDropdown(): void {
    const searchText = this.employeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredEmployeesForDropdown = [...this.webUsers];
      return;
    }
    this.filteredEmployeesForDropdown = this.webUsers.filter((emp: any) =>
      emp.emp_name.toLowerCase().includes(searchText) ||
      emp.emp_id.toLowerCase().includes(searchText)
    );
  }

  isEmployeeSelected(employee: any): boolean {
    return this.selectedEmployees.some(e => e.web_user_id === employee.web_user_id);
  }

  onEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedEmployees.push(employee);
    } else {
      this.selectedEmployees = this.selectedEmployees.filter(
        e => e.web_user_id !== employee.web_user_id
      );
    }
    this.applyFilters();
  }

  toggleAttendanceEmployeeDropdown(): void {
    this.isAttendanceDropdownOpen = !this.isAttendanceDropdownOpen;
    if (this.isAttendanceDropdownOpen) {
      this.attendanceEmployeeSearchText = '';
      this.filteredAttendanceEmployeesForDropdown = [...this.webUsers];
    }
  }

  filterAttendanceEmployeesForDropdown(): void {
    const searchText = this.attendanceEmployeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredAttendanceEmployeesForDropdown = [...this.webUsers];
      return;
    }
    this.filteredAttendanceEmployeesForDropdown = this.webUsers.filter((emp: any) =>
      emp.emp_name.toLowerCase().includes(searchText)
    );
  }

  isAttendanceEmployeeSelected(employee: any): boolean {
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

    this.applyAttendanceFilter();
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


  selectLeaveCategory(category: 'approved' | 'rejected' | 'pending'): void {
    this.selectedCategory = category;
    this.isLeaveDropdownOpen = false;

    let sourceList: any[] = [];
    if (category === 'approved') {
      sourceList = this.leaveReportApprovedHR;
    } else if (category === 'rejected') {
      sourceList = this.leaveReportRejectedHR;
    } else if (category === 'pending') {
      sourceList = this.leaveReportPendingHR;
    }
    this.uniqueLeaveEmployeeNames = this.getUniqueLeaveNames(sourceList);
    this.filterLeaves(category);
  }

  private getUniqueLeaveNames(leaveList: any[]): any[] {
    if (!leaveList || leaveList.length === 0) return [];
    const names = new Set<string>();
    leaveList.forEach(leave => names.add(leave.name));
    return Array.from(names).map(name => ({ name: name }));
  }


  toggleLeaveEmployeeDropdown(): void {
    this.isLeaveDropdownOpen = !this.isLeaveDropdownOpen;
    if (this.isLeaveDropdownOpen) {
      this.leaveEmployeeSearchText = '';
      this.filteredLeaveEmployeesForDropdown = [...this.uniqueLeaveEmployeeNames];
    }
  }


  filterLeaveEmployeesForDropdown(): void {
    const searchText = this.leaveEmployeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredLeaveEmployeesForDropdown = [...this.uniqueLeaveEmployeeNames];
      return;
    }
    this.filteredLeaveEmployeesForDropdown = this.uniqueLeaveEmployeeNames.filter((emp: any) =>
      emp.name.toLowerCase().includes(searchText)
    );
  }

  isLeaveEmployeeSelected(employee: any): boolean {
    return this.selectedLeaveEmployees.some(e => e.name === employee.name);
  }

  onLeaveEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedLeaveEmployees.push(employee);
    } else {
      this.selectedLeaveEmployees = this.selectedLeaveEmployees.filter(
        e => e.name !== employee.name
      );
    }
    this.filterLeaves(this.selectedCategory);
  }


  filterLeaves(category: string): void {
    const selectedNames = new Set(this.selectedLeaveEmployees.map(e => e.name));

    const applyFilter = (sourceList: any[]) => {
      if (selectedNames.size === 0) {
        return [...sourceList];
      }
      return sourceList.filter(item => selectedNames.has(item.name));
    };

    if (category === 'approved') {
      this.filteredApprovedHR = applyFilter(this.leaveReportApprovedHR);
    } else if (category === 'rejected') {
      this.filteredRejectedHR = applyFilter(this.leaveReportRejectedHR);
    } else if (category === 'pending') {
      this.filteredPendingHR = applyFilter(this.leaveReportPendingHR);
    }
  }

  clearLeaveFilter(): void {
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
    this.filterLeaves(this.selectedCategory);
  }

  openLeavePopup(): void {
    this.showLeavePopup = true;
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
    this.loadLeaveStatus();
    this.selectLeaveCategory('pending');
  }

  closeLeavePopup(): void {
    this.showLeavePopup = false;
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
  }

  loadLeaveStatus(): void {
    this.hrService.getAllLeavesByStatus('approved').subscribe({
      next: (res) => {
        this.leaveReportApprovedHR = res.hr_section?.data || [];
        if (this.selectedCategory === 'approved') {
          this.selectLeaveCategory('approved');
        }
      },
      error: (err) => console.error('Approved leaves error:', err),
    });

    this.hrService.getAllLeavesByStatus('rejected').subscribe({
      next: (res) => {
        this.leaveReportRejectedHR = res.hr_section?.data || [];
        if (this.selectedCategory === 'rejected') {
          this.selectLeaveCategory('rejected');
        }
      },
      error: (err) => console.error('Rejected leaves error:', err),
    });

    this.hrService.getAllLeavesByStatus('pending').subscribe({
      next: (res) => {
        this.leaveReportPendingHR = res.hr_section?.data || [];
        if (this.selectedCategory === 'pending') {
          this.selectLeaveCategory('pending');
        }
      },
      error: (err) => console.error('Pending leaves error:', err),
    });
  }

  private getUniqueRegulationNames(regulationList: any[]): any[] {
    if (!regulationList || regulationList.length === 0) return [];
    const names = new Set<string>();
    regulationList.forEach(reg => names.add(reg.emp_name));
    return Array.from(names).map(name => ({ name: name }));
  }

  toggleRegulationDropdown(): void {
    this.isRegulationDropdownOpen = !this.isRegulationDropdownOpen;
    if (this.isRegulationDropdownOpen) {
      this.regulationEmployeeSearchText = '';
      this.filteredRegulationEmployeesForDropdown = [...this.uniqueRegulationEmployeeNames];
    }
  }

  filterRegulationEmployeesForDropdown(): void {
    const searchText = this.regulationEmployeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredRegulationEmployeesForDropdown = [...this.uniqueRegulationEmployeeNames];
      return;
    }
    this.filteredRegulationEmployeesForDropdown = this.uniqueRegulationEmployeeNames.filter((emp: any) =>
      emp.name.toLowerCase().includes(searchText)
    );
  }

  isRegulationEmployeeSelected(employee: any): boolean {
    return this.selectedRegulationEmployees.some(e => e.name === employee.name);
  }

  onRegulationEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedRegulationEmployees.push(employee);
    } else {
      this.selectedRegulationEmployees = this.selectedRegulationEmployees.filter(
        e => e.name !== employee.name
      );
    }
    this.applyRegulationFilters();
  }

  clearRegulationFilters(): void {
    this.regulationSearchTerm = '';
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
    this.applyRegulationFilters();
  }
}


