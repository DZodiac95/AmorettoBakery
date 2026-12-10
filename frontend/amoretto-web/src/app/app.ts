import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { SiteHeader } from './components/site-header/site-header';
import { Toaster } from './components/toaster/toaster';
import { Visit } from './components/visit/visit';

@Component({
  selector: 'app-root',
  imports: [SiteHeader, RouterOutlet, Visit, Toaster],
  template: `
    <app-site-header />
    <main>
      <router-outlet />
    </main>
    @if (!isAdmin()) {
      <app-visit />
    }
    <app-toaster />
  `,
})
export class App {
  private readonly router = inject(Router);

  protected readonly isAdmin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/admin')),
    ),
    { initialValue: false },
  );
}
