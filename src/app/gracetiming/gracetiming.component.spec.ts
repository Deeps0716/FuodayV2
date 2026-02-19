import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GracetimingComponent } from './gracetiming.component';

describe('GracetimingComponent', () => {
  let component: GracetimingComponent;
  let fixture: ComponentFixture<GracetimingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [GracetimingComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GracetimingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
