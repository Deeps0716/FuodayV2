import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class AuditService {
   private baseUrl = `${environment.apiUrl}/hrms/performance`;
  constructor(private http: HttpClient) { }

  getAllAuditReports(webUserId: number): Observable<any> {
    const url = `${this.baseUrl}/getallauditreport/${webUserId}`;
    return this.http.get<any>(url);
  }

  getEmployeeAudit(webUserId: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getemployeeaudit/${webUserId}`, { headers });
  }

  submitForm(payload: any): Observable<any> {
    const url = `${this.baseUrl}/addaudit`;
    return this.http.post<any>(url, payload);
  }
}
