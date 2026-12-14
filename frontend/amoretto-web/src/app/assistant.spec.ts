import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { AssistantChat } from './components/assistant-chat/assistant-chat';

describe('Assistant chat', () => {
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/assistant/chat`;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const open = () => {
    const fixture = TestBed.createComponent(AssistantChat);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.chat-bubble') as HTMLButtonElement).click();
    fixture.detectChanges();
    return { fixture, el };
  };

  const ask = (fixture: ReturnType<typeof open>['fixture'], el: HTMLElement, text: string) => {
    const input = el.querySelector('textarea') as HTMLTextAreaElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
  };

  it('opens from the bubble with a greeting and suggested questions', () => {
    const { el } = open();
    expect(el.querySelector('.chat')).not.toBeNull();
    expect(el.querySelector('.chat__msg--assistant')?.textContent).toContain('Amoretto assistant');
    expect(el.querySelectorAll('.chat__suggestions button').length).toBe(3);
  });

  it('sends the conversation and shows the reply', () => {
    const { fixture, el } = open();
    ask(fixture, el, '  What cakes do you have?  ');
    expect(el.querySelector('.chat__typing')).not.toBeNull();

    const req = http.expectOne(url);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ messages: [{ role: 'user', content: 'What cakes do you have?' }] });
    req.flush({ reply: 'We have a matcha mousse for 450.000 ₫.' });
    fixture.detectChanges();
    expect(el.querySelector('.chat__typing')).toBeNull();
    expect(el.querySelector('.chat__msg--assistant:last-of-type')?.textContent).toContain('450.000');

    (el.querySelector('.chat__suggestions button') as HTMLButtonElement | null)?.click();
    ask(fixture, el, 'And delivery?');
    const second = http.expectOne(url);
    expect(second.request.body.messages).toEqual([
      { role: 'user', content: 'What cakes do you have?' },
      { role: 'assistant', content: 'We have a matcha mousse for 450.000 ₫.' },
      { role: 'user', content: 'And delivery?' },
    ]);
    second.flush({ reply: 'Delivery is 30.000 ₫.' });
  });

  it('keeps the question when the assistant is unavailable, so it can be sent again', () => {
    const { fixture, el } = open();
    ask(fixture, el, 'Do you deliver today?');
    http.expectOne(url).flush({ detail: 'busy' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('busy right now');
    expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Do you deliver today?');
    expect(el.querySelectorAll('.chat__msg--user').length).toBe(0);

    ask(fixture, el, 'Do you deliver today?');
    http.expectOne(url).flush({}, { status: 429, statusText: 'Too Many Requests' });
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('wait a few minutes');
  });

  it('sends only the newest 20 messages, starting with a customer message', () => {
    const history = Array.from({ length: 21 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `message ${i}`,
    }));
    sessionStorage.setItem('amoretto.assistant-chat', JSON.stringify(history.slice(0, 20)));
    const { fixture, el } = open();
    expect(el.querySelectorAll('.chat__msg--user').length).toBe(10);
    ask(fixture, el, 'last question');
    const body = http.expectOne(url).request.body;
    expect(body.messages.length).toBeLessThanOrEqual(20);
    expect(body.messages[0].role).toBe('user');
    expect(body.messages.at(-1)).toEqual({ role: 'user', content: 'last question' });
    http.match(url).forEach((r) => r.flush({ reply: 'ok' }));
  });
});
