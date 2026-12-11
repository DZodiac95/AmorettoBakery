import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { App } from './app';
import { routes } from './app.routes';
import { AdminOrders } from './pages/admin-orders/admin-orders';
import { AdminPastries } from './pages/admin-pastries/admin-pastries';
import { AuthService } from './services/auth.service';
import { ToastService } from './services/toast.service';

const staffUser = {
  id: 'u-1',
  username: 'test.staff',
  fullName: 'Test Staff',
  email: null,
  roles: ['Staff'],
  permissions: ['orders.view', 'orders.create', 'orders.update', 'orders.delete', 'pastries.view', 'pastries.create', 'pastries.update', 'pastries.delete'],
};

const orders = [
  { id: 'o1', orderCode: 'AMR-000001', status: 'Pending', recipientName: 'Nguyen Van An', recipientPhone: '0900000001', deliveryDate: '2026-12-11', deliveryTimeSlot: '14:00-16:00', totalAmount: 740000, paymentMethod: 'BankTransfer', paymentStatus: 'Unpaid', createdAt: '2026-12-10T08:00:00Z' },
  { id: 'o2', orderCode: 'AMR-000002', status: 'Confirmed', recipientName: 'Tran Thi Lan', recipientPhone: '0912345678', deliveryDate: '2026-12-12', deliveryTimeSlot: '10:00-12:00', totalAmount: 510000, paymentMethod: 'Cash', paymentStatus: 'Unpaid', createdAt: '2026-12-09T08:00:00Z' },
];

describe('Admin', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  it('never calls a real API in unit tests', () => {
    expect(environment.apiUrl).toContain('api.test');
  });

  it('header shows a Log in button that links to the login page', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const login = (fixture.nativeElement as HTMLElement).querySelector('a.header__login');
    expect(login?.textContent?.trim()).toBe('Log in');
    expect(login?.getAttribute('href')).toBe('/login');
  });

  it('signs in through the API and keeps the profile it returns', async () => {
    const auth = TestBed.inject(AuthService);

    const failed = firstValueFrom(auth.login('test.staff', 'wrong'));
    http.expectOne(`${environment.apiUrl}/admin/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(failed).rejects.toMatchObject({ status: 401 });
    expect(auth.isLoggedIn()).toBe(false);

    const ok = firstValueFrom(auth.login('test.staff', 'right'));
    const req = http.expectOne(`${environment.apiUrl}/admin/auth/login`);
    expect(req.request.body).toEqual({ login: 'test.staff', password: 'right' });
    req.flush({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user: staffUser });
    await ok;
    expect(auth.user()?.fullName).toBe('Test Staff');

    const refreshed = firstValueFrom(auth.refreshProfile());
    http.expectOne(`${environment.apiUrl}/admin/auth/me`).flush({ ...staffUser, fullName: 'Renamed Staff' });
    await refreshed;
    expect(auth.user()?.fullName).toBe('Renamed Staff');
  });

  async function signIn(): Promise<void> {
    const done = firstValueFrom(TestBed.inject(AuthService).login('test.staff', 'right'));
    http
      .expectOne(`${environment.apiUrl}/admin/auth/login`)
      .flush({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user: staffUser });
    await done;
  }

  it('hides the New order button for staff without orders.create', async () => {
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/admin/orders?pageSize=100`).flush({ items: orders, total: 2, page: 1, pageSize: 100 });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.admin__header .btn')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('input[type="checkbox"], .row-delete')).toBeNull();
  });

  it('lists all pastries and adds a new one with a success toast', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminPastries);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/pastries?includeUnavailable=true`).flush([
      { id: 'p1', name: 'Lemon Mint Cake', slug: 'lemon-mint-cake', description: null, price: 390000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' },
      { id: 'p2', name: 'Old Tart', slug: 'old-tart', description: null, price: 50000, imageUrl: null, isFeatured: false, isAvailable: false, categoryId: 'c1', categoryName: 'Cakes' },
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tbody tr').length).toBe(2);
    expect(el.textContent).toContain('Not available');

    (el.querySelector('.admin__header .btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/categories`).flush([{ id: 'c1', name: 'Cakes', slug: 'cakes' }]);
    fixture.detectChanges();

    const set = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
    };
    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectNone(`${environment.apiUrl}/pastries`);
    expect(el.querySelectorAll('.field__error').length).toBeGreaterThan(0);

    set('[formcontrolname="name"]', 'Salted Caramel Cake');
    set('[formcontrolname="categoryId"]', 'c1');
    set('[formcontrolname="price"]', '420000');
    fixture.detectChanges();
    expect(el.querySelector('.preview__body strong')?.textContent).toContain('Salted Caramel Cake');

    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();
    const create = http.expectOne(`${environment.apiUrl}/pastries`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({
      name: 'Salted Caramel Cake',
      categoryId: 'c1',
      price: 420000,
      description: null,
      imageUrl: null,
      isFeatured: false,
      isAvailable: true,
    });
    create.flush({ id: 'p3', name: 'Salted Caramel Cake', slug: 'salted-caramel-cake', description: null, price: 420000, imageUrl: null, isFeatured: false, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' });
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(el.querySelector('tbody tr')?.textContent).toContain('Salted Caramel Cake');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain('Pastry has been created successfully');
  });

  it('uploads the chosen photo before saving a new pastry', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminPastries);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/pastries?includeUnavailable=true`).flush([]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.admin__header .btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/categories`).flush([{ id: 'c1', name: 'Cakes', slug: 'cakes' }]);
    fixture.detectChanges();

    const choose = (file: File) => {
      const input = el.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    choose(new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('JPG, PNG or WebP');
    choose(new File([new Uint8Array(6 * 1024 * 1024)], 'huge.jpg', { type: 'image/jpeg' }));
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('under 5 MB');

    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'caramel.jpg', { type: 'image/jpeg' });
    choose(photo);
    expect(el.querySelector('.upload__name')?.textContent).toContain('caramel.jpg');
    expect(el.querySelector('.preview > img')?.getAttribute('src')).toMatch(/^blob:/);

    const set = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
    };
    set('[formcontrolname="name"]', 'Salted Caramel Cake');
    set('[formcontrolname="categoryId"]', 'c1');
    set('[formcontrolname="price"]', '420000');
    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const upload = http.expectOne(`${environment.apiUrl}/pastries/images`);
    expect(upload.request.body instanceof FormData).toBe(true);
    expect((upload.request.body as FormData).get('file')).toBe(photo);
    expect(el.querySelector('.modal__footer button[type="submit"]')?.textContent).toContain('Uploading photo');
    http.expectNone(`${environment.apiUrl}/pastries`);
    upload.flush({ url: 'http://api.test/uploads/pastries/abc.jpg' });

    const create = http.expectOne(`${environment.apiUrl}/pastries`);
    expect(create.request.body.imageUrl).toBe('http://api.test/uploads/pastries/abc.jpg');
    create.flush({ id: 'p3', name: 'Salted Caramel Cake', slug: 'salted-caramel-cake', description: null, price: 420000, imageUrl: 'http://api.test/uploads/pastries/abc.jpg', isFeatured: false, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' });
    fixture.detectChanges();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('tbody tr img')?.getAttribute('src')).toBe('http://api.test/uploads/pastries/abc.jpg');
  });

  it('deletes one pastry from its row and several from the selection', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminPastries);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    const pastry = (id: string, name: string) => ({ id, name, slug: id, description: null, price: 100000, imageUrl: null, isFeatured: false, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' });
    http.expectOne(`${environment.apiUrl}/pastries?includeUnavailable=true`).flush([pastry('p1', 'Apple Tart'), pastry('p2', 'Berry Cake'), pastry('p3', 'Choux'), pastry('p4', 'Donut')]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toasts = () => TestBed.inject(ToastService).toasts().map((t) => t.message);

    (el.querySelector('tbody tr .row-delete') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alertdialog"]')?.textContent).toContain('Apple Tart');
    (el.querySelector('[role="alertdialog"] .btn--ghost') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alertdialog"]')).toBeNull();
    http.expectNone((r) => r.method === 'DELETE');

    (el.querySelector('tbody tr .row-delete') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelector('[role="alertdialog"] .btn--danger') as HTMLButtonElement).click();
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/pastries/p1` }).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(toasts()).toContain('Pastry has been deleted');

    const selectAll = el.querySelector('thead input[type="checkbox"]') as HTMLInputElement;
    selectAll.click();
    fixture.detectChanges();
    expect(el.querySelector('.selection-bar')?.textContent).toContain('3 selected');
    (el.querySelectorAll('tbody input[type="checkbox"]')[2] as HTMLInputElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.selection-bar')?.textContent).toContain('2 selected');
    expect(selectAll.indeterminate).toBe(true);

    (el.querySelector('.selection-bar .btn--danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alertdialog"] h2')?.textContent).toContain('Delete 2 pastries?');
    (el.querySelector('[role="alertdialog"] .btn--danger') as HTMLButtonElement).click();
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/pastries/p2` }).flush(
      { title: 'Request not allowed', detail: "This pastry is in past orders, so it can't be deleted. Mark it as unavailable instead." },
      { status: 400, statusText: 'Bad Request' },
    );
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/pastries/p3` }).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect([...el.querySelectorAll('tbody tr')].map((r) => r.querySelector('.pastry__name')?.textContent)).toEqual(['Berry Cake', 'Donut']);
    expect(toasts()).toContain('Berry Cake: This pastry is in past orders, so it can\'t be deleted. Mark it as unavailable instead.');
    expect(el.querySelector('.selection-bar')?.textContent).toContain('1 selected');
  });

  it('deletes selected orders after confirming', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/admin/orders?pageSize=100`).flush({ items: orders, total: 2, page: 1, pageSize: 100 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('thead input[type="checkbox"]') as HTMLInputElement).click();
    fixture.detectChanges();
    (el.querySelector('.selection-bar .btn--danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alertdialog"]')?.textContent).toContain('2 orders');
    (el.querySelector('[role="alertdialog"] .btn--danger') as HTMLButtonElement).click();
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/admin/orders/o1` }).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne({ method: 'DELETE', url: `${environment.apiUrl}/admin/orders/o2` }).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(el.querySelector('[role="alertdialog"]')).toBeNull();
    expect(el.querySelector('.selection-bar')).toBeNull();
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain('2 orders have been deleted');
  });

  it('edits a pastry from its row', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminPastries);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    const lemon = { id: 'p1', name: 'Lemon Mint Cake', slug: 'lemon-mint-cake', description: 'Fresh', price: 390000, imageUrl: 'images/products/lemon-mint-cake.jpg', isFeatured: true, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' };
    http.expectOne(`${environment.apiUrl}/pastries?includeUnavailable=true`).flush([lemon]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('tbody tr button[title="Edit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/categories`).flush([{ id: 'c1', name: 'Cakes', slug: 'cakes' }]);
    fixture.detectChanges();
    expect(el.querySelector('#pastry-form-title')?.textContent).toContain('Lemon Mint Cake');
    expect((el.querySelector('[formcontrolname="price"]') as HTMLInputElement).value).toBe('390000');
    expect((el.querySelector('[formcontrolname="imageUrl"]') as HTMLInputElement).value).toBe('images/products/lemon-mint-cake.jpg');

    const price = el.querySelector('[formcontrolname="price"]') as HTMLInputElement;
    price.value = '410000';
    price.dispatchEvent(new Event('input'));
    (el.querySelector('[formcontrolname="isFeatured"]') as HTMLInputElement).click();
    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();

    const put = http.expectOne({ method: 'PUT', url: `${environment.apiUrl}/pastries/p1` });
    expect(put.request.body).toEqual({
      name: 'Lemon Mint Cake',
      categoryId: 'c1',
      price: 410000,
      description: 'Fresh',
      imageUrl: 'images/products/lemon-mint-cake.jpg',
      isFeatured: false,
      isAvailable: true,
    });
    put.flush({ ...lemon, price: 410000, isFeatured: false });
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    expect(el.querySelector('tbody tr')?.textContent).toContain('410.000');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain('Pastry has been updated successfully');
  });

  it('edits an order, including its items, status and payment', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/admin/orders?pageSize=100`).flush({ items: orders, total: 2, page: 1, pageSize: 100 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('tbody tr button[title="Edit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/pastries`).flush([
      { id: 'p1', name: 'Lemon Mint Cake', slug: 'lemon-mint-cake', description: null, price: 400000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' },
    ]);
    const detail = {
      id: 'o1', orderCode: 'AMR-000001', status: 'Pending', paymentStatus: 'Unpaid', paymentMethod: 'BankTransfer',
      recipientName: 'Nguyen Van An', recipientPhone: '0900000001', deliveryAddress: '1 Hang Bac', district: 'Hoan Kiem',
      deliveryDate: '2026-12-11', deliveryTimeSlot: '14:00-16:00', note: null,
      subtotal: 710000, deliveryFee: 30000, discountAmount: 0, totalAmount: 740000, createdAt: '2026-12-10T08:00:00Z',
      items: [
        { id: 'i1', pastryId: 'p1', pastryName: 'Lemon Mint Cake', unitPrice: 390000, quantity: 1, lineTotal: 390000, cakeMessage: null },
        { id: 'i2', pastryId: 'p9', pastryName: 'Old Tart', unitPrice: 320000, quantity: 1, lineTotal: 320000, cakeMessage: 'Hi' },
      ],
    };
    http.expectOne(`${environment.apiUrl}/admin/orders/o1`).flush(detail);
    fixture.detectChanges();

    expect(el.querySelector('#order-form-title')?.textContent).toContain('AMR-000001');
    expect((el.querySelector('[formcontrolname="recipientName"]') as HTMLInputElement).value).toBe('Nguyen Van An');
    expect(el.querySelectorAll('.item').length).toBe(2);
    expect(el.textContent).toContain('Old Tart (no longer on the menu)');
    expect(el.querySelector('.summary__total')?.textContent).toContain('740.000');
    const statusOptions = [...el.querySelectorAll('select[aria-label="Order status"] option')].map((o) => o.textContent?.trim());
    expect(statusOptions).toEqual(['Pending', 'Confirmed', 'Cancelled']);

    const qty = el.querySelector('.item [formcontrolname="quantity"]') as HTMLInputElement;
    qty.value = '2';
    qty.dispatchEvent(new Event('input'));
    const choose = (label: string, value: string) => {
      const select = el.querySelector(`select[aria-label="${label}"]`) as HTMLSelectElement;
      select.value = value;
      select.dispatchEvent(new Event('change'));
    };
    choose('Order status', 'Confirmed');
    choose('Payment status', 'Paid');
    fixture.detectChanges();
    expect(el.querySelector('.summary__total')?.textContent).toContain('1.130.000');

    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();
    const put = http.expectOne({ method: 'PUT', url: `${environment.apiUrl}/admin/orders/o1` });
    expect(put.request.body.status).toBe('Confirmed');
    expect(put.request.body.paymentStatus).toBe('Paid');
    expect(put.request.body.items).toEqual([
      { pastryId: 'p1', quantity: 2, cakeMessage: null },
      { pastryId: 'p9', quantity: 1, cakeMessage: 'Hi' },
    ]);
    put.flush({ ...detail, status: 'Confirmed', paymentStatus: 'Paid', totalAmount: 1130000 });
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelector('tbody tr')?.textContent).toContain('Confirmed');
    expect(el.querySelector('tbody tr')?.textContent).toContain('1.130.000');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain('Order has been updated successfully');
  });

  it('only changes the payment status of a completed order', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/admin/orders?pageSize=100`).flush({ items: orders, total: 2, page: 1, pageSize: 100 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('tbody tr button[title="Edit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/pastries`).flush([]);
    const detail = {
      id: 'o1', orderCode: 'AMR-000001', status: 'Completed', paymentStatus: 'Unpaid', paymentMethod: 'Cash',
      recipientName: 'Nguyen Van An', recipientPhone: '0900000001', deliveryAddress: '1 Hang Bac', district: null,
      deliveryDate: '2026-12-01', deliveryTimeSlot: null, note: null,
      subtotal: 390000, deliveryFee: 30000, discountAmount: 0, totalAmount: 420000, createdAt: '2026-11-30T08:00:00Z',
      items: [{ id: 'i1', pastryId: 'p1', pastryName: 'Lemon Mint Cake', unitPrice: 390000, quantity: 1, lineTotal: 390000, cakeMessage: null }],
    };
    http.expectOne(`${environment.apiUrl}/admin/orders/o1`).flush(detail);
    fixture.detectChanges();

    expect(el.querySelector('.closed-note')?.textContent).toContain('completed');
    expect(el.querySelector('.summary__total')?.textContent).toContain('420.000');
    expect(el.querySelector('.item__total')?.textContent).toContain('390.000');
    expect((el.querySelector('[formcontrolname="recipientName"]') as HTMLInputElement).disabled).toBe(true);
    expect((el.querySelector('select[aria-label="Order status"]') as HTMLSelectElement).disabled).toBe(true);
    const payment = el.querySelector('select[aria-label="Payment status"]') as HTMLSelectElement;
    payment.value = 'Paid';
    payment.dispatchEvent(new Event('change'));
    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();

    const patch = http.expectOne({ method: 'PATCH', url: `${environment.apiUrl}/admin/orders/o1/payment-status` });
    expect(patch.request.body).toEqual({ paymentStatus: 'Paid' });
    http.expectNone({ method: 'PUT', url: `${environment.apiUrl}/admin/orders/o1` });
    patch.flush({ ...detail, paymentStatus: 'Paid' });
    fixture.detectChanges();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  it('lists orders and creates a new one with a success toast', async () => {
    await signIn();
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    http.match(`${environment.apiUrl}/admin/auth/me`).forEach((r) => r.flush(staffUser));
    http.expectOne(`${environment.apiUrl}/admin/orders?pageSize=100`).flush({ items: orders, total: 2, page: 1, pageSize: 100 });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tbody tr').length).toBe(2);

    (el.querySelector('.admin__header .btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();
    http.expectOne(`${environment.apiUrl}/pastries`).flush([
      { id: 'p1', name: 'Lemon Mint Cake', slug: 'lemon-mint-cake', description: null, price: 390000, imageUrl: null, isFeatured: true, isAvailable: true, categoryId: 'c1', categoryName: 'Cakes' },
    ]);
    fixture.detectChanges();

    const set = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
    };
    set('[formcontrolname="recipientName"]', 'Bui Thi Mai');
    set('[formcontrolname="recipientPhone"]', '0901234567');
    set('[formcontrolname="deliveryAddress"]', '5 Hang Gai');
    set('[formcontrolname="pastryId"]', 'p1');
    fixture.detectChanges();

    (el.querySelector('.modal__footer button[type="submit"]') as HTMLButtonElement).click();
    const create = http.expectOne(`${environment.apiUrl}/admin/orders`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body.items).toEqual([{ pastryId: 'p1', quantity: 1, cakeMessage: null }]);
    create.flush({ ...orders[0], id: 'o-new', orderCode: 'AMR-261210-NEW1', recipientName: 'Bui Thi Mai' });
    fixture.detectChanges();

    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(el.querySelector('tbody tr')?.textContent).toContain('Bui Thi Mai');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain(
      'Order has been created successfully',
    );
  });
});
