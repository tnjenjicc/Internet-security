import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SecretsFormComponent } from './secrets-form.component';

describe('SecretsFormComponent', () => {
  let component: SecretsFormComponent;
  let fixture: ComponentFixture<SecretsFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SecretsFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SecretsFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
