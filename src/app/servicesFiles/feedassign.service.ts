import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class FeedassignService {
  private baseUrl = `${environment.apiUrl}/hrms/home`;
  private userBaseUrl = `${environment.apiUrl}/web-users`;

  constructor(private http: HttpClient) {}

  getFeeds(userId: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getfeeds/${userId}`);
  }

  getEmployeeByAdmin(userId: number): Observable<any> {
    return this.http.get(`${this.userBaseUrl}/getemployeesbyadmin/${userId}`)
  }
}
