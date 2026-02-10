import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule  } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  mfaForm: FormGroup;
  setupTotpForm: FormGroup;
  
  loading = false;
  error = '';
  step: 'login' | 'mfa' | 'setup-totp' = 'login';
  tempToken = '';
  qrCode = '';
  totpSecret = '';
  returnUrl = '';

  constructor(
    private formBuilder: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    this.loginForm = this.formBuilder.group({
      username: ['', Validators.required],
      password: ['', Validators.required]
    });

    this.mfaForm = this.formBuilder.group({
      totpCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]]
    });

    this.setupTotpForm = this.formBuilder.group({
      totpCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]]
    });
  }

  ngOnInit(): void {
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';

    const token = this.route.snapshot.queryParams['token'];
    const setupTotp = this.route.snapshot.queryParams['setupTotp'];
    const qrCode = this.route.snapshot.queryParams['qrCode'];
    const secret = this.route.snapshot.queryParams['secret'];
    const error = this.route.snapshot.queryParams['error'];
    
    if (error) {
      this.error = 'Google authentication failed. Please try again.';
      console.error('Google OAuth error:', error);
    }
    
    if (token) {
      this.tempToken = token;
      
      if (setupTotp === 'true') {
        this.step = 'setup-totp';

        if (qrCode && secret) {
          this.qrCode = decodeURIComponent(qrCode);
          this.totpSecret = secret;
          console.log('TOTP setup data received from URL');
        } else {
          this.setupTotp();
        }
      } else {
        this.step = 'mfa';
      }
      
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
      
      this.cdr.detectChanges();
    }

    if (this.authService.isAuthenticated()) {
      this.router.navigate([this.returnUrl]);
    }
  }

  //korak 1: Login - username/password
  onSubmitLogin(): void {
    if (this.loginForm.invalid) {
      return;
    }

    this.loading = true;
    this.error = '';

    const { username, password } = this.loginForm.value;
    
    this.authService.login(username, password).subscribe({
      next: (response) => {
        console.log('Login response received:', response);
        
        this.loading = false;
        
        if (response.mfaRequired) {
          this.tempToken = response.tempToken;
          
          if (response.totpEnabled) {
            this.step = 'mfa';
          } else {
            this.step = 'setup-totp';
            this.setupTotp();
          }
          
          this.cdr.detectChanges();
        }
      },
      error: (error) => {
        console.error('Login error:', error);
        this.error = error.error?.error || 'Login failed';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  //setup TOTP(prvi put)
  setupTotp(): void {
    this.authService.setupTOTP(this.tempToken).then(
      (response) => {
        this.qrCode = response.qrCode;
        this.totpSecret = response.secret;
      },
      (error) => {
        this.error = error.error?.error || 'TOTP setup failed';
      }
    );
  }

  //pomocna metoda za dobijanje master passworda
  private getMasterPassword(): string | null {
    const storedPassword = sessionStorage.getItem('tempMasterPassword');
    if (storedPassword) {
      console.log('Master password found in sessionStorage');
      return storedPassword;
    }
    
    if (this.loginForm.value.password) {
      console.log('Master password found in login form');
      return this.loginForm.value.password;
    }
    
    console.log('Master password not found');
    return null;
  }

  //korak 2: Verify MFA
  onSubmitMFA(): void {
    if (this.mfaForm.invalid) {
      return;
    }

    this.loading = true;
    this.error = '';

    const { totpCode } = this.mfaForm.value;
    const password = this.getMasterPassword();
    
    if (!password) {
      this.error = 'Master password missing. Please login again.';
      this.loading = false;
      sessionStorage.removeItem('tempMasterPassword');
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 2000);
      return;
    }
    
    this.authService.verifyMFA(this.tempToken, totpCode, password).then(
      () => {
        this.loading = false;
        sessionStorage.removeItem('tempMasterPassword');
        this.router.navigate([this.returnUrl]);
      },
      (error) => {
        this.error = error.error?.error || 'Invalid TOTP code';
        this.loading = false;
      }
    );
  }

  
  onSubmitSetupTotp(): void {
    if (this.setupTotpForm.invalid) {
      return;
    }

    this.loading = true;
    this.error = '';

    const { totpCode } = this.setupTotpForm.value;
    const password = this.getMasterPassword();
    
    if (!password) {
      this.error = 'Master password missing. Please login again.';
      this.loading = false;
      
      sessionStorage.removeItem('tempMasterPassword');
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 2000);
      return;
    }
    
    this.authService.verifyMFA(this.tempToken, totpCode, password).then(
      () => {
        this.loading = false;
        
        sessionStorage.removeItem('tempMasterPassword');
        this.router.navigate([this.returnUrl]);
      },
      (error) => {
        this.error = error.error?.error || 'Invalid TOTP code';
        this.loading = false;
      }
    );
  }

  goToRegister(): void {
    this.router.navigate(['/register']);
  }

  loginWithGoogle(): void {
    const apiUrl = environment.apiUrl;
    window.location.href = `${apiUrl}/auth/google`;
  }
}