import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class AssetService {

  private baseUrl = `${environment.apiUrl}/admin-users/assets`;

  constructor(private http: HttpClient) {}

  // Utility to set headers with Bearer token
  private getHeaders(contentType: string = 'application/json'): HttpHeaders {
    const token = localStorage.getItem('authToken');
    const headersConfig: any = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (contentType) {
      headersConfig['Content-Type'] = contentType;
    }
    return new HttpHeaders(headersConfig);
  }
  assetsCRUD(data: any): Observable<any> {
    return this.http.post(this.baseUrl, data, {
      headers: this.getHeaders()
    });
  }

}
