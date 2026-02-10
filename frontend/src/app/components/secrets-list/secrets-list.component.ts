import { Component, OnInit } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Route, Router } from '@angular/router';
import { SecretsService } from '../../services/secrets.service';
import { Secret } from '../../models/secret';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { SecretsFormComponent } from '../secrets-form/secrets-form.component';
import { SecretsShareComponent } from '../secrets-share/secrets-share.component';


@Component({
  selector: 'app-secrets-list',
  imports: [    
    CommonModule,
    ReactiveFormsModule,
    SecretsFormComponent,
    SecretsShareComponent ],

  templateUrl: './secrets-list.component.html',
  styleUrl: './secrets-list.component.scss',
})
export class SecretsListComponent implements OnInit{
  secrets: Secret[] = [];
  loading = false;
  error = '';
  selectedSecret: Secret | null = null;
  showSecretModal = false;
  showCreateModal = false;
  showEditModal = false; 
  showShareModal = false;
  showDeleteModal = false;
  secretToDelete: Secret | null = null; 

  constructor(private secretService: SecretsService, private authService: AuthService, private router: Router) {}
  
  ngOnInit(): void {
    this.loadSecrets();
  }

  loadSecrets(): void {
    this.loading = true;
    this.error = '';

    this.secretService.getSecrets().subscribe({
      next: (secrets) => {
        this.secrets = secrets;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to load secrets';
        this.loading = false;
      }
    });
  }

  async viewSecret(secret: Secret): Promise<void> {
    try {
      this.loading = true;
      const fullSecret = await this.secretService.getSecretById(secret.id);
      this.selectedSecret = fullSecret;
      this.showSecretModal = true;
    } catch(error: any) {
      this.error = error.error?.error || 'Failed to decrypt secret';
    } finally{
      this.loading = false;
    }
  } 

  openCreateModal(): void {
    this.showCreateModal = true;
  }

  openEditModal(secret: Secret): void {
    this.selectedSecret = secret;
    this.showEditModal = true;
  }


  openShareModal(secret: Secret): void {
    this.selectedSecret = secret;
    this.showShareModal = true;
  }

  openDeleteModal(secret: Secret): void {
    this.secretToDelete = secret;
    this.showDeleteModal = true;
  }

  closeCreateModal(): void {
    this.showCreateModal = false;
    this.loadSecrets();
  }
  closeEditModal(): void {
    this.showEditModal = false;
    this.selectedSecret = null;
    this.loadSecrets(); 
  }
  closeShareModal(): void {
    this.showShareModal = false;
    this.selectedSecret = null;
  }

  closeSecretModal(): void {
    this.showSecretModal = false;
    this.selectedSecret = null;
  }



  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.secretToDelete = null;
  }

  confirmDelete(): void {
    if (!this.secretToDelete) return;

    this.loading = true;
    this.secretService.deleteSecret(this.secretToDelete.id).subscribe({
      next: () => {
        this.closeDeleteModal();
        this.loadSecrets();
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to delete secret';
        this.loading = false;
      }
    });
  }


  canShare(): boolean {
    const user = this.authService.currentUserValue;
    return user?.role === 'team_lead' || user?.role === 'admin';
  }
}
