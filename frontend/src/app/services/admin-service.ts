import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { User } from '../models/user';
import { AuditLog } from '../models/auditLog';
import { SecurityPolicy } from '../models/securityPolicy';

@Injectable({
  providedIn: 'root',
})
export class AdminService {

  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}


  
  
  getAllUsers(): Observable<User[]> {
    return this.http.get<{users: User[]}>(`${this.apiUrl}/admin/users`).pipe(
      map(response => response.users)
    );
  }

  freezeUser(userId: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/admin/users/${userId}/freeze`, {});
  }

  unfreezeUser(userId: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/admin/users/${userId}/unfreeze`, {});
  }

  deleteUser(userId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/admin/users/${userId}`);
  }






  getSecurityPolicies(): Observable<SecurityPolicy> {
    return this.http.get<{policies: SecurityPolicy}>(`${this.apiUrl}/admin/policies`).pipe(
      map(response => response.policies)
    );
  }

  updateSecurityPolicies(policies: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/admin/policies`, policies);
  }






  getHoneypotTriggers(): Observable<any[]> {
    return this.http.get<{triggers: any[]}>(`${this.apiUrl}/admin/honeypots/triggers`).pipe(
      map(response => response.triggers)
    );
  }

  createHoneypots(count: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/admin/honeypots/create`, { count });
  }





  getAllLogs(limit: number = 100): Observable<AuditLog[]> {
    return this.http.get<{logs: AuditLog[]}>(`${this.apiUrl}/audit/all?limit=${limit}`).pipe(
      map(response => response.logs)
    );
  }
  

  

  
verifyAuditIntegrity(): Observable<any> {
    return this.http.get<{result: any}>(`${this.apiUrl}/audit/verify`).pipe(
      map(response => response.result)
    );
}




  getBlockedIPs(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/admin/blocked-ips`);
  }

  getTokenAbuse(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/admin/token-abuse`);
  }

  unblockIP(ip: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/admin/unblock-ip`, { ip });
  }
}
