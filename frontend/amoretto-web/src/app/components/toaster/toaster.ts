import { Component, inject } from '@angular/core';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toaster',
  template: `
    <div class="toaster" role="status" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class.toast--error]="toast.kind === 'error'">
          <span class="toast__icon" aria-hidden="true">{{ toast.kind === 'success' ? '✓' : '!' }}</span>
          <span class="toast__message">{{ toast.message }}</span>
          <button type="button" class="toast__close" (click)="toasts.dismiss(toast.id)" aria-label="Dismiss">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toaster {
      position: fixed;
      right: 1.5rem;
      bottom: 1.5rem;
      z-index: 200;
      display: grid;
      gap: 0.75rem;
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 280px;
      max-width: 420px;
      padding: 0.9rem 1rem 0.9rem 1.1rem;
      border-radius: 14px;
      background: var(--forest);
      color: var(--cream);
      box-shadow: 0 14px 34px rgba(26, 45, 21, 0.3);
      font-weight: 600;
      font-size: 0.95rem;
      animation: toast-in 0.3s ease-out;
    }
    .toast--error {
      background: #8a2b1f;
    }
    .toast__icon {
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      flex: none;
      border-radius: 50%;
      background: var(--cream);
      color: var(--forest);
      font-size: 0.85rem;
    }
    .toast__message {
      flex: 1;
    }
    .toast__close {
      background: none;
      border: 0;
      color: inherit;
      font-size: 1.3rem;
      line-height: 1;
      cursor: pointer;
      opacity: 0.7;
    }
    .toast__close:hover {
      opacity: 1;
    }
    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(12px);
      }
    }
  `,
})
export class Toaster {
  protected readonly toasts = inject(ToastService);
}
