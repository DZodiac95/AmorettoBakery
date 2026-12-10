import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { StaffSession, StaffUser } from '../models/auth';

const STORAGE_KEY = 'amoretto.staff-session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<StaffSession | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly token = computed(() => this.session()?.token ?? null);

  login(login: string, password: string): Observable<StaffSession> {
    return this.http
      .post<StaffSession>(`${environment.apiUrl}/admin/auth/login`, { login, password })
      .pipe(tap((session) => this.save(session)));
  }

  refreshProfile(): Observable<StaffUser> {
    return this.http.get<StaffUser>(`${environment.apiUrl}/admin/auth/me`).pipe(
      tap((user) => {
        const current = this.session();
        if (current) this.save({ ...current, user });
      }),
    );
  }

  logout(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }

  private save(session: StaffSession): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  private restore(): StaffSession | null {
    try {
      const raw = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as StaffSession;
      return new Date(session.expiresAt) > new Date() ? session : null;
    } catch {
      return null;
    }
  }
}
