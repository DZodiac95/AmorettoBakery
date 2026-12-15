import { Injectable, signal } from '@angular/core';

export interface CustomCakeStart {
  description: string;
  imageUrl: string;
}

/** Hands a cake the assistant drew over to the Order page, which starts a custom cake request with it. */
@Injectable({ providedIn: 'root' })
export class CustomCakeRequestService {
  readonly pending = signal<CustomCakeStart | null>(null);

  start(request: CustomCakeStart): void {
    this.pending.set(request);
  }

  /** Returns the waiting request once, then forgets it. */
  take(): CustomCakeStart | null {
    const request = this.pending();
    if (request) this.pending.set(null);
    return request;
  }
}
