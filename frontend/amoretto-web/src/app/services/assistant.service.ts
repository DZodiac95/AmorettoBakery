import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Talks to the bakery's AI assistant through our own API, which holds the Claude key. */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly http = inject(HttpClient);

  /** Sends the visible conversation (ending with the customer's question) and returns the reply. */
  ask(messages: ChatMessage[]): Observable<string> {
    return this.http
      .post<{ reply: string }>(`${environment.apiUrl}/assistant/chat`, { messages })
      .pipe(map((r) => r.reply));
  }
}
