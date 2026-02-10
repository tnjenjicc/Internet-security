export interface Secret {
    id: number;
    name: string;
    description: string;
    encryptedData: string;
    decryptedData?: string;
    isShared?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
    lastRotated?: Date;
    needsRotation?: boolean; 
    daysUntilRotation?: number; 
}