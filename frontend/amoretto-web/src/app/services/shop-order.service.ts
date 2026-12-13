import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewCustomOrder, NewOrder, OrderDetail, OrderSummary } from '../models/order';
import { CustomerAuthService } from './customer-auth.service';

@Injectable({ providedIn: 'root' })
export class ShopOrderService {
  private readonly http = inject(HttpClient);
  private readonly customers = inject(CustomerAuthService);

  placeOrder(order: NewOrder): Observable<OrderDetail> {
    const token = this.customers.token();
    if (token) {
      return this.http.post<OrderDetail>(`${environment.apiUrl}/orders`, order, { headers: this.authHeaders(token) });
    }
    return this.http.post<OrderDetail>(`${environment.apiUrl}/orders/guest`, order);
  }

  /** A custom cake request. Staff set the design, price and final delivery date later. */
  placeCustomOrder(order: NewCustomOrder): Observable<OrderDetail> {
    const token = this.customers.token();
    if (token) {
      return this.http.post<OrderDetail>(`${environment.apiUrl}/orders/custom`, order, { headers: this.authHeaders(token) });
    }
    return this.http.post<OrderDetail>(`${environment.apiUrl}/orders/custom/guest`, order);
  }

  /** The signed-in customer's orders, newest first. */
  myOrders(): Observable<OrderSummary[]> {
    return this.http.get<OrderSummary[]>(`${environment.apiUrl}/orders`, { headers: this.authHeaders() });
  }

  myOrder(orderCode: string): Observable<OrderDetail> {
    return this.http.get<OrderDetail>(`${environment.apiUrl}/orders/${encodeURIComponent(orderCode)}`, {
      headers: this.authHeaders(),
    });
  }

  /** A guest's orders, found by the phone number they ordered with. */
  lookup(phoneNumber: string): Observable<OrderDetail[]> {
    return this.http.post<OrderDetail[]>(`${environment.apiUrl}/orders/lookup`, { phoneNumber });
  }

  private authHeaders(token = this.customers.token()): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${token ?? ''}` });
  }
}
