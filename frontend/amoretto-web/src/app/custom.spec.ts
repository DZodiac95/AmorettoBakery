import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { OrderForm } from './components/order-form/order-form';
import { MyOrders } from './pages/my-orders/my-orders';
import { Order } from './pages/order/order';
import { CustomCakeRequestService } from './services/custom-cake-request.service';

const customer = { id: 'c-1', username: 'mai.tran', fullName: 'Mai Tran', email: null, phoneNumber: '0901234567' };
const session = () => ({ token: 'customer-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), consumer: customer });
const inDays = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const customOrder = (overrides: Record<string, unknown> = {}) => ({
  id: 'o-9', orderCode: 'AMR-261213-CAKE', status: 'Pending', paymentStatus: 'Unpaid', recipientName: 'Thu Ha',
  recipientPhone: '0912000111', deliveryAddress: '3 Hang Gai', district: null, deliveryDate: inDays(3),
  deliveryTimeSlot: null, note: null, paymentMethod: 'Cash', subtotal: 0, deliveryFee: 30000, discountAmount: 0,
  totalAmount: 30000, createdAt: '2026-12-13T10:00:00', items: [], isCustom: true,
  customRequest: 'Two-tier matcha cake for 20 people', customDesign: null, customImageUrl: null, customPrice: null,
  customRequestImageUrl: null,
  ...overrides,
});

describe('Custom cakes', () => {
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

  const type = (el: HTMLElement, selector: string, value: string) => {
    const input = el.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    input.value = value;
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
  };

  const openOrderPage = (signedIn: boolean) => {
    if (signedIn) sessionStorage.setItem('amoretto.customer-session', JSON.stringify(session()));
    const fixture = TestBed.createComponent(Order);
    fixture.componentRef.setInput('type', 'custom');
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/pastries`).flush([]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    if (!signedIn) {
      (el.querySelector('.order__guest') as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    return { fixture, el };
  };

  it('lets a guest send a custom cake request with a description instead of menu items', () => {
    const { fixture, el } = openOrderPage(false);
    expect(el.querySelector('.order__kind.is-active')?.textContent).toContain('Custom cake');
    expect(el.querySelector('[formcontrolname="pastryId"]')).toBeNull();
    expect(el.querySelector('.summary')?.textContent).toContain('Price to be confirmed');

    type(el, '[formcontrolname="recipientName"]', 'Thu Ha');
    type(el, '[formcontrolname="recipientPhone"]', '0912 000 111');
    type(el, '[formcontrolname="deliveryAddress"]', '3 Hang Gai');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[formcontrolname="description"] + .field__error, .field__error')?.textContent).toContain(
      'Tell us about the cake',
    );

    type(el, '[formcontrolname="description"]', '  Two-tier matcha cake for 20 people  ');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${environment.apiUrl}/orders/custom/guest`);
    expect(req.request.body.description).toBe('Two-tier matcha cake for 20 people');
    expect(req.request.body.items).toBeUndefined();
    expect(req.request.body.deliveryDate >= inDays(2)).toBe(true);
    req.flush(customOrder(), { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.querySelector('.order__done h1')?.textContent).toContain('Your cake request is in');
    expect(el.querySelector('.order__done-request')?.textContent).toContain('matcha');
  });

  it('uploads an optional photo of the cake, then sends it with the request', () => {
    const { fixture, el } = openOrderPage(false);
    const choose = (file: File) => {
      const input = el.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    expect(el.querySelector('.upload')?.textContent).toContain('Choose a photo');

    choose(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(el.querySelector('.field__error')?.textContent).toContain('JPG, PNG or WebP');
    choose(new File([new Uint8Array(6 * 1024 * 1024)], 'huge.jpg', { type: 'image/jpeg' }));
    expect(el.querySelector('.field__error')?.textContent).toContain('under 5 MB');

    choose(new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'idea.jpg', { type: 'image/jpeg' }));
    expect(el.querySelector('.field__error')).toBeNull();
    expect(el.querySelector('.custom-photo img')?.getAttribute('src')).toMatch(/^blob:/);

    type(el, '[formcontrolname="recipientName"]', 'Thu Ha');
    type(el, '[formcontrolname="recipientPhone"]', '0912000111');
    type(el, '[formcontrolname="deliveryAddress"]', '3 Hang Gai');
    type(el, '[formcontrolname="description"]', 'A cake like this photo, but pink');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));

    const upload = http.expectOne(`${environment.apiUrl}/orders/custom/images`);
    expect(upload.request.method).toBe('POST');
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(File);
    const photoUrl = 'http://api.test/uploads/custom-requests/0123456789abcdef0123456789abcdef.jpg';
    upload.flush({ url: photoUrl }, { status: 201, statusText: 'Created' });

    const req = http.expectOne(`${environment.apiUrl}/orders/custom/guest`);
    expect(req.request.body.requestImageUrl).toBe(photoUrl);
    req.flush(customOrder({ customRequestImageUrl: photoUrl }), { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    expect(el.querySelector('.order__done-photo')?.getAttribute('src')).toBe(photoUrl);
  });

  it('sends no photo when the customer removes the one they chose', () => {
    const { fixture, el } = openOrderPage(false);
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [new File([new Uint8Array([0x89, 0x50])], 'a.png', { type: 'image/png' })],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (el.querySelector('.upload__remove') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.custom-photo')).toBeNull();

    type(el, '[formcontrolname="recipientName"]', 'Thu Ha');
    type(el, '[formcontrolname="recipientPhone"]', '0912000111');
    type(el, '[formcontrolname="deliveryAddress"]', '3 Hang Gai');
    type(el, '[formcontrolname="description"]', 'Lemon cake');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectNone(`${environment.apiUrl}/orders/custom/images`);
    const req = http.expectOne(`${environment.apiUrl}/orders/custom/guest`);
    expect(req.request.body.requestImageUrl).toBeNull();
    req.flush(customOrder(), { status: 201, statusText: 'Created' });
  });

  it("sends a signed-in customer's custom request on their account", () => {
    const { el } = openOrderPage(true);
    expect((el.querySelector('[formcontrolname="recipientName"]') as HTMLInputElement).value).toBe('Mai Tran');
    type(el, '[formcontrolname="deliveryAddress"]', '5 Ly Thai To');
    type(el, '[formcontrolname="description"]', 'Chocolate cake shaped like a cat');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${environment.apiUrl}/orders/custom`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer customer-token');
    req.flush(customOrder({ customRequest: 'Chocolate cake shaped like a cat' }), { status: 201, statusText: 'Created' });
  });

  it('lets staff set the design and price, and asks for a price before confirming', () => {
    const fixture = TestBed.createComponent(OrderForm);
    fixture.componentRef.setInput('orderId', 'o-9');
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/pastries`).flush([]);
    http.expectOne(`${environment.apiUrl}/admin/orders/o-9`).flush(
      customOrder({ customRequestImageUrl: 'http://api.test/uploads/custom-requests/b.jpg' }),
    );
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.custom-request')?.textContent).toContain('Two-tier matcha cake');
    expect(el.querySelector('.custom-request__photo img')?.getAttribute('src')).toContain('custom-requests/b.jpg');
    expect(el.querySelector('[formcontrolname="pastryId"]')).toBeNull();

    const status = el.querySelector('select[aria-label="Order status"]') as HTMLSelectElement;
    status.value = 'Confirmed';
    status.dispatchEvent(new Event('change'));
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('.save-error')?.textContent).toContain('Set the price');

    type(el, '[formcontrolname="customDesign"]', 'Matcha sponge, white chocolate peonies');
    type(el, '[formcontrolname="customPrice"]', '950000');
    fixture.detectChanges();
    expect(el.querySelector('.summary__total')?.textContent).toContain('980.000');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${environment.apiUrl}/admin/orders/o-9`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({
      status: 'Confirmed',
      items: [],
      customDesign: 'Matcha sponge, white chocolate peonies',
      customPrice: 950000,
      customImageUrl: null,
    });
    req.flush(customOrder({ status: 'Confirmed', customPrice: 950000 }));
  });

  it('shows the request while waiting for a price, then the design and price', () => {
    sessionStorage.setItem('amoretto.customer-session', JSON.stringify(session()));
    const fixture = TestBed.createComponent(MyOrders);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const { items, customRequest, customDesign, customImageUrl, customRequestImageUrl, ...summary } = customOrder();
    http.expectOne(`${environment.apiUrl}/orders`).flush([summary]);
    fixture.detectChanges();
    expect(el.querySelector('.track__custom')?.textContent).toContain('Custom cake');
    expect(el.querySelector('.track__total')?.textContent).toContain('Price to be confirmed');
    expect(el.querySelector('.track__status')?.textContent).toContain('designing your cake');

    (el.querySelector('.track__toggle') as HTMLButtonElement).click();
    http.expectOne(`${environment.apiUrl}/orders/AMR-261213-CAKE`).flush(
      customOrder({
        customDesign: 'White chocolate peonies',
        customImageUrl: 'http://api.test/uploads/custom-cakes/a.jpg',
        customPrice: 950000,
        customRequestImageUrl: 'http://api.test/uploads/custom-requests/c.jpg',
      }),
    );
    fixture.detectChanges();
    const details = el.querySelector('.track__details') as HTMLElement;
    expect(details.textContent).toContain('Two-tier matcha cake');
    expect(details.querySelector('.track__request-photo')?.getAttribute('src')).toContain('custom-requests/c.jpg');
    expect(details.textContent).toContain('White chocolate peonies');
    expect(details.querySelector('.track__design img')?.getAttribute('src')).toContain('custom-cakes/a.jpg');
    expect(details.textContent).toContain('950.000');
  });
  it('starts a custom cake request with a picture the assistant drew, without uploading it again', () => {
    const imageUrl = 'http://localhost:5080/uploads/custom-requests/0123456789abcdef0123456789abcdef.jpg';
    TestBed.inject(CustomCakeRequestService).start({ description: 'Pink two-tier cake with roses', imageUrl });
    const { fixture, el } = openOrderPage(false);
    expect((el.querySelector('[formcontrolname="description"]') as HTMLTextAreaElement).value).toBe('Pink two-tier cake with roses');
    expect((el.querySelector('.custom-photo img') as HTMLImageElement).src).toBe(imageUrl);

    type(el, '[formcontrolname="recipientName"]', 'Thu Ha');
    type(el, '[formcontrolname="recipientPhone"]', '0912000111');
    type(el, '[formcontrolname="deliveryAddress"]', '3 Hang Gai');
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectNone(`${environment.apiUrl}/orders/custom/images`);
    const req = http.expectOne(`${environment.apiUrl}/orders/custom/guest`);
    expect(req.request.body.requestImageUrl).toBe(imageUrl);
    req.flush(customOrder({ customRequestImageUrl: imageUrl }));
    fixture.detectChanges();
    expect(TestBed.inject(CustomCakeRequestService).pending()).toBeNull();
  });
});
