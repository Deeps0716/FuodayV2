import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { ProfileService } from '../servicesFiles/profile.service';
import { AuthService } from '../servicesFiles/auth.service';
import { WebuserService } from '../servicesFiles/webuser.service';
import { forkJoin } from 'rxjs';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';

@Component({
  selector: 'app-profile',
  standalone: false,
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  editingEducationIndex: number | null = null;
  userId!: number;
  adminId!: number;
  id!: number;
  profileData: any;
  errorMessage = '';
  successMessage = '';
  styleName = '';
  backgroundStyle = '';
  selectedUserId!: number;
  selectedFile: File | null = null;
  showEditPopup = false;
  selectedWelcomeImage: File | null = null;
  welcomeSuccessMessage = '';
  isEditing = false;
  isAboutEditing = false;
  isSkillEditing = false;
  isEmployeeEditing = false;
  isOnboardEditing = false;
  isExperienceEditing = false;
  isEducationEditing = false;
  showWelcomeEditPopup = false;
  editingExperienceIndex: number | null = null;

  // Custom Popup State
  showDeleteExperiencePopup: boolean = false;
  experienceToDeleteIndex: number | null = null;
  experienceToDeletePayload: any = null;

  showDeleteSkillPopup: boolean = false;
  skillToDeleteIndex: number | null = null;
  skillToDeletePayload: any = null;

  showDeleteEducationPopup: boolean = false;
  educationToDeleteIndex: number | null = null;
  educationToDeletePayload: any = null;

  profileForm: FormGroup;
  aboutForm: FormGroup;
  skillForm: FormGroup;
  onboardForm: FormGroup;
  onexperienceForm: FormGroup;
  educationForm: FormGroup;
  employeeForm: FormGroup;
  editForm: FormGroup;
  welcomeForm: FormGroup;
  showReferralPopup = false;
  referredEmployees: any[] = [];
  onboarded = 0;
  maxValue = 100;
  circumference = 2 * Math.PI * 54;
  strokeOffset = this.circumference;
  private isBrowser = false;
  onboardingFileNames: { [key: string]: string } = {};
  profileMessages: any = {};
  fileFields = [
    { name: 'photo', label: 'Photo' },
    { name: 'pan', label: 'PAN' },
    { name: 'passbook', label: 'Passbook' },
    { name: 'payslip', label: 'Payslip' },
    { name: 'offer_letter', label: 'Offer Letter' },
    { name: 'adhaar', label: 'Adhaar' },
    { name: 'close_letter', label: 'Close Letter' }
  ];
  uploadedFlags: { [key: string]: boolean } = {
    photo: false,
    pan: false,
    passbook: false,
    payslip: false,
    offer_letter: false,
    adhaar: false,
    close_letter: false
  };

  constructor(
    private profileService: ProfileService,
    private authService: AuthService,
    private fb: FormBuilder,
    private webuserService: WebuserService,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private globalMessageService: GlobalMessageService
  ) {
    this.profileForm = this.fb.group({
      web_user_id: [''],
      first_name: [''],
      last_name: [''],
      dob: [''],
      official_email: [''],
      address: ['']
    });

    this.aboutForm = this.fb.group({
      web_user_id: [''],
      about: ['']
    });

    this.skillForm = this.fb.group({
      web_user_id: [''],
      skills: this.fb.array([])
    });

    this.onboardForm = this.fb.group({
      web_user_id: [''],
      welcome_email_sent: [''],
      scheduled_date: [''],
      photo: [''],
      pan: [''],
      passbook: [''],
      payslip: [''],
      offer_letter: [''],
      adhaar: [''],
      close_letter: ['']
    });

    this.onexperienceForm = this.fb.group({
      experiences: this.fb.array([])
    });

    this.employeeForm = this.fb.group({
      web_user_id: [''],
      department: [''],
      designation: [''],
      date_of_joining: [''],
      reporting_manager_name: [''],
      emp_id: [''],
    });

    this.educationForm = this.fb.group({
      web_user_id: [''],
      educations: this.fb.array([])
    });

    this.editForm = this.fb.group({
      name: ['', Validators.required],
      phone: ['']
    });

    this.welcomeForm = this.fb.group({
      quote: [''],
      author: [''],
      image: ['']
    });
  }


  get educations(): FormArray {
    return this.educationForm.get('educations') as FormArray;
  }
  createExperienceGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id || null],
      web_user_id: [this.userId],
      company_name: [data.company_name || ''],
      no_of_yrs: [data.no_of_yrs || ''],
      role: [data.role || ''],
      duration: [data.duration || ''],
      responsibilities: [data.responsibilities || ''],
      achievements: [data.achievements || '']
    });
  }
  get experiences(): FormArray {
    return this.onexperienceForm.get('experiences') as FormArray;
  }

  get skills(): FormArray {
    return this.skillForm.get('skills') as FormArray;
  }

  getFileName(url: string): string {
    if (!url || url === 'not uploaded') {
      return 'Not uploaded';
    }
    try {
      const decodedUrl = decodeURIComponent(url);
      return decodedUrl.substring(decodedUrl.lastIndexOf('/') + 1);
    } catch (e) {
      return url.substring(url.lastIndexOf('/') + 1);
    }
  }

  viewFile(url: string): void {
    if (url && url !== 'not uploaded') {
      window.open(url, '_blank');
    } else {
      this.toastr.warning(this.profileMessages.no_file_to_view || "No file available to view.");

    }
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    this.globalMessageService.messages$.subscribe(msgs => {
      this.profileMessages = msgs.profile || {};
    });

    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.styleName = user.admin_user.company_word;
        this.backgroundStyle = this.styleName === 'ar'
          ? 'url("/assets/images/fuoday/bg/welbg-areg.png")'
          : 'url("/assets/images/fuoday/bg/welbg.png")';
      }
    }

    const user = this.authService.getUserData();
    if (!user) {
      this.errorMessage = 'User not found in local storage.';
      return;
    }
    this.userId = user.id;
    this.loadProfile();
  }

  cancelEditItem(index: number): void {
    const eduGroup = this.educations.at(index);
    const eduId = eduGroup.get('id')?.value;

    if (!eduId) {
      this.educations.removeAt(index);
    } else {
      const originalData = this.profileData.education.find((e: any) => e.id === eduId);
      if (originalData) {
        eduGroup.patchValue(originalData);
      }
    }

    this.editingEducationIndex = null;
  }

  loadProfile(): void {
    this.profileService.getProfile(this.userId).subscribe({
      next: (response) => {
        if (response.status !== 'Success') return;

        this.profileData = response.data;
        const [firstName, lastName] = response.data.name.split(' ');

        this.profileForm.patchValue({
          web_user_id: this.userId,
          first_name: firstName,
          last_name: lastName,
          dob: response.data.dob,
          official_email: response.data.email,
          address: response.data.address
        });

        this.aboutForm.patchValue({
          web_user_id: this.userId,
          about: response.data.about
        });

        this.skillForm.patchValue({ web_user_id: this.userId });
        this.skills.clear();
        (response.data.skills || []).forEach((skill: any) => this.addSkill(skill));

        if (response.data?.experiences?.length > 0) {
          this.experiences.clear();
          response.data.experiences.forEach((exp: any) => {
            this.experiences.push(this.createExperienceGroup(exp));
          });
        } else {
          this.experiences.clear();
          this.experiences.push(this.createExperienceGroup());
        }

        this.educationForm.patchValue({
          web_user_id: this.userId,
        });

        this.educations.clear();

        if (response.data?.education && Array.isArray(response.data.education)) {
          response.data.education.forEach((edu: any) => {
            this.educations.push(this.createEducationGroup(edu));
          });
        }

        if (response.data?.onboardings) {
          this.onboardForm.patchValue({
            web_user_id: this.userId,
            welcome_email_sent: response.data.onboardings.welcome_email_sent ?? '',
            scheduled_date: response.data.onboardings.scheduled_date ?? ''
          });

          this.fileFields.forEach(field => {
            if (response.data.onboardings[field.name]) {
              this.uploadedFlags[field.name] = true;
            }
          });
        }

        if (response.data?.welcome_card) {
          this.welcomeForm.patchValue({
            quote: response.data.welcome_card.quote || '',
            author: response.data.welcome_card.author || ''
          });
        }

        if (this.profileData) {
          this.employeeForm.patchValue({
            web_user_id: this.userId,
            department: this.profileData.department || '',
            designation: this.profileData.designation || '',
            date_of_joining: this.profileData.date_of_joining || '',
            reporting_manager_name: this.profileData.reporting_manager_name || '',
            emp_id: this.profileData.emp_id || ''
          });
        }

        this.updateProgress(response.data?.referred_summary?.onboarded ?? 0);
      },
      error: (err) => {
        this.errorMessage = 'Failed to fetch profile data.';
        console.error(err);
      }
    });
  }


  openEditPopup(user: any) {
    this.selectedUserId = this.userId;
    this.editForm.patchValue({
      name: this.profileData.name,
      phone: this.profileData.personal_contact_no
    });
    this.selectedFile = null;
    this.showEditPopup = true;
  }

  closeEditPopup() {
    this.showEditPopup = false;
  }

  onFileChange(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
    }
  }

  addExperience(): void {
    const newExperienceGroup = this.createExperienceGroup();
    this.experiences.push(newExperienceGroup);
    this.editingExperienceIndex = this.experiences.length - 1;
  }

  removeExperience(index: number): void {
    const expGroup = this.experiences.at(index);
    const expId = expGroup.get('id')?.value;

    if (!expId) {
      this.experiences.removeAt(index);

      if (this.profileData?.experiences) {
        this.profileData.experiences.splice(index, 1);
      }

      this.editingExperienceIndex = null;
      return;
    }

    const payload = {
      web_user_id: this.userId,
      id: expId
    };

    this.experienceToDeletePayload = payload;
    this.experienceToDeleteIndex = index;
    this.showDeleteExperiencePopup = true;
  }

  confirmDeleteExperience(): void {
    if (!this.experienceToDeletePayload || this.experienceToDeleteIndex === null) return;

    this.profileService.deleteExperience(this.experienceToDeletePayload).subscribe({
      next: (response) => {
        if (response) {
          if (this.experienceToDeleteIndex !== null) {
            this.experiences.removeAt(this.experienceToDeleteIndex);
          }

          const expId = this.experienceToDeletePayload.id;

          if (this.profileData?.experiences) {
            this.profileData.experiences =
              this.profileData.experiences.filter((exp: any) => exp.id !== expId);
          }

          this.editingExperienceIndex = null;
          this.cancelDeleteExperience();
        } else {
          this.errorMessage = 'Failed to delete experience';
          console.error(this.errorMessage);
          this.cancelDeleteExperience();
        }
      },
      error: (err) => {
        console.error('Error deleting experience:', err);
        this.toastr.error(this.profileMessages.experience_delete_error || 'Error deleting experience');
        this.cancelDeleteExperience();
      }
    });
  }

  cancelDeleteExperience(): void {
    this.showDeleteExperiencePopup = false;
    this.experienceToDeleteIndex = null;
    this.experienceToDeletePayload = null;
  }



  submitEdit() {
    const formData = new FormData();
    formData.append('name', this.editForm.get('name')?.value);
    formData.append('phone', this.editForm.get('phone')?.value);
    if (this.selectedFile) {
      formData.append('profile', this.selectedFile);
    }

    this.webuserService.updateWebUser(this.selectedUserId, formData).subscribe({
      next: () => {
        this.successMessage = 'User updated successfully';
        this.closeEditPopup();
        this.loadProfile();
      },
      error: (err) => {
        console.error(err);
        this.toastr.error(this.profileMessages.update_failed || "Update failed");
      }
    });
  }

  // MODIFICATION: Update onFileSelected to store the file name for UI display
  onFileSelected(event: any, fieldName: string): void {
    const file = event.target.files[0];

    if (file) {
      if (file.type !== 'application/pdf') {
        this.toastr.info(this.profileMessages.pdf_only || "Only PDF files are allowed. Please select a PDF file.");
        event.target.value = '';
        return;
      }

      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        this.toastr.info(this.profileMessages.file_size_limit || "File size must be less than 5MB. Please select a smaller file.");
        event.target.value = '';
        return;
      }

      this.onboardForm.patchValue({ [fieldName]: file });
      this.onboardingFileNames[fieldName] = file.name;
      this.uploadedFlags[fieldName] = true;
    }
  }

  updateProgress(value: number): void {
    this.onboarded = value;
    const percentage = Math.min(value / this.maxValue, 1);
    this.strokeOffset = this.circumference * (1 - percentage);
  }

  addSkill(skill: any = { id: null, skill: '', level: '' }): void {
    this.skills.push(this.fb.group({
      id: [skill.id], // ✅ Add id control
      skill: [skill.skill],
      level: [skill.level]
    }));
  }

  removeSkill(index: number): void {
    const skillGroup = this.skills.at(index);

    const skillId = skillGroup.get('id')?.value;
    const skillName = skillGroup.get('skill')?.value;
    const skillLevel = skillGroup.get('level')?.value;

    if (!skillId) {
      this.skills.removeAt(index);
      return;
    }

    const payload = {
      web_user_id: this.userId,
      id: skillId,
      skill: skillName,
      level: skillLevel,
    };

    // Show popup instead of confirm
    this.skillToDeletePayload = payload;
    this.skillToDeleteIndex = index;
    this.showDeleteSkillPopup = true;
  }

  confirmDeleteSkill(): void {
    if (!this.skillToDeletePayload || this.skillToDeleteIndex === null) return;

    this.profileService.deleteSkill(this.skillToDeletePayload).subscribe({
      next: (response) => {
        if (response) {
          if (this.skillToDeleteIndex !== null) {
            this.skills.removeAt(this.skillToDeleteIndex);
          }
          this.cancelDeleteSkill();
        } else {
          this.errorMessage = 'Failed to delete skill: ' + response.message;
          console.error(this.errorMessage);
          this.cancelDeleteSkill();
        }
      },
      error: (err) => {
        this.errorMessage = 'Error deleting skill.';
        console.error('API error:', err);
        this.toastr.error(this.profileMessages.skill_delete_error || 'Error deleting skill');
        this.cancelDeleteSkill();
      }
    });
  }

  cancelDeleteSkill(): void {
    this.showDeleteSkillPopup = false;
    this.skillToDeleteIndex = null;
    this.skillToDeletePayload = null;
  }

  // Toggle Edit Sections
  enableEdit() { this.isEditing = true; }
  enableAboutEdit() { this.isAboutEditing = true; }
  enableSkillEdit() { this.isSkillEditing = true; }
  enableEmployeeEdit() {
    this.isEmployeeEditing = true;
    // ADDED THIS patchValue logic
    this.employeeForm.patchValue({
      department: this.profileData.department,
      designation: this.profileData.designation,
      date_of_joining: this.profileData.date_of_joining,
      reporting_manager_name: this.profileData.reporting_manager_name,
      emp_id: this.profileData.emp_id
    });
  }
  enableExperienceEdit() {
    this.isExperienceEditing = true;
    this.editingExperienceIndex = null; // <-- ADD THIS
  }


  enableEducationEdit() {
    this.isEducationEditing = true;
    this.editingEducationIndex = null; // Reset editing index
    this.educations.clear(); // Clear the form array

    // Repopulate the form array from the loaded profile data
    if (this.profileData?.education?.length > 0) {
      this.profileData.education.forEach((edu: any) => {
        this.educations.push(this.createEducationGroup(edu));
      });
    } else {
      // If there are no entries, add one new blank one to start
      this.addEducation();
    }
  }

  // MODIFICATION: Update enableOnboardEdit to populate existing file names
  enableOnboardEdit() {
    this.isOnboardEditing = true;
    this.onboardingFileNames = {}; // Reset file names each time edit is clicked

    if (this.profileData && this.profileData.onboardings && this.profileData.onboardings.length > 0) {
      // Access the first element of the onboardings array
      const onboarding = this.profileData.onboardings[0];
      this.onboardForm.patchValue({
        welcome_email_sent: onboarding.welcome_email_sent || '',
        scheduled_date: onboarding.scheduled_date || ''
      });

      // Populate file names from the existing URLs for display
      this.fileFields.forEach(field => {
        const fileUrl = onboarding[field.name];
        if (fileUrl && fileUrl !== 'not uploaded') {
          this.onboardingFileNames[field.name] = this.getFileName(fileUrl);
        }
      });
    }
  }

  enableWelcomeEdit() {
    this.showWelcomeEditPopup = true;
    this.welcomeForm.patchValue({
      quote: this.profileData.quote || '',
      author: this.profileData.author || ''
    });
  }

  // Save Methods
  saveProfile() {
    if (this.profileForm.valid) {
      this.profileService.updateEmployeeProfile(this.profileForm.value).subscribe({
        next: (res) => {
          if (res.status === 'Success') {
            this.isEditing = false;
            this.ngOnInit();
          }
        }
      });
    }
  }

  saveAbout() {
    if (this.aboutForm.valid) {
      this.profileService.updateEmployeeProfile(this.aboutForm.value).subscribe({
        next: (res) => {
          if (res.status === 'Success') {
            this.isAboutEditing = false;
            this.ngOnInit();
          }
        }
      });
    }
  }


  saveSkill() {
    if (this.skillForm.valid) {
      const payloads = this.skills.controls.map(skillGroup => ({
        web_user_id: this.userId,

        id: skillGroup.value.id || null,
        skill: skillGroup.value.skill,
        level: skillGroup.value.level
      }));

      const requests = payloads.map(payload =>
        this.profileService.updateOrCreateSkill(payload)
      );

      forkJoin(requests).subscribe({
        next: (responses) => {
          this.isSkillEditing = false;
          this.ngOnInit();
        },
        error: (err) => {
          console.error('Error saving skills:', err);
          this.errorMessage = 'Failed to save skills.';
        }
      });
    } else {
      this.skillForm.markAllAsTouched();
    }
  }



  saveonboard() {
    if (this.onboardForm.valid) {
      const formData = new FormData();
      formData.append('web_user_id', this.userId.toString());

      Object.entries(this.onboardForm.value).forEach(([key, value]) => {
        if (value instanceof File) {
          formData.append(key, value);
        } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          formData.append(key, value.toString());
        }
      });

      this.profileService.updateOnboardingDocuments(formData).subscribe({
        next: (res) => {
          if (res.status === 'Success') {
            this.isOnboardEditing = false;
            this.ngOnInit();
          } else {
            this.errorMessage = 'Failed to update onboarding documents.';
          }
        },
        error: (err) => {
          this.errorMessage = 'Error updating onboarding documents.';
          console.error(err);
        }
      });
    }
  }

  saveExperience() {
    const experiencesToSave = this.experiences.controls.map(group => {
      const value = group.value;
      return {
        id: value.id || null,
        web_user_id: this.userId,
        company_name: value.company_name,
        no_of_yrs: value.no_of_yrs,
        role: value.role,
        duration: value.duration,
        responsibilities: value.responsibilities,
        achievements: value.achievements || ''
      };
    });

    if (experiencesToSave.length === 0) {
      this.toastr.info(this.profileMessages.no_experiences_save || 'No experiences to save.');
      return;
    }
    const requests = experiencesToSave.map(payload =>
      this.profileService.updateOrCreateExperience(payload)
    );

    forkJoin(requests).subscribe({
      next: (responses) => {
        responses.forEach((response: any, index: number) => {
          if (response.data && response.data.id) {
            this.experiences.at(index).patchValue({ id: response.data.id });
          }
        });
        this.profileData.experiences = experiencesToSave;

        this.isExperienceEditing = false;
        this.loadProfile();
      },
      error: (error) => {
        console.error('Error saving experiences:', error);
        this.toastr.error(this.profileMessages.save_experiences_error || 'Error saving experiences. Check all fields.');
      }
    });
  }
  saveEducation() {
    const educationsToSave = this.educations.controls.map((group) => {
      const value = group.value;
      return {
        id: value.id || null,
        web_user_id: this.userId,
        qualification: value.qualification,
        university: value.university,
        year_of_passing: value.year_of_passing,
      };
    });

    if (educationsToSave.length === 0) {
      this.profileData.education = [];
      this.isEducationEditing = false;
      this.toastr.success(this.profileMessages.education_saved_empty || 'Education saved with no entries.');
      return;
    }

    const requests = educationsToSave.map((payload) =>
      this.profileService.updateOrCreateEducation(payload)
    );
    forkJoin(requests).subscribe({
      next: (responses) => {
        this.toastr.success(this.profileMessages.education_saved_success || 'All education entries saved successfully!');
        this.isEducationEditing = false;
        this.editingEducationIndex = null;
        this.loadProfile();
      },
      error: (error) => {
        console.error('Error saving education entries:', error);
        this.toastr.error(this.profileMessages.education_save_error || 'Error saving education entries');
      },
    });
  }



  saveEmployee() {
    const payload = {
      web_user_id: this.userId,
      department: this.employeeForm.value.department,
      designation: this.employeeForm.value.designation,
      date_of_joining: this.employeeForm.value.date_of_joining,
      reporting_manager_name: this.employeeForm.value.reporting_manager_name,
      emp_id: this.employeeForm.value.emp_id,
    };

    this.profileService.updateEmploymentDetails(this.userId, payload).subscribe({
      next: (res: any) => {
        if (res.status === 'Success') {
          this.toastr.success(this.profileMessages.employment_updated_success || 'Employment details updated successfully!');
          this.isEmployeeEditing = false;
          this.ngOnInit();
        } else {
          this.toastr.error((this.profileMessages.update_partially_failed || 'Update failed: ') + (res.message || 'Unknown error.'));
        }
      },
      error: (err: any) => {
        console.error('Failed to update employment details:', err);
        this.toastr.error(this.profileMessages.employment_update_error || 'Failed to update employment details. Please try again.');
      }
    });
  }


  cancelEmployeeEdit() {
    this.isEmployeeEditing = false;
    this.employeeForm.patchValue({
      department: this.profileData.department,
      designation: this.profileData.designation,
      date_of_joining: this.profileData.date_of_joining,
      reporting_manager_name: this.profileData.reporting_manager_name,
      emp_id: this.profileData.emp_id
    });
  }

  cancelAboutEdit() {
    this.isAboutEditing = false;
    this.aboutForm.patchValue({ about: this.profileData.about });
  }

  cancelSkillEdit() {
    this.isSkillEditing = false;
    this.skillForm.patchValue({ skill: this.profileData.skills });
  }

  cancelPersonalEdit() {
    this.isEditing = false;
    this.loadProfile();
  }

  cancelOnboardingEdit() {
    this.isOnboardEditing = false;
    this.onboardingFileNames = {};
    this.onboardForm.reset();
    this.loadProfile();
  }
  cancelExperienceEdit() {
    this.isExperienceEditing = false;
    this.editingExperienceIndex = null;
    this.experiences.clear();
    if (this.profileData?.experiences?.length > 0) {
      this.profileData.experiences.forEach((exp: any) => {
        this.experiences.push(this.createExperienceGroup(exp));
      });
    }
  }

  editExperience(index: number) {
    this.editingExperienceIndex = index;
  }

  cancelEditExperience() {
    this.editingExperienceIndex = null;
    const experiences = this.profileData?.experiences || [];
    if (experiences[this.editingExperienceIndex!]) {
      this.experiences.at(this.editingExperienceIndex!).patchValue(experiences[this.editingExperienceIndex!]);
    }
  }

  saveEditExperience(index: number) {
    const expGroup = this.experiences.at(index);
    const value = expGroup.value;
    const payload = {
      id: value.id || null,
      web_user_id: this.userId,
      company_name: value.company_name,
      no_of_yrs: value.no_of_yrs,
      role: value.role,
      duration: value.duration,
      responsibilities: value.responsibilities,
      achievements: value.achievements || ''
    };

    this.profileService.updateOrCreateExperience(payload).subscribe({
      next: (response: any) => {
        if (response.data && response.data.id) {
          expGroup.patchValue({ id: response.data.id });
        }
        this.loadProfile();
        this.editingExperienceIndex = null;
        this.toastr.success(this.profileMessages.experience_saved_success || 'Experience saved successfully');
      },
      error: (error) => {
        this.toastr.error(this.profileMessages.experience_save_error || 'Error saving experience');
        console.error(error);
      }
    });
  }


  createEducationGroup(data: any = {}): FormGroup {
    return this.fb.group({
      id: [data.id ? Number(data.id) : null],
      web_user_id: [this.userId],
      qualification: [data.qualification || ''],
      university: [data.university || ''],
      year_of_passing: [data.year_of_passing || ''],
    });
  }

  addEducation(): void {
    this.educations.push(this.createEducationGroup());
    this.editingEducationIndex = this.educations.length - 1;
  }

  editEducation(index: number) {
    this.editingEducationIndex = index;
  }

  removeEducation(index: number): void {
    const eduGroup = this.educations.at(index);
    const eduId = eduGroup.get('id')?.value;

    if (!eduId) {
      this.educations.removeAt(index);
      if (this.profileData?.education) {
        this.profileData.education.splice(index, 1);
      }
      this.editingEducationIndex = null;
      return;
    }
    const payload = {
      web_user_id: this.userId,
      id: eduId,
    };

    this.educationToDeletePayload = payload;
    this.educationToDeleteIndex = index;
    this.showDeleteEducationPopup = true;
  }

  confirmDeleteEducation(): void {
    if (!this.educationToDeletePayload || this.educationToDeleteIndex === null) return;

    this.profileService.deleteEducation(this.educationToDeletePayload).subscribe({
      next: (response: any) => {
        if (response.status === 'Success') {
          this.toastr.success(this.profileMessages.education_delete_success || 'Education entry deleted successfully!');

          if (this.educationToDeleteIndex !== null) {
            this.educations.removeAt(this.educationToDeleteIndex);
          }

          const eduId = this.educationToDeletePayload.id;

          if (this.profileData?.education) {
            this.profileData.education = this.profileData.education.filter(
              (e: any) => e.id !== eduId
            );
          }
          this.editingEducationIndex = null;
          this.cancelDeleteEducation();
        } else {
          this.toastr.error((this.profileMessages.education_delete_failed || 'Failed to delete education: ') + response.message);
          this.cancelDeleteEducation();
        }
      },
      error: (err) => {
        console.error('Error deleting education:', err);
        this.toastr.error(this.profileMessages.education_delete_error || 'Error deleting education');
        this.cancelDeleteEducation();
      }
    });
  }

  cancelDeleteEducation(): void {
    this.showDeleteEducationPopup = false;
    this.educationToDeleteIndex = null;
    this.educationToDeletePayload = null;
  }

  saveEditEducation(index: number) {
    const eduGroup = this.educations.at(index);
    const value = eduGroup.value;
    const payload = {
      id: value.id || null,
      web_user_id: this.userId,
      qualification: value.qualification,
      university: value.university,
      year_of_passing: value.year_of_passing,
    };

    this.profileService.updateOrCreateEducation(payload).subscribe({
      next: (response: any) => {
        if (response.data && response.data.id) {
          eduGroup.patchValue({ id: response.data.id });
        }
        this.loadProfile();
        this.editingEducationIndex = null;
        this.toastr.success(this.profileMessages.education_entry_saved || 'Education entry saved successfully!');
      },
      error: (error) => {
        this.toastr.error(this.profileMessages.education_entry_save_error || 'Error saving education');
        console.error(error);
      },
    });
  }

  cancelEducationEdit() {
    this.isEducationEditing = false;
    this.editingEducationIndex = null;
    this.loadProfile();
  }

  closeWelcomeEditPopup() {
    this.showWelcomeEditPopup = false;
    this.selectedWelcomeImage = null;
    this.welcomeSuccessMessage = '';
  }

  onWelcomeImageChange(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.selectedWelcomeImage = file;
    }
  }

  submitWelcomeEdit() {
    const formData = new FormData();
    formData.append('web_user_id', this.userId.toString());
    formData.append('quote', this.welcomeForm.get('quote')?.value || '');
    formData.append('author', this.welcomeForm.get('author')?.value || '');

    if (this.selectedWelcomeImage) {
      formData.append('image', this.selectedWelcomeImage);
    }

    this.profileService.updateWelcomeCard(formData).subscribe({
      next: (response: any) => {
        if (response.status === 'Success') {
          this.welcomeSuccessMessage = 'Welcome card updated successfully!';
          setTimeout(() => {
            this.closeWelcomeEditPopup();
            this.loadProfile();
          }, 2000);
        } else {
          console.error('API returned non-success status:', response);
          this.errorMessage = 'Failed to update welcome card: ' + (response.message || 'Unknown error');
        }
      },
      error: (err: any) => {
        console.error('Error updating welcome card:', err);
        this.errorMessage = 'Failed to update welcome card: ' + (err.error?.message || err.message || 'Network error');
      }
    });
  }

  getWidth(level: string): string {
    switch (level) {
      case 'Expert': return '100%';
      case 'Advanced': return '80%';
      case 'Intermediate': return '50%';
      case 'Beginner': return '30%';
      default: return '0%';
    }
  }

  openReferralPopup(): void {
    this.showReferralPopup = true;
    this.referredEmployees = this.profileData?.referred_employees || [];
  }

  closeReferralPopup(): void {
    this.showReferralPopup = false;
  }

}

