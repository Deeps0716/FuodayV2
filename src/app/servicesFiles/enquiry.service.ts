import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class EnquiryService {
  private baseUrl = `${environment.apiUrl}/hrms/enquiry`; // replace with your actual domain
  private apiUrl = 'https://ai.fuoday.com/api/send-email'; // replace with your actual domain

  constructor(private http: HttpClient) { }

  submitEnquiry(data: any): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    // Send to backend API
    return this.http.post(`${environment.apiUrl}/admin-users/store-enquiry`, data, { headers });
  }

  getEnquiries(): Observable<any> {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    return this.http.get(`${this.baseUrl}/getenquiries`, { headers });
  }
}
