import { Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ClientimgService } from '../servicesFiles/client-img.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-client-img',
  standalone: false,
  templateUrl: './client-img.component.html',
  styleUrl: './client-img.component.scss',
})
export class ClientImgComponent implements OnInit {
  clientForm: FormGroup;
  logoFile: File | null = null;
  isSubmitting = false;
  responseMessage = '';
  adminUserId: any;

  clients: any[] = [];
  isEditMode = false;
  editingId: number | null = null;
  clientMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private fb: FormBuilder,
    private clientService: ClientimgService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;

    this.clientForm = this.fb.group({
      admin_user_id: [this.adminUserId, Validators.required],
      name: ['', Validators.required],
      description: [''],
      logo: [null],
      action: ['create', Validators.required],
      id: [null],
    });
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.clientMessages = messages.client || {};
    });

    if (this.adminUserId) {
      this.loadClients();
    }
  }

  loadClients(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.clientService.saveClient(payload).subscribe({
      next: (res: any) => {
        this.clients = res.data || [];
      },
      error: () => {
        this.toastr.error(this.clientMessages.fetch_failed || 'Failed to load clients.');
        this.clients = [];
      }
    });
  }


  onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.logoFile = input.files[0];
    }
  }

  onSubmit() {
    if (this.clientForm.invalid) return;

    this.isSubmitting = true;

    const formData = new FormData();
    Object.entries(this.clientForm.value).forEach(([key, value]) => {
      // Exclude 'id' and 'logo' when in create mode to prevent validation issues
      if (this.clientForm.value.action === 'create' && (key === 'id' || key === 'logo')) {
        return;
      }
      if (value !== null && value !== undefined) {
        formData.append(key, value.toString());
      }
    });

    if (this.logoFile) {
      formData.append('logo', this.logoFile);
    }

    this.clientService.saveClient(formData).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.clientMessages.update_success || 'Client updated successfully!');
        } else {
          this.toastr.success(this.clientMessages.create_success || 'Client created successfully!');
        }
        this.isSubmitting = false;
        this.loadClients();
        this.resetForm();
      },
      error: (err) => {
        const msg = err.error?.message || this.clientMessages.save_failed || 'Failed to save client.';
        this.toastr.error(msg);
        this.isSubmitting = false;
      },
    });
  }

  startEdit(client: any) {
    this.isEditMode = true;
    this.editingId = client.id;
    this.clientForm.patchValue({
      admin_user_id: this.adminUserId,
      name: client.name,
      description: client.description,
      action: 'update',
      id: client.id,
    });
    // Reset logo input field
    const logoInput = document.getElementById('logo') as HTMLInputElement;
    if (logoInput) {
      logoInput.value = '';
    }
    this.logoFile = null;
    window.scrollTo(0, 0);
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.clientMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteClient(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.clientService.saveClient(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.clientMessages.delete_success || 'Client deleted successfully!');
        this.loadClients();
      },
      error: (err) => {
        const msg = err.error?.message || this.clientMessages.delete_failed || 'Failed to delete client.';
        this.toastr.error(msg);
      },
    });
  }



  private resetForm() {
    this.clientForm.reset({
      admin_user_id: this.adminUserId,
      name: '',
      description: '',
      logo: null,
      action: 'create',
      id: null,
    });
    this.isEditMode = false;
    this.editingId = null;
    this.logoFile = null;
    const logoInput = document.getElementById('logo') as HTMLInputElement;
    if (logoInput) {
      logoInput.value = '';
    }
    this.clientForm.markAsPristine();
    this.clientForm.markAsUntouched();
  }
}
