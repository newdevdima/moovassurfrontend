import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="screen">
      <div class="panel">
        <div class="brand">
          <span class="brand__mark"></span>
          <div>
            <h1>Moov Assur</h1>
            <p class="brand__sub">Espace leads — accès courtier</p>
          </div>
        </div>

        <form (ngSubmit)="submit()" class="form">
          <label>
            Email
            <input
              type="email"
              name="email"
              [(ngModel)]="email"
              required
              autocomplete="username"
              placeholder="admin@moov-assur.fr"
            />
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              name="password"
              [(ngModel)]="password"
              required
              autocomplete="current-password"
              placeholder="••••••••"
            />
          </label>

          @if (error()) {
            <p class="error">{{ error() }}</p>
          }

          <button type="submit" class="btn btn--primary" [disabled]="loading()">
            {{ loading() ? 'Connexion...' : 'Se connecter' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .screen {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background:
        radial-gradient(circle at 20% 20%, rgba(224,169,64,0.08), transparent 45%),
        var(--ink-900);
      padding: 24px;
    }
    .panel {
      width: 100%;
      max-width: 380px;
      background: var(--paper-000);
      border-radius: 8px;
      padding: 36px 32px;
      box-shadow: var(--shadow-md);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 28px;
    }
    .brand__mark {
      width: 10px;
      height: 32px;
      border-radius: 2px;
      background: var(--accent);
      flex-shrink: 0;
    }
    h1 { font-size: 20px; }
    .brand__sub { margin: 2px 0 0; font-size: 13px; color: var(--ink-700); }
    .form { display: flex; flex-direction: column; gap: 16px; }
    label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: var(--ink-800);
    }
    input {
      border: 1px solid var(--line-strong);
      border-radius: var(--radius);
      padding: 10px 12px;
      font-family: var(--font-body);
    }
    input:focus-visible { border-color: var(--ink-700); }
    .btn { width: 100%; padding: 10px 14px; margin-top: 4px; }
    .error {
      margin: 0;
      font-size: 13px;
      color: var(--danger);
      background: var(--danger-bg);
      padding: 8px 10px;
      border-radius: var(--radius);
    }
  `],
})
export class LoginComponent {
  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  constructor(private auth: AuthService, private router: Router) {}

  submit(): void {
    if (!this.email || !this.password) return;
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/leads']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.error || 'Connexion impossible.');
      },
    });
  }
}
