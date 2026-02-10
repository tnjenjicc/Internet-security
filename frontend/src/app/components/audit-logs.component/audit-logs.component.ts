import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AdminService } from '../../services/admin-service';
import { AuditLog } from '../../models/auditLog';

@Component({
  selector: 'app-audit-logs',
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './audit-logs.component.html',
  styleUrl: './audit-logs.component.scss',
})
export class AuditLogsComponent implements OnInit{

  logs: AuditLog[] = [];
  loading = false;
  error = '';

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.loading = true;
    this.adminService.getAllLogs().subscribe({
      next: (logs) => {
        this.logs = logs;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Failed tp load logs';
        this.loading = false;
      }
    });
  }

  formatTimeStamp(timestamp: number): string {
    return new Date(timestamp).toLocaleString();
  }

 getActionIcon(action: string): string {
    const icons: { [key: string]: string } = {
      'USER_REGISTERED': '📝',
      'LOGIN_SUCCESS': '✅',
      'LOGIN_FAILED': '❌',
      'SECRET_CREATED': '🔒',
      'SECRET_READ': '👁️',
      'SECRET_UPDATED': '✏️',
      'SECRET_DELETED': '🗑️',
      'SECRET_SHARED': '👐',
      'HONEYPOT_TRIGGERED': '🚨'
    };
    return icons[action] || '📋';
  }

}
