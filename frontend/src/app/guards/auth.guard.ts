import { CanActivate, Router } from "@angular/router";
import { AuthService } from "../services/auth.service";
import { Injectable } from "@angular/core";
import { CryptoService } from "../services/crypto.service";


@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {

    constructor(private router: Router, private authService: AuthService, private cryptoService: CryptoService) {

    }
canActivate(): boolean {
  const user = this.authService.currentUserValue;
  const cryptoReady = this.cryptoService.isCryptoReady();

  console.log('AuthGuard check:', { 
    hasUser: !!user, 
    cryptoReady,
    vaultUnlocked: this.authService.isVaultUnlocked 
  });

  if (user && cryptoReady) {
    return true;
  }
  
  if (user && !cryptoReady) {
    console.log('Vault locked, redirecting to unlock');
    this.router.navigate(['/unlock']);
    return false;
  }
  
  //no session at all
  this.router.navigate(['/login']);
  return false;
}
}