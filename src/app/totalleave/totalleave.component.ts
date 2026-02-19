import { Component, Inject, OnInit } from '@angular/core';
import { PLATFORM_ID } from '@angular/core';
import { TotalleaveService } from '../servicesFiles/totalleave.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-totalleave',
  standalone: false,
  templateUrl: './totalleave.component.html',
  styleUrl: './totalleave.component.scss',
})
export class TotalleaveComponent implements OnInit {
  adminUserId: string = '';
  leaves: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  message: string = '';
  totalLeaveMessages: any = {};

  leaveData: any = {
    type: '',
    total: '',
    period: '',
  };

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private leaveService: TotalleaveService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.totalLeaveMessages = messages.totalleave || {};
    });
    if (this.adminUserId) {
      this.loadLeaveTypes();
    }
  }

  loadLeaveTypes() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.leaveService.saveTotalLeave(payload).subscribe({
      next: (res: any) => {
        this.leaves = res.data || [];
      },
      error: (err) => {
        this.toastr.error(this.totalLeaveMessages.fetch_failed || 'Failed to load leave types.');
        this.leaves = [];
      }
    });
  }


  onSubmit() {
    const payload: any = {
      ...this.leaveData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.leaveService.saveTotalLeave(payload).subscribe({
      next: (res: any) => {
        if (this.isEditMode) {
          this.toastr.success(this.totalLeaveMessages.update_success || 'Leave type updated successfully!');
        } else {
          this.toastr.success(this.totalLeaveMessages.create_success || 'Leave type created successfully!');
        }
        this.loadLeaveTypes();
        this.resetForm();
      },
      error: (err: any) => {
        const msg = err?.error?.message || this.totalLeaveMessages.save_failed || 'Failed to save leave type.';
        this.toastr.error(msg);
      }
    });
  }

  startEdit(leave: any) {
    this.isEditMode = true;
    this.editingId = leave.id;
    this.leaveData = {
      type: leave.type,
      total: leave.total,
      period: leave.period,
    };
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
  }

  deleteLeaveType(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.leaveService.saveTotalLeave(payload).subscribe({
      next: (res: any) => {
        this.toastr.success(this.totalLeaveMessages.delete_success || 'Leave type deleted successfully!');
        this.loadLeaveTypes();
      },
      error: (err: any) => {
        const msg = err?.error?.message || this.totalLeaveMessages.delete_failed || 'Failed to delete leave type.';
        this.toastr.error(msg);
      }
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.leaveData = {
      type: '',
      total: '',
      period: '',
    };
  }
}
