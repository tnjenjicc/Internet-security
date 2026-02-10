import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, Observable, throwError } from "rxjs";


@Injectable() 
export class CredentialsInspector implements HttpInterceptor {
    constructor(private router: Router) {

    }

    intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        req = req.clone({
            withCredentials: true
        });

        return next.handle(req).pipe(
            catchError((error: HttpErrorResponse) => {
                if(error.status === 401) {
                    //token expired or invalid
                    console.log('Unauthorized - redirecting to login');
                    this.router.navigate(['/login']);
                } else if(error.status === 403) {
                    console.log('Forbiden - insufficient permissions');
                }
                return throwError(error);
            })
        );
    }
}