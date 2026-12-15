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
  /** Set on an assistant message that came with an AI picture of a custom cake. */
  cakePreview?: CakePreview;
}

/** An AI picture of the custom cake the customer described. */
export interface CakePreview {
  imageUrl: string;
  description: string;
}

export interface AssistantReply {
  reply: string;
  orderDraft: OrderDraft | null;
  cakePreview?: CakePreview | null;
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

  /** What the assistant sees of a message: an order summary or a picture turns into a short note. */
  private textFor(m: ChatMessage): string {
    const note = m.orderDraft
      ? m.placedOrderCode
        ? `[Order ${m.placedOrderCode} placed]`
        : '[Order summary shown, not placed yet]'
      : m.cakePreview
        ? '[Cake preview shown]'
        : null;
    if (!note) return m.content;
    return `${m.content.slice(0, MAX_MESSAGE_LENGTH - note.length - 2)}\n\n${note}`;
  }
}
