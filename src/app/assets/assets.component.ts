import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { AssetService } from '../servicesFiles/assets.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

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

interface Asset {
  components: string;
  serial_number: string;
  status: 'Assigned' | 'Returned' | 'Damaged';
}

interface EmployeeAsset {
  employeeId: number;
  assets: Asset[];
}

interface AssetAssignment {
  id?: number;
  department: string;
  emp_name: string;
  emp_id: string;
  web_user_id: number;
  assets: Asset[];
  asset_ids?: number[];
}

@Component({
  selector: 'app-assets',
  standalone: false,
  templateUrl: './assets.component.html',
  styleUrl: './assets.component.scss'
})
export class AssetsComponent implements OnInit {
  assetForm: FormGroup;

  // Filter properties
  filterDepartment = '';
  filterStatus = '';

  adminUserId!: number;

  // Data properties
  departments: Department[] = [];
  allEmployees: Employee[] = [];
  selectedDepartment: Department | null = null;
  selectedEmployees: number[] = [];
  employeeAssets: EmployeeAsset[] = [];
  assetAssignments: AssetAssignment[] = [];
  loading = false;
  loadingDepartments = false;
  assetsMessages: any = {};

  // Edit mode variables
  editMode = false;
  editingAssignment: AssetAssignment | null = null;

  get filteredAssets(): AssetAssignment[] {
    return this.assetAssignments.filter(assignment => {
      const deptMatch = !this.filterDepartment || assignment.department === this.filterDepartment;
      const statusMatch = !this.filterStatus || assignment.assets.some(asset => asset.status === this.filterStatus);
      return deptMatch && statusMatch;
    });
  }

  constructor(
    private fb: FormBuilder,
    private webUserEmpService: WebUserEmpService,
    private AssetService: AssetService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;


    this.assetForm = this.fb.group({
      departmentId: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    const storedAdminId = localStorage.getItem('adminUserId');
    if (storedAdminId) {
      this.adminUserId = parseInt(storedAdminId, 10);
    }
    this.globalMessageService.messages$.subscribe(messages => {
      this.assetsMessages = messages.assets || {};
    });

    this.loadDepartmentsAndEmployees();
    this.loadAssetAssignments();
  }

  // Load departments and employees from backend
  loadDepartmentsAndEmployees(): void {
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

  loadAssetAssignments(): void {
    this.loading = true;

    this.AssetService.assetsCRUD({ action: "read" }).subscribe({
      next: (response) => {
        if (response.status === 'Success' && response.data) {

          this.assetAssignments = response.data.map((item: any) => ({
            department: item.department,
            emp_name: item.emp_name,
            emp_id: item.emp_id,
            web_user_id: item.web_user_id,
            assets: item.assets,          // DO NOT fallback
            asset_ids: item.asset_ids     // DO NOT fallback
          }));

        } else {
          this.assetAssignments = [];
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading asset assignments:', error);
        this.assetAssignments = [];
        this.loading = false;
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
  onFilterChange(): void {
    // Filters are applied via computed property filteredAssets
  }

  onDepartmentChange(): void {
    const departmentId = this.assetForm.get('departmentId')?.value;
    this.selectedDepartment = this.departments.find(d => d.id == departmentId) || null;
    this.selectedEmployees = [];
    this.employeeAssets = [];
  }

  onEmployeeToggle(employeeId: number): void {
    const index = this.selectedEmployees.indexOf(employeeId);
    if (index > -1) {
      this.selectedEmployees.splice(index, 1);
      this.employeeAssets = this.employeeAssets.filter(ea => ea.employeeId !== employeeId);
    } else {
      this.selectedEmployees.push(employeeId);
      this.employeeAssets.push({
        employeeId: employeeId,
        assets: []
      });
    }
  }

  isEmployeeSelected(employeeId: number): boolean {
    return this.selectedEmployees.includes(employeeId);
  }

  selectAllEmployees(): void {
    if (this.selectedDepartment) {
      this.selectedEmployees = this.selectedDepartment.employees.map(e => e.id);
      this.employeeAssets = this.selectedEmployees.map(id => ({
        employeeId: id,
        assets: []
      }));
    }
  }

  clearAllEmployees(): void {
    this.selectedEmployees = [];
    this.employeeAssets = [];
  }

  // Asset management methods
  addAssetToEmployee(employeeId: number): void {
    const employeeAsset = this.employeeAssets.find(ea => ea.employeeId === employeeId);
    if (employeeAsset) {
      employeeAsset.assets.push({
        components: '',
        serial_number: '',
        status: 'Assigned'
      });
    }
  }

  removeAssetFromEmployee(employeeId: number, assetIndex: number): void {
    const employeeAsset = this.employeeAssets.find(ea => ea.employeeId === employeeId);
    if (employeeAsset) {
      employeeAsset.assets.splice(assetIndex, 1);
    }
  }

  getEmployeeAssets(employeeId: number): Asset[] {
    const employeeAsset = this.employeeAssets.find(ea => ea.employeeId === employeeId);
    return employeeAsset ? employeeAsset.assets : [];
  }

  getEmployeeName(employeeId: number): string {
    const employee = this.allEmployees.find(e => e.id === employeeId);
    return employee ? employee.name : 'Unknown Employee';
  }

  getEmployeeEmpId(employeeId: number): string {
    const employee = this.allEmployees.find(e => e.id === employeeId);
    return employee ? employee.emp_id || 'N/A' : 'N/A';
  }

  // Form validation
  isFormValid(): boolean {
    if (!this.assetForm.valid || this.selectedEmployees.length === 0) {
      return false;
    }

    // Check if all employees have at least one valid asset
    for (const employeeAsset of this.employeeAssets) {
      if (employeeAsset.assets.length === 0) {
        continue; // Allow employees with no assets
      }

      // Check if all assets have required fields
      for (const asset of employeeAsset.assets) {
        if (!asset.components || !asset.serial_number || !asset.status) {
          return false;
        }
      }
    }

    return true;
  }

  // Form submission
  onSubmit(): void {
    if (!this.isFormValid()) {
      return;
    }

    this.loading = true;

    const employeesPayload = this.selectedEmployees.map(id => {
      const employee = this.allEmployees.find(e => e.id === id);
      const employeeAsset = this.employeeAssets.find(ea => ea.employeeId === id);

      return {
        web_user_id: employee?.web_user_id || employee?.id,
        emp_name: employee?.name,
        emp_id: employee?.emp_id,
        assets: employeeAsset?.assets || []
      };
    });

    let payload: any = {
      employees: employeesPayload,
      action: this.editMode ? "update" : "create"
    };

    this.AssetService.assetsCRUD(payload).subscribe({
      next: () => {
        this.handleSubmitSuccess();
      },
      error: (error) => {
        this.loading = false;
        this.toastr.error(
          (this.assetsMessages.submit_error || 'Error: ') + (error.error?.message || error.message),
          "Error"
        );
      }
    });
  }


  private handleSubmitSuccess(): void {
    this.loadAssetAssignments();
    this.resetForm();
    this.loading = false;
    this.toastr.success(
      this.editMode
        ? (this.assetsMessages.update_success || 'Assets updated successfully!')
        : (this.assetsMessages.assign_success || 'Assets assigned successfully!'),
      'Success'
    );

  }

  resetForm(): void {
    this.assetForm.reset();
    this.selectedDepartment = null;
    this.selectedEmployees = [];
    this.employeeAssets = [];
    this.editMode = false;
    this.editingAssignment = null;
  }

  editAssetAssignment(assignment: AssetAssignment): void {
    this.editMode = true;
    this.editingAssignment = assignment;

    const department = this.departments.find(d => d.name === assignment.department);
    if (department) {
      this.selectedDepartment = department;

      this.assetForm.patchValue({
        departmentId: department.id
      });

      // Set selected employees and their assets
      this.selectedEmployees = [assignment.web_user_id];
      this.employeeAssets = [{
        employeeId: assignment.web_user_id,
        assets: [...assignment.assets] // Create a copy of assets
      }];
    }
  }

  deleteAssetAssignment(assignment: AssetAssignment): void {
    this.loading = true;

    const payload = {
      action: "delete",
      asset_ids: assignment.asset_ids
    };

    this.AssetService.assetsCRUD(payload).subscribe({
      next: () => {
        this.toastr.success(this.assetsMessages.delete_success || "Asset assignment deleted successfully!");
        this.loadAssetAssignments();
      },
      error: (error) => {
        this.loading = false;
        this.toastr.error(
          (this.assetsMessages.delete_error || 'Error deleting asset assignment: ') + (error.error?.message || error.message),
          'Error'
        );
      }
    });
  }


  // Utility methods
  getStatusIcon(status: string): string {
    switch (status) {
      case 'Assigned':
        return 'fas fa-check-circle';
      case 'Returned':
        return 'fas fa-undo-alt';
      case 'Damaged':
        return 'fas fa-exclamation-triangle';
      default:
        return 'fas fa-question-circle';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Assigned':
        return 'success';
      case 'Returned':
        return 'warning';
      case 'Damaged':
        return 'danger';
      default:
        return 'secondary';
    }
  }
}
