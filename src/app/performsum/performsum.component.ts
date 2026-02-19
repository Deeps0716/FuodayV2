import { Component, OnInit, ElementRef, HostListener } from '@angular/core';
import { PerformanceService } from '../servicesFiles/performance.service';
import { AuthService } from '../servicesFiles/auth.service';
import { PerformegoalService } from '../servicesFiles/performegoal.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TaskRelateService } from '../servicesFiles/taskrelate.service';
import { FeedassignService } from '../servicesFiles/feedassign.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-performsum',
  standalone: false,
  templateUrl: './performsum.component.html',
  styleUrls: ['./performsum.component.scss']
})
export class PerformsumComponent implements OnInit {
  userId!: number;
  access: string = '';
  admin_userId!: number;
  UserName: string = '';
  performanceData: any = null;
  pendingGoals: any = null;
  goalProgresses: any = null;
  completedTasks: any = null;
  tasks: any[] = [];
  loading = true;
  errorMessage = '';
  currentPage = 1;
  itemsPerPage = 5;
  greeting: string = '';
  filterDate: string = '';
  filteredTasks: any[] = [];

  // Task assign properties
  showTaskPopup = false;
  taskForm: FormGroup;
  assignedToMeForm: any[] = [];
  selectedEmployees: any[] = [];
  userDepartment: string = '';
  todayDate: string = '';
  successMessage: string = '';
  errorMessageTask: string = '';
  isEditMode: boolean = false;
  currentTaskId: any = null;
  editModeType: 'assigner' | 'assignee' = 'assigner';

  // New properties for search filter
  filteredEmployees: any[] = [];
  employeeSearchText: string = '';
  isEmployeeDropdownOpen: boolean = false;
  availableProjects: any[] = [];


  // New properties for popup visibility
  showPerformancePopup = false;
  showGoalProgressPopup = false;
  showRatingProgressPopup = false;
  showMontlyAttendancePopup = false;
  showCompleteTaskPopup = false;
  showCompleteProjectPopup = false;
  showPendingGoalPopup = false;
  showUpcammingProjectPopup = false;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const employeeSelector = this.el.nativeElement.querySelector('.employee-selection-container');
    if (employeeSelector && !employeeSelector.contains(event.target)) {
      this.isEmployeeDropdownOpen = false;
    }

    // Also close download menu if open
    if (this.showDownloadMenu) {
      this.showDownloadMenu = false;
    }
  }
  constructor(
    private performanceService: PerformanceService,
    private authService: AuthService,
    private performegoalService: PerformegoalService,
    private fb: FormBuilder,
    private taskService: TaskRelateService,
    private feedassignService: FeedassignService,
    private el: ElementRef // Inject ElementRef
  ) {
    // Initialize the taskForm FormGroup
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
      status: [''],
      progress_note: ['']
    });
  }

  ngOnInit(): void {
    this.setGreeting();

    // Set today's date for the deadline input
    const deadLinetoday = new Date();
    const yyyy = deadLinetoday.getFullYear();
    const mm = String(deadLinetoday.getMonth() + 1).padStart(2, '0');
    const dd = String(deadLinetoday.getDate()).padStart(2, '0');
    this.todayDate = `${yyyy}-${mm}-${dd}`;

    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.admin_userId = user.admin_user_id;
      this.UserName = user.name;

      // Auto-fill user data into the task form
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      this.taskForm.patchValue({
        web_user_id: this.userId,
        assigned_by_id: this.userId,
        assigned_by: this.UserName,
        date: today,
      });

      this.fetchPerformanceData();
      this.fetchAssignedToEmployees();
    } else {
      this.errorMessage = 'User not found.';
      this.loading = false;
    }

    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userId = user.id;
      this.access = user.employee_details.access;

    }
  }

  fetchPerformanceData(): void {
    this.performanceService.getProfile(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'Success') {
          this.performanceData = response.data;
          this.pendingGoals = response.data.pending_goals;
          this.goalProgresses = response.data.goal_progress;
          this.completedTasks = response.data.completed_tasks;
          this.tasks = response.data.tasks;
          this.applyFilter(); // Initialize and apply filtering
          this.loading = false;
        }
      },
      error: (error) => {
        this.errorMessage = 'Failed to load performance data.';
        console.error(error);
        this.loading = false;
      }
    });
  }

  //   fetchAssignedToEmployees(): void {
  //   this.feedassignService.getEmployeeByAdmin(this.userId).subscribe({
  //     next: (res) => {
  //       if (res.status === 'Success') {
  //         if(this.access === "management" || this.access === "hr") {
  //           this.assignedToMeForm = res.data;
  //           this.filteredEmployees = res.data;

  //         }else if((this.access === "employee")){
  //           this.assignedToMeForm = res.same_emp_department;
  //           this.filteredEmployees = res.same_emp_department;
  //         }
  //         else {
  //           this.assignedToMeForm = res.same_department;
  //           this.filteredEmployees = res.same_department;
  //         }

  //         this.userDepartment = res.user_department || 'No Department';
  //       } else {
  //         this.errorMessage = 'Failed to load employee data.';
  //       }

  //     },
  //     error: (err) => {
  //       console.error(err);
  //       this.errorMessage = 'Error while fetching employee data.';
  //     }
  //   });
  // }

  fetchAssignedToEmployees(): void {
    this.feedassignService.getEmployeeByAdmin(this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {

          const roles = this.access?.split(',').map(r => r.trim());

          if (roles.includes('management') || roles.includes('hr')) {
            this.assignedToMeForm = res.data;
            this.filteredEmployees = res.data;
          }
          else if (roles.includes('employee')) {
            this.assignedToMeForm = res.same_emp_department;
            this.filteredEmployees = res.same_emp_department;
          }
          else {
            this.assignedToMeForm = res.same_department;
            this.filteredEmployees = res.same_department;
          }

          this.userDepartment = res.user_department || 'No Department';
        } else {
          this.errorMessage = 'Failed to load employee data.';
        }
      },
      error: (err) => {
        console.error(err);
        this.errorMessage = 'Error while fetching employee data.';
      }
    });
  }



  setGreeting(): void {
    const hour = new Date().getHours();
    if (hour < 12) {
      this.greeting = 'Good Morning';
    } else if (hour < 18) {
      this.greeting = 'Good Afternoon';
    } else {
      this.greeting = 'Good Evening';
    }
  }

  // Task Assign Popup methods
  openTaskPopup(): void {
    this.showTaskPopup = true;
    this.isEmployeeDropdownOpen = false;
    this.successMessage = '';
    this.errorMessageTask = '';
    this.employeeSearchText = ''; // Reset search text on open
    this.filterEmployees(); // Reset the list to show all employees

    // If opening without edit mode (fresh open), ensure reset
    if (!this.isEditMode) {
      this.taskForm.reset();
      this.selectedEmployees = [];
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      this.taskForm.patchValue({
        web_user_id: this.userId,
        assigned_by_id: this.userId,
        assigned_by: this.UserName,
        date: today,
      });
    }
  }

  closeTaskPopup(): void {
    this.showTaskPopup = false;
    this.isEmployeeDropdownOpen = false;
    this.selectedEmployees = [];
    this.taskForm.reset(); // Reset form
    this.isEditMode = false;
    this.currentTaskId = null;
    this.editModeType = 'assigner';
  }

  toggleEmployeeDropdown(): void {
    this.isEmployeeDropdownOpen = !this.isEmployeeDropdownOpen;
  }

  // New method to filter employees based on search input
  filterEmployees(): void {
    if (!this.employeeSearchText) {
      this.filteredEmployees = this.assignedToMeForm;
      return;
    }
    const searchText = this.employeeSearchText.toLowerCase();
    this.filteredEmployees = this.assignedToMeForm.filter(emp =>
      (emp.emp_name && emp.emp_name.toLowerCase().includes(searchText)) ||
      (emp.emp_id && emp.emp_id.toString().toLowerCase().includes(searchText))
    );
  }


  onEmployeeSelectionChange(employee: any, event: any): void {
    const isChecked = event.target.checked;
    if (isChecked) {
      if (!this.selectedEmployees.find(emp => emp.web_user_id === employee.web_user_id)) {
        this.selectedEmployees.push(employee);
      }
    } else {
      this.selectedEmployees = this.selectedEmployees.filter(emp => emp.web_user_id !== employee.web_user_id);
    }
    this.updateSelectedEmployeesInForm();
    this.updateAvailableProjects();
  }

  isEmployeeSelected(employee: any): boolean {
    return this.selectedEmployees.some(emp => emp.web_user_id === employee.web_user_id);
  }

  removeSelectedEmployee(employee: any): void {
    this.selectedEmployees = this.selectedEmployees.filter(emp => emp.web_user_id !== employee.web_user_id);
    this.updateSelectedEmployeesInForm();
    this.updateAvailableProjects();
  }



  // Helper method to update the form control values
  updateSelectedEmployeesInForm(): void {
    const selectedNames = this.selectedEmployees.map(emp => emp.emp_name).join(', ');
    const selectedIds = this.selectedEmployees.map(emp => emp.web_user_id).join(',');
    this.taskForm.patchValue({
      assigned_to: selectedNames,
      assigned_to_id: selectedIds
    });
  }

  editTask(task: any): void {
    this.isEditMode = true;
    this.currentTaskId = task.id; // Use the main task.id
    this.openTaskPopup(); // Open popup first

    // Reconstruct selectedEmployees from task data
    this.selectedEmployees = [];
    if (task.all_assigned_to_ids && task.all_assigned_to_names) {
      const ids = task.all_assigned_to_ids.toString().split(',').map((id: string) => id.trim());
      const names = task.all_assigned_to_names.toString().split(',').map((name: string) => name.trim());

      ids.forEach((id: string, index: number) => {
        if (id) {
          this.selectedEmployees.push({
            web_user_id: parseInt(id),
            emp_name: names[index] || 'Unknown',
            emp_id: '' // Might be missing, but needed for display? The template uses emp.emp_name and emp.emp_id
          });
        }
      });
      // Note: filteredEmployees will be populated, we can try to find full objects there if needed for consistency (like emp_id)
      // But for Chips display, emp_name is enough. For functionality, web_user_id is needed.

      // Try to enrich from filteredEmployees/assignedToMeForm if available
      if (this.assignedToMeForm.length > 0) {
        this.selectedEmployees = this.selectedEmployees.map(sel => {
          const found = this.assignedToMeForm.find(emp => emp.web_user_id == sel.web_user_id);
          return found ? found : sel;
        });
      }
    } else {
      // Fallback if all_ fields missing (old backend cache?)
      // Try current row's assigned user
      if (task.assigned_user_id) {
        const found = this.assignedToMeForm.find(emp => emp.web_user_id == task.assigned_user_id);
        if (found) {
          this.selectedEmployees.push(found);
        } else {
          this.selectedEmployees.push({
            web_user_id: task.assigned_user_id,
            emp_name: task.assigned_user_name
          });
        }
      }
    }

    this.updateSelectedEmployeesInForm();
    this.updateAvailableProjects();

    this.taskForm.patchValue({
      web_user_id: this.userId,
      date: task.date,
      description: task.description,
      assigned_by: task.assigned_by,
      assigned_by_id: task.assigned_by_id || this.userId,
      priority: task.priority,
      deadline: task.deadline,
      project: task.project,
      project_id: task.project_id,
      status: task.status,
      progress_note: task.progress_note || task.comment || ''
    });

    // Determine edit mode based on user role (using name comparison since id is not available)
    if (task.assigned_by?.trim().toLowerCase() == this.UserName?.trim().toLowerCase()) {
      this.editModeType = 'assigner';
    } else {
      this.editModeType = 'assignee';
    }
  }

  submitTask(): void {
    if (this.taskForm.invalid && this.editModeType === 'assigner') {
      this.errorMessageTask = 'Please fill out all required fields.';
      return;
    }

    if (this.editModeType === 'assignee') {
      const payload: any = {
        task_id: this.currentTaskId,
        web_user_id: this.userId,
        status: this.taskForm.get('status')?.value,
        progress: this.taskForm.get('progress_note')?.value
      };

      this.performanceService.updateTaskStatus(payload).subscribe({
        next: (res) => {
          this.handleSuccess(res.message);
        },
        error: (err) => {
          this.handleError(err);
        }
      });
    } else {
      const payload = {
        ...this.taskForm.value,
        id: this.isEditMode ? this.currentTaskId : undefined,
        action: this.isEditMode ? 'update' : 'create'
      };

      this.taskService.createTask(payload).subscribe({
        next: (res) => {
          this.handleSuccess(res.message);
        },
        error: (err) => {
          this.handleError(err);
        },
      });
    }
  }

  private handleSuccess(message: string): void {
    this.successMessage = message;
    this.errorMessageTask = '';
    this.taskForm.reset();
    this.selectedEmployees = [];
    this.isEditMode = false;
    this.currentTaskId = null;

    const now = new Date();
    const today = now.toISOString().split('T')[0];
    this.taskForm.patchValue({
      web_user_id: this.userId,
      assigned_by_id: this.userId,
      assigned_by: this.UserName,
      date: today,
    });

    this.fetchPerformanceData();

    setTimeout(() => {
      this.successMessage = '';
      this.closeTaskPopup();
    }, 2000);
  }

  private handleError(err: any): void {
    this.successMessage = '';
    this.errorMessageTask = err.error?.message || 'Something went wrong while processing the task.';
  }


  // Popup methods for other sections
  openPerformancePopup() {
    this.showPerformancePopup = true;
  }

  closePerformancePopup() {
    this.showPerformancePopup = false;
  }

  openGoalProgressPopup() {
    this.showGoalProgressPopup = true;
  }

  closeGoalProgressPopup() {
    this.showGoalProgressPopup = false;
  }

  openRatingProgressPopup() {
    this.showRatingProgressPopup = true;
  }

  closeRatingProgressPopup() {
    this.showRatingProgressPopup = false;
  }

  openMontlyAttendancePopup() {
    this.showMontlyAttendancePopup = true;
  }

  closeMontlyAttendancePopup() {
    this.showMontlyAttendancePopup = false;
  }

  openCompleteTaskPopup() {
    this.showCompleteTaskPopup = true;
  }

  closeCompleteTaskPopup() {
    this.showCompleteTaskPopup = false;
  }

  openCompleteProjectPopup() {
    this.showCompleteProjectPopup = true;
  }

  closeCompleteProjectPopup() {
    this.showCompleteProjectPopup = false;
  }

  openPendingGoalPopup() {
    this.showPendingGoalPopup = true;
  }

  closePendingGoalPopup() {
    this.showPendingGoalPopup = false;
  }

  openUpcammingProjectPopup() {
    this.showUpcammingProjectPopup = true;
  }

  closeUpcammingProjectPopup() {
    this.showUpcammingProjectPopup = false;
  }

  updateAvailableProjects(): void {
    const allProjects: any[] = [];
    this.selectedEmployees.forEach(emp => {
      if (emp.projects && Array.isArray(emp.projects)) {
        allProjects.push(...emp.projects);
      }
    });

    // Remove duplicates based on project id
    this.availableProjects = this.uniqueBy(allProjects, 'id');
  }

  uniqueBy(arr: any[], key: string): any[] {
    const result = [];
    const map = new Map();
    for (const item of arr) {
      if (!map.has(item[key])) {
        map.set(item[key], true);
        result.push(item);
      }
    }
    return result;
  }

  onProjectChange(event: any): void {
    const selectedProjectId = event.target.value;
    const selectedProject = this.availableProjects.find(p => p.id == selectedProjectId);
    if (selectedProject) {
      this.taskForm.patchValue({
        project: selectedProject.name
      });
    }
  }

  // View Popup Logic
  showViewPopup = false;
  viewTaskData: any = null;
  showDownloadMenu = false;

  openViewPopup(task: any) {
    const rawNote = task.progress_note || task.comment || '';
    let history: any[] = [];

    if (rawNote.includes('[')) {
      // Split by comma+space but only if followed by a date in brackets [dd-mm-yyyy]
      const entries = rawNote.split(/, (?=\[\d{2}-\d{2}-\d{4}\])/);
      history = entries.map((entry: string) => {
        // Step 1: Extract date if it exists at the start [dd-mm-yyyy]
        const dateMatch = entry.match(/^\[(\d{2}-\d{2}-\d{4})\]/);
        const date = dateMatch ? dateMatch[1] : '';

        // Step 2: Clean the note text by removing any leading brackets [Date] or [Status]
        let note = entry;
        while (note.match(/^\[.*?\]\s*/)) {
          note = note.replace(/^\[.*?\]\s*/, '');
        }

        return { date, note };
      });
    } else if (rawNote) {
      history = [{ date: '', note: rawNote }];
    }

    this.viewTaskData = {
      ...task,
      progress_history: history,
      latest_note: history.length > 0 ? history[history.length - 1].note : rawNote
    };
    this.showViewPopup = true;
  }

  getCleanedNote(rawNote: string): string {
    if (!rawNote) return 'No updates';
    if (!rawNote.includes('[')) return rawNote;

    const entries = rawNote.split(/, (?=\[\d{2}-\d{2}-\d{4}\])/);
    let lastNote = entries[entries.length - 1];

    // Aggressively strip all leading bracket patterns [Date], [Status], etc.
    while (lastNote.match(/^\[.*?\]\s*/)) {
      lastNote = lastNote.replace(/^\[.*?\]\s*/, '');
    }

    return lastNote || 'No updates';
  }

  closeViewPopup() {
    this.showViewPopup = false;
    this.viewTaskData = null;
    this.showDownloadMenu = false;
  }

  toggleDownloadMenu(event: Event) {
    event.stopPropagation();
    this.showDownloadMenu = !this.showDownloadMenu;
  }



  downloadTaskPDF() {
    if (!this.viewTaskData) return;
    const doc = new jsPDF();
    const task = this.viewTaskData;

    doc.setFontSize(18);
    doc.text('Task Details', 14, 22);

    const rows = [
      ['Date', task.date],
      ['Assigned By', task.assigned_by || 'N/A'],
      ['Assigned To', task.assigned_user_name || 'N/A'],
      ['Employee ID', task.emp_id || 'N/A'],
      ['Priority', task.priority],
      ['Status', task.status],
      ['Deadline', task.deadline],
      ['Task Description', task.description],
      ['Latest Note', task.latest_note || 'No notes']
    ];

    autoTable(doc, {
      startY: 30,
      head: [['Field', 'Details']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [0, 70, 243] }
    });

    if (task.progress_history && task.progress_history.length > 1) {
      const finalY = (doc as any).lastAutoTable.finalY || 30;
      doc.setFontSize(14);
      doc.text('Progress History', 14, finalY + 15);

      const historyRows = task.progress_history.map((h: any) => [h.date, h.note]);
      autoTable(doc, {
        startY: finalY + 20,
        head: [['Date', 'Note']],
        body: historyRows,
        theme: 'striped',
        headStyles: { fillColor: [0, 70, 243] }
      });
    }

    doc.save(`Task_Details_${task.id}.pdf`);
    this.showDownloadMenu = false;
  }

  downloadTaskExcel() {
    if (!this.viewTaskData) return;
    const task = this.viewTaskData;

    const data = [
      { Field: 'Date', Details: task.date },
      { Field: 'Assigned By', Details: task.assigned_by || 'N/A' },
      { Field: 'Assigned To', Details: task.assigned_user_name || 'N/A' },
      { Field: 'Employee ID', Details: task.emp_id || 'N/A' },
      { Field: 'Priority', Details: task.priority },
      { Field: 'Status', Details: task.status },
      { Field: 'Deadline', Details: task.deadline },
      { Field: 'Task Description', Details: task.description },
      { Field: 'Latest Note', Details: task.latest_note || 'No notes' }
    ];

    if (task.progress_history && task.progress_history.length > 1) {
      data.push({ Field: '', Details: '' });
      data.push({ Field: 'PROGRESS HISTORY', Details: '' });
      task.progress_history.forEach((h: any) => {
        data.push({ Field: h.date, Details: h.note });
      });
    }

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(data);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Task Details');
    XLSX.writeFile(wb, `Task_Details_${task.id}.xlsx`);
    this.showDownloadMenu = false;
  }

  // Download Logic
  showDownloadOptions = false;

  toggleDownloadOptions() {
    this.showDownloadOptions = !this.showDownloadOptions;
  }

  closeDownloadOptions() {
    this.showDownloadOptions = false;
  }

  downloadExcel() {
    this.closeDownloadOptions();
    if (!this.filteredTasks || this.filteredTasks.length === 0) return;

    const exportData = this.filteredTasks.map((task, index) => ({
      'S.No': index + 1,
      'Date': task.date,
      'Assigned To': task.assigned_user_name || 'N/A',
      'Employee ID': task.emp_id || 'N/A',
      'Task': task.description,
      'Assigned By': task.assigned_by || 'N/A',
      'Deadline': task.deadline,
      'Priority': task.priority,
      'Status': task.status,
      'Progress Note': task.progress_note || task.comment || 'No updates'
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Goal Progress');
    XLSX.writeFile(wb, 'Goal_Progress_Tracking.xlsx');
  }

  downloadPDF() {
    this.closeDownloadOptions();
    if (!this.filteredTasks || this.filteredTasks.length === 0) return;

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('Goal Progress Tracking', 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);

    const headers = [['S.No', 'Date', 'Assigned To', 'Emp ID', 'Task', 'Assigned By', 'Deadline', 'Priority', 'Status', 'Note']];

    const data = this.filteredTasks.map((task, index) => [
      index + 1,
      task.date,
      task.assigned_user_name || 'N/A',
      task.emp_id || 'N/A',
      task.description,
      task.assigned_by || 'N/A',
      task.deadline,
      task.priority,
      task.status,
      task.progress_note || task.comment || ''
    ]);

    autoTable(doc, {
      head: headers,
      body: data,
      startY: 30,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [0, 70, 243] } // Adjust color as needed
    });

    doc.save('Goal_Progress_Tracking.pdf');
  }

  applyFilter(): void {
    this.currentPage = 1;

    if (!this.tasks) {
      this.filteredTasks = [];
      return;
    }

    if (!this.filterDate) {
      this.filteredTasks = [...this.tasks];
    } else {
      const selected = new Date(this.filterDate).setHours(0, 0, 0, 0);
      this.filteredTasks = this.tasks.filter(task => {
        const taskDate = new Date(task.date).setHours(0, 0, 0, 0);
        return taskDate === selected;
      });
    }
  }

  clearFilter(): void {
    this.filterDate = '';
    this.filteredTasks = [...this.tasks];
    this.currentPage = 1;
  }
}
