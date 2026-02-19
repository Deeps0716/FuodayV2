import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { TeamMember } from '../models/team-member.model';
import { provideCloudinaryLoader } from '@angular/common';
import { environment } from '../envirnomentFile/envirnoment';

@Injectable({
  providedIn: 'root'
})
export class TeamMainDataService {

  private baseUrl = `${environment.apiUrl}/hrms/home`;
  constructor(private http: HttpClient) {}

 getSpecificTeamSubtree(userId: number): Observable<TeamMember[]> {
  const token = localStorage.getItem('authToken');

  let headers = new HttpHeaders({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  });

  const payload = {
    action: 'get_reportees',
    id: userId
  };

  return this.http.post<any>(`${this.baseUrl}/employee-action`, payload, { headers })
    .pipe(
      map(response => {
        const data = response.data as TeamMember[];

        // Convert flat list → tree format
        const members: { [key: number]: TeamMember } = {};
        data.forEach(member => {
          members[member.id] = {
            ...member,
            children: [],
            isCollapsed: false
          };
        });

        const roots: TeamMember[] = [];

        Object.values(members).forEach(member => {
          if (member.parentId && members[member.parentId]) {
            members[member.parentId].children!.push(member);
          } else {
            roots.push(member);
          }
        });

        return roots;
      })
    );
}

 handleEmployeeActions(payload: any): Observable<any> {
  const token = localStorage.getItem('authToken');

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  });

  return this.http.post<any>(`${this.baseUrl}/employee-action`, payload, { headers })
    .pipe(
      map(response => {
        // If not reportees → just return response as usual
        if (payload.action !== 'get_reportees') {
          return response;
        }

        // -------------------------------
        // Build team subtree (frontend)
        // -------------------------------
        const data = response.data as any[]; // flat list

        const members: { [key: number]: any } = {};

        // Add children + collapsed flag
        data.forEach(member => {
          members[member.id] = {
            ...member,
            children: [],
            isCollapsed: false
          };
        });

        const roots: any[] = [];

        // Build tree
        Object.values(members).forEach(member => {
          if (member.parentId && members[member.parentId]) {
            members[member.parentId].children.push(member);
          } else {
            roots.push(member);
          }
        });

        // Replace flat list with tree format
        return {
          ...response,
          data: roots
        };
      })
    );
}

}
