import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { AdminUserService } from '../../servicesFiles/admin-user.service';
import { EmailTemplateService } from '../../servicesFiles/atspack/email-template.service';
import { TitleCasePipe, DatePipe } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';



interface Department {
  id: number;
  department: string;
  admin_user_id: number;
}

interface InterviewRound {
  id: number;
  department_id: number;
  round_order: number;
  round_name: string;
  round_type: string;
  description?: string;
  score?: number;
  created_by: number;
}

@Component({
  selector: 'app-recruiter-tab',
  standalone: false,
  templateUrl: './recruiter-tab.component.html',
  styleUrl: './recruiter-tab.component.scss',
  providers: [TitleCasePipe, DatePipe]
})
export class RecruiterTabComponent implements OnInit {
  trackById(index: number, item: any): number {
    return item.id;
  }
  jobTitles: any[] = [];
  selectedJobId: string | null = null;

  isTargetModalOpen = false;
  targetForm!: FormGroup;
  recruiterList: any[] = [];
  showTargetPopup: boolean = false;
  filteredTargetsTable: any[] = [];
  targetFilterType: string = 'all';
  isTargetEditMode: boolean = false;
  targetsTable: any[] = [];

  target = {
    id: null,
    recruiter_id: '',
    target_type: '',
    target_value: '',
    achieved_value: 0,
    start_date: '',
    end_date: '',
    remarks: ''
  };

  departments: any[] = [];

  isBrowser: boolean = false;
  adminUserId!: number;
  companyName: string = "";

  // Job Portal properties
  jobForm!: FormGroup;
  jobList: any[] = [];
  isJobEdit: boolean = false;
  jobEditId: number | null = null;
  jobPortalModalRef: any;

  // Email Template Properties
  templateForm!: FormGroup;
  templates: any[] = [];
  editingTemplateId: number | null = null;
  isSubmitting = false;
  modalRef: any;

  // Modal States
  showModal: boolean = false;
  showManageRoundsModal: boolean = false;

  isEditMode: boolean = false;
  currentRoundId: number | null = null;

  interviewRoundForm!: FormGroup;
  interviewRounds: InterviewRound[] = [];
  selectedDepartmentId: number | null = null;
  recruiterTabMessages: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private fb: FormBuilder,
    private modalService: NgbModal,
    private adminService: AdminUserService,
    private emailService: EmailTemplateService,
    private titleCasePipe: TitleCasePipe,
    private datePipe: DatePipe,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      this.globalMessageService.messages$.subscribe(messages => {
        this.recruiterTabMessages = messages.recruiter_tab || {};
      });

      const adminData = localStorage.getItem('userData');
      if (adminData) {
        const user = JSON.parse(adminData);
        this.adminUserId = user.admin_user_id;
        this.companyName = user.admin_user?.company_name || '';
      }
    }
    this.loadDepartments();
    this.initJobForm();
    this.loadJobList();
    this.loadJobTitles();

    this.initTemplateForm();
    this.loadTemplates();
    this.initForm();

    this.loadRecruiters();

    this.targetForm = this.fb.group({
      recruiter_id: ['', Validators.required],
      target_type: ['', Validators.required],
      target_value: ['', Validators.required],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],
      remarks: ['']
    });
  }
  loadJobTitles(): void {
    const payload = {
      action: 'list',
      admin_user_id: this.adminUserId
    };

    this.adminService.saveInterviewRound(payload).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.jobTitles = res.jobs;   // contains job_id + job_title + rounds
        }
      },
      error: (err) => {
        console.error('Error loading jobs:', err);
        this.toastr.error(this.recruiterTabMessages.job_titles_load_error || 'Failed to load job titles');
      }
    });
  }

  //-------------------Recruiter Target------------------ 
  applyTargetFilter(): void {
    if (this.targetFilterType === 'all') {
      this.filteredTargetsTable = [...this.targetsTable];
    } else {
      this.filteredTargetsTable = this.targetsTable.filter(
        target => target.target_type === this.targetFilterType
      );
    }
  }

  openTargetPopup() {
    this.showTargetPopup = true;
  }

  closeTargetPopup() {
    this.showTargetPopup = false;
    this.clearTargetForm();
  }

  loadRecruiters() {
    const payload = {
      action: "get_recruiters"
    };

    this.adminService.saveRecruiterTarget(payload).subscribe(
      (res: any) => {
        if (res.status === 'success') {
          this.recruiterList = res.data;
          this.loadTargetsTable();
        }
      },
      err => {
        console.error('Error loading recruiters:', err);
      }
    );
  }


  loadTargetsTable() {

    const payload = {
      action: "read"
    };

    this.adminService.saveRecruiterTarget(payload).subscribe(
      (res: any) => {
        if (res.status === 'success') {

          this.targetsTable = res.data.map((target: any) => {
            const recruiter = this.recruiterList.find(r => r.id === target.recruiter_id);
            return {
              ...target,
              recruiter_name: recruiter ? recruiter.name : 'Unknown'
            };
          });

          this.applyTargetFilter();
        }
      },
      err => {
        console.error('Error loading targets:', err);
        this.toastr.error(this.recruiterTabMessages.targets_load_error || 'Failed to load recruiter targets');
      }
    );
  }


  loadTargetForEdit(target: any) {
    this.isTargetEditMode = true;
    this.target = {
      id: target.id,
      recruiter_id: target.recruiter_id,
      target_type: target.target_type,
      target_value: target.target_value,
      achieved_value: target.achieved_value,
      start_date: this.datePipe.transform(target.start_date, 'yyyy-MM-dd') || '',
      end_date: this.datePipe.transform(target.end_date, 'yyyy-MM-dd') || '',
      remarks: target.remarks
    };

    document.querySelector('.popup-body')?.scrollTo(0, 0);
  }

  clearTargetForm() {
    this.isTargetEditMode = false;
    this.target = {
      id: null,
      recruiter_id: '',
      target_type: '',
      target_value: '',
      achieved_value: 0,
      start_date: '',
      end_date: '',
      remarks: ''
    };
  }


  saveTarget() {
    const payload: any = {
      ...this.target
    };

    if (this.target.id) {
      payload.action = 'update';
    } else {
      payload.action = 'create';
      delete payload.id;
    }

    this.adminService.saveRecruiterTarget(payload).subscribe(
      (res: any) => {
        if (payload.action === 'create') {
          this.toastr.success(this.recruiterTabMessages.target_create_success || 'Target created successfully!');
        } else {
          this.toastr.success(this.recruiterTabMessages.target_update_success || 'Target updated successfully!');
        }
        this.clearTargetForm();
        this.loadTargetsTable();
      },
      err => {
        console.error(err);
        this.toastr.error(this.recruiterTabMessages.target_save_error || 'Failed to save recruiter target');
      }
    );
  }

  deleteTarget(target: any) {
    const payload = {
      action: "delete",
      id: target.id
    };

    this.adminService.saveRecruiterTarget(payload).subscribe(
      (res: any) => {
        this.toastr.success(this.recruiterTabMessages.target_delete_success || 'Recruiter target deleted successfully!');
        this.loadTargetsTable();
        this.clearTargetForm();
      },
      err => {
        console.error('Error deleting target:', err);
        this.toastr.error(this.recruiterTabMessages.target_delete_error || 'Failed to delete recruiter target');
      }
    );
  }


  //----------------Interview Rounds------------------
  initForm(): void {
    this.interviewRoundForm = this.fb.group({
      job_id: ['', Validators.required],
      rounds: this.fb.array([], [Validators.required, Validators.minLength(1)])
    });
  }


  get rounds(): FormArray {
    return this.interviewRoundForm.get('rounds') as FormArray;
  }

  newRoundGroup(round: any = null): FormGroup {
    const defaultOrder = this.rounds.length + 1;

    return this.fb.group({
      round_order: [round?.round_order || defaultOrder, [Validators.required, Validators.min(1)]],
      round_name: [round?.round_name || '', Validators.required],
      round_type: [round?.round_type || '', Validators.required],
      description: [round?.description || ''],
      score: [round?.score || null, [Validators.min(0), Validators.max(100)]]
    });
  }

  addRound(round: any = null): void {
    this.rounds.push(this.newRoundGroup(round));
  }

  removeRound(index: number): void {
    this.rounds.removeAt(index);
  }

  loadInterviewRounds(jobId: string): void {
    const payload = {
      action: 'list',
      admin_user_id: this.adminUserId
    };

    this.adminService.saveInterviewRound(payload).subscribe({
      next: (res: any) => {
        if (res.success) {
          const job = res.jobs.find((j: any) => j.job_id === jobId);
          this.interviewRounds = job ? job.rounds : [];
        }
      },
      error: (err) => {
        console.error('Error loading interview rounds:', err);
        this.toastr.error(this.recruiterTabMessages.rounds_load_error || 'Failed to load interview rounds');
      }
    });
  }

  onJobChange(event: any): void {
    const jobId = event.target.value;
    if (jobId) {
      this.selectedJobId = jobId;
      this.loadInterviewRounds(jobId);
    } else {
      this.selectedJobId = null;
      this.interviewRounds = [];
    }
  }



  openManageRoundsModal(): void {
    this.showManageRoundsModal = true;
    this.selectedJobId = null;
    this.interviewRounds = [];
    if (this.departments.length === 0 && this.adminUserId) {
      this.loadDepartments();
    }
  }


  closeManageRoundsModal(): void {
    this.showManageRoundsModal = false;
  }


  openCreateModal(): void {
    this.isEditMode = false;
    this.initForm();

    if (this.selectedJobId) {
      this.interviewRoundForm.patchValue({ job_id: this.selectedJobId });
    }

    this.addRound();
    this.showModal = true;
  }



  openEditModal(round: any): void {
    this.isEditMode = true;
    this.currentRoundId = round.id;
    this.initForm();

    this.interviewRoundForm.patchValue({ job_id: round.job_id });

    this.addRound(round);
    this.showModal = true;
  }



  closeModal(): void {
    this.showModal = false;
    this.isEditMode = false;
    this.currentRoundId = null;
    this.initForm();
  }


  onSubmit(): void {
    if (this.interviewRoundForm.invalid) {
      this.toastr.error(this.recruiterTabMessages.rounds_validation_error || 'Please fill all required interview round fields');
      return;
    }
    const formValue = this.interviewRoundForm.value;
    let payload: any;

    if (this.isEditMode) {
      const roundData = formValue.rounds[0];
      payload = {
        action: 'update',
        id: this.currentRoundId,
        job_id: formValue.job_id,
        round_order: Number(roundData.round_order),
        round_name: roundData.round_name,
        round_type: roundData.round_type,
        description: roundData.description || '',
        score: roundData.score ? Number(roundData.score) : null,
        created_by: this.adminUserId
      };
    } else {
      payload = {
        action: 'create',
        job_id: formValue.job_id,
        created_by: this.adminUserId,
        rounds: formValue.rounds.map((r: any) => ({
          ...r,
          round_order: Number(r.round_order),
          score: r.score ? Number(r.score) : null
        }))
      };
    }



    this.adminService.saveInterviewRound(payload).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');
          this.closeModal();
          if (this.selectedJobId) {
            this.loadInterviewRounds(this.selectedJobId);
          }

        }
      },
      error: (err) => {
        console.error('Error saving interview round:', err);
        this.toastr.error(err.error?.message || this.recruiterTabMessages.rounds_save_error || 'Failed to save interview round');
      }
    });
  }


  deleteRound(roundId: number): void {
    const payload = { action: 'delete', id: roundId };
    this.adminService.saveInterviewRound(payload).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');
          if (this.selectedJobId) {
            this.loadInterviewRounds(this.selectedJobId);
          }

        }
      },
      error: (err) => {
        console.error('Error deleting interview round:', err);
        this.toastr.error(this.recruiterTabMessages.rounds_delete_error || 'Failed to delete interview round');
      }
    });
  }

  // ---------------- JOB PORTAL ----------------

  initJobForm() {
    this.jobForm = this.fb.group({
      admin_user_id: [this.adminUserId],
      company_name: [this.companyName],

      job_title: ['', Validators.required],
      department: ['', Validators.required],
      employment_type: ['', Validators.required],
      location: ['', Validators.required],
      level: [''],

      responsibilities: [''],
      required_skills: [''],
      preferred_skills: [''],

      experience_min: [''],
      experience_max: [''],

      salary_min: [''],
      salary_max: [''],

      no_of_openings: ['', Validators.required],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],

      status: ['active', Validators.required],
      overall_performance_score: [null, [Validators.min(0), Validators.max(100)]]
    });
  }

  loadDepartments(): void {
    const payload = {
      action: 'get_departments',
      admin_user_id: this.adminUserId
    };
    this.adminService.saveInterviewRound(payload).subscribe({
      next: (res: any) => { if (res.success) { this.departments = res.data; } },
      error: (err) => { console.error('Error loading departments:', err); this.toastr.error(this.recruiterTabMessages.departments_load_error || 'Failed to load departments'); }
    });
  }



  openJobPortalModal(content: any) {
    this.jobPortalModalRef = this.modalService.open(content, {
      size: 'xl',
      centered: true,
      scrollable: true
    });
  }

  loadJobList() {
    const payload = {
      action: 'list',
      admin_user_id: this.adminUserId
    };

    this.adminService.manageJob(payload).subscribe(
      (res: any) => {
        this.jobList = res.data || [];
      },
      err => {
        this.toastr.error(this.recruiterTabMessages.listings_load_error || 'Failed to load job listings');
      }
    );
  }

  submitJobForm() {
    if (this.jobForm.invalid) {
      this.jobForm.markAllAsTouched();
      this.toastr.error(this.recruiterTabMessages.job_validation_error || 'Please complete all required job fields');
      return;
    }

    const payload: any = {
      ...this.jobForm.value,
      action: this.isJobEdit ? 'update' : 'create'
    };

    if (this.isJobEdit) {
      payload.id = this.jobEditId;
    }

    this.adminService.manageJob(payload).subscribe(
      (res: any) => {
        this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');

        this.jobForm.reset({
          admin_user_id: this.adminUserId,
          company_name: this.companyName,
          status: "active"
        });

        this.isJobEdit = false;
        this.jobEditId = null;
        this.loadJobList();
      },
      err => {
        this.toastr.error(this.recruiterTabMessages.job_save_error || 'Failed to save job posting');
      }
    );
  }


  editJob(job: any) {
    this.isJobEdit = true;
    this.jobEditId = job.id;
    this.jobForm.patchValue(job);
  }

  deleteJob(id: number) {
    const payload = { action: 'delete', id };

    this.adminService.manageJob(payload).subscribe(
      (res: any) => {
        this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');
        this.loadJobList();
      },
      err => {
        this.toastr.error(this.recruiterTabMessages.job_delete_error || 'Failed to delete job posting');
      }
    );
  }


  // ---------------- EMAIL TEMPLATE CODE (unchanged) ----------------

  initTemplateForm(): void {
    this.templateForm = this.fb.group({
      type: ['', Validators.required],
      subject: ['', Validators.required],
      body: ['', Validators.required],
      admin_user_id: [this.adminUserId]
    });
  }

  loadTemplates(): void {
    const payload = { action: 'read' };
    this.emailService.manageTemplate(payload).subscribe({
      next: (res: any) => {
        this.templates = res.data || [];
      },
      error: (err) => console.error('Error fetching templates:', err)
    });
  }

  onTemplateSubmit(): void {
    if (this.templateForm.invalid) {
      this.templateForm.markAllAsTouched();
      this.toastr.error(this.recruiterTabMessages.template_validation_error || 'Please complete all required template fields');
      return;
    }

    this.isSubmitting = true;

    const payload = {
      ...this.templateForm.value,
      admin_user_id: this.adminUserId,
      action: this.editingTemplateId ? 'update' : 'create',
      id: this.editingTemplateId || undefined
    };

    this.emailService.manageTemplate(payload).subscribe({
      next: (res: any) => {
        this.isSubmitting = false;
        this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');
        this.resetTemplateForm(true);
        this.loadTemplates();

        if (this.editingTemplateId !== null) {
          if (this.modalRef) {
            this.modalRef.close('submit');
          }
        }

        this.editingTemplateId = null;
      },
      error: (err) => {
        this.isSubmitting = false;
        this.toastr.error(err.error?.message || this.recruiterTabMessages.template_save_error || 'Failed to save template');
      }
    });
  }

  editTemplate(template: any): void {
    this.editingTemplateId = template.id;
    this.templateForm.patchValue(template);
  }

  deleteTemplate(id: number): void {
    const payload = { action: 'delete', id };

    this.emailService.manageTemplate(payload).subscribe({
      next: (res: any) => {
        this.toastr.success(res.message || this.recruiterTabMessages.default_success || 'Operation successful');
        this.loadTemplates();
      },
      error: (err) => {
        this.toastr.error(this.recruiterTabMessages.template_delete_error || 'Failed to delete email template');
      }
    });
  }

  resetTemplateForm(keepModalOpen: boolean = false): void {
    this.templateForm.reset({
      admin_user_id: this.adminUserId
    });
    this.editingTemplateId = null;

    if (!keepModalOpen && this.modalRef) {
      this.modalRef.dismiss('cancel');
    }
  }
  openEmailTemplateModal(content: any): void {
    this.modalRef = this.modalService.open(content, {
      size: 'xl',
      centered: true,
      scrollable: true
    });
  }
}
