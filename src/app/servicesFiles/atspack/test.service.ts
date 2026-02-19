import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class TestService {
  private apiUrl = 'https://ai.fuoday.com/api';

  constructor(private http: HttpClient) {}

  generateQuestions(payload: {
    job_description: string;
    noq: string;
    difficulty: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/generate-questions`, payload);
  }
  
  evaluateAnswers(payload: { qna_list: { question: string; user_answer: string }[] }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/evaluate-answers`, payload);
  }
}
