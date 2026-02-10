export interface User {
    id: number;
    username: string;
    publicKey: JsonWebKey;
    encriptedPrivateKey: string;
    role: 'admin' | 'team_lead' | 'developer';
    isFrozen: boolean;
    createdAt: Date;
}