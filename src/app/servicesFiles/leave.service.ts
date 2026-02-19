import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class LeaveService {
  addLeave(payload: { web_user_id: number; type: string; from: string; to: string; reason: string; }) {
    throw new Error('Method not implemented.');
  }
  private baseUrl = `${environment.apiUrl}/hrms/leave`;

  constructor(private http: HttpClient) { }

  getLeaveStatus(userId: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getleave/${userId}`, { headers });
  }

  addLeaveRequest(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/addleave`, data);
  }

  updateLeaveStatus(data: { leave_request_id: number, status: string, access?: string, comment?: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/updateleave`, data);
  }

  regulateLeave(regulationData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/regulate`, regulationData);
  }


  validateLeaveRequest(data: any): any {
    const errors: string[] = [];

    if (!data.type) {
      errors.push('Leave type is required');
    }

    if (!data.from) {
      errors.push('Start date is required');
    }

    if (!data.to) {
      errors.push('End date is required');
    }

    if (!data.reason) {
      errors.push('Reason is required');
    }

    if (data.type === 'Permission' && !data.permission_timing) {
      errors.push('Permission timing is required for permission type');
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  getStatusColorClass(status: string): string {
    switch (status?.toLowerCase()) {
      case 'approved':
        return 'status-approved';
      case 'rejected':
        return 'status-rejected';
      case 'pending':
        return 'status-pending';
      default:
        return '';
    }
  }

  formatDate(dateString: string, format: string = 'dd/MM/yyyy'): string {
    if (!dateString) return '';

    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';

    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();

    return format.replace('dd', day).replace('MM', month).replace('yyyy', year.toString());
  }

  calculateLeaveDays(fromDate: string, toDate: string): number {
    if (!fromDate || !toDate) return 0;

    const start = new Date(fromDate);
    const end = new Date(toDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;

    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return diffDays + 1; // Include both start and end dates
  }
}

