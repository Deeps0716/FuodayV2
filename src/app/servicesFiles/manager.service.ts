
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpParams } from '@angular/common/http';
import { environment } from '../envirnomentFile/envirnoment';


@Injectable({
  providedIn: 'root'
})
export class ManagerService {

  private baseUrl = `${environment.apiUrl}/hrms/hr`;
  constructor(private http: HttpClient) {}
  private getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }

    getHrDashboard(id: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/gethr/${id}`, {headers});
  }
  getAllWebUsers(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getallwebusers/${id}`);
  }

  getAllEmployeeAttendance(params: any, managerId?: number): Observable<any> {
  let httpParams = new HttpParams();
  if (params.name) httpParams = httpParams.set('name', params.name);
  if (params.month) httpParams = httpParams.set('month', params.month);
  if (params.year) httpParams = httpParams.set('year', params.year);

  // if managerId is passed, append it to the URL
  const url = managerId? `${this.baseUrl}/all-attendance/${managerId}`: `${this.baseUrl}/all-attendance`;

  return this.http.get(url, { params: httpParams });
}
 getAllLeavesByStatus(status: string): Observable<any> {
  return this.http.get(`${this.baseUrl}/getallleavesbystatus/${status}`);
  }
 getRegulations(userId: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/regulations/${userId}`, { headers });
  }
updateRegulationStatus(
  id: number,
  status: 'Approved' | 'Rejected',
  module: 'attendance' | 'leave',
 access?: 'HR' | 'Manager',
  comment: string = ''
): Observable<any> {
  const headers = this.getAuthHeaders();
  const payload = { id, status, module, access, comment };
  return this.http.post(`${this.baseUrl}/update-regulation-status`, payload, { headers });
}
 getManagerTeamTasks(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${environment.apiUrl}/hrms/home/getmanagerteamtasks/${id}`, { headers });
  }
 
  getAllManagementTasks(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${environment.apiUrl}/hrms/home/getmanagementtasks/${id}`, { headers });
  }
}
