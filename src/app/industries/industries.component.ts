import { Component, OnInit } from '@angular/core';
import { IndustriesService } from '../servicesFiles/industries.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';


@Component({
  selector: 'app-industries',
  standalone: false,
  templateUrl: './industries.component.html',
  styleUrl: './industries.component.scss',
})
export class IndustriesComponent implements OnInit {
  adminUserId: number = 0;
  industries: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';
  industryMessages: any = {};

  industryData = {
    name: '',
    description: '',
  };

  constructor(private industriesService: IndustriesService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.industryMessages = messages.industries || {};
    });
    if (this.adminUserId) {
      this.loadIndustries();
    }
  }

  loadIndustries() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.industriesService.saveIndustry(payload).subscribe({
      next: (res: any) => {
        this.industries = res.data || [];
      },
      error: () => {
        this.toastr.error(this.industryMessages.fetch_failed || 'Failed to load industries.');
        this.industries = [];
      }
    });
  }


  submitIndustry() {
    const payload: any = {
      ...this.industryData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.industriesService.saveIndustry(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.industryMessages.update_success || 'Industry updated successfully!');
        } else {
          this.toastr.success(this.industryMessages.create_success || 'Industry added successfully!');
        }
        this.loadIndustries();
        this.resetForm();
      },
      error: (err) => {
        const msg = err?.error?.message || this.industryMessages.save_failed || 'Failed to save industry.';
        this.toastr.error(msg);
      },

    });
  }

  startEdit(industry: any) {
    this.isEditMode = true;
    this.editingId = industry.id;
    this.industryData = {
      name: industry.name,
      description: industry.description,
    };
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.industryMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteIndustry(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.industriesService.saveIndustry(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.industryMessages.delete_success || 'Industry deleted successfully!');
        this.loadIndustries();
      },
      error: (err) => {
        const msg = err?.error?.message || this.industryMessages.delete_failed || 'Failed to delete industry.';
        this.toastr.error(msg);
      }
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.industryData = {
      name: '',
      description: '',
    };
  }
}
