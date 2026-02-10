import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { CryptoService } from '../../services/crypto.service';
import { PolicyService } from '../../services/policy-service';

@Component({
  selector: 'app-setup-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './setup-password.component.html',
  styleUrls: ['./setup-password.component.scss']
})
export class SetupPasswordComponent implements OnInit {
  setupForm: FormGroup;
  loading = false;
  error = '';
  tempToken = '';
  username = '';
  minPasswordLength = 12; //default

  constructor(
    private formBuilder: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private cryptoService: CryptoService,
    private policyService: PolicyService 
  ) {
    this.setupForm = this.formBuilder.group({
      password: ['', [Validators.required, Validators.minLength(12)]],
      confirmPassword: ['', Validators.required]
    }, {
      validators: this.passwordMatchValidator
    });
  }

  ngOnInit(): void {
    this.tempToken = this.route.snapshot.queryParams['token'];
    
    if (!this.tempToken) {
      this.router.navigate(['/login']);
      return;
    }

    
    try {
      const tokenPayload = JSON.parse(atob(this.tempToken.split('.')[1]));
      this.username = tokenPayload.username || '';
    } catch (error) {
      console.error('Failed to decode token:', error);
      this.router.navigate(['/login']);
    }

    //dohvata min_password_length i ažurira validator
    this.policyService.getMinPasswordLength().subscribe({
      next: (minLength) => {
        this.minPasswordLength = minLength;
        console.log(`Min password length iz politike: ${minLength}`);

        this.setupForm.get('password')?.setValidators([
          Validators.required,
          Validators.minLength(minLength)
        ]);
        this.setupForm.get('password')?.updateValueAndValidity();
      },
      error: (err) => {
        console.error('Failed to load policy:', err);
      }
    });
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('password');
    const confirmPassword = form.get('confirmPassword');
    
    if (!password || !confirmPassword) {
      return null;
    }
    
    if (!password.value || !confirmPassword.value) {
      return null;
    }
    
    if (password.value !== confirmPassword.value) {
      confirmPassword.setErrors({ passwordMismatch: true });
    } else {
      const errors = confirmPassword.errors;
      if (errors) {
        delete errors['passwordMismatch'];
        confirmPassword.setErrors(Object.keys(errors).length > 0 ? errors : null);
      }
    }
    
    return null;
  }

  

async onSubmit() {
  if (this.setupForm.invalid) {
    return;
  }

  this.loading = true;
  this.error = '';

  try {
    const masterPassword = this.setupForm.value.password;

    //console.log('Setting up master password...');

    
    const { key, salt } = await this.cryptoService.generateMasterKey(masterPassword);
    this.cryptoService.saveSalt(salt, this.username);

    const { publicKey, privateKey } = await this.cryptoService.generateKeyPair();
    const encryptedPrivateKey = await this.cryptoService.encryptPrivateKey(privateKey);
    const publicKeyJwk = await this.cryptoService.exportPublicKey(publicKey);
    

    
    const passwordHash = await this.cryptoService.hashPassword(masterPassword);

    //console.log('Sending setup request to backend...');

    
    const response: any = await this.authService.setupMasterPassword(
      this.tempToken,
      passwordHash,
      encryptedPrivateKey,
      JSON.stringify(publicKeyJwk)
    );

    //console.log('Master password setup response:', response);

    
    sessionStorage.setItem('tempMasterPassword', masterPassword);
    //console.log('Master password saved to sessionStorage');

    
    this.router.navigate(['/login'], {
      queryParams: {
        token: response.totpToken,
        setupTotp: 'true',
        qrCode: encodeURIComponent(response.qrCode),
        secret: response.secret
      }
    });

  } catch (error: any) {
    console.error('Master password setup error:', error);
    this.error = error.error?.error || 'Failed to setup master password';
    this.loading = false;
  }
}

get passwordStrength(): string {
    const password = this.setupForm.get('password')?.value || '';
    
    if (password.length < 8) return 'weak';
    if (password.length < this.minPasswordLength) return 'medium';

    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*]/.test(password);
    
    const strength = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
    
    if (strength < 3) return 'medium';
    return 'strong';
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}