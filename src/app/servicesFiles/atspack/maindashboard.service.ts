import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class MaindashboardService {
  private apiUrl = `${environment.apiUrl}/ats/home`;

  constructor(private http: HttpClient) { }

  getDashboardDetails(id: number): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };
    return this.http.post<any>(
      `${this.apiUrl}/getdashboard/${id}`,
      { action: 'get' },
      { headers }
    );
  }

  getCallStats(id: number) {
    return this.http.get<any>(`${this.apiUrl}/getcallstats/${id}`);
  }
}
