import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
    providedIn: 'root'
})
export class NotificationService {
    private apiUrl = `${environment.apiUrl}/hrms/notifications/notifications`;
    private echo: Echo<any> | null = null;

    private unreadCountSubject = new BehaviorSubject<number>(0);
    unreadCount$ = this.unreadCountSubject.asObservable();

    private notificationsSubject = new BehaviorSubject<any[]>([]);
    notifications$ = this.notificationsSubject.asObservable();

    constructor(private http: HttpClient) {
        this.initEcho();
    }

    private initEcho() {
        (window as any).Pusher = Pusher;

        this.echo = new Echo({
            broadcaster: 'pusher',
            key: 'local',
            cluster: 'mt1',
            wsHost: '127.0.0.1',
            wsPort: 6001,
            forceTLS: false,
            disableStats: true,
            enabledTransports: ['ws', 'wss'],
        });
    }

    listen(userId: number) {
        if (!this.echo) return;

        this.echo.private(`notifications.${userId}`)
            .listen('.NotificationCreated', (e: any) => {
                this.addNotification(e);
                this.incrementUnreadCount();
            });
    }

    private getHeaders(): HttpHeaders {
        const token = localStorage.getItem('access_token');
        return new HttpHeaders().set('Authorization', `Bearer ${token}`);
    }


    getNotifications(userId: number): Observable<any> {
        const body = {
            action: 'get_user_notifications',
            user_id: userId
        };

        return this.http.post<any>(this.apiUrl, body, { headers: this.getHeaders() })
            .pipe(
                tap(response => {
                    const notif = response.data?.data ?? response.data ?? [];
                    const filtered = Array.isArray(notif)
                        ? notif.filter(n => !this.isEventClearable(n))
                        : [];
                    this.notificationsSubject.next(filtered);
                })
            );
    }


    getUnreadCount(): Observable<any> {
        const body = { action: 'unread_count' };

        return this.http.post<any>(this.apiUrl, body, { headers: this.getHeaders() })
            .pipe(
                tap(response => {
                    const count = response.count ?? 0;
                    this.unreadCountSubject.next(count);
                })
            );
    }

    markAsRead(id: number | null = null): Observable<any> {
        const body = {
            action: 'mark_read',
            id: id ?? undefined
        };

        return this.http.post<any>(this.apiUrl, body, { headers: this.getHeaders() })
            .pipe(
                tap(() => {
                    if (id) {
                        this.markLocalAsRead(id);
                        this.decrementUnreadCount();
                    } else {
                        this.markAllLocalAsRead();
                        this.unreadCountSubject.next(0);
                    }
                })
            );
    }


    deleteNotification(id: number): Observable<any> {
        const body = {
            action: 'delete',
            id
        };

        return this.http.post<any>(this.apiUrl, body, { headers: this.getHeaders() })
            .pipe(
                tap(() => {
                    this.removeLocalNotification(id);
                    this.decrementUnreadCount();
                })
            );
    }

    // ✅ CLEAR ALL NOTIFICATIONS
    clearNotifications(): Observable<any> {
        const body = { action: 'clear_all' };

        return this.http.post<any>(this.apiUrl, body, { headers: this.getHeaders() })
            .pipe(
                tap(() => {
                    this.notificationsSubject.next([]);
                    this.unreadCountSubject.next(0);
                })
            );
    }

    // -----------------------------
    // LOCAL STATE MANAGEMENT
    // -----------------------------

    private addNotification(notification: any) {
        if (this.isEventClearable(notification)) return;
        this.notificationsSubject.next([notification, ...this.notificationsSubject.value]);
    }

    private incrementUnreadCount() {
        this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
    }

    private decrementUnreadCount() {
        const curr = this.unreadCountSubject.value;
        if (curr > 0) this.unreadCountSubject.next(curr - 1);
    }

    private markLocalAsRead(id: number) {
        const updated = this.notificationsSubject.value.map(n =>
            n.id === id ? { ...n, read_at: new Date() } : n
        );
        this.notificationsSubject.next(updated);
    }

    private markAllLocalAsRead() {
        const updated = this.notificationsSubject.value.map(n => ({
            ...n,
            read_at: new Date()
        }));
        this.notificationsSubject.next(updated);
    }

    private removeLocalNotification(id: number) {
        this.notificationsSubject.next(
            this.notificationsSubject.value.filter(n => n.id !== id)
        );
    }

    private isEventClearable(n: any): boolean {
        if (!n || n.type !== 'event') return false;
        const d: any = (n && (n.event_date || n.date || (n.data && n.data.date) || (n.payload && n.payload.date))) ?? null;
        if (!d) return false;
        const eventDate = new Date(d);
        if (isNaN(eventDate.getTime())) return false;
        const threshold = new Date(eventDate.getTime() + 24 * 60 * 60 * 1000);
        return Date.now() > threshold.getTime();
    }
}
