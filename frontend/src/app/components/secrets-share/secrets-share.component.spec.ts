import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SecretsShareComponent } from './secrets-share.component';

describe('SecretsShareComponent', () => {
  let component: SecretsShareComponent;
  let fixture: ComponentFixture<SecretsShareComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SecretsShareComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SecretsShareComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
