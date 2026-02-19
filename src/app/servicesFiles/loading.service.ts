import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private requestCount = 0;
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Observable that components can subscribe to
  public loading$ = this.loadingSubject.asObservable();

  /**
   * Called by the interceptor when a new HTTP request starts.
   */
  show() {
    this.requestCount++;
    if (this.requestCount === 1) {
      // Emit true only on the first active request
      this.loadingSubject.next(true);
    }
  }

  /**
   * Called by the interceptor when an HTTP request completes.
   */
  hide() {
    // Ensure count doesn't go below zero
    if (this.requestCount > 0) {
      this.requestCount--;
    }

    if (this.requestCount === 0) {
      // Emit false only when all active requests have completed
      this.loadingSubject.next(false);
    }
  }
}
