export interface SecurityPolicy {
    id: number;
    minPasswordLength: number;
    rotationDays: number;
    sessionDuration: number;
    maxLoginAttempts: number;
    lockoutDuration: number;
    //updatedAt: Date;
}