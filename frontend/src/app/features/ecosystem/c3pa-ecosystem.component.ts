import { Component, inject, signal, computed, output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VoiceInputBtnComponent } from '../../shared/components/voice-input-btn.component';
import { MentionFieldComponent } from '../../shared/components/mention-field.component';
import { AuthService } from '../../core/services/auth.service';
import { ResourceService, ScientificResource } from '../../core/services/resource.service';
import { DecisionService, DecisionItem, TaskItem } from '../../core/services/decision.service';
import { FeedService, PostItem } from '../../core/services/feed.service';
import { CalendarService, ScientificEvent } from '../../core/services/calendar.service';
import { TriageService, TriageItem } from '../../core/services/triage.service';
import { ChatDockService } from '../../core/services/chat-dock.service';
import { SaludMetabolicaService, SmPortalData } from '../../core/services/salud-metabolica.service';

type FeedFilter = 'active' | 'recent' | 'posts' | 'papers';

interface HomeFeedCard {
  kind: 'post' | 'paper';
  id: string;
  createdAt: number;
  activityScore: number;
  post?: PostItem;
  paper?: ScientificResource;
}

@Component({
  selector: 'app-c3pa-ecosystem',
  standalone: true,
  imports: [CommonModule, FormsModule, VoiceInputBtnComponent, MentionFieldComponent],
  template: `
    <div class="home-view">
      <!-- Cabecera editorial Salud Metabólica + buscador único -->
      <header class="sm-hero">
        <div class="hero-inner">
          <div class="hero-top-row">
            <span class="eyebrow">Megaproyecto de Salud Metabólica · LNCC / C3-UNAM</span>
            <span class="hero-greeting">Hola, {{ userName() }}</span>
          </div>

          <h1 class="hero-title">
            Salud metabólica, entendida entre todas las disciplinas
          </h1>

          <p class="hero-guide">
            Plataforma compartida de INSP, INCMNSZ, INMEGEN, CENAPRECE y C3-UNAM para integrar evidencia, datos y discusiones.
          </p>

          <div class="home-search-box">
            <span class="search-icon" aria-hidden="true"></span>
            <input
              type="text"
              [(ngModel)]="searchQuery"
              (keyup.enter)="executeSearch()"
              placeholder="Pregunta al asistente sobre artículos, factores, acuerdos o discusiones..."
            />
            <app-voice-input-btn
              [compact]="true"
              [tooltip]="'Dictar pregunta por voz'"
              (textTranscribed)="onVoiceSearch($event)"
            />
            <button type="button" class="btn-search" (click)="executeSearch()" [disabled]="!searchQuery.trim()">
              Preguntar
            </button>
          </div>
        </div>
      </header>

      <!-- Layout estilo red social: muro central + columna lateral -->
      <div class="social-layout">
        <!-- COLUMNA PRINCIPAL: Muro de conversaciones y artículos -->
        <section class="feed-column" aria-label="Muro de actividad">
          <div class="feed-toolbar">
            <div class="filter-pills">
              <button type="button" class="filter-pill" [class.active]="activeFilter() === 'active'" (click)="activeFilter.set('active')">
                Más activos
              </button>
              <button type="button" class="filter-pill" [class.active]="activeFilter() === 'recent'" (click)="activeFilter.set('recent')">
                Más recientes
              </button>
              <button type="button" class="filter-pill" [class.active]="activeFilter() === 'posts'" (click)="activeFilter.set('posts')">
                Conversaciones ({{ posts().length }})
              </button>
              <button type="button" class="filter-pill" [class.active]="activeFilter() === 'papers'" (click)="activeFilter.set('papers')">
                Artículos ({{ papers().length }})
              </button>
            </div>
          </div>

          @if (visibleFeedCards().length === 0) {
            <div class="empty-feed">
              <p>Todavía no hay publicaciones ni artículos para mostrar.</p>
            </div>
          } @else {
            <div class="feed-stream">
              @for (card of visibleFeedCards(); track card.id) {
                <!-- TARJETA DE CONVERSACIÓN DEL FORO -->
                @if (card.kind === 'post' && card.post; as post) {
                  <article class="feed-card">
                    <div class="card-top">
                      <div class="author-info">
                        @if (post.author?.avatar_url) {
                          <img [src]="post.author.avatar_url" [alt]="post.author.full_name" class="avatar" />
                        } @else {
                          <div class="avatar-fallback">{{ getInitials(post.author?.full_name) }}</div>
                        }
                        <div class="author-meta">
                          <span class="author-name">{{ post.author?.full_name || 'Investigador' }}</span>
                          <span class="card-sub">{{ post.space_name }} · {{ formatShortDate(post.created_at) }}</span>
                        </div>
                      </div>
                      <span class="kind-tag kind-post">Conversación</span>
                    </div>

                    <div class="card-body">
                      <h3 class="card-title">{{ post.title }}</h3>
                      <p class="card-excerpt">{{ cleanPreview(post.content_markdown) }}</p>
                    </div>

                    @if (!isExpanded(post.id) && post.comments && post.comments.length > 0) {
                      <div class="latest-comment" (click)="toggleComments(post.id)">
                        <span class="comment-author">{{ post.comments[post.comments.length - 1].author?.full_name }}:</span>
                        <span class="comment-snippet">{{ cleanPreview(post.comments[post.comments.length - 1].content_markdown) }}</span>
                      </div>
                    }

                    <div class="card-actions">
                      <div class="actions-left">
                        <button
                          type="button"
                          class="action-btn"
                          [class.reacted]="hasReacted(post, 'interesting')"
                          (click)="toggleLike(post)"
                        >
                          Útil ({{ getTotalReactions(post) }})
                        </button>
                        <button
                          type="button"
                          class="action-btn"
                          [class.reacted]="isExpanded(post.id)"
                          (click)="toggleComments(post.id)"
                        >
                          {{ post.comments_count || 0 }} {{ (post.comments_count || 0) === 1 ? 'comentario' : 'comentarios' }}
                        </button>
                      </div>
                      <button type="button" class="link-inline" (click)="navigate('feed')">
                        Abrir en foro →
                      </button>
                    </div>

                    @if (isExpanded(post.id)) {
                      <div class="comments-drawer">
                        @if (post.comments && post.comments.length > 0) {
                          <div class="comments-list">
                            @for (c of post.comments; track c.id) {
                              <div class="comment-item">
                                <div class="comment-head">
                                  <strong>{{ c.author?.full_name }}</strong>
                                  <span>{{ formatShortDate(c.created_at) }}</span>
                                </div>
                                <p>{{ cleanPreview(c.content_markdown) }}</p>
                              </div>
                            }
                          </div>
                        } @else {
                          <p class="no-comments">Sin comentarios todavía.</p>
                        }

                        <div class="reply-box">
                          <app-mention-field
                            [value]="replyDrafts()[post.id] || ''"
                            (valueChange)="setReplyDraft(post.id, $event)"
                            [submitOnEnter]="true"
                            (submitted)="sendReply(post)"
                            placeholder="Escribe una respuesta... Usa &#64; para etiquetar personas o grupos"
                          />
                          <button
                            type="button"
                            class="btn-reply"
                            (click)="sendReply(post)"
                            [disabled]="!(replyDrafts()[post.id] || '').trim() || submittingReplyId() === post.id"
                          >
                            Responder
                          </button>
                        </div>
                      </div>
                    }
                  </article>
                }

                <!-- TARJETA DE ARTÍCULO DE LA BIBLIOTECA -->
                @if (card.kind === 'paper' && card.paper; as paper) {
                  <article class="feed-card">
                    <div class="card-top">
                      <div class="author-info">
                        @if (paper.uploader?.avatar_url) {
                          <img [src]="paper.uploader.avatar_url" [alt]="paper.uploader.full_name" class="avatar" />
                        } @else {
                          <div class="avatar-fallback">{{ getInitials(paper.uploader?.full_name) }}</div>
                        }
                        <div class="author-meta">
                          <span class="author-name">{{ paper.uploader?.full_name || 'Salud Metabólica' }}</span>
                          <span class="card-sub">Artículo en biblioteca · {{ formatShortDate(paper.created_at) }}</span>
                        </div>
                      </div>
                      <span class="kind-tag kind-paper">Artículo PDF</span>
                    </div>

                    <div class="card-body clickable-body" (click)="selectPaper(paper)">
                      <h3 class="card-title">{{ paper.title }}</h3>
                      @if (paper.metadata?.['authors']) {
                        <p class="paper-authors">{{ paper.metadata['authors'] }}</p>
                      }
                      @if (paper.metadata?.['tags']?.length) {
                        <div class="tag-row">
                          @for (tag of paper.metadata['tags'].slice(0, 4); track tag) {
                            <span class="tag-chip">#{{ tag }}</span>
                          }
                        </div>
                      }
                    </div>

                    <div class="card-actions">
                      <div class="actions-left">
                        <span class="meta-stat">
                          {{ paper.comments_count || 0 }} {{ (paper.comments_count || 0) === 1 ? 'comentario' : 'comentarios' }}
                        </span>
                        @if (paper.unread_comments_count && paper.unread_comments_count > 0) {
                          <span class="pill-unread">{{ paper.unread_comments_count }} sin leer</span>
                        }
                      </div>
                      <button type="button" class="btn-open-pdf" (click)="selectPaper(paper)">
                        Abrir PDF
                      </button>
                    </div>
                  </article>
                }
              }
            </div>
          }
        </section>

        <!-- BARRA LATERAL DERECHA: Widget Métricas, Pendientes, Acuerdos y Eventos -->
        <aside class="side-column" aria-label="Resumen y agenda">
          <!-- Widget compacto de Métricas (clicable) -->
          <div class="side-panel metrics-widget" (click)="navigate('analytics')" role="button" tabindex="0">
            <div class="panel-header">
              <div class="panel-title-group">
                <h2>Métricas</h2>
              </div>
              <span class="link-more">Ver detalle →</span>
            </div>
            <div class="metrics-mini-grid">
              <div class="mini-kpi">
                <strong>{{ portalSummary()?.nodos || 125 }}</strong>
                <span>Factores</span>
              </div>
              <div class="mini-kpi">
                <strong>{{ portalSummary()?.aristas || 318 }}</strong>
                <span>Relaciones</span>
              </div>
              <div class="mini-kpi">
                <strong>{{ portalSummary()?.articulos || 249 }}</strong>
                <span>Artículos red</span>
              </div>
              <div class="mini-kpi">
                <strong>{{ openTasks().length }}</strong>
                <span>Tareas abiertas</span>
              </div>
            </div>
          </div>

          <!-- Pendientes por revisar -->
          <div class="side-panel" [class.panel-highlight]="pendingItems().length > 0">
            <div class="panel-header">
              <div class="panel-title-group">
                <h2>Pendientes</h2>
                <span class="count-badge" [class.badge-alert]="pendingItems().length > 0">
                  {{ pendingItems().length }}
                </span>
              </div>
              <button type="button" class="link-more" (click)="navigate('triage')">Ver todos →</button>
            </div>

            @if (recentPending().length === 0) {
              <p class="empty-msg">No hay menciones ni dudas pendientes.</p>
            } @else {
              <ul class="side-list">
                @for (item of recentPending(); track item.id) {
                  <li class="side-row" (click)="navigate('triage')">
                    <span class="side-title">{{ item.source_title }}</span>
                    <span class="side-desc">{{ item.note_content }}</span>
                  </li>
                }
              </ul>
            }
          </div>

          <!-- Acuerdos y tareas -->
          <div class="side-panel">
            <div class="panel-header">
              <div class="panel-title-group">
                <h2>Acuerdos y tareas</h2>
                <span class="count-badge">{{ openTasks().length || decisions().length }}</span>
              </div>
              <button type="button" class="link-more" (click)="navigate('decisions')">Ver →</button>
            </div>

            @if (openTasks().length === 0 && decisions().length === 0) {
              <p class="empty-msg">Sin acuerdos ni tareas abiertas.</p>
            } @else if (openTasks().length > 0) {
              <ul class="side-list">
                @for (task of openTasks().slice(0, 4); track task.id) {
                  <li class="side-row" (click)="navigate('decisions')">
                    <span class="side-title">{{ task.title }}</span>
                    <span class="side-desc">{{ task.assigned_to?.full_name || 'Sin asignar' }}</span>
                  </li>
                }
              </ul>
            } @else {
              <ul class="side-list">
                @for (dec of decisions().slice(0, 3); track dec.id) {
                  <li class="side-row" (click)="navigate('decisions')">
                    <span class="side-title">{{ dec.title }}</span>
                    <span class="side-desc">{{ dec.tasks_done_count }}/{{ dec.tasks_count }} tareas listas</span>
                  </li>
                }
              </ul>
            }
          </div>

          <!-- Próximos eventos -->
          <div class="side-panel">
            <div class="panel-header">
              <div class="panel-title-group">
                <h2>Próximos eventos</h2>
                <span class="count-badge">{{ events().length }}</span>
              </div>
              <button type="button" class="link-more" (click)="navigate('calendar')">Calendario →</button>
            </div>

            @if (recentEvents().length === 0) {
              <p class="empty-msg">No hay eventos programados.</p>
            } @else {
              <ul class="side-list">
                @for (ev of recentEvents(); track ev.id) {
                  <li class="side-row event-row" (click)="navigate('calendar')">
                    <span class="event-date">{{ formatShortDate(ev.start_time) }}</span>
                    <div class="event-info">
                      <span class="side-title">{{ ev.title }}</span>
                      <span class="side-desc">{{ ev.responsible_name || ev.creator_name }}</span>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .home-view {
      display: flex;
      flex-direction: column;
      gap: 20px;
      color: var(--sm-ink, #17262E);
    }

    /* Cabecera editorial Salud Metabólica */
    .sm-hero {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 4px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      padding: 24px 28px;
    }

    .hero-inner {
      max-width: 820px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .hero-top-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .eyebrow {
      color: var(--sm-teal, #0E5A6B);
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .hero-greeting {
      font-size: 0.82rem;
      color: var(--sm-muted, #55666D);
      font-weight: 500;
    }

    .hero-title {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: clamp(1.55rem, 2.8vw, 2.15rem);
      line-height: 1.12;
      color: var(--sm-ink, #17262E);
      letter-spacing: -0.015em;
    }

    .hero-guide {
      margin: 0;
      padding-left: 14px;
      border-left: 3px solid var(--sm-amber, #D9A21B);
      font-size: 0.9rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.45;
      max-width: 66ch;
    }

    .home-search-box {
      width: 100%;
      max-width: 640px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 5px 8px 5px 12px;
      margin-top: 4px;
      transition: border-color 0.15s ease, background 0.15s ease;
    }

    .home-search-box:focus-within {
      background: #ffffff;
      border-color: var(--sm-teal, #0E5A6B);
      box-shadow: 0 0 0 3px rgba(14, 90, 107, 0.12);
    }

    .search-icon { font-size: 0.95rem; opacity: 0.65; }

    .home-search-box input {
      flex: 1;
      border: none;
      background: transparent;
      font-size: 0.88rem;
      color: var(--sm-ink, #17262E);
      outline: none;
      font-family: inherit;
    }

    .home-search-box input::placeholder { color: var(--sm-muted, #55666D); }

    .btn-search {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 7px 15px;
      font-size: 0.83rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-search:hover:not(:disabled) { background: var(--sm-teal-deep, #0A4756); }
    .btn-search:disabled { opacity: 0.5; cursor: default; }

    /* Layout social 2 columnas */
    .social-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 330px;
      gap: 20px;
      align-items: start;
    }

    @media (max-width: 960px) {
      .social-layout { grid-template-columns: 1fr; }
    }

    .feed-column {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-width: 0;
    }

    .filter-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }

    .filter-pill {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-muted, #55666D);
      padding: 6px 13px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }

    .filter-pill:hover {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-ink, #17262E);
    }

    .filter-pill.active {
      background: var(--sm-teal, #0E5A6B);
      border-color: var(--sm-teal, #0E5A6B);
      color: #ffffff;
    }

    .empty-feed {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 30px;
      text-align: center;
      color: var(--sm-muted, #55666D);
    }

    .feed-stream {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .feed-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .author-info {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--sm-line, #C9D5D6);
      flex-shrink: 0;
    }

    .avatar-fallback {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal, #0E5A6B);
      font-size: 0.78rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .author-meta { display: flex; flex-direction: column; min-width: 0; }
    .author-name { font-size: 0.87rem; font-weight: 600; color: var(--sm-ink, #17262E); }
    .card-sub { font-size: 0.76rem; color: var(--sm-muted, #55666D); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .kind-tag {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .kind-post { background: var(--sm-teal-soft, #DCEAEC); color: var(--sm-teal, #0E5A6B); }
    .kind-paper { background: var(--sm-amber-soft, #F7EBC8); color: #7A5210; }

    .card-body { display: flex; flex-direction: column; gap: 6px; }
    .clickable-body { cursor: pointer; }
    .clickable-body:hover .card-title { color: var(--sm-teal, #0E5A6B); }

    .card-title {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.15rem;
      font-weight: 500;
      color: var(--sm-ink, #17262E);
      line-height: 1.28;
    }

    .card-excerpt {
      margin: 0;
      font-size: 0.88rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .paper-authors { margin: 0; font-size: 0.83rem; color: var(--sm-muted, #55666D); }
    .tag-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
    .tag-chip { font-size: 0.73rem; color: var(--sm-muted, #55666D); background: var(--sm-bg, #F3F6F5); padding: 2px 8px; border-radius: 4px; }

    .latest-comment {
      background: var(--sm-bg, #F3F6F5);
      border-left: 2px solid var(--sm-amber, #D9A21B);
      border-radius: 0 6px 6px 0;
      padding: 8px 11px;
      font-size: 0.82rem;
      color: var(--sm-muted, #55666D);
      cursor: pointer;
      display: flex;
      gap: 6px;
      overflow: hidden;
    }

    .comment-author { font-weight: 600; color: var(--sm-ink, #17262E); white-space: nowrap; }
    .comment-snippet { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 10px;
      border-top: 1px solid #E8EFEF;
    }

    .actions-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

    .action-btn {
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-muted, #55666D);
      padding: 5px 10px;
      border-radius: 6px;
      font-size: 0.79rem;
      font-weight: 600;
      cursor: pointer;
    }

    .action-btn:hover { background: var(--sm-teal-soft, #DCEAEC); color: var(--sm-ink, #17262E); }
    .action-btn.reacted { background: var(--sm-teal-soft, #DCEAEC); border-color: var(--sm-teal, #0E5A6B); color: var(--sm-teal, #0E5A6B); }

    .meta-stat { font-size: 0.8rem; color: var(--sm-muted, #55666D); font-weight: 600; }
    .pill-unread { font-size: 0.72rem; font-weight: 700; color: var(--sm-teal, #0E5A6B); background: var(--sm-teal-soft, #DCEAEC); padding: 2px 8px; border-radius: 999px; }

    .link-inline {
      background: none;
      border: none;
      color: var(--sm-teal, #0E5A6B);
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }
    .link-inline:hover { text-decoration: underline; }

    .btn-open-pdf {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-open-pdf:hover { background: var(--sm-teal-deep, #0A4756); }

    .comments-drawer {
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .comments-list { display: flex; flex-direction: column; gap: 8px; }
    .comment-item { background: #ffffff; border: 1px solid var(--sm-line, #C9D5D6); border-radius: 6px; padding: 8px 10px; }
    .comment-head { display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--sm-muted, #55666D); margin-bottom: 3px; }
    .comment-head strong { color: var(--sm-ink, #17262E); }
    .comment-item p { margin: 0; font-size: 0.83rem; }
    .no-comments { margin: 0; font-size: 0.82rem; color: var(--sm-muted, #55666D); }
    .reply-box { display: flex; gap: 8px; }
    .reply-box input { flex: 1; border: 1px solid var(--sm-line, #C9D5D6); border-radius: 6px; padding: 7px 10px; font-size: 0.84rem; background: #ffffff; outline: none; }
    .reply-box input:focus { border-color: var(--sm-teal, #0E5A6B); }
    .btn-reply { background: var(--sm-teal, #0E5A6B); color: #ffffff; border: none; border-radius: 6px; padding: 7px 12px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .btn-reply:disabled { opacity: 0.5; cursor: default; }

    /* Columna lateral derecha */
    .side-column { display: flex; flex-direction: column; gap: 14px; }

    .side-panel {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 15px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .metrics-widget {
      cursor: pointer;
      border-top: 3px solid var(--sm-amber, #D9A21B);
      transition: border-color 0.14s ease, background 0.14s ease;
    }
    .metrics-widget:hover { background: #FAFCFB; border-color: var(--sm-teal, #0E5A6B); }

    .metrics-mini-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .mini-kpi {
      background: var(--sm-bg, #F3F6F5);
      border-radius: 6px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
    }

    .mini-kpi strong {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      line-height: 1.1;
    }

    .mini-kpi span {
      font-size: 0.72rem;
      color: var(--sm-muted, #55666D);
    }

    .panel-highlight { border-left: 3px solid var(--sm-teal, #0E5A6B); }

    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border-bottom: 1px solid #E8EFEF;
      padding-bottom: 8px;
    }

    .panel-title-group { display: flex; align-items: center; gap: 7px; }
    .panel-header h2 { margin: 0; font-family: var(--sm-serif, 'Newsreader', Georgia, serif); font-size: 1.05rem; font-weight: 500; }

    .count-badge { font-size: 0.72rem; font-weight: 700; color: var(--sm-muted, #55666D); background: var(--sm-bg, #F3F6F5); padding: 1px 7px; border-radius: 999px; }
    .count-badge.badge-alert { background: var(--sm-teal-soft, #DCEAEC); color: var(--sm-teal, #0E5A6B); }

    .link-more { background: none; border: none; color: var(--sm-teal, #0E5A6B); font-size: 0.78rem; font-weight: 600; cursor: pointer; padding: 2px; }
    .link-more:hover { text-decoration: underline; }

    .empty-msg { margin: 4px 0; font-size: 0.82rem; color: var(--sm-muted, #55666D); }

    .side-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .side-row { display: flex; flex-direction: column; gap: 2px; padding: 8px 6px; border-radius: 6px; border-bottom: 1px solid var(--sm-bg, #F3F6F5); cursor: pointer; }
    .side-row:last-child { border-bottom: none; }
    .side-row:hover { background: var(--sm-bg, #F3F6F5); }
    .side-title { font-size: 0.83rem; font-weight: 600; color: var(--sm-ink, #17262E); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .side-desc { font-size: 0.75rem; color: var(--sm-muted, #55666D); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .event-row { flex-direction: row; align-items: center; gap: 10px; }
    .event-date { font-size: 0.72rem; font-weight: 700; color: var(--sm-teal, #0E5A6B); background: var(--sm-teal-soft, #DCEAEC); padding: 4px 7px; border-radius: 5px; white-space: nowrap; flex-shrink: 0; }
    .event-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1; }
  `]
})
export class C3paEcosystemComponent implements OnInit {
  private authService = inject(AuthService);
  private resourceService = inject(ResourceService);
  private decisionService = inject(DecisionService);
  private feedService = inject(FeedService);
  private calendarService = inject(CalendarService);
  private triageService = inject(TriageService);
  private chatDockService = inject(ChatDockService);
  private smService = inject(SaludMetabolicaService);

  navigateTab = output<string>();
  openPaper = output<ScientificResource>();

  searchQuery = '';
  activeFilter = signal<FeedFilter>('active');

  portalSummary = signal<SmPortalData['summary'] | null>(null);
  pendingItems = signal<TriageItem[]>([]);
  papers = signal<ScientificResource[]>([]);
  decisions = signal<DecisionItem[]>([]);
  posts = signal<PostItem[]>([]);
  events = signal<ScientificEvent[]>([]);

  expandedPostIds = signal<Set<string>>(new Set());
  replyDrafts = signal<Record<string, string>>({});
  submittingReplyId = signal<string | null>(null);

  userName = computed(() => this.authService.currentUser()?.full_name || 'Investigador');

  openTasks = computed<TaskItem[]>(() =>
    this.decisions()
      .flatMap(d => d.tasks || [])
      .filter(t => t.status !== 'DONE')
  );

  recentPending = computed(() => this.pendingItems().slice(0, 4));
  recentEvents = computed(() => this.events().slice(0, 4));

  allFeedCards = computed<HomeFeedCard[]>(() => {
    const postCards: HomeFeedCard[] = this.posts().map(post => {
      const reactionsCount = this.getTotalReactions(post);
      const commentsCount = post.comments_count || post.comments?.length || 0;
      return {
        kind: 'post',
        id: `post-${post.id}`,
        createdAt: this.parseTimestamp(post.created_at),
        activityScore: commentsCount * 3 + reactionsCount * 2,
        post
      };
    });

    const paperCards: HomeFeedCard[] = this.papers().map(paper => {
      const commentsCount = paper.comments_count || 0;
      const unreadCount = paper.unread_comments_count || 0;
      return {
        kind: 'paper',
        id: `paper-${paper.id}`,
        createdAt: this.parseTimestamp(paper.created_at),
        activityScore: commentsCount * 2 + unreadCount * 4,
        paper
      };
    });

    return [...postCards, ...paperCards];
  });

  visibleFeedCards = computed<HomeFeedCard[]>(() => {
    const filter = this.activeFilter();
    const cards = this.allFeedCards();

    if (filter === 'posts') {
      return cards.filter(c => c.kind === 'post').sort((a, b) => b.createdAt - a.createdAt);
    }
    if (filter === 'papers') {
      return cards.filter(c => c.kind === 'paper').sort((a, b) => b.createdAt - a.createdAt);
    }
    if (filter === 'recent') {
      return [...cards].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
    }
    return [...cards]
      .sort((a, b) => (b.activityScore - a.activityScore) || (b.createdAt - a.createdAt))
      .slice(0, 12);
  });

  ngOnInit(): void {
    this.smService.getPortalContent().subscribe({
      next: (p) => this.portalSummary.set(p.summary),
      error: () => {}
    });

    this.triageService.getItems('pending').subscribe({
      next: (items) => this.pendingItems.set(items || []),
      error: () => {}
    });

    this.resourceService.getResourcesBySpace('space-general', 'PDF').subscribe({
      next: (res) => this.papers.set(res || []),
      error: () => {}
    });

    this.decisionService.getDecisions().subscribe({
      next: (decs) => this.decisions.set(decs || []),
      error: () => {}
    });

    this.feedService.getFeed().subscribe({
      next: (feed) => this.posts.set(feed || []),
      error: () => {}
    });

    this.calendarService.getEvents().subscribe({
      next: (evs) => this.events.set(evs || []),
      error: () => {}
    });
  }

  navigate(tab: string): void {
    this.navigateTab.emit(tab);
  }

  selectPaper(paper: ScientificResource): void {
    this.openPaper.emit(paper);
  }

  onVoiceSearch(text: string): void {
    this.searchQuery = text;
    this.executeSearch();
  }

  executeSearch(): void {
    const query = this.searchQuery.trim();
    if (!query) return;
    this.searchQuery = '';
    this.chatDockService.sendRagMessage(query);
  }

  isExpanded(postId: string): boolean {
    return this.expandedPostIds().has(postId);
  }

  toggleComments(postId: string): void {
    this.expandedPostIds.update(current => {
      const next = new Set(current);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  }

  setReplyDraft(postId: string, value: string): void {
    this.replyDrafts.update(drafts => ({ ...drafts, [postId]: value }));
  }

  sendReply(post: PostItem): void {
    const text = (this.replyDrafts()[post.id] || '').trim();
    if (!text) return;

    this.submittingReplyId.set(post.id);
    this.feedService.addComment(post.id, text).subscribe({
      next: (newComment) => {
        this.posts.update(list =>
          list.map(p => {
            if (p.id !== post.id) return p;
            const comments = [...(p.comments || []), newComment];
            return { ...p, comments, comments_count: comments.length };
          })
        );
        this.setReplyDraft(post.id, '');
        this.submittingReplyId.set(null);
      },
      error: () => this.submittingReplyId.set(null)
    });
  }

  toggleLike(post: PostItem): void {
    this.feedService.toggleReaction(post.id, 'interesting').subscribe({
      next: (res) => {
        this.posts.update(list =>
          list.map(p => {
            if (p.id !== post.id) return p;
            if (res?.reactions) {
              return { ...p, reactions: res.reactions, user_reacted: res.user_reacted || p.user_reacted };
            }
            const reacted = this.hasReacted(p, 'interesting');
            const currentCount = p.reactions?.['interesting'] || 0;
            return {
              ...p,
              reactions: { ...p.reactions, interesting: Math.max(0, currentCount + (reacted ? -1 : 1)) },
              user_reacted: reacted
                ? (p.user_reacted || []).filter(r => r !== 'interesting')
                : [...(p.user_reacted || []), 'interesting']
            };
          })
        );
      },
      error: () => {}
    });
  }

  hasReacted(post: PostItem, type: string): boolean {
    return (post.user_reacted || []).includes(type);
  }

  getTotalReactions(post: PostItem): number {
    if (!post.reactions) return 0;
    return Object.values(post.reactions).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }

  cleanPreview(markdown: string): string {
    return markdown ? markdown.replace(/[#*`_>]/g, '').trim() : '';
  }

  getInitials(name?: string): string {
    if (!name) return 'SM';
    return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  }

  formatShortDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  }

  private parseTimestamp(dateStr?: string): number {
    if (!dateStr) return 0;
    const t = new Date(dateStr).getTime();
    return isNaN(t) ? 0 : t;
  }
}
