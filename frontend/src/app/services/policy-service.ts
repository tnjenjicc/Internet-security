import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PolicyService {
  private apiUrl = environment.apiUrl;
  private cachedMinLength: number | null = null;

  constructor(private http: HttpClient) {}





  getMinPasswordLength(): Observable<number> {
    if (this.cachedMinLength !== null) {
      return of(this.cachedMinLength);
    }

    return this.http.get<{ minPasswordLength: number }>(`${this.apiUrl}/auth/policies`).pipe(
      map(response => response.minPasswordLength),
      tap(value => {
        this.cachedMinLength = value;   
      }),
      catchError((error) => {
        console.error('Failed to load policies, using default:', error);
        return of(12);                 
      })
    );
  }

  //npr. kada admin ažurira politike
  invalidateCache(): void {
    this.cachedMinLength = null;
  }
}