import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';
export interface Achievement {
  id: number;
  admin_user_id: number;
  company_name: string;
  achievement: string;
  values: string;
  created_at: string;
  updated_at: string;
}
@Injectable({
  providedIn: 'root'
})
export class AdminUserService {
  constructor(@Inject(PLATFORM_ID) private platformId: Object, private http: HttpClient) { }

  getUserData(): { id: number; name: string; profile_photo: string } | null {
    if (isPlatformBrowser(this.platformId)) {
      const adminData = localStorage.getItem('adminData');
      if (adminData) {
        return JSON.parse(adminData);
      }
    }
    return null;
  }
  private baseUrl = `${environment.apiUrl}/admin-users`;
  private WebuserUrl = `${environment.apiUrl}/web-users`;


  login(email: string, password: string): Observable<any> {
    const body = { email, password };
    return this.http.post<any>(`${this.baseUrl}/login`, body).pipe(
      tap(response => {
        if (response && response.token) {
          localStorage.setItem('access_token', response.token);
          localStorage.setItem('admin_user', JSON.stringify(response.data));
        }
      })
    );
  }

  // Logout Function

  //     logout(): void {
  //   this.http.post(`${this.baseUrl}/logout`, {}, { withCredentials: true }).subscribe({
  //     next: () => {
  //       this.clearSession();
  //     },
  //     error: (err) => {
  //       console.error('Logout API error:', err);
  //       this.clearSession(); // Force clear even if logout fails
  //     }
  //   });
  // }

  // private clearSession(): void {
  //   localStorage.clear();
  //   sessionStorage.clear();
  //   this.router.navigate(['/adminlogin']);
  // }

  // Achievement

  saveAchievement(payload: any) {
    const token = localStorage.getItem('token'); // or whatever your token key is
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    return this.http.post(`${this.baseUrl}/save/achievement`, payload, { headers });
  }



  saveEvent(data: any) {
    const token = localStorage.getItem('token'); // or whatever your token key is
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
    return this.http.post(`${this.baseUrl}/save/event`, data, { headers });
  }

  getAllEmployeesName(id: number): Observable<any> {
    return this.http.get(`${this.WebuserUrl}/getemployeesbyadmin/${id}`);
  }

  getEmployeesByCompany(id: number): Observable<any> {
    return this.http.get(`${this.WebuserUrl}/getemployeesbycompany/${id}`, this.getAuthHeaders());
  }



  private getAuthHeaders(): { headers: HttpHeaders } {
    const token = localStorage.getItem('access_token');
    let headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }

    return { headers };
  }

  getDepartments(id: number): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
    return this.http.get<any>(`${this.baseUrl}/departments/${id}`);
  }

  manageJob(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/jobopenmanage`, payload);
  }

  saveRecruiterTarget(data: any) {
    return this.http.post(`${this.baseUrl}/recruitertarget`, data);
  }

  saveInterviewRound(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/interview-rounds`, payload, this.getAuthHeaders());
  }



  superAdminLogin(data: any): Observable<any> {
    return this.http.post(`${environment.apiUrl}/admin/login`, data);
  }

  superAdminLogout(): Observable<any> {
    return this.http.post(`${environment.apiUrl}/admin/logout`, {});
  }

  createAdminUser(data: FormData): Observable<any> {
    return this.http.post(`${this.baseUrl}/create`, data);
  }

  // Active Sessions Management
  getEmployeesLastActiveSession(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/get-employees-active-sessions/${id}`, this.getAuthHeaders());
  }

  getDetailedActiveSessions(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/get-detailed-active-sessions/${id}`, this.getAuthHeaders());
  }

  forceLogoutSession(logId: number): Observable<any> {
    return this.http.post(`${this.baseUrl}/force-logout-session`, { log_id: logId }, this.getAuthHeaders());
  }
    forceLogoutAllSessions(webUserId: number): Observable<any> {
    return this.http.post(`${this.baseUrl}/force-logout-all-sessions`, { web_user_id: webUserId }, this.getAuthHeaders());
  }
}


