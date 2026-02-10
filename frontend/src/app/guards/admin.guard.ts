import { CanActivate, Router } from "@angular/router";
import { AuthService } from "../services/auth.service";
import { Injectable } from "@angular/core";

@Injectable({
  providedIn: 'root'
})
export class AdminGuard implements CanActivate {

    constructor(private router: Router, private authService: AuthService) {

    }

    canActivate(): boolean {
        const user = this.authService.currentUserValue;

        if(user && user.role === 'admin') {
            return true;
        }

        //not admin, redirect to dashboard
        this.router.navigate(['/dashboard']);
        return false;
    }
    
}