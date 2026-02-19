import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class CompanyPolicyService {
  private baseUrl = `${environment.apiUrl}/admin-users/save`;
  constructor(private http: HttpClient) {}

  savePolicy(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/policies`, data);
  }

}
