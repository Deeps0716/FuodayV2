import { Component, OnInit, Inject, PLATFORM_ID, ViewChild, } from '@angular/core';
import { ManagerService } from '../servicesFiles/manager.service';
import { FeedassignService } from '../servicesFiles/feedassign.service';
import { isPlatformBrowser } from '@angular/common';
import * as XLSX from 'xlsx';
import * as FileSaver from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { LeaveService } from '../servicesFiles/leave.service';
import { AttendanceService } from '../servicesFiles/attendance.service';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { ProjectService } from '../servicesFiles/project.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../servicesFiles/auth.service';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

interface ManagerProjectItem {
  project_id: number;
  project_name: string;
  project_manager_name: string;
  start_date: string;
  deadline: string;
  status?: string;
}


@Component({
  selector: 'app-manager',
  standalone: false,
  templateUrl: './manager.component.html',
  styleUrl: './manager.component.scss',
})
export class ManagerComponent implements OnInit {

  // Properties for Department Grouping (Project Popup)
  departmentGroups: any = {};
  selectedDepartment: string = '';
  filteredTeamMembersByDepartment: any[] = [];
  selectedDepartmentTLName: string = 'N/A'; // Holds the name of the found TL

  activeProjectTab: 'create' | 'overview' = 'create';

  // Store project list from manager side
  managerProjects: any[] = [];
  managerGroupedProjects: any[] = [];
  teamLeadName: string = '';
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  stats: any = {
    totalEmployees: 0,
    totalAttendance: 0,
    totalLateArrival: 0,
    totalLeaveRequests: 0,
    totalProjects: 0,
    totalEmployeesPercentage: 0,
    permissionChangePercentage: 0,
    totalLeaveRequestsPercentage: 0,
    totalAttendanceDisplay: '0/0',
  };
  userName!: string;
  profilePhoto!: string | null;
  designation: string = '';
  empId: string = '';
  backgroundStyle: string = '';
  styleName: string = '';
  userRole: string = '';
  admin_userId!: number;
  teamTasks: any = {
    Pending: [],
    'In Progress': [],
    Completed: []
  };
  teamTaskCounts: any = {
    Pending: 0,
    'In Progress': 0,
    Completed: 0,
    Total: 0
  };
  activeTaskTab: string = 'Pending';
  showManagerTeamTasksPopup: boolean = false;
  taskYearFilter: string = '';
  taskMonthFilter: string = '';
  taskDateFilter: string = '';
  filteredTeamTasks: any[] = [];

  private isBrowser: boolean = false;
  userId!: number;
  managerTabTasks: any[] = [];
  filteredManagerTab: any[] = [];
  managerTabTotalCount: number = 0;
  // Store the ID of the task selected for an update
  selectedTaskId: number | null = null;

  filteredAssignedToMe: any[] = [];
  filteredAssignedByMe: any[] = [];

  assignedToMeSearch: string = '';
  assignedToMeDate: string = '';
  assignedByMeSearch: string = '';
  assignedByMeDate: string = '';


  filteredManagerFeedTasks: any[] = [];

  showManagerFeedPopup: boolean = false;
  managerFeedSearchTerm: string = '';

  assignedToMe: any[] = [];
  assignedByMe: any[] = [];
  // User Data
  hrUsers: any[] = [];
  managerUsers: any[] = [];
  filteredManagerUsers: any[] = [];
  webUsers: any[] = [];

  // Attendance Data
  hrAttendance: any[] = [];
  managerAttendance: any[] = [];
  filteredManagerAttendance: any[] = [];
  allAttendanceData: any[] = [];

  // Pop-up visibility
  showAttendanceModal: boolean = false;
  showLeavePopup: boolean = false;
  showEmployeePopup = false;
  showRegulationPopup = false;

  // Leave Data
  selectedCategory: 'approved' | 'rejected' | 'pending' = 'pending';
  leaveReportApprovedManager: any[] = [];
  filteredApprovedManager: any[] = [];
  leaveReportRejectedManager: any[] = [];
  filteredRejectedManager: any[] = [];
  leaveReportPendingManager: any[] = [];
  leaveReportPendingCount: any[] = [];
  filteredPendingManager: any[] = [];

  // Leave filter terms
  approvedSearch: string = '';
  rejectedSearch: string = '';
  pendingSearch: string = '';

  @ViewChild('lateArrivalModal') lateArrivalModal: any;

  // Properties for Late Arrivals modal
  managerEmployeesLateData: any[] = [];
  filteredManagerEmployeesLateData: any[] = [];
  isLoadingAllEmployees: boolean = false;
  allEmployeesError: string = '';
  lateArrivalsFilterBy: string = 'name';
  lateArrivalsSearchTerm: string = '';
  lateArrivalsCurrentPage: number = 1;

  // Regulation Data
  regulationsManager: any[] = [];
  filteredRegulationsManager: any[] = [];
  managerRegulationCount: number = 0;
  selectedRegulationCategory: string = 'attendance';
  selectedRegulationTab: string = 'pending';
  regulationSearchTerm: string = '';

  // Other properties
  access: 'HR' | 'Manager' = 'Manager';
  errorMessage: string = '';
  currentPage = 1;
  itemsPerPage = 5;

  // Generic Filter properties
  searchTerm: string = '';
  empIdFilter: string = '';
  nameFilter: string = '';
  filterName: string = '';
  filterMonth: string = '';
  filterYear: string = '';


  managerFeedTasks: any[] = [];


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

  regulationStats: any = {
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalCount: 0,
    attendancePending: 0,
    attendanceApproved: 0,
    attendanceRejected: 0,
    attendanceTotal: 0,
    leavePending: 0,
    leaveApproved: 0,
    leaveRejected: 0,
    leaveTotal: 0,
  };

  // New properties for the dropdown
  isEmployeeDropdownOpen: boolean = false;
  employeeSearchText: string = '';
  selectedEmployees: any[] = [];
  filteredEmployeesForDropdown: any[] = [];

  // --- Properties for the Attendance Name Filter Dropdown ---
  isAttendanceDropdownOpen: boolean = false;
  attendanceEmployeeSearchText: string = '';
  selectedAttendanceEmployees: any[] = [];
  filteredAttendanceEmployeesForDropdown: any[] = [];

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

  // --- Properties for the Regulation Name Filter Dropdown ---
  isRegulationDropdownOpen: boolean = false;
  regulationEmployeeSearchText: string = '';
  selectedRegulationEmployees: any[] = [];
  filteredRegulationEmployeesForDropdown: any[] = [];
  uniqueRegulationEmployeeNames: any[] = [];
  // --- Properties for Create Project Popup ---
  showCreateProjectPopup: boolean = false;
  filteredWebUsersForDropdown: any[] = [];
  isProjectEmployeeDropdownOpen: boolean = false;
  projectEmployeeSearchText: string = '';
  newProjectForm: FormGroup;
  selectedProjectEmployees: any[] = []; // This will hold the selected TL
  managerMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private feedassignService: FeedassignService,
    private ManagerService: ManagerService,
    private attendanceService: AttendanceService,
    private modalservice: NgbModal,
    private leaveService: LeaveService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private fb: FormBuilder,
    private projectService: ProjectService,
    private authService: AuthService,
    private globalMessageService: GlobalMessageService
  ) {
    // Initialize the project form
    this.newProjectForm = this.fb.group({
      project_name: ['', Validators.required],
      start_date: ['', Validators.required],
      deadline: ['', Validators.required],
      department: ['', Validators.required],
      // This will hold the selected Team Lead (as an array with one item)
      team_members: [[], [Validators.required, Validators.minLength(1)]],
    });
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    this.globalMessageService.messages$.subscribe(messages => {
      this.managerMessages = messages.manager || {};
    });

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userId = user.id;
      this.userName = user.name;
      this.profilePhoto = user.employee_details.profile_photo;
      this.designation = user.employee_details.designation;
      this.empId = user.emp_id;
      this.generateYearList();
      this.loadAllDashboardData();

      this.isBrowser = isPlatformBrowser(this.platformId);
      this.generateYearList();
      this.loadFeeds();
      this.getAllAttendance();
      this.fetchAllEmployeesLateData();



      if (this.isBrowser) {
        const userData = localStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          this.userId = user.id;
          this.admin_userId = user.admin_user_id;
          this.userName = user.name;
          this.userRole = user.role;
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
          this.loadLeaveStatus();
          this.loadEmployeeStatus(this.userId);
        } else {
          console.error('User data not found or missing ID.');
        }
      }
    }
  }

  loadAllDashboardData(): void {
    this.loadDashboard();
    this.getAllAttendance();
    this.loadLeaveStatus();
    this.fetchRegulations();
    this.fetchAllEmployeesLateData();
    this.loadManagerProjects();
    this.loadTeamTasks();
  }

  loadDashboard(): void {
    this.ManagerService.getHrDashboard(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.stats = {
            ...this.stats,
            ...response.data.stats
          };

          this.loadEmployeeStatus(this.userId);
        }
      },
      error: (err) => {
        console.error('Failed to load dashboard data:', err);
        this.toastr.error(this.managerMessages.dashboard_load_failed || 'Failed to load dashboard data.');
      },
    });
  }

  loadEmployeeStatus(id: number): void {
    this.ManagerService.getAllWebUsers(id).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.data) {
          this.managerUsers = res.data.manager?.data || [];
          this.filteredManagerUsers = [...this.managerUsers];
          if (res.data.manager) {
            this.stats.totalEmployees = res.data.manager?.total_count;
          }
        }
      },
      error: (err) => {
        this.errorMessage = err.error.message || this.managerMessages.fetch_users_failed || 'Failed to fetch users';
        this.toastr.error(this.errorMessage);
        console.error(err);
      },
    });
  }

  // getAllAttendance(): void {
  //   // This method already correctly fetches data for the manager
  //   this.ManagerService.getAllEmployeeAttendance({}).subscribe({
  //     next: (res) => {
  //       if (res.status === 'Success') {
  //         this.managerAttendance = res.manager_section?.data || [];
  //         this.stats.totalAttendanceDisplay = res.display_count;
  //         this.applyAttendanceFilter(); // Apply initial empty filters
  //       }
  //     },
  //     error: (err) => {
  //       console.error('Error fetching attendance:', err);
  //       this.toastr.error('Error fetching attendance data.');
  //       this.managerAttendance = [];
  //     },
  //   });
  // }

  getAllAttendance(): void {
    this.ManagerService.getAllEmployeeAttendance({}, this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {

          // Manager attendance table
          this.managerAttendance = res.manager_section?.data || [];
          this.applyAttendanceFilter();
          this.applyAttendanceFilter();

          //  Correct Manager attendance counter
          const m = res.manager_logged_in_status;

          this.stats.totalAttendanceDisplay = m?.display || '0/0';
          this.stats.totalCheckedIn = m?.logged_in_users || 0;
          this.stats.totalUsers = m?.total_users || 0;

        }
      },
      error: (err) => {
        console.error('Error fetching attendance:', err);
        this.toastr.error(this.managerMessages.fetch_attendance_failed || 'Error fetching attendance data.');
      },
    });
  }

  applyFilters(): void {
    let filtered = [...this.managerUsers];

    // 1. Filter by employees selected in the name dropdown
    if (this.selectedEmployees.length > 0) {
      const selectedIds = new Set(this.selectedEmployees.map(e => e.web_user_id));
      filtered = filtered.filter(user => selectedIds.has(user.web_user_id));
    }

    // 2. Filter by Employee ID
    if (this.empIdFilter) {
      const idFilter = this.empIdFilter.toLowerCase();
      filtered = filtered.filter(user => user.emp_id?.toLowerCase().includes(idFilter));
    }

    this.filteredManagerUsers = filtered;
    this.currentPage = 1; // Reset pagination
  }

  clearFilters(): void {
    this.selectedEmployees = [];
    this.empIdFilter = '';
    this.isEmployeeDropdownOpen = false; // Close dropdown on clear
    this.applyFilters();
  }


  fetchAllEmployeesLateData(): void {
    this.isLoadingAllEmployees = true;
    this.allEmployeesError = '';
    this.attendanceService.getAllLateArrivals().subscribe({
      next: (response) => {
        if (response && response.status === 'Success') {
          if (response.manager_section) {
            this.stats.totalLateArrival = response.manager_section.total_count || 0;
          }

          const managerEmployees = response.manager_section?.employees || [];

          // Your existing mapping logic is correct
          this.managerEmployeesLateData = managerEmployees.map((employee: any) => ({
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
          this.uniqueLateArrivalEmployeeNames = this.getUniqueLateArrivalNames(this.managerEmployeesLateData);

          // **NEW STEP 2:** Apply all filters to set the initial view of the table
          this.applyLateArrivalsFilter();

        } else {
          this.allEmployeesError = 'No data received from server';
          this.managerEmployeesLateData = [];
          this.filteredManagerEmployeesLateData = [];
        }
        this.isLoadingAllEmployees = false;
      },
      error: (err) => {
        this.isLoadingAllEmployees = false;
        this.allEmployeesError = 'Failed to load data. Please try again.';
        this.toastr.error(this.managerMessages.load_late_arrival_failed || 'Failed to load late arrival data.');
        this.managerEmployeesLateData = [];
        this.filteredManagerEmployeesLateData = [];
      },
    });
  }

  loadLeaveStatus(): void {
    // Approved
    this.ManagerService.getAllLeavesByStatus('approved').subscribe({
      next: (res) => {
        this.leaveReportApprovedManager = res.manager_section?.data || [];
        if (this.selectedCategory === 'approved') this.selectLeaveCategory('approved');
      },
    });

    // Rejected
    this.ManagerService.getAllLeavesByStatus('rejected').subscribe({
      next: (res) => {
        this.leaveReportRejectedManager = res.manager_section?.data || [];
        if (this.selectedCategory === 'rejected') this.selectLeaveCategory('rejected');
      },
    });

    // Pending
    this.ManagerService.getAllLeavesByStatus('pending').subscribe({
      next: (res) => {
        this.leaveReportPendingManager = res.manager_section?.data || [];
        this.leaveReportPendingCount = res.manager_section.total_count || 0;
        if (this.selectedCategory === 'pending') this.selectLeaveCategory('pending');
      },
    });
  }

  selectLeaveCategory(category: 'approved' | 'rejected' | 'pending'): void {
    this.selectedCategory = category;
    this.isLeaveDropdownOpen = false;

    let sourceList: any[] = [];
    if (category === 'approved') sourceList = this.leaveReportApprovedManager;
    else if (category === 'rejected') sourceList = this.leaveReportRejectedManager;
    else if (category === 'pending') sourceList = this.leaveReportPendingManager;

    this.uniqueLeaveEmployeeNames = this.getUniqueLeaveNames(sourceList);
    this.filterLeaves(category);
  }

  // Total only for manager section
  // private updateTotalLeaveRequests(): void {
  //   this.stats.totalLeaveRequests =
  //     (this.stats.totalApprovedLeavesManager || 0) +
  //     (this.stats.totalRejectedLeavesManager || 0) +
  //     (this.stats.totalPendingLeavesManager || 0);
  // }



  fetchRegulations(): void {
    if (this.userId) {
      this.ManagerService.getRegulations(this.userId).subscribe({
        next: (response) => {
          this.regulationsManager = response.manager_section?.data || [];
          this.managerRegulationCount = response.manager_section?.total_count || 0;
          this.updateRegulationStats();
          this.applyRegulationFilters(); // Apply initial filters
        },
        error: (error) => {
          console.error('Error fetching regulations:', error);
          this.toastr.error(this.managerMessages.fetch_regulations_failed || 'Error fetching regulations.');
        },
      });
    }
  }

  updateRegulationStats(): void {
    const sourceData = this.regulationsManager;
    const attendanceRegulations = sourceData.filter((r) => r.type === 'attendance');
    const leaveRegulations = sourceData.filter((r) => r.type === 'leave');

    this.regulationStats = {
      pendingCount: sourceData.filter((r) => (r.manager_regulation_status || 'Pending') === 'Pending').length,
      approvedCount: sourceData.filter((r) => r.manager_regulation_status === 'Approved').length,
      rejectedCount: sourceData.filter((r) => r.manager_regulation_status === 'Rejected').length,
      totalCount: sourceData.length,
      attendancePending: attendanceRegulations.filter((r) => (r.manager_regulation_status || 'Pending') === 'Pending').length,
      attendanceApproved: attendanceRegulations.filter((r) => r.manager_regulation_status === 'Approved').length,
      attendanceRejected: attendanceRegulations.filter((r) => r.manager_regulation_status === 'Rejected').length,
      attendanceTotal: attendanceRegulations.length,
      leavePending: leaveRegulations.filter((r) => (r.manager_regulation_status || 'Pending') === 'Pending').length,
      leaveApproved: leaveRegulations.filter((r) => r.manager_regulation_status === 'Approved').length,
      leaveRejected: leaveRegulations.filter((r) => r.manager_regulation_status === 'Rejected').length,
      leaveTotal: leaveRegulations.length,
    };
  }
  selectRegulationCategory(category: 'attendance' | 'leave'): void {
    this.selectedRegulationCategory = category;
    this.applyRegulationFilters(); // This will re-calculate everything
  }

  selectRegulationTab(tab: 'pending' | 'approved' | 'rejected'): void {
    this.selectedRegulationTab = tab;
    this.applyRegulationFilters(); // This will re-calculate everything
  }
  applyRegulationFilters(): void {
    let filtered = [...this.regulationsManager];

    // 1. Filter by Category (Attendance/Leave) and Status (Pending/Approved/Rejected)
    filtered = filtered.filter(regulation => {
      const status = regulation.manager_regulation_status || 'Pending';
      return regulation.type === this.selectedRegulationCategory &&
        status.toLowerCase() === this.selectedRegulationTab;
    });

    // After filtering by tabs, get the unique names for the dropdown from the result
    this.uniqueRegulationEmployeeNames = this.getUniqueRegulationNames(filtered);

    // 2. Filter by employees selected in the name dropdown
    if (this.selectedRegulationEmployees.length > 0) {
      const selectedNames = new Set(this.selectedRegulationEmployees.map(e => e.name));
      filtered = filtered.filter(regulation => selectedNames.has(regulation.emp_name));
    }

    this.filteredRegulationsManager = filtered;
    this.currentPage = 1; // Reset pagination
  }

  clearRegulationFilters(): void {
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
    this.applyRegulationFilters();
  }
  updateStatus(leaveRequestId: number, status: 'Approved' | 'Rejected'): void {
    const payload = {
      leave_request_id: leaveRequestId,
      access: 'Manager',
      status: status,
      comment: '',
    };
    this.leaveService.updateLeaveStatus(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.toastr.success(res.message);
          this.loadLeaveStatus();
        }
      },
      error: (err) => {
        console.error('Error updating leave status:', err);
        this.toastr.error(this.managerMessages.leave_status_update_failed || "Failed to update leave status.");
      },
    });
  }

  updateRegulation(regulationId: number, module: 'attendance' | 'leave', status: 'Approved' | 'Rejected'): void {
    this.ManagerService.updateRegulationStatus(regulationId, status, module, this.access, '').subscribe({
      next: (response) => {
        this.toastr.success(response.message);
        this.fetchRegulations();
      },
      error: (error) => {
        console.error(`Error ${status.toLowerCase()} regulation:`, error);
        this.toastr.error(this.managerMessages.regulation_update_error || `Error ${status.toLowerCase()} regulation. Please try again.`);
      },
    });
  }

  getRegulationTableColspan(): number {
    let baseColumns = 6;
    if (this.selectedRegulationTab === 'pending') baseColumns += 1;
    if (this.selectedRegulationCategory === 'attendance') baseColumns += 3;
    else if (this.selectedRegulationCategory === 'leave') baseColumns += 4;
    return baseColumns;
  }

  onSearchChange(): void { this.applyFilters(); }
  clearSearch(): void { this.searchTerm = ''; this.applyFilters(); }

  downloadAsExcel(event: Event): void {
    event.preventDefault();
    const data = this.filteredManagerUsers.map((user: any, index: number) => ({
      'S.No': index + 1, 'Employee ID': user.emp_id || '', Name: user.emp_name || '',
      Email: user.email || '', Role: user.role || '',
    }));
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = { Sheets: { Employees: worksheet }, SheetNames: ['Employees'] };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob: Blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(blob, `employees_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadAsPDF(event: Event): void {
    event.preventDefault();
    const dataToExport = this.filteredManagerUsers;
    if (!Array.isArray(dataToExport) || dataToExport.length === 0) {
      this.toastr.warning(this.managerMessages.no_employee_export || 'No employee data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Employee Details Report', 14, 15);
    const headers = [['S.No', 'Employee ID', 'Name', 'Email', 'Role']];
    const rows = dataToExport.map((user: any, index: number) => [
      index + 1, user.emp_id || '', user.emp_name || '', user.email || '', user.role || '',
    ]);
    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('Employee_Details_Report.pdf');
  }

  downloadAttendanceAsExcel(): void {
    const data = this.filteredManagerAttendance.map((row: any, index: number) => ({
      'S.No': index + 1, Date: row.date || '', Name: row.name || '', 'Emp ID': row.emp_id || '',
      'Check-in': row.checkin || '', 'Check-out': row.checkout || '',
      'Worked Hours': row.worked_hours || '',
      'Break Time': row.break_time || '-',
      Status: row.status || '',
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = { Sheets: { Attendance: worksheet }, SheetNames: ['Attendance'] };
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/octet-stream' });
    FileSaver.saveAs(blob, `Attendance_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadAttendanceAsPDF(): void {
    const doc = new jsPDF();
    doc.text('Employee Attendance Report', 14, 15);
    const headers = [['S.No', 'Date', 'Name', 'Emp ID', 'Checkin', 'Check-out', 'Worked Hours', 'Break Time', 'Status']];
    const rows = this.filteredManagerAttendance.map((row: any, index: number) => [
      index + 1, row.date, row.name, row.emp_id, row.checkin, row.checkout, row.worked_hours, row.break_time || '-', row.status,
    ]);
    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('Attendance_Report.pdf');
  }

  openLateArrivalModal(): void {
    this.isLateArrivalDropdownOpen = false;
    this.selectedLateArrivalEmployees = [];
    this.clearLateArrivalsFilters();
    this.fetchAllEmployeesLateData();
    this.modalservice.open(this.lateArrivalModal, { size: 'xl' });
  }

  openEmployeePopup(): void {
    this.showEmployeePopup = true;
    this.isEmployeeDropdownOpen = false;
    this.selectedEmployees = [];
    this.clearFilters(); // This will also apply the initial filter
  }

  closeEmployeePopup(): void {
    this.showEmployeePopup = false;
    this.isEmployeeDropdownOpen = false;
    this.selectedEmployees = [];
  }

  openAttendanceModal(): void {
    this.showAttendanceModal = true;
    this.isAttendanceDropdownOpen = false;
    this.selectedAttendanceEmployees = [];
    this.clearAttendanceFilters(); // Resets all filters
    this.getAllAttendance();
  }

  closeAttendanceModal(): void {
    this.showAttendanceModal = false;
    this.isAttendanceDropdownOpen = false;
    this.selectedAttendanceEmployees = [];
  }

  applyAttendanceFilter(): void {
    let filtered = [...this.managerAttendance];

    // 1. Filter by employees selected in the name dropdown
    if (this.selectedAttendanceEmployees.length > 0) {
      // Get the names from the selected employees (who have 'emp_name')
      const selectedNames = new Set(this.selectedAttendanceEmployees.map(e => e.emp_name));
      // Filter the attendance records by checking if the record's 'name' is in the Set
      filtered = filtered.filter(record => selectedNames.has(record.name));
    }

    // 2. Filter by month
    if (this.filterMonth) {
      filtered = filtered.filter(record => new Date(record.date).getMonth() + 1 === +this.filterMonth);
    }

    // 3. Filter by year
    if (this.filterYear) {
      filtered = filtered.filter(record => new Date(record.date).getFullYear() === +this.filterYear);
    }

    this.filteredManagerAttendance = filtered;
    this.currentPage = 1; // Reset pagination
  }

  clearAttendanceFilters(): void {
    this.selectedAttendanceEmployees = [];
    this.filterMonth = '';
    this.filterYear = '';
    this.isAttendanceDropdownOpen = false; // Close dropdown on clear
    this.applyAttendanceFilter();
  }

  generateYearList(): void {
    const currentYear = new Date().getFullYear();
    for (let year = currentYear; year >= currentYear - 10; year--) {
      this.years.push(year);
    }
  }

  onLateArrivalsFilterChange(): void {
    this.lateArrivalsCurrentPage = 1;
    this.applyLateArrivalsFilter();
  }
  applyLateArrivalsFilter(): void {
    let filtered = [...this.managerEmployeesLateData];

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

    this.filteredManagerEmployeesLateData = filtered;
    this.lateArrivalsCurrentPage = 1;
  }

  clearLateArrivalsFilters(): void {
    this.selectedLateArrivalEmployees = [];
    this.lateArrivalDepartmentFilter = '';
    this.isLateArrivalDropdownOpen = false;
    this.applyLateArrivalsFilter();
  }


  getLateArrivalCount(employee: any): number {
    return Array.isArray(employee.late_arrivals_details) ? employee.late_arrivals_details.length : 0;
  }

  formatLateDuration(minutes: number): string {
    if (!minutes || minutes <= 0) return '0m';
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    if (hours > 0 && remainingMinutes > 0) return `${hours}h ${remainingMinutes}m`;
    else if (hours > 0) return `${hours}h`;
    else return `${remainingMinutes}m`;
  }

  getEmployeeLatePercentageTrend(percentage: number): string {
    if (percentage > 15) return 'High';
    if (percentage > 8) return 'Medium';
    return 'Low';
  }

  downloadAllEmployeesLateCSV(): void {
    if (!this.filteredManagerEmployeesLateData || this.filteredManagerEmployeesLateData.length === 0) {
      this.toastr.warning(this.managerMessages.no_data_export || 'No data available to export.'); return;
    }
    const rows = this.filteredManagerEmployeesLateData.map((e: any, i: number) => ({
      'S.No': i + 1, 'Employee ID': e.employee_id || 'N/A', Name: e.name || 'Unknown',
      Department: e.department || 'N/A', 'Late Days': this.getLateArrivalCount(e),
      'Total Late Time': this.formatLateDuration(e.total_late_minutes || 0),
      'Average Late Time': this.formatLateDuration(e.average_late_minutes || 0),
      'Late Percentage': `${(e.late_arrival_percentage || 0).toFixed(1)}%`,
      Trend: this.getEmployeeLatePercentageTrend(e.late_arrival_percentage || 0),
    }));
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(rows);
    const workbook: XLSX.WorkBook = { Sheets: { data: worksheet }, SheetNames: ['data'] };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    FileSaver.saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `All_Employees_Late_Arrivals_Report.xlsx`);
  }

  downloadAllEmployeesLatePDF(): void {
    if (!this.filteredManagerEmployeesLateData || this.filteredManagerEmployeesLateData.length === 0) {
      this.toastr.warning(this.managerMessages.no_data_export || 'No data available to export.'); return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('All Employees Late Arrivals Report', 14, 15);
    const headers = [['S.No', 'Employee ID', 'Name', 'Department', 'Late Days', 'Total Late Time', 'Average Late Time', 'Late %', 'Trend']];
    const rows = this.filteredManagerEmployeesLateData.map((e: any, i: number) => [
      i + 1, e.employee_id || 'N/A', e.name || 'Unknown', e.department || 'N/A', this.getLateArrivalCount(e),
      this.formatLateDuration(e.total_late_minutes || 0), this.formatLateDuration(e.average_late_minutes || 0),
      `${(e.late_arrival_percentage || 0).toFixed(1)}%`, this.getEmployeeLatePercentageTrend(e.late_arrival_percentage || 0),
    ]);
    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('All_Employees_Late_Arrivals_Report.pdf');
  }

  filterLeaves(category: string): void {
    const selectedNames = new Set(this.selectedLeaveEmployees.map(e => e.name));

    const applyFilter = (sourceList: any[]) => {
      if (selectedNames.size === 0) return [...sourceList];
      return sourceList.filter(item => selectedNames.has(item.name));
    };

    if (category === 'approved') {
      this.filteredApprovedManager = applyFilter(this.leaveReportApprovedManager);
    } else if (category === 'rejected') {
      this.filteredRejectedManager = applyFilter(this.leaveReportRejectedManager);
    } else if (category === 'pending') {
      this.filteredPendingManager = applyFilter(this.leaveReportPendingManager);
    }
  }

  clearLeaveFilter(): void {
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
    this.filterLeaves(this.selectedCategory);
  }

  download(category: string, format: 'excel' | 'pdf') {
    let data: any[] = [];
    if (category === 'approved') data = this.filteredApprovedManager;
    else if (category === 'rejected') data = this.filteredRejectedManager;
    else if (category === 'pending') data = this.filteredPendingManager;

    if (data.length === 0) { this.toastr.warning(this.managerMessages.no_data_download || 'No data to download.'); return; }
    const formatDate = (dateString: string): string => dateString ? new Date(dateString).toISOString().split('T')[0] : '';
    const formattedData = data.map((item, index) => ({
      'S.No': index + 1, Name: item.name, Type: item.type, From: formatDate(item.from),
      To: formatDate(item.to), Reason: item.reason,
      Status: category.charAt(0).toUpperCase() + category.slice(1),
    }));

    if (format === 'excel') {
      const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(formattedData);
      const wb: XLSX.WorkBook = { Sheets: { data: ws }, SheetNames: ['data'] };
      const excelBuffer: any = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      FileSaver.saveAs(new Blob([excelBuffer]), `${category}_leave_report.xlsx`);
    } else if (format === 'pdf') {
      const doc = new jsPDF();
      doc.text(`${category.charAt(0).toUpperCase() + category.slice(1)} Leave Report`, 14, 15);
      autoTable(doc, {
        head: [['S.No', 'Name', 'Type', 'From', 'To', 'Reason', 'Status']],
        body: formattedData.map((item) => Object.values(item)), startY: 20,
        theme: 'striped',
        headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
        bodyStyles: { fontSize: 10, halign: 'left' },
      });
      doc.save(`${category}_leave_report.pdf`);
    }
  }

  openLeavePopup(): void {
    this.showLeavePopup = true;
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
    this.loadLeaveStatus();
    this.selectLeaveCategory('pending'); // Set the initial state
  }

  closeLeavePopup(): void {
    this.showLeavePopup = false;
    this.selectedLeaveEmployees = [];
    this.isLeaveDropdownOpen = false;
  }

  openRegulationPopup(): void {
    this.showRegulationPopup = true;
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
    this.fetchRegulations();
    this.selectRegulationCategory('attendance'); // Set initial state
    this.selectRegulationTab('pending');      // Set initial state
  }

  closeRegulationPopup(): void {
    this.showRegulationPopup = false;
    this.selectedRegulationEmployees = [];
    this.isRegulationDropdownOpen = false;
  }

  downloadRegulationsAsPDF(): void {
    if (this.filteredRegulationsManager.length === 0) { this.toastr.warning(this.managerMessages.no_regulation_export || 'No regulation data available to export.'); return; }
    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Regulation Approval Report', 14, 15);
    let headers: string[][] = [];
    let rows: any[][] = [];
    if (this.selectedRegulationCategory === 'attendance') {
      headers = [['S.No', 'Employee ID', 'Name', 'Date', 'Checkin', 'Checkout', 'Regulation Status', 'Reason']];
      rows = this.filteredRegulationsManager.map((r: any, i: number) => [
        i + 1, r.emp_id || '', r.emp_name || '', r.regulation_date ? new Date(r.regulation_date).toLocaleDateString('en-IN') : '',
        r.checkin || '', r.checkout || '', r.regulation_status || '', r.reason || '',
      ]);
    } else if (this.selectedRegulationCategory === 'leave') {
      headers = [['S.No', 'Employee ID', 'Name', 'Leave Type', 'From', 'To', 'Days', 'Regulation Status', 'Reason']];
      rows = this.filteredRegulationsManager.map((r: any, i: number) => [
        i + 1, r.emp_id || '', r.emp_name || '', r.type || '',
        r.from ? new Date(r.from).toLocaleDateString('en-IN') : '',
        r.to ? new Date(r.to).toLocaleDateString('en-IN') : '',
        r.days || '', r.regulation_status || '', r.reason || '',
      ]);
    }

    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 8, halign: 'left' },
    });
    doc.save('Regulation_Approval_Report.pdf');
  }

  downloadRegulationsAsExcel(): void {
    if (this.filteredRegulationsManager.length === 0) { this.toastr.warning(this.managerMessages.no_regulation_export || 'No regulation data available to export.'); return; }
    const data = this.filteredRegulationsManager.map((r: any, i: number) => {
      const baseData = {
        'S.No': i + 1, 'Employee ID': r.emp_id || '', Name: r.emp_name || '',
        Date: r.regulation_date ? new Date(r.regulation_date).toLocaleDateString('en-IN') : '',
        'Regulation Status': r.regulation_status || '', Reason: r.reason || '',
      };
      if (r.type === 'attendance') {
        return { ...baseData, Checkin: r.checkin || '', Checkout: r.checkout || '' };
      } else if (r.type === 'leave') {
        return {
          ...baseData, 'Leave Type': r.type || '',
          'From Date': r.from ? new Date(r.from).toLocaleDateString('en-IN') : '',
          'To Date': r.to ? new Date(r.to).toLocaleDateString('en-IN') : '',
          Days: r.days || '',
        };
      }
      return baseData;
    });
    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const wb: XLSX.WorkBook = { Sheets: { Regulations: ws }, SheetNames: ['Regulations'] };
    const excelBuffer: any = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    FileSaver.saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `regulations_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  loadFeeds() {
    this.feedassignService.getFeeds(this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.data) {
          // Assign existing data
          this.assignedToMe = res.data.assigned || [];
          this.assignedByMe = res.data.pending || [];

          // NEW: Handle manager_tab
          this.managerTabTasks = res.data.manager_tab || [];
          this.managerTabTotalCount = res.data.manager_tab_total_count || 0;

          // Initialize filters
          this.filterAssignedToMe();
          this.filterAssignedByMe();

          // You can also add a filter for manager tab if needed
          this.filterManagerTab();
        } else {
          this.errorMessage = 'Failed to load feed data.';
        }
      },
      error: (err) => {
        console.error(err);
        this.errorMessage = 'Error while fetching feed data.';
      }
    });
  }



  openManagerFeedPopup(): void {
    this.filteredManagerFeedTasks = [...this.managerTabTasks]; // copy all tasks
    this.showManagerFeedPopup = true;
  }

  closeManagerFeedPopup(): void {
    this.showManagerFeedPopup = false;
    this.managerFeedSearchTerm = '';
  }

  // Corrected filter logic for "Assigned Works"
  filterAssignedToMe() {
    this.filteredAssignedToMe = this.assignedToMe.filter(task => {
      const searchTerm = this.assignedToMeSearch.toLowerCase();

      const matchSearch = !searchTerm ||
        task.project?.toLowerCase().includes(searchTerm) ||
        task.assigned_by?.toLowerCase().includes(searchTerm);

      // ✅ FIXED: Reformat the filter date from YYYY-MM-DD to DD-MM-YYYY to match the task data format.
      let matchDate = true; // Default to true if no date is selected.
      if (this.assignedToMeDate) {
        const parts = this.assignedToMeDate.split('-'); // -> ["2025", "09", "25"]
        const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // -> "25-09-2025"
        matchDate = task.date === formattedDate;
      }

      return matchSearch && matchDate;
    });
  }

  // Corrected filter logic for "Pending Works"
  filterAssignedByMe() {
    this.filteredAssignedByMe = this.assignedByMe.filter(task => {
      const searchTerm = this.assignedByMeSearch.toLowerCase();

      const matchSearch = !searchTerm ||
        task.project?.toLowerCase().includes(searchTerm) ||
        task.assigned_to?.toLowerCase().includes(searchTerm);

      // ✅ FIXED: Reformat the filter date from YYYY-MM-DD to DD-MM-YYYY to match the task data format.
      let matchDate = true; // Default to true if no date is selected.
      if (this.assignedByMeDate) {
        const parts = this.assignedByMeDate.split('-'); // -> ["2025", "09", "25"]
        const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // -> "25-09-2025"
        matchDate = task.date === formattedDate;
      }

      return matchSearch && matchDate;
    });
  }

  // Add these two new methods to your FeedComponent class

  clearAssignedToMeFilters() {
    this.assignedToMeSearch = '';
    this.assignedToMeDate = '';
    this.filterAssignedToMe(); // Re-run the filter to update the list
  }

  clearAssignedByMeFilters() {
    this.assignedByMeSearch = '';
    this.assignedByMeDate = '';
    this.filterAssignedByMe(); // Re-run the filter to update the list
  }

  filterManagerTab(): void {
    this.filteredManagerTab = this.managerTabTasks.filter(task =>
      task.status !== 'Completed' // Example: show only non-completed
    );
  }


  applyManagerFeedFilters(): void {
    const term = this.managerFeedSearchTerm.toLowerCase();
    this.filteredManagerFeedTasks = this.managerTabTasks.filter(task =>
      (task.description || '').toLowerCase().includes(term) ||
      (task.project || '').toLowerCase().includes(term) ||
      (task.assigned_to || '').toLowerCase().includes(term)
    );
    this.currentPage = 1; // reset pagination
  }

  clearManagerFeedFilters(): void {
    this.managerFeedSearchTerm = '';
    this.filteredManagerFeedTasks = [...this.managerTabTasks];

  }




  downloadManagerFeedAsExcel(): void {
    // Note: This exports only the currently FILTERED data.
    // If you want to export all tasks, use 'this.allManagerFeedTasks' instead.
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(this.filteredManagerFeedTasks);
    const workbook: XLSX.WorkBook = { Sheets: { 'data': worksheet }, SheetNames: ['data'] };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    this.saveAsExcelFile(excelBuffer, 'ManagerFeedTasks');
  }

  private saveAsExcelFile(buffer: any, fileName: string): void {
    const data: Blob = new Blob([buffer], { type: 'application/octet-stream' });
    const url: string = window.URL.createObjectURL(data);
    const a: HTMLAnchorElement = document.createElement('a');
    a.href = url;
    a.download = `${fileName}_${new Date().getTime()}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  }


  downloadManagerFeedAsPDF(): void {
    const doc = new jsPDF();

    const head = [['S.No', 'Project', 'Assigned By', 'Assigned To', 'Description', 'Progress', 'Deadline', 'Status']];

    const body = this.filteredManagerFeedTasks.map((task, index) => [
      index + 1,
      task.project || task.project_name,
      task.assigned_by,
      task.assigned_to,
      task.description,
      task.progress || '0%',
      task.deadline,
      task.status
    ]);

    doc.setFontSize(18);
    doc.text('Manager Feed Tasks', 14, 22);

    // CHANGED: Call autoTable as an imported function, passing 'doc' as the first argument.
    autoTable(doc, {
      head: head,
      body: body,
      startY: 30,
      theme: 'grid',
      styles: { fontSize: 8, halign: 'left' },
      headStyles: { fillColor: [0, 70, 243], halign: 'left' }
    });

    doc.save('ManagerFeedTasks.pdf');
  }

  // --- Methods for the new dropdown component itself ---

  toggleEmployeeDropdown(): void {
    this.isEmployeeDropdownOpen = !this.isEmployeeDropdownOpen;
    if (this.isEmployeeDropdownOpen) {
      this.employeeSearchText = '';
      this.filteredEmployeesForDropdown = [...this.managerUsers];
    }
  }

  filterEmployeesForDropdown(): void {
    const searchText = this.employeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredEmployeesForDropdown = [...this.managerUsers];
      return;
    }
    this.filteredEmployeesForDropdown = this.managerUsers.filter((emp: any) =>
      emp.emp_name.toLowerCase().includes(searchText)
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


  // --- Methods for the new dropdown component itself ---

  toggleAttendanceDropdown(): void {
    this.isAttendanceDropdownOpen = !this.isAttendanceDropdownOpen;
    if (this.isAttendanceDropdownOpen) {
      this.attendanceEmployeeSearchText = '';
      // Use the manager's employee list as the source
      this.filteredAttendanceEmployeesForDropdown = [...this.managerUsers];
    }
  }

  filterAttendanceEmployeesForDropdown(): void {
    const searchText = this.attendanceEmployeeSearchText.toLowerCase();
    if (!searchText) {
      this.filteredAttendanceEmployeesForDropdown = [...this.managerUsers];
      return;
    }
    this.filteredAttendanceEmployeesForDropdown = this.managerUsers.filter((emp: any) =>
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
    this.filteredLateArrivalEmployeesForDropdown = !searchText
      ? [...this.uniqueLateArrivalEmployeeNames]
      : this.uniqueLateArrivalEmployeeNames.filter((emp: any) =>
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
    this.applyLateArrivalsFilter();
  }

  // --- Helper and Dropdown Control Methods ---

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

  // --- Helper and Dropdown Control Methods ---

  private getUniqueRegulationNames(regulationList: any[]): any[] {
    if (!regulationList) return [];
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
    this.filteredRegulationEmployeesForDropdown = !searchText
      ? [...this.uniqueRegulationEmployeeNames]
      : this.uniqueRegulationEmployeeNames.filter((emp: any) =>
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

  openCreateProjectPopup(): void {
    this.newProjectForm.reset({
      project_name: '',
      start_date: '',
      deadline: '',
      department: '',
      team_members: [],
    });

    // Clear all selection states
    this.selectedProjectEmployees = [];
    this.selectedDepartment = '';
    this.selectedDepartmentTLName = 'N/A'; // Reset TL name
    this.filteredTeamMembersByDepartment = [];
    this.filteredWebUsersForDropdown = [];
    this.projectEmployeeSearchText = '';
    this.isProjectEmployeeDropdownOpen = false;

    // Load department groups (which now contain only TLs)
    this.loadAllWebUsers();
    this.showCreateProjectPopup = true;



  }



  loadManagerProjects(): void {
    const user = this.authService.getUserData();
    const adminId = user?.admin_user_id;

    const payload = {
      action: 'get_projects_for_manager',
      admin_user_id: adminId
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          // Save projects exactly as backend sends
          this.managerGroupedProjects = response.data || [];

          // ---------------------------------------------------------
          // ✅ ADD THIS: Update the stats variable for the HTML card
          // ---------------------------------------------------------
          this.stats.totalProjects = response.count;
        }
      },
      error: (err) => {
        console.error("Failed to load manager projects", err);
      }
    });
  }


  groupManagerProjects(): void {
    const projectMap = new Map<number, any>();

    this.managerProjects.forEach((member: any) => {
      member.projects.forEach((project: any) => {

        if (!projectMap.has(project.project_id)) {

          projectMap.set(project.project_id, {
            projectId: project.project_id,
            projectName: project.project_name,
            projectManager: project.project_manager_name,
            startDate: project.start_date,
            deadline: project.deadline,
            status: project.status,

            // ⭐ Now this works because variable exists
            teamLeadName: this.teamLeadName || 'N/A',

            members: []
          });
        }

        const projectGroup = projectMap.get(project.project_id);

        if (!projectGroup.members.find((m: any) => m.web_user_id === member.web_user_id)) {
          projectGroup.members.push({
            web_user_id: member.web_user_id,
            emp_name: member.emp_name,
            emp_id: member.emp_id,
            designation: member.designation,
            department: member.department,
            profile_photo: member.profile_photo
          });
        }

      });
    });

    this.managerGroupedProjects = Array.from(projectMap.values());
  }




  closeCreateProjectPopup(): void {
    this.showCreateProjectPopup = false;
  }

  // This function now loads TLs grouped by department
  loadAllWebUsers(): void {
    const payload = {
      action: 'get_users_grouped_by_department'
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.data) {
          this.departmentGroups = res.data;   // Departments with TLs grouped
        } else {
          this.toastr.error(res.message || this.managerMessages.load_employee_list_failed || 'Failed to load employee list.');
        }
      },
      error: (err) => {
        this.toastr.error(this.managerMessages.load_employee_list_failed || 'Failed to load employee list.');
        console.error(err);
      }
    });
  }


  getDepartmentNames(): string[] {
    return Object.keys(this.departmentGroups);
  }

  // This function now finds the TL and sets the form
  onDepartmentChange(): void {
    this.selectedDepartment = this.newProjectForm.get('department')?.value;

    // Clear old selections
    this.selectedProjectEmployees = [];
    this.selectedDepartmentTLName = 'N/A';

    if (this.selectedDepartment && this.departmentGroups[this.selectedDepartment]) {
      const tlsInDept = this.departmentGroups[this.selectedDepartment];

      if (tlsInDept && tlsInDept.length > 0) {
        // Automatically select the first Team Lead from the list
        const teamLead = tlsInDept[0];

        this.selectedDepartmentTLName = teamLead.name; // Set name for display
        this.selectedProjectEmployees = [teamLead]; // Set this TL as the selected employee

        // Update the form control
        this.newProjectForm.patchValue({ team_members: [teamLead] });
      } else {
        // No TL found for this department
        this.selectedDepartmentTLName = 'No Team Lead found';
        this.newProjectForm.patchValue({ team_members: [] });
      }
    } else {
      // No department selected
      this.newProjectForm.patchValue({ team_members: [] });
    }

    // Manually update validity
    this.newProjectForm.get('team_members')?.updateValueAndValidity();
  }

  onCreateProjectSubmit(): void {
    if (this.newProjectForm.invalid) {
      this.toastr.warning(this.managerMessages.fill_required_fields || 'Please fill in all required fields.');
      this.newProjectForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formValue = this.newProjectForm.value;

    const payload = {
      action: 'create_project',
      project_name: formValue.project_name,
      start_date: formValue.start_date,
      deadline: formValue.deadline,
      project_manager_id: this.userId,
      project_manager_name: this.userName,
      admin_user_id: this.admin_userId,
      department: formValue.department,

      // This will now correctly map our array, which contains just the one TL
      team_member_ids: this.selectedProjectEmployees.map((emp) => emp.id),
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status === 'Success') {
          this.toastr.success(this.managerMessages.project_create_success || 'Project created successfully!');
          this.closeCreateProjectPopup();
          this.loadAllDashboardData(); // Refresh stats to show new project count
        } else {
          this.toastr.error(res.message || this.managerMessages.project_create_failed || 'Failed to create project.');
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(this.managerMessages.generic_error || 'An error occurred. Please try again.');
        console.error(err);
      },
    });
  }

  // Helper methods for Late Arrival Modal
  toggleWeekExpansion(employee: any, weekIndex: number): void {
    if (employee.weekly_late_data && employee.weekly_late_data[weekIndex]) {
      employee.weekly_late_data[weekIndex].isExpanded = !employee.weekly_late_data[weekIndex].isExpanded;
    }
  }

  getDaysArray(): string[] {
    return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  }

  getDayShort(day: string): string {
    return day.substring(0, 3);
  }

  formatDateShort(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    return `${day}/${month}`;
  }

  loadTeamTasks(): void {
    if (!this.userId) return;
    this.ManagerService.getManagerTeamTasks(this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.teamTasks = res.data.tasks;
          this.teamTaskCounts = res.data.counts;
          this.applyTaskFilter();
        }
      },
      error: (err) => {
        console.error('Error loading team tasks', err);
      }
    });
  }

  selectTaskTab(tab: string): void {
    this.activeTaskTab = tab;
    this.currentPage = 1;
    this.applyTaskFilter();
  }

  openManagerTeamTasksPopup(): void {
    this.showManagerTeamTasksPopup = true;
    this.currentPage = 1;
    this.loadTeamTasks();
  }

  applyTaskFilter(): void {
    const allTasks = this.teamTasks[this.activeTaskTab] || [];
    let filtered = [...allTasks];

    if (this.taskDateFilter) {
      filtered = filtered.filter((task: any) => {
        if (!task.date) return false;

        // Normalize task date format (allow - or /)
        const taskDateStr = task.date.toString().trim().replace(/\//g, '-');
        const [filterY, filterM, filterD] = this.taskDateFilter.split('-');

        const parts = taskDateStr.split('-');
        if (parts.length === 3) {
          let taskY, taskM, taskD;
          if (parts[0].length === 4) { // YYYY-MM-DD
            [taskY, taskM, taskD] = parts;
          } else { // DD-MM-YYYY
            [taskD, taskM, taskY] = parts;
          }

          // Helper to pad components for accurate comparison
          const pad = (s: any) => s.toString().padStart(2, '0');

          return taskY.toString() === filterY &&
            pad(taskM) === pad(filterM) &&
            pad(taskD) === pad(filterD);
        }

        return task.date === this.taskDateFilter;
      });
    }

    this.filteredTeamTasks = filtered;
    this.currentPage = 1;
  }

  clearTaskFilter(): void {
    this.taskYearFilter = '';
    this.taskMonthFilter = '';
    this.taskDateFilter = '';
    this.applyTaskFilter();
  }

  downloadTeamTasksAsPDF(): void {
    if (!this.filteredTeamTasks || this.filteredTeamTasks.length === 0) {
      this.toastr.warning('No tasks available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Employee Tasks - ${this.activeTaskTab}`, 14, 15);
    const headers = [['S.No', 'Date', 'Assigned To', 'Emp ID', 'Task', 'Assigned By', 'Deadline', 'Priority', 'Status']];
    const rows = this.filteredTeamTasks.map((task: any, index: number) => [
      index + 1,
      task.date,
      task.assigned_to,
      task.employee_id,
      task.description,
      task.assigned_by,
      task.deadline,
      task.priority,
      task.status
    ]);

    autoTable(doc, {
      head: headers,
      body: rows,
      startY: 20,
      theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: 255, halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left' }
    });
    doc.save(`Employee_Tasks_${this.activeTaskTab}.pdf`);
  }

  closeManagerTeamTasksPopup(): void {
    this.showManagerTeamTasksPopup = false;
  }



}
