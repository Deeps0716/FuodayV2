import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class CandidatesService {

  private baseUrl = `${environment.apiUrl}/ats/candidates`; // Your API base URL

  constructor(private http: HttpClient) {}

  // getCandidates(filters: any): Observable<any> {
  //   let params = new HttpParams();
  //   for (const key in filters) {
  //     if (filters[key]) {
  //       params = params.set(key, filters[key]);
  //     }
  //   }
  //   return this.http.get(`${this.baseUrl}/getcandidates`, { params });
  // }

  /**
   * Saves a candidate (handles both create and update).
   * @param candidateData FormData object with all candidate fields and files.
   */
  saveCandidate(candidateData: FormData): Observable<any> {
    return this.http.post(`${this.baseUrl}/save`, candidateData);
  }

  /**
   * Runs the AI Fit Check.
   */
  resumeFitCheck(candidateId: number, jobDescription: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/resumefitcheck`, {
      candidate_id: candidateId,
      job_description: jobDescription,
    });
  }
}
