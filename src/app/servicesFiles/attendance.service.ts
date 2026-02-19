import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class AttendanceService {
  checkOut(attendanceId: any) {
    throw new Error('Method not implemented.');
  }

  private baseUrl = `${environment.apiUrl}/hrms/attendance`;

  constructor(private http: HttpClient) {}

  private getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    });
  }

getAttendance(id: number, months?: number): Observable<any> {
    const headers = this.getAuthHeaders();
    const params = months ? `?months=${months}` : '';
    return this.http.get(`${this.baseUrl}/getattendances/${id}${params}`, { headers });
  }
  getTodayAttendance(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/gettoday/${id}`, { headers });
  }

  getAttendanceByRole(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/getattendancebyrole/${id}`, { headers });
  }

  getAllAttendance(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/getallattendance/${id}`, { headers });
  }

  addAttendance(data: any, skipLoader: boolean = true): Observable<any> {
    let headers = this.getAuthHeaders();
    if (skipLoader) {
      headers = headers.set('X-Skip-Loader', 'true');
    }
    return this.http.post(`${this.baseUrl}/addattendance`, data, { headers });
  }

  updateAttendance(data: any): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/updateattendance`, data, { headers });
  }

  //  NEW METHOD TO GET ALL EMPLOYEES LATE ARRIVALS
  getAllLateArrivals(): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/late-arrivals-all`, { headers });
  }

  addAttendanceWithLateDetection(data: any): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/add-with-late-detection`, data, { headers });
  }


  // getLateArrivalsByRole(id: number): Observable<any> {
  //   const headers = this.getAuthHeaders();
  //   return this.http.get(`${this.baseUrl}/late-arrivals-by-role/${id}`, { headers });
  // }

  // // All employees early arrivals
  // getAllEarlyArrivals(): Observable<any> {
  //   const headers = this.getAuthHeaders();
  //   return this.http.get(`${this.baseUrl}/early-arrivals-all`, { headers });
  // }

  // // All employees punctual arrivals
  // getAllPunctualArrivals(): Observable<any> {
  //   const headers = this.getAuthHeaders();
  //   return this.http.get(`${this.baseUrl}/punctual-arrivals-all`, { headers });
  // }


 // Update attendance regulation
  updateAttendanceRegulation(data: any): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/update-attendance-regulation`, data, { headers });
  }
 submitRegulationRequest(data: any): Observable<any> {
   const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/requestregulation`, data);
  }
  getAllEmployeeAttendance():Observable<any>{
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/all-employee-attendance`,{headers});
  }

  addBreakTime(data: any): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.post(`${this.baseUrl}/breaks`, data, { headers });
  }

  getBreaksByAttendance(id: number): Observable<any> {
    const headers = this.getAuthHeaders();
    return this.http.get(`${this.baseUrl}/breaks/${id}`, { headers });
  }


getAttendanceAnalytics(id: number, action: string): Observable<any> {
  const token = localStorage.getItem('authToken');

  const headers = new HttpHeaders({
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  });

  const payload = {
    id: id,
    action: action
  };

  return this.http.post(`${this.baseUrl}/attendance-analytics`, payload, { headers });
}

}
