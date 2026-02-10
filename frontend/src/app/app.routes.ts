import { Routes } from '@angular/router';

import {LoginComponent} from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { SecretsListComponent } from './components/secrets-list/secrets-list.component';
import { SharedSecretsListComponent } from './components/shared-secrets-list.component/shared-secrets-list.component';
import { AdminPanelComponent } from './components/admin-panel.component/admin-panel.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';
import { AuditLogsComponent } from './components/audit-logs.component/audit-logs.component';
import { UnlockComponent } from './components/unlock.component/unlock.component';
import { SetupPasswordComponent } from './components/setup-password.component/setup-password.component';



export const routes: Routes = [
    { path: '', redirectTo: 'register', pathMatch: 'full' },
    {path: 'register', component: RegisterComponent},
    {path: 'login', component: LoginComponent},
     { path: 'setup-password', component: SetupPasswordComponent },
    { path: 'unlock', component: UnlockComponent },
    {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [AuthGuard],
    children: [
      { path: '', redirectTo: 'secrets', pathMatch: 'full' },
      { path: 'secrets', component: SecretsListComponent },
      { path: 'shared', component: SharedSecretsListComponent  },  
      {
        path: 'audit',
        component: AuditLogsComponent,
        canActivate: [AdminGuard]
      },

      { 
        path: 'admin', 
        component: AdminPanelComponent,
        canActivate: [AdminGuard],
      }
    ]
  },
  { path: '**', redirectTo: '/login' }
];


