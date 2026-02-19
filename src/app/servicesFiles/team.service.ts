import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class TeamService {

  private baseUrl = `${environment.apiUrl}/hrms/home`; // Replace with actual API base

  constructor(private http: HttpClient) { }

  getTeamByUserId(userId: number): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    const payload = {
      action: 'get_team',
      id: userId
    };
    return this.http.post(`${this.baseUrl}/employee-action`, payload, { headers });
  }

  getTeamDescription(userId: number): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    const payload = {
      action: 'get_team_description',
      id: userId
    };
    return this.http.post(`${this.baseUrl}/organization`, payload, { headers });
  }

  updateTeamOrder(userId: number, order: string[]): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    const payload = {
      action: 'update_team_order',
      id: userId,
      team_order: order
    };
    return this.http.post(`${this.baseUrl}/organization`, payload, { headers });
  }
}

