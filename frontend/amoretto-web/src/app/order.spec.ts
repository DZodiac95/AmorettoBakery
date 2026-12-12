import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { Login } from './pages/login/login';
import { Order } from './pages/order/order';
import { CustomerAuthService } from './services/customer-auth.service';

const customer = { id: 'c-1', username: 'mai.tran', fullName: 'Mai Tran', email: null, phoneNumber: '0901234567' };
const session = () => ({ token: 'customer-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), consumer: customer });
const pastries = [
  { id: 'p-1', name: 'Passion fruit mousse', slug: 'pf', description: null, price: 350000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c', categoryName: 'Cakes' },
  { id: 'p-2', name: 'Swan choux', slug: 'sc', description: null, price: 45000, imageUrl: null, isFeatured: false, isAvailable: true, categoryId: 'c', categoryName: 'Pastries' },
];
const placed = {
  id: 'o-1', orderCode: 'AM-20261214-001', status: 'Pending', paymentStatus: 'Unpaid', recipientName: 'Mai Tran',
  recipientPhone: '0901234567', deliveryAddress: '1 Hang Bac', district: null, deliveryDate: '2026-12-14',
  deliveryTimeSlot: null, note: null, paymentMethod: 'Cash', subtotal: 90000, deliveryFee: 30000, discountAmount: 0,
  totalAmount: 120000, createdAt: '2026-12-12T10:00:00Z',
  items: [{ id: 'i-1', pastryId: 'p-2', pastryName: 'Swan choux', unitPrice: 45000, quantity: 2, lineTotal: 90000, cakeMessage: null }],
};

describe('Online ordering', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const type = (el: HTMLElement, selector: string, value: string) => {
    const input = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
    input.value = value;
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
  };

  const open = (pastry?: string) => {
    const fixture = TestBed.createComponent(Order);
    if (pastry) fixture.componentRef.setInput('pastry', pastry);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/pastries`).flush(pastries);
    fixture.detectChanges();
    return fixture;
  };

  const fillDelivery = (el: HTMLElement) => {
    type(el, '[formcontrolname="pastryId"]', 'p-2');
    type(el, '[formcontrolname="quantity"]', '2');
    type(el, '[formcontrolname="deliveryAddress"]', '1 Hang Bac');
  };

  it('asks a guest whether to create an account, sign in or continue as a guest', () => {
    const fixture = open('p-1');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).toBeNull();
    const links = Array.from(el.querySelectorAll('.order__choices a')) as HTMLAnchorElement[];
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Create an account', 'I already have an account']);
    expect(links[0].getAttribute('href')).toBe('/signup?returnUrl=%2Forder%3Fpastry%3Dp-1');
    expect(links[1].getAttribute('href')).toBe('/login?returnUrl=%2Forder%3Fpastry%3Dp-1');

    (el.querySelector('.order__guest') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((el.querySelector('[formcontrolname="recipientName"]') as HTMLInputElement).value).toBe('');
    expect((el.querySelector('[formcontrolname="recipientPhone"]') as HTMLInputElement).value).toBe('');
    expect((el.querySelector('[formcontrolname="pastryId"]') as HTMLSelectElement).value).toBe('p-1');
  });

  it('places a guest order without an account', () => {
    const fixture = open();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.order__guest') as HTMLButtonElement).click();
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.field__error').length).toBeGreaterThan(0);

    type(el, '[formcontrolname="recipientName"]', 'Lan Nguyen');
    type(el, '[formcontrolname="recipientPhone"]', '0987 654 321');
    fillDelivery(el);
    fixture.detectChanges();
    expect(el.querySelector('.summary__total')?.textContent).toContain('120.000');

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${environment.apiUrl}/orders/guest`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.body).toMatchObject({
      recipientName: 'Lan Nguyen',
      recipientPhone: '0987 654 321',
      deliveryAddress: '1 Hang Bac',
      paymentMethod: 'Cash',
      items: [{ pastryId: 'p-2', quantity: 2, cakeMessage: null }],
    });
    req.flush({ ...placed, recipientName: 'Lan Nguyen' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.querySelector('.order__done')?.textContent).toContain('AM-20261214-001');
  });

  it('fills in a signed-in customer and places the order on their account', () => {
    sessionStorage.setItem('amoretto.customer-session', JSON.stringify(session()));
    const fixture = open();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.order__choices')).toBeNull();
    expect((el.querySelector('[formcontrolname="recipientName"]') as HTMLInputElement).value).toBe('Mai Tran');
    expect((el.querySelector('[formcontrolname="recipientPhone"]') as HTMLInputElement).value).toBe('0901234567');
    expect(el.querySelector('.order__lead')?.textContent).toContain('Signed in as Mai Tran');

    fillDelivery(el);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${environment.apiUrl}/orders`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer customer-token');
    expect(req.request.body.recipientName).toBe('Mai Tran');
    req.flush(placed, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.querySelector('.order__done')?.textContent).toContain('Your order is in');
  });

  it('explains when too many guest orders were placed', () => {
    const fixture = open();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.order__guest') as HTMLButtonElement).click();
    fixture.detectChanges();
    type(el, '[formcontrolname="recipientName"]', 'Lan Nguyen');
    type(el, '[formcontrolname="recipientPhone"]', '0987654321');
    fillDelivery(el);
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectOne(`${environment.apiUrl}/orders/guest`).flush(null, { status: 429, statusText: 'Too Many Requests' });
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Too many orders');
  });

  it('brings a customer back to the order page after signing in', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.componentRef.setInput('returnUrl', '/order?pastry=p-1');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    type(el, '[formcontrolname="login"]', 'mai.tran');
    type(el, '[formcontrolname="password"]', 'cake1234');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectOne(`${environment.apiUrl}/admin/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(session());
    expect(TestBed.inject(CustomerAuthService).isLoggedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/order?pastry=p-1');
  });
});
