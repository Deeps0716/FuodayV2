import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class ShiftscheduleService  {
  private baseUrl = `${environment.apiUrl}/hrms/timetracker`;

  constructor(private http: HttpClient) {}


getSchedules(id: number, data: any = {}): Observable<any> {
  return this.http.post(`${this.baseUrl}/getSchedules/${id}`,data);
}
}
