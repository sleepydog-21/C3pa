import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper">
      <div class="login-container">
        <div class="login-card">
          <div class="login-header">
            <div class="logos-row">
              <img src="assets/img/logo_c3.png" alt="C3-UNAM" class="inst-logo" />
              <img src="assets/img/logo_lncc.png" alt="LNCC" class="inst-logo" />
            </div>
            <p class="eyebrow">Laboratorio Nacional de Ciencias de la Complejidad · C3-UNAM</p>
            <h1 class="logo-title">Megaproyecto de Salud Metabólica</h1>
            <p class="tagline">
              Inicia sesión con tu cuenta habitual del sitio LNCC / C3-UNAM.
            </p>
          </div>

          <div *ngIf="errorMessage()" class="alert-error">
            <span> {{ errorMessage() }}</span>
          </div>

          <form class="login-form" (ngSubmit)="handleLogin()">
            <div class="form-group">
              <label for="email">Usuario o correo de LNCC</label>
              <input
                id="email"
                type="text"
                [(ngModel)]="email"
                name="email"
                required
                placeholder="usuario o nombre@c3.unam.mx"
                autocomplete="username"
              />
            </div>

            <div class="form-group">
              <label for="password">Contraseña</label>
              <input
                id="password"
                type="password"
                [(ngModel)]="password"
                name="password"
                required
                placeholder="Ingresa tu contraseña"
                autocomplete="current-password"
              />
            </div>

            <button type="submit" class="btn-submit" [disabled]="isLoading()">
              <span *ngIf="!isLoading()">Entrar a la plataforma →</span>
              <span *ngIf="isLoading()">Verificando acceso...</span>
            </button>
          </form>

          <div class="divider">
            <span>Acceso rápido de prueba</span>
          </div>

          <div class="demo-accounts">
            <button
              type="button"
              class="btn-demo admin"
              (click)="quickLogin('admin@c3pa.org', 'admin')"
              [disabled]="isLoading()"
            >
              <div class="demo-info">
                <strong>Administrador / Coordinación</strong>
                <small>admin&#64;c3pa.org · LNCC / C3-UNAM</small>
              </div>
              <span class="demo-arrow">→</span>
            </button>

            <button
              type="button"
              class="btn-demo"
              (click)="quickLogin('elena.ramos@cinvestav.mx', 'c3pa')"
              [disabled]="isLoading()"
            >
              <div class="demo-info">
                <strong>Dra. Elena Ramos</strong>
                <small>INSP · Salud Pública</small>
              </div>
              <span class="demo-arrow">→</span>
            </button>

            <button
              type="button"
              class="btn-demo"
              (click)="quickLogin('carlos.mendez@unam.mx', 'c3pa')"
              [disabled]="isLoading()"
            >
              <div class="demo-info">
                <strong>Dr. Carlos Méndez</strong>
                <small>C3-UNAM · Sistemas Complejos</small>
              </div>
              <span class="demo-arrow">→</span>
            </button>
          </div>

          <div class="login-footer">
            <p>INSP · INCMNSZ · INMEGEN · CENAPRECE · C3-UNAM</p>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-wrapper {
      min-height: 100vh;
      background: var(--sm-bg, #F3F6F5);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px 20px;
      font-family: var(--sm-sans, 'IBM Plex Sans', sans-serif);
      color: var(--sm-ink, #17262E);
      box-sizing: border-box;
    }
    .login-container {
      width: 100%;
      max-width: 470px;
    }
    .login-card {
      background: var(--sm-surface, #FFFFFF);
      border-radius: 10px;
      padding: 34px 32px 28px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 4px solid var(--sm-teal, #0E5A6B);
      box-shadow: 0 10px 28px rgba(23, 38, 46, 0.07);
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .login-header {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .logos-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
      margin-bottom: 6px;
    }
    .inst-logo {
      height: 36px;
      width: auto;
      object-fit: contain;
    }
    .eyebrow {
      margin: 0;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      letter-spacing: 0.02em;
    }
    .logo-title {
      margin: 2px 0 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.75rem;
      font-weight: 500;
      line-height: 1.12;
      color: var(--sm-ink, #17262E);
      letter-spacing: -0.015em;
    }
    .tagline {
      margin: 2px 0 0;
      font-size: 0.88rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.45;
      max-width: 38ch;
    }
    .alert-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 0.85rem;
    }
    .login-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .form-group label {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--sm-ink, #17262E);
    }
    .form-group input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      background: #ffffff;
      color: var(--sm-ink, #17262E);
      font-size: 0.92rem;
      font-family: inherit;
    }
    .form-group input:focus {
      outline: none;
      border-color: var(--sm-teal, #0E5A6B);
      box-shadow: 0 0 0 3px rgba(14, 90, 107, 0.12);
    }
    .btn-submit {
      width: 100%;
      padding: 11px 16px;
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 0.93rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .btn-submit:hover:not(:disabled) {
      background: var(--sm-teal-deep, #0A4756);
    }
    .btn-submit:disabled {
      opacity: 0.65;
      cursor: wait;
    }
    .divider {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--sm-muted, #55666D);
      font-size: 0.78rem;
    }
    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--sm-line, #C9D5D6);
    }
    .demo-accounts {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .btn-demo {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 12px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      cursor: pointer;
      text-align: left;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .btn-demo:hover:not(:disabled) {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
    }
    .btn-demo.admin {
      border-left: 3px solid var(--sm-amber, #D9A21B);
    }
    .demo-info {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .demo-info strong {
      font-size: 0.85rem;
      color: var(--sm-ink, #17262E);
    }
    .demo-info small {
      font-size: 0.76rem;
      color: var(--sm-muted, #55666D);
    }
    .demo-arrow {
      color: var(--sm-teal, #0E5A6B);
      font-weight: 700;
    }
    .login-footer {
      border-top: 1px solid var(--sm-line, #C9D5D6);
      padding-top: 12px;
      text-align: center;
    }
    .login-footer p {
      margin: 0;
      font-size: 0.74rem;
      color: var(--sm-muted, #55666D);
      letter-spacing: 0.03em;
    }
  `]
})
export class LoginComponent {
  private authService = inject(AuthService);

  email = '';
  password = '';
  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  handleLogin(): void {
    if (!this.email.trim() || !this.password.trim()) {
      this.errorMessage.set('Ingresa tu usuario o correo de LNCC y tu contraseña.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.email.trim(), this.password.trim()).subscribe({
      next: () => {
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err?.error?.detail || 'Usuario, correo o contraseña incorrectos.');
      }
    });
  }

  quickLogin(email: string, password: string): void {
    this.email = email;
    this.password = password;
    this.handleLogin();
  }
}
