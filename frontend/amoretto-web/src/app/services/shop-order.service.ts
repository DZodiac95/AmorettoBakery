import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewOrder, OrderDetail } from '../models/order';
import { CustomerAuthService } from './customer-auth.service';

@Injectable({ providedIn: 'root' })
export class ShopOrderService {
  private readonly http = inject(HttpClient);
  private readonly customers = inject(CustomerAuthService);

  placeOrder(order: NewOrder): Observable<OrderDetail> {
    const token = this.customers.token();
    if (token) {
      return this.http.post<OrderDetail>(`${environment.apiUrl}/orders`, order, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
      });
    }
    return this.http.post<OrderDetail>(`${environment.apiUrl}/orders/guest`, order);
  }
}
