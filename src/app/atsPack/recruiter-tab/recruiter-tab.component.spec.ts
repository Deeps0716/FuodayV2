import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RecruiterTabComponent } from './recruiter-tab.component';

describe('RecruiterTabComponent', () => {
  let component: RecruiterTabComponent;
  let fixture: ComponentFixture<RecruiterTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RecruiterTabComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RecruiterTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
