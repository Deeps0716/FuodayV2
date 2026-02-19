import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root',
})
export class ClientimgService {
  private apiUrl = `${environment.apiUrl}/admin-users/save/client`;

private baseUrl = `${environment.apiUrl}/admin-users`;
  constructor(private http: HttpClient) {}
 private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('access_token');
    return new HttpHeaders({
      Authorization: `Bearer ${token}`,
      // 'Content-Type': 'multipart/form-data' is handled by the browser
    });
  }
  saveClient(data: any): Observable<any> {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      "Authorization": `Bearer ${token}`,
      // 'Content-Type': 'multipart/formdata'
    });
    return this.http.post(this.apiUrl, data, {headers});
  }

}
