import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewOrder } from '../models/order';

/** The API's limit for one message. */
export const MAX_MESSAGE_LENGTH = 1000;

/** An order the assistant prepared. Nothing is saved until the customer presses Place order. */
export interface OrderDraft {
  order: NewOrder;
  lines: { pastryId: string; name: string; quantity: number; unitPrice: number; lineTotal: number; cakeMessage: string | null }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Set on an assistant message that came with an order summary. */
  orderDraft?: OrderDraft;
  /** The order code once the customer placed the draft. */
  placedOrderCode?: string;
}

export interface AssistantReply {
  reply: string;
  orderDraft: OrderDraft | null;
}

/** Talks to the bakery's AI assistant through our own API, which holds the Claude key. */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly http = inject(HttpClient);

  /** Sends the visible conversation (ending with the customer's question) and returns the reply. */
  ask(messages: ChatMessage[]): Observable<AssistantReply> {
    return this.http.post<AssistantReply>(`${environment.apiUrl}/assistant/chat`, {
      messages: messages.map((m) => ({ role: m.role, content: this.textFor(m) })),
    });
  }

  /** What the assistant sees of a message: an order summary turns into a short note saying whether it was placed. */
  private textFor(m: ChatMessage): string {
    if (!m.orderDraft) return m.content;
    const note = m.placedOrderCode ? `[Order ${m.placedOrderCode} placed]` : '[Order summary shown, not placed yet]';
    return `${m.content.slice(0, MAX_MESSAGE_LENGTH - note.length - 2)}\n\n${note}`;
  }
}
