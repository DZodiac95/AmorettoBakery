import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewOrder, OrderDetail, OrderSummary, OrderUpdate, PagedResult, PaymentStatus } from '../models/order';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  getOrders(): Observable<OrderSummary[]> {
    return this.http
      .get<PagedResult<OrderSummary>>(`${environment.apiUrl}/admin/orders?pageSize=100`)
      .pipe(map((page) => page.items));
  }

  getOrder(id: string): Observable<OrderDetail> {
    return this.http.get<OrderDetail>(`${environment.apiUrl}/admin/orders/${id}`);
  }

  updateOrder(id: string, order: OrderUpdate): Observable<OrderDetail> {
    return this.http.put<OrderDetail>(`${environment.apiUrl}/admin/orders/${id}`, order);
  }

  updatePaymentStatus(id: string, paymentStatus: PaymentStatus): Observable<OrderDetail> {
    return this.http.patch<OrderDetail>(`${environment.apiUrl}/admin/orders/${id}/payment-status`, { paymentStatus });
  }

  deleteOrder(id: string | number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/admin/orders/${id}`);
  }

  /** Uploads a photo of a custom cake's design and returns its URL. */
  uploadImage(file: File): Observable<string> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<{ url: string }>(`${environment.apiUrl}/admin/orders/images`, body).pipe(map((r) => r.url));
  }

  createOrder(order: NewOrder): Observable<OrderSummary> {
    return this.http.post<OrderSummary>(`${environment.apiUrl}/admin/orders`, order);
  }
}
