import { TestBed } from '@angular/core/testing';

import { GracetimingService } from './gracetiming.service';

describe('GracetimingService', () => {
  let service: GracetimingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GracetimingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
