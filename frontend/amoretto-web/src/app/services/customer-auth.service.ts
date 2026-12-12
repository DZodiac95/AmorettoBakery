import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { CustomerSession, NewCustomer } from '../models/auth';

const STORAGE_KEY = 'amoretto.customer-session';

@Injectable({ providedIn: 'root' })
export class CustomerAuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<CustomerSession | null>(this.restore());

  readonly customer = computed(() => this.session()?.consumer ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly token = computed(() => this.session()?.token ?? null);

  register(customer: NewCustomer): Observable<CustomerSession> {
    return this.http
      .post<CustomerSession>(`${environment.apiUrl}/auth/register`, customer)
      .pipe(tap((session) => this.save(session)));
  }

  login(login: string, password: string): Observable<CustomerSession> {
    return this.http
      .post<CustomerSession>(`${environment.apiUrl}/auth/login`, { login, password })
      .pipe(tap((session) => this.save(session)));
  }

  logout(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }

  private save(session: CustomerSession): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  private restore(): CustomerSession | null {
    try {
      const raw = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as CustomerSession;
      return new Date(session.expiresAt) > new Date() ? session : null;
    } catch {
      return null;
    }
  }
}
