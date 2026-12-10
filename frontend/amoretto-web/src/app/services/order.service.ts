import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewOrder, OrderSummary, PagedResult } from '../models/order';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  getOrders(): Observable<OrderSummary[]> {
    return this.http
      .get<PagedResult<OrderSummary>>(`${environment.apiUrl}/admin/orders?pageSize=100`)
      .pipe(map((page) => page.items));
  }

  deleteOrder(id: string | number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/admin/orders/${id}`);
  }

  createOrder(order: NewOrder): Observable<OrderSummary> {
    return this.http.post<OrderSummary>(`${environment.apiUrl}/admin/orders`, order);
  }
}
