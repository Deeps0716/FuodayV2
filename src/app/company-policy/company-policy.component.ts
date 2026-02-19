import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CompanyPolicyService } from '../servicesFiles/company-policy.service';
import { AuthService } from '../servicesFiles/auth.service';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-company-policy',
  standalone: false,
  templateUrl: './company-policy.component.html',
  styleUrl: './company-policy.component.scss'
})
export class CompanyPolicyComponent implements OnInit {

  policyForm!: FormGroup;
  policies: any[] = [];
  adminUserId!: number;
  editingPolicyId: number | null = null;
  isSubmitting: boolean = false;
  policyMessages: any = {};

  constructor(
    private fb: FormBuilder,
    private companyPolicyService: CompanyPolicyService,
    private authService: AuthService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    const user = JSON.parse(localStorage.getItem('adminData') || '{}');
    this.adminUserId = user.id;
    this.globalMessageService.messages$.subscribe(messages => {
      this.policyMessages = messages.company_policy || {};
    });
    this.initForm();
    this.loadPolicies();
  }

  initForm(): void {
    this.policyForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(255)]],
      policy: ['', [Validators.required, Validators.maxLength(255)]],
      description: ['', [Validators.maxLength(1000)]]
    });
  }

  loadPolicies(): void {
    const payload = {
      admin_user_id: this.adminUserId,
      action: 'read'
    };

    this.companyPolicyService.savePolicy(payload).subscribe({
      next: (res: any) => {
        this.policies = res.data || [];
      },
      error: (err) => {
        console.error('Error loading policies:', err);
        this.toastr.error(err.error?.message || this.policyMessages.fetch_failed || 'Failed to load policies.');
      }
    });
  }


  onSubmit(): void {
    if (this.policyForm.invalid) {
      this.markFormGroupTouched(this.policyForm);
      this.toastr.error(this.policyMessages.form_invalid || 'Please fill out all required fields correctly.');
      return;
    }

    this.isSubmitting = true;

    const payload: any = {
      admin_user_id: this.adminUserId,
      title: this.policyForm.value.title.trim(),
      policy: this.policyForm.value.policy.trim(),
      description: this.policyForm.value.description?.trim() || '',
      action: this.editingPolicyId ? 'update' : 'create'
    };

    if (this.editingPolicyId) {
      payload.id = this.editingPolicyId;
    }

    this.companyPolicyService.savePolicy(payload).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.status === 'Success') {
          this.toastr.success(response.message);
          this.loadPolicies();
          this.resetForm();
        } else {
          this.toastr.error(response.message || this.policyMessages.operation_failed || 'Operation failed.');
        }
      },
      error: (err) => {
        this.isSubmitting = false;
        console.error('Error saving policy:', err);

        let errorMessage = this.policyMessages.save_error_default || 'An error occurred while saving the policy.';

        if (err.error) {
          if (err.error.errors) {
            const validationErrors = Object.values(err.error.errors).flat();
            errorMessage = validationErrors.join(', ');
          } else if (err.error.message) {
            errorMessage = err.error.message;
          }
        }

        this.toastr.error(errorMessage, this.policyMessages.save_failed_title || 'Save Failed');
      }
    });
  }

  editPolicy(policy: any): void {
    if (this.isSubmitting) return;

    this.editingPolicyId = policy.id;
    this.policyForm.patchValue({
      title: policy.title || '',
      policy: policy.policy || '',
      description: policy.description || ''
    });

    setTimeout(() => {
      document.querySelector('form')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }

  deletePolicy(policyId: number): void {
    if (this.isSubmitting) return;

    const policy = this.policies.find(p => p.id === policyId);

    // Check compulsory policy (still required)
    if (policy && policy.description === 'compulsory') {
      this.toastr.error(this.policyMessages.compulsory_delete_error || 'This policy cannot be deleted as it is compulsory.');
      return;
    }

    this.isSubmitting = true;

    const payload = {
      admin_user_id: this.adminUserId,
      id: policyId,
      action: 'delete'
    };

    this.companyPolicyService.savePolicy(payload).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.status === 'Success') {
          this.toastr.success(response.message);
          this.loadPolicies();
        } else {
          this.toastr.error(response.message || this.policyMessages.delete_failed || 'Delete failed.');
        }
      },
      error: (err) => {
        this.isSubmitting = false;
        console.error('Error deleting policy:', err);

        const errorMessage = err?.error?.message || this.policyMessages.delete_error_default || 'Failed to delete policy.';

        this.toastr.error(errorMessage, this.policyMessages.delete_failed_title || 'Delete Failed');
      }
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
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();

      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }
}
