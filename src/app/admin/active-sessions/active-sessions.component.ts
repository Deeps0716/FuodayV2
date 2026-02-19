import { Component, OnInit } from '@angular/core';
import { AdminUserService } from '../../servicesFiles/admin-user.service';
import { ToastrService } from 'ngx-toastr';
 
@Component({
    selector: 'app-active-sessions',
    standalone: false,
    templateUrl: './active-sessions.component.html',
    styleUrls: ['./active-sessions.component.scss']
})
export class ActiveSessionsComponent implements OnInit {
    employees: any[] = [];
    adminId: number | null = null;
    loading: boolean = false;
 
    selectedEmployee: any = null;
    selectedEmployeeSessions: any[] = [];
    showDetailsModal: boolean = false;
 
    constructor(
        private adminService: AdminUserService,
        private toastr: ToastrService
    ) { }
 
    ngOnInit(): void {
        const adminData = localStorage.getItem('adminData');
        if (adminData) {
            this.adminId = JSON.parse(adminData).id;
            this.fetchEmployeesSessions();
        }
    }
 
    fetchEmployeesSessions(): void {
        if (!this.adminId) return;
        this.loading = true;
        this.adminService.getEmployeesLastActiveSession(this.adminId).subscribe({
            next: (res: any) => {
                if (res.status === 'Success') {
                    this.employees = res.data;
                }
                this.loading = false;
            },
            error: (err: any) => {
                this.toastr.error('Failed to fetch active sessions');
                this.loading = false;
            }
        });
    }
 
    openDetails(employee: any): void {
        this.selectedEmployee = employee;
        this.selectedEmployeeSessions = [];
        this.showDetailsModal = true;
 
        this.adminService.getDetailedActiveSessions(employee.web_user_id).subscribe({
            next: (res: any) => {
                if (res.status === 'Success') {
                    this.selectedEmployeeSessions = res.data;
                }
            },
            error: (err: any) => {
                this.toastr.error('Failed to fetch detailed sessions');
            }
        });
    }
 
    closeDetails(): void {
        this.showDetailsModal = false;
        this.selectedEmployee = null;
        this.selectedEmployeeSessions = [];
    }
 
    logoutSession(logId: number, isMainTable: boolean = false): void {
        if (!confirm('Are you sure you want to log out this session?')) return;
 
        this.adminService.forceLogoutSession(logId).subscribe({
            next: (res: any) => {
                this.toastr.success(res.message);
                if (isMainTable) {
                    this.fetchEmployeesSessions();
                } else {
                    // refresh detailed list
                    if (this.selectedEmployee) {
                        this.adminService.getDetailedActiveSessions(this.selectedEmployee.web_user_id).subscribe({
                            next: (res: any) => { if (res.status === 'Success') this.selectedEmployeeSessions = res.data; }
                        });
                    }
                    // also refresh main table in background
                    this.fetchEmployeesSessions();
                }
            },
            error: (err: any) => {
                this.toastr.error('Failed to logout session');
            }
        });
    }
 
    logoutAllSessions(): void {
        if (!this.selectedEmployee) return;
        if (!confirm('Are you sure you want to log out ALL sessions for this user? This cannot be undone.')) return;
 
        this.adminService.forceLogoutAllSessions(this.selectedEmployee.web_user_id).subscribe({
            next: (res: any) => {
                this.toastr.success(res.message);
                this.closeDetails();
                this.fetchEmployeesSessions();
            },
            error: (err: any) => {
                this.toastr.error('Failed to logout all sessions');
            }
        });
    }
 
    getInitials(name: string): string {
        if (!name) return '';
        // User requested "name first letter" (singular implied, reverting to 1 char)
        return name.charAt(0).toUpperCase();
    }
 
    formatDevice(device: string): string {
        if (!device) return 'Unknown';
        const lowerDevice = device.toLowerCase();
 
        if (lowerDevice.includes('android') || lowerDevice.includes('ios') || lowerDevice.includes('iphone')) {
            return 'Mobile';
        }
 
        if (
            lowerDevice.includes('windows') ||
            lowerDevice.includes('linux') ||
            lowerDevice.includes('macintosh') ||
            lowerDevice.includes('mac os') ||
            lowerDevice.includes('cros')
        ) {
            return 'Web';
        }
 
        return device;
    }
}
 
 