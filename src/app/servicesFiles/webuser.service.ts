import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root',
})
export class WebuserService {
  private baseUrl = `${environment.apiUrl}/web-users`;

  constructor(private http: HttpClient) { }

  saveWebUser(data: any): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.post(`${this.baseUrl}/save`, data, { headers });
  }

  updateWebUser(id: number, formData: FormData) {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.post(`${this.baseUrl}/update/${id}`, formData, { headers });
  }
  getEmployeesByManager(id: number): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getemployeesbymanagers/${id}`, { headers });
  }
  getAllEmployeesName(id: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getemployeesbyadmin/${id}`);
  }

  getWebUserById(id: number): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getwebuserbyid/${id}`, { headers });
  }




  getSystemUsageStats(): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/system-stats`, { headers });
  }

}
