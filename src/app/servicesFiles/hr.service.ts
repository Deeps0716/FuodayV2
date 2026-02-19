import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpParams } from '@angular/common/http';
import { environment } from '../envirnomentFile/envirnoment';


@Injectable({
  providedIn: 'root'
})
export class HrService {

  // Route::get('/getpendingleaves/{id}', [HrPageController::class, 'getPendingLeaveRequests']);


  private baseUrl = `${environment.apiUrl}/hrms/hr`;
  private apiUrl = `${environment.apiUrl}/hrms/performance`;
  private webUrl = `${environment.apiUrl}/hrms/hr`;


  constructor(private http: HttpClient) { }
  private getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : '';
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }

  getHrDashboard(id: number): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/gethr/${id}`, { headers });
  }

  getAllEmployeesWithUser(): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/employees-with-user`, { headers });
  }

  getAllWebUsers(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getallwebusers/${id}`);
  }

  toggleAuditStatus(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/toggle-audit-status/${id}`, {}, { headers });
  }

  getLeaveRequest(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getpendingleaves/${id}`);
  }

  getAllLeavesByStatus(status: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/getallleavesbystatus/${status}`);
  }

  getAllEmployeeAttendance(params: any, id?: number): Observable<any> {
    let httpParams = new HttpParams();

    if (params.name) httpParams = httpParams.set('name', params.name);
    if (params.month) httpParams = httpParams.set('month', params.month);
    if (params.year) httpParams = httpParams.set('year', params.year);

    let url = `${this.baseUrl}/all-attendance`;   // DEFAULT → HR route

    // Only append ID if it's a valid number
    if (id !== null && id !== undefined) {
      url = `${this.baseUrl}/all-attendance/${id}`;
    }

    return this.http.get(url, { params: httpParams });
  }


  getAllEmployeePayrollSummaries(): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get<any>(`${this.baseUrl}/payroll-summary`, { headers });
  }

  getAllAudits(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/getall`);
  }

  // getAllLateArrivals(): Observable<any> {
  //     const token = localStorage.getItem('token');
  //     const headers = new HttpHeaders({
  //       'Authorization': `Bearer ${token}`
  //     });

  //     return this.http.get(`${this.baseUrl}/late-arrivals-all`, { headers });
  //   }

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

  // CRUD with same backend as Admin
  assetsCRUD(data: any): Observable<any> {
    return this.http.post(`${this.webUrl}/assets-crud`, data, {
      headers: this.getAuthHeaders()
    });
  }

}
