import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, of, switchMap } from 'rxjs';
import { DELIVERY_FEE, NewCustomOrder, NewOrder, OrderDetail, PAYMENT_METHODS, PaymentMethod, TIME_SLOTS } from '../../models/order';
import { MAX_IMAGE_BYTES } from '../../components/pastry-form/pastry-form';
import { Pastry } from '../../models/pastry';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { CustomCakeRequestService } from '../../services/custom-cake-request.service';
import { CustomerAuthService } from '../../services/customer-auth.service';
import { PastryService } from '../../services/pastry.service';
import { ShopOrderService } from '../../services/shop-order.service';

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function today(): string {
  return isoDate(new Date());
}

/** Custom cakes need 2 days' notice (the API checks this too). */
export const CUSTOM_NOTICE_DAYS = 2;

function earliestCustomDate(): string {
  return isoDate(new Date(Date.now() + CUSTOM_NOTICE_DAYS * 86_400_000));
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export type OrderKind = 'menu' | 'custom';

@Component({
  selector: 'app-order',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, VndPipe],
  templateUrl: './order.html',
  styleUrl: './order.scss',
})
export class Order implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly shop = inject(ShopOrderService);
  private readonly router = inject(Router);
  private readonly customCakes = inject(CustomCakeRequestService);
  protected readonly customers = inject(CustomerAuthService);

  /** Pastry to start the order with, from `/order?pastry=<id>`. */
  readonly pastry = input<string>();
  /** `/order?type=custom` opens the custom cake form. */
  readonly type = input<string>();

  protected readonly kind = signal<OrderKind>('menu');

  protected readonly pastriesError = signal(false);
  protected readonly pastries = toSignal(
    inject(PastryService)
      .getPastries()
      .pipe(
        catchError(() => {
          this.pastriesError.set(true);
          return of<Pastry[] | undefined>([]);
        }),
      ),
  );
  protected readonly options = computed(() =>
    (this.pastries() ?? []).filter((p) => p.isAvailable).map((p) => ({ id: String(p.id), name: p.name, price: p.price })),
  );

  protected readonly timeSlots = TIME_SLOTS;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly deliveryFee = DELIVERY_FEE;
  protected readonly minDate = computed(() => (this.kind() === 'custom' ? earliestCustomDate() : today()));

  /** Anonymous visitors choose between an account and a guest order first. */
  protected readonly guest = signal(false);
  protected readonly showForm = computed(() => this.customers.isLoggedIn() || this.guest());
  protected readonly placing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly placed = signal<OrderDetail | null>(null);

  /** Optional photo of the cake the customer wants, uploaded when the request is sent. */
  protected readonly requestImage = signal<File | null>(null);
  protected readonly requestImagePreview = signal<string | null>(null);
  protected readonly requestImageError = signal<string | null>(null);
  /** A picture already saved on the server, such as one the assistant drew. Sent instead of uploading a file. */
  protected readonly requestImageUrl = signal<string | null>(null);

  protected readonly form = this.fb.group({
    recipientName: ['', [Validators.required, Validators.maxLength(100)]],
    recipientPhone: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ]{9,20}$/)]],
    deliveryAddress: ['', [Validators.required, Validators.maxLength(300)]],
    district: [''],
    deliveryDate: [today(), Validators.required],
    deliveryTimeSlot: [''],
    paymentMethod: ['Cash' as PaymentMethod],
    note: ['', Validators.maxLength(500)],
    description: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(1000)]],
    items: this.fb.array([this.newItem()]),
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly subtotal = computed(() => {
    this.formValue();
    this.options();
    return this.form.getRawValue().items.reduce((sum, item) => sum + this.priceOf(item.pastryId) * (Number(item.quantity) || 0), 0);
  });
  protected readonly total = computed(() => (this.subtotal() > 0 ? this.subtotal() + this.deliveryFee : 0));

  constructor() {
    // Fill in the signed-in customer's details, including after they sign in elsewhere in the app.
    effect(() => {
      const customer = this.customers.customer();
      if (!customer) return;
      const { recipientName, recipientPhone } = this.form.controls;
      if (!recipientName.dirty) recipientName.setValue(customer.fullName);
      if (!recipientPhone.dirty) recipientPhone.setValue(customer.phoneNumber);
    });

    // A cake the assistant drew: start the custom cake request with its picture and description.
    effect(() => {
      if (!this.customCakes.pending()) return;
      const cake = this.customCakes.take();
      if (!cake) return;
      this.setKind('custom');
      this.form.controls.description.setValue(cake.description.slice(0, 1000));
      this.releasePreview();
      this.requestImage.set(null);
      this.requestImageError.set(null);
      this.requestImageUrl.set(cake.imageUrl);
      this.requestImagePreview.set(cake.imageUrl);
    });
  }

  get items(): FormArray {
    return this.form.controls.items;
  }

  ngOnInit(): void {
    const pastry = this.pastry();
    if (pastry) this.items.at(0).patchValue({ pastryId: pastry });
    if (this.type() === 'custom') this.setKind('custom');
  }

  setKind(kind: OrderKind): void {
    this.kind.set(kind);
    this.error.set(null);
    const { description, items, deliveryDate } = this.form.controls;
    if (kind === 'custom') {
      items.disable();
      description.enable();
      if (deliveryDate.value < earliestCustomDate()) deliveryDate.setValue(earliestCustomDate());
    } else {
      description.disable();
      items.enable();
    }
  }

  /** Where sign-in or sign-up should bring the visitor back to. */
  protected returnUrl(): string {
    if (this.kind() === 'custom') return '/order?type=custom';
    const pastry = this.pastry();
    return pastry ? `/order?pastry=${encodeURIComponent(pastry)}` : '/order';
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  onRequestImageChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      this.requestImageError.set('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.requestImageError.set('The photo is too large. Please choose one under 5 MB.');
      return;
    }
    this.requestImageError.set(null);
    this.releasePreview();
    this.requestImageUrl.set(null);
    this.requestImage.set(file);
    this.requestImagePreview.set(URL.createObjectURL(file));
  }

  removeRequestImage(): void {
    this.releasePreview();
    this.requestImageUrl.set(null);
    this.requestImage.set(null);
    this.requestImageError.set(null);
  }

  private releasePreview(): void {
    const url = this.requestImagePreview();
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    this.requestImagePreview.set(null);
  }

  continueAsGuest(): void {
    this.guest.set(true);
  }

  addItem(): void {
    this.items.push(this.newItem());
  }

  removeItem(index: number): void {
    if (this.items.length > 1) this.items.removeAt(index);
  }

  priceOf(pastryId: string): number {
    return this.options().find((p) => p.id === pastryId)?.price ?? 0;
  }

  place(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const details = {
      recipientName: value.recipientName.trim(),
      recipientPhone: value.recipientPhone.trim(),
      deliveryAddress: value.deliveryAddress.trim(),
      district: value.district.trim() || null,
      deliveryDate: value.deliveryDate,
      deliveryTimeSlot: value.deliveryTimeSlot || null,
      note: value.note.trim() || null,
      paymentMethod: value.paymentMethod,
    };
    const photo = this.requestImage();
    const requestImageUrl$: Observable<string | null> = photo ? this.shop.uploadRequestImage(photo) : of(this.requestImageUrl());
    const request =
      this.kind() === 'custom'
        ? requestImageUrl$.pipe(
            switchMap((requestImageUrl) =>
              this.shop.placeCustomOrder({
                ...details,
                description: value.description.trim(),
                requestImageUrl,
              } satisfies NewCustomOrder),
            ),
          )
        : this.shop.placeOrder({
            ...details,
            items: value.items.map((item) => ({
              pastryId: item.pastryId,
              quantity: Number(item.quantity),
              cakeMessage: item.cakeMessage.trim() || null,
            })),
          } satisfies NewOrder);

    this.placing.set(true);
    this.error.set(null);
    request.subscribe({
      next: (placed) => {
        this.placing.set(false);
        this.placed.set(placed);
        window.scrollTo({ top: 0 });
      },
      error: (err: unknown) => {
        this.placing.set(false);
        this.error.set(
          err instanceof HttpErrorResponse && err.status === 429
            ? 'Too many orders or photos were sent from this device in a short time. Please wait a few minutes, or call us to order.'
            : apiErrorMessage(err, 'We could not place your order right now. Please try again in a moment.'),
        );
      },
    });
  }

  /** Open the tracking page; a guest's phone goes along in navigation state, not in the URL. */
  track(order: OrderDetail): void {
    const state = this.customers.isLoggedIn()
      ? {}
      : { phoneNumber: this.form.getRawValue().recipientPhone.trim(), orderCode: order.orderCode };
    this.router.navigateByUrl('/my-orders', { state });
  }

  orderAgain(): void {
    this.placed.set(null);
    this.removeRequestImage();
    this.items.clear();
    this.items.push(this.newItem());
    this.form.patchValue({ note: '', description: '', deliveryDate: this.minDate() });
    this.form.markAsUntouched();
  }

  private newItem() {
    return this.fb.group({
      pastryId: ['', Validators.required],
      quantity: [1, [Validators.required, Validators.min(1), Validators.max(50)]],
      cakeMessage: ['', Validators.maxLength(100)],
    });
  }
}
