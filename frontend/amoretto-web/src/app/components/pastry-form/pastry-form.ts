import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, of, switchMap } from 'rxjs';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Pastry } from '../../models/pastry';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { PastryService } from '../../services/pastry.service';

export const PRODUCT_IMAGES = [
  'images/products/chocolate-cake.jpg',
  'images/products/lemon-mint-cake.jpg',
  'images/products/lychee-elderflower-cake.jpg',
  'images/products/passion-mango-mousse.jpg',
  'images/products/swan-choux.jpg',
  'images/products/tiramisu.jpg',
];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-pastry-form',
  imports: [ReactiveFormsModule, VndPipe],
  templateUrl: './pastry-form.html',
  styleUrl: './pastry-form.scss',
})
export class PastryForm implements OnInit, OnDestroy {
  private readonly pastries = inject(PastryService);

  readonly pastry = input<Pastry | null>(null);
  readonly saved = output<Pastry>();
  readonly closed = output<void>();

  private readonly firstField = viewChild<ElementRef<HTMLInputElement>>('firstField');

  protected readonly categories = toSignal(this.pastries.getCategories(), { initialValue: [] });
  protected readonly images = PRODUCT_IMAGES;
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly previewFailed = signal(false);
  protected readonly imageFile = signal<File | null>(null);
  protected readonly imageFileUrl = signal<string | null>(null);
  protected readonly imageError = signal<string | null>(null);
  protected readonly dragging = signal(false);
  protected readonly uploading = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    categoryId: ['', Validators.required],
    price: [null as number | null, [Validators.required, Validators.min(0), Validators.max(999_999_999)]],
    description: ['', Validators.maxLength(1000)],
    imageUrl: ['', Validators.maxLength(300)],
    isFeatured: [false],
    isAvailable: [true],
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly preview = computed(() => {
    const v = this.formValue();
    return {
      name: v.name?.trim() || 'New pastry',
      price: Number(v.price) || 0,
      imageUrl: this.imageFileUrl() ?? (v.imageUrl?.trim() || null),
    };
  });

  protected readonly editing = computed(() => this.pastry() !== null);

  ngOnInit(): void {
    const pastry = this.pastry();
    if (pastry) {
      this.form.setValue({
        name: pastry.name,
        categoryId: String(pastry.categoryId),
        price: pastry.price,
        description: pastry.description ?? '',
        imageUrl: pastry.imageUrl ?? '',
        isFeatured: pastry.isFeatured,
        isAvailable: pastry.isAvailable,
      });
    }
    setTimeout(() => this.firstField()?.nativeElement.focus());
    this.form.controls.imageUrl.valueChanges.subscribe(() => this.previewFailed.set(false));
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  protected onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.useFile(file);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.useFile(file);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected removeFile(): void {
    this.releasePreview();
    this.imageFile.set(null);
    this.imageError.set(null);
  }

  private useFile(file: File): void {
    if (!IMAGE_TYPES.includes(file.type)) {
      this.imageError.set('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('The image is too large. Please choose one under 5 MB.');
      return;
    }
    this.releasePreview();
    this.imageError.set(null);
    this.previewFailed.set(false);
    this.imageFile.set(file);
    this.imageFileUrl.set(URL.createObjectURL(file));
  }

  private releasePreview(): void {
    const url = this.imageFileUrl();
    if (url) URL.revokeObjectURL(url);
    this.imageFileUrl.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) this.closed.emit();
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saveError.set(null);
    const file = this.imageFile();
    this.uploading.set(!!file);
    const imageUrl$: Observable<string | null> = file ? this.pastries.uploadImage(file) : of(v.imageUrl.trim() || null);
    imageUrl$
      .pipe(
        switchMap((imageUrl) => {
          this.uploading.set(false);
          const body = {
            name: v.name.trim(),
            categoryId: v.categoryId,
            price: Number(v.price),
            description: v.description.trim() || null,
            imageUrl,
            isFeatured: v.isFeatured,
            isAvailable: v.isAvailable,
          };
          const existing = this.pastry();
          return existing ? this.pastries.updatePastry(existing.id, body) : this.pastries.createPastry(body);
        }),
      )
      .subscribe({
        next: (created) => this.saved.emit(created),
        error: (err: unknown) => {
          this.saving.set(false);
          this.uploading.set(false);
          this.saveError.set(apiErrorMessage(err, 'The pastry could not be saved. Please check the details and try again.'));
        },
      });
  }
}
