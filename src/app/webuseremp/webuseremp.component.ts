import { Component, OnInit } from '@angular/core';
import { WebUserEmpService } from '../servicesFiles/webuseremp.service';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-webuseremp',
  standalone: false,
  templateUrl: './webuseremp.component.html',
  styleUrl: './webuseremp.component.scss'
})
export class WebuserempComponent implements OnInit {
  adminUserId!: number;
  webUserId!: number;
  webUserData: any;
  userPerson: any;
  page: number = 1;


  name: string = '';
  phone: string = '';
  email: string = '';
  department: string = '';
  netpay: string = '';
  ctc: string = '';
  profileFile: any = null;
  currentProfileUrl: string = '';
  selectedFilePreview: string | null = null;
  payrollList: { salary_component: string; amount: number; type: string }[] = [];

  error: string | null = null;
  successMessage: string | null = null;
  isSubmitting: boolean = false;
  togglingUserId: number | null = null; // Track which user is being toggled

  webUserEmpMessages: any = {};

  // Custom Delete Popup State
  showDeletePopup: boolean = false;
  userToDeleteId: number | null = null;

  constructor(
    private webUserEmpService: WebUserEmpService,
    private toastr: ToastrService,
    private router: Router,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    const admin = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = admin.id;
    this.globalMessageService.messages$.subscribe(messages => {
      this.webUserEmpMessages = messages.webuseremp || {};
    });
    this.fetchWebUser();
  }

  fetchWebUser(): void {
    this.webUserEmpService.getWebUserById(this.adminUserId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.webUserData = res.data;
          this.userPerson = res.data?.user_data || '';
        }
      },
      error: (err) => {
        this.error = err.error?.message || this.webUserEmpMessages.fetch_failed || 'Failed to load user data';
      }
    });
  }

  navigateToEdit(user: any): void {
    this.router.navigate(['/admin/add-employee'], { state: { employeeToEdit: user } });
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

    if (user.payroll && Array.isArray(user.payroll) && user.payroll.length > 0) {
      this.ctc = user.payroll[0].ctc || '';
      this.netpay = user.payroll[0].monthly_salary || '';
      this.payrollList = user.payroll.map((item: any) => ({
        salary_component: item.salary_component || '',
        amount: item.amount || 0,
        type: item.type || 'Earnings'
      }));
    } else {
      this.ctc = '';
      this.netpay = '';
      this.payrollList = [];
    }
  }

  isImageUrl(value: any): boolean {
    return typeof value === 'string' && value.startsWith('http');
  }

  onFileChange(event: any): void {
    const file = event.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        this.error = this.webUserEmpMessages.invalid_image || 'Please select a valid image file';
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        this.error = this.webUserEmpMessages.image_size_exceeded || 'File size should be less than 5MB';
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
      type: 'Earnings'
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
      this.error = this.webUserEmpMessages.name_required || 'Name is required';
      return;
    }

    if (!this.email.trim()) {
      this.error = this.webUserEmpMessages.email_required || 'Email is required';
      return;
    }

    const invalidComponents = this.payrollList.filter(item =>
      !item.salary_component.trim() || item.amount <= 0
    );

    if (invalidComponents.length > 0) {
      this.error = this.webUserEmpMessages.invalid_payroll || 'Please fill all payroll component fields with valid values';
      return;
    }

    this.updateWithSaveEndpoint();
  }

  updateWithSaveEndpoint(): void {
    this.isSubmitting = true;

    const earnings = this.payrollList.filter(item => item.type === 'Earnings');
    const deductions = this.payrollList.filter(item => item.type === 'Deductions');

    if (earnings.length === 0) {
      this.error = this.webUserEmpMessages.earning_component_required || 'At least one earning component is required';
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

    formData.append('gender', '');
    formData.append('blood_group', '');
    formData.append('dob', '');
    formData.append('employment_type', '');
    formData.append('work_module', '');
    formData.append('place', '');
    formData.append('role_location', '');
    formData.append('emergency_contact_no', '');
    formData.append('official_contact_no', '');
    formData.append('reporting_manager_id', '');
    formData.append('reporting_manager_name', '');
    formData.append('group', '');

    if (this.profileFile && this.profileFile instanceof File) {
      formData.append('profile', this.profileFile);
    }

    earnings.forEach((earning, index) => {
      if (earning.salary_component.trim() && earning.amount > 0) {
        formData.append(`earnings[${index}][salary_component]`, earning.salary_component.trim());
        formData.append(`earnings[${index}][amount]`, earning.amount.toString());
      }
    });

    deductions.forEach((deduction, index) => {
      if (deduction.salary_component.trim() && deduction.amount > 0) {
        formData.append(`deductions[${index}][salary_component]`, deduction.salary_component.trim());
        formData.append(`deductions[${index}][amount]`, deduction.amount.toString());
      }
    });
    this.webUserEmpService.updateWebUser(this.webUserId, formData).subscribe({
      next: (res) => {
        this.successMessage = res.message || this.webUserEmpMessages.update_success || 'Updated successfully';
        this.error = null;
        this.isSubmitting = false;
        this.fetchWebUser();

        setTimeout(() => {
          const modal = document.getElementById('updateModal');
          if (modal) {
            const bootstrapModal = (window as any).bootstrap?.Modal?.getInstance(modal);
            if (bootstrapModal) {
              bootstrapModal.hide();
            }
          }
          this.successMessage = null;
        }, 1500);
      },
      error: (err) => {
        console.error('Update error:', err);
        console.error('Error details:', err.error);
        this.error = err.error?.message || this.webUserEmpMessages.update_failed || 'Update failed';
        this.successMessage = null;
        this.isSubmitting = false;
      }
    });
  }

  // TOGGLE USER STATUS (ACTIVE/DEACTIVE)
  toggleUserStatus(userId: number, isActive: boolean): void {
    this.togglingUserId = userId;

    const statusText = isActive ? 'activate' : 'deactivate';

    this.webUserEmpService.toggleUserStatus(userId, {
      admin_user_id: this.adminUserId,
      is_active: isActive
    }).subscribe({
      next: (res) => {
        const successMessage = isActive
          ? (this.webUserEmpMessages.status_activate_success || 'User has been activated successfully')
          : (this.webUserEmpMessages.status_deactivate_success || 'User has been deactivated successfully');
        this.toastr.success(res.message || successMessage);
        this.togglingUserId = null;
        this.fetchWebUser(); // Refresh the data to update the UI
      },
      error: (err) => {
        const errorMessage = isActive
          ? (this.webUserEmpMessages.status_activate_failed || 'Failed to activate user')
          : (this.webUserEmpMessages.status_deactivate_failed || 'Failed to deactivate user');
        this.toastr.error(err.error?.message || errorMessage);
        this.togglingUserId = null;
      }
    });
  }

  deleteUser(id: number): void {
    this.userToDeleteId = id;
    this.showDeletePopup = true;
  }

  confirmDeleteUser(): void {
    if (this.userToDeleteId === null) return;

    this.webUserEmpService.deleteWebUser(this.userToDeleteId).subscribe({
      next: (res) => {
        this.toastr.success(res.message || this.webUserEmpMessages.delete_success || 'User deleted successfully');
        this.userPerson = this.userPerson.filter((user: any) => user.id !== this.userToDeleteId);
        localStorage.removeItem('web_user');
        this.cancelDeleteUser();
      },
      error: (err) => {
        const msg = err.error?.message || this.webUserEmpMessages.delete_failed || 'Delete failed';
        this.toastr.error(msg);
        this.error = msg;
        this.cancelDeleteUser();
      }
    });
  }

  cancelDeleteUser(): void {
    this.showDeletePopup = false;
    this.userToDeleteId = null;
  }
}
