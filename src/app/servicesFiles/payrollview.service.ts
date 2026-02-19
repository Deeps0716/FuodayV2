import { Injectable } from '@angular/core';
import { HttpClient , HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class PayrollViewService {
  private apiUrl = `${environment.apiUrl}/hrms/payroll/getpayroll`; // Replace with actual URL

  constructor(private http: HttpClient) {}

  getPayrollDetails(userId: number): Observable<any> {
     const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get<any>(`${this.apiUrl}/${userId}`, { headers });
  }
    fetchImageProxy(url: string): Observable<any> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    const proxyUrl = `${environment.apiUrl}/hrms/payroll/fetch-image-proxy`;
 
    return this.http.post<any>(proxyUrl, { url }, { headers });
  }
}
