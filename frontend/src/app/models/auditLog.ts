export interface AuditLog {
    id: string;
    timestamp: number;
    userId: number;
    action: string;
    secretId?: number;
    ipAddress: string;
    metadata?: any;
}