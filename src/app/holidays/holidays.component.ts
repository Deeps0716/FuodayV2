import { Component, OnInit } from '@angular/core';
import { HolidaysService } from '../servicesFiles/holidays.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';


@Component({
  selector: 'app-holidays',
  standalone: false,
  templateUrl: './holidays.component.html',
  styleUrl: './holidays.component.scss',
})
export class HolidaysComponent implements OnInit {
  adminUserId: number = 0;
  holidays: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';
  holidayMessages: any = {};

  holidayData = {
    holiday: '',
    date: '',
    description: '',
  };

  constructor(private holidaysService: HolidaysService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.holidayMessages = messages.holidays || {};
    });
    if (this.adminUserId) {
      this.loadHolidays();
    }
  }

  loadHolidays() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.holidaysService.saveHoliday(payload).subscribe({
      next: (res: any) => {
        this.holidays = res.data || [];
      },
      error: () => {
        this.toastr.error(this.holidayMessages.fetch_failed || 'Failed to load holidays.');
        this.holidays = [];
      }
    });
  }


  submitHoliday() {
    const payload: any = {
      ...this.holidayData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.holidaysService.saveHoliday(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.holidayMessages.update_success || 'Holiday updated successfully!');
        } else {
          this.toastr.success(this.holidayMessages.create_success || 'Holiday added successfully!');
        }
        this.loadHolidays();
        this.resetForm();
      },
      error: (err) => {
        const msg = err?.error?.message || this.holidayMessages.save_failed || 'Failed to save holiday.';
        this.toastr.error(msg);
      },
    });
  }

  startEdit(holiday: any) {
    this.isEditMode = true;
    this.editingId = holiday.id;
    this.holidayData = {
      holiday: holiday.holiday,
      date: holiday.date,
      description: holiday.description,
    };
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.holidayMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteHoliday(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.holidaysService.saveHoliday(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.holidayMessages.delete_success || 'Holiday deleted successfully!');
        this.loadHolidays();
      },
      error: (err) => {
        const msg = err?.error?.message || this.holidayMessages.delete_failed || 'Failed to delete holiday.';
        this.toastr.error(msg);
      }
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.holidayData = {
      holiday: '',
      date: '',
      description: '',
    };
  }
}
