import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SecretsService } from '../../services/secrets.service';
import { CryptoService } from '../../services/crypto.service';
import { Secret } from '../../models/secret';
import { User } from '../../models/user';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-secrets-share',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './secrets-share.component.html',
  styleUrl: './secrets-share.component.scss',
})
export class SecretsShareComponent implements OnInit {
  @Input() secret!: Secret;
  @Output() close = new EventEmitter<void>();
  
  shareForm: FormGroup;
  users: User[] = [];
  filteredUsers: User[] = [];
  loading = false;
  error = '';
  success = false;
  
  constructor(
    private formBuilder: FormBuilder, 
    private http: HttpClient, 
    private secretService: SecretsService,
    private cryptoService: CryptoService
  ) {
    this.shareForm = this.formBuilder.group({
      recipientId: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    if (!this.cryptoService.isCryptoReady()) {
      this.error = 'Your session has expired. Please unlock your vault.';
      return;
    }

    this.loadUsers();
  }

loadUsers(): void {
    this.http.get<{ users: User[] }>(`${environment.apiUrl}/secrets/users-for-sharing`).subscribe({
      next: (response) => {
        this.users = response.users;
        this.filteredUsers = [...this.users];
      },
      error: (err) => {
        console.error('Failed to load users:', err);
        this.error = 'Failed to load users. Please try again.';
      }
    });
  }

  async onSubmit(): Promise<void> {
    if (this.shareForm.invalid) {
      this.error = 'Please select a user';
      return;
    }

    
    if (!this.cryptoService.isCryptoReady()) {
      this.error = 'Your session has expired. Please unlock your vault and try again.';
      return;
    }

    this.loading = true;
    this.error = '';
    this.success = false;

    try {
      const recipientId = parseInt(this.shareForm.value.recipientId);
      const recipient = this.users.find(u => u.id === recipientId);

      if (!recipient) {
        throw new Error('Recipient not found');
      }

      /*console.log('Sharing secret with:', {
        recipientId,
        recipientUsername: recipient.username,
        secretId: this.secret.id,
        cryptoStatus: this.cryptoService.getCryptoStatus()
      });*/

      
      let publicKey: JsonWebKey;
      if (typeof recipient.publicKey === 'string') {
        try {
          publicKey = JSON.parse(recipient.publicKey);
        } catch (e) {
          throw new Error('Invalid recipient public key format');
        }
      } else {
        publicKey = recipient.publicKey;
      }

      await this.secretService.shareSecret(
        this.secret.id,
        recipientId,
        publicKey
      );

      console.log('Secret shared successfully');
      this.success = true;

      //close modal after showing success message
      setTimeout(() => {
        this.close.emit();
      }, 1500);

    } catch (error: any) {
      console.error('Share failed:', error);
      
      
      if (error.message?.includes('Master key not initialized')) {
        this.error = 'Your session has expired. Please unlock your vault.';
      } else if (error.message?.includes('Private key not initialized')) {
        this.error = 'Your session has expired. Please unlock your vault.';
      } else if (error.error?.error) {
        this.error = error.error.error;
      } else {
        this.error = error.message || 'Failed to share secret. Please try again.';
      }
    } finally {
      this.loading = false;
    }
  }

  onCancel(): void {
    this.close.emit();
  }
}