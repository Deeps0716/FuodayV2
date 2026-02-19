// import { Component, OnInit } from '@angular/core';
// import { FormBuilder, FormGroup, Validators } from '@angular/forms';
// import { EmailTemplateService } from '../../servicesFiles/atspack/email-template.service';
// import { AuthService } from '../../servicesFiles/auth.service';

// @Component({
//   selector: 'app-email-template',
//   standalone: false,
//   templateUrl: './email-template.component.html',
//   styleUrl: './email-template.component.scss'
// })
// export class EmailTemplateComponent implements OnInit {

//   templateForm!: FormGroup;
//   templates: any[] = [];
//   editingTemplateId: number | null = null;
//   isSubmitting = false;
//   currentUserId: number | null = null; 

//   constructor(
//     private fb: FormBuilder,
//     private emailService: EmailTemplateService,
//     private authService: AuthService 
//   ) {}

//   ngOnInit(): void {
//     const userData = this.authService.getUserData(); 
    
//     if (userData && userData.admin_user_id) { 
//       this.currentUserId = userData.admin_user_id; 
      
//       this.initForm();
//       this.loadTemplates();

//     } else {
//       console.error('Admin User ID not found on user object! Cannot initialize component.');
//       console.log('User data object:', userData);
//       alert('Could not verify admin user. Please log in again.');
//     }
//   }

//   initForm(): void {
//     this.templateForm = this.fb.group({
//       type: ['', Validators.required],
//       subject: ['', Validators.required],
//       body: ['', Validators.required],
//       admin_user_id: [this.currentUserId], 
//     });
//   }

//   loadTemplates(): void {
//     const payload = { action: 'read' };
//     this.emailService.manageTemplate(payload).subscribe({
//       next: (res: any) => {
//         this.templates = res.data || [];
//       },
//       error: (err) => console.error('Error fetching templates:', err)
//     });
//   }

//   onSubmit(): void {
//     if (!this.templateForm) {
//       alert('Error: Form is not initialized.');
//       return;
//     }

//     if (this.templateForm.invalid) {
//       this.templateForm.markAllAsTouched();
//       return;
//     }

//     this.isSubmitting = true;

//     const payload = {
//       ...this.templateForm.value,
//       action: this.editingTemplateId ? 'update' : 'create',
//       id: this.editingTemplateId || undefined
//     };

//     this.emailService.manageTemplate(payload).subscribe({
//       next: (res: any) => {
//         this.isSubmitting = false;
//         this.resetForm();
//         this.loadTemplates(); 
//         alert(res.message);
//       },
//       error: (err) => {
//         this.isSubmitting = false;
//         console.error('Error:', err);
//         alert(err.error?.message || 'An error occurred.');
//       }
//     });
//   }

//   editTemplate(template: any): void {
//     this.editingTemplateId = template.id;
//     this.templateForm.patchValue({
//       type: template.type,
//       subject: template.subject,
//       body: template.body,
//       admin_user_id: template.admin_user_id
//     });
//     window.scrollTo(0, 0);
//   }

//   deleteTemplate(id: number): void {
//     if (!confirm('Are you sure you want to delete this email template?')) return;

//     const payload = { action: 'delete', id };
    
//     this.emailService.manageTemplate(payload).subscribe({
//       next: (res: any) => {
//         this.loadTemplates(); 
//         alert(res.message);
//       },
//       error: (err) => {
//         console.error('Error deleting template:', err);
//         alert(err.error?.message || 'Could not delete template.');
//       }
//     });
//   }

//   resetForm(): void {
//     this.templateForm.reset({
//       admin_user_id: this.currentUserId 
//     });
//     this.editingTemplateId = null;
//   }

//   trackById(index: number, item: any): number {
//     return item.id;
//   }
// }