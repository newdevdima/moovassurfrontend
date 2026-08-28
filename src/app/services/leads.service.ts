import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Lead {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  indicatif: string | null;
  telephone: string;
  type_assurance: string | null;
  description: string | null;
  agent: string | null;
  statut: string;
  extra_data: Record<string, unknown> | null;
  source: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LeadsResponse {
  data: Lead[];
  pagination: Pagination;
}

export interface LeadsFilters {
  page?: number;
  limit?: number;
  statut?: string;
  type_assurance?: string;
  source?: string;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface LeadsStats {
  total: number;
  today: number;
  last7days: number;
  byStatut: { statut: string; count: number }[];
  byType: { type_assurance: string; count: number }[];
}

export const LEAD_STATUSES = ['NOUVEAU', 'CONTACTE', 'EN_COURS', 'CONVERTI', 'PERDU'] as const;

@Injectable({ providedIn: 'root' })
export class LeadsService {
  private base = `${environment.apiUrl}/leads`;

  constructor(private http: HttpClient) {}

  list(filters: LeadsFilters): Observable<LeadsResponse> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http.get<LeadsResponse>(this.base, { params });
  }

  stats(): Observable<LeadsStats> {
    return this.http.get<LeadsStats>(`${this.base}/stats/summary`);
  }

  updateStatus(id: number, statut: string): Observable<{ data: Lead }> {
    return this.http.patch<{ data: Lead }>(`${this.base}/${id}`, { statut });
  }

  assignAgent(id: number, agent: string): Observable<{ data: Lead }> {
    return this.http.patch<{ data: Lead }>(`${this.base}/${id}`, { agent });
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
