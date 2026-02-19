import { Component, OnInit, Inject, PLATFORM_ID, ViewChild, } from '@angular/core';
import { ManagerService } from '../servicesFiles/manager.service';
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
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-teamlead',
  standalone: false,
  templateUrl: './teamlead.component.html',
  styleUrls: ['./teamlead.component.scss']
})
export class TeamleadComponent implements OnInit {

  //new for loadreprojecteams
  teamLeadName: string = '';
  managerProjects: any[] = [];
  projectTeamMembers: any[] = [];

  // NEW: Properties for Task Assignment
  showTaskAssignPopup: boolean = false;
  showCreateTaskPopup: boolean = false;
  projectTeams: any[] = [];
  groupedProjects: any[] = [];
  selectedProject: any = null;
  selectedMember: any = null;
  createTaskForm: FormGroup;
  selectedProjectManagerId: number | null = null;
  selectedProjectManagerName: string | null = null;
  teamLeadMessages: any = {};

  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  stats: any = {
    totalEmployees: 0,
    totalAttendance: 0,
    totalLateArrival: 0,
    totalLeaveRequests: 0,
    totalEmployeesPercentage: 0,
    permissionChangePercentage: 0,
    totalLeaveRequestsPercentage: 0,
    totalTasks: 0
  };
  userName!: string;
  profilePhoto!: string | null;
  designation: string = '';
  empId: string = '';
  backgroundStyle: string = '';
  userId!: number;
  styleName: string = '';
  userRole: string = '';
  admin_userId!: number;

  private isBrowser: boolean = false;


  // User Data
  teamUsers: any[] = [];
  filteredTeamUsers: any[] = [];

  // Attendance Data
  teamAttendance: any[] = [];
  filteredTeamAttendance: any[] = [];

  // Pop-up visibility
  showAttendanceModal: boolean = false;
  showLeavePopup: boolean = false;
  showEmployeePopup = false;
  showRegulationPopup = false;

  // Leave Data
  selectedCategory: 'approved' | 'rejected' | 'pending' = 'pending';
  leaveReportApprovedTeam: any[] = [];
  filteredApprovedTeam: any[] = [];
  leaveReportRejectedTeam: any[] = [];
  filteredRejectedTeam: any[] = [];
  leaveReportPendingTeam: any[] = [];
  filteredPendingTeam: any[] = [];

  // Leave filter terms
  approvedSearch: string = '';
  rejectedSearch: string = '';
  pendingSearch: string = '';

  @ViewChild('lateArrivalModal') lateArrivalModal: any;

  // Properties for Late Arrivals modal
  teamEmployeesLateData: any[] = [];
  filteredTeamEmployeesLateData: any[] = [];
  isLoadingAllEmployees: boolean = false;
  allEmployeesError: string = '';
  lateArrivalsFilterBy: string = 'name';
  lateArrivalsSearchTerm: string = '';

  lateArrivalsCurrentPage: number = 1;
  isLateArrivalModalOpen: boolean = false;

  // Regulation Data
  regulationsTeam: any[] = [];
  filteredRegulationsTeam: any[] = [];
  teamRegulationCount: number = 0;
  selectedRegulationCategory: string = 'attendance';
  selectedRegulationTab: string = 'pending';
  regulationSearchTerm: string = '';

  // Other properties
  access: 'HR' | 'Manager' | 'tl' = 'tl';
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

  months = [
    { name: 'January', value: '1' }, { name: 'February', value: '2' },
    { name: 'March', value: '3' }, { name: 'April', value: '4' },
    { name: 'May', value: '5' }, { name: 'June', value: '6' },
    { name: 'July', value: '7' }, { name: 'August', value: '8' },
    { name: 'September', value: '9' }, { name: 'October', value: '10' },
    { name: 'November', value: '11' }, { name: 'December', value: '12' },
  ];
  years: number[] = [];

  regulationStats: any = {
    pendingCount: 0, approvedCount: 0, rejectedCount: 0, totalCount: 0,
    attendancePending: 0, attendanceApproved: 0, attendanceRejected: 0, attendanceTotal: 0,
    leavePending: 0, leaveApproved: 0, leaveRejected: 0, leaveTotal: 0,
  };

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private ManagerService: ManagerService,
    private attendanceService: AttendanceService,
    private modalservice: NgbModal,
    private leaveService: LeaveService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private fb: FormBuilder,
    private projectService: ProjectService,
    private globalMessageService: GlobalMessageService
  ) {
    // NEW: Initialize the task form
    this.createTaskForm = this.fb.group({
      title: ['', Validators.required],
      description: [''],
      priority: ['', Validators.required],
      due_date: ['', Validators.required],
      estimated_hours: [null],
      weight: [null],
      // Add Validators.required here
      reviewer: [{ value: '', disabled: true }, Validators.required],
      approver: [{ value: '', disabled: true }, Validators.required],
    });
  }

  // Properties for the Employee Dropdown Filter
  isEmployeeDropdownOpen: boolean = false;
  employeeSearchText: string = '';
  selectedEmployees: any[] = [];
  filteredEmployeesForDropdown: any[] = [];

  toggleEmployeeDropdown(): void {
    this.isEmployeeDropdownOpen = !this.isEmployeeDropdownOpen;
    if (this.isEmployeeDropdownOpen) {
      this.filteredEmployeesForDropdown = [...this.teamUsers];
      this.employeeSearchText = '';
    }
  }

  filterEmployeesForDropdown(): void {
    if (!this.employeeSearchText) {
      this.filteredEmployeesForDropdown = [...this.teamUsers];
    } else {
      const searchTextLower = this.employeeSearchText.toLowerCase();
      this.filteredEmployeesForDropdown = this.teamUsers.filter(emp =>
        (emp.emp_name && emp.emp_name.toLowerCase().includes(searchTextLower)) ||
        (emp.emp_id && emp.emp_id.toLowerCase().includes(searchTextLower))
      ); // Added safety check for emp.emp_name and emp.emp_id
    }
  }

  isEmployeeSelected(employee: any): boolean {
    return this.selectedEmployees.some(e => e.emp_id === employee.emp_id);
  }

  onEmployeeSelectionChange(employee: any, event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedEmployees.push(employee);
    } else {
      this.selectedEmployees = this.selectedEmployees.filter(e => e.emp_id !== employee.emp_id);
    }

    if (this.showEmployeePopup) {
      this.applyFilters();
    } else if (this.showAttendanceModal) {
      this.applyAttendanceFilter();
    } else if (this.showLeavePopup) {
      this.filterLeaves(this.selectedCategory);
    } else if (this.showRegulationPopup) {
      this.applyRegulationFilters();
    } else if (this.isLateArrivalModalOpen) {
      this.applyLateArrivalsFilter();
    }
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    this.globalMessageService.messages$.subscribe(messages => {
      this.teamLeadMessages = messages.teamlead || {};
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

        this.loadAllDashboardData();
        this.fetchRegulations();
      } else {
        this.toastr.error(this.teamLeadMessages.user_data_not_found || 'User data not found. Please log in again.', 'Error');
      }
    }
  }


  loadAllDashboardData(): void {
    if (this.isBrowser) {
      this.fetchAllEmployeesLateData();
      this.getAllAttendance();
      this.loadLeaveStatus();
      this.loadCardCounts();
      this.loadProjectTeams();
    }
  }

  loadCardCounts(): void {
    this.ManagerService.getHrDashboard(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          const dashboardStats = response.data.stats;
          this.stats.totalLateArrival = dashboardStats.totalLateArrival;
          this.stats.totalLeaveRequests = dashboardStats.totalLeaveRequests;
          this.ManagerService.getAllWebUsers(this.userId).subscribe({
            next: (res) => {
              if (res.status === 'Success' && res.data) {
                this.teamUsers = res.data.teams?.data || [];
                this.filteredTeamUsers = [...this.teamUsers];
                if (res.data.teams) {
                  this.stats.totalEmployees = res.data.teams?.total_count;
                  this.updateAttendanceDisplay();
                }
              }
            },
            error: (err) => {
              this.errorMessage = err.error.message || this.teamLeadMessages.fetch_users_failed || 'Failed to fetch users';
              this.toastr.error(this.errorMessage, 'Error');
            },
          });
        }
      },
      error: (err) => this.toastr.error(this.teamLeadMessages.load_card_counts_failed || 'Failed to load card counts.', 'Error'),
    });
  }

  // updateAttendanceDisplay(): void {
  //   // Fetch today's attendance to calculate the display count
  //   this.ManagerService.getAllEmployeeAttendance({}).subscribe({
  //     next: (res) => {
  //       if (res.status.toLowerCase() === 'success') {
  //         let presentCount = 0;
  //         let totalEmployees = this.stats.totalEmployees || 0;

  //         // Check if team_section exists and has the display data
  //         if (res.team_section) {
  //           if (res.team_section.display_count) {
  //             this.stats.totalAttendanceDisplay = res.team_section.display_count;
  //           } else {
  //             // Calculate attendance count for employees who came to work TODAY only
  //             const attendanceData = res.team_section.data || [];
  //             const today = new Date().toISOString().split('T')[0]; // Get today's date in YYYY-MM-DD format

  //             // Filter records for today's date and attendance statuses
  //             const todayAttendance = attendanceData.filter((record: any) => {
  //               const recordDate = record.date; // Already in YYYY-MM-DD format
  //               const hasAttended = record.status === 'Present' ||
  //                 record.status === 'Punctual' ||
  //                 record.status === 'Late' ||
  //                 record.status === 'Early';
  //               return recordDate === today && hasAttended;
  //             });

  //             // Count unique employees who attended today (in case of duplicate entries)
  //             const uniqueEmployeesToday = new Set(todayAttendance.map((record: any) => record.emp_id));
  //             presentCount = uniqueEmployeesToday.size;
  //             this.stats.totalAttendanceDisplay = `${presentCount}/${totalEmployees}`;
  //           }
  //         } else {
  //           // Fallback: use total employees from the employee count
  //           this.stats.totalAttendanceDisplay = `0/${totalEmployees}`;
  //         }
  //       } else {
  //         // If API fails, show 0 present out of total employees
  //         this.stats.totalAttendanceDisplay = `0/${this.stats.totalEmployees || 0}`;
  //       }
  //     },
  //     error: (err) => {
  //       console.error('Error fetching today attendance count:', err);
  //       // Set fallback display using total employees count
  //       this.stats.totalAttendanceDisplay = `0/${this.stats.totalEmployees || 0}`;
  //     }
  //   });
  // }

  updateAttendanceDisplay(): void {
    this.ManagerService.getAllEmployeeAttendance({}).subscribe({
      next: (res) => {
        if (res.status.toLowerCase() === 'success') {

          //  NEW CHANGE: USE team_logged_in_status FROM BACKEND
          if (res.team_logged_in_status && res.team_logged_in_status.display) {
            this.stats.totalAttendanceDisplay = res.team_logged_in_status.display;
            return;
          }

          //  Fallback — calculate manually if display not provided
          let presentCount = 0;
          let totalEmployees = this.stats.totalEmployees || 0;

          if (res.team_section) {
            const attendanceData = res.team_section.data || [];
            const today = new Date().toISOString().split('T')[0];

            const todayAttendance = attendanceData.filter((record: any) => {
              const recordDate = record.date;
              const hasAttended =
                record.status === 'Present' ||
                record.status === 'Punctual' ||
                record.status === 'Late' ||
                record.status === 'Early';

              return recordDate === today && hasAttended;
            });

            const uniqueEmployeesToday = new Set(
              todayAttendance.map((record: any) => record.emp_id)
            );
            presentCount = uniqueEmployeesToday.size;

            this.stats.totalAttendanceDisplay = `${presentCount}/${totalEmployees}`;
          } else {
            this.stats.totalAttendanceDisplay = `0/${totalEmployees}`;
          }
        } else {
          this.stats.totalAttendanceDisplay = `0/${this.stats.totalEmployees || 0}`;
        }
      },
      error: (err) => {
        console.error('Error fetching today attendance count:', err);
        this.stats.totalAttendanceDisplay = `0/${this.stats.totalEmployees || 0}`;
      }
    });
  }

  getAllAttendance(): void {
    const today = new Date();
    const year = today.getFullYear();
    const month = (`0` + (today.getMonth() + 1)).slice(-2);
    const day = (`0` + today.getDate()).slice(-2);
    const formattedDate = `${year}-${month}-${day}`;

    const params: any = { date: formattedDate };
    if (this.filterName) params.name = this.filterName;
    if (this.filterMonth) params.month = this.filterMonth;
    if (this.filterYear) params.year = this.filterYear;

    this.ManagerService.getAllEmployeeAttendance(params).subscribe({
      next: (res) => {
        if (res.status === 'Success' && res.team_section?.data) {
          this.teamAttendance = res.team_section.data;
          this.filteredTeamAttendance = [...this.teamAttendance];

          const todaysAttendance = this.teamAttendance.filter(item => item.date === formattedDate);
          this.stats.totalAttendance = todaysAttendance.length;

          this.updateAttendanceDisplay();
        }
      },
      error: (err) => {
        this.toastr.error(this.teamLeadMessages.fetch_attendance_failed || 'Error fetching attendance.', 'Error');
        this.teamAttendance = [];
        this.filteredTeamAttendance = [];
      },
    });
  }

  applyFilters(): void {
    let filtered = [...this.teamUsers];
    const searchTermLower = this.searchTerm.toLowerCase().trim();
    const empIdLower = this.empIdFilter.toLowerCase().trim();
    const nameLower = this.nameFilter.toLowerCase().trim();

    // Filter by selected employees from dropdown
    if (this.selectedEmployees.length > 0) {
      const selectedIds = new Set(this.selectedEmployees.map(e => e.emp_id));
      filtered = filtered.filter((user: any) => selectedIds.has(user.emp_id));
    }

    if (searchTermLower) {
      filtered = filtered.filter(user =>
        user.emp_name?.toLowerCase().includes(searchTermLower) ||
        user.emp_id?.toLowerCase().includes(searchTermLower) ||
        user.email?.toLowerCase().includes(searchTermLower) ||
        user.role?.toLowerCase().includes(searchTermLower)
      );
    }
    if (empIdLower) {
      filtered = filtered.filter(user => user.emp_id?.toLowerCase().includes(empIdLower));
    }
    if (nameLower) {
      filtered = filtered.filter(user => user.emp_name?.toLowerCase().includes(nameLower));
    }
    this.filteredTeamUsers = filtered;
    this.currentPage = 1;
  }

  clearFilters(): void {
    this.empIdFilter = '';
    this.nameFilter = '';
    this.searchTerm = '';
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.filteredTeamUsers = [...this.teamUsers];
    this.currentPage = 1;
  }

  fetchAllEmployeesLateData(): void {
    this.isLoadingAllEmployees = true;
    this.allEmployeesError = '';
    this.attendanceService.getAllLateArrivals().subscribe({
      next: (response) => {
        if (response && response.status === 'Success') {
          if (response.team_section) {
            this.stats.totalLateArrival = response.team_section.total_count || 0;
          }
          const teamEmployees = response.team_section?.employees || [];
          this.teamEmployeesLateData = teamEmployees.map((e: any) => ({
            employee_id: e.employee_id || e.emp_id || e.id,
            name: e.employee_name || e.name || e.emp_name || 'Unknown',
            department: e.department || e.dept || 'N/A',
            total_late_arrivals: e.late_count || e.total_late_arrivals || 0,
            total_late_minutes: e.total_late_minutes || 0,
            average_late_minutes: Number(e.average_late_minutes) || 0,
            late_arrival_percentage: Number(e.late_arrival_percentage) || 0,
            late_arrivals_details: e.late_arrivals || [],
          }));
          this.filteredTeamEmployeesLateData = [...this.teamEmployeesLateData];
        } else {
          this.allEmployeesError = this.teamLeadMessages.no_server_data || 'No data received from server';
          this.toastr.info(this.allEmployeesError);
          this.teamEmployeesLateData = [];
          this.filteredTeamEmployeesLateData = [];
        }
        this.isLoadingAllEmployees = false;
      },
      error: (err) => {
        this.isLoadingAllEmployees = false;
        this.allEmployeesError = this.teamLeadMessages.load_data_failed || 'Failed to load data. Please try again.';
        this.toastr.error(this.allEmployeesError, 'Error');
        this.teamEmployeesLateData = [];
        this.filteredTeamEmployeesLateData = [];
      },
    });
  }

  loadLeaveStatus(): void {
    this.ManagerService.getAllLeavesByStatus('approved').subscribe({
      next: (res) => {
        this.leaveReportApprovedTeam = res.team_section?.data || [];
        this.filteredApprovedTeam = [...this.leaveReportApprovedTeam];
        if (res.team_section) {
          this.stats.totalApprovedLeaves = res.team_section.total_count || 0;
        }
        this.updateTotalLeaveRequests();
      },
      error: (err) => this.toastr.error(this.teamLeadMessages.leaves_fetch_error_approved || 'Failed to load approved leaves.', 'Error'),
    });

    this.ManagerService.getAllLeavesByStatus('rejected').subscribe({
      next: (res) => {
        this.leaveReportRejectedTeam = res.team_section?.data || [];
        this.filteredRejectedTeam = [...this.leaveReportRejectedTeam];
        if (res.team_section) {
          this.stats.totalRejectedLeaves = res.team_section.total_count || 0;
        }
        this.updateTotalLeaveRequests();
      },
      error: (err) => this.toastr.error(this.teamLeadMessages.leaves_fetch_error_rejected || 'Failed to load rejected leaves.', 'Error'),
    });

    this.ManagerService.getAllLeavesByStatus('pending').subscribe({
      next: (res) => {
        this.leaveReportPendingTeam = res.team_section?.data || [];
        this.filteredPendingTeam = [...this.leaveReportPendingTeam];
        if (res.team_section) {
          this.stats.totalPendingLeaves = res.team_section.total_count || 0;
        }
        this.updateTotalLeaveRequests();
      },
      error: (err) => this.toastr.error(this.teamLeadMessages.leaves_fetch_error_pending || 'Failed to load pending leaves.', 'Error'),
    });
  }

  private updateTotalLeaveRequests(): void {
    this.stats.totalLeaveRequests =
      (this.stats.totalApprovedLeaves || 0) +
      (this.stats.totalRejectedLeaves || 0) +
      (this.stats.totalPendingLeaves || 0);
  }

  fetchRegulations(): void {
    if (this.isBrowser && this.userId) {
      this.ManagerService.getRegulations(this.userId).subscribe({
        next: (response) => {
          this.regulationsTeam = response.team_section?.data || [];
          this.teamRegulationCount = response.team_section?.total_count || 0;
          this.calculateRegulationStats(); // Recalculate stats with new data
          this.applyRegulationFilters();
        },
        error: (error) => {
          this.toastr.error(this.teamLeadMessages.regulations_fetch_error || 'Error fetching regulations.', 'Error');
          this.regulationsTeam = [];
          this.teamRegulationCount = 0;
          this.calculateRegulationStats(); // Reset stats on error
        },
      });
    } else {
      this.toastr.warning(this.teamLeadMessages.user_id_missing || 'User ID not available to fetch regulations.');
    }
  }

  calculateRegulationStats(): void {
    const stats = {
      pendingCount: 0, approvedCount: 0, rejectedCount: 0, totalCount: 0,
      attendancePending: 0, attendanceApproved: 0, attendanceRejected: 0, attendanceTotal: 0,
      leavePending: 0, leaveApproved: 0, leaveRejected: 0, leaveTotal: 0,
    };

    for (const reg of this.regulationsTeam) {
      stats.totalCount++;
      if (reg.regulation_status === 'Pending') stats.pendingCount++;
      else if (reg.regulation_status === 'Approved') stats.approvedCount++;
      else if (reg.regulation_status === 'Rejected') stats.rejectedCount++;

      if (reg.type === 'attendance') {
        stats.attendanceTotal++;
        if (reg.regulation_status === 'Pending') stats.attendancePending++;
        else if (reg.regulation_status === 'Approved') stats.attendanceApproved++;
        else if (reg.regulation_status === 'Rejected') stats.attendanceRejected++;
      } else if (reg.type === 'leave') {
        stats.leaveTotal++;
        if (reg.regulation_status === 'Pending') stats.leavePending++;
        else if (reg.regulation_status === 'Approved') stats.leaveApproved++;
        else if (reg.regulation_status === 'Rejected') stats.leaveRejected++;
      }
    }
    this.regulationStats = stats;
  }

  selectRegulationCategory(category: 'attendance' | 'leave'): void {
    this.selectedRegulationCategory = category;
    this.regulationSearchTerm = '';
    this.applyRegulationFilters();
  }

  selectRegulationTab(tab: 'pending' | 'approved' | 'rejected'): void {
    this.selectedRegulationTab = tab;
    this.regulationSearchTerm = '';
    this.applyRegulationFilters();
  }

  applyRegulationFilters(): void {
    this.filteredRegulationsTeam = this.regulationsTeam.filter((regulation) => {
      const categoryMatch = regulation.type === this.selectedRegulationCategory;
      const statusMatch = regulation.regulation_status.toLowerCase() === this.selectedRegulationTab;

      let searchMatch = true;
      if (this.selectedEmployees.length > 0) {
        const selectedNames = new Set(this.selectedEmployees.map(e => e.emp_name?.toLowerCase()));
        searchMatch = regulation.emp_name && selectedNames.has(regulation.emp_name.toLowerCase());
      }

      /*
      const searchMatch =
        !this.regulationSearchTerm ||
        regulation.emp_name?.toLowerCase().includes(this.regulationSearchTerm.toLowerCase()) ||
        regulation.emp_id?.toLowerCase().includes(this.regulationSearchTerm.toLowerCase());
      */

      return categoryMatch && statusMatch && searchMatch;
    });
  }

  clearRegulationFilters(): void {
    this.regulationSearchTerm = '';
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.applyRegulationFilters();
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
    const data = this.filteredTeamUsers.map((user: any, index: number) => ({
      'S.No': index + 1, 'Employee ID': user.emp_id || '', Name: user.emp_name || '',
      Email: user.email || '', Role: user.role || '',
    }));
    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const workbook: XLSX.WorkBook = { Sheets: { Employees: worksheet }, SheetNames: ['Employees'] };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    FileSaver.saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `employees_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadAsPDF(event: Event): void {
    event.preventDefault();
    const dataToExport = this.filteredTeamUsers;
    if (!dataToExport || dataToExport.length === 0) {
      this.toastr.info(this.teamLeadMessages.no_employee_export || 'No employee data available to export.'); return;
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
      bodyStyles: { fontSize: 10, halign: 'left', valign: 'middle' },
    });
    doc.save('Employee_Details_Report.pdf');
  }

  downloadAttendanceAsExcel(): void {
    const data = this.filteredTeamAttendance.map((row: any, index: number) => ({
      'S.No': index + 1, Date: row.date || '', Name: row.name || '', 'Emp ID': row.emp_id || '',
      'Check-in': row.checkin || '', 'Check-out': row.checkout || '',
      'Worked Hours': row.worked_hours || '',
      'Break Time': row.break_time || '-',
      Status: row.status || '',
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = { Sheets: { Attendance: worksheet }, SheetNames: ['Attendance'] };
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    FileSaver.saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `Attendance_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  downloadAttendanceAsPDF(): void {
    const doc = new jsPDF();
    doc.text('Employee Attendance Report', 14, 15);
    const headers = [['S.No', 'Date', 'Name', 'Emp ID', 'Check-in', 'Check-out', 'Worked Hours', 'Break Time', 'Status']];
    const rows = this.filteredTeamAttendance.map((row: any, index: number) => [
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
    const modalRef = this.modalservice.open(this.lateArrivalModal, { size: 'xl' });
    this.isLateArrivalModalOpen = true;
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.lateArrivalsSearchTerm = '';
    this.fetchAllEmployeesLateData();

    modalRef.result.then(
      () => { this.isLateArrivalModalOpen = false; },
      () => { this.isLateArrivalModalOpen = false; }
    );
  }

  openEmployeePopup(): void {
    this.showEmployeePopup = true;
    this.selectedEmployees = []; // Reset selected employees
    this.isEmployeeDropdownOpen = false; // Reset dropdown state
    this.employeeSearchText = ''; // Reset dropdown search
    this.clearFilters();
  }

  closeEmployeePopup(): void { this.showEmployeePopup = false; }

  openAttendanceModal(): void {
    this.showAttendanceModal = true;
    this.selectedEmployees = []; // Reset selected employees
    this.isEmployeeDropdownOpen = false; // Reset dropdown state
    this.employeeSearchText = ''; // Reset dropdown search
    this.getAllAttendance();
  }

  closeAttendanceModal(): void { this.showAttendanceModal = false; }

  applyAttendanceFilter(): void {
    let filtered = [...this.teamAttendance];

    // Filter by selected employees from dropdown
    if (this.selectedEmployees.length > 0) {
      const selectedNames = new Set(this.selectedEmployees.map(e => e.emp_name?.toLowerCase()));
      // Also match by ID if needed, but attendance usually has Name and Emp ID.
      // Using Name for consistency with other filters or Emp ID if available in attendance data.
      // Assuming attendance data has emp_id or name.
      filtered = filtered.filter((att) => att.name && selectedNames.has(att.name.toLowerCase()));
    }

    // if (this.filterName) {
    //   const nameLower = this.filterName.toLowerCase();
    //   filtered = filtered.filter((att) => att.name?.toLowerCase().includes(nameLower));
    // }

    if (this.filterMonth) {
      filtered = filtered.filter((att) => new Date(att.date).getMonth() + 1 === +this.filterMonth);
    }
    if (this.filterYear) {
      filtered = filtered.filter((att) => new Date(att.date).getFullYear() === +this.filterYear);
    }
    this.filteredTeamAttendance = filtered;
  }

  clearAttendanceFilters(): void {
    this.filterName = '';
    this.filterMonth = '';
    this.filterYear = '';
    this.filteredTeamAttendance = [...this.teamAttendance];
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
    this.filteredTeamEmployeesLateData = this.teamEmployeesLateData.filter((employee: any) => {
      if (!employee) return false;
      if (this.lateArrivalsSearchTerm) {
        const searchTerm = this.lateArrivalsSearchTerm.toLowerCase();
        let matches = false;
        switch (this.lateArrivalsFilterBy) {
          case 'name':
            matches = employee.name?.toLowerCase().includes(searchTerm);
            break;
          case 'department':
            matches = employee.department?.toLowerCase().includes(searchTerm);
            break;
        }
        if (!matches) return false;
      }

      // Filter by selected employees
      if (this.selectedEmployees.length > 0) {
        const selectedIds = new Set(this.selectedEmployees.map(e => e.emp_id));
        if (!selectedIds.has(employee.employee_id)) {
          return false;
        }
      }

      return true;
    }
    );
  }

  clearLateArrivalsFilters(): void {
    this.lateArrivalsSearchTerm = '';
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.lateArrivalsCurrentPage = 1;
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
    if (!this.filteredTeamEmployeesLateData || this.filteredTeamEmployeesLateData.length === 0) {
      this.toastr.info(this.teamLeadMessages.no_data_export || 'No data available to export.'); return;
    }
    const rows = this.filteredTeamEmployeesLateData.map((e: any, i: number) => ({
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
    FileSaver.saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `Team_Late_Arrivals_Report.xlsx`);
  }

  downloadAllEmployeesLatePDF(): void {
    if (!this.filteredTeamEmployeesLateData || this.filteredTeamEmployeesLateData.length === 0) {
      this.toastr.info(this.teamLeadMessages.no_data_export || 'No data available to export.'); return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Team Late Arrivals Report', 14, 15);
    const headers = [['S.No', 'Employee ID', 'Name', 'Department', 'Late Days', 'Total Late Time', 'Average Late Time', 'Late %', 'Trend']];
    const rows = this.filteredTeamEmployeesLateData.map((e: any, i: number) => [
      i + 1, e.employee_id || 'N/A', e.name || 'Unknown', e.department || 'N/A', this.getLateArrivalCount(e),
      this.formatLateDuration(e.total_late_minutes || 0), this.formatLateDuration(e.average_late_minutes || 0),
      `${(e.late_arrival_percentage || 0).toFixed(1)}%`, this.getEmployeeLatePercentageTrend(e.late_arrival_percentage || 0),
    ]);
    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left' },
    });
    doc.save('Team_Late_Arrivals_Report.pdf');
  }

  filterLeaves(category: string) {
    let listToFilter: any[] = [];
    if (category === 'approved') listToFilter = this.leaveReportApprovedTeam;
    else if (category === 'rejected') listToFilter = this.leaveReportRejectedTeam;
    else if (category === 'pending') listToFilter = this.leaveReportPendingTeam;

    let filtered = listToFilter;

    // Filter by selected employees
    if (this.selectedEmployees.length > 0) {
      const selectedNames = new Set(this.selectedEmployees.map(e => e.emp_name?.toLowerCase()));
      filtered = filtered.filter(item => item.name && selectedNames.has(item.name.toLowerCase()));
    }

    /*
    if (category === 'approved') {
      const term = this.approvedSearch.toLowerCase();
      filtered = filtered.filter((item) => item.name.toLowerCase().includes(term));
    } else if (category === 'rejected') {
      const term = this.rejectedSearch.toLowerCase();
      filtered = filtered.filter((item) => item.name.toLowerCase().includes(term));
    } else if (category === 'pending') {
      const term = this.pendingSearch.toLowerCase();
      filtered = filtered.filter((item) => item.name.toLowerCase().includes(term));
    }
    */

    if (category === 'approved') this.filteredApprovedTeam = filtered;
    else if (category === 'rejected') this.filteredRejectedTeam = filtered;
    else if (category === 'pending') this.filteredPendingTeam = filtered;
  }

  clearFilter(category: string) {
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';

    if (category === 'approved') {
      this.approvedSearch = ''; this.filteredApprovedTeam = [...this.leaveReportApprovedTeam];
    } else if (category === 'rejected') {
      this.rejectedSearch = ''; this.filteredRejectedTeam = [...this.leaveReportRejectedTeam];
    } else if (category === 'pending') {
      this.pendingSearch = ''; this.filteredPendingTeam = [...this.leaveReportPendingTeam];
    }
  }

  download(category: string, format: 'excel' | 'pdf') {
    let data: any[] = [];
    if (category === 'approved') data = this.filteredApprovedTeam;
    else if (category === 'rejected') data = this.filteredRejectedTeam;
    else if (category === 'pending') data = this.filteredPendingTeam;

    if (data.length === 0) { this.toastr.info(this.teamLeadMessages.no_data_download || 'No data to download.'); return; }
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
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.loadLeaveStatus();
  }

  closeLeavePopup(): void {
    this.showLeavePopup = false;
    this.selectedEmployees = [];
  }

  openRegulationPopup(): void {
    this.showRegulationPopup = true;
    this.selectedEmployees = [];
    this.isEmployeeDropdownOpen = false;
    this.employeeSearchText = '';
    this.fetchRegulations();
  }

  closeRegulationPopup(): void {
    this.showRegulationPopup = false;
    this.selectedEmployees = [];
    this.regulationSearchTerm = '';
    this.selectedRegulationCategory = 'attendance';
    this.selectedRegulationTab = 'pending';
  }

  downloadRegulationsAsPDF(): void {
    if (this.filteredRegulationsTeam.length === 0) { this.toastr.info(this.teamLeadMessages.no_regulation_export || 'No regulation data available to export.'); return; }
    const doc = new jsPDF('landscape');
    doc.setFontSize(16);
    doc.text('Regulation Approval Report', 14, 15);
    let headers: string[][] = [];
    let rows: any[][] = [];
    if (this.selectedRegulationCategory === 'attendance') {
      headers = [['S.No', 'Employee ID', 'Name', 'Date', 'Checkin', 'Checkout', 'Regulation Status', 'Reason']];
      rows = this.filteredRegulationsTeam.map((r: any, i: number) => [
        i + 1, r.emp_id || '', r.emp_name || '', r.regulation_date ? new Date(r.regulation_date).toLocaleDateString('en-IN') : '',
        r.checkin || '', r.checkout || '', r.regulation_status || '', r.reason || '',
      ]);
    } else if (this.selectedRegulationCategory === 'leave') {
      headers = [['S.No', 'Employee ID', 'Name', 'Leave Type', 'From', 'To', 'Days', 'Regulation Status', 'Reason']];
      rows = this.filteredRegulationsTeam.map((r: any, i: number) => [
        i + 1, r.emp_id || '', r.emp_name || '', r.type || '',
        r.from ? new Date(r.from).toLocaleDateString('en-IN') : '',
        r.to ? new Date(r.to).toLocaleDateString('en-IN') : '',
        r.days || '', r.regulation_status || '', r.reason || '',
      ]);
    }

    autoTable(doc, {
      head: headers, body: rows, startY: 20, theme: 'striped',
      headStyles: { fillColor: [0, 70, 243], textColor: [255, 255, 255], halign: 'left' },
      bodyStyles: { fontSize: 10, halign: 'left', valign: 'middle' },
    });
    doc.save('Regulation_Approval_Report.pdf');
  }

  downloadRegulationsAsExcel(): void {
    if (this.filteredRegulationsTeam.length === 0) { this.toastr.info(this.teamLeadMessages.no_regulation_export || 'No regulation data available to export.'); return; }
    const data = this.filteredRegulationsTeam.map((r: any, i: number) => {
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


  // --- NEW METHODS FOR TASK ASSIGNMENT ---
  loadProjectTeams(): void {

    const payload = {
      action: 'get_teams_by_lead',
      user_id: this.userId
    };

    this.projectService.sendRequest(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success') {

          // TL details
          this.teamLeadName = res.team_lead_name || '';

          // Members under TL (each contains "projects")
          this.projectTeamMembers = res.data || [];

          // TL projects
          this.managerProjects = res.team_lead_projects || [];

          this.stats.totalTasks = this.managerProjects.filter((p: any) => p.status === 'Pending').length;

          // Group members by project
          this.groupedProjects = this.groupProjects(this.projectTeamMembers);
        }
      },
      error: (err) => {
        console.error("Failed to load TL projects", err);
      }
    });
  }



  groupProjects(teams: any[]): any[] {
    if (!teams || teams.length === 0) return [];

    const projectsMap = new Map<number, any>();

    for (const member of teams) {

      if (!member.projects || member.projects.length === 0) continue;

      for (const project of member.projects) {

        const projectId = project.project_id;

        // Create project entry if not exist
        if (!projectsMap.has(projectId)) {
          projectsMap.set(projectId, {
            project_id: project.project_id,
            project_name: project.project_name,
            project_manager_id: project.project_manager_id,
            project_manager_name: project.project_manager_name,
            start_date: project.start_date,
            deadline: project.deadline,
            status: project.status,
            members: []
          });
        }

        const projectData = projectsMap.get(projectId);

        // Avoid duplicate members
        const exists = projectData.members.some(
          (m: any) => m.web_user_id === member.web_user_id
        );

        if (!exists) {
          projectData.members.push({
            web_user_id: member.web_user_id,
            emp_name: member.emp_name,
            emp_id: member.emp_id,
            designation: member.designation,
            department: member.department,
            profile_photo: member.profile_photo
          });
        }
      }
    }

    return Array.from(projectsMap.values());
  }



  openTaskAssignPopup(): void {
    this.loadProjectTeams(); // Refresh data on open
    this.showTaskAssignPopup = true;
  }

  closeTaskAssignPopup(): void {
    this.showTaskAssignPopup = false;
  }

  openCreateTaskForm(project: any, member: any): void {
    this.selectedProject = project;
    this.selectedMember = member;

    // Get manager details from the project (now from projects table)
    this.selectedProjectManagerId = project.project_manager_id;
    this.selectedProjectManagerName = project.project_manager_name;

    // Reset the form and set values
    this.createTaskForm.reset({
      title: '',
      description: '',
      priority: '',
      due_date: '',
      estimated_hours: null,
      weight: null,
      reviewer: this.selectedProjectManagerName || 'Manager not assigned',
      approver: this.userName,
    });

    this.showCreateTaskPopup = true;
  }
  closeCreateTaskPopup(): void {
    this.showCreateTaskPopup = false;
    this.selectedProject = null;
    this.selectedMember = null;
  }
  onCreateTaskSubmit(): void {
    // Validate using rawValue
    if (this.createTaskForm.invalid) {
      this.toastr.warning(this.teamLeadMessages.fill_required_fields || 'Please fill in all required fields.');
      this.createTaskForm.markAllAsTouched();
      return;
    }

    if (!this.selectedProject || !this.selectedMember) {
      this.toastr.error(this.teamLeadMessages.project_member_select_error || 'No project or member selected. Please close and retry.');
      return;
    }

    this.isLoading = true;

    const formValue = this.createTaskForm.getRawValue();

    // 📌 FINAL PAYLOAD FOR BACKEND
    const payload = {
      action: "create_task",

      title: formValue.title,
      description: formValue.description,
      priority: formValue.priority,
      due_date: formValue.due_date,
      estimated_hours: formValue.estimated_hours,
      weight: formValue.weight,

      // Reviewer & Approver
      reviewer: formValue.reviewer,                // TEXT
      reviewer_id: this.selectedProjectManagerId,  // ID from project
      approver: formValue.approver,                // TEXT
      approver_id: this.userId,                    // Team Lead ID

      // Project details
      project_id: this.selectedProject.project_id,
      project_name: this.selectedProject.project_name,

      // Assigned To
      assigned_to_id: this.selectedMember.web_user_id,
      assigned_to_name: this.selectedMember.emp_name,

      // Assigned By (TL)
      assigned_by_id: this.userId,
      assigned_by_name: this.userName,

      status: "Pending"
    };


    this.projectService.sendRequest(payload).subscribe({
      next: (res) => {
        this.isLoading = false;

        if (res.status === 'Success') {
          this.toastr.success(this.teamLeadMessages.task_assign_success || 'Task assigned successfully!');
          this.closeCreateTaskPopup();
        } else {
          // Backend validation errors
          if (res.errors) {
            let errorMsg = (this.teamLeadMessages.validation_failed_prefix || 'Validation failed: ');
            for (const key in res.errors) {
              errorMsg += `${res.errors[key].join(', ')} `;
            }
            this.toastr.error(errorMsg);
          } else {
            this.toastr.error(res.message || this.teamLeadMessages.task_assign_failed || 'Failed to assign task.');
          }
        }
      },

      error: (err) => {
        this.isLoading = false;

        if (err.error && err.error.errors) {
          let errorMsg = (this.teamLeadMessages.submission_failed_prefix || 'Submission failed: ');
          for (const key in err.error.errors) {
            errorMsg += `${err.error.errors[key].join(', ')} `;
          }
          this.toastr.error(errorMsg, 'Validation Error');
        } else {
          this.toastr.error(this.teamLeadMessages.task_assign_error || 'An error occurred while assigning the task.');
        }

        console.error(err);
      }
    });
  }
  loadTaskCount(): void {
    const payload = { action: 'get_task_count', status: 'Pending' };

    this.projectService.sendRequest(payload).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.stats.totalTasks = res.total_tasks || 0;
        }
      },
      error: (err) => {
        console.error("Failed to load task count", err);
      }
    });
  }
}
