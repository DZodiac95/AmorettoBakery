import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { SiteHeader } from './components/site-header/site-header';
import { MyOrders } from './pages/my-orders/my-orders';

const customer = { id: 'c-1', username: 'mai.tran', fullName: 'Mai Tran', email: null, phoneNumber: '0901234567' };
const session = () => ({ token: 'customer-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), consumer: customer });
const detail = (code: string, status: string) => ({
  id: code, orderCode: code, status, paymentStatus: 'Unpaid', recipientName: 'Lan Nguyen', recipientPhone: '0987654321',
  deliveryAddress: '12 Hang Bac', district: 'Hoan Kiem', deliveryDate: '2026-12-15', deliveryTimeSlot: '10:00-12:00',
  note: null, paymentMethod: 'Cash', subtotal: 90000, deliveryFee: 30000, discountAmount: 0, totalAmount: 120000,
  createdAt: '2026-12-12T10:00:00',
  items: [{ id: 'i-' + code, pastryId: 'p-2', pastryName: 'Swan choux', unitPrice: 45000, quantity: 2, lineTotal: 90000, cakeMessage: null }],
});

describe('My orders', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    history.replaceState({}, '');
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const create = () => {
    const fixture = TestBed.createComponent(MyOrders);
    fixture.detectChanges();
    return fixture;
  };

  const lookUp = (fixture: ReturnType<typeof create>, phone: string) => {
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('[formcontrolname="phoneNumber"]') as HTMLInputElement;
    input.value = phone;
    input.dispatchEvent(new Event('input'));
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    return http.expectOne(`${environment.apiUrl}/orders/lookup`);
  };

  it('lets a guest find their orders by phone number and see the status and details', () => {
    const fixture = create();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('.field__error')?.textContent).toContain('valid phone number');

    const req = lookUp(fixture, '0987 654 321');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.body).toEqual({ phoneNumber: '0987 654 321' });
    req.flush([detail('AMR-2', 'Baking'), detail('AMR-1', 'Cancelled')]);
    fixture.detectChanges();

    const cards = el.querySelectorAll('.track__order');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('.track__code')?.textContent).toBe('AMR-2');
    expect(cards[0].querySelector('[aria-current="step"]')?.textContent).toContain('Baking');
    expect(cards[0].querySelectorAll('.steps__step--done').length).toBe(2);
    expect(cards[1].querySelector('.track__cancelled')).not.toBeNull();
    const placed = new Date('2026-12-12T10:00:00Z');
    const hhmm = `${String(placed.getHours()).padStart(2, '0')}:${String(placed.getMinutes()).padStart(2, '0')}`;
    expect(cards[0].querySelector('.track__meta')?.textContent).toContain(hhmm);

    (cards[0].querySelector('.track__toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.track__details')?.textContent).toContain('12 Hang Bac, Hoan Kiem');
  });

  it('tells a guest when no orders match the phone number', () => {
    const fixture = create();
    lookUp(fixture, '0911111111').flush([]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain("couldn't find any orders");
  });

  it("shows a signed-in customer's orders without asking for a phone number", () => {
    sessionStorage.setItem('amoretto.customer-session', JSON.stringify(session()));
    const fixture = create();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[formcontrolname="phoneNumber"]')).toBeNull();
    const list = http.expectOne(`${environment.apiUrl}/orders`);
    expect(list.request.headers.get('Authorization')).toBe('Bearer customer-token');
    const { items, ...summary } = detail('AMR-3', 'Delivering');
    list.flush([summary]);
    fixture.detectChanges();
    expect(el.querySelector('[aria-current="step"]')?.textContent).toContain('On the way');

    (el.querySelector('.track__toggle') as HTMLButtonElement).click();
    const one = http.expectOne(`${environment.apiUrl}/orders/AMR-3`);
    expect(one.request.headers.get('Authorization')).toBe('Bearer customer-token');
    one.flush({ ...summary, items });
    fixture.detectChanges();
    expect(el.querySelector('.track__items')?.textContent).toContain('2 × Swan choux');
  });

  it('opens straight to the order a guest just placed', () => {
    history.replaceState({ phoneNumber: '0987654321', orderCode: 'AMR-2' }, '');
    const fixture = create();
    http.expectOne((r) => r.url === `${environment.apiUrl}/orders/lookup` && r.body.phoneNumber === '0987654321').flush([
      detail('AMR-2', 'Pending'),
      detail('AMR-1', 'Completed'),
    ]);
    fixture.detectChanges();
    const details = (fixture.nativeElement as HTMLElement).querySelectorAll('.track__details');
    expect(details.length).toBe(1);
  });

  it('links to My orders from the header', () => {
    const fixture = TestBed.createComponent(SiteHeader);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a[href="/my-orders"]');
    expect(link?.textContent?.trim()).toBe('My orders');
  });
});
