import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { SaludMetabolicaService, SmQuestionnaireRecord } from '../../core/services/salud-metabolica.service';

@Component({
  selector: 'app-questionnaire',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="q-shell">
      <div class="q-header">
        <div>
          <p class="kicker">Megaproyecto de Salud Metabólica</p>
          <h1>Construyendo una agenda científica compartida</h1>
          <p class="subtitle">
            Recoge posturas, preguntas prioritarias, bases de datos y lecturas imprescindibles para la sesión presencial.
          </p>
        </div>

        @if (isAdmin()) {
          <div class="mode-tabs">
            <button type="button" [class.active]="subTab() === 'form'" (click)="subTab.set('form')">
              Cuestionario
            </button>
            <button type="button" [class.active]="subTab() === 'responses'" (click)="openResponses()">
              Respuestas ({{ allResponses().length }})
            </button>
          </div>
        }
      </div>

      <!-- SUB-VISTA 1: CUESTIONARIO (7 BLOQUES) -->
      @if (subTab() === 'form') {
        @if (savedBanner()) {
          <div class="saved-banner">
            ✓ {{ savedBanner() }}
          </div>
        }

        <form class="q-form" (ngSubmit)="submitForm()">
          <!-- Bloque 1: Sobre ti -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">1</span>
              <h2>Sobre ti</h2>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>Nombre completo *</label>
                <input type="text" [(ngModel)]="perfil.nombre" name="nombre" required />
              </div>
              <div class="field">
                <label>Institución *</label>
                <input type="text" [(ngModel)]="perfil.institucion" name="institucion" placeholder="INSP, INCMNSZ, INMEGEN, CENAPRECE, C3-UNAM..." required />
              </div>
              <div class="field">
                <label>Disciplina principal</label>
                <input type="text" [(ngModel)]="perfil.disciplina" name="disciplina" placeholder="Epidemiología, endocrinología, ciencia de datos..." />
              </div>
              <div class="field">
                <label>Rol en el proyecto</label>
                <input type="text" [(ngModel)]="perfil.rol" name="rol" placeholder="Investigador/a, embajador/a, estudiante..." />
              </div>
            </div>
          </section>

          <!-- Bloque 2: Posturas -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">2</span>
              <h2>Posturas</h2>
            </div>
            <p class="block-hint">Marca las afirmaciones con las que coincidas en cada tema.</p>

            @for (tema of temas; track tema.key) {
              <fieldset class="topic-fieldset">
                <legend>{{ tema.titulo }}</legend>
                <div class="checks-col">
                  @for (frase of tema.frases; track frase) {
                    <label class="check-row">
                      <input
                        type="checkbox"
                        [checked]="isTopicChecked(tema.key, frase)"
                        (change)="toggleTopic(tema.key, frase)"
                      />
                      <span>{{ frase }}</span>
                    </label>
                  }
                </div>
                <input
                  type="text"
                  class="other-input"
                  [ngModel]="posturasOtro[tema.key] || ''"
                  (ngModelChange)="posturasOtro[tema.key] = $event"
                  [name]="'otro_' + tema.key"
                  placeholder="Otro (escribe tu propia postura)..."
                />
              </fieldset>
            }

            <h3 class="sub-h3">¿Qué tan de acuerdo estás con cada afirmación?</h3>
            <div class="likert-wrap">
              <table class="likert-table">
                <thead>
                  <tr>
                    <th>Afirmación</th>
                    <th>1 (Muy en desacuerdo)</th>
                    <th>2</th>
                    <th>3</th>
                    <th>4</th>
                    <th>5 (Muy de acuerdo)</th>
                    <th>No sé</th>
                  </tr>
                </thead>
                <tbody>
                  @for (lk of likertItems; track lk.key) {
                    <tr>
                      <th scope="row">{{ lk.texto }}</th>
                      @for (val of ['1', '2', '3', '4', '5', 'ns']; track val) {
                        <td class="radio-cell">
                          <input
                            type="radio"
                            [name]="'lk_' + lk.key"
                            [value]="val"
                            [checked]="likert[lk.key] === val"
                            (change)="likert[lk.key] = val"
                          />
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <!-- Bloque 3: Medir y actuar -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">3</span>
              <h2>Medir y actuar</h2>
            </div>
            <div class="field">
              <label>¿Qué indicadores consideras indispensables para evaluar la salud metabólica en México?</label>
              <textarea [(ngModel)]="medirActuar.indicadores" name="indicadores" rows="3"></textarea>
            </div>
            <div class="field">
              <label>¿Qué intervención o política tendría mayor impacto si contáramos con mejor evidencia?</label>
              <textarea [(ngModel)]="medirActuar.intervencion" name="intervencion" rows="3"></textarea>
            </div>
          </section>

          <!-- Bloque 4: Datos y colaboración -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">4</span>
              <h2>Datos y colaboración</h2>
            </div>

            <div class="field">
              <label>¿Qué te gustaría poder hacer con la plataforma del proyecto?</label>
              <div class="chips-wrap">
                @for (u of usosOptions; track u) {
                  <label class="chip-check" [class.selected]="usosSelected.has(u)">
                    <input type="checkbox" [checked]="usosSelected.has(u)" (change)="toggleSet(usosSelected, u)" />
                    <span>{{ u }}</span>
                  </label>
                }
              </div>
            </div>

            <div class="field">
              <label>¿Cómo te gustaría contribuir?</label>
              <div class="chips-wrap">
                @for (a of aportesOptions; track a) {
                  <label class="chip-check" [class.selected]="aportesSelected.has(a)">
                    <input type="checkbox" [checked]="aportesSelected.has(a)" (change)="toggleSet(aportesSelected, a)" />
                    <span>{{ a }}</span>
                  </label>
                }
              </div>
            </div>

            <div class="field">
              <label>Bases de datos que conoces o propones integrar (opcional)</label>
              @for (b of bases; track $index) {
                <div class="entry-box">
                  <div class="grid-2">
                    <input type="text" [(ngModel)]="b.nombre" [name]="'base_nom_' + $index" placeholder="Nombre de la base" />
                    <select [(ngModel)]="b.acceso" [name]="'base_acc_' + $index">
                      <option value="">Tipo de acceso</option>
                      <option>Abierto</option>
                      <option>Mediante convenio o solicitud</option>
                      <option>Restringido</option>
                      <option>No lo sé</option>
                    </select>
                  </div>
                  <input type="text" [(ngModel)]="b.contenido" [name]="'base_cont_' + $index" placeholder="¿Qué contiene? (población, periodo, variables)" />
                </div>
              }
              @if (bases.length < 5) {
                <button type="button" class="btn-add" (click)="bases.push({ nombre: '', acceso: '', contenido: '' })">
                  + Agregar otra base de datos
                </button>
              }
            </div>
          </section>

          <!-- Bloque 5: Preguntas -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">5</span>
              <h2>Preguntas que quisieras ver respondidas</h2>
            </div>
            @for (q of preguntas; track $index) {
              <div class="entry-box">
                <textarea [(ngModel)]="q.texto" [name]="'preg_txt_' + $index" rows="2" placeholder="Escribe una pregunta científica prioritaria..."></textarea>
                <div class="grid-2">
                  <select [(ngModel)]="q.tipo" [name]="'preg_tipo_' + $index">
                    <option value="">Tipo de pregunta</option>
                    <option>Mecanismo o causa</option>
                    <option>Definición o medición</option>
                    <option>Predicción</option>
                    <option>Intervención o política</option>
                    <option>Otro</option>
                  </select>
                  <select [(ngModel)]="q.horizonte" [name]="'preg_hor_' + $index">
                    <option value="">¿Cuándo podría responderse?</option>
                    <option>En menos de 2 años</option>
                    <option>En 3 a 5 años</option>
                    <option>En 6 a 10 años</option>
                    <option>No lo sé</option>
                  </select>
                </div>
              </div>
            }
            @if (preguntas.length < 5) {
              <button type="button" class="btn-add" (click)="preguntas.push({ texto: '', tipo: '', horizonte: '' })">
                + Agregar otra pregunta
              </button>
            }
          </section>

          <!-- Bloque 6: Literatura -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">6</span>
              <h2>Literatura imprescindible</h2>
            </div>
            @for (art of literatura; track $index) {
              <div class="entry-box">
                <input type="text" [(ngModel)]="art.referencia" [name]="'lit_ref_' + $index" placeholder="Autores, título, revista, año" />
                <div class="grid-2">
                  <input type="text" [(ngModel)]="art.doi" [name]="'lit_doi_' + $index" placeholder="DOI o enlace (opcional)" />
                  <input type="text" [(ngModel)]="art.por_que" [name]="'lit_why_' + $index" placeholder="¿Por qué lo recomiendas?" />
                </div>
              </div>
            }
            @if (literatura.length < 10) {
              <button type="button" class="btn-add" (click)="literatura.push({ referencia: '', doi: '', por_que: '' })">
                + Agregar otra lectura
              </button>
            }
          </section>

          <!-- Bloque 7: Cierre -->
          <section class="q-block">
            <div class="block-head">
              <span class="block-num">7</span>
              <h2>Cierre</h2>
            </div>
            <div class="field">
              <label>Cuando presentemos la síntesis, tus respuestas pueden aparecer:</label>
              <div class="radios-row">
                <label><input type="radio" name="atribucion" value="con_nombre" [(ngModel)]="cierre.atribucion" /> Con mi nombre</label>
                <label><input type="radio" name="atribucion" value="disciplina" [(ngModel)]="cierre.atribucion" /> Solo con mi disciplina</label>
                <label><input type="radio" name="atribucion" value="anonimo" [(ngModel)]="cierre.atribucion" /> De forma anónima</label>
              </div>
            </div>

            <div class="field">
              <label>Comentarios adicionales sobre la sesión o el proyecto (opcional)</label>
              <textarea [(ngModel)]="cierre.comentarios" name="comentarios" rows="3"></textarea>
            </div>

            <label class="check-row consent">
              <input type="checkbox" [(ngModel)]="cierre.consentimiento" name="consentimiento" required />
              <span>Acepto que mis respuestas se usen para preparar la sesión y para análisis internos del grupo. *</span>
            </label>

            <div class="submit-row">
              <button type="submit" class="btn-primary" [disabled]="isSaving() || !cierre.consentimiento">
                {{ isSaving() ? 'Guardando...' : (existingFolio() ? 'Actualizar mis respuestas (' + existingFolio() + ')' : 'Enviar respuestas') }}
              </button>
            </div>
          </section>
        </form>
      }

      <!-- SUB-VISTA 2: PANEL DE RESPUESTAS (COORDINACIÓN) -->
      @if (subTab() === 'responses') {
        <section class="responses-card">
          <div class="resp-toolbar">
            <h2>Respuestas registradas ({{ allResponses().length }})</h2>
            <div class="export-btns">
              <a [href]="csvUrl" class="btn-outline" target="_blank">Descargar CSV</a>
              <a [href]="jsonUrl" class="btn-outline" target="_blank">Descargar JSON</a>
            </div>
          </div>

          @if (allResponses().length === 0) {
            <p class="empty-msg">Todavía no se han enviado respuestas al cuestionario.</p>
          } @else {
            <div class="table-wrap">
              <table class="resp-table">
                <thead>
                  <tr>
                    <th>Folio</th>
                    <th>Nombre</th>
                    <th>Institución</th>
                    <th>Disciplina</th>
                    <th>Atribución</th>
                    <th>Envíos</th>
                    <th>Actualizado</th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of allResponses(); track r.folio) {
                    <tr (click)="selectedResponse.set(r)" [class.sel-row]="selectedResponse()?.folio === r.folio">
                      <td><strong>{{ r.folio }}</strong></td>
                      <td>{{ r.name }}</td>
                      <td>{{ r.institution || '—' }}</td>
                      <td>{{ r.discipline || '—' }}</td>
                      <td>{{ r.attribution }}</td>
                      <td>{{ r.submissions }}</td>
                      <td>{{ r.updated_at | date:'short' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (selectedResponse(); as sr) {
              <div class="resp-detail">
                <div class="resp-detail-head">
                  <h3>{{ sr.folio }} · {{ sr.name }}</h3>
                  <button type="button" class="close-btn" (click)="selectedResponse.set(null)">✕</button>
                </div>
                <p class="meta-line">{{ sr.institution }} · {{ sr.discipline }} · {{ sr.user_email }}</p>
                @if (sr.data?.datos_colaboracion?.usos?.length) {
                  <p><strong>Usos deseados:</strong> {{ sr.data.datos_colaboracion.usos.join(', ') }}</p>
                }
                @if (sr.data?.datos_colaboracion?.aportes?.length) {
                  <p><strong>Aportes:</strong> {{ sr.data.datos_colaboracion.aportes.join(', ') }}</p>
                }
                @if (sr.data?.cierre?.comentarios) {
                  <p><strong>Comentarios:</strong> {{ sr.data.cierre.comentarios }}</p>
                }
              </div>
            }
          }
        </section>
      }
    </div>
  `,
  styles: [`
    .q-shell {
      max-width: 960px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
      color: var(--sm-ink, #17262E);
    }

    .q-header {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 4px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      padding: 24px 26px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }

    .kicker {
      margin: 0 0 6px;
      font-size: 0.76rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--sm-teal, #0E5A6B);
    }

    .q-header h1 {
      margin: 0 0 6px;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: 1.85rem;
      line-height: 1.15;
    }

    .subtitle {
      margin: 0;
      font-size: 0.9rem;
      color: var(--sm-muted, #55666D);
      max-width: 60ch;
    }

    .mode-tabs {
      display: flex;
      gap: 6px;
    }

    .mode-tabs button {
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-ink, #17262E);
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
    }

    .mode-tabs button.active {
      background: var(--sm-teal, #0E5A6B);
      border-color: var(--sm-teal, #0E5A6B);
      color: #ffffff;
    }

    .saved-banner {
      background: var(--sm-teal-soft, #DCEAEC);
      border: 1px solid var(--sm-teal, #0E5A6B);
      color: var(--sm-teal-deep, #0A4756);
      padding: 12px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.9rem;
    }

    .q-form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .q-block {
      background: var(--sm-surface, #FFFFFF);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 22px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .block-head {
      display: flex;
      align-items: center;
      gap: 10px;
      border-bottom: 1px solid var(--sm-line, #C9D5D6);
      padding-bottom: 10px;
    }

    .block-num {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      font-weight: 700;
      font-size: 0.85rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .block-head h2 {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: 1.35rem;
    }

    .block-hint {
      margin: 0;
      font-size: 0.85rem;
      color: var(--sm-muted, #55666D);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    @media (max-width: 720px) {
      .grid-2 { grid-template-columns: 1fr; }
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .field label {
      font-size: 0.84rem;
      font-weight: 600;
    }

    input[type="text"], textarea, select {
      width: 100%;
      box-sizing: border-box;
      padding: 9px 11px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      font-size: 0.88rem;
      font-family: inherit;
      background: #ffffff;
      color: var(--sm-ink, #17262E);
    }

    input[type="text"]:focus, textarea:focus, select:focus {
      outline: none;
      border-color: var(--sm-teal, #0E5A6B);
    }

    .topic-fieldset {
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 14px 16px;
      margin: 0;
      background: #FAFCFB;
    }

    .topic-fieldset legend {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.05rem;
      font-weight: 500;
      padding: 0 6px;
      color: var(--sm-ink, #17262E);
    }

    .checks-col {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin-bottom: 10px;
    }

    .check-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 0.87rem;
      cursor: pointer;
    }

    .check-row input {
      margin-top: 3px;
      accent-color: var(--sm-teal, #0E5A6B);
    }

    .other-input {
      background: #ffffff;
    }

    .sub-h3 {
      margin: 8px 0 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
      font-size: 1.15rem;
    }

    .likert-wrap, .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
    }

    .likert-table, .resp-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.82rem;
    }

    .likert-table th, .likert-table td,
    .resp-table th, .resp-table td {
      padding: 9px 10px;
      border-bottom: 1px solid var(--sm-line, #C9D5D6);
      text-align: left;
    }

    .likert-table thead th, .resp-table thead th {
      background: var(--sm-bg, #F3F6F5);
      font-size: 0.75rem;
      color: var(--sm-muted, #55666D);
    }

    .radio-cell {
      text-align: center !important;
    }

    .radio-cell input {
      accent-color: var(--sm-teal, #0E5A6B);
    }

    .chips-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .chip-check {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 999px;
      background: var(--sm-bg, #F3F6F5);
      font-size: 0.82rem;
      cursor: pointer;
    }

    .chip-check.selected {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
      color: var(--sm-teal-deep, #0A4756);
      font-weight: 600;
    }

    .entry-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      background: #FAFCFB;
    }

    .btn-add {
      align-self: flex-start;
      background: transparent;
      border: 1px dashed var(--sm-teal, #0E5A6B);
      color: var(--sm-teal, #0E5A6B);
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }

    .radios-row {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      font-size: 0.88rem;
    }

    .radios-row input { accent-color: var(--sm-teal, #0E5A6B); }

    .consent {
      background: var(--sm-amber-soft, #F7EBC8);
      padding: 10px 12px;
      border-radius: 6px;
    }

    .submit-row {
      padding-top: 4px;
    }

    .btn-primary {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 11px 22px;
      font-size: 0.92rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary:hover:not(:disabled) { background: var(--sm-teal-deep, #0A4756); }
    .btn-primary:disabled { opacity: 0.55; cursor: default; }

    .responses-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .resp-toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }

    .resp-toolbar h2 {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-weight: 500;
    }

    .export-btns {
      display: flex;
      gap: 8px;
    }

    .btn-outline {
      padding: 7px 12px;
      border: 1px solid var(--sm-teal, #0E5A6B);
      color: var(--sm-teal, #0E5A6B);
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      text-decoration: none;
    }
    .btn-outline:hover { background: var(--sm-teal-soft, #DCEAEC); }

    .resp-table tbody tr { cursor: pointer; }
    .resp-table tbody tr:hover { background: var(--sm-bg, #F3F6F5); }
    .resp-table tbody tr.sel-row { background: var(--sm-teal-soft, #DCEAEC); }

    .resp-detail {
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 14px 16px;
      font-size: 0.86rem;
    }

    .resp-detail-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .resp-detail-head h3 {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
    }

    .close-btn {
      background: none;
      border: none;
      cursor: pointer;
      color: var(--sm-muted, #55666D);
    }

    .meta-line {
      color: var(--sm-muted, #55666D);
      margin-top: 4px;
    }

    .empty-msg {
      color: var(--sm-muted, #55666D);
      font-size: 0.88rem;
    }
  `]
})
export class QuestionnaireComponent implements OnInit {
  private authService = inject(AuthService);
  private smService = inject(SaludMetabolicaService);

  subTab = signal<'form' | 'responses'>('form');
  isSaving = signal<boolean>(false);
  savedBanner = signal<string | null>(null);
  existingFolio = signal<string | null>(null);
  allResponses = signal<SmQuestionnaireRecord[]>([]);
  selectedResponse = signal<SmQuestionnaireRecord | null>(null);

  csvUrl = this.smService.getExportResponsesUrl('csv');
  jsonUrl = this.smService.getExportResponsesUrl('json');

  isAdmin(): boolean {
    return (this.authService.currentUser()?.role || '').toUpperCase() === 'ADMIN';
  }

  perfil = { nombre: '', institucion: '', disciplina: '', rol: '' };
  posturas: Record<string, string[]> = {};
  posturasOtro: Record<string, string> = {};
  likert: Record<string, string> = {};
  medirActuar = { indicadores: '', intervencion: '' };
  usosSelected = new Set<string>();
  aportesSelected = new Set<string>();
  bases: Array<{ nombre: string; acceso: string; contenido: string }> = [{ nombre: '', acceso: '', contenido: '' }];
  preguntas: Array<{ texto: string; tipo: string; horizonte: string }> = [{ texto: '', tipo: '', horizonte: '' }];
  literatura: Array<{ referencia: string; doi: string; por_que: string }> = [{ referencia: '', doi: '', por_que: '' }];
  cierre = { atribucion: 'con_nombre', comentarios: '', consentimiento: false };

  temas = [
    {
      key: 'definicion',
      titulo: '¿Qué es la salud metabólica?',
      frases: [
        'Es la ausencia de factores de riesgo y de enfermedad metabólica.',
        'Es tener los marcadores clínicos dentro de rangos aceptables.',
        'Es la capacidad del organismo de adaptarse a su entorno.',
        'Es un estado de bienestar físico, mental y social.',
        'Es, ante todo, un resultado de cómo está organizada la sociedad.',
        'Todavía no tenemos una definición satisfactoria.'
      ]
    },
    {
      key: 'centro',
      titulo: '¿Hay un elemento central en el sistema que queremos modelar?',
      frases: [
        'La obesidad es el nodo por el que pasa casi todo lo demás.',
        'Importa más dónde se acumula la grasa que cuánto pesa la persona.',
        'La resistencia a la insulina sería un mejor elemento central que la obesidad.',
        'No hay nodo central, solo interacciones.'
      ]
    },
    {
      key: 'ponderar',
      titulo: '¿Se puede decir cuánto pesa cada factor?',
      frases: [
        'Sí, puede estimarse desde ahora con el juicio de expertos.',
        'Solo puede salir del análisis de los datos.',
        'El peso de cada factor cambia de una población a otra y no se puede trasladar.',
        'Ponderar factores por separado no tiene sentido en un sistema complejo.'
      ]
    },
    {
      key: 'agencia',
      titulo: '¿Quién tiene que cambiar?',
      frases: [
        'Cada persona debe hacerse responsable de su salud.',
        'Sin cambiar el entorno, las recomendaciones individuales sirven de poco.',
        'Primero el Estado debe garantizar las condiciones; después se le puede exigir a la persona.',
        'Hace falta regular más a la industria de alimentos y bebidas.',
        'Hace falta educación en salud desde la escuela.'
      ]
    },
    {
      key: 'genetica',
      titulo: '¿Qué lugar tiene la genética?',
      frases: [
        'Es un factor menor frente al entorno.',
        'Es central: la población mexicana tiene una susceptibilidad particular.',
        'Como no se puede modificar, no debería ser prioridad del proyecto.',
        'Es clave para personalizar la prevención y el tratamiento.'
      ]
    },
    {
      key: 'nivel',
      titulo: '¿Dónde está lo que más nos falta entender?',
      frases: [
        'En los mecanismos biológicos (genes, tejidos, microbiota).',
        'En las exposiciones químicas y ambientales.',
        'En la salud mental y la conducta.',
        'En los procesos sociales, económicos y culturales.',
        'En cómo se conectan esos niveles entre sí.'
      ]
    },
    {
      key: 'genero',
      titulo: '¿Qué explica las diferencias entre mujeres y hombres?',
      frases: [
        'Las hormonas y la composición corporal a lo largo de la vida.',
        'Los embarazos y el peso que queda después de cada uno.',
        'La carga de cuidados y la falta de tiempo.',
        'La inseguridad en el espacio público.',
        'Quién decide en el hogar qué se come.'
      ]
    },
    {
      key: 'prioridad',
      titulo: '¿A dónde deberían ir primero los recursos?',
      frases: [
        'A prevenir en la población general.',
        'A detectar y atender a las personas en riesgo.',
        'A controlar mejor a quienes ya tienen la enfermedad y evitar complicaciones.',
        'A la gestación y la infancia.',
        'A coordinar mejor los servicios de salud.'
      ]
    }
  ];

  likertItems = [
    { key: 'dieta_af', texto: 'Mientras el debate siga centrado en dieta y actividad física, no vamos a entender el problema.' },
    { key: 'quimicos', texto: 'Los contaminantes químicos (plaguicidas, plásticos, metales) deberían tener un lugar comparable al de la dieta.' },
    { key: 'transferir', texto: 'La evidencia generada en otras poblaciones puede aplicarse en México con ajustes menores.' },
    { key: 'mental', texto: 'La salud mental debería tratarse como parte de la salud metabólica y no como un factor externo.' },
    { key: 'microbiota', texto: 'En diez años, el perfil de microbiota será parte de la evaluación clínica habitual.' },
    { key: 'tiempo', texto: 'La falta de tiempo (traslados, jornadas, cuidados) explica tanto como el ingreso.' },
    { key: 'prediccion', texto: 'Con datos suficientes, es posible predecir a nivel individual quién desarrollará enfermedad metabólica.' },
    { key: 'farmacos', texto: 'Los nuevos fármacos contra la obesidad cambiarán sustancialmente la epidemia en México en la próxima década.' },
    { key: 'compartir', texto: 'Mi institución estaría dispuesta a compartir datos con el proyecto si hay reglas claras de acceso y autoría.' }
  ];

  usosOptions = [
    'Explorar datos integrados de varias fuentes',
    'Construir o probar modelos predictivos',
    'Simular el efecto de intervenciones',
    'Ver mapas de relaciones entre variables',
    'Consultar la literatura con ayuda de IA',
    'Encontrar colaboradores de otras disciplinas'
  ];

  aportesOptions = [
    'Datos o cohortes',
    'Experiencia clínica',
    'Métodos de análisis o modelado',
    'Validación de modelos y resultados',
    'Estudiantes o tesistas',
    'Vínculo con política pública o programas',
    'Difusión y comunicación'
  ];

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.perfil.nombre = user.full_name || '';
      this.perfil.institucion = user.institution_name || '';
    }

    this.smService.getMyQuestionnaire().subscribe({
      next: (res) => {
        if (res.has_response && res.response) {
          this.existingFolio.set(res.response.folio);
          const d = res.response.data || {};
          if (d.perfil) this.perfil = { ...this.perfil, ...d.perfil };
          if (d.posturas) {
            for (const k of Object.keys(d.posturas)) {
              this.posturas[k] = d.posturas[k]?.marcadas || [];
              this.posturasOtro[k] = d.posturas[k]?.otro || '';
            }
          }
          if (d.likert) this.likert = { ...d.likert };
          if (d.medir_actuar) this.medirActuar = { ...this.medirActuar, ...d.medir_actuar };
          if (d.datos_colaboracion?.usos) this.usosSelected = new Set(d.datos_colaboracion.usos);
          if (d.datos_colaboracion?.aportes) this.aportesSelected = new Set(d.datos_colaboracion.aportes);
          if (d.datos_colaboracion?.bases?.length) this.bases = d.datos_colaboracion.bases;
          if (d.preguntas?.length) this.preguntas = d.preguntas;
          if (d.literatura?.length) this.literatura = d.literatura;
          if (d.cierre) this.cierre = { ...this.cierre, ...d.cierre };
        }
      },
      error: () => {}
    });

    if (this.isAdmin()) {
      this.loadResponses();
    }
  }

  openResponses(): void {
    this.subTab.set('responses');
    this.loadResponses();
  }

  private loadResponses(): void {
    this.smService.listResponses().subscribe({
      next: (list) => this.allResponses.set(list || []),
      error: () => {}
    });
  }

  isTopicChecked(key: string, frase: string): boolean {
    return (this.posturas[key] || []).includes(frase);
  }

  toggleTopic(key: string, frase: string): void {
    const arr = this.posturas[key] || [];
    if (arr.includes(frase)) {
      this.posturas[key] = arr.filter(x => x !== frase);
    } else {
      this.posturas[key] = [...arr, frase];
    }
  }

  toggleSet(set: Set<string>, val: string): void {
    if (set.has(val)) set.delete(val);
    else set.add(val);
  }

  submitForm(): void {
    if (!this.cierre.consentimiento) return;
    this.isSaving.set(true);

    const posturasPayload: Record<string, any> = {};
    for (const t of this.temas) {
      posturasPayload[t.key] = {
        marcadas: this.posturas[t.key] || [],
        otro: this.posturasOtro[t.key] || ''
      };
    }

    const payload = {
      perfil: this.perfil,
      posturas: posturasPayload,
      likert: this.likert,
      medir_actuar: this.medirActuar,
      datos_colaboracion: {
        usos: Array.from(this.usosSelected),
        aportes: Array.from(this.aportesSelected),
        bases: this.bases.filter(b => b.nombre.trim())
      },
      preguntas: this.preguntas.filter(q => q.texto.trim()),
      literatura: this.literatura.filter(l => l.referencia.trim()),
      cierre: this.cierre
    };

    this.smService.saveQuestionnaire(payload).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        this.existingFolio.set(res.response.folio);
        this.savedBanner.set(`Respuestas guardadas correctamente (folio ${res.response.folio}).`);
        if (this.isAdmin()) this.loadResponses();
      },
      error: () => {
        this.isSaving.set(false);
      }
    });
  }
}
