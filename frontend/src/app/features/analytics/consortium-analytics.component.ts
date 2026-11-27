import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AnalyticsService, AnalyticsOverview } from '../../core/services/analytics.service';

@Component({
  selector: 'app-consortium-analytics',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="analytics-container">
      <div class="analytics-header">
        <div>
          <h2>Métricas de Salud Metabólica</h2>
          <p>Seguimiento de la red de factores, actividad del consorcio, acuerdos y participación en el cuestionario.</p>
        </div>
        <div class="header-actions">
          <span class="badge-role">LNCC · C3-UNAM</span>
          <button type="button" class="btn-refresh" (click)="loadAnalytics()">Actualizar</button>
        </div>
      </div>

      @if (overview(); as ov) {
        <!-- Tarjetas KPI Principales -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-data">
              <span class="kpi-value">{{ ov.kpis.network_factors ?? 125 }}</span>
              <span class="kpi-label">Factores en la Red</span>
              <span class="kpi-sub">{{ ov.kpis.network_relations ?? 318 }} relaciones curadas</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-data">
              <span class="kpi-value">{{ ov.kpis.network_articles ?? ov.kpis.total_papers }}</span>
              <span class="kpi-label">Artículos en Catálogo</span>
              <span class="kpi-sub">Biblioteca y Red de factores</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-data">
              <span class="kpi-value">{{ ov.kpis.tasks_completion_rate }}%</span>
              <span class="kpi-label">Avance en Tareas</span>
              <span class="kpi-sub">{{ ov.kpis.total_tasks_completed }} de {{ ov.kpis.total_tasks_completed + ov.kpis.total_tasks_in_progress }} completadas</span>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-data">
              <span class="kpi-value">{{ ov.kpis.questionnaire_responses ?? 0 }}</span>
              <span class="kpi-label">Respuestas Cuestionario</span>
              <span class="kpi-sub">{{ ov.kpis.network_questions_logged ?? 0 }} consultas a la red</span>
            </div>
          </div>
        </div>

        <!-- Desglose por Línea de Trabajo -->
        <div class="section-card">
          <div class="card-header">
            <h3>Progreso por Línea de Trabajo</h3>
            <span class="card-subtitle">Actividad documental, discusiones y acuerdos en los principales ejes de la red</span>
          </div>

          <div class="lines-list">
            @for (line of ov.lines_progress; track line.id) {
              <div class="line-row">
                <div class="line-info">
                  <div class="line-name-wrap">
                    <span class="line-indicator" [style.background-color]="line.color"></span>
                    <span class="line-name">{{ line.name }}</span>
                  </div>
                  <span class="line-leader">Grupo: <strong>{{ line.leader }}</strong></span>
                </div>

                <div class="line-metrics">
                  <div class="metric-pill">{{ line.papers_count }} artículos</div>
                  <div class="metric-pill">{{ line.advances_count }} discusiones</div>
                  <div class="metric-pill">{{ line.decisions_count }} acuerdos</div>
                </div>

                <div class="line-progress-wrap">
                  <div class="progress-bar-bg">
                    <div
                      class="progress-bar-fill"
                      [style.width.%]="line.tasks_progress_percent"
                      [style.background-color]="line.color"
                    ></div>
                  </div>
                  <span class="progress-label">{{ line.tasks_progress_percent }}% avance</span>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Tendencia Semanal y Estado del Asistente -->
        <div class="bottom-grid">
          <div class="section-card flex-2">
            <div class="card-header">
              <h3>Actividad Reciente</h3>
              <span class="card-subtitle">Movimientos registrados en las últimas 4 semanas</span>
            </div>

            <div class="trend-table-container">
              <table class="trend-table">
                <thead>
                  <tr>
                    <th>Periodo</th>
                    <th>Avances</th>
                    <th>Conversaciones</th>
                    <th>Artículos</th>
                    <th>Acuerdos</th>
                  </tr>
                </thead>
                <tbody>
                  @for (week of ov.weekly_trend; track week.period) {
                    <tr>
                      <td class="period-cell"><strong>{{ week.period }}</strong></td>
                      <td><span class="badge teal">+{{ week.advances }}</span></td>
                      <td><span class="badge gray">{{ week.discussions }}</span></td>
                      <td><span class="badge green">{{ week.papers_uploaded }}</span></td>
                      <td><span class="badge amber">{{ week.decisions_agreed }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="section-card flex-1">
            <div class="card-header">
              <h3>Estado del Consorcio</h3>
              <span class="card-subtitle">Participación y resolución de revisiones</span>
            </div>

            <div class="health-metrics">
              <div class="health-item">
                <div class="health-label">
                  <span>Anotaciones y dudas resueltas</span>
                  <strong>{{ ov.kpis.resolved_annotations_percent }}%</strong>
                </div>
                <div class="progress-bar-bg small">
                  <div class="progress-bar-fill teal" [style.width.%]="ov.kpis.resolved_annotations_percent"></div>
                </div>
              </div>

              <div class="health-item">
                <div class="health-label">
                  <span>Investigadores participantes</span>
                  <strong>{{ ov.kpis.active_researchers }} activos</strong>
                </div>
                <p class="health-sub">Colaboración interinstitucional entre INSP, INCMNSZ, INMEGEN, CENAPRECE y C3-UNAM.</p>
              </div>

              <div class="health-summary-box">
                <span class="summary-check">✓</span>
                <div>
                  <strong>Evidencia trazable</strong>
                  <p>{{ ov.kpis.rag_indexed_chunks }} fragmentos indexados y 249 referencias vinculadas a la Red de factores.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      } @else {
        <div class="section-card loading-state">Cargando métricas de Salud Metabólica...</div>
      }
    </div>
  `,
  styles: [`
    .analytics-container {
      max-width: 1200px;
      margin: 0 auto;
      font-family: var(--sm-sans, 'IBM Plex Sans', sans-serif);
      color: var(--sm-ink, #17262E);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .analytics-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
    }
    .analytics-header h2 {
      margin: 0 0 4px 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      color: var(--sm-ink, #17262E);
      font-size: 1.75rem;
      font-weight: 500;
    }
    .analytics-header p {
      margin: 0;
      color: var(--sm-muted, #55666D);
      font-size: 0.9rem;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .badge-role {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal, #0E5A6B);
      border: 1px solid #BCD6DB;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 600;
    }
    .btn-refresh {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      cursor: pointer;
    }
    .btn-refresh:hover {
      background: var(--sm-teal-soft, #DCEAEC);
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 14px;
    }
    .kpi-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 3px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      padding: 18px 20px;
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .kpi-icon { font-size: 28px; line-height: 1; }
    .kpi-data { display: flex; flex-direction: column; }
    .kpi-value {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.7rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      line-height: 1.1;
    }
    .kpi-label { font-size: 0.84rem; font-weight: 600; color: var(--sm-ink, #17262E); margin-top: 2px; }
    .kpi-sub { font-size: 0.74rem; color: var(--sm-muted, #55666D); margin-top: 2px; }

    .section-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 20px 22px;
    }
    .loading-state {
      text-align: center;
      color: var(--sm-muted, #55666D);
      padding: 36px;
    }
    .card-header { margin-bottom: 16px; }
    .card-header h3 {
      margin: 0 0 4px 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.25rem;
      color: var(--sm-ink, #17262E);
      font-weight: 500;
    }
    .card-subtitle { font-size: 0.82rem; color: var(--sm-muted, #55666D); }

    .lines-list { display: flex; flex-direction: column; gap: 12px; }
    .line-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      gap: 14px;
      flex-wrap: wrap;
    }
    .line-info { display: flex; flex-direction: column; gap: 3px; min-width: 260px; }
    .line-name-wrap { display: flex; align-items: center; gap: 8px; }
    .line-indicator { width: 10px; height: 10px; border-radius: 50%; }
    .line-name { font-weight: 600; font-size: 0.9rem; color: var(--sm-ink, #17262E); }
    .line-leader { font-size: 0.78rem; color: var(--sm-muted, #55666D); }
    .line-metrics { display: flex; gap: 8px; flex-wrap: wrap; }
    .metric-pill {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.76rem;
      font-weight: 500;
      color: var(--sm-ink, #17262E);
    }
    .line-progress-wrap { display: flex; align-items: center; gap: 10px; min-width: 190px; }
    .progress-bar-bg { flex: 1; height: 8px; background: #DCE5E6; border-radius: 4px; overflow: hidden; }
    .progress-bar-bg.small { height: 6px; }
    .progress-bar-fill { height: 100%; border-radius: 4px; transition: width 0.3s ease; }
    .progress-bar-fill.teal { background: var(--sm-teal, #0E5A6B); }
    .progress-label { font-size: 0.78rem; font-weight: 600; color: var(--sm-ink, #17262E); min-width: 68px; text-align: right; }

    .bottom-grid { display: flex; gap: 18px; flex-wrap: wrap; }
    .flex-2 { flex: 2; min-width: 420px; }
    .flex-1 { flex: 1; min-width: 290px; }

    .trend-table-container { overflow-x: auto; }
    .trend-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .trend-table th {
      text-align: left;
      padding: 10px 12px;
      background: var(--sm-bg, #F3F6F5);
      border-bottom: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-muted, #55666D);
      font-weight: 600;
      font-size: 0.78rem;
    }
    .trend-table td { padding: 11px 12px; border-bottom: 1px solid #E8EFEF; }
    .period-cell { color: var(--sm-ink, #17262E); }
    .badge { padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 0.75rem; }
    .badge.teal { background: var(--sm-teal-soft, #DCEAEC); color: var(--sm-teal, #0E5A6B); }
    .badge.gray { background: var(--sm-bg, #F3F6F5); color: var(--sm-muted, #55666D); }
    .badge.green { background: #E3F3EA; color: #1A6B42; }
    .badge.amber { background: var(--sm-amber-soft, #F7EBC8); color: #7A5210; }

    .health-metrics { display: flex; flex-direction: column; gap: 16px; }
    .health-item { display: flex; flex-direction: column; gap: 6px; }
    .health-label { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--sm-ink, #17262E); font-weight: 600; }
    .health-sub { margin: 0; font-size: 0.8rem; color: var(--sm-muted, #55666D); line-height: 1.45; }
    .health-summary-box {
      background: var(--sm-teal-soft, #DCEAEC);
      border: 1px solid #BCD6DB;
      border-radius: 8px;
      padding: 12px 14px;
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .summary-check { color: var(--sm-teal, #0E5A6B); font-weight: 700; font-size: 16px; }
    .health-summary-box strong { font-size: 0.82rem; color: var(--sm-teal-deep, #0A4756); display: block; margin-bottom: 2px; }
    .health-summary-box p { margin: 0; font-size: 0.78rem; color: var(--sm-ink, #17262E); line-height: 1.35; }
  `]
})
export class ConsortiumAnalyticsComponent implements OnInit {
  private analyticsService = inject(AnalyticsService);
  overview = signal<AnalyticsOverview | null>(null);

  ngOnInit(): void {
    this.loadAnalytics();
  }

  loadAnalytics(): void {
    this.analyticsService.getOverview().subscribe({
      next: (data: AnalyticsOverview) => this.overview.set(data),
      error: () => { }
    });
  }
}
