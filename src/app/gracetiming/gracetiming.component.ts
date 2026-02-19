import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { GracetimingService } from '../servicesFiles/gracetiming.service';
import { AuthService } from '../servicesFiles/auth.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-gracetiming',
  standalone: false,
  templateUrl: './gracetiming.component.html',
  styleUrls: ['./gracetiming.component.scss'],
})
export class GracetimingComponent implements OnInit {
  policyForm!: FormGroup;
  policies: any[] = [];
  adminUserId!: number;
  editingPolicyId: number | null = null;
  isSubmitting: boolean = false;
  graceTimingMessages: any = {};

  constructor(
    private fb: FormBuilder,
    private gracetimingService: GracetimingService,
    private authService: AuthService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
    this.globalMessageService.messages$.subscribe(messages => {
      this.graceTimingMessages = messages.gracetiming || {};
    });
    this.initForm();
    this.loadPolicies();
  }

  initForm(): void {
    this.policyForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(255)]],
      day: ['', [Validators.required, Validators.maxLength(255)]],
      time: [
        '',
        [
          Validators.required,
          Validators.maxLength(255),
          Validators.pattern(
            /^(\d+\s?(hr|hrs|hour|hours))?(\s?\d+\s?(min|mins|minute|minutes))?$/i
          ),
        ],
      ],
      description: ['', [Validators.maxLength(1000)]],
    });
  }

  loadPolicies(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.gracetimingService.savePolicy(payload).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.policies = response.data || [];
        } else {
          this.toastr.error(this.graceTimingMessages.fetch_failed || 'Failed to load policies.');
        }
      },
      error: (err) => {
        console.error('Error loading policies:', err);
        const errorMessage = err.error?.message || this.graceTimingMessages.fetch_failed || 'Failed to load policies.';
        this.toastr.error(errorMessage);
      },
    });
  }

  onSubmit(): void {
    if (this.policyForm.invalid) {
      this.markFormGroupTouched(this.policyForm);
      this.toastr.error(this.graceTimingMessages.validation_error || 'Please fill required fields correctly.');
      return;
    }

    this.isSubmitting = true;

    const payload: any = {
      admin_user_id: this.adminUserId,
      title: this.policyForm.value.title.trim(),
      day: this.policyForm.value.day.trim(),
      time: this.policyForm.value.time.trim(),
      policy: `${this.policyForm.value.time.trim()}To${this.policyForm.value.day.trim()}`,
      description: this.policyForm.value.description?.trim() || '',
      action: this.editingPolicyId ? 'update' : 'create'
    };

    if (this.editingPolicyId) {
      payload.id = this.editingPolicyId;
    }

    this.gracetimingService.savePolicy(payload).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.status === 'Success') {
          this.toastr.success(response.message || this.graceTimingMessages.save_success || 'Policy saved successfully!');
          this.loadPolicies();
          this.resetForm();
        } else {
          this.toastr.error(response.message || this.graceTimingMessages.operation_failed || 'Operation failed.');
        }
      },
      error: (err) => {
        this.isSubmitting = false;
        console.error('Error saving policy:', err);

        let errorMessage = this.graceTimingMessages.save_failed || 'Failed to save policy.';

        if (err.error?.errors) {
          errorMessage = Object.values(err.error.errors).flat().join(', ');
        } else if (err.error?.message) {
          errorMessage = err.error.message;
        }

        this.toastr.error(errorMessage);
      },
    });
  }

  editPolicy(policy: any): void {
    if (this.isSubmitting) return;

    this.editingPolicyId = policy.id;

    let day = '';
    let time = '';
    if (policy.policy) {
      const parts = policy.policy.split('To');
      time = parts[0] || '';
      day = parts[1] || '';
    }

    this.policyForm.patchValue({
      title: policy.title || '',
      day: day,
      time: time,
      description: policy.description || '',
    });

    setTimeout(() => {
      document.querySelector('form')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  deletePolicy(policyId: number): void {
    if (this.isSubmitting) return;

    const policy = this.policies.find((p) => p.id === policyId);
    if (policy?.description === 'compulsory') {
      this.toastr.error(this.graceTimingMessages.delete_restricted || 'This policy cannot be deleted.');
      return;
    }

    this.isSubmitting = true;

    const payload = {
      id: policyId,
      admin_user_id: this.adminUserId,
      action: 'delete'
    };

    this.gracetimingService.savePolicy(payload).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.status === 'Success') {
          this.toastr.success(response.message || this.graceTimingMessages.delete_success || 'Policy deleted successfully!');
          this.loadPolicies();
        } else {
          this.toastr.error(response.message || this.graceTimingMessages.delete_failed || 'Delete failed.');
        }
      },
      error: (err) => {
        this.isSubmitting = false;

        let errorMessage = this.graceTimingMessages.delete_failed || 'Failed to delete policy.';
        if (err.error?.message) errorMessage = err.error.message;

        this.toastr.error(errorMessage);
      },
    });
  }


  resetForm(): void {
    this.policyForm.reset();
    this.editingPolicyId = null;
    this.policyForm.markAsUntouched();
    this.policyForm.markAsPristine();
  }

  trackByPolicyId(index: number, policy: any): number {
    return policy.id;
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach((key) => {
      const control = formGroup.get(key);
      control?.markAsTouched();

      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }
}
