import { Component, OnInit } from '@angular/core';
import { User } from '../../models/user';
import { AdminService } from '../../services/admin-service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule  } from '@angular/forms';
import { SecurityPolicy } from '../../models/securityPolicy';
import { NotExpr } from '@angular/compiler';

@Component({
  selector: 'app-admin-panel',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule 
  ],
  templateUrl: './admin-panel.component.html',
  styleUrl: './admin-panel.component.scss',
})
export class AdminPanelComponent implements OnInit {
  users: User[] = [];
  policies: SecurityPolicy | null = null;
  honeypotTriggers: any[] = [];
  auditIntegrity: any = null;
  blockedIPs: any[] = [];
  tokenAbuse: any[] = [];

  loading = false;
  error = '';
  success = '';
  activeTab: 'users' | 'policies' | 'honeypots' | 'integrity' | 'security' = 'users';

  constructor(private adminService: AdminService) {}


  ngOnInit(): void {
    this.loadUsers();
    this.loadPolicies();
  }

  setActiveTab(tab: 'users' | 'policies' | 'honeypots' | 'integrity' | 'security'): void {
    this.activeTab = tab;

    if(tab === 'policies') {
      this.loadPolicies();
    }
    if(tab === 'honeypots' && this.honeypotTriggers.length === 0) {
      this.loadHoneypotTriggers();
    }
    if(tab === 'integrity' && !this.auditIntegrity) {
      this.verifyAuditIntegrity();
    }
    
    if(tab === 'security') {
      this.loadSecurityMonitoring();
    }
  }





  loadUsers(): void {
    //console.log('Loading users...');
    this.loading = true;
    this.adminService.getAllUsers().subscribe({
      next: (users) => {
        //console.log('Users received:', users);
        //console.log('Number of users:', users?.length);
        this.users = users;
        this.loading = false;
      },
      error: (err) => {
        //console.error('erreor loading users:', err);
        //console.log('Error status:', err.status);
        //console.log('error message:', err.error);
        this.error = err.error?.error || 'Failred to load users';
        this.loading = false;
      }
    });
  }

    freezeUser(user: User): void {
    if (!confirm(`Freeze account for ${user.username}?`)) {
      return;
    }

    this.adminService.freezeUser(user.id).subscribe({
      next: () => {
        this.loadUsers();
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to freeze user';
      }
    });
  }

 unfreezeUser(user: User): void {
    this.adminService.unfreezeUser(user.id).subscribe({
      next: () => {
        this.loadUsers();
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to unfreeze user';
      }
    });
  }

  deleteUser(user: User): void {
    if (!confirm(`Delete user ${user.username}? This cannot be undone.`)) {
      return;
    }

    this.adminService.deleteUser(user.id).subscribe({
      next: () => {
        this.loadUsers();
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to delete user';
      }
    });
  }






  loadPolicies(): void {
    this.adminService.getSecurityPolicies().subscribe({
      next: (policies) => {
        this.policies = policies;
        //console.log('POLICIES:', policies);
      },
      error: (err) => {
        console.error('Failed to load policies', err);
      }
    })
  }

  updatePolicies(): void {
    if (!this.policies) return;

    if (this.policies.minPasswordLength < 8) {
      this.error = 'Password length must be at least 8';
      return;
    }

    if (this.policies.sessionDuration < 60) {
      this.error = 'Session duration must be at least 60 seconds';
      return;
    }

    this.loading = true;
    this.error = '';
    this.success = '';
    
    const payload = {
      min_password_length: this.policies.minPasswordLength,
      rotation_days: this.policies.rotationDays,
      session_duration: this.policies.sessionDuration,
      max_login_attempts: this.policies.maxLoginAttempts,
      lockout_duration: this.policies.lockoutDuration
    };

    this.adminService.updateSecurityPolicies(payload).subscribe({
      next: () => {
        this.success = 'Policies updated successfully!';
        this.loading = false;
        
        
        setTimeout(() => this.success = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to update policies';
        this.loading = false;
      }
    });
  }








  loadHoneypotTriggers(): void {
    this.adminService.getHoneypotTriggers().subscribe({
      next: (triggers) => {
        this.honeypotTriggers = triggers;
      },
      error: (err) => {
        console.error('Failed to load triggers:', err);
      }
    });
  }

  createHoneypots(): void {
    const count = prompt('How many honeypots to create?', '5');
    if(!count)
      return;

    this.adminService.createHoneypots(parseInt(count)).subscribe({
      next: () => {
        alert('Honeypots created successfully');
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed to create honeypots';
      }
    });
  }
  


  verifyAuditIntegrity(): void {
    this.loading = true;
    this.adminService.verifyAuditIntegrity().subscribe({
      next:(result) => {
        this.auditIntegrity = result;
        this.loading = false;
      },
      error:(err) => {
        this.error = err.error?.error || 'Verification failed';
        this.loading = false;
      }
    });
  }









  

loadSecurityMonitoring(): void {
  this.loadBlockedIPs();
  this.loadTokenAbuse();
}

loadBlockedIPs(): void {
  this.adminService.getBlockedIPs().subscribe({
    next: (ips) => {
      this.blockedIPs = ips;
    },
    error: (err) => {
      console.error('Failed to load blocked IPs:', err);
    }
  });
}

loadTokenAbuse(): void {
  this.adminService.getTokenAbuse().subscribe({
    next: (attempts) => {
      this.tokenAbuse = attempts;
    },
    error: (err) => {
      console.error('Failed to load token abuse:', err);
    }
  });
}

unblockIP(ip: string): void {
  if (!confirm(`Unblock IP ${ip}?`)) {
    return;
  }

  this.adminService.unblockIP(ip).subscribe({
    next: () => {
      this.success = 'IP unblocked successfully';
      this.loadBlockedIPs();
      setTimeout(() => this.success = '', 3000);
    },
    error: (err) => {
      this.error = err.error?.error || 'Failed to unblock IP';
    }
  });
}


}
