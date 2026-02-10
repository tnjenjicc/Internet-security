import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class CryptoService {
  private masterKey: CryptoKey | null = null;
  private privateKey: CryptoKey | null = null;

  constructor(){}

  //generate master key from password using PBKDF2
  async generateMasterKey (password:string, salt?: Uint8Array): Promise<{ key: CryptoKey, salt: Uint8Array }> {
    //generated or use provided salt
    const keySalt = salt ? new Uint8Array(salt) : crypto.getRandomValues(new Uint8Array(16));

    //comvert password to key material
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    );

    //derive aes-gcm key
    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: keySalt.buffer,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256},
      true,
      ['encrypt', 'decrypt']
    );

    this.masterKey = key;
    return {key, salt: keySalt};
  }

  //generate rsa key pait 
  async generateKeyPair(): Promise<{publicKey: CryptoKey, privateKey: CryptoKey}> {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength:  2048,
        publicExponent:new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true,
      ['encrypt', 'decrypt']
    );

    this.privateKey = keyPair.privateKey;
    return keyPair;
  }

  //encrypt private key with master key
  async encryptPrivateKey(privateKey: CryptoKey): Promise<string> {
    const exportedKey = await crypto.subtle.exportKey('jwk', privateKey);
    const keyString = JSON.stringify(exportedKey);

    return this.encryptWithMasterKey(keyString);
  }

  async exportPublicKey(publicKey: CryptoKey): Promise<JsonWebKey> {
    return await crypto.subtle.exportKey('jwk', publicKey);
  }

  async hashPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);

    return this.arrayBufferToBase64(new Uint8Array(hashBuffer));
  }


  //encrypt data with aes-gcm (master key)
  async encryptWithMasterKey(data: string): Promise<string> {
    if (!this.masterKey) {
      console.error('Master key is null! Crypto state:', {
        hasMasterKey: !!this.masterKey,
        hasPrivateKey: !!this.privateKey
      });
      throw new Error('Master key not initialized. Please unlock your vault first.');
    }

    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encryptedBuffer = await crypto.subtle.encrypt(
      {name: 'AES-GCM', iv},
      this.masterKey,
      dataBuffer
    );

    const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encryptedBuffer), iv.length);

    return this.arrayBufferToBase64(combined);
  }

  //decrypt dsta with aes-gcm (master key)
  async decryptWithMasterKey(encryptedData: string): Promise<string> {
    if (!this.masterKey) {
      console.error('Master key is null during decryption!');
      throw new Error('Master key not initialized. Please unlock your vault first.');
    }

    const decoder = new TextDecoder();

    const combined = this.base64ToArrayBuffer(encryptedData);
    
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decryptedBuffer = await crypto.subtle.decrypt(
      {name: 'AES-GCM', iv},
      this.masterKey,
      data
    );

    return decoder.decode(decryptedBuffer);
  }


  //3ncrypt data with rsa public key (for sharing)
  async encryptWithPublicKey(data: string, publicKeyJwk: JsonWebKey): Promise<string> {
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      publicKeyJwk,
      {name: 'RSA-OAEP', hash: 'SHA-256'},
      true,
      ['encrypt']
    );

    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);

    const encryptedBuffer = await crypto.subtle.encrypt(
      {name: 'RSA-OAEP'},
      publicKey,
      dataBuffer
    );

    return this.arrayBufferToBase64(new Uint8Array(encryptedBuffer));
  }







  //utillity - ArrayBuffer to Base64
  private arrayBufferToBase64(buffer: Uint8Array): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);

    for(let i=0; i<bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary); 
  }

  //utillity - Base64 to ArrayBuffer
  private base64ToArrayBuffer(Base64: string): Uint8Array {
     const binary = atob(Base64);
     const bytes = new Uint8Array(binary.length);
     
     for(let i=0; i<binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    return bytes;
  }



  async decryptPrivateKey(encryptedPrivateKey: string): Promise<CryptoKey> {
    const decryptedString = await this.decryptWithMasterKey(encryptedPrivateKey);
    const keyJwk = JSON.parse(decryptedString);

    const privateKey = await crypto.subtle.importKey(
      'jwk',
      keyJwk,
      {name: 'RSA-OAEP', hash:'SHA-256'},
      true,
      ['decrypt']
    );
    this.privateKey = privateKey;
    return privateKey;
  }


  //clear keys from memory
  clearKeys(): void {
    this.masterKey = null;
    this.privateKey = null;
  }

  //decrypt data with RSA private key
async decryptWithPrivateKey(encryptedData: string): Promise<string> {
  if (!this.privateKey) {
    throw new Error('Private key not initialized');
  }

  const encryptedBuffer = this.base64ToArrayBuffer(encryptedData).buffer as ArrayBuffer;


  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    this.privateKey,
    encryptedBuffer
  );

  return new TextDecoder().decode(decryptedBuffer);
}



saveSalt(salt: Uint8Array, username: string): void {
  const key = `salt_${username}`;
  localStorage.setItem(key, this.arrayBufferToBase64(salt));
}

loadSalt(username: string): Uint8Array | null {
  const key = `salt_${username}`;
  const saltBase64 = localStorage.getItem(key);
  return saltBase64 ? this.base64ToArrayBuffer(saltBase64) : null;
}

clearSalt(username: string): void {
  const key = `salt_${username}`;
  localStorage.removeItem(key);
}

isCryptoReady(): boolean {
    const isReady = !!this.masterKey && !!this.privateKey;
    
    if (!isReady) {
      console.warn('Crypto not ready:', {
        hasMasterKey: !!this.masterKey,
        hasPrivateKey: !!this.privateKey
      });
    }
    
    return isReady;
  }

  getCryptoStatus(): { hasMasterKey: boolean; hasPrivateKey: boolean } {
    return {
      hasMasterKey: !!this.masterKey,
      hasPrivateKey: !!this.privateKey
    };
  }

}
