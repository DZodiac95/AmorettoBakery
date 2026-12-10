import { computed, signal } from '@angular/core';
import { Observable, catchError, concatMap, from, map, of, toArray } from 'rxjs';
import { apiErrorMessage } from './api-error';

export type RowId = string | number;

export class RowSelection {
  private readonly ids = signal<ReadonlySet<RowId>>(new Set());

  constructor(private readonly allIds: () => RowId[]) {}

  readonly count = computed(() => this.ids().size);
  readonly selectedIds = computed(() => [...this.ids()]);
  readonly allSelected = computed(() => {
    const all = this.allIds();
    return all.length > 0 && all.every((id) => this.ids().has(id));
  });
  readonly someSelected = computed(() => this.count() > 0 && !this.allSelected());

  has(id: RowId): boolean {
    return this.ids().has(id);
  }

  toggle(id: RowId): void {
    this.ids.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  toggleAll(): void {
    this.ids.set(this.allSelected() ? new Set() : new Set(this.allIds()));
  }

  remove(ids: RowId[]): void {
    this.ids.update((set) => new Set([...set].filter((id) => !ids.includes(id))));
  }

  clear(): void {
    this.ids.set(new Set());
  }
}

export interface DeleteOutcome {
  deleted: RowId[];
  failed: { id: RowId; message: string }[];
}

export function deleteEach(
  ids: RowId[],
  deleteOne: (id: RowId) => Observable<unknown>,
  fallbackMessage: string,
): Observable<DeleteOutcome> {
  return from(ids).pipe(
    concatMap((id) =>
      deleteOne(id).pipe(
        map(() => ({ id, message: null as string | null })),
        catchError((err: unknown) => of({ id, message: apiErrorMessage(err, fallbackMessage) })),
      ),
    ),
    toArray(),
    map((results) => ({
      deleted: results.filter((r) => r.message === null).map((r) => r.id),
      failed: results.filter((r) => r.message !== null).map((r) => ({ id: r.id, message: r.message! })),
    })),
  );
}
