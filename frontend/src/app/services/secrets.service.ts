import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { CryptoService } from './crypto.service';
import { Observable, throwError, from } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { Secret } from '../models/secret';
import { SharedSecret } from '../models/sharedSecret';

@Injectable({
  providedIn: 'root',
})
export class SecretsService {
  private apiUrl = environment.apiUrl;
  
  constructor(
    private http: HttpClient, 
    private cryptoService: CryptoService
  ) {}




  createSecret(name: string, description: string, secretData: string): Observable<any> {
    //console.log('CREATE SECRET SERVICE START');
    
    if (!this.cryptoService.isCryptoReady()) {
      throw new Error('Encryption keys not ready. Please unlock your vault first.');
    }

    return from(this.cryptoService.encryptWithMasterKey(secretData)).pipe(
      switchMap(encryptedData => {
        console.log('Data encrypted successfully');
        return this.http.post(`${this.apiUrl}/secrets`, {
          name,
          description,
          encryptedData
        });
      }),
      catchError(error => {
        console.error('Create secret failed:', error);
        return throwError(() => error);
      })
    );
  }

  getSecrets(): Observable<Secret[]> {
    return this.http.get<{ secrets: Secret[] }>(`${this.apiUrl}/secrets`).pipe(
      map(response => response.secrets),
      catchError(error => {
        console.error('Get secretd failed:', error);
        return throwError(() => error);
      })
    );
  }

  async getSecretById(id: number): Promise<Secret> {
    console.log('Getting secret by ID:', id);

    if (!this.cryptoService.isCryptoReady()) {
      throw new Error('Encryption keys not ready. Please unlock your vault first.');
    }

    try {
      const response: any = await this.http.get(`${this.apiUrl}/secrets/${id}`).toPromise();
      
      if (response.secret.encryptedData) {
        try {
          if (response.secret.isShared) {
            console.log('Decrypting shared secret with private key');
            response.secret.decryptedData = await this.cryptoService.decryptWithPrivateKey(
              response.secret.encryptedData
            );
          } else {
            console.log('Decrypting own secret with master key');
            response.secret.decryptedData = await this.cryptoService.decryptWithMasterKey(
              response.secret.encryptedData
            );
          }
          console.log('Secret decrypted successfully');
        } catch (error) {
          console.error('Decryption failed:', error);
           // send failed decryption on backend
          this.reportFailedDecryption(id).subscribe({
            next: () => console.log('Failed decryption reported'),
            error: (err) => console.error('Failed to report decryption error:', err)
          });

          throw new Error('Failed to decrypt secret. Your session may have expired.');
        }
      }
      
      return response.secret;
    } catch (error) {
      console.error('Get secret by ID failed:', error);
      throw error;
    }
  }





  private reportFailedDecryption(secretId: number): Observable<any> {
  return this.http.post(`${this.apiUrl}/secrets/${secretId}/failed-decryption`, {}).pipe(
    catchError(error => {
      console.error('Report failed decryption erroe:', error);
      return throwError(() => error);
    })
  );
}



  deleteSecret(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/secrets/${id}`).pipe(
      catchError(error => {
        console.error('Delete secret failed:', error);
        return throwError(() => error);
      })
    );
  }

  updateSecret(secretId: number, name: string, description: string, secretData: string): Observable<any> {
  //console.log('UPDATE SECRET SERVICE START');
  
  if (!this.cryptoService.isCryptoReady()) {
    throw new Error('Encryption keys not ready. Please unlock your vault first.');
  }

  return from(this.cryptoService.encryptWithMasterKey(secretData)).pipe(
      switchMap(encryptedData => {
        console.log('Data encrypted successfully');
        return this.http.put(`${this.apiUrl}/secrets/${secretId}`, {
          name,
          description,
          encryptedData
        });
      }),
      catchError(error => {
        console.error('Update secret failed:', error);
        return throwError(() => error);
      })
    );
}


  async shareSecret(secretId: number, recipientId: number, recipientPublicKey: JsonWebKey): Promise<any> {
    /*console.log('Starting shareSecret process...', {
      secretId,
      recipientId,
      cryptoStatus: this.cryptoService.getCryptoStatus()
    });*/

    if (!this.cryptoService.isCryptoReady()) {
      throw new Error('Encryption keys not ready. Please unlock your vault first.');
    }

    try {
      //console.log('Fetching secret...');
      const secret = await this.getSecretById(secretId);
      
      if (!secret.decryptedData) {
        throw new Error('Secret data could not be decrypted');
      }

      console.log('Secret fetched and decrypted');
      console.log('Re-encrypting with recipient public key...');

      //Reencrypt with recipient's public key
      const encryptedForRecipient = await this.cryptoService.encryptWithPublicKey(
        secret.decryptedData,
        recipientPublicKey
      );

      console.log('Secret re-encrypted for recipient');
      console.log('Sending share request to server...');

      const result = await this.http.post(`${this.apiUrl}/secrets/${secretId}/share`, {
        recipientId,
        encryptedData: encryptedForRecipient
      }).toPromise();

      console.log('Secret shared successfully');
      return result;

    } catch (error: any) {
        console.error('Share secret failed:', error);
      

  
        if (error.message?.includes('Master key not initialized')) {
          throw new Error('Your session has expired. Please log in again.');
        }
      
        throw error;
    }
  }

  getSharedSecrets(): Observable<SharedSecret[]> {
    return this.http.get<{ sharedSecrets: SharedSecret[] }>(`${this.apiUrl}/secrets/shared`).pipe(
      map(response => response.sharedSecrets),
      catchError(error => {
        console.error('Get shared secrets failed:', error);
        return throwError(() => error);
      })
    );
  }
}




