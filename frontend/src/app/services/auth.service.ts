import { Injectable } from "@angular/core";
import { CryptoService } from "./crypto.service";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../environments/environment";
import { BehaviorSubject, from, Observable, switchMap, take } from 'rxjs';
import { tap } from 'rxjs/operators';
import { User } from "../models/user";


@Injectable({
  providedIn: 'root'
})

export class AuthService {

  private apiUrl = environment.apiUrl;
  public currentUser: Observable<User | null>;
  private currentUserSubject: BehaviorSubject<User | null>;
  private vaultUnlockedSubject = new BehaviorSubject<boolean>(false);
  public vaultUnlocked$ = this.vaultUnlockedSubject.asObservable();

  constructor(
    private cryptoService: CryptoService,
    private http: HttpClient
  ) {
      const storedUser = localStorage.getItem('currentUser');
      this.currentUserSubject = new BehaviorSubject<User | null>(storedUser ? JSON.parse(storedUser) : null);
      this.currentUser = this.currentUserSubject.asObservable();
  }

  register(username: string, password: string, role: string = 'developer') {
    //console.log('API URL:', this.apiUrl);

    return from(this.prepareRegisterPayload(username, password, role))
      .pipe(
        switchMap(payload =>
          this.http.post(`${this.apiUrl}/auth/register`, payload)
      )
    );
  }



  private async prepareRegisterPayload(username: string, password: string, role: string) {

    const { key, salt } = await this.cryptoService.generateMasterKey(password);
    this.cryptoService.saveSalt(salt, username);

    const { publicKey, privateKey } = await this.cryptoService.generateKeyPair();

    const encryptedPrivateKey = await this.cryptoService.encryptPrivateKey(privateKey);

    const publicKeyJwk = await this.cryptoService.exportPublicKey(publicKey);
    
    const passwordHash = await this.cryptoService.hashPassword(password);

    return {
      username,
      passwordHash,
      publicKey: JSON.stringify(publicKeyJwk),
      encryptedPrivateKey,
      role
   };
}


login(username: string, password: string) {
  //console.log('AuthService.login called', { username, password });
  
  return from(this.cryptoService.hashPassword(password)).pipe(
    switchMap(passwordHash => {
      //console.log('Password hashed:', passwordHash);
      //console.log('Sending request to:', `${this.apiUrl}/auth/login`);
      
      return this.http.post<any>(`${this.apiUrl}/auth/login`, {
        username,
        passwordHash
      });
    })
  );
}


//setup totp
async setupTOTP(tempToken: string): Promise<any> {
  return this.http.post(`${this.apiUrl}/auth/setup-totp`, {
    tempToken
  }).toPromise();
}


async verifyMFA(tempToken: string, totpCode: string, masterPassword: string): Promise<any> {
    const response: any = await this.http.post(`${this.apiUrl}/auth/verify-mfa`, {
      tempToken,  
      totpCode
    }).toPromise();

    if(response.user) {
      const username = response.user.username;
      
      
      const salt = this.cryptoService.loadSalt(username);
      if (!salt) {
        throw new Error('Salt not found');
      }
      
      
      await this.cryptoService.generateMasterKey(masterPassword, salt);
      console.log('Master key regenerated');

      
      await this.cryptoService.decryptPrivateKey(response.user.encryptedPrivateKey);
      console.log('Private key decrypted');

      
      if (!this.cryptoService.isCryptoReady()) {
        throw new Error('Failed to initialize encryption keys');
      }

      
      response.user.publicKey = JSON.parse(response.user.publicKey);

      
      localStorage.setItem('currentUser', JSON.stringify(response.user));
      this.currentUserSubject.next(response.user);
      

      
      this.setVaultUnlocked(true);
      console.log('Vault unlocked after MFA verification');
    }

    return response;
  }

  logout(): Observable<any> {
    const user = this.currentUserValue;
    const username = user?.username;
  
    return this.http.post(`${this.apiUrl}/auth/logout`, {}).pipe(
      tap(() => {
        localStorage.removeItem('currentUser');
      
        /*if (username) {
          this.cryptoService.clearSalt(username);  
        }
        */
        this.cryptoService.clearKeys();
        this.setVaultUnlocked(false);
        this.currentUserSubject.next(null);
    })
  );
}


  public get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }


  
isAuthenticated(): boolean {
  return (
    !!this.currentUserValue &&
    this.cryptoService.isCryptoReady()
  );
}

 setVaultUnlocked(unlocked: boolean): void {
    this.vaultUnlockedSubject.next(unlocked);
  }

  get isVaultUnlocked(): boolean {
    return this.vaultUnlockedSubject.value;
  }




  setupMasterPassword(tempToken: string, passwordHash: string, encryptedPrivateKey: string, publicKey: string): Promise<any> {
    return this.http.post(`${this.apiUrl}/auth/setup-master-password`, {
      tempToken,
      masterPassword: passwordHash,
      encryptedPrivateKey,
      publicKey
    }).toPromise();
  }
}
