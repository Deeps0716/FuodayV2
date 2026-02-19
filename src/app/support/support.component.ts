import { Component, OnInit } from '@angular/core';
import { SupportService } from '../servicesFiles/support.service';
import { AuthService } from '../servicesFiles/auth.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../servicesFiles/global-message.service';
import { error } from 'console';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

interface Ticket {
  id?: number;
  //   ticket: string;
  //   category?: string;
  priority: string;
  assigned_to?: string;
  assigned_to_id?: number;
  assigned_by?: string;
  reassigned_id?: number;
  reassigned_to?: string;
  reassigned_to_emp_id?: string;
  reason_to_reassign?: string;
  description_to_reassign?: string;
  work_status?: string;
  work_status_reason?: string;
  date: string;
  emp_name: string;
  surrogate_key?: string;
  task_status?: string;
  task_description?: string;
  support_by?: string;
  assignment_type?: string;
  assignee_description?: string;
  web_user_id?: number;
  showReassignment?: boolean;
}

@Component({
  selector: 'app-support',
  standalone: false,
  templateUrl: './support.component.html',
  styleUrl: './support.component.scss',
})
export class SupportComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  ticketData: { [status: string]: Ticket[] } = {};
  groupedTicket: { [status: string]: Ticket[] } = {};
  myTicketsGroups: { [status: string]: Ticket[] } = {};
  assignedToMeGroups: { [status: string]: Ticket[] } = {};
  completedTickets: Ticket[] = [];
  tabView: 'my_tickets' | 'assigned_to_me' | 'completed' | 'all' = 'assigned_to_me';
  userId!: number;
  webId!: number;
  showPopup = false;
  showAssignPopup = false;
  errorMessage: string = '';
  ticketForm!: FormGroup;
  assignForm!: FormGroup;
  selectedTicket: Ticket | null = null;
  support_assignees: {
    employee_name: string;
    web_user_id: number;
    emp_id: string;
    support_by: string;
  }[] = [];
  all_assignees: {
    employee_name: string;
    web_user_id: number;
    emp_id: string;
    support_by: string;
  }[] = [];
  allEmployeeDetails: {
    employee_name: string;
    web_user_id: number;
    emp_id: string;
    support_by: string;
  }[] = [];

  showStatusUpdatePopup = false;
  statusUpdateForm!: FormGroup;
  commandForm!: FormGroup;
  showCommandPopup = false;
  supportMessages: any = {};

  constructor(
    private supportService: SupportService,
    private authService: AuthService,
    private fb: FormBuilder,
    private loadingService: LoadingService,
    private toastr: ToastrService,
    private globalMessageService: GlobalMessageService
  ) { }

  ngOnInit(): void {
    this.loadingSubscription = this.loadingService.loading$.subscribe(
      (isLoading) => {
        this.isLoading = isLoading;
      }
    );

    this.globalMessageService.messages$.subscribe(messages => {
      this.supportMessages = messages.support || {};
    });

    const user = this.authService.getUserData();
    const today = new Date().toISOString().split('T')[0];

    if (user) {
      this.userId = user.id;
      this.webId = user.employee_details.web_user_id;

      // Use type casting (user as any) to access the role property safely
      const userData = user as any;
      const userRole = userData.role ? userData.role.toLowerCase() : '';

      // Logic matching your PHP: HRMS for employee/hr, else ATS
      const autoSystemType = (userRole === 'employee' || userRole === 'hr') ? 'hrms' : 'ats';

      this.ticketForm = this.fb.group({
        web_user_id: [this.webId],
        //         ticket: ['', Validators.required],
        //         category: [''],
        assigned_to: [null],
        assigned_to_id: [''],
        assigned_to_emp_id: [''],
        support_by: [''],
        priority: ['', Validators.required],
        date: [today, Validators.required],
        status: [''],
        internalDescription: [''],
        externalAssignee: [''],
        externalDescription: [''],
        assignmentType: [''],
        system_type: [autoSystemType],
      });

      this.assignForm = this.fb.group({
        web_user_id: [this.webId],
        //         ticket: [''],
        //         category: [''],
        priority: [''],
        date: [today],
        reassigned_to: ['', Validators.required],
        reassigned_id: [''],
        reassigned_to_emp_id: [''],
        reason_to_reassign: ['', Validators.required],
        description_to_reassign: ['', Validators.required],
      });

      this.statusUpdateForm = this.fb.group({
        work_status: ['', Validators.required],
        work_status_reason: ['', Validators.required],
      });
      this.commandForm = this.fb.group({
        task_status: ['', Validators.required],
        task_description: ['', Validators.required],
      });

      this.loadTickets(); // Changed to use the loadTickets method
    } else {
      this.errorMessage = 'User not found in local storage.';
    }
  }

  openCommandPopup(ticket: Ticket) {
    this.selectedTicket = ticket;

    this.commandForm.patchValue({
      task_status: ticket.task_status || '',
      task_description: ticket.task_description || '',
    });
    this.showCommandPopup = true;
  }

  closeCommandPopup() {
    this.showCommandPopup = false;
    this.selectedTicket = null;
    this.commandForm.reset();
  }

  submitCommand() {
    if (this.commandForm.invalid || !this.selectedTicket?.id) {
      this.toastr.warning(this.supportMessages.fill_all_fields || 'Please fill all fields.');
      return;
    }

    const currentTaskStatus = this.commandForm.value.task_status;

    const commandPayload: any = {
      task_status: currentTaskStatus,
      task_description: this.commandForm.value.task_description,
    };

    if (currentTaskStatus === 'completed') {
      commandPayload.work_status = 'completed';
    }

    this.supportService
      .updateWorkStatus(this.selectedTicket.id, commandPayload)
      .subscribe({
        next: (res) => {
          this.toastr.success(
            res.message ? res.message : (this.supportMessages.command_update_success || 'Task command updated successfully!')
          );
          this.closeCommandPopup();
          this.loadTickets(); // Reload tickets to reflect the changes
        },
        error: (err) => {
          console.error('Failed to update command', err);
          this.toastr.error(
            (this.supportMessages.command_update_failed || 'Failed to update command. Please try again.') + err.error.message,
            'Error'
          );
        },
      });
  }

  onAssigneeChange(event: Event) {
    const selectEl = event.target as HTMLSelectElement;
    const selectedName = selectEl.value;
    const selectedOption = selectEl.selectedOptions[0];
    const selectedEmp = this.currentAssignees.find(
      (emp) => emp.employee_name === selectedName
    );

    if (selectedEmp) {
      this.ticketForm.patchValue({
        assigned_to: selectedEmp.employee_name,
        assigned_to_id: selectedEmp.web_user_id,
        assigned_to_emp_id: selectedEmp.emp_id,
        support_by: selectedEmp.support_by || null,
      });
    } else {
      this.ticketForm.patchValue({
        assigned_to: null,
        assigned_to_id: null,
        assigned_to_emp_id: null,
        support_by: null,
      });
    }

    const selectedId = selectedOption.getAttribute('data-id');
    const selectedEmpId = selectedOption.getAttribute('data-empid');

    this.ticketForm.patchValue({
      assigned_to: selectedName,
      assigned_to_id: Number(selectedId),
      assigned_to_emp_id: selectedEmpId,
    });
  }

  openPopup() {
    this.showPopup = true;
  }

  closePopup() {
    this.showPopup = false;
    this.ticketForm.reset({
      web_user_id: this.webId,
      date: new Date().toISOString().split('T')[0],
    });
  }

  submitTicket() {
    if (this.ticketForm.invalid) return;

    const description =
      this.ticketForm.value.assignmentType === 'Internal'
        ? this.ticketForm.value.internalDescription
        : this.ticketForm.value.externalDescription;

    const ticketData = {
      web_user_id: this.ticketForm.value.web_user_id,
      //       ticket: this.ticketForm.value.ticket,
      //       category: this.ticketForm.value.category,
      assigned_to: this.ticketForm.value.assigned_to,
      assigned_to_id: this.ticketForm.value.assigned_to_id,
      priority: this.ticketForm.value.priority,
      date: this.ticketForm.value.date,
      status: this.ticketForm.value.status,
      assignment_type: this.ticketForm.value.assignmentType,
      support_by: this.ticketForm.value.support_by,
      assignee_description: description,
    };

    this.supportService.addTicket(ticketData).subscribe({
      next: (res) => {
        this.toastr.success(res.message);
        this.closePopup();
        this.loadTickets();
      },
      error: (err) => {
        this.toastr.error(
          (this.supportMessages.ticket_create_failed || 'Failed to create ticket') + err.error.message,
          'Error'
        );
      },
    });
  }

  openAssignPopup(ticket: Ticket) {
    this.selectedTicket = ticket;
    this.assignForm.patchValue({
      //       ticket: ticket.ticket,
      //       category: ticket.category,
      priority: ticket.priority,
      date: ticket.date,
    });
    this.showAssignPopup = true;
  }

  closeAssignPopup() {
    this.showAssignPopup = false;
    this.selectedTicket = null;
    this.assignForm.reset();
  }

  onReassigneeChange(event: Event) {
    const selectedName = (event.target as HTMLSelectElement).value;
    const candidate = [
      ...this.support_assignees,
      ...this.all_assignees,
      ...this.allEmployeeDetails,
    ].find((emp) => emp.employee_name === selectedName);

    if (candidate) {
      this.assignForm.patchValue({
        reassigned_to: candidate.employee_name,
        reassigned_id: candidate.web_user_id,
        reassigned_to_emp_id: candidate.emp_id,
      });
    } else {
      this.assignForm.patchValue({
        reassigned_to: '',
        reassigned_id: '',
        reassigned_to_emp_id: '',
      });
    }
  }

  isAssignButtonDisabled(ticket: Ticket): boolean {
    const finalStates = ['completed', 'cancelled', 'on_hold']; // If the ticket has a work_status and it's one of the final states, disable the button.
    if (ticket.work_status && finalStates.includes(ticket.work_status)) {
      return true;
    } // In all other cases (new, pending, in_progress), the button is enabled.
    return false;
  }

  getAssignButtonText(ticket: Ticket): string {
    switch (ticket.work_status) {
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
      case 'on_hold':
        return 'On Hold';
      default: // For new tickets, 'pending', 'in_progress', or any other status.
        return '+ Assign';
    }
  }

  submitAssignment() {
    if (this.assignForm.invalid || !this.selectedTicket?.id) return;

    const assignmentData = {
      web_user_id: this.webId,
      reassigned_to: this.assignForm.value.reassigned_to,
      reassigned_id: this.assignForm.value.reassigned_id,
      reason_to_reassign: this.assignForm.value.reason_to_reassign,
      description_to_reassign: this.assignForm.value.description_to_reassign,
    };

    this.supportService
      .assignTicket(this.selectedTicket.id, assignmentData)
      .subscribe({
        next: (res) => {
          this.toastr.success(this.supportMessages.ticket_assign_success || 'Ticket assigned successfully!');
          this.closeAssignPopup();
          this.loadTickets();
        },
        error: (err) => {
          this.toastr.error(
            (this.supportMessages.ticket_assign_failed || 'Failed to  assign ticket. Please try again.') + err.error.message
          );
        },
      });
  }

  private loadTickets() {
    this.supportService.getTicketsByUserId(this.userId).subscribe({
      next: (response) => {
        if (response.status === 'success') {
          this.ticketData = response.data;
          this.groupedTicket = response.data.groupedTickets;

          // Normalize assigned_to_id to always be a number
          Object.keys(this.groupedTicket).forEach((key) => {
            (this.groupedTicket as any)[key].forEach((ticket: any) => {
              ticket.assigned_to_id = ticket.assigned_to_id
                ? Number(ticket.assigned_to_id)
                : null;
            });
          });

          // Filter groups
          this.myTicketsGroups = {};
          this.assignedToMeGroups = {};
          this.completedTickets = [];

          Object.keys(this.groupedTicket).forEach(statusKey => {
            const tickets = this.groupedTicket[statusKey];

            // Collect all completed tickets for the Completed tab
            if (statusKey === 'completed') {
              this.completedTickets = [...this.completedTickets, ...tickets];
            }

            // My Tickets: Raised by me (including completed)
            const myTickets = tickets.filter(t => t.web_user_id === this.webId);
            if (myTickets.length > 0) {
              this.myTicketsGroups[statusKey] = myTickets;
            }

            // Assigned To Me (excluding completed tickets to avoid duplication)
            if (statusKey !== 'completed') {
              const assignedTickets = tickets.filter(t => t.assigned_to_id === this.webId || (t.web_user_id !== this.webId));
              if (assignedTickets.length > 0) {
                this.assignedToMeGroups[statusKey] = assignedTickets;
              }
            }
          });



          this.support_assignees = this.mapAssignees(
            response.data.support_assignees
          );
          this.allEmployeeDetails = this.mapAssignees(
            response.data.allEmployeeDetails
          );
          this.all_assignees = this.mapAssignees(response.data.all_assignees);
        }
      },
      error: (err) => {
        this.errorMessage = this.supportMessages.fetch_ticket_failed || 'Failed to fetch Ticket data.';
        console.error(err);
      },
    });
  } // --- NEW METHODS for Status Update Popup ---

  openStatusUpdatePopup(ticket: Ticket) {
    this.selectedTicket = ticket;
    this.statusUpdateForm.patchValue({
      work_status: ticket.work_status || 'pending',
      work_status_reason: ticket.work_status_reason || '',
    });
    this.showStatusUpdatePopup = true;
  }

  closeStatusUpdatePopup() {
    this.showStatusUpdatePopup = false;
    this.selectedTicket = null;
    this.statusUpdateForm.reset();
  }

  submitWorkStatusUpdate() {
    if (this.statusUpdateForm.invalid || !this.selectedTicket?.id) {
      return;
    }

    const statusData = {
      work_status: this.statusUpdateForm.value.work_status,
      work_status_reason: this.statusUpdateForm.value.work_status_reason,
    };

    this.supportService
      .updateWorkStatus(this.selectedTicket.id, statusData)
      .subscribe({
        next: (res: any) => {
          this.loadTickets();
          this.closeStatusUpdatePopup();
        },
        error: (err: any) => {
          this.toastr.error(
            (this.supportMessages.work_status_update_failed || 'Failed to update work status.') + err.error.message
          );
        },
      });
  }

  getKeyAsString(key: unknown): string {
    return typeof key === 'string' ? key : '';
  }

  toggleReassignment(ticket: any) {
    ticket.showReassignment = !ticket.showReassignment;
  }

  get currentAssignees() {
    const assignmentType = this.ticketForm.get('assignmentType')?.value;

    if (assignmentType === 'Internal') {
      return this.allEmployeeDetails;
    } else if (assignmentType === 'External') {
      return this.support_assignees;
    } else {
      return this.all_assignees;
    }
  }

  // Search and Download logic for Completed Tickets
  completedSearchTerm: string = '';

  get filteredCompletedTickets() {
    if (!this.completedSearchTerm) {
      return this.completedTickets;
    }
    const lowerTerm = this.completedSearchTerm.toLowerCase();
    return this.completedTickets.filter(ticket =>
      (ticket.surrogate_key && ticket.surrogate_key.toLowerCase().includes(lowerTerm)) ||
      (ticket.emp_name && ticket.emp_name.toLowerCase().includes(lowerTerm)) ||
      (ticket.assigned_to && ticket.assigned_to.toLowerCase().includes(lowerTerm)) ||
      (ticket.priority && ticket.priority.toLowerCase().includes(lowerTerm)) ||
      (ticket.task_description && ticket.task_description.toLowerCase().includes(lowerTerm)) ||
      (ticket.work_status && ticket.work_status.toLowerCase().includes(lowerTerm))
    );
  }

  downloadCompletedPDF() {
    const doc = new jsPDF();

    // Add Title
    doc.setFontSize(18);
    doc.text('Completed Tickets Report', 14, 22);
    doc.setFontSize(11);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 30);

    // Columns
    const head = [['ID', 'Date', 'From', 'To', 'Priority', 'Task Status', 'Work Status']];

    // Rows
    const data = this.filteredCompletedTickets.map(t => [
      t.surrogate_key || '',
      t.date ? new Date(t.date).toLocaleDateString() : '',
      t.emp_name || '',
      t.assigned_to || 'Unassigned',
      t.priority || '',
      t.task_status || '-',
      t.work_status || '-'
    ]);

    autoTable(doc, {
      head: head,
      body: data,
      startY: 40,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [65, 105, 225] } // Royal Blue
    });

    doc.save('completed_tickets.pdf');
  }

  downloadCompletedExcel() {
    const worksheet = XLSX.utils.json_to_sheet(this.filteredCompletedTickets.map(t => ({
      'ID': t.surrogate_key,
      'Date': t.date,
      'From': t.emp_name,
      'To': t.assigned_to,
      'Priority': t.priority,
      'Assignment Type': t.assignment_type,
      'Assigned Task': t.assignee_description,
      'Task Status': t.task_status,
      'Task Description': t.task_description,
      'Work Status': t.work_status,
      'Work Reason': t.work_status_reason,
      'Reassigned To': t.reassigned_to,
      'Reassign Reason': t.reason_to_reassign
    })));

    const workbook = { Sheets: { 'data': worksheet }, SheetNames: ['data'] };
    const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    this.saveAsExcelFile(excelBuffer, 'completed_tickets');
  }

  private saveAsExcelFile(buffer: any, fileName: string): void {
    const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8';
    const EXCEL_EXTENSION = '.xlsx';
    const data: Blob = new Blob([buffer], { type: EXCEL_TYPE });
    saveAs(data, fileName + '_export_' + new Date().getTime() + EXCEL_EXTENSION);
  }

  get displayGroups() {
    if (this.tabView === 'my_tickets') {
      return this.myTicketsGroups;
    }
    return this.assignedToMeGroups; // or groupedTicket if you want 'All' to be default for support
  }

  get reassignmentAssignees() {
    // Use Assign Ticket popup context: show based on selected ticket's assignment_type
    const typeFromTicket = this.selectedTicket?.assignment_type;
    if (typeFromTicket === 'Internal') {
      return this.allEmployeeDetails;
    }
    if (typeFromTicket === 'External') {
      return this.support_assignees;
    }
    return this.all_assignees;
  }

  private mapAssignees(
    list: any[]
  ): {
    employee_name: string;
    web_user_id: number;
    emp_id: string;
    support_by: string;
  }[] {
    if (!Array.isArray(list)) {
      return [];
    }
    return list.map((item: any) => ({
      employee_name: item.employee_name ?? item.emp_name ?? '',
      web_user_id: Number(item.web_user_id ?? item.webUserId ?? item.id ?? 0),
      emp_id: String(item.emp_id ?? item.employee_id ?? ''),
      support_by: item.support_by ?? '',
    }));
  }
}

