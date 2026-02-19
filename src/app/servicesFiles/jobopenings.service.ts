// import { Injectable } from '@angular/core';
// import { HttpClient, HttpHeaders } from '@angular/common/http';

// @Injectable({
//   providedIn: 'root'
// })
// export class JobOpeningsService {
//   private apiUrl = 'http://127.0.0.1:8000/api/admin-users/save';

//   constructor(private http: HttpClient) {}

//   saveJobOpening(data: any) {
//     const token = localStorage.getItem('authToken'); // Use the token from localStorage
//     const headers = new HttpHeaders({
//       Authorization: `Bearer ${token}`
//     });

//     return this.http.post(`${this.apiUrl}/jobopenings`, {headers},data);
//   }
// }


import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class JobOpeningsService {
  private baseUrl = `${environment.apiUrl}/admin-users/save`;

  constructor(private http: HttpClient) {}

  saveJobOpening(data: any) {
    return this.http.post(`${this.baseUrl}/jobopenings`, data);
  }
}
