// import { HttpClient } from '@angular/common/http';
// import { Injectable } from '@angular/core';
// import { Observable } from 'rxjs';

// @Injectable({
//   providedIn: 'root'
// })
// export class EmailTemplateService {

//   private baseUrl = 'http://127.0.0.1:8000/api/template'; // Change base URL as needed

//   constructor(private http: HttpClient) {}

//   getTemplatesByType(web_user_id: number, type: string): Observable<any> {
//     return this.http.get(`${this.baseUrl}/get`, {
//       params: { web_user_id: web_user_id.toString(), type }
//     });
//   }

//   addTemplate(templateData: any): Observable<any> {
//     return this.http.post(`${this.baseUrl}/add`, templateData);
//   }

//   sendCustomEmail(data: any): Observable<any> {
//     return this.http.post(`${this.baseUrl}/sendemail`, data); // if you use a separate route
//   }
// }
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class EmailTemplateService {

  private baseUrl = `${environment.apiUrl}/ats/template`;

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('token'); // your login token
    return {
      headers: new HttpHeaders({
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      })
    };
  }

  getTemplatesByType(web_user_id: number, type: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/get`, {
      params: { web_user_id, type },
      ...this.getHeaders()
    });
  }

  // addTemplate(data: any): Observable<any> {
  //   return this.http.post(`${this.baseUrl}/add`, data, this.getHeaders());
  // }

  manageTemplate(payload: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/manage`, payload);
  }

  // sendCustomEmail(data: any): Observable<any> {
  //   return this.http.post(`${this.baseUrl}/send-email`, data, this.getHeaders());
  // }

   getEmailTemplates(adminUserId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/list?admin_user_id=${adminUserId}`);
  }

  sendEmail(data: any): Observable<any> {
  return this.http.post(`${this.baseUrl}/send`, data, this.getHeaders());
}


}
