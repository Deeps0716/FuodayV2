import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class HiringService {
  private baseUrl = `${environment.apiUrl}/ats/hiring`; // Your base API URL for Hiring

  constructor(private http: HttpClient) { }

  getHiringOverview(webUserId: number): Observable<any> {
    const url = `${this.baseUrl}/getoverview/${webUserId}`;
    return this.http.get<any>(url);
  }

  getCandidateDetails(candidateId: number): Observable<any> {
    const url = `${this.baseUrl}/getcandidatedetails/${candidateId}`;
    return this.http.get<any>(url);
  }
}
