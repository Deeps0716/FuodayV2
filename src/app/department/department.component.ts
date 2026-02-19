import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DepartmentService } from '../servicesFiles/department.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-department',
  standalone: false,
  templateUrl: './department.component.html',
  styleUrls: ['./department.component.scss']
})
export class DepartmentComponent implements OnInit {
  departmentForm!: FormGroup;
  departments: any[] = [];
  editingDepartmentId: number | null = null;
  isSubmitting = false;
  departmentMessages: any = {};

  constructor(private fb: FormBuilder, private departmentService: DepartmentService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) { }

  ngOnInit(): void {
    this.initForm();
    this.globalMessageService.messages$.subscribe(messages => {
      this.departmentMessages = messages.department || {};
    });
    this.loadDepartments();
  }

  initForm(): void {
    this.departmentForm = this.fb.group({
      admin_user_id: [1], // Replace with dynamic admin ID if available
      department: ['', Validators.required],
      department_team: [''],
      description: ['']
    });
  }

  loadDepartments(): void {
    const payload = { action: 'read' };
    this.departmentService.manageDepartment(payload).subscribe({
      next: (res: any) => {
        this.departments = res.data || [];
      },
      error: () => {
        this.toastr.error(this.departmentMessages.fetch_failed || 'Failed to load departments.');
      }
    });
  }

  onSubmit(): void {
    if (this.departmentForm.invalid) return;

    this.isSubmitting = true;

    const payload = {
      ...this.departmentForm.value,
      action: this.editingDepartmentId ? 'update' : 'create',
      id: this.editingDepartmentId || undefined
    };

    this.departmentService.manageDepartment(payload).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        if (this.editingDepartmentId) {
          this.toastr.success(this.departmentMessages.update_success || 'Department updated successfully!');
        } else {
          this.toastr.success(this.departmentMessages.create_success || 'Department created successfully!');
        }
        this.resetForm();
        this.loadDepartments();
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg = err?.error?.message || this.departmentMessages.save_failed || 'Failed to save department.';
        this.toastr.error(msg);
      }
    });
  }

  editDepartment(dept: any): void {
    this.editingDepartmentId = dept.id;
    this.departmentForm.patchValue({
      admin_user_id: dept.admin_user_id,
      department: dept.department,
      department_team: dept.department_team,
      description: dept.description
    });
  }

  deleteDepartment(id: number): void {
    const payload = { action: 'delete', id };
    this.departmentService.manageDepartment(payload).subscribe({
      next: (res: any) => {
        this.toastr.success(this.departmentMessages.delete_success || 'Department deleted successfully!');
        this.loadDepartments();
      },
      error: (err) => {
        const msg = err?.error?.message || this.departmentMessages.delete_failed || 'Failed to delete department.';
        this.toastr.error(msg);
      }
    });
  }

  resetForm(): void {
    this.departmentForm.reset({ admin_user_id: 'admin_user_id' });
    this.editingDepartmentId = null;
  }

  trackById(index: number, item: any): number {
    return item.id;
  }
}
