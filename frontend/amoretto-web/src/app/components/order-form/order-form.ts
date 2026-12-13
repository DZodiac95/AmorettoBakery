import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, of, switchMap } from 'rxjs';
import {
  DELIVERY_FEE,
  NewOrder,
  ORDER_STATUS_FLOW,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentMethod,
  PaymentStatus,
  TIME_SLOTS,
  isClosed,
  toSummary,
} from '../../models/order';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { OrderService } from '../../services/order.service';
import { PastryService } from '../../services/pastry.service';
import { MAX_IMAGE_BYTES } from '../pastry-form/pastry-form';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-order-form',
  imports: [ReactiveFormsModule, VndPipe],
  templateUrl: './order-form.html',
  styleUrl: './order-form.scss',
})
export class OrderForm implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly orders = inject(OrderService);

  readonly orderId = input<string | null>(null);
  readonly saved = output<OrderSummary>();
  readonly closed = output<void>();

  private readonly firstField = viewChild<ElementRef<HTMLInputElement>>('firstField');

  protected readonly pastries = toSignal(inject(PastryService).getPastries(), { initialValue: [] });
  protected readonly timeSlots = TIME_SLOTS;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly paymentStatuses = PAYMENT_STATUSES;
  protected readonly deliveryFee = signal(DELIVERY_FEE);
  protected readonly minDate = signal(today());
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly editing = computed(() => this.orderId() !== null);
  protected readonly original = signal<OrderDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly closedOrder = computed(() => {
    const order = this.original();
    return order !== null && isClosed(order.status);
  });
  protected readonly statusOptions = computed<OrderStatus[]>(() => {
    const order = this.original();
    return order ? [order.status, ...ORDER_STATUS_FLOW[order.status]] : [];
  });

  /** Custom cake orders have a request, design, photo and price instead of menu items. */
  protected readonly isCustom = computed(() => this.original()?.isCustom ?? false);
  protected readonly imageFile = signal<File | null>(null);
  protected readonly imageFileUrl = signal<string | null>(null);
  protected readonly imageUrl = signal<string | null>(null);
  protected readonly uploading = signal(false);

  protected readonly status = signal<OrderStatus>('Pending');
  protected readonly paymentStatus = signal<PaymentStatus>('Unpaid');

  protected readonly pastryOptions = computed(() => {
    const available = this.pastries();
    const extra = (this.original()?.items ?? [])
      .filter((item) => !available.some((p) => String(p.id) === item.pastryId))
      .map((item) => ({ id: item.pastryId, name: `${item.pastryName} (no longer on the menu)`, price: item.unitPrice }));
    return [...available.map((p) => ({ id: String(p.id), name: p.name, price: p.price })), ...extra];
  });

  protected readonly form = this.fb.group({
    recipientName: ['', [Validators.required, Validators.maxLength(100)]],
    recipientPhone: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{9,20}$/)]],
    deliveryAddress: ['', [Validators.required, Validators.maxLength(300)]],
    district: [''],
    deliveryDate: [today(), Validators.required],
    deliveryTimeSlot: [TIME_SLOTS[1]],
    paymentMethod: ['Cash' as PaymentMethod],
    note: [''],
    customDesign: ['', Validators.maxLength(1000)],
    customPrice: [null as number | null, Validators.min(1000)],
    items: this.fb.array([this.newItem()]),
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly subtotal = computed(() => {
    const value = this.formValue();
    this.original();
    if (this.isCustom()) return Number(value.customPrice) || 0;
    return this.form
      .getRawValue()
      .items.reduce((sum, item) => sum + this.priceOf(item.pastryId) * (Number(item.quantity) || 0), 0);
  });

  protected readonly total = computed(() =>
    this.subtotal() > 0 ? this.subtotal() + this.deliveryFee() - (this.original()?.discountAmount ?? 0) : 0,
  );

  get items(): FormArray {
    return this.form.controls.items;
  }

  ngOnInit(): void {
    const id = this.orderId();
    if (id) {
      this.loadOrder(id);
    } else {
      setTimeout(() => this.firstField()?.nativeElement.focus());
    }
  }

  protected loadOrder(id: string): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.orders.getOrder(id).subscribe({
      next: (order) => this.fill(order),
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(err, "We couldn't load this order."));
      },
    });
  }

  private fill(order: OrderDetail): void {
    this.original.set(order);
    this.deliveryFee.set(order.deliveryFee);
    if (order.deliveryDate < this.minDate()) this.minDate.set(order.deliveryDate);
    this.status.set(order.status);
    this.paymentStatus.set(order.paymentStatus);
    this.imageUrl.set(order.customImageUrl);
    if (order.isCustom) {
      this.items.clear();
      this.items.disable();
      this.form.patchValue({ customDesign: order.customDesign ?? '', customPrice: order.customPrice });
    }
    if (!order.isCustom) this.items.clear();
    for (const item of order.items) {
      const group = this.newItem();
      group.setValue({ pastryId: item.pastryId, quantity: item.quantity, cakeMessage: item.cakeMessage ?? '' });
      this.items.push(group);
    }
    this.form.patchValue({
      recipientName: order.recipientName,
      recipientPhone: order.recipientPhone,
      deliveryAddress: order.deliveryAddress,
      district: order.district ?? '',
      deliveryDate: order.deliveryDate,
      deliveryTimeSlot: order.deliveryTimeSlot ?? '',
      paymentMethod: order.paymentMethod,
      note: order.note ?? '',
    });
    if (isClosed(order.status)) this.form.disable();
    this.loading.set(false);
    setTimeout(() => this.firstField()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) this.closed.emit();
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  protected onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      this.saveError.set('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.saveError.set('The image is too large. Please choose one under 5 MB.');
      return;
    }
    this.saveError.set(null);
    this.releasePreview();
    this.imageFile.set(file);
    this.imageFileUrl.set(URL.createObjectURL(file));
  }

  protected removeImage(): void {
    this.releasePreview();
    this.imageFile.set(null);
    this.imageUrl.set(null);
  }

  private releasePreview(): void {
    const url = this.imageFileUrl();
    if (url) URL.revokeObjectURL(url);
    this.imageFileUrl.set(null);
  }

  addItem(): void {
    this.items.push(this.newItem());
  }

  removeItem(index: number): void {
    if (this.items.length > 1) this.items.removeAt(index);
  }

  priceOf(pastryId: string): number {
    const kept = this.original()?.items.find((i) => i.pastryId === pastryId);
    if (kept) return kept.unitPrice;
    return this.pastryOptions().find((p) => p.id === pastryId)?.price ?? 0;
  }

  save(): void {
    const original = this.original();
    if (original && this.closedOrder()) {
      this.submit(this.orders.updatePaymentStatus(original.id, this.paymentStatus()));
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const order: NewOrder = {
      recipientName: value.recipientName.trim(),
      recipientPhone: value.recipientPhone.trim(),
      deliveryAddress: value.deliveryAddress.trim(),
      district: value.district.trim() || null,
      deliveryDate: value.deliveryDate,
      deliveryTimeSlot: value.deliveryTimeSlot || null,
      note: value.note.trim() || null,
      paymentMethod: value.paymentMethod,
      items: value.items.map((item) => ({
        pastryId: item.pastryId,
        quantity: Number(item.quantity),
        cakeMessage: item.cakeMessage.trim() || null,
      })),
    };

    if (original?.isCustom) {
      const price = value.customPrice === null || String(value.customPrice) === '' ? null : Number(value.customPrice);
      if (price === null && this.status() !== 'Pending' && this.status() !== 'Cancelled') {
        this.saveError.set('Set the price of this custom cake before confirming it.');
        return;
      }
      const file = this.imageFile();
      this.uploading.set(!!file);
      const imageUrl$: Observable<string | null> = file ? this.orders.uploadImage(file) : of(this.imageUrl());
      this.submit(
        imageUrl$.pipe(
          switchMap((imageUrl) => {
            this.uploading.set(false);
            return this.orders.updateOrder(original.id, {
              ...order,
              items: [],
              status: this.status(),
              paymentStatus: this.paymentStatus(),
              customDesign: value.customDesign.trim() || null,
              customImageUrl: imageUrl,
              customPrice: price,
            });
          }),
        ),
      );
    } else if (original) {
      this.submit(this.orders.updateOrder(original.id, { ...order, status: this.status(), paymentStatus: this.paymentStatus() }));
    } else {
      this.submit(this.orders.createOrder(order));
    }
  }

  private submit(request: Observable<OrderSummary | OrderDetail>): void {
    this.saving.set(true);
    this.saveError.set(null);
    request.subscribe({
      next: (result) => this.saved.emit('items' in result ? toSummary(result) : result),
      error: (err: unknown) => {
        this.saving.set(false);
        this.uploading.set(false);
        this.saveError.set(apiErrorMessage(err, 'The order could not be saved. Please check the details and try again.'));
      },
    });
  }

  private newItem() {
    return this.fb.group({
      pastryId: ['', Validators.required],
      quantity: [1, [Validators.required, Validators.min(1), Validators.max(50)]],
      cakeMessage: ['', Validators.maxLength(100)],
    });
  }
}
