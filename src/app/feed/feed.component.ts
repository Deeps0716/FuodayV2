import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { FeedassignService } from '../servicesFiles/feedassign.service';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TaskRelateService } from '../servicesFiles/taskrelate.service';
import { PerformanceService } from '../servicesFiles/performance.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { AdminUserService } from '../servicesFiles/admin-user.service';

@Component({
  selector: 'app-feed',
  standalone: false,
  templateUrl: './feed.component.html',
  styleUrl: './feed.component.scss'
})
export class FeedComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  schedules: any[] = [];
  assignedToMe: any[] = [];
  assignedByMe: any[] = [];
  status: any = '';
  comment: any = '';
  progressNote: any = '';
  projects: any[] = [];
  calendarDays: { day: number; events: any[] }[] = [];
  currentMonthYear: string | undefined;
  taskStatusMessage = '';
  assignedToMeForm: any[] = [];
  todayDate: string = '';
  taskForm: FormGroup;
  successMessage: string = '';
  errorMessage: string = '';
  errorMessageTask: string = '';
  userId!: number;
  adminuserId!: number;
  isBrowser!: boolean;
  showTaskPopup = false;
  showCommandPopup = false;

  // Store the ID of the task selected for an update
  selectedTaskId: number | null = null;

  filteredAssignedToMe: any[] = [];
  filteredAssignedByMe: any[] = [];

  assignedToMeSearch: string = '';
  assignedToMeDate: string = '';
  assignedByMeSearch: string = '';
  assignedByMeDate: string = '';
  activeTab: string = 'assigned';
  activeSubTab: string = 'Pending';
  p1: number = 1;
  p2: number = 1;

  constructor(
    private feedassignService: FeedassignService,
    private fb: FormBuilder,
    private taskService: TaskRelateService,
    private performanceService: PerformanceService,
    private loadingService: LoadingService,
    private adminUserService: AdminUserService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.taskForm = this.fb.group({
      web_user_id: ['', Validators.required],
      date: ['', Validators.required],
      description: ['', Validators.required],
      assigned_by: ['', Validators.required],
      assigned_by_id: [''],
      assigned_to: ['', Validators.required],
      assigned_to_id: ['', Validators.required],
      project_id: [''],
      project: [''],
      priority: ['', Validators.required],
      deadline: ['', Validators.required],
    });
  }

  openTaskPopup() {
    this.showTaskPopup = true;
  }

  closeTaskPopup() {
    this.showTaskPopup = false;
  }

  // Modified to accept the selected task
  openCommandPopup(task: any) {
    this.selectedTaskId = task.id; // Store the ID of the task to be updated
    this.showCommandPopup = true;
  }

  closeCommandPopup() {
    this.showCommandPopup = false;
    this.selectedTaskId = null; // Clear the selected task ID
    // Reset form fields and message
    this.status = '';
    this.progressNote = '';
    this.comment = '';
    this.taskStatusMessage = '';
  }

  onAssignedToChange(event: any): void {
    const selectedWebUserId = event.target.value;
    const selectedEmp = this.assignedToMeForm.find(emp => emp.web_user_id == selectedWebUserId);
    if (selectedEmp) {
      this.taskForm.patchValue({
        assigned_to: selectedEmp.emp_name
      });
    } else {
      this.taskForm.patchValue({
        assigned_to: ''
      });
    }
  }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    const deadLinetoday = new Date();
    const yyyy = deadLinetoday.getFullYear();
    const mm = String(deadLinetoday.getMonth() + 1).padStart(2, '0');
    const dd = String(deadLinetoday.getDate()).padStart(2, '0');
    this.todayDate = `${yyyy}-${mm}-${dd}`;

    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const options: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
    this.currentMonthYear = now.toLocaleDateString('en-US', options);

    this.isBrowser = isPlatformBrowser(this.platformId);

    if (this.isBrowser) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.userId = user.id;
        this.adminuserId = user.admin_user_id;

        this.taskForm.patchValue({
          web_user_id: user.id,
          assigned_by_id: user.id,
          assigned_by: user.name,
          date: today,
        });

        this.loadFeeds();

        this.adminUserService.getAllEmployeesName(this.adminuserId).subscribe({
          next: (res) => {
            if (res.status === 'Success') {
              this.assignedToMeForm = res.data;
            } else {
              this.errorMessage = 'Failed to load employee data.';
            }
          },
          error: (err) => {
            console.error(err);
            this.errorMessage = 'Error while fetching employee data.';
          }
        });
      } else {
        this.errorMessage = 'User not found in local storage.';
      }
    }
  }

  loadFeeds() {
    this.feedassignService.getFeeds(this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.assignedToMe = res.data.assigned;
          this.assignedByMe = res.data.pending;

          // Initialize filters
          this.filterAssignedToMe();
          this.filterAssignedByMe();
        } else {
          this.errorMessage = 'Failed to load feed data.';
        }
      },
      error: (err) => {
        console.error(err);
        this.errorMessage = 'Error while fetching feed data.';
      }
    });
  }

  submitTask() {
    this.taskService.createTask(this.taskForm.value).subscribe({
      next: (res) => {
        this.successMessage = res.message;
        this.errorMessage = '';
        this.taskForm.reset();

        this.taskForm.patchValue({
          web_user_id: this.userId,
          assigned_by_id: this.userId
        });

        this.loadFeeds(); // Refresh the lists

        setTimeout(() => {
          this.successMessage = '';
          this.closeTaskPopup();
        }, 1000);
      },
      error: (err) => {
        this.successMessage = '';
        this.errorMessage = err.error?.message || 'Something went wrong';
      },
    });
  }

  // Modified to use the stored selectedTaskId
  updateStatus() {
    if (this.selectedTaskId === null) {
      this.taskStatusMessage = 'Error: No task has been selected.';
      return;
    }

    const payload = {
      task_id: this.selectedTaskId, // Use the stored ID
      web_user_id: this.userId,
      status: this.status,
      progress: this.progressNote,
      comment: this.comment
    };

    this.performanceService.updateTaskStatus(payload).subscribe({
      next: (res) => {
        this.taskStatusMessage = res.message;
        this.loadFeeds(); // Refresh data to reflect the change

        setTimeout(() => {
          this.closeCommandPopup(); // This will reset fields and close the popup
        }, 1000);
      },
      error: (err) => {
        this.taskStatusMessage = err.error?.message || 'Update failed';
      }
    });
  }
  // In your feed.component.ts file

  // In your feed.component.ts file

  // Corrected filter logic for "Assigned Works"
  filterAssignedToMe() {
    this.filteredAssignedToMe = this.assignedToMe.filter(task => {
      const searchTerm = this.assignedToMeSearch.toLowerCase();

      const matchSearch = !searchTerm ||
        task.project?.toLowerCase().includes(searchTerm) ||
        task.assigned_by?.toLowerCase().includes(searchTerm);

      // ✅ FIXED: Reformat the filter date from YYYY-MM-DD to DD-MM-YYYY to match the task data format.
      let matchDate = true; // Default to true if no date is selected.
      if (this.assignedToMeDate) {
        const parts = this.assignedToMeDate.split('-'); // -> ["2025", "09", "25"]
        const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // -> "25-09-2025"
        matchDate = task.date === formattedDate;
      }

      return matchSearch && matchDate;
    });
  }

  // Corrected filter logic for "Pending Works"
  filterAssignedByMe() {
    this.filteredAssignedByMe = this.assignedByMe.filter(task => {
      const searchTerm = this.assignedByMeSearch.toLowerCase();

      const matchSearch = !searchTerm ||
        task.project?.toLowerCase().includes(searchTerm) ||
        task.assigned_to?.toLowerCase().includes(searchTerm);

      // ✅ FIXED: Reformat the filter date from YYYY-MM-DD to DD-MM-YYYY to match the task data format.
      let matchDate = true; // Default to true if no date is selected.
      if (this.assignedByMeDate) {
        const parts = this.assignedByMeDate.split('-'); // -> ["2025", "09", "25"]
        const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // -> "25-09-2025"
        matchDate = task.date === formattedDate;
      }

      return matchSearch && matchDate;
    });
  }

  // Add these two new methods to your FeedComponent class

  clearAssignedToMeFilters() {
    this.assignedToMeSearch = '';
    this.assignedToMeDate = '';
    this.filterAssignedToMe(); // Re-run the filter to update the list
  }

  clearAssignedByMeFilters() {
    this.assignedByMeSearch = '';
    this.assignedByMeDate = '';
    this.filterAssignedByMe(); // Re-run the filter to update the list
  }

  setTab(tab: string) {
    this.activeTab = tab;
    this.activeSubTab = 'Pending'; // Reset sub-tab on main tab change
    this.p1 = 1;
    this.p2 = 1;
  }

  setSubTab(subTab: string) {
    this.activeSubTab = subTab;
    this.p1 = 1;
    this.p2 = 1;
  }

  getFilteredTasks(tasks: any[], subTab: string): any[] {
    return tasks.filter(task => {
      const statusMatch = task.status?.toLowerCase() === subTab.toLowerCase() ||
        (subTab === 'In Progress' && task.status?.toLowerCase() === 'progress');
      return statusMatch;
    });
  }

  toggleTaskExpansion(task: any) {
    task.expanded = !task.expanded;
  }

}
