import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { App } from './app';
import { routes } from './app.routes';
import { Home } from './pages/home/home';
import { OurStory } from './pages/our-story/our-story';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('home page loads the menu from the API', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.menu__skeleton').length).toBe(3);

    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/categories`).flush([
      { id: 'c1', name: 'Cakes', slug: 'cakes' },
      { id: 'c2', name: 'Mousse', slug: 'mousse' },
    ]);
    http.expectOne(`${environment.apiUrl}/pastries`).flush([
      { id: 'p1', name: 'Lemon Mint Cake', slug: 'lemon-mint-cake', description: null, price: 390000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' },
      { id: 'p2', name: 'Classic Tiramisu', slug: 'classic-tiramisu', description: null, price: 85000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c2', categoryName: 'Mousse' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelectorAll('app-pastry-card').length).toBe(2);
    expect(el.querySelectorAll('.menu__filters button').length).toBe(3);
  });

  it('home page offers a retry when the menu cannot load', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/pastries`).flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.menu__empty')?.textContent).toContain("couldn't load the menu");
    (el.querySelector('.menu__empty button') as HTMLButtonElement).click();
    expect(http.match(`${environment.apiUrl}/pastries`).length).toBe(1);
  });

  it('our story page shows the greeting and the photo', async () => {
    const fixture = TestBed.createComponent(OurStory);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.story__greeting')?.textContent).toContain("Hi everyone, I'm Minh");
    expect(el.querySelector('.story__media img')?.getAttribute('src')).toBe('images/story/minh.jpg');
  });
});
