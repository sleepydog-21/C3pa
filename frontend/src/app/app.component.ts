import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatAssistantComponent } from './features/assistant-rag/chat-assistant.component';
import { ImageAnnotatorComponent } from './features/scientific-viewer/image-annotator.component';
import { ResourceUploaderComponent } from './features/resources/resource-uploader.component';
import { PaperLibraryComponent } from './features/library/paper-library.component';
import { PdfAnnotatorComponent } from './features/scientific-viewer/pdf-annotator.component';
import { StreamFeedComponent } from './features/feed/stream-feed.component';
import { DecisionsTasksComponent } from './features/decisions/decisions-tasks.component';
import { InvitationsManagerComponent } from './features/invitations/invitations-manager.component';
import { RegisterByInviteComponent } from './features/auth/register-by-invite.component';
import { WeeklyDigestComponent } from './features/digest/weekly-digest.component';
import { FloatingChatDockComponent } from './features/chat-dock/floating-chat-dock.component';
import { ScientificCalendarComponent } from './features/calendar/scientific-calendar.component';
import { ConsortiumAnalyticsComponent } from './features/analytics/consortium-analytics.component';
import { LoginComponent } from './features/auth/login.component';
import { AuthService } from './core/services/auth.service';
import { NotificationBellComponent } from './features/notifications/notification-bell.component';
import { C3paEcosystemComponent } from './features/ecosystem/c3pa-ecosystem.component';
import { TriageInboxComponent } from './features/triage/triage-inbox.component';
import { PersonalNotificationsComponent } from './features/notifications/personal-notifications.component';
import { ProjectPortalComponent } from './features/salud-metabolica/project-portal.component';
import { FactorNetworkComponent } from './features/salud-metabolica/factor-network.component';
import { QuestionnaireComponent } from './features/salud-metabolica/questionnaire.component';
import { CollaboratorsDirectoryComponent } from './features/directory/collaborators-directory.component';

type AppTab =
  | 'ecosystem'
  | 'project'
  | 'directory'
  | 'network'
  | 'questionnaire'
  | 'notifications'
  | 'triage'
  | 'feed'
  | 'decisions'
  | 'calendar'
  | 'analytics'
  | 'library'
  | 'pdf-viewer'
  | 'upload'
  | 'annotator'
  | 'rag'
  | 'invitations'
  | 'digest';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    C3paEcosystemComponent,
    ProjectPortalComponent,
    FactorNetworkComponent,
    QuestionnaireComponent,
    CollaboratorsDirectoryComponent,
    PersonalNotificationsComponent,
    TriageInboxComponent,
    ChatAssistantComponent,
    ImageAnnotatorComponent,
    ResourceUploaderComponent,
    PaperLibraryComponent,
    PdfAnnotatorComponent,
    StreamFeedComponent,
    DecisionsTasksComponent,
    InvitationsManagerComponent,
    RegisterByInviteComponent,
    WeeklyDigestComponent,
    FloatingChatDockComponent,
    ScientificCalendarComponent,
    ConsortiumAnalyticsComponent,
    LoginComponent,
    NotificationBellComponent
  ],
  template: `
    @if (!authService.isAuthenticated()) {
      <app-login />
    } @else {
      <div class="app-layout" (click)="closeMoreMenu()">
        <!-- Cabecera institucional Salud Metabólica · LNCC / C3-UNAM -->
        <header class="app-header">
          <div class="header-top-bar">
            <div class="header-left">
              <button
                type="button"
                class="logo"
                [class.active]="activeTab() === 'ecosystem'"
                (click)="goTo('ecosystem')"
                title="Ir a Inicio"
              >
                <img src="assets/img/logo_c3.png" alt="C3" class="brand-logo" />
                <img src="assets/img/logo_lncc.png" alt="LNCC" class="brand-logo" />
                <span class="brand-name">Salud Metabólica</span>
              </button>
              <span class="project-tag">LNCC · C3-UNAM</span>
            </div>

            <div class="header-right">
              <app-notification-bell (navigateTab)="onNavigateTab($event)" />
              <div class="user-chip" [title]="'Sesión activa: ' + (authService.currentUser()?.email || '')">
                <img
                  *ngIf="authService.currentUser()?.avatar_url"
                  [src]="authService.currentUser()?.avatar_url"
                  class="user-avatar-img"
                  alt="Avatar"
                />
                <span class="user-avatar" *ngIf="!authService.currentUser()?.avatar_url">
                  {{ authService.currentUser()?.role === 'ADMIN' ? 'CO' : 'IN' }}
                </span>
                <div class="user-text">
                  <span class="user-name">{{ authService.currentUser()?.full_name || 'Investigador' }}</span>
                  <span class="user-role">{{ authService.currentUser()?.institution_name || authService.currentUser()?.role || 'Miembro' }}</span>
                </div>
              </div>
              <button type="button" class="btn-logout" (click)="authService.logout()" title="Cerrar sesión">
                Salir
              </button>
            </div>
          </div>

          <!-- Navegación principal limpia -->
          <div class="header-nav-bar">
            <nav class="nav-tabs" aria-label="Navegación principal">
              <button type="button" [class.active]="activeTab() === 'project'" (click)="goTo('project')">
                El proyecto
              </button>
              <button type="button" [class.active]="activeTab() === 'feed'" (click)="goTo('feed')">
                Foro
              </button>
              <button type="button" [class.active]="activeTab() === 'directory'" (click)="goTo('directory')">
                Colaboradores
              </button>
              <button
                type="button"
                [class.active]="activeTab() === 'library' || activeTab() === 'pdf-viewer' || activeTab() === 'upload' || activeTab() === 'annotator'"
                (click)="goTo('library')"
              >
                Biblioteca
              </button>
              <button type="button" [class.active]="activeTab() === 'network'" (click)="goTo('network')">
                Red de factores
              </button>
              <button type="button" [class.active]="activeTab() === 'decisions'" (click)="goTo('decisions')">
                Acuerdos
              </button>
              <button type="button" [class.active]="activeTab() === 'calendar'" (click)="goTo('calendar')">
                Calendario
              </button>
              <button type="button" [class.active]="activeTab() === 'triage'" (click)="goTo('triage')">
                Pendientes
              </button>
              <button type="button" [class.active]="activeTab() === 'rag'" (click)="goTo('rag')">
                Asistente
              </button>
              <button type="button" [class.active]="activeTab() === 'analytics'" (click)="goTo('analytics')">
                Métricas
              </button>

              <!-- Menú desplegable "Más" -->
              <div class="more-menu-wrap" (click)="$event.stopPropagation()">
                <button
                  type="button"
                  class="more-trigger"
                  [class.active]="activeTab() === 'questionnaire' || activeTab() === 'digest' || activeTab() === 'invitations'"
                  (click)="moreMenuOpen.set(!moreMenuOpen())"
                >
                  Más ▾
                </button>
                @if (moreMenuOpen()) {
                  <div class="more-dropdown">
                    <button type="button" [class.active]="activeTab() === 'questionnaire'" (click)="goTo('questionnaire')">
                      Cuestionario y respuestas
                    </button>
                    <button type="button" [class.active]="activeTab() === 'digest'" (click)="goTo('digest')">
                      Boletín semanal
                    </button>
                    <button type="button" [class.active]="activeTab() === 'invitations'" (click)="goTo('invitations')">
                      Invitaciones
                    </button>
                  </div>
                }
              </div>
            </nav>
          </div>
        </header>

        <!-- Banner de Notificación Global de Registro -->
        <div *ngIf="registeredUserNotification()" class="welcome-toast-bar">
          <span>{{ registeredUserNotification() }}</span>
          <button type="button" (click)="registeredUserNotification.set(null)" class="btn-dismiss-toast">✕</button>
        </div>

        <!-- Contenido Principal Dinámico -->
        <main class="main-content" [class.wide-viewer-mode]="activeTab() === 'pdf-viewer' || activeTab() === 'network'">
          @switch (activeTab()) {
            @case ('ecosystem') {
              <section class="tab-pane">
                <app-c3pa-ecosystem
                  (navigateTab)="onNavigateTab($event)"
                  (openPaper)="handleOpenPaper($event)"
                />
              </section>
            }
            @case ('project') {
              <section class="tab-pane">
                <app-project-portal (navigateTab)="onNavigateTab($event)" />
              </section>
            }
            @case ('directory') {
              <section class="tab-pane">
                <app-collaborators-directory />
              </section>
            }
            @case ('network') {
              <section class="tab-pane">
                <app-factor-network (navigateTab)="onNavigateTab($event)" />
              </section>
            }
            @case ('questionnaire') {
              <section class="tab-pane">
                <app-questionnaire />
              </section>
            }
            @case ('notifications') {
              <section class="tab-pane">
                <app-personal-notifications (navigateTab)="onNavigateTab($event)" />
              </section>
            }
            @case ('triage') {
              <section class="tab-pane">
                <app-triage-inbox />
              </section>
            }
            @case ('feed') {
              <section class="tab-pane">
                <app-stream-feed />
              </section>
            }
            @case ('decisions') {
              <section class="tab-pane">
                <app-decisions-tasks />
              </section>
            }
            @case ('calendar') {
              <section class="tab-pane">
                <app-scientific-calendar />
              </section>
            }
            @case ('analytics') {
              <section class="tab-pane">
                <app-consortium-analytics />
              </section>
            }
            @case ('library') {
              <section class="tab-pane">
                <app-paper-library
                  (openPaper)="handleOpenPaper($event)"
                  (uploadArticles)="activeTab.set('upload')"
                  (openNetwork)="activeTab.set('network')"
                />
              </section>
            }
            @case ('pdf-viewer') {
              <section class="tab-pane full-height-pane">
                <app-pdf-annotator
                  [paperId]="selectedPaperId()"
                  [paperTitle]="selectedPaperTitle()"
                  [paperAuthors]="selectedPaperAuthors()"
                />
              </section>
            }
            @case ('upload') {
              <section class="tab-pane">
                <app-resource-uploader (navigateToLibrary)="activeTab.set('library')" />
              </section>
            }
            @case ('rag') {
              <section class="tab-pane">
                <div class="pane-header">
                  <h2>Asistente del Consorcio</h2>
                  <p>Consulta artículos indexados, discusiones del foro y acuerdos de Salud Metabólica.</p>
                </div>
                <app-chat-assistant />
              </section>
            }
            @case ('annotator') {
              <section class="tab-pane">
                <div class="pane-header">
                  <h2>Visor de Imágenes</h2>
                  <p>Anotaciones sobre figuras, gráficas e imágenes científicas.</p>
                </div>
                <app-image-annotator />
              </section>
            }
            @case ('invitations') {
              <section class="tab-pane">
                <app-invitations-manager />
              </section>
            }
            @case ('digest') {
              <section class="tab-pane">
                <app-weekly-digest />
              </section>
            }
          }

          <!-- Modal Flotante de Registro Asistido por Invitación -->
          <app-register-by-invite
            *ngIf="activeInviteToken()"
            [token]="activeInviteToken()!"
            (onCancel)="activeInviteToken.set(null)"
            (onSuccess)="handleRegisterSuccess($event)"
          />
        </main>

        <!-- Bandeja Flotante de Chats (Chats directos y Asistente rápido) -->
        <app-floating-chat-dock />
      </div>
    }
  `,
  styles: [`
    .app-layout {
      min-height: 100vh;
      background: var(--sm-bg, #F3F6F5);
      color: var(--sm-ink, #17262E);
      font-family: var(--sm-sans, 'IBM Plex Sans', sans-serif);
      display: flex;
      flex-direction: column;
    }
    .app-header {
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(6px);
      border-bottom: 1px solid var(--sm-line, #C9D5D6);
      position: sticky;
      top: 0;
      z-index: 100;
      display: flex;
      flex-direction: column;
    }
    .header-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 22px;
      min-height: 52px;
      border-bottom: 1px solid #E4ECEC;
      background: #ffffff;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      cursor: pointer;
      user-select: none;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 7px;
      padding: 4px 10px 4px 6px;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .logo:hover {
      background: var(--sm-bg, #F3F6F5);
      border-color: var(--sm-line, #C9D5D6);
    }
    .logo.active {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
    }
    .brand-logo {
      height: 26px;
      width: auto;
      object-fit: contain;
    }
    .brand-name {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 600;
      font-size: 1.12rem;
      color: var(--sm-ink, #17262E);
      letter-spacing: -0.01em;
    }
    .project-tag {
      font-size: 0.78rem;
      color: var(--sm-muted, #55666D);
      border-left: 1px solid var(--sm-line, #C9D5D6);
      padding-left: 12px;
      font-weight: 500;
    }
    .header-nav-bar {
      display: flex;
      align-items: center;
      padding: 0 18px;
      min-height: 44px;
      background: var(--sm-bg, #F3F6F5);
    }
    .nav-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
      width: 100%;
      padding: 4px 0;
    }
    .nav-tabs button {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: transparent;
      border: 1px solid transparent;
      color: var(--sm-muted, #55666D);
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.14s ease;
      font-family: inherit;
    }
    .nav-tabs button:hover {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-ink, #17262E);
    }
    .nav-tabs button.active {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      font-weight: 600;
    }
    .more-menu-wrap {
      position: relative;
      display: inline-block;
    }
    .more-dropdown {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      min-width: 210px;
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      box-shadow: 0 12px 28px rgba(23, 38, 46, 0.14);
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      z-index: 200;
    }
    .more-dropdown button {
      width: 100%;
      justify-content: flex-start;
      padding: 8px 11px;
      font-size: 0.84rem;
    }
    .welcome-toast-bar {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      padding: 10px 24px;
      font-size: 0.88rem;
      font-weight: 600;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .btn-dismiss-toast {
      background: transparent;
      border: none;
      color: var(--sm-teal-soft, #DCEAEC);
      font-size: 1rem;
      cursor: pointer;
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .user-chip {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 4px 11px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 7px;
    }
    .user-avatar-img {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--sm-line, #C9D5D6);
    }
    .btn-logout {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-muted, #55666D);
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .btn-logout:hover {
      background: #fef2f2;
      border-color: #fca5a5;
      color: #991b1b;
    }
    .user-avatar { font-size: 18px; }
    .user-text { display: flex; flex-direction: column; }
    .user-name { font-size: 0.82rem; font-weight: 600; color: var(--sm-ink, #17262E); }
    .user-role { font-size: 0.7rem; color: var(--sm-teal, #0E5A6B); font-weight: 600; }
    .main-content {
      flex: 1;
      padding: 22px 28px;
      max-width: 1320px;
      margin: 0 auto;
      width: 100%;
      box-sizing: border-box;
    }
    .main-content.wide-viewer-mode {
      max-width: 100% !important;
      padding: 12px 20px !important;
    }
    .tab-pane {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .tab-pane.full-height-pane {
      height: 100%;
      flex: 1;
      gap: 0;
    }
    .pane-header h2 {
      margin: 0 0 4px 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.55rem;
      color: var(--sm-ink, #17262E);
      font-weight: 500;
    }
    .pane-header p {
      margin: 0;
      color: var(--sm-muted, #55666D);
      font-size: 0.9rem;
    }
  `]
})
export class AppComponent {
  authService = inject(AuthService);
  activeTab = signal<AppTab>('ecosystem');
  moreMenuOpen = signal<boolean>(false);

  selectedPaperId = signal<string>('paper-1');
  selectedPaperTitle = signal<string>('Síntesis y Caracterización de Nanocelulosa Bacteriana Modificada');
  selectedPaperAuthors = signal<string>('C. Méndez, E. Ramos, F. Soto (2026)');

  activeInviteToken = signal<string | null>(null);
  registeredUserNotification = signal<string | null>(null);

  goTo(tab: AppTab): void {
    this.activeTab.set(tab);
    this.moreMenuOpen.set(false);
  }

  closeMoreMenu(): void {
    if (this.moreMenuOpen()) {
      this.moreMenuOpen.set(false);
    }
  }

  onNavigateTab(tab: string): void {
    const valid: AppTab[] = [
      'ecosystem', 'project', 'directory', 'network', 'questionnaire',
      'notifications', 'triage', 'feed', 'decisions',
      'calendar', 'analytics', 'library', 'pdf-viewer',
      'upload', 'annotator', 'rag', 'invitations', 'digest'
    ];
    if (valid.includes(tab as AppTab)) {
      this.activeTab.set(tab as AppTab);
      this.moreMenuOpen.set(false);
    }
  }

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('navigate-to-tab', (e: any) => {
        if (e.detail) {
          this.onNavigateTab(e.detail);
        }
      });

      window.addEventListener('open-invite-registration', (e: any) => {
        if (e.detail?.token) {
          this.activeInviteToken.set(e.detail.token);
        }
      });

      window.addEventListener('navigate-to-deep-link', (e: any) => {
        const source = e.detail;
        if (!source) return;

        if (source.target_tab) {
          this.onNavigateTab(source.target_tab);
        }

        if (source.target_tab === 'pdf-viewer') {
          if (source.item_id === 'paper-2') {
            this.selectedPaperId.set('paper-2');
            this.selectedPaperTitle.set('Evaluación de Citotoxicidad Celular en Andamios Porosos 3D');
            this.selectedPaperAuthors.set('S. Hernández, G. Vargas (2026)');
          } else {
            this.selectedPaperId.set('paper-1');
            this.selectedPaperTitle.set('Síntesis y Caracterización de Nanocelulosa Bacteriana Modificada');
            this.selectedPaperAuthors.set('C. Méndez, E. Ramos, F. Soto (2026)');
          }
        }
      });

      const urlParams = new URLSearchParams(window.location.search);
      const inviteTok = urlParams.get('invite_token');
      if (inviteTok) {
        this.activeInviteToken.set(inviteTok);
      }
    }
  }

  handleOpenPaper(paper: any) {
    if (paper) {
      this.selectedPaperId.set(paper.id);
      this.selectedPaperTitle.set(paper.title);
      this.selectedPaperAuthors.set(paper.metadata?.authors || 'Salud Metabólica · LNCC');
      this.activeTab.set('pdf-viewer');
    }
  }

  handleRegisterSuccess(user: any) {
    this.activeInviteToken.set(null);
    this.registeredUserNotification.set(`Bienvenido(a) ${user.full_name}. Tu cuenta en Salud Metabólica está activa.`);
    this.activeTab.set('ecosystem');
    setTimeout(() => {
      this.registeredUserNotification.set(null);
    }, 6000);
  }
}
