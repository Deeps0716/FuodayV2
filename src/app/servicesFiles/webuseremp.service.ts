import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';


@Injectable({
  providedIn: 'root'
})
export class WebUserEmpService {
  private baseUrl = `${environment.apiUrl}/admin-users`;
  private apiUrl = `${environment.apiUrl}/web-users`;
  constructor(private http: HttpClient) { }

  getWebUserById(id: number, type: string = 'admin'): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.get(
      `${this.baseUrl}/getallwebusers/${id}?type=${type}`,
      { headers }
    );
  }

  updateWebUser(webUserId: number, formData: FormData): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      "Authorization": `Bearer ${token}`,
      // Don't set Content-Type for FormData - let browser set it
    });
    return this.http.post(`${this.apiUrl}/save`, formData, { headers });
  }


  // TOGGLE USER STATUS (ACTIVE/DEACTIVE)
  toggleUserStatus(webUserId: number, payload: any): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    return this.http.post(`${this.apiUrl}/toggle-status/${webUserId}`, payload, { headers });
  }

  // Fixed method to match your route
  updatePayrollDetails(webUserId: number, payload: any): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    // Use the correct endpoint that matches your route
    return this.http.post(`${this.apiUrl}/payroll/update/${webUserId}`, payload, { headers });
  }

  deleteWebUser(id: number): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.delete(`${this.apiUrl}/${id}`, { headers });
  }

  getDynamicShiftTypes(): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    // Append the specific path for the dynamic shifts endpoint
    return this.http.get(`${this.baseUrl}/dynamic-shift-types`, { headers });
  }

  handleScheduleActions(payload: any): Observable<any> {
    const token = localStorage.getItem("authToken");

    const headers = new HttpHeaders({
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    });

    return this.http.post(`${this.baseUrl}/schedule-action`, payload, { headers });
  }

  handleForgotPassword(payload: any): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    return this.http.post<any>(`${this.apiUrl}/forgot-password`, payload, { headers });
  }
}
