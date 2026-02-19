import { Component, OnInit } from '@angular/core';
import { EventService } from '../servicesFiles/event.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';


@Component({
  selector: 'app-event',
  standalone: false,
  templateUrl: './event.component.html',
  styleUrl: './event.component.scss',
})
export class EventComponent implements OnInit {
  adminUserId: number = 0;
  events: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';
  eventMessages: any = {};

  eventData = {
    event: '',
    title: '',
    date: '',
    description: '',
  };

  constructor(private eventService: EventService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.eventMessages = messages.event || {};
    });
    if (this.adminUserId) {
      this.loadEvents();
    }
  }

  loadEvents(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.eventService.saveEvent(payload).subscribe({
      next: (res: any) => {
        this.events = res.data || [];
      },
      error: (err) => {
        this.toastr.error(this.eventMessages.fetch_failed || 'Failed to load events.');
        this.events = [];
      }
    });
  }


  submitEvent() {
    // Create a base payload with common data
    const payload: any = {
      ...this.eventData,
      admin_user_id: this.adminUserId,
    };

    // Only add 'id' and 'action' when in update mode
    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.eventService.saveEvent(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.eventMessages.update_success || 'Event updated successfully!');
        } else {
          this.toastr.success(this.eventMessages.create_success || 'Event created successfully!');
        }
        this.loadEvents();
        this.resetForm();
      },
      error: (err) => {
        const msg = err?.error?.message || this.eventMessages.save_failed || 'Failed to save event.';
        this.toastr.error(msg);
      },
    });
  }

  startEdit(event: any) {
    this.isEditMode = true;
    this.editingId = event.id;
    this.eventData = {
      event: event.event,
      title: event.title,
      date: event.date,
      description: event.description,
    };
    window.scrollTo(0, 0);
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.eventMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteEvent(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.eventService.saveEvent(payload).subscribe({
      next: () => {
        this.toastr.success(this.eventMessages.delete_success || 'Event deleted successfully!');
        this.loadEvents();
      },
      error: (err) => {
        const msg = err?.error?.message || this.eventMessages.delete_failed || 'Failed to delete event.';
        this.toastr.error(msg);
      }
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.eventData = {
      event: '',
      title: '',
      date: '',
      description: '',
    };
  }
}
