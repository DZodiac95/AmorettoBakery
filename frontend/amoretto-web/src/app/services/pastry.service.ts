import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Category, NewPastry, Pastry } from '../models/pastry';

@Injectable({ providedIn: 'root' })
export class PastryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getPastries(): Observable<Pastry[]> {
    return this.http.get<Pastry[]>(`${this.baseUrl}/pastries`);
  }

  getAllPastries(): Observable<Pastry[]> {
    return this.http.get<Pastry[]>(`${this.baseUrl}/pastries?includeUnavailable=true`);
  }

  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.baseUrl}/categories`);
  }

  uploadImage(file: File): Observable<string> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<{ url: string }>(`${this.baseUrl}/pastries/images`, body).pipe(map((r) => r.url));
  }

  updatePastry(id: string | number, pastry: NewPastry): Observable<Pastry> {
    return this.http.put<Pastry>(`${this.baseUrl}/pastries/${id}`, pastry);
  }

  deletePastry(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/pastries/${id}`);
  }

  createPastry(pastry: NewPastry): Observable<Pastry> {
    return this.http.post<Pastry>(`${this.baseUrl}/pastries`, pastry);
  }
}
