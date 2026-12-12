import { Component, inject, input, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { CustomerAuthService } from '../../services/customer-auth.service';
import { ToastService } from '../../services/toast.service';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-signup',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrls: ['../login/login.scss', './signup.scss'],
})
export class Signup {
  readonly returnUrl = input<string>();

  private readonly customers = inject(CustomerAuthService);
  private readonly staff = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.maxLength(100)]],
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z0-9._-]+$/)]],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{9,20}$/)]],
      email: ['', [Validators.email, Validators.maxLength(256)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*[0-9]).*$/)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected show(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    this.customers
      .register({
        fullName: v.fullName.trim(),
        username: v.username.trim(),
        phoneNumber: v.phoneNumber.trim(),
        email: v.email.trim() || null,
        password: v.password,
      })
      .subscribe({
        next: (session) => {
          this.staff.logout();
          this.toast.success(`Welcome to Amoretto, ${session.consumer.fullName}! Your account has been created.`);
          this.router.navigateByUrl(this.safeReturnUrl());
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.error.set(apiErrorMessage(err, 'We could not create your account right now. Please try again in a moment.'));
        },
      });
  }

  protected safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/admin') ? url : '/';
  }
}
