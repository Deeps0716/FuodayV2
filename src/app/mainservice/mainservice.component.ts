import { Component, Inject, OnInit } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { MainserviceService } from '../servicesFiles/mainservice.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-mainservice',
  standalone: false,
  templateUrl: './mainservice.component.html',
  styleUrl: './mainservice.component.scss',
})
export class MainserviceComponent implements OnInit {
  adminUserId: string = '';
  services: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';
  mainServiceMessages: any = {};

  serviceData = {
    name: '',
    description: '',
  };

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private mainService: MainserviceService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.mainServiceMessages = messages.mainservice || {};
    });
    if (isPlatformBrowser(this.platformId)) {
      const user = JSON.parse(localStorage.getItem('adminData') || '{}');
      this.adminUserId = user.id;
      this.loadServices();
    }
  }

  loadServices() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.mainService.saveService(payload).subscribe({
      next: (res: any) => {
        this.services = res.data || [];
      },
      error: (err) => {
        this.toastr.error(this.mainServiceMessages.fetch_failed || 'Failed to load services.');
        this.services = [];
      }
    });
  }


  submitService() {
    const payload: any = {
      ...this.serviceData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.mainService.saveService(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.mainServiceMessages.update_success || 'Service updated successfully!');
        } else {
          this.toastr.success(this.mainServiceMessages.create_success || 'Service created successfully!');
        }
        this.loadServices();
        this.resetForm();
      },
      error: (err) => {
        const msg = err?.error?.message || this.mainServiceMessages.save_failed || 'Failed to save service.';
        this.toastr.error(msg);
      },
    });
  }

  startEdit(service: any) {
    this.isEditMode = true;
    this.editingId = service.id;
    this.serviceData = {
      name: service.name,
      description: service.description,
    };
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
  }

  deleteService(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.mainService.saveService(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.mainServiceMessages.delete_success || 'Service deleted successfully!');
        this.loadServices();
      },
      error: (err) => {
        const msg = err?.error?.message || this.mainServiceMessages.delete_failed || 'Failed to delete service.';
        this.toastr.error(msg);
      }

    });
  }


  private resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.serviceData = {
      name: '',
      description: '',
    };
  }
}
