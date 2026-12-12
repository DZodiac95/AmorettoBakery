import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { CustomerAuthService } from '../../services/customer-auth.service';

interface NavLink {
  label: string;
  route: string | null;
  fragment?: string;
}

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
})
export class SiteHeader {
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly auth = inject(AuthService);
  protected readonly customers = inject(CustomerAuthService);

  protected readonly solidRoute = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => /^\/(login|signup|order|my-orders|admin)/.test(this.router.url)),
    ),
    { initialValue: false },
  );

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly accountOpen = signal(false);

  protected readonly links: NavLink[] = [
    { label: 'Menu', route: '/', fragment: 'menu' },
    { label: 'Our story', route: '/our-story' },
    { label: 'Contact', route: null, fragment: 'visit' },
  ];

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 24);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const account = (this.host.nativeElement as HTMLElement).querySelector('.header__account');
    if (this.accountOpen() && account && !account.contains(event.target as Node)) {
      this.accountOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.accountOpen.set(false);
  }

  toggleAccount(): void {
    this.accountOpen.update((open) => !open);
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
    this.accountOpen.set(false);
  }

  logout(): void {
    this.closeMenu();
    this.auth.logout();
    this.customers.logout();
    this.router.navigateByUrl('/');
  }
}
