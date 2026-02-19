import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

// Type definitions - Added 'saturday' to ShiftType
type ShiftType = 'general' | 'morning' | 'afternoon' | 'night' | 'saturday';
type SaturdayType = 'general' | 'odd' | 'even' | 'all';

interface ShiftConfig {
  start: string;
  end: string;
  icon: string;
}

interface SaturdayConfig {
  type: SaturdayType;
  label: string;
  description: string;
  icon: string;
}

// Interface definitions
interface Employee {
  id: number;
  name: string;
  email: string;
  emp_id?: string;
  web_user_id?: number;
  department: string;
}

interface Department {
  id: number;
  name: string;
  employees: Employee[];
}

interface ScheduleEmployee {
  id: number;
  name: string;
  emp_id: string;
  web_user_id: number;
  schedule_id: number;
}

interface SaturdayScheduleInfo {
  dates: string[];
  count: number;
  type: SaturdayType;
  description: string;
}

interface ShiftSchedule {
  id?: number;
  department: string;
  shiftType: string;
  shiftStart: string;
  shiftEnd: string;
  startDate: string;
  endDate: string;
  employees: ScheduleEmployee[];
  employeeCount: number;
  schedule_ids?: number[];
  team_name?: string;
  saturday_type?: SaturdayType;
  saturday_dates?: string[];
}

@Component({
  selector: 'app-admin-schedule',
  standalone: false,
  templateUrl: './admin-schedule.component.html',
  styleUrl: './admin-schedule.component.scss'
})
export class AdminScheduleComponent implements OnInit {
  scheduleForm: FormGroup;
  filterPeriod: 'week' | 'month' | 'year' = 'week';
  selectedShift: ShiftType = 'general';
  selectedSaturdayType: SaturdayType = 'general';
  useCustomTime = false;
  showSaturdayOptions = false;
  includeSaturdays = false; // Added missing property
  saturdayScheduleInfo: SaturdayScheduleInfo | null = null;

  department!: '';

  // Filter properties
  filterDepartment = '';
  filterShiftType = '';

  adminUserId!: number;

  // Shift configurations - Added saturday configuration
  private shiftConfigs: Record<ShiftType, ShiftConfig> = {
    general: { start: '09:00', end: '17:00', icon: 'fas fa-clock' },
    morning: { start: '06:00', end: '14:00', icon: 'fas fa-sun' },
    afternoon: { start: '14:00', end: '22:00', icon: 'fas fa-cloud-sun' },
    night: { start: '22:00', end: '06:00', icon: 'fas fa-moon' },
    saturday: { start: '09:00', end: '17:00', icon: 'fas fa-calendar-week' }
  };

  // Saturday configurations - Fixed 'odd' label
  private saturdayConfigs: Record<SaturdayType, SaturdayConfig> = {
    general: {
      type: 'general',
      label: 'General Saturday',
      description: 'Regular Saturday shift',
      icon: 'fas fa-calendar-day'
    },
    odd: {
      type: 'odd',
      label: 'Odd Saturday',  // Fixed: was 'odd Saturday'
      description: 'Specific Saturdays (1st, 3rd, 5th)',
      icon: 'fas fa-plus-circle'
    },
    even: {
      type: 'even',
      label: 'Even Saturday',
      description: 'Even Saturdays (2nd, 4th)',
      icon: 'fas fa-calendar-check'
    },
    all: {
      type: 'all',
      label: 'All Saturdays',
      description: 'Every Saturday in date range',
      icon: 'fas fa-calendar'
    }
  };

  // Data properties
  departments: Department[] = [];
  allEmployees: Employee[] = [];
  selectedDepartment: Department | null = null;
  selectedEmployees: number[] = [];
  schedules: ShiftSchedule[] = [];
  loading = false;
  loadingDepartments = false;

  // Edit mode variables
  editMode = false;
  editingSchedule: ShiftSchedule | null = null;
  scheduledEmployeeIds: number[] = [];
  adminScheduleMessages: any = {};

  get filteredSchedules(): ShiftSchedule[] {
    return this.schedules.filter(schedule => {
      const deptMatch = !this.filterDepartment || schedule.department === this.filterDepartment;
      const shiftMatch = !this.filterShiftType || schedule.shiftType === this.filterShiftType;
      return deptMatch && shiftMatch;
    });
  }

  constructor(
    private fb: FormBuilder,
    private webUserEmpService: WebUserEmpService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {

    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;

    this.scheduleForm = this.fb.group({
      departmentId: ['', Validators.required],
      teamName: ['', Validators.required],
      startDate: [this.getInitialDate(), Validators.required],
      endDate: [this.getInitialDate(), Validators.required],
      startTime: [''],
      endTime: [''],
      saturdayType: ['general'] // New field for Saturday type
    });

    this.setupTeamNameValidation();
  }

  ngOnInit(): void {
    const storedAdminId = localStorage.getItem('adminUserId');
    if (storedAdminId) {
      this.adminUserId = parseInt(storedAdminId, 10);
    }
    this.globalMessageService.messages$.subscribe(messages => {
      this.adminScheduleMessages = messages.admin_schedule || {};
    });

    this.selectedShift = 'general';
    this.setDefaultShiftTimes();
    this.looddepartmentsAndEmployees();
    this.loadSchedules();

    // Watch for date changes to update Saturday info
    this.scheduleForm.get('startDate')?.valueChanges.subscribe(() => {
      if (this.includeSaturdays) {
        this.updateSaturdayScheduleInfo();
      }
    });

    this.scheduleForm.get('endDate')?.valueChanges.subscribe(() => {
      if (this.includeSaturdays) {
        this.updateSaturdayScheduleInfo();
      }
    });
  }

  private setupTeamNameValidation(): void {
    this.scheduleForm.get('teamName')?.clearValidators();
    this.scheduleForm.get('teamName')?.updateValueAndValidity();
  }

  private updateTeamNameValidation(): void {
    const teamNameControl = this.scheduleForm.get('teamName');
    if (this.selectedEmployees.length > 0) {
      teamNameControl?.setValidators([Validators.required, Validators.minLength(1)]);
    } else {
      teamNameControl?.clearValidators();
    }
    teamNameControl?.updateValueAndValidity();
  }

  private getInitialDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private setDefaultShiftTimes(): void {
    const config = this.shiftConfigs[this.selectedShift];
    if (config) {
      this.scheduleForm.patchValue({
        startTime: config.start,
        endTime: config.end
      });
    }
  }

  // Added missing method for Saturday toggle
  onSaturdayToggle(checked: boolean): void {
    this.includeSaturdays = checked;
    this.showSaturdayOptions = checked;

    if (checked) {
      this.selectedSaturdayType = 'odd'; // Set default to 'odd'
      this.scheduleForm.patchValue({ saturdayType: 'odd' });
      this.updateSaturdayScheduleInfo();
    } else {
      this.selectedSaturdayType = 'general';
      this.scheduleForm.patchValue({ saturdayType: 'general' });
      this.saturdayScheduleInfo = null;
    }
  }

  // Saturday-specific methods
  private getSaturdaysInRange(startDate: string, endDate: string, type: SaturdayType): string[] {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const saturdays: string[] = [];

    // Find first Saturday
    const current = new Date(start);
    while (current.getDay() !== 6) {
      current.setDate(current.getDate() + 1);
    }

    // Collect all Saturdays in range
    const allSaturdays: { date: Date, weekNumber: number }[] = [];
    let weekCounter = 1;

    while (current <= end) {
      allSaturdays.push({
        date: new Date(current),
        weekNumber: weekCounter
      });
      current.setDate(current.getDate() + 7);
      weekCounter++;
    }

    // Filter based on Saturday type
    let filteredSaturdays: { date: Date, weekNumber: number }[] = [];

    switch (type) {
      case 'general':
      case 'all':
        filteredSaturdays = allSaturdays;
        break;
      case 'odd':
        // Odd weeks (1st, 3rd, 5th)
        filteredSaturdays = allSaturdays.filter(s => s.weekNumber % 2 === 1);
        break;
      case 'even':
        // Even weeks (2nd, 4th)
        filteredSaturdays = allSaturdays.filter(s => s.weekNumber % 2 === 0);
        break;
    }

    return filteredSaturdays.map(s => s.date.toISOString().slice(0, 10));
  }

  private updateSaturdayScheduleInfo(): void {
    const startDate = this.scheduleForm.get('startDate')?.value;
    const endDate = this.scheduleForm.get('endDate')?.value;

    if (startDate && endDate && this.includeSaturdays) {
      const dates = this.getSaturdaysInRange(startDate, endDate, this.selectedSaturdayType);
      const config = this.saturdayConfigs[this.selectedSaturdayType];

      this.saturdayScheduleInfo = {
        dates,
        count: dates.length,
        type: this.selectedSaturdayType,
        description: config.description
      };
    } else {
      this.saturdayScheduleInfo = null;
    }
  }

  // Load departments and employees from backend
  looddepartmentsAndEmployees(): void {
    this.loadingDepartments = true;
    this.webUserEmpService.getWebUserById(this.adminUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success' && response.data.user_data) {
          this.allEmployees = response.data.user_data;
          this.processDepartmentsAndEmployees(response.data.user_data);
        } else {
          this.departments = [];
        }
        this.loadingDepartments = false;
      },
      error: (error) => {
        console.error('Error loading departments and employees:', error);
        this.loadingDepartments = false;
        this.departments = [];
      }
    });
  }

  loadSchedules(): void {
    this.loading = true;

    const payload = { action: "read" };

    this.webUserEmpService.handleScheduleActions(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.schedules = response.data.map((item: any) => ({
            id: item.id,
            department: item.department,
            shiftType: item.shift_status,
            shiftStart: item.shift_start,
            shiftEnd: item.shift_end,
            startDate: item.start_date,
            endDate: item.end_date,
            employees: item.employees || [],
            employeeCount: item.employee_count || 0,
            schedule_ids: item.schedule_ids || [],
            team_name: item.team_name,
            saturday_type: item.saturday_type,
            saturday_dates: item.saturday_dates
          }));

          this.updateScheduledEmployeeIds();
        } else {
          this.schedules = [];
        }
        this.loading = false;
      },
      error: () => {
        this.schedules = [];
        this.loading = false;
      }
    });
  }

  private updateScheduledEmployeeIds(): void {
    this.scheduledEmployeeIds = [];
    this.schedules.forEach(schedule => {
      if (schedule.employees) {
        schedule.employees.forEach(emp => {
          if (!this.scheduledEmployeeIds.includes(emp.id)) {
            this.scheduledEmployeeIds.push(emp.id);
          }
        });
      }
    });
  }

  processDepartmentsAndEmployees(userData: any[]): void {
    const departmentMap = new Map<string, Department>();
    let deptIdCounter = 1;

    userData.forEach((user) => {
      if (user.employee_details && user.employee_details.department) {
        const deptName = user.employee_details.department;

        if (!departmentMap.has(deptName)) {
          departmentMap.set(deptName, {
            id: deptIdCounter++,
            name: deptName,
            employees: []
          });
        }

        const department = departmentMap.get(deptName)!;
        const employee: Employee = {
          id: user.id,
          name: user.employee_details.emp_name,
          email: user.email,
          emp_id: user.employee_details.emp_id,
          web_user_id: user.id,
          department: deptName
        };

        if (!department.employees.find(e => e.id === employee.id)) {
          department.employees.push(employee);
        }
      }
    });

    this.departments = Array.from(departmentMap.values());
  }

  // Event Handlers
  onFilterPeriodChange(period: 'week' | 'month' | 'year'): void {
    this.filterPeriod = period;
    this.loadSchedules();
  }

  onFilterChange(): void {
    // Filters are applied via computed property filteredSchedules
  }

  // Fixed method - Now properly handles 'saturday' shift type
  onShiftTypeChange(shift: ShiftType): void {
    this.selectedShift = shift;
    this.useCustomTime = false;
    this.setDefaultShiftTimes();

    // Handle Saturday shift selection
    if (shift === 'saturday') {
      this.includeSaturdays = true;
      this.showSaturdayOptions = true;
      this.updateSaturdayScheduleInfo();
    } else {
      // Reset Saturday options when other shifts are selected
      this.includeSaturdays = false;
      this.showSaturdayOptions = false;
      this.saturdayScheduleInfo = null;
    }
  }

  onSaturdayTypeChange(saturdayType: SaturdayType): void {
    this.selectedSaturdayType = saturdayType;
    this.scheduleForm.patchValue({ saturdayType: saturdayType });
    this.updateSaturdayScheduleInfo();
  }

  onDepartmentChange(): void {
    const departmentId = this.scheduleForm.get('departmentId')?.value;
    this.selectedDepartment = this.departments.find(d => d.id == departmentId) || null;
    this.selectedEmployees = [];
    this.updateTeamNameValidation();
    this.scheduleForm.patchValue({ teamName: '' });
  }

  onEmployeeToggle(employeeId: number): void {
    if (!this.isEmployeeAvailable(employeeId)) {
      return;
    }

    const index = this.selectedEmployees.indexOf(employeeId);
    if (index > -1) {
      this.selectedEmployees.splice(index, 1);
    } else {
      this.selectedEmployees.push(employeeId);
    }

    this.updateTeamNameValidation();

    if (this.selectedEmployees.length > 0 && !this.scheduleForm.get('teamName')?.value) {
      this.generateDefaultTeamName();
    }

    if (this.selectedEmployees.length === 0) {
      this.scheduleForm.patchValue({ teamName: '' });
    }
  }

  private generateDefaultTeamName(): void {
    if (this.selectedDepartment && this.selectedEmployees.length > 0) {
      let shiftName = this.selectedShift.charAt(0).toUpperCase() + this.selectedShift.slice(1);

      if (this.includeSaturdays) {
        const satConfig = this.saturdayConfigs[this.selectedSaturdayType];
        shiftName = `${shiftName} ${satConfig.label}`;
      }

      const defaultName = `${this.selectedDepartment.name} ${shiftName} Team`;
      this.scheduleForm.patchValue({ teamName: defaultName });
    }
  }

  isEmployeeSelected(employeeId: number): boolean {
    return this.selectedEmployees.includes(employeeId);
  }

  isEmployeeAvailable(employeeId: number): boolean {
    if (this.editMode && this.editingSchedule) {
      const isPartOfEditingSchedule = this.editingSchedule.employees.some(emp => emp.id === employeeId);
      if (isPartOfEditingSchedule) {
        return true;
      }
    }
    return !this.scheduledEmployeeIds.includes(employeeId);
  }

  selectAllEmployees(): void {
    if (this.selectedDepartment) {
      this.selectedEmployees = this.selectedDepartment.employees
        .filter(e => this.isEmployeeAvailable(e.id))
        .map(e => e.id);

      this.updateTeamNameValidation();

      if (this.selectedEmployees.length > 0 && !this.scheduleForm.get('teamName')?.value) {
        this.generateDefaultTeamName();
      }
    }
  }

  clearAllEmployees(): void {
    this.selectedEmployees = [];
    this.updateTeamNameValidation();
    this.scheduleForm.patchValue({ teamName: '' });
  }

  // Form submission
  onSubmit(): void {
    if (this.scheduleForm.invalid || this.selectedEmployees.length === 0 || !this.selectedShift) {
      return;
    }

    this.loading = true;
    const formValues = this.scheduleForm.value;

    // Build employees list
    const employeesPayload = this.selectedEmployees.map(id => {
      const employee = this.allEmployees.find(e => e.id === id);
      return {
        web_user_id: employee?.web_user_id || employee?.id,
        emp_name: employee?.name,
        emp_id: employee?.emp_id,
      };
    });

    // Choose shift time
    let shiftStart, shiftEnd;
    if (this.useCustomTime) {
      shiftStart = formValues.startTime;
      shiftEnd = formValues.endTime;
    } else {
      const config = this.shiftConfigs[this.selectedShift];
      shiftStart = config.start;
      shiftEnd = config.end;
    }

    // Base payload
    const payload: any = {
      employees: employeesPayload,
      team_name: formValues.teamName,
      shift_status: this.selectedShift,
      shift_start: shiftStart,
      shift_end: shiftEnd,
      start_date: formValues.startDate,
      end_date: formValues.endDate,
    };

    // Add Saturday info only if enabled
    if (this.includeSaturdays) {
      payload.include_saturdays = true;
      payload.saturday_type = this.selectedSaturdayType;
      payload.saturday_dates = this.saturdayScheduleInfo?.dates || [];
    }

    // --- CREATE OR UPDATE ---
    if (this.editMode && this.editingSchedule?.schedule_ids) {
      payload.action = "update";
      payload.schedule_id = this.editingSchedule.schedule_ids[0];
    } else {
      payload.action = "create";
    }

    // Call single service
    this.webUserEmpService.handleScheduleActions(payload).subscribe({
      next: (response) => {
        this.handleSubmitSuccess();
      },
      error: (error) => {
        this.loading = false;
        this.toastr.error(
          (this.adminScheduleMessages.submit_error || 'Error: ') + (error.error?.message || error.message),
          'Error'
        );
      }
    });
  }


  private handleSubmitSuccess(): void {
    this.loadSchedules();
    this.resetForm();
    this.loading = false;
    const msg = this.editMode
      ? (this.adminScheduleMessages.update_success || 'schedule updated successfully!')
      : (this.adminScheduleMessages.assign_success || 'schedule created successfully!');
    this.toastr.success(msg, 'Success');

  }

  resetForm(): void {
    this.scheduleForm.reset();
    this.scheduleForm.patchValue({
      startDate: this.getInitialDate(),
      endDate: this.getInitialDate(),
      teamName: '',
      saturdayType: 'general'
    });
    this.selectedDepartment = null;
    this.selectedEmployees = [];
    this.selectedShift = 'general';
    this.selectedSaturdayType = 'general';
    this.useCustomTime = false;
    this.showSaturdayOptions = false;
    this.includeSaturdays = false; // Reset Saturday inclusion
    this.editMode = false;
    this.editingSchedule = null;
    this.saturdayScheduleInfo = null;
    this.setDefaultShiftTimes();
    this.updateTeamNameValidation();
  }

  editSchedule(schedule: ShiftSchedule): void {
    this.editMode = true;
    this.editingSchedule = schedule;

    const department = this.departments.find(d => d.name === schedule.department);
    if (department) {
      this.selectedDepartment = department;
      this.selectedShift = schedule.shiftType as ShiftType;

      // Check if this is a Saturday schedule
      if (schedule.saturday_type) {
        this.includeSaturdays = true;
        this.showSaturdayOptions = true;
        this.selectedSaturdayType = schedule.saturday_type;
      }

      const defaultConfig = this.shiftConfigs[schedule.shiftType as ShiftType];
      const useCustom = defaultConfig ?
        (defaultConfig.start !== schedule.shiftStart || defaultConfig.end !== schedule.shiftEnd) : true;

      this.scheduleForm.patchValue({
        departmentId: department.id,
        teamName: schedule.team_name || '',
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        startTime: schedule.shiftStart,
        endTime: schedule.shiftEnd,
        saturdayType: schedule.saturday_type || 'general'
      });

      this.useCustomTime = useCustom;
      this.selectedEmployees = schedule.employees.map(emp => emp.id);

      this.updateTeamNameValidation();
      this.updateSaturdayScheduleInfo();

      this.scheduledEmployeeIds = this.schedules
        .filter(s => s.id !== schedule.id)
        .flatMap(s => s.employees.map(e => e.id));
    }
  }

  deleteSchedule(schedule: ShiftSchedule): void {
    this.loading = true;

    const payload = {
      action: "delete",
      type: "bulk",
      schedule_ids: schedule.schedule_ids || [schedule.id]
    };

    this.webUserEmpService.handleScheduleActions(payload).subscribe({
      next: () => {
        this.toastr.success(this.adminScheduleMessages.delete_success || "Schedule deleted successfully!", "Success");
        this.loadSchedules();
      },
      error: (error) => {
        this.loading = false;
        this.toastr.error(
          (this.adminScheduleMessages.delete_error || 'Error deleting schedule: ') + (error.error?.message || error.message),
          "Error"
        );
      }
    });
  }


  moveEmployeeToShift(
    employee: ScheduleEmployee,
    newShift: ShiftType,
    currentSchedule: ShiftSchedule
  ): void {

    const newShiftConfig = this.shiftConfigs[newShift];
    if (!newShiftConfig) {
      console.error("Invalid shift type:", newShift);
      return;
    }

    this.loading = true;

    const payload = {
      action: "move",
      schedule_id: employee.schedule_id,
      new_shift_status: newShift,
      new_shift_start: newShiftConfig.start,
      new_shift_end: newShiftConfig.end,
      start_date: currentSchedule.startDate,
      end_date: currentSchedule.endDate
    };

    this.webUserEmpService.handleScheduleActions(payload).subscribe({
      next: () => {
        this.toastr.success(
          this.adminScheduleMessages.move_success || `Employee ${employee.name} moved to ${newShift} shift successfully!`,
          "Success"
        );
        this.loadSchedules();
      },
      error: (error) => {
        this.loading = false;
        this.toastr.error(
          (this.adminScheduleMessages.move_error || 'Error moving employee: ') + (error.error?.message || error.message),
          "Error"
        );
      }
    });
  }


  // Utility methods
  getShiftIcon(shiftType: string): string {
    const config = this.shiftConfigs[shiftType as ShiftType];
    return config ? config.icon : 'fas fa-clock';
  }

  getShiftDefaultTime(shiftType: string): [string, string] {
    const config = this.shiftConfigs[shiftType as ShiftType];
    return config ? [config.start, config.end] : ['', ''];
  }

  getEmployeeNames(employees: ScheduleEmployee[]): string {
    return employees.map(emp => emp.name).join(', ');
  }

  // Saturday utility methods
  getSaturdayConfig(type: SaturdayType): SaturdayConfig {
    return this.saturdayConfigs[type];
  }

  formatSaturdayDates(dates: string[]): string {
    return dates.map(date => new Date(date).toLocaleDateString()).join(', ');
  }

  getOrdinalSuffix(num: number): string {
    const j = num % 10;
    const k = num % 100;
    if (j == 1 && k != 11) {
      return "st";
    }
    if (j == 2 && k != 12) {
      return "nd";
    }
    if (j == 3 && k != 13) {
      return "rd";
    }
    return "th";
  }
}
