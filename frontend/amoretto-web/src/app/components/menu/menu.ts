import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Category, Pastry } from '../../models/pastry';
import { PastryService } from '../../services/pastry.service';
import { PastryCard } from '../pastry-card/pastry-card';

@Component({
  selector: 'app-menu',
  imports: [PastryCard],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class Menu implements OnInit {
  private readonly pastryService = inject(PastryService);

  protected readonly pastries = signal<Pastry[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly selected = signal<string>('all');

  protected readonly visible = computed(() => {
    const slug = this.selected();
    const all = this.pastries();
    if (slug === 'all') return all;
    const category = this.categories().find((c) => c.slug === slug);
    return category ? all.filter((p) => p.categoryId === category.id) : all;
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({ pastries: this.pastryService.getPastries(), categories: this.pastryService.getCategories() }).subscribe({
      next: ({ pastries, categories }) => {
        this.pastries.set(pastries);
        this.categories.set(categories);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  select(slug: string): void {
    this.selected.set(slug);
  }
}
