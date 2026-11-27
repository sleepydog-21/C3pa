import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DirectoryGroup,
  DirectoryPerson,
  DirectoryProject,
  DirectoryService
} from '../../core/services/directory.service';
import { ChatDockService } from '../../core/services/chat-dock.service';

type DirectoryView = 'project' | 'groups' | 'people';
type AssociateMode = 'people' | 'group';

function norm(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Component({
  selector: 'app-collaborators-directory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="dir-page">
      <header class="dir-hero">
        <div class="dir-hero-text">
          <p class="dir-eyebrow">Colaboradores por proyecto · Red LNCC</p>
          <h1>Colaboradores</h1>
          <p class="dir-lead">
            Consulta primero a quienes participan en cada proyecto. Puedes asociar perfiles del directorio LNCC a <strong>{{ activeProject()?.name || 'Megaproyecto de Salud Metabólica' }}</strong> o crear nuevos grupos de trabajo.
          </p>
        </div>

        @if (stats(); as st) {
          <div class="dir-stats">
            <div class="stat-box stat-primary">
              <strong>{{ activeProject()?.members_count || 0 }}</strong>
              <span>En el proyecto</span>
            </div>
            <div class="stat-box">
              <strong>{{ platformProjects().length }}</strong>
              <span>{{ platformProjects().length === 1 ? 'Proyecto' : 'Proyectos' }}</span>
            </div>
            <div class="stat-box">
              <strong>{{ st.units_count || 0 }}</strong>
              <span>Unidades LNCC</span>
            </div>
            <div class="stat-box">
              <strong>{{ st.people_count }}</strong>
              <span>Directorio LNCC</span>
            </div>
          </div>
        }
      </header>

      <!-- Barra principal: primero Por proyecto, luego Grupos LNCC, luego Directorio completo -->
      <div class="dir-toolbar">
        <div class="sub-tabs" role="tablist">
          <button
            type="button"
            [class.active]="activeView() === 'project'"
            (click)="activeView.set('project')"
          >
            Por proyecto ({{ activeProject()?.members_count || 0 }})
          </button>
          <button
            type="button"
            [class.active]="activeView() === 'groups'"
            (click)="activeView.set('groups')"
          >
            Grupos y redes LNCC ({{ filteredGroups().length }})
          </button>
          <button
            type="button"
            [class.active]="activeView() === 'people'"
            (click)="activeView.set('people')"
          >
            Directorio LNCC ({{ allPeople().length }})
          </button>
        </div>

        <!-- Selector de proyecto (en la vista Por proyecto) -->
        @if (activeView() === 'project') {
          <div class="project-bar">
            <div class="project-pills">
              @for (proj of platformProjects(); track proj.id) {
                <button
                  type="button"
                  class="project-pill"
                  [class.active]="selectedProjectId() === proj.id"
                  (click)="selectedProjectId.set(proj.id)"
                >
                  <span>{{ proj.name }}</span>
                  <span class="pill-count">{{ proj.members_count }}</span>
                </button>
              }
            </div>
            <div class="project-bar-actions">
              <button type="button" class="btn-primary-sm" (click)="openAssociateModal()">
                + Asociar personas
              </button>
              <button type="button" class="btn-ghost" (click)="openNewProjectModal()">
                + Nuevo proyecto
              </button>
            </div>
          </div>
        }

        <div class="dir-filters">
          <input
            type="search"
            class="search-input"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            [placeholder]="activeView() === 'project'
              ? 'Buscar dentro de ' + (activeProject()?.name || 'este proyecto') + ' por nombre, rol o institución...'
              : activeView() === 'groups'
                ? 'Buscar unidad, proyecto, institución o nombre de integrante...'
                : 'Buscar en todo el directorio LNCC por nombre, correo, institución o grupo...'"
          />

          @if (activeView() === 'people') {
            <select
              class="filter-select"
              [ngModel]="selectedGroupFilter()"
              (ngModelChange)="selectedGroupFilter.set($event)"
            >
              <option value="all">Todos los grupos ({{ allGroups().length }})</option>
              @for (g of selectableGroups(); track g.id) {
                <option [value]="g.id">{{ g.kind_label }}: {{ g.name }} ({{ g.members_count }})</option>
              }
            </select>
          } @else if (activeView() === 'groups') {
            <div class="kind-pills">
              @for (k of groupKinds; track k.key) {
                <button
                  type="button"
                  class="kind-pill"
                  [class.active]="selectedKind() === k.key"
                  (click)="selectedKind.set(k.key)"
                >
                  {{ k.label }}
                </button>
              }
            </div>
          }
        </div>
      </div>

      @if (feedbackMessage()) {
        <div class="feedback-toast">{{ feedbackMessage() }}</div>
      }

      @if (directoryService.loading() && !directoryService.overview()) {
        <div class="empty-state">Cargando directorio de colaboradores LNCC...</div>
      } @else if (activeView() === 'project') {
        <!-- VISTA 1 (PRINCIPAL): COLABORADORES DEL PROYECTO ACTIVO -->
        @if (activeProject(); as proj) {
          <div class="project-summary-strip">
            <div>
              <h2>{{ proj.name }}</h2>
              @if (proj.summary) {
                <p>{{ proj.summary }}</p>
              }
            </div>
            <button type="button" class="btn-tag" (click)="copyMention(proj.name)">
              Copiar &#64;{{ proj.name }}
            </button>
          </div>

          @if (filteredProjectMembers().length === 0) {
            <div class="empty-state">
              @if (proj.members_count === 0) {
                <p>Todavía no hay personas asociadas a <strong>{{ proj.name }}</strong>.</p>
                <button type="button" class="btn-primary" (click)="openAssociateModal()">
                  + Asociar colaboradores desde LNCC
                </button>
              } @else {
                <p>No hay coincidencias con "{{ searchQuery() }}" dentro de este proyecto.</p>
              }
            </div>
          } @else {
            <div class="people-grid">
              @for (member of filteredProjectMembers(); track member.id) {
                <article class="person-card" (click)="openProfileById(member.id)">
                  <div class="person-head">
                    @if (member.avatar_url) {
                      <img [src]="member.avatar_url" [alt]="member.full_name" class="avatar-img" />
                    } @else {
                      <div class="avatar-initials">{{ initials(member.full_name) }}</div>
                    }
                    <div class="person-meta">
                      <div class="person-name-row">
                        <h3>{{ member.full_name }}</h3>
                      </div>
                      <span class="role-badge">{{ member.role || 'Integrante' }}</span>
                      <p class="person-pos">{{ member.position }}</p>
                      <p class="person-inst">{{ member.institution_name || 'LNCC · C3-UNAM' }}</p>
                    </div>
                  </div>

                  <div class="person-actions" (click)="$event.stopPropagation()">
                    <div class="actions-left">
                      <button type="button" class="btn-ghost" (click)="openProfileById(member.id)">
                        Ver perfil
                      </button>
                      <button type="button" class="btn-tag" (click)="copyMention(member.full_name)">
                        &#64;mención
                      </button>
                    </div>
                    <button
                      type="button"
                      class="btn-remove-sm"
                      [disabled]="saving()"
                      (click)="removeMemberFromActiveProject(member.id, member.full_name)"
                      title="Quitar de este proyecto"
                    >
                      Quitar
                    </button>
                  </div>
                </article>
              }
            </div>
          }
        }
      } @else if (activeView() === 'groups') {
        <!-- VISTA 2: GRUPOS Y REDES DE LNCC -->
        @if (filteredGroups().length === 0) {
          <div class="empty-state">
            No se encontraron grupos o nodos con ese filtro.
          </div>
        } @else {
          <div class="groups-list">
            @for (group of filteredGroups(); track group.id) {
              <section class="group-card" [class.expanded]="expandedGroupId() === group.id">
                <div class="group-header" (click)="toggleGroup(group.id)">
                  <div class="group-title-wrap">
                    <span class="kind-badge">{{ group.kind_label }}</span>
                    <h3>{{ group.name }}</h3>
                    <span class="member-count">{{ group.members_count }} integrantes</span>
                  </div>
                  <div class="group-header-actions" (click)="$event.stopPropagation()">
                    @if (group.members_count > 0 && activeProject() && group.id !== activeProject()!.id) {
                      <button
                        type="button"
                        class="btn-associate-sm"
                        [disabled]="saving()"
                        (click)="associateGroupToActiveProject(group)"
                      >
                        + Asociar a {{ shortProjectName() }}
                      </button>
                    }
                    <button type="button" class="btn-tag" (click)="copyMention(group.name)">
                      Copiar &#64;grupo
                    </button>
                    <button type="button" class="btn-expand" (click)="toggleGroup(group.id)">
                      {{ expandedGroupId() === group.id ? 'Ocultar' : 'Ver miembros' }}
                    </button>
                  </div>
                </div>

                @if (group.summary) {
                  <p class="group-summary">{{ group.summary }}</p>
                }

                @if (expandedGroupId() === group.id) {
                  <div class="group-members-panel">
                    @if (group.members.length === 0) {
                      <p class="no-members">Sin integrantes vinculados en la red.</p>
                    } @else {
                      <div class="members-grid">
                        @for (m of group.members; track m.id) {
                          <div class="member-item" (click)="openProfileById(m.id)">
                            <div class="member-left">
                              @if (m.avatar_url) {
                                <img [src]="m.avatar_url" [alt]="m.full_name" class="mini-avatar-img" />
                              } @else {
                                <span class="mini-avatar">{{ initials(m.full_name) }}</span>
                              }
                              <div>
                                <strong>{{ m.full_name }}</strong>
                                <small>{{ m.role || m.position }}</small>
                              </div>
                            </div>
                            <div class="member-right-btns" (click)="$event.stopPropagation()">
                              @if (!isInActiveProject(m.id)) {
                                <button
                                  type="button"
                                  class="mini-add-btn"
                                  [disabled]="saving()"
                                  (click)="quickAssociatePerson(m.id, m.full_name)"
                                  [title]="'Asociar a ' + (activeProject()?.name || 'proyecto')"
                                >
                                  +
                                </button>
                              } @else {
                                <span class="mini-in-proj" title="Ya está en el proyecto">✓</span>
                              }
                              <button
                                type="button"
                                class="mini-mention-btn"
                                (click)="copyMention(m.full_name)"
                                title="Copiar etiqueta para comentarios"
                              >
                                &#64;
                              </button>
                            </div>
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              </section>
            }
          </div>
        }
      } @else {
        <!-- VISTA 3: DIRECTORIO COMPLETO LNCC (TODAS LAS PERSONAS) -->
        @if (filteredPeople().length === 0) {
          <div class="empty-state">
            No se encontraron personas con esos criterios. Prueba con otro nombre o grupo.
          </div>
        } @else {
          <div class="people-grid">
            @for (person of filteredPeople(); track person.id) {
              <article class="person-card" (click)="openProfile(person)">
                <div class="person-head">
                  @if (person.avatar_url) {
                    <img [src]="person.avatar_url" [alt]="person.full_name" class="avatar-img" />
                  } @else {
                    <div class="avatar-initials">{{ initials(person.full_name) }}</div>
                  }
                  <div class="person-meta">
                    <h3>{{ person.full_name }}</h3>
                    @if (isInActiveProject(person.id)) {
                      <span class="in-project-badge">En {{ shortProjectName() }}</span>
                    }
                    <p class="person-pos">{{ person.position }}</p>
                    <p class="person-inst">{{ person.institution_name }}</p>
                  </div>
                </div>

                @if (person.groups.length > 0) {
                  <div class="chip-row">
                    @for (g of person.groups.slice(0, 3); track g.id) {
                      <span class="chip" (click)="$event.stopPropagation(); jumpToGroup(g.id)">
                        {{ g.name }}
                      </span>
                    }
                    @if (person.groups.length > 3) {
                      <span class="chip chip-muted">+{{ person.groups.length - 3 }} más</span>
                    }
                  </div>
                }

                <div class="person-actions" (click)="$event.stopPropagation()">
                  @if (isInActiveProject(person.id)) {
                    <button type="button" class="btn-ghost" (click)="openProfile(person)">
                      Ver perfil
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="btn-associate-sm"
                      [disabled]="saving()"
                      (click)="quickAssociatePerson(person.id, person.full_name)"
                    >
                      + Asociar a {{ shortProjectName() }}
                    </button>
                  }
                  <button type="button" class="btn-tag" (click)="copyMention(person.full_name)">
                    &#64;mención
                  </button>
                </div>
              </article>
            }
          </div>
        }
      }

      <!-- MODAL: ASOCIAR PERSONAS O GRUPOS AL PROYECTO ACTIVO -->
      @if (associateModalOpen() && activeProject(); as proj) {
        <div class="modal-backdrop" (click)="associateModalOpen.set(false)">
          <div class="profile-modal" (click)="$event.stopPropagation()">
            <div class="modal-top">
              <div>
                <span class="kind-badge">Asociar al proyecto</span>
                <h2>{{ proj.name }}</h2>
                <p class="modal-pos">Elige personas del directorio LNCC o importa un grupo completo.</p>
              </div>
              <button type="button" class="btn-close" (click)="associateModalOpen.set(false)" aria-label="Cerrar">✕</button>
            </div>

            <div class="modal-body">
              <div class="assoc-mode-tabs">
                <button
                  type="button"
                  [class.active]="associateMode() === 'people'"
                  (click)="associateMode.set('people')"
                >
                  Seleccionar personas
                </button>
                <button
                  type="button"
                  [class.active]="associateMode() === 'group'"
                  (click)="associateMode.set('group')"
                >
                  Importar desde grupo o unidad LNCC
                </button>
              </div>

              <div class="role-row">
                <label for="assoc-role">Rol en el proyecto:</label>
                <select id="assoc-role" [ngModel]="associateRole()" (ngModelChange)="associateRole.set($event)">
                  <option value="Integrante">Integrante</option>
                  <option value="Investigador(a)">Investigador(a)</option>
                  <option value="Coordinación">Coordinación</option>
                  <option value="Colaborador(a)">Colaborador(a)</option>
                  <option value="Estudiante">Estudiante</option>
                </select>
              </div>

              @if (associateMode() === 'people') {
                <input
                  type="search"
                  class="search-input"
                  [ngModel]="associateSearch()"
                  (ngModelChange)="associateSearch.set($event)"
                  placeholder="Buscar persona en LNCC por nombre, institución o unidad..."
                />

                <div class="checklist-box">
                  @for (person of associateCandidates(); track person.id) {
                    <label class="check-row" [class.checked]="isCandidateSelected(person.id)">
                      <input
                        type="checkbox"
                        [checked]="isCandidateSelected(person.id)"
                        (change)="toggleCandidate(person.id)"
                      />
                      <div class="check-info">
                        <strong>{{ person.full_name }}</strong>
                        <small>{{ person.position }} · {{ person.institution_name }}</small>
                      </div>
                    </label>
                  } @empty {
                    <p class="no-members">No hay más personas disponibles con ese filtro.</p>
                  }
                </div>
              } @else {
                <div class="form-stack">
                  <label>Elige una unidad, proyecto o institución de LNCC:</label>
                  <select
                    class="filter-select full-w"
                    [ngModel]="associateFromGroupId()"
                    (ngModelChange)="associateFromGroupId.set($event)"
                  >
                    <option value="">-- Selecciona un grupo LNCC --</option>
                    @for (g of selectableGroups(); track g.id) {
                      <option [value]="g.id">{{ g.kind_label }}: {{ g.name }} ({{ g.members_count }} integrantes)</option>
                    }
                  </select>
                  <p class="hint-text">Se asociarán todas las personas vinculadas a ese grupo al proyecto actual.</p>
                </div>
              }
            </div>

            <div class="modal-footer">
              <button type="button" class="btn-secondary" (click)="associateModalOpen.set(false)">
                Cancelar
              </button>
              @if (associateMode() === 'people') {
                <button
                  type="button"
                  class="btn-primary"
                  [disabled]="saving() || selectedCandidateIds().length === 0"
                  (click)="confirmAssociatePeople()"
                >
                  {{ saving() ? 'Guardando...' : 'Asociar seleccionadas (' + selectedCandidateIds().length + ')' }}
                </button>
              } @else {
                <button
                  type="button"
                  class="btn-primary"
                  [disabled]="saving() || !associateFromGroupId()"
                  (click)="confirmAssociateFromGroup()"
                >
                  {{ saving() ? 'Importando...' : 'Asociar grupo al proyecto' }}
                </button>
              }
            </div>
          </div>
        </div>
      }

      <!-- MODAL: CREAR O ACTIVAR UN NUEVO PROYECTO / GRUPO -->
      @if (newProjectModalOpen()) {
        <div class="modal-backdrop" (click)="newProjectModalOpen.set(false)">
          <div class="profile-modal modal-compact" (click)="$event.stopPropagation()">
            <div class="modal-top">
              <div>
                <span class="kind-badge">Nuevo grupo de trabajo</span>
                <h2>Crear o activar proyecto</h2>
                <p class="modal-pos">Agrega otro proyecto o grupo para organizar a sus colaboradores por separado.</p>
              </div>
              <button type="button" class="btn-close" (click)="newProjectModalOpen.set(false)" aria-label="Cerrar">✕</button>
            </div>

            <div class="modal-body">
              <div class="form-stack">
                <label>Activar un proyecto o unidad existente de LNCC (opcional):</label>
                <select
                  class="filter-select full-w"
                  [ngModel]="newProjectSourceGroupId()"
                  (ngModelChange)="onSelectSourceGroupForProject($event)"
                >
                  <option value="">Crear proyecto desde cero</option>
                  @for (g of importableLnccProjects(); track g.id) {
                    <option [value]="g.id">{{ g.kind_label }}: {{ g.name }} ({{ g.members_count }} integrantes)</option>
                  }
                </select>
              </div>

              <div class="form-stack">
                <label>Nombre del proyecto o grupo:</label>
                <input
                  type="text"
                  class="search-input"
                  [ngModel]="newProjectName()"
                  (ngModelChange)="newProjectName.set($event)"
                  placeholder="Ej.: Grupo de Modelos Metabólicos"
                />
              </div>

              <div class="form-stack">
                <label>Descripción breve:</label>
                <textarea
                  rows="3"
                  class="search-input"
                  [ngModel]="newProjectSummary()"
                  (ngModelChange)="newProjectSummary.set($event)"
                  placeholder="¿Quiénes participan o qué trabaja este proyecto?"
                ></textarea>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn-secondary" (click)="newProjectModalOpen.set(false)">
                Cancelar
              </button>
              <button
                type="button"
                class="btn-primary"
                [disabled]="saving() || newProjectName().trim().length < 2"
                (click)="confirmCreateProject()"
              >
                {{ saving() ? 'Creando...' : 'Crear proyecto' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL DE PERFIL DE COLABORADOR -->
      @if (selectedPerson(); as p) {
        <div class="modal-backdrop" (click)="selectedPerson.set(null)">
          <div class="profile-modal" (click)="$event.stopPropagation()">
            <div class="modal-top">
              <div class="modal-person-head">
                @if (p.avatar_url) {
                  <img [src]="p.avatar_url" [alt]="p.full_name" class="modal-avatar-img" />
                } @else {
                  <div class="modal-avatar-initials">{{ initials(p.full_name) }}</div>
                }
                <div>
                  <span class="kind-badge">{{ p.category_label }}</span>
                  <h2>{{ p.full_name }}</h2>
                  <p class="modal-pos">{{ p.position }} · {{ p.institution_name }}</p>
                </div>
              </div>
              <button type="button" class="btn-close" (click)="selectedPerson.set(null)" aria-label="Cerrar">✕</button>
            </div>

            <div class="modal-body">
              @if (p.summary || p.body) {
                <div class="modal-section">
                  <h4>Semblanza</h4>
                  <p class="bio-text">{{ p.summary || p.body }}</p>
                </div>
              }

              <div class="modal-section">
                <h4>Contacto y enlaces</h4>
                <div class="contact-grid">
                  <div>
                    <span class="field-label">Etiqueta en comentarios</span>
                    <code>&#64;{{ p.full_name }}</code>
                  </div>
                  @if (p.email) {
                    <div>
                      <span class="field-label">Correo</span>
                      <a [href]="'mailto:' + p.email">{{ p.email }}</a>
                    </div>
                  }
                  @if (p.phone) {
                    <div>
                      <span class="field-label">Teléfono</span>
                      <span>{{ p.phone }}</span>
                    </div>
                  }
                  @if (p.office) {
                    <div>
                      <span class="field-label">Oficina</span>
                      <span>{{ p.office }}</span>
                    </div>
                  }
                  @if (p.orcid) {
                    <div>
                      <span class="field-label">ORCID</span>
                      <a [href]="orcidUrl(p.orcid)" target="_blank" rel="noopener">{{ p.orcid }}</a>
                    </div>
                  }
                  @if (p.google_scholar) {
                    <div>
                      <span class="field-label">Google Scholar</span>
                      <a [href]="p.google_scholar" target="_blank" rel="noopener">Ver perfil ↗</a>
                    </div>
                  }
                </div>
              </div>

              @if (p.groups.length > 0) {
                <div class="modal-section">
                  <h4>Unidades y proyectos en LNCC</h4>
                  <div class="chip-row">
                    @for (g of p.groups; track g.id) {
                      <button type="button" class="chip chip-clickable" (click)="jumpToGroup(g.id)">
                        {{ g.kind_label }}: {{ g.name }}
                        @if (g.role) {
                          <span class="chip-role">({{ g.role }})</span>
                        }
                      </button>
                    }
                  </div>
                </div>
              }

              @if (p.institutions.length > 0) {
                <div class="modal-section">
                  <h4>Instituciones</h4>
                  <div class="chip-row">
                    @for (inst of p.institutions; track inst.id) {
                      <button type="button" class="chip chip-clickable" (click)="jumpToGroup(inst.id)">
                        {{ inst.name }}
                      </button>
                    }
                  </div>
                </div>
              }

              @if (p.topics.length > 0) {
                <div class="modal-section">
                  <h4>Temas de investigación</h4>
                  <div class="chip-row">
                    @for (t of p.topics; track t.id) {
                      <button type="button" class="chip chip-topic" (click)="jumpToGroup(t.id)">
                        {{ t.name }}
                      </button>
                    }
                  </div>
                </div>
              }
            </div>

            <div class="modal-footer">
              @if (activeProject(); as proj) {
                @if (isInActiveProject(p.id)) {
                  <button
                    type="button"
                    class="btn-remove-sm"
                    [disabled]="saving()"
                    (click)="removeMemberFromActiveProject(p.id, p.full_name)"
                  >
                    Quitar de {{ shortProjectName() }}
                  </button>
                } @else {
                  <button
                    type="button"
                    class="btn-primary"
                    [disabled]="saving()"
                    (click)="quickAssociatePerson(p.id, p.full_name)"
                  >
                    + Asociar a {{ shortProjectName() }}
                  </button>
                }
              }
              <button type="button" class="btn-secondary" (click)="copyMention(p.full_name)">
                Copiar &#64;mención
              </button>
              <button type="button" class="btn-secondary" (click)="startDirectChat(p)">
                Chat directo
              </button>
              @if (p.lncc_url) {
                <a class="btn-link" [href]="p.lncc_url" target="_blank" rel="noopener">
                  Ficha LNCC ↗
                </a>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dir-page {
      display: flex;
      flex-direction: column;
      gap: 18px;
      color: var(--sm-ink, #17262E);
    }
    .dir-hero {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 3px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      flex-wrap: wrap;
    }
    .dir-hero-text { max-width: 68ch; }
    .dir-eyebrow {
      margin: 0 0 4px;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .dir-hero h1 {
      margin: 0 0 6px;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.7rem;
      font-weight: 500;
    }
    .dir-lead {
      margin: 0;
      font-size: 0.9rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.48;
    }
    .dir-stats {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .stat-box {
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      padding: 10px 14px;
      min-width: 88px;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .stat-box.stat-primary {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
    }
    .stat-box strong {
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.35rem;
      color: var(--sm-teal, #0E5A6B);
      line-height: 1.1;
    }
    .stat-box span {
      font-size: 0.74rem;
      color: var(--sm-muted, #55666D);
    }

    .dir-toolbar {
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 14px 18px;
    }
    .sub-tabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      border-bottom: 1px solid #E4ECEC;
      padding-bottom: 10px;
    }
    .sub-tabs button {
      background: transparent;
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-muted, #55666D);
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .sub-tabs button.active {
      background: var(--sm-teal, #0E5A6B);
      border-color: var(--sm-teal, #0E5A6B);
      color: #ffffff;
    }

    .project-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 4px 0;
    }
    .project-pills {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .project-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 7px 13px;
      border-radius: 999px;
      border: 1px solid var(--sm-line, #C9D5D6);
      background: var(--sm-bg, #F3F6F5);
      color: var(--sm-ink, #17262E);
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .project-pill.active {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
      color: var(--sm-teal-deep, #0A4756);
    }
    .pill-count {
      background: #ffffff;
      border: 1px solid #C9D5D6;
      border-radius: 999px;
      padding: 1px 7px;
      font-size: 0.74rem;
      color: var(--sm-teal-deep, #0A4756);
    }
    .project-bar-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .btn-primary-sm {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: 1px solid var(--sm-teal, #0E5A6B);
      border-radius: 6px;
      padding: 7px 13px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .btn-primary-sm:hover { background: var(--sm-teal-deep, #0A4756); }

    .project-summary-strip {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-left: 4px solid var(--sm-amber, #D9A21B);
      border-radius: 8px;
      padding: 14px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .project-summary-strip h2 {
      margin: 0 0 3px;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.25rem;
      font-weight: 500;
    }
    .project-summary-strip p {
      margin: 0;
      font-size: 0.85rem;
      color: var(--sm-muted, #55666D);
    }

    .dir-filters {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    .search-input {
      flex: 1;
      min-width: 240px;
      padding: 9px 12px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      font-size: 0.88rem;
      font-family: inherit;
      color: var(--sm-ink, #17262E);
      box-sizing: border-box;
    }
    .search-input:focus, .filter-select:focus {
      outline: none;
      border-color: var(--sm-teal, #0E5A6B);
      box-shadow: 0 0 0 3px rgba(14, 90, 107, 0.12);
    }
    .filter-select {
      min-width: 240px;
      max-width: 340px;
      padding: 9px 10px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      background: #ffffff;
      font-size: 0.86rem;
      font-family: inherit;
      color: var(--sm-ink, #17262E);
    }
    .filter-select.full-w {
      width: 100%;
      max-width: 100%;
    }
    .kind-pills {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .kind-pill {
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid var(--sm-line, #C9D5D6);
      background: var(--sm-bg, #F3F6F5);
      color: var(--sm-muted, #55666D);
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .kind-pill.active {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
      color: var(--sm-teal-deep, #0A4756);
    }

    .feedback-toast {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      padding: 9px 14px;
      border-radius: 7px;
      font-size: 0.85rem;
      font-weight: 500;
      align-self: flex-start;
    }

    .empty-state {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      padding: 36px 24px;
      text-align: center;
      color: var(--sm-muted, #55666D);
      font-size: 0.92rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .empty-state p { margin: 0; }

    .people-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(305px, 1fr));
      gap: 14px;
    }
    .person-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 9px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .person-card:hover {
      border-color: var(--sm-teal, #0E5A6B);
      box-shadow: 0 6px 18px rgba(23, 38, 46, 0.06);
    }
    .person-head {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .avatar-img, .avatar-initials {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .avatar-img {
      object-fit: cover;
      border: 1px solid var(--sm-line, #C9D5D6);
    }
    .avatar-initials {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal-deep, #0A4756);
      font-weight: 700;
      font-size: 0.86rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .person-meta h3 {
      margin: 0;
      font-size: 0.98rem;
      font-weight: 600;
    }
    .role-badge, .in-project-badge {
      display: inline-block;
      margin-top: 4px;
      font-size: 0.71rem;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal-deep, #0A4756);
    }
    .person-pos {
      margin: 4px 0 0;
      font-size: 0.82rem;
      color: var(--sm-teal, #0E5A6B);
      font-weight: 500;
    }
    .person-inst {
      margin: 2px 0 0;
      font-size: 0.78rem;
      color: var(--sm-muted, #55666D);
    }

    .chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      font-size: 0.75rem;
      padding: 3px 8px;
      border-radius: 5px;
      background: var(--sm-bg, #F3F6F5);
      border: 1px solid #DCE5E6;
      color: var(--sm-ink, #17262E);
      cursor: pointer;
    }
    .chip:hover {
      border-color: var(--sm-teal, #0E5A6B);
      background: var(--sm-teal-soft, #DCEAEC);
    }
    .chip-muted { color: var(--sm-muted, #55666D); cursor: default; }
    .chip-clickable { font-family: inherit; }
    .chip-topic {
      background: var(--sm-amber-soft, #F7EBC8);
      border-color: #E7CF8B;
      font-family: inherit;
    }
    .chip-role { color: var(--sm-muted, #55666D); margin-left: 3px; }

    .person-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding-top: 8px;
      border-top: 1px solid #EEF3F3;
    }
    .actions-left {
      display: flex;
      gap: 6px;
    }
    .btn-ghost, .btn-tag, .btn-expand, .btn-associate-sm, .btn-remove-sm {
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 0.79rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .btn-ghost {
      background: transparent;
      border: 1px solid var(--sm-line, #C9D5D6);
      color: var(--sm-ink, #17262E);
    }
    .btn-ghost:hover { background: var(--sm-bg, #F3F6F5); }
    .btn-tag {
      background: var(--sm-teal-soft, #DCEAEC);
      border: 1px solid #B5D2D6;
      color: var(--sm-teal-deep, #0A4756);
    }
    .btn-tag:hover { background: var(--sm-teal, #0E5A6B); color: #ffffff; }
    .btn-associate-sm {
      background: #ffffff;
      border: 1px solid var(--sm-teal, #0E5A6B);
      color: var(--sm-teal, #0E5A6B);
    }
    .btn-associate-sm:hover { background: var(--sm-teal, #0E5A6B); color: #ffffff; }
    .btn-remove-sm {
      background: transparent;
      border: 1px solid #E5CACA;
      color: #8F2D2D;
    }
    .btn-remove-sm:hover { background: #FEF2F2; }
    .btn-expand {
      background: var(--sm-teal, #0E5A6B);
      border: 1px solid var(--sm-teal, #0E5A6B);
      color: #ffffff;
    }

    .groups-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .group-card {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 9px;
      padding: 16px 18px;
    }
    .group-card.expanded { border-color: var(--sm-teal, #0E5A6B); }
    .group-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      cursor: pointer;
    }
    .group-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .group-title-wrap h3 {
      margin: 0;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.18rem;
      font-weight: 500;
    }
    .kind-badge {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--sm-amber-soft, #F7EBC8);
      color: #7A5804;
    }
    .member-count { font-size: 0.8rem; color: var(--sm-muted, #55666D); }
    .group-header-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .group-summary {
      margin: 8px 0 0;
      font-size: 0.86rem;
      color: var(--sm-muted, #55666D);
      line-height: 1.45;
    }
    .group-members-panel {
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid #E4ECEC;
    }
    .no-members { margin: 0; font-size: 0.85rem; color: var(--sm-muted, #55666D); }
    .members-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 8px;
    }
    .member-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid #E4ECEC;
      border-radius: 7px;
      background: var(--sm-bg, #F3F6F5);
      cursor: pointer;
    }
    .member-item:hover { border-color: var(--sm-teal, #0E5A6B); background: #ffffff; }
    .member-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .member-left strong { display: block; font-size: 0.85rem; }
    .member-left small { display: block; font-size: 0.75rem; color: var(--sm-muted, #55666D); }
    .mini-avatar, .mini-avatar-img { width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; }
    .mini-avatar {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal-deep, #0A4756);
      font-size: 0.72rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .mini-avatar-img { object-fit: cover; }
    .member-right-btns { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .mini-mention-btn, .mini-add-btn {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      border: 1px solid var(--sm-line, #C9D5D6);
      background: #ffffff;
      color: var(--sm-teal, #0E5A6B);
      font-weight: 700;
      cursor: pointer;
    }
    .mini-mention-btn:hover, .mini-add-btn:hover { background: var(--sm-teal, #0E5A6B); color: #ffffff; }
    .mini-in-proj {
      width: 26px;
      height: 26px;
      border-radius: 6px;
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal-deep, #0A4756);
      font-size: 0.8rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    /* Modals */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(23, 38, 46, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 500;
      padding: 20px;
    }
    .profile-modal {
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 4px solid var(--sm-teal, #0E5A6B);
      border-radius: 10px;
      width: 100%;
      max-width: 650px;
      max-height: 86vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(23, 38, 46, 0.22);
    }
    .profile-modal.modal-compact { max-width: 520px; }
    .modal-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 18px 22px;
      border-bottom: 1px solid #E4ECEC;
      gap: 12px;
    }
    .modal-top h2 {
      margin: 4px 0 2px;
      font-family: var(--sm-serif, 'Newsreader', Georgia, serif);
      font-size: 1.38rem;
      font-weight: 500;
    }
    .modal-person-head { display: flex; gap: 14px; align-items: center; }
    .modal-avatar-img, .modal-avatar-initials { width: 56px; height: 56px; border-radius: 50%; flex-shrink: 0; }
    .modal-avatar-img { object-fit: cover; border: 1px solid var(--sm-line, #C9D5D6); }
    .modal-avatar-initials {
      background: var(--sm-teal-soft, #DCEAEC);
      color: var(--sm-teal-deep, #0A4756);
      font-size: 1.05rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .modal-pos { margin: 0; font-size: 0.85rem; color: var(--sm-muted, #55666D); }
    .btn-close {
      background: transparent;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      width: 30px;
      height: 30px;
      cursor: pointer;
      color: var(--sm-muted, #55666D);
    }
    .modal-body {
      padding: 18px 22px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .assoc-mode-tabs {
      display: flex;
      gap: 8px;
    }
    .assoc-mode-tabs button {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      background: var(--sm-bg, #F3F6F5);
      color: var(--sm-muted, #55666D);
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .assoc-mode-tabs button.active {
      background: var(--sm-teal-soft, #DCEAEC);
      border-color: var(--sm-teal, #0E5A6B);
      color: var(--sm-teal-deep, #0A4756);
    }
    .role-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.85rem;
    }
    .role-row label { font-weight: 600; }
    .role-row select {
      padding: 6px 10px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      font-family: inherit;
      font-size: 0.85rem;
    }
    .checklist-box {
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 8px;
      max-height: 290px;
      overflow-y: auto;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .check-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 6px;
      cursor: pointer;
    }
    .check-row:hover { background: var(--sm-bg, #F3F6F5); }
    .check-row.checked { background: var(--sm-teal-soft, #DCEAEC); }
    .check-info { display: flex; flex-direction: column; }
    .check-info strong { font-size: 0.86rem; }
    .check-info small { font-size: 0.76rem; color: var(--sm-muted, #55666D); }

    .form-stack {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-stack label { font-size: 0.83rem; font-weight: 600; }
    .hint-text { margin: 0; font-size: 0.8rem; color: var(--sm-muted, #55666D); }

    .modal-section h4 {
      margin: 0 0 8px;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--sm-muted, #55666D);
    }
    .bio-text { margin: 0; font-size: 0.9rem; line-height: 1.5; white-space: pre-line; }
    .contact-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 10px 14px;
      font-size: 0.85rem;
    }
    .contact-grid > div { display: flex; flex-direction: column; gap: 2px; }
    .field-label { font-size: 0.74rem; color: var(--sm-muted, #55666D); }
    .contact-grid a { color: var(--sm-teal, #0E5A6B); text-decoration: none; }
    .contact-grid a:hover { text-decoration: underline; }
    .modal-footer {
      padding: 14px 22px;
      border-top: 1px solid #E4ECEC;
      background: var(--sm-bg, #F3F6F5);
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .btn-primary {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .btn-primary:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-secondary {
      background: #ffffff;
      color: var(--sm-ink, #17262E);
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }
    .btn-link {
      margin-left: auto;
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--sm-teal, #0E5A6B);
      text-decoration: none;
    }
    .btn-link:hover { text-decoration: underline; }
  `]
})
export class CollaboratorsDirectoryComponent implements OnInit {
  directoryService = inject(DirectoryService);
  private chatDock = inject(ChatDockService);

  // Vista predeterminada: Por proyecto (Salud Metabólica primero)
  activeView = signal<DirectoryView>('project');
  selectedProjectId = signal<string>('megaproyecto-salud-metabolica');
  searchQuery = signal<string>('');
  selectedGroupFilter = signal<string>('all');
  selectedKind = signal<string>('all');
  expandedGroupId = signal<string | null>(null);
  selectedPerson = signal<DirectoryPerson | null>(null);
  feedbackMessage = signal<string | null>(null);
  saving = signal<boolean>(false);

  // Modal: Asociar personas / grupos
  associateModalOpen = signal<boolean>(false);
  associateMode = signal<AssociateMode>('people');
  associateRole = signal<string>('Integrante');
  associateSearch = signal<string>('');
  selectedCandidateIds = signal<string[]>([]);
  associateFromGroupId = signal<string>('');

  // Modal: Crear nuevo proyecto
  newProjectModalOpen = signal<boolean>(false);
  newProjectSourceGroupId = signal<string>('');
  newProjectName = signal<string>('');
  newProjectSummary = signal<string>('');

  groupKinds = [
    { key: 'all', label: 'Todos' },
    { key: 'unit', label: 'Unidades' },
    { key: 'project', label: 'Proyectos' },
    { key: 'institution', label: 'Instituciones' },
    { key: 'topic', label: 'Temas' },
    { key: 'program', label: 'Programas' }
  ];

  stats = computed(() => this.directoryService.overview()?.stats || null);
  platformProjects = computed<DirectoryProject[]>(() => this.directoryService.overview()?.projects || []);
  allPeople = computed(() => this.directoryService.overview()?.people || []);
  allGroups = computed(() => this.directoryService.overview()?.groups || []);

  activeProject = computed<DirectoryProject | null>(() => {
    const projs = this.platformProjects();
    if (!projs.length) return null;
    return projs.find(p => p.id === this.selectedProjectId()) || projs[0];
  });

  shortProjectName = computed(() => {
    const name = this.activeProject()?.name || 'Salud Metabólica';
    if (name.toLowerCase().includes('salud metabólica')) return 'Salud Metabólica';
    return name.length > 24 ? name.slice(0, 24) + '…' : name;
  });

  selectableGroups = computed(() =>
    this.allGroups().filter(g => g.members_count > 0)
  );

  importableLnccProjects = computed(() => {
    const existingIds = new Set(this.platformProjects().map(p => p.id));
    return this.allGroups().filter(
      g => (g.kind === 'project' || g.kind === 'unit') && !existingIds.has(g.id)
    );
  });

  filteredProjectMembers = computed(() => {
    const proj = this.activeProject();
    if (!proj) return [];
    const q = norm(this.searchQuery().trim());
    if (!q) return proj.members;
    return proj.members.filter(m =>
      norm(`${m.full_name} ${m.role} ${m.position} ${m.institution_name || ''} ${m.email || ''}`).includes(q)
    );
  });

  associateCandidates = computed(() => {
    const proj = this.activeProject();
    const existing = new Set((proj?.members || []).map(m => m.id));
    const q = norm(this.associateSearch().trim());
    return this.allPeople().filter(p => {
      if (existing.has(p.id)) return false;
      if (!q) return true;
      const hay = norm([
        p.full_name,
        p.position,
        p.institution_name,
        p.email,
        ...p.groups.map(g => g.name),
        ...p.institutions.map(i => i.name)
      ].join(' '));
      return hay.includes(q);
    });
  });

  filteredPeople = computed(() => {
    const q = norm(this.searchQuery().trim());
    const groupFilter = this.selectedGroupFilter();
    return this.allPeople().filter(p => {
      if (groupFilter !== 'all') {
        const allRefs = [...p.groups, ...p.institutions, ...p.topics];
        if (!allRefs.some(r => r.id === groupFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const hay = norm([
        p.full_name,
        p.email,
        p.position,
        p.institution_name,
        p.handle,
        ...p.groups.map(g => g.name),
        ...p.institutions.map(i => i.name),
        ...p.topics.map(t => t.name)
      ].join(' '));
      return hay.includes(q);
    });
  });

  filteredGroups = computed(() => {
    const q = norm(this.searchQuery().trim());
    const kind = this.selectedKind();
    return this.allGroups().filter(g => {
      if (kind !== 'all' && g.kind !== kind) return false;
      if (!q) return true;
      const hay = norm([
        g.name,
        g.kind_label,
        g.summary,
        ...g.members.map(m => m.full_name)
      ].join(' '));
      return hay.includes(q);
    });
  });

  ngOnInit(): void {
    this.directoryService.loadOverview().subscribe((data) => {
      if (data.default_project_id) {
        this.selectedProjectId.set(data.default_project_id);
      }
      if (!this.expandedGroupId() && data.groups?.length) {
        this.expandedGroupId.set(data.groups[0].id);
      }
    });
  }

  isInActiveProject(personId: string): boolean {
    const proj = this.activeProject();
    if (!proj) return false;
    return proj.members.some(m => m.id === personId);
  }

  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'LN';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  orcidUrl(orcid: string): string {
    if (orcid.startsWith('http')) return orcid;
    return `https://orcid.org/${orcid}`;
  }

  showFeedback(msg: string): void {
    this.feedbackMessage.set(msg);
    setTimeout(() => {
      if (this.feedbackMessage() === msg) {
        this.feedbackMessage.set(null);
      }
    }, 3600);
  }

  openProfile(person: DirectoryPerson): void {
    this.selectedPerson.set(person);
  }

  openProfileById(id: string): void {
    const found = this.allPeople().find(p => p.id === id);
    if (found) {
      this.selectedPerson.set(found);
    }
  }

  toggleGroup(groupId: string): void {
    this.expandedGroupId.set(this.expandedGroupId() === groupId ? null : groupId);
  }

  jumpToGroup(groupId: string): void {
    this.selectedPerson.set(null);
    this.activeView.set('groups');
    this.selectedKind.set('all');
    this.searchQuery.set('');
    this.expandedGroupId.set(groupId);
  }

  openAssociateModal(): void {
    this.associateMode.set('people');
    this.associateSearch.set('');
    this.selectedCandidateIds.set([]);
    this.associateFromGroupId.set('');
    this.associateRole.set('Integrante');
    this.associateModalOpen.set(true);
  }

  isCandidateSelected(personId: string): boolean {
    return this.selectedCandidateIds().includes(personId);
  }

  toggleCandidate(personId: string): void {
    const current = this.selectedCandidateIds();
    if (current.includes(personId)) {
      this.selectedCandidateIds.set(current.filter(id => id !== personId));
    } else {
      this.selectedCandidateIds.set([...current, personId]);
    }
  }

  confirmAssociatePeople(): void {
    const proj = this.activeProject();
    const ids = this.selectedCandidateIds();
    if (!proj || !ids.length) return;
    this.saving.set(true);
    this.directoryService.addProjectMembers(proj.id, ids, this.associateRole()).subscribe({
      next: () => {
        this.saving.set(false);
        this.associateModalOpen.set(false);
        this.showFeedback(`Se asociaron ${ids.length} ${ids.length === 1 ? 'persona' : 'personas'} a ${proj.name}.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo guardar la asociación. Intenta de nuevo.');
      }
    });
  }

  confirmAssociateFromGroup(): void {
    const proj = this.activeProject();
    const gid = this.associateFromGroupId();
    if (!proj || !gid) return;
    this.saving.set(true);
    this.directoryService.addProjectMembers(proj.id, [], this.associateRole(), gid).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.associateModalOpen.set(false);
        this.showFeedback(`Se asociaron ${res.added_count || 0} integrantes a ${proj.name}.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo importar el grupo.');
      }
    });
  }

  quickAssociatePerson(personId: string, fullName: string): void {
    const proj = this.activeProject();
    if (!proj) return;
    this.saving.set(true);
    this.directoryService.addProjectMembers(proj.id, [personId], 'Integrante').subscribe({
      next: () => {
        this.saving.set(false);
        this.showFeedback(`${fullName} quedó asociado(a) a ${proj.name}.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo asociar la persona al proyecto.');
      }
    });
  }

  associateGroupToActiveProject(group: DirectoryGroup): void {
    const proj = this.activeProject();
    if (!proj) return;
    this.saving.set(true);
    this.directoryService.addProjectMembers(proj.id, [], 'Integrante', group.id).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.showFeedback(`Se asociaron ${res.added_count || 0} integrantes de "${group.name}" a ${proj.name}.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo asociar el grupo.');
      }
    });
  }

  removeMemberFromActiveProject(personId: string, fullName: string): void {
    const proj = this.activeProject();
    if (!proj) return;
    this.saving.set(true);
    this.directoryService.removeProjectMember(proj.id, personId).subscribe({
      next: () => {
        this.saving.set(false);
        this.showFeedback(`${fullName} se quitó de ${proj.name}.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo quitar la persona del proyecto.');
      }
    });
  }

  openNewProjectModal(): void {
    this.newProjectSourceGroupId.set('');
    this.newProjectName.set('');
    this.newProjectSummary.set('');
    this.newProjectModalOpen.set(true);
  }

  onSelectSourceGroupForProject(groupId: string): void {
    this.newProjectSourceGroupId.set(groupId);
    if (!groupId) return;
    const found = this.allGroups().find(g => g.id === groupId);
    if (found) {
      this.newProjectName.set(found.name);
      this.newProjectSummary.set(found.summary || '');
    }
  }

  confirmCreateProject(): void {
    const name = this.newProjectName().trim();
    if (name.length < 2) return;
    this.saving.set(true);
    this.directoryService.createProject(
      name,
      this.newProjectSummary().trim(),
      this.newProjectSourceGroupId() || undefined
    ).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.newProjectModalOpen.set(false);
        if (res.project_id) {
          this.selectedProjectId.set(res.project_id);
        }
        this.activeView.set('project');
        this.showFeedback(`Proyecto "${name}" creado y listo para asociar colaboradores.`);
      },
      error: () => {
        this.saving.set(false);
        this.showFeedback('No se pudo crear el proyecto.');
      }
    });
  }

  copyMention(name: string): void {
    const tag = `@${name}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(tag).catch(() => {});
    }
    this.showFeedback(`Etiqueta copiada: ${tag} — pégala o escríbela con @ en cualquier comentario.`);
  }

  startDirectChat(person: DirectoryPerson): void {
    this.chatDock.openDirectChat({
      id: person.id,
      name: person.full_name,
      role: person.position || 'Integrante LNCC',
      institution: person.institution_name || 'LNCC · C3-UNAM',
      avatarUrl: person.avatar_url || '',
      isOnline: true
    });
    this.selectedPerson.set(null);
  }
}
