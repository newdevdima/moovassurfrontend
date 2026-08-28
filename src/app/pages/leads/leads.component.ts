import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import {
  Lead,
  LeadsFilters,
  LeadsService,
  LeadsStats,
  LEAD_STATUSES,
  Pagination,
} from '../../services/leads.service';
import { AuthService } from '../../services/auth.service';

const STATUS_LABELS: Record<string, string> = {
  NOUVEAU: 'Nouveau',
  CONTACTE: 'Contacté',
  EN_COURS: 'En cours',
  CONVERTI: 'Converti',
  PERDU: 'Perdu',
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  NOUVEAU: 'badge--neutral',
  CONTACTE: 'badge--warning',
  EN_COURS: 'badge--warning',
  CONVERTI: 'badge--success',
  PERDU: 'badge--danger',
};

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="layout">
      <aside class="sidebar">
        <div class="sidebar__brand">
          <span class="mark"></span>
          <div>
            <strong>Moov Assur</strong>
            <div class="sub">Espace leads</div>
          </div>
        </div>
        <nav class="sidebar__nav">
          <span class="nav-item nav-item--active">Leads</span>
        </nav>
        <button class="btn logout" (click)="logout()">Se déconnecter</button>
      </aside>

      <main class="main">
        <!-- Pipeline signature strip -->
        <section class="pipeline card">
          <div class="pipeline__head">
            <div>
              <h2>Pipeline des leads</h2>
              <p class="muted">{{ stats()?.total ?? 0 }} au total · {{ stats()?.today ?? 0 }} aujourd'hui · {{ stats()?.last7days ?? 0 }} sur 7 jours</p>
            </div>
          </div>
          <div class="pipeline__bar" *ngIf="stats() as s">
            @for (seg of s.byStatut; track seg.statut) {
              <button
                class="pipeline__seg"
                [style.flexGrow]="seg.count"
                [class.pipeline__seg--active]="filters.statut === seg.statut"
                [title]="(statusLabel(seg.statut)) + ' — ' + seg.count"
                (click)="toggleStatutFilter(seg.statut)"
              >
                <span class="pipeline__count">{{ seg.count }}</span>
                <span class="pipeline__label">{{ statusLabel(seg.statut) }}</span>
              </button>
            }
          </div>
        </section>

        <!-- Filters -->
        <section class="filters card">
          <input
            class="filters__search"
            type="text"
            placeholder="Rechercher (nom, email, téléphone)…"
            [(ngModel)]="filters.search"
            (ngModelChange)="onSearchChange()"
          />

          <select [(ngModel)]="filters.statut" (ngModelChange)="reload(true)">
            <option value="">Tous les statuts</option>
            @for (st of statuses; track st) {
              <option [value]="st">{{ statusLabel(st) }}</option>
            }
          </select>

          <select [(ngModel)]="filters.type_assurance" (ngModelChange)="reload(true)">
            <option value="">Toutes les assurances</option>
            @for (t of typeOptions(); track t) {
              <option [value]="t">{{ t }}</option>
            }
          </select>

          <button class="btn" (click)="resetFilters()">Réinitialiser</button>
        </section>

        <!-- Table -->
        <section class="card table-wrap">
          @if (loading()) {
            <div class="state">Chargement…</div>
          } @else if (error()) {
            <div class="state state--error">{{ error() }}</div>
          } @else if (leads().length === 0) {
            <div class="state">Aucun lead ne correspond à ces filtres.</div>
          } @else {
            <table>
              <thead>
                <tr>
                  <th (click)="sortBy('nom')" class="sortable">Contact</th>
                  <th>Coordonnées</th>
                  <th (click)="sortBy('type_assurance')" class="sortable">Assurance</th>
                  <th (click)="sortBy('statut')" class="sortable">Statut</th>
                  <th (click)="sortBy('created_at')" class="sortable">Reçu le</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (lead of leads(); track lead.id) {
                  <tr class="row" (click)="toggleExpand(lead.id)">
                    <td>
                      <div class="contact">
                        <strong>{{ lead.prenom }} {{ lead.nom }}</strong>
                        <span class="muted">#{{ lead.id }} · {{ lead.source || 'site_web' }}</span>
                      </div>
                    </td>
                    <td class="mono small">
                      <div>{{ lead.email }}</div>
                      <div>{{ lead.indicatif }} {{ lead.telephone }}</div>
                    </td>
                    <td>{{ lead.type_assurance || '—' }}</td>
                    <td (click)="$event.stopPropagation()">
                      <select
                        class="badge-select"
                        [ngClass]="badgeClass(lead.statut)"
                        [(ngModel)]="lead.statut"
                        (ngModelChange)="changeStatus(lead, $event)"
                      >
                        @for (st of statuses; track st) {
                          <option [value]="st">{{ statusLabel(st) }}</option>
                        }
                      </select>
                    </td>
                    <td class="mono small">{{ formatDate(lead.created_at) }}</td>
                    <td (click)="$event.stopPropagation()">
                      <button class="btn btn--danger btn--sm" (click)="deleteLead(lead)">Suppr.</button>
                    </td>
                  </tr>
                  @if (expandedId() === lead.id) {
                    <tr class="detail-row">
                      <td colspan="6">
                        <div class="detail">
                          @if (lead.description) {
                            <div class="detail__block">
                              <span class="detail__label">Message</span>
                              <p>{{ lead.description }}</p>
                            </div>
                          }
                          @if (lead.extra_data && objectKeys(lead.extra_data).length) {
                            <div class="detail__block">
                              <span class="detail__label">Détails du formulaire</span>
                              <pre class="mono">{{ formatExtra(lead.extra_data) }}</pre>
                            </div>
                          }
                          <div class="detail__block">
                            <span class="detail__label">Agent assigné</span>
                            <input
                              type="text"
                              [(ngModel)]="lead.agent"
                              placeholder="Nom de l'agent"
                              (change)="changeAgent(lead)"
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>

            <div class="pager" *ngIf="pagination() as p">
              <span class="muted">Page {{ p.page }} / {{ p.totalPages }} · {{ p.total }} leads</span>
              <div class="pager__controls">
                <button class="btn btn--sm" [disabled]="p.page <= 1" (click)="goToPage(p.page - 1)">←</button>
                <button class="btn btn--sm" [disabled]="p.page >= p.totalPages" (click)="goToPage(p.page + 1)">→</button>
              </div>
            </div>
          }
        </section>
      </main>
    </div>
  `,
  styles: [`
    .layout { display: flex; min-height: 100vh; }

    .sidebar {
      width: 220px;
      flex-shrink: 0;
      background: var(--ink-900);
      color: var(--paper-000);
      padding: 24px 18px;
      display: flex;
      flex-direction: column;
      gap: 32px;
    }
    .sidebar__brand { display: flex; align-items: center; gap: 10px; }
    .sidebar__brand .mark { width: 8px; height: 26px; background: var(--accent); border-radius: 2px; }
    .sidebar__brand .sub { font-size: 12px; opacity: 0.65; }
    .sidebar__nav { display: flex; flex-direction: column; gap: 4px; flex: 1; }
    .nav-item {
      padding: 8px 10px;
      border-radius: var(--radius);
      font-size: 13px;
      font-weight: 500;
      opacity: 0.75;
    }
    .nav-item--active { background: rgba(255,255,255,0.08); opacity: 1; }
    .logout {
      background: transparent;
      border-color: rgba(255,255,255,0.25);
      color: var(--paper-000);
    }
    .logout:hover { background: rgba(255,255,255,0.08); }

    .main {
      flex: 1;
      padding: 28px 32px 48px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 1180px;
    }

    .card { padding: 20px; }

    .pipeline__head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; }
    .muted { color: var(--ink-700); font-size: 12.5px; margin: 4px 0 0; }
    .pipeline__bar {
      display: flex;
      gap: 3px;
      height: 54px;
    }
    .pipeline__seg {
      flex-grow: 1;
      flex-basis: 0;
      min-width: 64px;
      border: none;
      border-radius: 4px;
      background: var(--neutral-bg);
      color: var(--ink-800);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    .pipeline__seg:hover { filter: brightness(0.96); }
    .pipeline__seg--active { outline: 2px solid var(--ink-800); outline-offset: -2px; }
    .pipeline__count { font-family: var(--font-display); font-weight: 700; font-size: 16px; }
    .pipeline__label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; opacity: 0.75; }

    .filters {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      padding: 14px 20px;
    }
    .filters__search { flex: 1; min-width: 220px; }
    .filters input, .filters select {
      border: 1px solid var(--line-strong);
      border-radius: var(--radius);
      padding: 8px 10px;
    }

    .table-wrap { padding: 0; overflow: hidden; }
    table { width: 100%; border-collapse: collapse; }
    thead th {
      text-align: left;
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ink-700);
      padding: 12px 16px;
      border-bottom: 1px solid var(--line);
      background: var(--paper-100);
    }
    th.sortable { cursor: pointer; }
    td { padding: 12px 16px; border-bottom: 1px solid var(--line); vertical-align: top; font-size: 13px; }
    .row { cursor: pointer; }
    .row:hover { background: var(--paper-100); }
    .contact { display: flex; flex-direction: column; gap: 2px; }
    .small { font-size: 12px; }

    .badge-select {
      border: none;
      border-radius: 999px;
      padding: 4px 10px 4px 8px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }
    .badge-select.badge--neutral { background: var(--neutral-bg); color: var(--neutral); }
    .badge-select.badge--warning { background: var(--warning-bg); color: var(--warning); }
    .badge-select.badge--success { background: var(--success-bg); color: var(--success); }
    .badge-select.badge--danger  { background: var(--danger-bg); color: var(--danger); }

    .btn--sm { padding: 5px 10px; font-size: 12px; }

    .detail-row td { background: var(--paper-100); }
    .detail { display: flex; flex-direction: column; gap: 14px; padding: 6px 4px; }
    .detail__block { display: flex; flex-direction: column; gap: 6px; }
    .detail__label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-700); font-weight: 600; }
    .detail pre {
      background: var(--paper-000);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 10px 12px;
      font-size: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
    }
    .detail input {
      max-width: 280px;
      border: 1px solid var(--line-strong);
      border-radius: var(--radius);
      padding: 7px 10px;
    }

    .state { padding: 48px 20px; text-align: center; color: var(--ink-700); }
    .state--error { color: var(--danger); }

    .pager {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 16px;
    }
    .pager__controls { display: flex; gap: 8px; }
  `],
})
export class LeadsComponent implements OnInit {
  statuses = LEAD_STATUSES;
  leads = signal<Lead[]>([]);
  pagination = signal<Pagination | null>(null);
  stats = signal<LeadsStats | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  expandedId = signal<number | null>(null);

  filters: LeadsFilters & { search?: string } = {
    page: 1,
    limit: 20,
    statut: '',
    type_assurance: '',
    search: '',
    sortBy: 'created_at',
    sortDir: 'desc',
  };

  private searchSubject = new Subject<void>();

  constructor(
    private leadsService: LeadsService,
    private auth: AuthService,
    private router: Router
  ) {
    this.searchSubject.pipe(debounceTime(350)).subscribe(() => this.reload(true));
  }

  ngOnInit(): void {
    this.loadStats();
    this.reload();
  }

  typeOptions() {
    const s = this.stats();
    return s ? s.byType.map((t) => t.type_assurance) : [];
  }

  reload(resetPage = false): void {
    if (resetPage) this.filters.page = 1;
    this.loading.set(true);
    this.error.set(null);

    this.leadsService.list(this.filters).subscribe({
      next: (res) => {
        this.leads.set(res.data);
        this.pagination.set(res.pagination);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger les leads.');
        this.loading.set(false);
      },
    });
  }

  loadStats(): void {
    this.leadsService.stats().subscribe({ next: (s) => this.stats.set(s) });
  }

  onSearchChange(): void {
    this.searchSubject.next();
  }

  sortBy(column: string): void {
    if (this.filters.sortBy === column) {
      this.filters.sortDir = this.filters.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.filters.sortBy = column;
      this.filters.sortDir = 'desc';
    }
    this.reload();
  }

  toggleStatutFilter(statut: string): void {
    this.filters.statut = this.filters.statut === statut ? '' : statut;
    this.reload(true);
  }

  resetFilters(): void {
    this.filters = {
      page: 1,
      limit: 20,
      statut: '',
      type_assurance: '',
      search: '',
      sortBy: 'created_at',
      sortDir: 'desc',
    };
    this.reload();
  }

  goToPage(page: number): void {
    this.filters.page = page;
    this.reload();
  }

  toggleExpand(id: number): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  changeStatus(lead: Lead, statut: string): void {
    this.leadsService.updateStatus(lead.id, statut).subscribe({
      next: () => this.loadStats(),
      error: () => this.error.set("Échec de la mise à jour du statut."),
    });
  }

  changeAgent(lead: Lead): void {
    this.leadsService.assignAgent(lead.id, lead.agent || '').subscribe({
      error: () => this.error.set("Échec de l'assignation de l'agent."),
    });
  }

  deleteLead(lead: Lead): void {
    if (!confirm(`Supprimer le lead #${lead.id} (${lead.prenom} ${lead.nom}) ?`)) return;
    this.leadsService.remove(lead.id).subscribe({
      next: () => {
        this.leads.set(this.leads().filter((l) => l.id !== lead.id));
        this.loadStats();
      },
      error: () => this.error.set('Échec de la suppression.'),
    });
  }

  statusLabel(statut: string): string {
    return STATUS_LABELS[statut] || statut;
  }

  badgeClass(statut: string): string {
    return STATUS_BADGE_CLASS[statut] || 'badge--neutral';
  }

  formatDate(value: string): string {
    const d = new Date(value.replace(' ', 'T'));
    return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  objectKeys(obj: Record<string, unknown>): string[] {
    return Object.keys(obj);
  }

  formatExtra(obj: Record<string, unknown>): string {
    return JSON.stringify(obj, null, 2);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
