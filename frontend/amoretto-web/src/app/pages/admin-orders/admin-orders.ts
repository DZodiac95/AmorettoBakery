import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmDialog } from '../../components/confirm-dialog/confirm-dialog';
import { OrderForm } from '../../components/order-form/order-form';
import { OrderStatus, OrderSummary, PAYMENT_METHODS } from '../../models/order';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { OrderService } from '../../services/order.service';
import { RowId, RowSelection, deleteEach } from '../../services/row-selection';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-admin-orders',
  imports: [DatePipe, VndPipe, OrderForm, ConfirmDialog],
  templateUrl: './admin-orders.html',
  styleUrl: './admin-orders.scss',
})
export class AdminOrders implements OnInit {
  private readonly orderService = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  protected readonly user = this.auth.user;

  protected readonly orders = signal<OrderSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formOpen = signal(false);
  protected readonly highlightId = signal<string | null>(null);

  protected readonly canCreate = computed(() => this.auth.user()?.permissions.includes('orders.create') ?? false);
  protected readonly canUpdate = computed(() => this.auth.user()?.permissions.includes('orders.update') ?? false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly canDelete = computed(() => this.auth.user()?.permissions.includes('orders.delete') ?? false);

  protected readonly selection = new RowSelection(() => this.orders().map((o) => o.id));
  protected readonly pendingDelete = signal<RowId[] | null>(null);
  protected readonly deleting = signal(false);

  protected readonly deleteMessage = computed(() => {
    const ids = this.pendingDelete() ?? [];
    if (ids.length === 1) {
      const code = this.orders().find((o) => o.id === ids[0])?.orderCode ?? 'This order';
      return `${code} and its items will be deleted permanently. This can't be undone.`;
    }
    return `${ids.length} orders and their items will be deleted permanently. This can't be undone.`;
  });

  protected readonly openCount = computed(
    () => this.orders().filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length,
  );

  ngOnInit(): void {
    this.auth.refreshProfile().subscribe({ error: () => undefined });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.orderService.getOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err, "We couldn't load the orders."));
        this.loading.set(false);
      },
    });
  }

  edit(order: OrderSummary): void {
    this.editingId.set(order.id);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  onSaved(order: OrderSummary): void {
    const wasEditing = this.editingId() !== null;
    this.closeForm();
    if (wasEditing) {
      this.orders.update((list) => list.map((o) => (o.id === order.id ? order : o)));
    } else {
      this.orders.update((list) => [order, ...list.filter((o) => o.id !== order.id)]);
    }
    this.highlightId.set(order.id);
    setTimeout(() => this.highlightId.set(null), 2500);
    this.toast.success(wasEditing ? 'Order has been updated successfully' : 'Order has been created successfully');
  }

  askDelete(ids: RowId[]): void {
    if (ids.length > 0) this.pendingDelete.set(ids);
  }

  confirmDelete(): void {
    const ids = this.pendingDelete();
    if (!ids) return;
    this.deleting.set(true);
    deleteEach(ids, (id) => this.orderService.deleteOrder(id), "The order couldn't be deleted.").subscribe((outcome) => {
      this.orders.update((list) => list.filter((o) => !outcome.deleted.includes(o.id)));
      this.selection.remove(outcome.deleted);
      this.deleting.set(false);
      this.pendingDelete.set(null);
      if (outcome.deleted.length === 1) this.toast.success('Order has been deleted');
      else if (outcome.deleted.length > 1) this.toast.success(`${outcome.deleted.length} orders have been deleted`);
      for (const failure of outcome.failed) {
        const code = this.orders().find((o) => o.id === failure.id)?.orderCode;
        this.toast.error(code ? `${code}: ${failure.message}` : failure.message);
      }
    });
  }

  statusClass(status: OrderStatus): string {
    return `badge badge--${status.toLowerCase()}`;
  }

  paymentLabel(order: OrderSummary): string {
    return PAYMENT_METHODS.find((m) => m.value === order.paymentMethod)?.label ?? '';
  }
}
