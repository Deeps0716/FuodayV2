import { Component, OnInit } from '@angular/core';
import { FeedbackService } from '../servicesFiles/feedback.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-feedback',
  standalone: false,
  templateUrl: './feedback.component.html',
  styleUrl: './feedback.component.scss',
})
export class FeedbackComponent implements OnInit {
  adminUserId: number = 0;
  feedbackQuestions: any[] = [];
  isEditMode: boolean = false;
  editingId: number | null = null;
  successMessage: string = '';

  feedbackData = {
    question: '',
  };

  feedbackMessages: any = {};

  constructor(private feedbackService: FeedbackService, private toastr: ToastrService, private globalMessageService: GlobalMessageService) {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
  }

  ngOnInit(): void {
    this.globalMessageService.messages$.subscribe(messages => {
      this.feedbackMessages = messages.feedback || {};
    });
    if (this.adminUserId) {
      this.loadFeedbackQuestions();
    }
  }

  loadFeedbackQuestions() {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.feedbackService.saveFeedbackQuestion(payload).subscribe({
      next: (res: any) => {
        this.feedbackQuestions = res.data || [];
      },
      error: () => {
        this.toastr.error(this.feedbackMessages.fetch_failed || 'Failed to load feedback questions.');
        this.feedbackQuestions = [];
      }
    });
  }


  submitFeedback() {
    const payload: any = {
      ...this.feedbackData,
      admin_user_id: this.adminUserId,
    };

    if (this.isEditMode) {
      payload.action = 'update';
      payload.id = this.editingId;
    } else {
      payload.action = 'create';
    }

    this.feedbackService.saveFeedbackQuestion(payload).subscribe({
      next: (res) => {
        if (this.isEditMode) {
          this.toastr.success(this.feedbackMessages.update_success || 'Feedback question updated successfully!');
        } else {
          this.toastr.success(this.feedbackMessages.create_success || 'Feedback question added successfully!');
        }
        this.loadFeedbackQuestions();
        this.resetForm();
      },
      error: (err) => {
        const msg =
          err?.error?.message || this.feedbackMessages.save_failed || 'Failed to save feedback question.';
        this.toastr.error(msg);
      },
    });
  }

  startEdit(question: any) {
    this.isEditMode = true;
    this.editingId = question.id;
    this.feedbackData.question = question.question;
    window.scrollTo(0, 0); // Scroll to top to show the form
  }

  cancelEdit() {
    this.resetForm();
    this.toastr.info(this.feedbackMessages.edit_cancelled || 'Edit cancelled.');
  }

  deleteFeedbackQuestion(id: number) {
    const payload = {
      admin_user_id: this.adminUserId,
      id: id,
      action: 'delete'
    };

    this.feedbackService.saveFeedbackQuestion(payload).subscribe({
      next: (res) => {
        this.toastr.success(this.feedbackMessages.delete_success || 'Feedback question deleted successfully!');
        this.loadFeedbackQuestions();
      },
      error: (err) => {
        const msg =
          err?.error?.message || this.feedbackMessages.delete_failed || 'Failed to delete feedback question.';
        this.toastr.error(msg);
      },
    });
  }


  resetForm() {
    this.isEditMode = false;
    this.editingId = null;
    this.feedbackData.question = '';
  }
}
