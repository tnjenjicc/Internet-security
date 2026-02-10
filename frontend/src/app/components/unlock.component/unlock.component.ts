import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CryptoService } from '../../services/crypto.service';

@Component({
  selector: 'app-unlock',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './unlock.component.html',
  styleUrl: './unlock.component.scss'
})
export class UnlockComponent {
  masterPassword = '';
  loading = false;
  error = '';

  constructor(
    private authService: AuthService,
    private cryptoService: CryptoService,
    private router: Router
  ) {}

  async unlock() {
    if (!this.masterPassword) {
      this.error = 'Please enter your master password';
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      const user = this.authService.currentUserValue;
      
      if (!user) {
        throw new Error('No user session found');
      }

      console.log('Unlocking vault for user:', user.username);

      //load salt
      const salt = this.cryptoService.loadSalt(user.username);
      if (!salt) {
        throw new Error('Salt not found. Please log in again.');
      }

      //regenerate master key
      await this.cryptoService.generateMasterKey(this.masterPassword, salt);
      console.log('Master key regenerated');

      //decrypt private key
      await this.cryptoService.decryptPrivateKey(user.encriptedPrivateKey);
      console.log('Private key decrypted');

      //vverify crypto is ready
      if (!this.cryptoService.isCryptoReady()) {
        throw new Error('Failed to initialize encryption keys');
      }

      this.authService.setVaultUnlocked(true);
      console.log('Vault unlocked successfully');
      
      //navigate top dashboard
      this.router.navigate(['/dashboard']);

    } catch (error: any) {
      console.error('Unlock failed:', error);
      
      if (error.message?.includes('decrypt')) {
        this.error = 'Invalid master password. Please try again.';
      } else {
        this.error = error.message || 'Failed to unlock vault';
      }
    } finally {
      this.loading = false;
    }
  }

  logout() {
    this.authService.logout().subscribe({
      next: () => {
        this.router.navigate(['/login']);
      },
      error: (error) => {
        console.error('Logout error:', error);
        //navigate anyway
        this.router.navigate(['/login']);
      }
    });
  }
}