import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ConfirmDialog } from '../../components/confirm-dialog/confirm-dialog';
import { PastryForm } from '../../components/pastry-form/pastry-form';
import { Pastry } from '../../models/pastry';
import { VndPipe } from '../../pipes/vnd.pipe';
import { apiErrorMessage } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { PastryService } from '../../services/pastry.service';
import { RowId, RowSelection, deleteEach } from '../../services/row-selection';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-admin-pastries',
  imports: [VndPipe, PastryForm, ConfirmDialog],
  templateUrl: './admin-pastries.html',
  styleUrl: './admin-pastries.scss',
})
export class AdminPastries implements OnInit {
  private readonly pastryService = inject(PastryService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly pastries = signal<Pastry[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formOpen = signal(false);
  protected readonly highlightId = signal<string | number | null>(null);

  protected readonly canCreate = computed(() => this.auth.user()?.permissions.includes('pastries.create') ?? false);
  protected readonly canDelete = computed(() => this.auth.user()?.permissions.includes('pastries.delete') ?? false);

  protected readonly selection = new RowSelection(() => this.pastries().map((p) => p.id));
  protected readonly pendingDelete = signal<RowId[] | null>(null);
  protected readonly deleting = signal(false);

  protected readonly deleteMessage = computed(() => {
    const ids = this.pendingDelete() ?? [];
    if (ids.length === 1) {
      const name = this.pastries().find((p) => p.id === ids[0])?.name ?? 'this pastry';
      return `“${name}” will be removed from the menu. This can't be undone.`;
    }
    return `${ids.length} pastries will be removed from the menu. This can't be undone.`;
  });
  protected readonly availableCount = computed(() => this.pastries().filter((p) => p.isAvailable).length);

  ngOnInit(): void {
    this.auth.refreshProfile().subscribe({ error: () => undefined });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.pastryService.getAllPastries().subscribe({
      next: (pastries) => {
        this.pastries.set([...pastries].sort((a, b) => a.categoryName.localeCompare(b.categoryName) || a.name.localeCompare(b.name)));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(apiErrorMessage(err, "We couldn't load the pastries."));
        this.loading.set(false);
      },
    });
  }

  onSaved(pastry: Pastry): void {
    this.formOpen.set(false);
    this.pastries.update((list) => [pastry, ...list.filter((p) => p.id !== pastry.id)]);
    this.highlightId.set(pastry.id);
    setTimeout(() => this.highlightId.set(null), 2500);
    this.toast.success('Pastry has been created successfully');
  }

  askDelete(ids: RowId[]): void {
    if (ids.length > 0) this.pendingDelete.set(ids);
  }

  confirmDelete(): void {
    const ids = this.pendingDelete();
    if (!ids) return;
    this.deleting.set(true);
    deleteEach(ids, (id) => this.pastryService.deletePastry(id), "The pastry couldn't be deleted.").subscribe((outcome) => {
      this.pastries.update((list) => list.filter((p) => !outcome.deleted.includes(p.id)));
      this.selection.remove(outcome.deleted);
      this.deleting.set(false);
      this.pendingDelete.set(null);
      if (outcome.deleted.length === 1) this.toast.success('Pastry has been deleted');
      else if (outcome.deleted.length > 1) this.toast.success(`${outcome.deleted.length} pastries have been deleted`);
      for (const failure of outcome.failed) {
        const name = this.pastries().find((p) => p.id === failure.id)?.name;
        this.toast.error(name ? `${name}: ${failure.message}` : failure.message);
      }
    });
  }
}
