import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class DepartmentService {
  private apiUrl = `${environment.apiUrl}/admin-users/department`;

  constructor(private http: HttpClient) {}

  // MUST RETURN the HTTP Observable
  manageDepartment(payload: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, payload);
  }
}
