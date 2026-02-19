import { Component, Inject, OnInit, ViewChild, ElementRef } from '@angular/core';
import { PLATFORM_ID } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { AboutService } from '../servicesFiles/about.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-about',
  standalone: false,
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
})
export class AboutComponent implements OnInit {
  @ViewChild('collapseForm') collapseForm!: ElementRef<HTMLElement>;

  adminUserId: number = 0;
  aboutForm!: FormGroup;
  aboutList: any[] = [];
  successMessage: string = '';

  isEditMode: boolean = false;
  editingId: number | null = null;
  aboutMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private aboutService: AboutService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    if (typeof localStorage !== 'undefined') {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.adminUserId = user?.id || 0;
    }
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.aboutMessages = messages.about || {};
    });
    this.initForm();
    this.loadAbouts();
  }

  private initForm(): void {
    this.aboutForm = this.fb.group({
      about: [''],
      services: [''],
      industries: [''],
      client: [''],
      team: [''],
    });
  }

  loadAbouts(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.aboutService.saveAbout(payload).subscribe({
      next: (res: any) => {
        this.aboutList = res.data || [];
      },
      error: (err) => {
        this.toastr.error(this.aboutMessages.fetch_failed || 'Failed to load About details.');
        this.aboutList = [];
      }
    });
  }


  onSubmit(): void {
    const action = this.isEditMode ? 'update' : 'create';
    const payload: any = {
      admin_user_id: this.adminUserId,
      action,
      ...this.aboutForm.value,
    };

    if (this.isEditMode && this.editingId !== null) {
      payload.id = this.editingId;
    }

    this.aboutService.saveAbout(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.aboutMessages.update_success || 'About description updated successfully!');
        } else {
          this.toastr.success(this.aboutMessages.create_success || 'About description created successfully!');
        }
        this.loadAbouts();
        this.resetForm();
      },
      error: (err) => {
        const msg = err?.error?.message || this.aboutMessages.save_failed || 'Failed to save About information.';
        this.toastr.error(msg);
      }

    });
  }

  onEdit(about: any): void {
    this.isEditMode = true;
    this.editingId = about.id;
    this.successMessage = ''; // Clear any previous success messages
    this.aboutForm.patchValue({
      about: about.about,
      services: about.services,
      industries: about.industries,
      client: about.client,
      team: about.team,
    });
    // Programmatically open the form accordion
    if (this.collapseForm) {
      const bsCollapse = new (window as any).bootstrap.Collapse(
        this.collapseForm.nativeElement,
        {
          toggle: false,
        }
      );
      bsCollapse.show();
    }
    window.scrollTo(0, 0); // Scroll to top
  }

  onDelete(id: number): void {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.aboutService.saveAbout(payload).subscribe({
      next: () => {
        this.toastr.success(this.aboutMessages.delete_success || 'About description deleted successfully!');
        this.loadAbouts();
        setTimeout(() => (this.successMessage = ''), 5000);
      },
      error: (err) => {
        const msg = err?.error?.message || this.aboutMessages.delete_failed || 'Failed to delete About description.';
        this.toastr.error(msg);
      },
    });
  }

  onCancel(): void {
    this.resetForm();
    this.successMessage = ''; // Clear message on cancel
  }

  private resetForm(): void {
    this.aboutForm.reset();
    this.isEditMode = false;
    this.editingId = null;
  }
}
