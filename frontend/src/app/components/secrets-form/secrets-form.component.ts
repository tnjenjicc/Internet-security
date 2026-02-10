import { Component, EventEmitter, Input, Output, OnInit} from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SecretsService } from '../../services/secrets.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule  } from '@angular/forms';
import { Secret } from '../../models/secret';

@Component({
  selector: 'app-secrets-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './secrets-form.component.html',
  styleUrl: './secrets-form.component.scss',
})
export class SecretsFormComponent implements OnInit  {
  @Input() secret: Secret | null = null;
  @Output() close = new EventEmitter<void>();

  secretForm: FormGroup;
  loading = false;
  error = '';
  isEditMode = false;
  

  constructor(private formBuilder: FormBuilder, private secretsService: SecretsService) {
    this.secretForm = this.formBuilder.group({
      name: ['', Validators.required],
      description: [''],
      secretData: ['', Validators.required]
    })
  }

  ngOnInit(): void {
    
    if (this.secret) {
      this.isEditMode = true;
      this.loadSecretData();
    }
  }

  async loadSecretData(): Promise<void> {
    if (!this.secret) return;

    try {
      this.loading = true;
      
      //dohvati dekriptovanu tajnu
      const fullSecret = await this.secretsService.getSecretById(this.secret.id);
      
      //popuni formu
      this.secretForm.patchValue({
        name: fullSecret.name,
        description: fullSecret.description,
        secretData: fullSecret.decryptedData
      });

    } catch (error: any) {
      this.error = 'Failed to load secret data';
      console.error(error);
    } finally {
      this.loading = false;
    }
  }

  onSubmit(): void {

    if(this.secretForm.invalid) {
      return;
    }

    this.loading = true;
    this.error = '';

    const { name, description, secretData } = this.secretForm.value;

    //update ili create
    const operation$ = this.isEditMode && this.secret
      ? this.secretsService.updateSecret(this.secret.id, name, description, secretData)
      : this.secretsService.createSecret(name, description, secretData);

    operation$.subscribe({
      next: () => {
        console.log('Secret saved successfully');
        this.loading = false;
        this.close.emit();
      },
      error: (error) => {
        console.error('Save error:', error);
        this.error = error.error?.error || `Failed to ${this.isEditMode ? 'update' : 'create'} secret`;
        this.loading = false;
      }
    });
  }

  onCancel(): void {
    this.close.emit();
  }
}
