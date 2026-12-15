import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { Router } from '@angular/router';
import { AssistantChat } from './components/assistant-chat/assistant-chat';
import { CustomCakeRequestService } from './services/custom-cake-request.service';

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
  const draft = {
    order: {
      recipientName: 'Lan',
      recipientPhone: '0912345678',
      deliveryAddress: '12 Hang Bac',
      district: 'Hoan Kiem',
      deliveryDate: '2026-12-20',
      deliveryTimeSlot: '14:00-16:00',
      note: null,
      paymentMethod: 'Cash',
      items: [{ pastryId: 'p1', quantity: 2, cakeMessage: 'Happy birthday' }],
    },
    lines: [{ pastryId: 'p1', name: 'Matcha mousse', quantity: 2, unitPrice: 450000, lineTotal: 900000, cakeMessage: 'Happy birthday' }],
    subtotal: 900000,
    deliveryFee: 30000,
    total: 930000,
  };

  it('shows an order the assistant prepared and places it only when the customer presses Place order', () => {
    const { fixture, el } = open();
    ask(fixture, el, 'I want 2 matcha mousses');
    http.expectOne(url).flush({ reply: 'Here is your order.', orderDraft: draft });
    fixture.detectChanges();

    const card = el.querySelector('.order-card') as HTMLElement;
    expect(card.textContent).toContain('2 × Matcha mousse');
    expect(card.textContent).toContain('Happy birthday');
    expect(card.textContent).toContain('12 Hang Bac, Hoan Kiem');
    expect(card.textContent?.replace(/\s/g, ' ')).toContain('930.000');
    http.expectNone(`${environment.apiUrl}/orders/guest`);

    (card.querySelector('.order-card__place') as HTMLButtonElement).click();
    fixture.detectChanges();
    const place = http.expectOne(`${environment.apiUrl}/orders/guest`);
    expect(place.request.body).toEqual(draft.order);
    place.flush({ orderCode: 'AMO-20261215-ABCD' });
    fixture.detectChanges();
    expect(card.querySelector('.order-card__done')?.textContent).toContain('AMO-20261215-ABCD');
    expect(card.querySelector('.order-card__place')).toBeNull();

    // The assistant is told the order was placed.
    ask(fixture, el, 'Thanks!');
    const next = http.expectOne(url);
    expect(next.request.body.messages[1]).toEqual({
      role: 'assistant',
      content: 'Here is your order.\n\n[Order AMO-20261215-ABCD placed]',
    });
    next.flush({ reply: 'You are welcome!' });
  });

  it('shows why an order could not be placed and lets the customer try again', () => {
    const { fixture, el } = open();
    ask(fixture, el, 'Order please');
    http.expectOne(url).flush({ reply: 'Here is your order.', orderDraft: draft });
    fixture.detectChanges();
    (el.querySelector('.order-card__place') as HTMLButtonElement).click();
    http
      .expectOne(`${environment.apiUrl}/orders/guest`)
      .flush({ detail: "'Matcha mousse' is not available right now." }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.querySelector('.order-card__error')?.textContent).toContain('not available');
    expect((el.querySelector('.order-card__place') as HTMLButtonElement).disabled).toBe(false);
  });

  it('only offers Place order on the newest summary', () => {
    sessionStorage.setItem(
      'amoretto.assistant-chat',
      JSON.stringify([
        { role: 'user', content: 'Order' },
        { role: 'assistant', content: 'First version', orderDraft: draft },
        { role: 'user', content: 'Make it 3' },
        { role: 'assistant', content: 'Updated', orderDraft: { ...draft, total: 1380000 } },
      ]),
    );
    const { el } = open();
    expect(el.querySelectorAll('.order-card').length).toBe(2);
    expect(el.querySelectorAll('.order-card__place').length).toBe(1);
    expect(el.querySelectorAll('.order-card')[1].querySelector('.order-card__place')).not.toBeNull();
  });

  it('shows a cake picture the assistant drew and starts a custom cake request with it', async () => {
    const { fixture, el } = open();
    ask(fixture, el, 'Can you show me a pink cake with roses?');
    const cakePreview = { imageUrl: 'http://localhost:5080/uploads/custom-requests/a.jpg', description: 'Pink cake with roses' };
    http.expectOne(url).flush({ reply: 'Here is a preview.', orderDraft: null, cakePreview });
    fixture.detectChanges();
    const card = el.querySelector('.cake-card') as HTMLElement;
    expect((card.querySelector('img') as HTMLImageElement).src).toBe(cakePreview.imageUrl);
    expect(card.textContent).toContain('AI preview only');

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (card.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(TestBed.inject(CustomCakeRequestService).pending()).toEqual(cakePreview);
    expect(navigate).toHaveBeenCalledWith(['/order'], { queryParams: { type: 'custom' } });
    expect(el.querySelector('.chat')).toBeNull();

    // The assistant is told it already drew this picture.
    (el.querySelector('.chat-bubble') as HTMLButtonElement).click();
    fixture.detectChanges();
    ask(fixture, el, 'Make it blue');
    const next = http.expectOne(url);
    expect(next.request.body.messages[1].content).toBe('Here is a preview.\n\n[Cake preview shown]');
    next.flush({ reply: 'ok', orderDraft: null });
  });
});
