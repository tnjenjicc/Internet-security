import { Component, OnInit } from '@angular/core';
import { User } from '../../models/user';
import { AuthService } from '../../services/auth.service';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule  } from '@angular/forms';

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule 
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {

  currentUser: User | null = null;
  isAdmin = false;
  isTeamLead = false;

  constructor(private authService: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.currentUser = this.authService.currentUserValue;

    this.isAdmin = this.currentUser?.role === 'admin';
    this.isTeamLead = this.currentUser?.role === 'team_lead' || this.currentUser?.role === 'admin';
  }

  logout(): void {
    this.authService.logout().subscribe(() => {
      this.router.navigate(['/login']);
    })
  }

  get userInitial(): string {
  return this.currentUser?.username ? this.currentUser.username.charAt(0).toUpperCase() : '';
}

}
