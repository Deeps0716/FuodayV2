import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

export interface FilterParams {
  role?: string;
  experience?: string;
  employee_name?: string;
  ats_score?: number | string;
  location?: string;
}

@Injectable({
  providedIn: 'root'
})
export class TrackerService {
  private baseUrl = `${environment.apiUrl}/ats/tracker`;

  constructor(private http: HttpClient) { }

  getTrackerData(webUserId: number, filters?: FilterParams): Observable<any> {
    let params = new HttpParams();
    params = params.append('web_user_id', webUserId.toString());


    if (filters) {
      if (filters.role) {
        params = params.append('role', filters.role);
      }
      if (filters.experience) {
        params = params.append('experience', filters.experience);
      }
      if (filters.employee_name) {
        params = params.append('employee_name', filters.employee_name);
      }
      if (filters.ats_score !== undefined && filters.ats_score !== null && filters.ats_score !== '') {
        const score = Number(filters.ats_score);
        if (!isNaN(score)) {
          params = params.append('ats_score', score.toString());
        } else {
          params = params.append('ats_score', String(filters.ats_score));
        }
      }
      if (filters.location) {
        params = params.append('location', filters.location);
      }
    }

    const url = `${this.baseUrl}/gettracker/${webUserId}`;
    return this.http.get<any>(url, { params });
  }

    sendCustomEmail(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/sendemail`, data); // if you use a separate route
  }


}
