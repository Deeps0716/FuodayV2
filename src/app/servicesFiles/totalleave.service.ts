import { HttpClient ,HttpHeaders} from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';


@Injectable({
  providedIn: 'root'
})
export class TotalleaveService {
  private baseUrl = `${environment.apiUrl}/admin-users/save/totalleaves`;
  constructor(private http: HttpClient) {}

private getAuthHeaders(): HttpHeaders {
  const token = localStorage.getItem('access_token');
  // If the token is null or undefined, this is your problem
  if (!token) {
    console.error('Authentication token is missing!');
  }

  return new HttpHeaders({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  });
}
  saveTotalLeave(data: any) {
    const token = localStorage.getItem('authToken');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
    return this.http.post(this.baseUrl, data, { headers });
  }
}
