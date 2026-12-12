import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { Login } from './pages/login/login';
import { Signup } from './pages/signup/signup';
import { SiteHeader } from './components/site-header/site-header';
import { AuthService } from './services/auth.service';
import { CustomerAuthService } from './services/customer-auth.service';
import { ToastService } from './services/toast.service';

const customer = { id: 'c-1', username: 'mai.tran', fullName: 'Mai Tran', email: null, phoneNumber: '0901234567' };
const session = () => ({ token: 'ct', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), consumer: customer });

describe('Customer accounts', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const type = (el: HTMLElement, name: string, value: string) => {
    const input = el.querySelector(`[formcontrolname="${name}"]`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  };

  it('shows the sign-up prompt and button under the login button', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const signup = el.querySelector('.login__signup') as HTMLElement;
    expect(signup.querySelector('p')?.textContent?.trim()).toBe("If you don't have an account");
    const button = signup.querySelector('a') as HTMLAnchorElement;
    expect(button.textContent?.trim()).toBe('Sign up');
    expect(button.getAttribute('href')).toBe('/signup');
    expect(el.querySelector('form')!.compareDocumentPosition(signup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('signs a customer in on the login page when the staff sign-in fails', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    type(el, 'login', 'mai.tran');
    type(el, 'password', 'cake1234');
    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();

    http.expectOne(`${environment.apiUrl}/admin/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    const customerLogin = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(customerLogin.request.body).toEqual({ login: 'mai.tran', password: 'cake1234' });
    customerLogin.flush(session());

    expect(TestBed.inject(CustomerAuthService).customer()?.fullName).toBe('Mai Tran');
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain('Welcome back, Mai Tran!');
  });

  it('shows one error when neither a staff nor a customer account matches', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    type(el, 'login', 'nobody');
    type(el, 'password', 'wrong');
    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    http.expectOne(`${environment.apiUrl}/admin/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Wrong username or password');
  });

  it('creates an account, signs the customer in and goes to the home page', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Signup);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const submit = () => {
      (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
      fixture.detectChanges();
    };

    submit();
    http.expectNone(`${environment.apiUrl}/auth/register`);
    expect(el.querySelectorAll('.field__error').length).toBeGreaterThanOrEqual(4);

    type(el, 'fullName', ' Mai Tran ');
    type(el, 'username', 'mai.tran');
    type(el, 'phoneNumber', '0901 234 567');
    type(el, 'password', 'cake1234');
    type(el, 'confirmPassword', 'cake12345');
    submit();
    http.expectNone(`${environment.apiUrl}/auth/register`);
    expect(el.textContent).toContain("The passwords don't match.");

    type(el, 'confirmPassword', 'cake1234');
    submit();
    const register = http.expectOne(`${environment.apiUrl}/auth/register`);
    expect(register.request.body).toEqual({
      fullName: 'Mai Tran',
      username: 'mai.tran',
      phoneNumber: '0901 234 567',
      email: null,
      password: 'cake1234',
    });
    register.flush(session());

    expect(TestBed.inject(CustomerAuthService).isLoggedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/');
    expect(TestBed.inject(ToastService).toasts().map((t) => t.message)).toContain(
      'Welcome to Amoretto, Mai Tran! Your account has been created.',
    );
  });

  it('shows the API message when the username is taken', () => {
    const fixture = TestBed.createComponent(Signup);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    type(el, 'fullName', 'Mai Tran');
    type(el, 'username', 'taken');
    type(el, 'phoneNumber', '0901234567');
    type(el, 'password', 'cake1234');
    type(el, 'confirmPassword', 'cake1234');
    (el.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    http
      .expectOne(`${environment.apiUrl}/auth/register`)
      .flush({ title: 'Conflict', detail: 'This username is already taken.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('This username is already taken.');
    expect(TestBed.inject(CustomerAuthService).isLoggedIn()).toBe(false);
  });
  it('shows an avatar for a signed-in customer that opens a popup with the greeting and Log out', () => {
    sessionStorage.setItem('amoretto.customer-session', JSON.stringify(session()));
    const customers = TestBed.inject(CustomerAuthService);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SiteHeader);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Hi, Mai Tran');
    expect(el.querySelector('.header__login')).toBeNull();

    const avatar = el.querySelector('.header__avatar') as HTMLButtonElement;
    avatar.click();
    fixture.detectChanges();
    const lines = el.querySelectorAll('.header__popup > *');
    expect(lines.length).toBe(2);
    expect(lines[0].textContent?.trim()).toBe('Hi, Mai Tran');
    expect(lines[1].textContent?.trim()).toBe('Log out');

    document.body.click();
    fixture.detectChanges();
    expect(el.querySelector('.header__popup')).toBeNull();

    avatar.click();
    fixture.detectChanges();
    (el.querySelector('.header__popup-logout') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(customers.isLoggedIn()).toBe(false);
    expect(el.querySelector('.header__avatar')).toBeNull();
  });
});
