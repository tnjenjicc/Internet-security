import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedSecretsListComponent } from './shared-secrets-list.component';

describe('SharedSecretsListComponent', () => {
  let component: SharedSecretsListComponent;
  let fixture: ComponentFixture<SharedSecretsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedSecretsListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SharedSecretsListComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
