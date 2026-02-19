import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class GracetimingService {

  private apiurl = `${environment.apiUrl}/admin-users/save`;
  constructor(private http: HttpClient) { }

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }

  savePolicy(payload: any): Observable<any> {
    const url = `${this.apiurl}/policies`;
    return this.http.post(url, payload, { headers: this.getAuthHeaders() });
  }

}
