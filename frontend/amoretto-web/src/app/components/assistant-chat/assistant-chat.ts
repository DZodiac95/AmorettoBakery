import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { AssistantService, ChatMessage } from '../../services/assistant.service';

/** The API keeps at most this many messages per chat, so older ones are dropped from what we send. */
const MAX_MESSAGES = 20;
const MAX_LENGTH = 1000;
const STORAGE_KEY = 'amoretto.assistant-chat';

const GREETING = "Hi! I'm the Amoretto assistant. Ask me about our cakes, prices, delivery or custom cakes.";

@Component({
  selector: 'app-assistant-chat',
  templateUrl: './assistant-chat.html',
  styleUrl: './assistant-chat.scss',
})
export class AssistantChat {
  private readonly assistant = inject(AssistantService);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly input = viewChild<ElementRef<HTMLTextAreaElement>>('input');

  protected readonly greeting = GREETING;
  protected readonly maxLength = MAX_LENGTH;
  protected readonly suggestions = ['What cakes do you have?', 'How much is delivery?', 'How do I order a custom cake?'];

  protected readonly open = signal(false);
  protected readonly messages = signal<ChatMessage[]>(this.restore());
  protected readonly draft = signal('');
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Keep the chat while the visitor moves between pages, and scroll to the newest message.
    effect(() => {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.messages()));
      this.sending();
      this.open();
      queueMicrotask(() => {
        const log = this.log()?.nativeElement;
        if (log) log.scrollTop = log.scrollHeight;
      });
    });
  }

  toggle(): void {
    this.open.update((o) => !o);
    if (this.open()) queueMicrotask(() => this.input()?.nativeElement.focus());
  }

  send(text = this.draft()): void {
    const question = text.trim();
    if (!question || this.sending()) return;
    const history = [...this.messages(), { role: 'user' as const, content: question.slice(0, MAX_LENGTH) }];
    this.messages.set(history);
    this.draft.set('');
    this.error.set(null);
    this.sending.set(true);

    this.assistant.ask(this.trimmed(history)).subscribe({
      next: (reply) => {
        this.sending.set(false);
        this.messages.update((m) => [...m, { role: 'assistant', content: reply }]);
      },
      error: (err: unknown) => {
        this.sending.set(false);
        // Take the unanswered question back out, so the visitor can send it again.
        this.messages.set(history.slice(0, -1));
        this.draft.set(question);
        this.error.set(this.errorMessage(err));
      },
    });
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  startOver(): void {
    this.messages.set([]);
    this.error.set(null);
  }

  /** The newest messages that fit the API's limit, still starting with a customer message. */
  private trimmed(history: ChatMessage[]): ChatMessage[] {
    let recent = history.slice(-MAX_MESSAGES);
    if (recent[0]?.role === 'assistant') recent = recent.slice(1);
    return recent;
  }

  private errorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 429) return "You've sent a lot of messages in a short time. Please wait a few minutes and try again.";
      if (err.status === 503) return 'The assistant is busy right now. Please try again in a moment, or message us on Zalo.';
      if (err.status === 0) return "We couldn't reach the bakery's server. Please check your connection.";
    }
    return 'Something went wrong. Please try again, or message us on Zalo.';
  }

  private restore(): ChatMessage[] {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(saved)
        ? saved.filter(
            (m): m is ChatMessage =>
              (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string',
          )
        : [];
    } catch {
      return [];
    }
  }
}
