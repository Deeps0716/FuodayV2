import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../envirnomentFile/envirnoment';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable({
    providedIn: 'root'
})
export class GlobalMessageService {
    private messagesSubject = new BehaviorSubject<any>({});
    public messages$ = this.messagesSubject.asObservable();
    private messages: any = {};

    constructor(private http: HttpClient) {
        this.loadMessages(); // Automatically start loading on service init
    }

    loadMessages(): void {
        this.http.get(`${environment.apiUrl}/common/messages`).subscribe({
            next: (res: any) => {
                if (res.status === 'Success') {
                    this.messages = res.data;
                    this.messagesSubject.next(this.messages);
                }
            },
            error: (err) => {
                console.error('❌ Error loading global messages:', err);
            }
        });
    }

    get(key: string, defaultVal: string = ''): string {
        return this.messages[key] || defaultVal;
    }

    // Helper to access nested keys like 'login.success'
    getNested(path: string, defaultVal: string = ''): string {
        const keys = path.split('.');
        let result = this.messages;
        for (const key of keys) {
            if (result && typeof result === 'object' && key in result) {
                result = result[key];
            } else {
                return defaultVal;
            }
        }
        return typeof result === 'string' ? result : defaultVal;
    }
}
