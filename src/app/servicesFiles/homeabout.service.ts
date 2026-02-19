import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class HomeAboutService {

  private baseUrl = `${environment.apiUrl}/hrms/home/organization`;

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('authToken');
    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    });
  }

  // ✅ ONLY ONE SINGLE FUNCTION
  homeAction(payload: any): Observable<any> {
    return this.http.post(this.baseUrl, payload, {
      headers: this.getHeaders(),
    });
  }
}
