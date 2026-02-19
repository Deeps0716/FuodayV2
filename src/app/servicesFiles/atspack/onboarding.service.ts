import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class OnboardingService {
  private apiUrl = `${environment.apiUrl}/ats/hiring/getonboarding`; // Changed to a new endpoint for onboarding data

  constructor(private http: HttpClient) { }

  getOnboardingData(webUserId: number): Observable<any> {
    const url = `${this.apiUrl}/${webUserId}`;
    return this.http.get<any>(url);
  }
}
