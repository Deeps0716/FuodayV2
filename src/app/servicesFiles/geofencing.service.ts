import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../envirnomentFile/envirnoment';

export interface OfficeLocation {
  id?: number;
  admin_user_id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  radius_meters?: number;
}
@Injectable({ providedIn: 'root' })
export class GeofencingService {
  private api = `${environment.apiUrl}/admin-users/office-location`;

  constructor(private http: HttpClient) {}

  handleAction(payload: any): Observable<any> {
    return this.http.post(this.api, payload, { withCredentials: true });
  }

  create(data: OfficeLocation) {
    return this.handleAction({ action: 'create', ...data });
  }

  read(id?: number) {
    return this.handleAction({ action: 'read', id });
  }

  update(data: OfficeLocation) {
    return this.handleAction({ action: 'update', ...data });
  }

  delete(id: number) {
    return this.handleAction({ action: 'delete', id });
  }
}


