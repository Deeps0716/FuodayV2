import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class SupportService {
  private baseUrl = `${environment.apiUrl}/hrms/support`;

  constructor(private http: HttpClient) { }

  getTicketsByUserId(userId: number, systemType?: string): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    let url = `${this.baseUrl}/gettickets/${userId}`;
    if (systemType) {
      url += `?system_type=${systemType}`;
    }
    return this.http.get(url, { headers });
  }
  addTicket(ticketData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/addticket`, ticketData);
  }

  updateTicket(ticketId: number, data: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/updateticket/${ticketId}`, data);
  }
  assignTicket(ticketId: number, assignmentData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/assignticket/${ticketId}`, assignmentData);
  }

  updateWorkStatus(ticketId: number, statusData: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/updateworkstatus/${ticketId}`, statusData);
  }
}



