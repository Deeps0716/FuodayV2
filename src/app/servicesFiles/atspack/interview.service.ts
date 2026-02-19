import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class InterviewService {
  private trackerUrl = `${environment.apiUrl}/ats/tracker/gettracker`;

  constructor(private http: HttpClient) { }

  getTrackerData(webUserId: number): Observable<any> {
    const url = `${this.trackerUrl}/${webUserId}`;
    const params = new HttpParams().set('web_user_id', webUserId);
    return this.http.get<any>(url, { params });
  }
}
