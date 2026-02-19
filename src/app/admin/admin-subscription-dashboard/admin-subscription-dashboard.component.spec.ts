import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminSubscriptionDashboardComponent } from './admin-subscription-dashboard.component';

describe('AdminSubscriptionDashboardComponent', () => {
  let component: AdminSubscriptionDashboardComponent;
  let fixture: ComponentFixture<AdminSubscriptionDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AdminSubscriptionDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminSubscriptionDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
