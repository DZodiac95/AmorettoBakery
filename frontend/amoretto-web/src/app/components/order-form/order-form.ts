import { Component, ElementRef, HostListener, OnInit, computed, inject, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DELIVERY_FEE, NewOrder, OrderSummary, PAYMENT_METHODS, PaymentMethod, TIME_SLOTS } from '../../models/order';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { OrderService } from '../../services/order.service';
import { PastryService } from '../../services/pastry.service';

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
export class OrderForm implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly orders = inject(OrderService);

  readonly saved = output<OrderSummary>();
  readonly closed = output<void>();

  private readonly firstField = viewChild<ElementRef<HTMLInputElement>>('firstField');

  protected readonly pastries = toSignal(inject(PastryService).getPastries(), { initialValue: [] });
  protected readonly timeSlots = TIME_SLOTS;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly deliveryFee = DELIVERY_FEE;
  protected readonly minDate = today();
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    recipientName: ['', [Validators.required, Validators.maxLength(100)]],
    recipientPhone: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{9,20}$/)]],
    deliveryAddress: ['', [Validators.required, Validators.maxLength(300)]],
    district: [''],
    deliveryDate: [today(), Validators.required],
    deliveryTimeSlot: [TIME_SLOTS[1]],
    paymentMethod: ['Cash' as PaymentMethod],
    note: [''],
    items: this.fb.array([this.newItem()]),
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly subtotal = computed(() => {
    const items = this.formValue().items ?? [];
    return items.reduce((sum, item) => {
      const pastry = this.pastries().find((p) => String(p.id) === item?.pastryId);
      return sum + (pastry?.price ?? 0) * (Number(item?.quantity) || 0);
    }, 0);
  });

  protected readonly total = computed(() => (this.subtotal() > 0 ? this.subtotal() + this.deliveryFee : 0));

  get items(): FormArray {
    return this.form.controls.items;
  }

  ngOnInit(): void {
    setTimeout(() => this.firstField()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) this.closed.emit();
  }

  addItem(): void {
    this.items.push(this.newItem());
  }

  removeItem(index: number): void {
    if (this.items.length > 1) this.items.removeAt(index);
  }

  priceOf(pastryId: string): number {
    return this.pastries().find((p) => String(p.id) === pastryId)?.price ?? 0;
  }

  save(): void {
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

    this.saving.set(true);
    this.saveError.set(null);
    this.orders.createOrder(order).subscribe({
      next: (created) => this.saved.emit(created),
      error: (err: unknown) => {
        this.saving.set(false);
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
