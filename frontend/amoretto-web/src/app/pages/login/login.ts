import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { apiErrorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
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
    this.auth.login(login, password).subscribe({
      next: () => this.router.navigateByUrl(this.safeReturnUrl()),
      error: (err: { status?: number }) => {
        this.submitting.set(false);
        this.error.set(
          err?.status === 401
            ? 'Wrong username or password. Please try again.'
            : apiErrorMessage(err, 'We could not sign you in right now. Please try again in a moment.'),
        );
      },
    });
  }

  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/admin') ? url : '/admin/orders';
  }
}
