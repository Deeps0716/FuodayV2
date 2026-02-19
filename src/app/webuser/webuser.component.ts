import { Component, Inject, OnInit } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';
import { WebuserService } from '../servicesFiles/webuser.service';
import { ProfileService } from '../servicesFiles/profile.service';
import { HrService } from '../servicesFiles/hr.service';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { AdminUserService } from '../servicesFiles/admin-user.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-webuser',
  standalone: false,
  templateUrl: './webuser.component.html',
  styleUrls: ['./webuser.component.scss']
})
export class WebuserComponent implements OnInit {
  addEmployeeForm: FormGroup;
  // ... (properties remain the same)
  bloodGroups: string[] = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  employeeToEdit: any = null;
  reportingManagers: any[] = [];
  currentUserId: number | null = null;
  selectedAccessLevels: string[] = [];
  availableAccessLevels: string[] = ['employee', 'hr', 'hr admin', 'admin recruiter', 'manager', 'team lead', 'management'];
  isAboutEditing = false;
  isSkillEditing = false;
  isEditing = false;
  isEmploymentEditing = false;
  isOnboardEditing = false;
  isExperienceEditing = false;
  isEducationEditing = false;
  isPayrollEditing = false;
  teamLeads: any[] = [];
  departments: any[] = [];
  referred_by_emp_id: any[] = [];

  // Variables for System Access and Permissions
  systemTypes: string[] = []; // hrms, ats

  // Define all available access levels
  hrmsAccess = ['employee', 'hr', 'hr admin', 'manager', 'tl', 'management'];
  atsAccess = ['recruiter', 'admin recruiter'];

  // --- NEW DROPDOWN PROPERTIES for Access Permissions ---
  // HRMS Dropdown State
  isHrmsDropdownOpen: boolean = false;
  hrmsSearchText: string = '';
  filteredHrmsLevels: string[] = [];

  // Limit Stats
  limitStats: any = null;
  showLimitPopup: boolean = false;
  limitPopupMessage: string = '';

  checkSubscriptionLimits() {
    if (!this.currentUserId) return;
    this.adminUserService.createAdminUser({ action: 'check_limits', id: this.currentUserId } as any).subscribe({
      next: (res: any) => {
        if (res.status === 'Success') {
          this.limitStats = res.data;
        }
      }
    });
  }

  // ATS Dropdown State
  isAtsDropdownOpen: boolean = false;
  atsSearchText: string = '';
  filteredAtsLevels: string[] = [];
  webUserMessages: any = {};
  showPassword: boolean = false;


  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private webuserService: WebuserService,
    private profileService: ProfileService,
    private hrService: HrService,
    private fb: FormBuilder,
    private adminUserService: AdminUserService,
    private router: Router,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    this.addEmployeeForm = this.fb.group({
      admin_user_id: [''],
      first_name: ['', [Validators.required, Validators.minLength(4), Validators.pattern(/^[a-zA-Z ]+$/)]],
      last_name: ['', [Validators.required, Validators.minLength(1), Validators.pattern(/^[a-zA-Z ]+$/)]],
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
      referred_by_emp_id: [null],
    });

    if (isPlatformBrowser(this.platformId)) {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.addEmployeeForm.patchValue({ admin_user_id: user.id });
      this.currentUserId = user.id;
    }
  }

  ngOnInit(): void {
    this.addEarning();
    this.loadReportingManagers();
    this.loadDepartments();
    // Initialize the filtered access levels
    this.loadDepartments();
    // Initialize the filtered access levels
    this.updateAccessDropdowns();

    // Check Limits
    this.checkSubscriptionLimits();

    this.globalMessageService.messages$.subscribe(messages => {
      this.webUserMessages = messages.webuser || {};
    });
  }

  loadDepartments(): void {
    const storedUser =
      localStorage.getItem('adminData') ||
      localStorage.getItem('user') ||
      localStorage.getItem('admin_user');

    let adminId: number | null = null;

    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        adminId = parsedUser?.id || parsedUser?.admin_user_id || null;
      } catch (error) {
        console.error('Error parsing stored user:', error);
      }
    }

    if (!adminId) {
      console.error('Admin ID not found in localStorage');
      return;
    }

    this.adminUserService.getDepartments(adminId).subscribe({
      next: (response) => {
        if (Array.isArray(response.departments)) {
          this.departments = response.departments;
        } else {
          console.error('Unexpected response format:', response);
        }
      },
      error: (error) => {
        console.error('Error fetching departments:', error);
      }
    });
  }


  loadReportingManagers(): void {
    if (!this.currentUserId) {
      console.error('Current user ID not found');
      return;
    }

    this.adminUserService.getEmployeesByCompany(this.currentUserId).subscribe({
      next: (response) => {
        if (response.status === 'Success' && response.data) {
          const employees = response.data.filter((employee: any) =>
            employee.web_user_id !== this.currentUserId
          );

          this.reportingManagers = employees;
          this.teamLeads = employees;
          this.referred_by_emp_id = employees;

          // Check if there is a pending edit request passed via state
          const state = history.state;
          if (state && state.employeeToEdit) {
            this.editEmployee(state.employeeToEdit);
          }

        } else {
          console.error('Failed to load reporting managers:', response.message);
        }
      },
      error: (error) => {
        console.error('Error fetching reporting managers:', error);
      }
    });
  }

  getManagerDisplayName(manager: any): string {
    const name = manager.emp_name || manager.name || 'N/A';
    const id = manager.emp_id || manager.web_user_id || manager.id;
    return `${name} (ID: ${id})`;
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

  createSalaryComponentGroup(): FormGroup {
    return this.fb.group({
      salary_component: ['', Validators.required],
      amount: ['', [Validators.required, Validators.pattern(/^[0-9]+(\.[0-9]{1,2})?$/)]]
    });
  }

  get earnings(): FormArray {
    return this.addEmployeeForm.get('earnings') as FormArray;
  }

  get deductions(): FormArray {
    return this.addEmployeeForm.get('deductions') as FormArray;
  }

  addEarning(): void {
    this.earnings.push(this.createSalaryComponentGroup());
  }

  removeEarning(index: number): void {
    if (this.earnings.length > 1) {
      this.earnings.removeAt(index);
    } else {
      this.toastr.warning(this.webUserMessages.earning_required || 'At least one earning component is required.');
    }
  }

  addDeduction(): void {
    this.deductions.push(this.createSalaryComponentGroup());
  }

  removeDeduction(index: number): void {
    this.deductions.removeAt(index);
  }

  addEmployee(): void {
    if (this.addEmployeeForm.invalid) {
      this.addEmployeeForm.markAllAsTouched();
      this.toastr.warning(this.webUserMessages.form_invalid || 'Please fill out all required fields correctly.');
      console.error('Form is invalid:', this.addEmployeeForm.errors);
      return;
    }

    const formValue = { ...this.addEmployeeForm.value };
    const selectedManager = formValue.reporting_manager;
    const selectedTeamLead = formValue.team_lead;
    const selectedReferredBy = formValue.referred_by_emp_id;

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

    // Handle referred_by_emp_id - store the emp_id, not the web_user_id
    if (selectedReferredBy) {
      formValue.referred_by_emp_id = selectedReferredBy; // This should be the emp_id
    } else {
      formValue.referred_by_emp_id = null;
    }
    delete formValue.reporting_manager;
    delete formValue.team_lead;

    if (formValue.dob) {
      formValue.dob = new Date(formValue.dob).toISOString().split('T')[0];
    }
    if (formValue.date_of_joining) {
      formValue.date_of_joining = new Date(formValue.date_of_joining).toISOString().split('T')[0];
    }

    formValue.earnings = formValue.earnings.map((e: any) => ({
      salary_component: e.salary_component,
      amount: String(e.amount)
    }));

    formValue.deductions = formValue.deductions.map((d: any) => ({
      salary_component: d.salary_component,
      amount: String(d.amount)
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
      referred_by_emp_id: formValue.referred_by_emp_id,
    };


    this.webuserService.saveWebUser(payload).subscribe({
      next: (response) => {
        if (response.status === 'success') {
          if (this.employeeToEdit) {
            this.toastr.success(this.webUserMessages.update_success || 'Employee updated successfully!');
          } else {
            this.toastr.success(this.webUserMessages.create_success || 'Employee added successfully!');
          }
          this.resetForm();
        } else {
          const actionPrefix = this.employeeToEdit ?
            (this.webUserMessages.update_failed || 'Failed to update employee: ') :
            (this.webUserMessages.create_failed || 'Failed to add employee: ');
          this.toastr.error(actionPrefix + (response.message || 'Unknown error.'));
          console.error('API Error:', response.message);
        }
      },
      error: (error) => {
        console.error('Error saving employee:', error);
        this.handleSaveError(error);
      }
    });
  }

  private resetForm(): void {
    this.addEmployeeForm.reset();
    this.earnings.clear();
    this.deductions.clear();
    this.addEarning();
    this.employeeToEdit = null;
    this.selectedAccessLevels = [];
    this.systemTypes = [];
    this.updateAccessDropdowns(); // Clear filtered lists

    // Restore password validators for new employee creation
    const passwordControl = this.addEmployeeForm.get('password');
    if (passwordControl) {
      passwordControl.setValidators([Validators.required, Validators.minLength(8)]);
      passwordControl.updateValueAndValidity();
    }

    if (isPlatformBrowser(this.platformId)) {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.addEmployeeForm.patchValue({ admin_user_id: user.id });
    }
  }

  private handleSaveError(error: any): void {
    console.error('Full error object:', JSON.stringify(error, null, 2));

    let detailedErrorMessage = this.webUserMessages.unexpected_error || 'An unexpected error occurred. Please try again.';

    if (error.error) {
      console.error('Error details:', error.error);

      if (error.error.errors) {
        const validationErrors = error.error.errors;
        detailedErrorMessage = (this.webUserMessages.validation_failed_prefix || 'Validation failed: \n');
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

    this.toastr.error((this.webUserMessages.general_error_prefix || 'Error: ') + detailedErrorMessage);
  }

  editEmployee(employee: any): void {
    this.employeeToEdit = employee;

    this.earnings.clear();
    this.deductions.clear();

    // Clear password validators since password field is hidden in edit mode
    const passwordControl = this.addEmployeeForm.get('password');
    if (passwordControl) {
      passwordControl.clearValidators();
      passwordControl.updateValueAndValidity();
    }

    const empDetails = employee.employeeDetails || employee.employee_details || {};
    // Extract Payroll info if available
    let ctc = empDetails.ctc || '';
    let actualSalary = empDetails.actual_salary || '';

    if (employee.payroll && Array.isArray(employee.payroll) && employee.payroll.length > 0) {
      // Assuming the first payroll entry holds the CTC/Salary info for the user
      const p = employee.payroll[0];
      if (!ctc) ctc = p.ctc;
      if (!actualSalary) actualSalary = p.monthly_salary;
    }

    const dobValue = empDetails.dob ? new Date(empDetails.dob) : null;
    const dojValue = empDetails.date_of_joining ? new Date(empDetails.date_of_joining) : null;

    let reportingManagerValue = null;
    let teamLeadValue = null;
    let referredByValue = null;

    const reportingManagerId = empDetails.reporting_manager_id;
    const teamId = empDetails.team_id;
    const referredById = empDetails.referred_by_emp_id;

    if (employee.type) {
      this.systemTypes = employee.type.split(',').map((t: string) => t.trim());
      this.updateAccessDropdowns();
    }


    if (reportingManagerId) {
      reportingManagerValue = this.reportingManagers.find(
        manager => {
          return Number(manager.web_user_id) === Number(reportingManagerId);
        }
      );
    }

    if (teamId) {
      teamLeadValue = this.teamLeads.find(
        lead => {
          return Number(lead.web_user_id) === Number(teamId);
        }
      );
    }

    if (referredById) {
      // referred_by_emp_id dropdown expects the emp_id string, not an object
      referredByValue = referredById;
    }

    const fullName = employee.name || '';
    const nameParts = fullName.split(' ');
    // Handle case where split might result in empty parts if name is empty
    const firstName = nameParts.length > 0 ? nameParts[0] : (employee.first_name || '');
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : (employee.last_name || '');

    const accessString = empDetails.access || '';
    if (accessString) {
      this.selectedAccessLevels = accessString.split(',').map((access: string) => access.trim()).filter((access: string) => access.length > 0);
    } else {
      this.selectedAccessLevels = [];
    }

    this.addEmployeeForm.patchValue({
      admin_user_id: employee.admin_user_id,
      first_name: firstName,
      last_name: lastName,
      email: employee.email,
      role: employee.role || '',
      role_location: empDetails.role_location || '',
      gender: empDetails.gender || '',
      designation: empDetails.designation || '',
      department: empDetails.department || '',
      place: empDetails.place || '',
      emp_id: employee.emp_id,
      password: '',
      group: employee.group || '',
      blood_group: empDetails.blood_group || '',
      dob: dobValue,
      personal_contact_no: empDetails.personal_contact_no || '',
      emergency_contact_no: empDetails.emergency_contact_no || '',
      official_contact_no: empDetails.official_contact_no || '',
      employment_type: empDetails.employment_type || '',
      work_module: empDetails.work_module || '',
      date_of_joining: dojValue,
      reporting_manager: reportingManagerValue,
      ctc: ctc,
      actual_salary: actualSalary,
      team_lead: teamLeadValue,
      referred_by_emp_id: referredByValue
    });

    if (employee.payroll) {
      const earnings = employee.payroll.filter((p: any) => p.type === 'Earnings');
      const deductions = employee.payroll.filter((p: any) => p.type === 'Deductions');

      earnings.forEach((earning: any) => {
        this.earnings.push(this.fb.group({
          salary_component: [earning.salary_component, Validators.required],
          amount: [earning.amount, [Validators.required, Validators.pattern(/^[0-9]+(\.[0-9]{1,2})?$/)]]
        }));
      });

      deductions.forEach((deduction: any) => {
        this.deductions.push(this.fb.group({
          salary_component: [deduction.salary_component, Validators.required],
          amount: [deduction.amount, [Validators.required, Validators.pattern(/^[0-9]+(\.[0-9]{1,2})?$/)]]
        }));
      });
    }

    if (this.earnings.length === 0) {
      this.addEarning();
    }
  }

  onSystemTypeChange(type: string, event: any): void {
    if (event.target.checked) {
      // Validation Logic
      if (type === 'ats' && this.limitStats) {
        if (this.limitStats.ats_used >= this.limitStats.ats_limit) {
          event.target.checked = false; // Prevent check
          this.limitPopupMessage = `You have reached your ATS limit (${this.limitStats.ats_limit}/${this.limitStats.ats_limit}). Only HRMS credentials (${this.limitStats.hrms_limit - this.limitStats.hrms_used} remaining) can be created.`;
          this.showLimitPopup = true;
          return;
        }
      }
      if (type === 'hrms' && this.limitStats) {
        if (this.limitStats.hrms_used >= this.limitStats.hrms_limit) {
          event.target.checked = false; // Prevent check
          this.limitPopupMessage = `You have reached your HRMS limit (${this.limitStats.hrms_limit}/${this.limitStats.hrms_limit}). Only ATS credentials (${this.limitStats.ats_limit - this.limitStats.ats_used} remaining) can be created.`;
          this.showLimitPopup = true;
          return;
        }
      }
      if (!this.systemTypes.includes(type)) this.systemTypes.push(type);
    } else {
      this.systemTypes = this.systemTypes.filter(t => t !== type);
      // Optional: Deselect all access levels associated with the unchecked system type
      this.deselectAccessForSystem(type);
    }

    this.updateAccessDropdowns();
  }

  deselectAccessForSystem(type: string): void {
    const accessListToDeselect = type === 'hrms' ? this.hrmsAccess : this.atsAccess;
    this.selectedAccessLevels = this.selectedAccessLevels.filter(
      level => !accessListToDeselect.includes(level)
    );
  }

  isSystemTypeSelected(type: string): boolean {
    return this.systemTypes.includes(type);
  }

  updateAccessDropdowns(): void {
    // 1. Update HRMS Dropdown Filter List
    if (this.systemTypes.includes('hrms')) {
      this.filteredHrmsLevels = [...this.hrmsAccess];
    } else {
      this.filteredHrmsLevels = [];
    }

    // 2. Update ATS Dropdown Filter List
    if (this.systemTypes.includes('ats')) {
      this.filteredAtsLevels = [...this.atsAccess];
    } else {
      this.filteredAtsLevels = [];
    }
  }


  // --- NEW DROPDOWN METHODS for HRMS Access ---

  toggleHrmsDropdown(): void {
    this.isHrmsDropdownOpen = !this.isHrmsDropdownOpen;
    if (this.isHrmsDropdownOpen) {
      this.hrmsSearchText = '';
      this.filterHrmsLevelsForDropdown();
    }
    // Close the other dropdown if open
    this.isAtsDropdownOpen = false;
  }

  filterHrmsLevelsForDropdown(): void {
    if (!this.hrmsSearchText) {
      this.filteredHrmsLevels = [...this.hrmsAccess];
    } else {
      const searchTextLower = this.hrmsSearchText.toLowerCase();
      this.filteredHrmsLevels = this.hrmsAccess.filter(
        (access) => access.toLowerCase().includes(searchTextLower)
      );
    }
    // Only show results if HRMS is selected
    if (!this.isSystemTypeSelected('hrms')) {
      this.filteredHrmsLevels = [];
    }
  }

  // --- NEW DROPDOWN METHODS for ATS Access ---

  toggleAtsDropdown(): void {
    this.isAtsDropdownOpen = !this.isAtsDropdownOpen;
    if (this.isAtsDropdownOpen) {
      this.atsSearchText = '';
      this.filterAtsLevelsForDropdown();
    }
    // Close the other dropdown if open
    this.isHrmsDropdownOpen = false;
  }

  filterAtsLevelsForDropdown(): void {
    if (!this.atsSearchText) {
      this.filteredAtsLevels = [...this.atsAccess];
    } else {
      const searchTextLower = this.atsSearchText.toLowerCase();
      this.filteredAtsLevels = this.atsAccess.filter(
        (access) => access.toLowerCase().includes(searchTextLower)
      );
    }
    // Only show results if ATS is selected
    if (!this.isSystemTypeSelected('ats')) {
      this.filteredAtsLevels = [];
    }
  }
  getSelectedHrmsAccessCount(): number {
    return this.selectedAccessLevels.filter(
      (access) => this.hrmsAccess.includes(access)
    ).length;
  }

  getSelectedAtsAccessCount(): number {
    return this.selectedAccessLevels.filter(
      (access) => this.atsAccess.includes(access)
    ).length;
  }

  cancelEdit(): void {
    this.resetForm();
    this.router.navigate(['/admin/employee-details']);
  }
}

