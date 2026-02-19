import { HttpClient,HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class AllFeedService {
  private baseUrl = `${environment.apiUrl}/hrms/performance`;

  constructor(private http: HttpClient) {}

  getUserFeedbackDetails(id: number): Observable<any> {
   const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
    return this.http.get(`${this.baseUrl}/getfeedbacks/${id}`);
  }

   getFeedbackQuestions(userId: number): Observable<any> {
    return this.http.get(`${this.baseUrl}/getfeedbackquestions/${userId}`);
  }

  addFeedback(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/addfeedback`, data);
  }

  updateFeedback(id: number, data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/updatefeedback/${id}`, data);
  }

  addFeedbackReply(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/addfeedbackreply`, data);
  }
}
