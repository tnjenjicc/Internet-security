import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule  } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { PolicyService } from '../../services/policy-service';


@Component({
  selector: 'app-register',
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent implements OnInit {
  registerForm: FormGroup;
  loading = false;
  error = '';
  success = false;
  minPasswordLength = 12; //default, zamjenuje se sa vrijednosti sa servera

  constructor(
    private formBuilder: FormBuilder, 
    private router: Router,
    private authService: AuthService,
    private policyService: PolicyService
  ) {
    this.registerForm = this.formBuilder.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      password: ['', [Validators.required, Validators.minLength(12)]],
      confirmPassword: ['', Validators.required],
      role: ['developer', Validators.required]
    }, {
      validators: this.passwordMatchValidator
    });
  }


  //dohvata min_password_length sa servera i azurira validator
  ngOnInit(): void {
    this.policyService.getMinPasswordLength().subscribe({
      next: (minLength) => {
        this.minPasswordLength = minLength;
        console.log(`Min password length iz politike: ${minLength}`);

        this.registerForm.get('password')?.setValidators([
          Validators.required,
          Validators.minLength(minLength)   //iz baze
        ]);
        this.registerForm.get('password')?.updateValueAndValidity();
      },
      error: (err) => {
        console.error('Failed to load policy:', err);
      }
    });
  }


passwordMatchValidator(form: FormGroup) {
  const password = form.get('password')?.value;
  const confirmPassword = form.get('confirmPassword')?.value;

  if (!password || !confirmPassword) {
    return null;
  }

  return password === confirmPassword ? null : { passwordMismatch: true };
}


onSubmit() {

  if (this.registerForm.invalid) {
    return;
  }

  this.loading = true;

  const { username, password, role } = this.registerForm.value;

  this.authService.register(username, password, role)
    .subscribe({
      next: res => {
        console.log('REGISTER SUCCESS', res);
        this.success = true;

        setTimeout(() => {
          this.goToLogin();
        }, 2000);
      },
      error: err => {
        console.error('REGISTER ERROR', err);
        this.loading = false;
      }
    });
}


goToLogin(): void {
  this.router.navigate(['/login']);
}


get passwordStrength(): string {
    const password = this.registerForm.get('password')?.value || '';

    if (password.length < 8) return 'weak';
    if (password.length < this.minPasswordLength) return 'medium'; 

    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*]/.test(password);

    const strength = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

    if (strength < 3) 
      return 'medium';

    return 'strong';
  }
  
}



