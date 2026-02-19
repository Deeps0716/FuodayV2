import { Component, OnInit } from '@angular/core';
import { NotificationService } from '../../servicesFiles/notification.service';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { GlobalMessageService } from '../../servicesFiles/global-message.service';

@Component({
    standalone: false,
    selector: 'app-notification-list',
    templateUrl: './notification-list.component.html',
    styleUrls: ['./notification-list.component.scss']
})
export class NotificationListComponent implements OnInit {

    notifications: any[] = [];
    loading = true;
    userId!: number;
    notificationListMessages: any = {};

    constructor(
        private notificationService: NotificationService,
        private router: Router,
        private toastr: ToastrService,
        private globalMessageService: GlobalMessageService
    ) { }

    ngOnInit(): void {
        this.globalMessageService.messages$.subscribe(messages => {
            this.notificationListMessages = messages.notification_list || {};
        });

        const userData = localStorage.getItem('userData');
        if (!userData) {
            console.error("User not found in localStorage");
            this.loading = false;
            return;
        }

        const user = JSON.parse(userData);
        if (!user.id) {
            console.error("User ID missing");
            this.loading = false;
            return;
        }

        this.userId = user.id;   // VALID NUMBER ALWAYS
        this.notificationService.getUnreadCount().subscribe();
        this.loadNotifications();
        this.notificationService.notifications$.subscribe(data => {
            this.notifications = data;
        });
        this.notificationService.listen(this.userId);
    }


    loadNotifications() {
        this.loading = true;

        this.notificationService.getNotifications(this.userId).subscribe({
            next: () => {
                this.loading = false;
            },
            error: (err) => {
                console.error('Failed to load notifications', err);
                this.loading = false;
            }
        });
    }


    markAsRead(id: number) {
        this.notificationService.markAsRead(id).subscribe();
    }


    markAllAsRead() {
        this.notificationService.markAsRead().subscribe();
    }


    clearAll() {
        this.notificationService.clearNotifications().subscribe({
            next: () => {
                this.toastr.success(this.notificationListMessages.clear_all_success || 'All notifications cleared');
            },
            error: () => {
                this.toastr.error(this.notificationListMessages.clear_all_failure || 'Failed to clear notifications');
            }
        });
    }


    navigateTo(notification: any) {
        if (!notification.read_at) {
            this.markAsRead(notification.id);
        }

        switch (notification.type) {
            case 'leave':
            case 'permission':
            case 'leave_alert_today':
            case 'leave_alert_tomorrow':
                this.router.navigate(['/leave-tracker']);
                break;

            case 'task':
            case 'task_deadline':
            case 'task_overdue':
                this.router.navigate(['/my-tasks']);
                break;

            case 'event':
                this.router.navigate(['/dashboard/feed']);
                break;

            case 'attendance':
            case 'attendance_alert':
            case 'attendance_late':
                this.router.navigate(['/attendance']);
                break;

            default:
                break;
        }
    }

    deleteNotification(event: MouseEvent, id: number) {
        event.stopPropagation();

        this.notificationService.deleteNotification(id).subscribe({
            next: () => {
                this.toastr.success(this.notificationListMessages.delete_success || 'Notification deleted');
            },
            error: (err) => {
                console.error('Error deleting notification', err);
                this.toastr.error(this.notificationListMessages.delete_failure || 'Failed to delete notification');
            }
        });
    }
}
