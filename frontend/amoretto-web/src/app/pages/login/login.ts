import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, throwError } from 'rxjs';
import { apiErrorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { CustomerAuthService } from '../../services/customer-auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly customers = inject(CustomerAuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    login: ['', Validators.required],
    password: ['', Validators.required],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const { login, password } = this.form.getRawValue();
    this.auth
      .login(login, password)
      .pipe(
        map(() => 'staff' as const),
        catchError((err: unknown) =>
          err instanceof HttpErrorResponse && err.status === 401
            ? this.customers.login(login, password).pipe(map(() => 'customer' as const))
            : throwError(() => err),
        ),
      )
      .subscribe({
        next: (kind) => {
          if (kind === 'staff') {
            this.customers.logout();
            this.router.navigateByUrl(this.safeReturnUrl());
          } else {
            this.auth.logout();
            this.toast.success(`Welcome back, ${this.customers.customer()?.fullName ?? 'friend'}!`);
            this.router.navigateByUrl(this.customerReturnUrl());
          }
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.error.set(
            err instanceof HttpErrorResponse && err.status === 401
              ? 'Wrong username or password. Please try again.'
              : apiErrorMessage(err, 'We could not sign you in right now. Please try again in a moment.'),
          );
        },
      });
  }

  protected customerReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/admin') ? url : '/';
  }

  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/admin') ? url : '/admin/orders';
  }
}
