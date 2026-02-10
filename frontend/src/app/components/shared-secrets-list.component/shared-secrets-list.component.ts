import { Component, OnInit } from '@angular/core';
import { SecretsService } from '../../services/secrets.service';
import { SharedSecret } from '../../models/sharedSecret';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-shared-secrets-list',
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './shared-secrets-list.component.html',
  styleUrls: ['./shared-secrets-list.component.scss']
})
export class SharedSecretsListComponent implements OnInit {

  sharedSecrets: SharedSecret[] = [];
  loading = true;
  error = '';

  constructor(
    private secretsService: SecretsService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadSharedSecrets();
  }

  loadSharedSecrets(): void {
    this.loading = true;

    this.secretsService.getSharedSecrets().subscribe({
      next: secrets => {
        this.sharedSecrets = secrets;
        this.loading = false;
      },
      error: err => {
        console.error(err);
        this.error = 'Failed to load shared secrets';
        this.loading = false;
      }
    });
  }

  openSecret(secret: SharedSecret): void {
    
    this.router.navigate(['/dashboard/secrets', secret.id]);
  }
}
