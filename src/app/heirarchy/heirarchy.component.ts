import { Component, OnInit } from '@angular/core';
import { HeirarchyService } from '../servicesFiles/heirarchy.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-heirarchy',
  standalone: false,
  templateUrl: './heirarchy.component.html',
  styleUrl: './heirarchy.component.scss',
})
export class HeirarchyComponent implements OnInit {
  adminUserId: number = 0;
  heirarchies: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';
  hierarchyMessages: any = {};

  heirarchyData = {
    level: '',
    title: '',
    experience_range: '',
    description: '',
  };

  constructor(private heirarchyService: HeirarchyService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.hierarchyMessages = messages.hierarchy || {};
    });
    if (this.adminUserId) {
      this.loadHeirarchies();
    }
  }

  loadHeirarchies() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.heirarchyService.saveHeirarchy(payload).subscribe({
      next: (res: any) => {
        this.heirarchies = res?.data || [];
      },
      error: (err) => {
        this.toastr.error(this.hierarchyMessages.fetch_failed || 'Failed to load hierarchy records.');
        this.heirarchies = [];
      }
    });
  }


  submitHeirarchy() {
    const payload: any = {
      ...this.heirarchyData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.heirarchyService.saveHeirarchy(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.hierarchyMessages.update_success || 'Hierarchy updated successfully!');
        } else {
          this.toastr.success(this.hierarchyMessages.create_success || 'Hierarchy added successfully!');
        }
        this.loadHeirarchies();
        this.resetForm();
      },
      error: (err) => {
        const msg =
          err?.error?.message || this.hierarchyMessages.save_failed || 'Failed to save hierarchy.';
        this.toastr.error(msg);
      },
    });
  }

  startEdit(item: any) {
    this.isEditMode = true;
    this.editingId = item.id;
    this.heirarchyData = {
      level: item.level,
      title: item.title,
      experience_range: item.experience_range,
      description: item.description,
    };
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.hierarchyMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteHeirarchy(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.heirarchyService.saveHeirarchy(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.hierarchyMessages.delete_success || 'Hierarchy deleted successfully!');
        this.loadHeirarchies();
      },
      error: (err) => {
        const msg =
          err?.error?.message || this.hierarchyMessages.delete_failed || 'Failed to delete hierarchy.';
        this.toastr.error(msg);
      }
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.heirarchyData = {
      level: '',
      title: '',
      experience_range: '',
      description: '',
    };
  }
}
