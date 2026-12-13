import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderDetail, OrderStatus, OrderSummary, PAYMENT_METHODS } from '../../models/order';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { CustomerAuthService } from '../../services/customer-auth.service';
import { ShopOrderService } from '../../services/shop-order.service';

/** Handed over from the order confirmation in navigation state, never in the URL. */
export interface TrackState {
  phoneNumber?: string;
  orderCode?: string;
}

interface TrackedOrder {
  summary: OrderSummary;
  detail: OrderDetail | null;
  open: boolean;
  loading: boolean;
}

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'Pending', label: 'Received' },
  { status: 'Confirmed', label: 'Confirmed' },
  { status: 'Baking', label: 'Baking' },
  { status: 'Delivering', label: 'On the way' },
  { status: 'Completed', label: 'Delivered' },
];

const STATUS_TEXT: Record<OrderStatus, string> = {
  Pending: "We've received your order and will call you to confirm it.",
  Confirmed: 'Your order is confirmed and waiting for the oven.',
  Baking: "We're baking your order now.",
  Delivering: 'Your order is on its way to you.',
  Completed: 'Delivered. Enjoy, and thank you for ordering!',
  Cancelled: 'This order was cancelled.',
};

@Component({
  selector: 'app-my-orders',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, VndPipe],
  templateUrl: './my-orders.html',
  styleUrl: './my-orders.scss',
})
export class MyOrders implements OnInit {
  private readonly shop = inject(ShopOrderService);
  private readonly router = inject(Router);
  protected readonly customers = inject(CustomerAuthService);

  protected readonly steps = STEPS;

  protected readonly orders = signal<TrackedOrder[] | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  /** For guests: the phone number that found the current list, so it can be refreshed. */
  private lastPhone: string | null = null;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    phoneNumber: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{9,20}$/)]],
  });

  private readonly handedOver = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as TrackState | null;

  constructor() {
    // Reload when a customer signs in or out while on this page.
    effect(() => {
      const signedIn = this.customers.isLoggedIn();
      this.orders.set(null);
      this.error.set(null);
      if (signedIn) this.loadMine();
    });
  }

  ngOnInit(): void {
    const state = this.handedOver;
    if (!this.customers.isLoggedIn() && state?.phoneNumber) {
      this.form.setValue({ phoneNumber: state.phoneNumber });
      this.runLookup(state.phoneNumber.trim(), state.orderCode);
    }
  }

  refresh(): void {
    if (this.customers.isLoggedIn()) {
      this.loadMine();
    } else if (this.lastPhone) {
      this.runLookup(this.lastPhone, this.openCodes()[0]);
    }
  }

  lookup(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.runLookup(this.form.getRawValue().phoneNumber.trim());
  }

  searchAgain(): void {
    this.orders.set(null);
    this.lastPhone = null;
    this.error.set(null);
  }

  toggle(order: TrackedOrder): void {
    this.update(order, { open: !order.open });
    if (order.detail || order.loading || !this.customers.isLoggedIn()) return;
    this.update(order, { open: true, loading: true });
    this.shop.myOrder(order.summary.orderCode).subscribe({
      next: (detail) => this.update(order, { detail, loading: false }),
      error: () => this.update(order, { loading: false, open: false }),
    });
  }

  statusLine(order: OrderSummary): string {
    if (order.isCustom && order.status === 'Pending') {
      return order.customPrice == null
        ? "We've received your request. Our baker is designing your cake and will call you with the price and delivery date."
        : 'Your cake design and price are ready below. We will call you to confirm.';
    }
    return STATUS_TEXT[order.status];
  }

  stepState(order: OrderSummary, index: number): 'done' | 'current' | 'todo' {
    const current = STEPS.findIndex((s) => s.status === order.status);
    if (current < 0) return 'todo';
    if (index < current || order.status === 'Completed') return 'done';
    return index === current ? 'current' : 'todo';
  }

  /** The API sends UTC times without a zone; mark them as UTC so they show in the visitor's local time. */
  asUtc(value: string): string {
    return /(Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value}Z`;
  }

  paymentLabel(order: OrderDetail): string {
    return PAYMENT_METHODS.find((m) => m.value === order.paymentMethod)?.label ?? order.paymentMethod;
  }

  private loadMine(): void {
    this.loading.set(true);
    this.error.set(null);
    this.shop.myOrders().subscribe({
      next: (list) => {
        const open = new Set(this.openCodes());
        this.orders.set(list.map((summary) => ({ summary, detail: null, open: false, loading: false })));
        this.loading.set(false);
        for (const order of this.orders() ?? []) if (open.has(order.summary.orderCode)) this.toggle(order);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 401) {
          this.customers.logout();
          return;
        }
        this.error.set(apiErrorMessage(err, "We couldn't load your orders. Please try again in a moment."));
      },
    });
  }

  private openCodes(): string[] {
    return (this.orders() ?? []).filter((o) => o.open).map((o) => o.summary.orderCode);
  }

  private runLookup(phoneNumber: string, openCode?: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.shop.lookup(phoneNumber).subscribe({
      next: (list) => {
        this.lastPhone = phoneNumber;
        this.orders.set(
          list.map((detail) => ({ summary: detail, detail, open: detail.orderCode === openCode, loading: false })),
        );
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(
          err instanceof HttpErrorResponse && err.status === 429
            ? 'Too many searches from this device. Please wait a few minutes and try again.'
            : apiErrorMessage(err, "We couldn't look up your orders. Please try again in a moment."),
        );
      },
    });
  }

  private update(order: TrackedOrder, changes: Partial<TrackedOrder>): void {
    Object.assign(order, changes);
    this.orders.update((list) => (list ? [...list] : list));
  }
}
