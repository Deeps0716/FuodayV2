import { Injectable } from '@angular/core';
import { HttpClient , HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class PerformanceService {
  private baseUrl = `${environment.apiUrl}/hrms/performance`; // replace with your backend URL
  constructor(private http: HttpClient) {}
  getProfile(id: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    return this.http.get(`${this.baseUrl}/getperformance/${id}`, { headers });
  }

  getEmployeeAudit(webUserId: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getemployeeaudit/${webUserId}`, { headers });
  }

  updateTaskStatus(payload: {
    task_id: number;
    web_user_id: number;
    status?: string;
    progress?: string;
    comment?: string;
  }) {
    return this.http.post<any>(`${this.baseUrl}/updatetasks`, payload);
  }
   updateAuditManagementReview(id: number, payload: any): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
    return this.http.post(`${this.baseUrl}/updateaudit/${id}`, payload, { headers });
  }
}
