import { Component, inject, signal, output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SaludMetabolicaService, SmPortalData } from '../../core/services/salud-metabolica.service';

@Component({
  selector: 'app-project-portal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="portal-page">
      @if (portal(); as p) {
        <!-- 1. Hero editorial -->
        <section class="portal-hero">
          <p class="eyebrow">Megaproyecto del Laboratorio Nacional de Ciencias de la Complejidad · C3-UNAM</p>
          <h1>Salud metabólica, entendida entre todas las disciplinas</h1>
          <p class="lead">
            La salud metabólica de la población mexicana lleva décadas en declive. Reunimos a instituciones nacionales de salud,
            genómica, nutrición y prevención con el C3 para integrar sus datos y sus miradas en una sola plataforma de análisis.
          </p>
          <p class="guide">
            ¿Cómo podemos pasar de integrar información de distintas disciplinas a construir conocimiento científico nuevo que ninguna de ellas podría generar por separado?
          </p>

          <div class="hero-actions">
            <button type="button" class="btn-primary" (click)="navigateTab.emit('questionnaire')">
              Responder el cuestionario preparatorio
            </button>
            <button type="button" class="btn-ghost" (click)="navigateTab.emit('network')">
              Explorar la red de factores ({{ p.summary.nodos }})
            </button>
          </div>

          <dl class="facts-bar">
            <div>
              <dt>Cuestionario abierto hasta</dt>
              <dd>{{ p.deadline }}</dd>
            </div>
            <div>
              <dt>Sesión presencial</dt>
              <dd>{{ p.session }}</dd>
            </div>
            <div>
              <dt>Evidencia en red</dt>
              <dd>{{ p.summary.nodos }} factores · {{ p.summary.aristas }} relaciones · {{ p.summary.articulos }} artículos</dd>
            </div>
          </dl>
        </section>

        <!-- 2. El proyecto: instituciones y complejidad -->
        <section class="portal-section alt">
          <p class="kicker">El proyecto</p>
          <h2>Un problema que ninguna disciplina resuelve sola</h2>
          <p class="intro">
            Participan cinco instituciones públicas con miradas complementarias sobre la salud metabólica en México.
          </p>

          <div class="inst-grid">
            @for (inst of p.institutions; track inst.siglas) {
              <div class="sm-card inst-card">
                <strong class="inst-siglas">{{ inst.siglas }}</strong>
                <p>{{ inst.nombre }}</p>
              </div>
            }
          </div>

          <div class="cols-3" style="margin-top: 20px;">
            @for (c of p.complexity; track c.titulo) {
              <div class="sm-card">
                <h3>{{ c.titulo }}</h3>
                <div class="pill-wrap">
                  @for (it of c.items; track it) {
                    <span class="soft-pill">{{ it }}</span>
                  }
                </div>
              </div>
            }
          </div>
        </section>

        <!-- 3. La plataforma: ciclo híbrido y motores -->
        <section class="portal-section">
          <p class="kicker">La plataforma</p>
          <h2>Una plataforma de inteligencia híbrida</h2>
          <p class="intro">
            Combinamos el conocimiento experto con análisis estadístico y modelos computacionales sobre bases de datos conmensurables.
          </p>

          <div class="cycle-strip">
            @for (step of p.cycle; track step; let i = $index) {
              <div class="cycle-step">
                <span class="step-num">{{ i + 1 }}</span>
                <span>{{ step }}</span>
              </div>
            }
          </div>

          <div class="engines-bar">
            <span class="engines-label">Motores de análisis:</span>
            @for (eng of p.engines; track eng) {
              <span class="engine-chip">{{ eng }}</span>
            }
          </div>
        </section>

        <!-- 4. Datos: 4 fases y tabla de avance -->
        <section class="portal-section alt">
          <p class="kicker">Datos</p>
          <h2>Nuestras respuestas serán tan buenas como nuestros datos</h2>
          <p class="intro">Cómo se incorpora cada fuente de datos para hacerla conmensurable (corte de {{ p.cutoff }}).</p>

          <div class="phases-grid">
            @for (ph of p.phases; track ph.tag) {
              <div class="sm-card phase-card">
                <small class="phase-tag">{{ ph.tag }}</small>
                <h3>{{ ph.name }}</h3>
                <p>{{ ph.text }}</p>
              </div>
            }
          </div>

          <div class="table-wrap">
            <table class="prog-table">
              <thead>
                <tr>
                  <th>Fuente</th>
                  @for (ph of p.phases; track ph.tag) {
                    <th>{{ ph.tag }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (src of p.sources; track src.name) {
                  <tr>
                    <th scope="row">{{ src.name }}</th>
                    @for (pct of src.phases; track $index) {
                      <td>
                        <div class="bar-track" [class.zero]="pct === 0">
                          <div class="bar-fill" [style.width.%]="pct"></div>
                        </div>
                        <span class="pct-label">{{ pct }} %</span>
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <details class="more-details">
            <summary>Nuevas fuentes identificadas</summary>
            <div class="newsrc-grid">
              @for (grp of p.new_sources; track grp.group) {
                <div class="newsrc-col">
                  <h4>{{ grp.group }}</h4>
                  <ul>
                    @for (item of grp.items; track item) {
                      <li>{{ item }}</li>
                    }
                  </ul>
                </div>
              }
            </div>
          </details>
        </section>

        <!-- 5. Software: 6 piezas -->
        <section class="portal-section">
          <p class="kicker">Software</p>
          <h2>Seis piezas que se encadenan</h2>
          <p class="intro">De las mallas geográficas a las interfaces que usa cada especialista. Cada pieza publica un servicio que consume la siguiente.</p>

          <div class="sw-grid">
            @for (sw of p.software; track sw.n) {
              <div class="sm-card sw-card">
                <div class="sw-num">{{ sw.n }}</div>
                <div class="sw-body">
                  <h3>{{ sw.name }}</h3>
                  <p>{{ sw.line }}</p>
                  <div class="sw-prog">
                    <div class="bar-track">
                      <div class="bar-fill" [style.width.%]="sw.pct"></div>
                    </div>
                    <span class="pct-label">{{ sw.pct }} % de avance</span>
                  </div>
                  <details class="sw-details">
                    <summary>Qué hace</summary>
                    <p>{{ sw.more }}</p>
                  </details>
                </div>
              </div>
            }
          </div>
          <p class="note">Avance al corte de {{ p.cutoff }}.</p>
        </section>

        <!-- 6. Colaboración y próximos pasos -->
        <section class="portal-section alt">
          <p class="kicker">Colaboración</p>
          <h2>De la interdisciplina a la transdisciplina</h2>
          <p class="intro">Integración, interlocución y traducción entre disciplinas, sostenidas en el tiempo; y recomendaciones que tengan efecto en la sociedad.</p>

          <div class="cols-2">
            <div class="sm-card">
              <div class="step-badge">1</div>
              <h3>Vínculos durables entre cada institución y el C3</h3>
              <ul class="clean-list">
                <li>Conocer las distintas perspectivas sobre la salud metabólica</li>
                <li>Nombrar embajadores entre cada institución y el C3</li>
                <li>Retroalimentar las bases de datos y las herramientas de análisis</li>
              </ul>
            </div>
            <div class="sm-card">
              <div class="step-badge">2</div>
              <h3>Vínculos durables entre todas las instituciones</h3>
              <ul class="clean-list">
                <li>Integrar las perspectivas de las distintas disciplinas</li>
                <li>Generar bases conmensurables entre disciplinas</li>
                <li>Construir soluciones transdisciplinarias, integradas en la plataforma</li>
              </ul>
            </div>
          </div>

          <h3 class="sub-heading">Lo que sigue</h3>
          <div class="todo-grid">
            @for (ns of p.next_steps; track ns.area) {
              <div class="todo-col">
                <h4>{{ ns.area }}</h4>
                <ul>
                  @for (it of ns.items; track it) {
                    <li>{{ it }}</li>
                  }
                </ul>
              </div>
            }
          </div>
        </section>
      } @else {
        <div class="loading-box">Cargando información del proyecto...</div>
      }
    </div>
  `,
  styles: [`
    .portal-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      color: var(--sm-ink, #17262E);
    }

    .portal-hero {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 4px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      padding: 36px 34px 28px;
    }

    .eyebrow {
      color: var(--sm-teal, #0E5A6B);
      font-weight: 600;
      font-size: 0.85rem;
      margin: 0 0 12px;
    }

    .portal-hero h1 {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: clamp(1.9rem, 3.6vw, 2.85rem);
      line-height: 1.08;
      letter-spacing: -0.018em;
      margin: 0 0 16px;
      max-width: 20ch;
    }

    .lead {
      font-size: 1.03rem;
      max-width: 66ch;
      margin: 0 0 20px;
      color: var(--sm-ink, #17262E);
      line-height: 1.6;
    }

    .guide {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.25rem;
      line-height: 1.42;
      margin: 0 0 24px;
      padding-left: 18px;
      border-left: 3px solid var(--sm-amber, #D9A21B);
      max-width: 60ch;
      color: var(--sm-ink, #17262E);
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 24px;
    }

    .btn-primary {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 10px 18px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary:hover { background: var(--sm-teal-deep, #0A4756); }

    .btn-ghost {
      background: transparent;
      color: var(--sm-teal, #0E5A6B);
      border: 1px solid var(--sm-teal, #0E5A6B);
      border-radius: 6px;
      padding: 10px 18px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-ghost:hover { background: var(--sm-teal-soft, #DCEAEC); }

    .facts-bar {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      border-top: 1px solid var(--sm-line, #C9D5D6);
      margin: 0;
      padding-top: 16px;
      gap: 16px;
    }

    @media (max-width: 720px) {
      .facts-bar { grid-template-columns: 1fr; }
    }

    .facts-bar dt {
      font-size: 0.78rem;
      color: var(--sm-muted, #55666D);
    }

    .facts-bar dd {
      margin: 2px 0 0;
      font-weight: 600;
      font-size: 0.92rem;
    }

    .portal-section {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 28px 30px;
    }

    .portal-section.alt {
      background: #FAFCFB;
    }

    .kicker {
      font-size: 0.76rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--sm-teal, #0E5A6B);
      font-weight: 700;
      margin: 0 0 6px;
    }

    h2 {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: clamp(1.45rem, 2.5vw, 1.95rem);
      line-height: 1.15;
      margin: 0 0 10px;
    }

    h3 {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: 1.15rem;
      margin: 0 0 6px;
    }

    .intro {
      margin: 0 0 22px;
      color: var(--sm-muted, #55666D);
      max-width: 68ch;
      font-size: 0.95rem;
    }

    .inst-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
    }

    .sm-card {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 16px 18px;
    }

    .sm-card p {
      margin: 0;
      font-size: 0.86rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.45;
    }

    .inst-siglas {
      display: block;
      color: var(--sm-teal, #0E5A6B);
      font-size: 0.95rem;
      margin-bottom: 4px;
    }

    .cols-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    .cols-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 820px) {
      .cols-3, .cols-2 { grid-template-columns: 1fr; }
    }

    .pill-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .soft-pill {
      font-size: 0.8rem;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-ink, #17262E);
    }

    .cycle-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }

    .cycle-step {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.84rem;
      font-weight: 500;
    }

    .step-num {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      font-size: 0.74rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .engines-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--sm-line, #C9D5D6);
    }

    .engines-label {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--sm-muted, #55666D);
    }

    .engine-chip {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      background: var(--sm-teal-soft, #DCEAEC);
      padding: 4px 10px;
      border-radius: 999px;
    }

    .phases-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 22px;
    }

    @media (max-width: 900px) {
      .phases-grid { grid-template-columns: repeat(2, 1fr); }
    }

    .phase-tag {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--sm-teal, #0E5A6B);
    }

    .table-wrap {
      overflow-x: auto;
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
    }

    .prog-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.86rem;
    }

    .prog-table th, .prog-table td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--sm-line, #C9D5D6);
      text-align: left;
    }

    .prog-table thead th {
      background: var(--sm-bg, #F3F6F5);
      font-size: 0.78rem;
      text-transform: uppercase;
      color: var(--sm-muted, #55666D);
    }

    .prog-table tbody tr:last-child th,
    .prog-table tbody tr:last-child td {
      border-bottom: none;
    }

    .bar-track {
      height: 8px;
      background: var(--sm-teal-soft, #DCEAEC);
      border-radius: 999px;
      overflow: hidden;
      min-width: 80px;
    }

    .bar-track.zero {
      background: #e5ebeb;
    }

    .bar-fill {
      height: 100%;
      background: var(--sm-teal, #0E5A6B);
      border-radius: 999px;
    }

    .pct-label {
      display: inline-block;
      margin-top: 3px;
      font-size: 0.74rem;
      color: var(--sm-muted, #55666D);
    }

    .more-details {
      margin-top: 16px;
    }

    .more-details summary {
      cursor: pointer;
      color: var(--sm-teal, #0E5A6B);
      font-weight: 600;
      font-size: 0.9rem;
    }

    .newsrc-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
      margin-top: 12px;
    }

    @media (max-width: 860px) {
      .newsrc-grid { grid-template-columns: 1fr 1fr; }
    }

    .newsrc-col h4 {
      margin: 0 0 6px;
      font-size: 0.82rem;
      color: var(--sm-muted, #55666D);
      text-transform: uppercase;
    }

    .newsrc-col ul {
      margin: 0;
      padding-left: 18px;
      font-size: 0.85rem;
      line-height: 1.55;
    }

    .sw-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    @media (max-width: 820px) {
      .sw-grid { grid-template-columns: 1fr; }
    }

    .sw-card {
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }

    .sw-num {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.6rem;
      font-weight: 500;
      color: var(--sm-teal, #0E5A6B);
      width: 28px;
      flex-shrink: 0;
      line-height: 1;
    }

    .sw-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .sw-prog {
      margin-top: 4px;
    }

    .sw-details summary {
      cursor: pointer;
      color: var(--sm-teal, #0E5A6B);
      font-size: 0.82rem;
      font-weight: 600;
    }

    .sw-details p {
      margin-top: 6px;
    }

    .note {
      margin: 14px 0 0;
      font-size: 0.8rem;
      color: var(--sm-muted, #55666D);
    }

    .step-badge {
      display: inline-flex;
      width: 26px;
      height: 26px;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: var(--sm-amber-soft, #F7EBC8);
      color: var(--sm-ink, #17262E);
      font-weight: 700;
      font-size: 0.82rem;
      margin-bottom: 8px;
    }

    .clean-list {
      margin: 8px 0 0;
      padding-left: 18px;
      font-size: 0.88rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.55;
    }

    .sub-heading {
      margin: 26px 0 12px;
      font-size: 1.25rem;
    }

    .todo-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 820px) {
      .todo-grid { grid-template-columns: 1fr 1fr; }
    }

    .todo-col h4 {
      margin: 0 0 8px;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.05rem;
      font-weight: 500;
      border-bottom: 2px solid var(--sm-amber, #D9A21B);
      padding-bottom: 4px;
      display: inline-block;
    }

    .todo-col ul {
      margin: 0;
      padding-left: 18px;
      font-size: 0.85rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.55;
    }

    .loading-box {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 32px;
      text-align: center;
      color: var(--sm-muted, #55666D);
    }
  `]
})
export class ProjectPortalComponent implements OnInit {
  private smService = inject(SaludMetabolicaService);

  navigateTab = output<string>();
  portal = signal<SmPortalData | null>(null);

  ngOnInit(): void {
    this.smService.getPortalContent().subscribe({
      next: (data) => this.portal.set(data),
      error: () => {}
    });
  }
}
