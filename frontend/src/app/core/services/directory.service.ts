import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap, catchError } from 'rxjs';
import { AuthService } from './auth.service';

export interface DirectoryGroupRef {
  id: string;
  slug: string;
  name: string;
  kind: string;
  kind_label: string;
  role: string;
}

export interface DirectoryGroupMember {
  id: string;
  slug: string;
  handle: string;
  full_name: string;
  position: string;
  institution_name?: string;
  email?: string;
  avatar_url?: string | null;
  role: string;
}

export interface DirectoryProject {
  id: string;
  slug: string;
  handle: string;
  name: string;
  summary: string;
  is_default: boolean;
  members_count: number;
  members: DirectoryGroupMember[];
}

export interface DirectoryPerson {
  id: string;
  slug: string;
  handle: string;
  full_name: string;
  first_name: string;
  last_name: string;
  category: string;
  category_label: string;
  position: string;
  email: string;
  phone: string;
  office: string;
  orcid: string;
  google_scholar: string;
  avatar_url?: string | null;
  summary: string;
  body: string;
  lncc_url: string;
  has_account: boolean;
  username: string;
  institution_name: string;
  project_ids: string[];
  institutions: DirectoryGroupRef[];
  groups: DirectoryGroupRef[];
  topics: DirectoryGroupRef[];
}

export interface DirectoryGroup {
  id: string;
  slug: string;
  handle: string;
  name: string;
  kind: string;
  kind_label: string;
  summary: string;
  lncc_url: string;
  members_count: number;
  members: DirectoryGroupMember[];
}

export interface DirectoryOverview {
  source: string;
  default_project_id: string;
  projects: DirectoryProject[];
  people: DirectoryPerson[];
  groups: DirectoryGroup[];
  stats: {
    active_project_members_count?: number;
    platform_projects_count?: number;
    people_count: number;
    groups_count: number;
    units_count?: number;
    projects_count?: number;
    institutions_count?: number;
  };
}

export interface MentionOption {
  type: 'person' | 'group';
  id: string;
  handle: string;
  label: string;
  sub: string;
  insert_text: string;
  search_text: string;
  in_project?: boolean;
}

export interface ProjectMutationResponse {
  ok: boolean;
  project_id?: string;
  added_count?: number;
  overview: DirectoryOverview;
}

function normalizeText(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Injectable({
  providedIn: 'root'
})
export class DirectoryService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private apiUrl = 'api/v1/directory';

  overview = signal<DirectoryOverview | null>(null);
  mentionIndex = signal<MentionOption[]>([]);
  loading = signal<boolean>(false);

  private loadedOnce = false;

  private applyOverview(data: DirectoryOverview): void {
    this.overview.set(data);
    this.mentionIndex.set(this.buildMentionIndex(data));
    this.loadedOnce = true;
  }

  loadOverview(force = false): Observable<DirectoryOverview> {
    if (this.loadedOnce && !force && this.overview()) {
      return of(this.overview()!);
    }
    this.loading.set(true);
    return this.http.get<DirectoryOverview>(`${this.apiUrl}/overview`).pipe(
      tap((data) => {
        this.applyOverview(data);
        this.loading.set(false);
      }),
      catchError(() => {
        this.loading.set(false);
        const fallback: DirectoryOverview = {
          source: 'empty',
          default_project_id: 'megaproyecto-salud-metabolica',
          projects: [],
          people: [],
          groups: [],
          stats: { people_count: 0, groups_count: 0 }
        };
        return of(fallback);
      })
    );
  }

  ensureLoaded(): void {
    if (!this.loadedOnce && !this.loading()) {
      this.loadOverview().subscribe();
    }
  }

  createProject(name: string, summary: string, sourceGroupId?: string): Observable<ProjectMutationResponse> {
    return this.http.post<ProjectMutationResponse>(
      `${this.apiUrl}/projects`,
      { name, summary, source_group_id: sourceGroupId || null },
      { headers: this.authService.getAuthHeaders() }
    ).pipe(
      tap((res) => {
        if (res?.overview) {
          this.applyOverview(res.overview);
        }
      })
    );
  }

  addProjectMembers(
    projectId: string,
    personIds: string[],
    role = 'Integrante',
    fromGroupId?: string
  ): Observable<ProjectMutationResponse> {
    return this.http.post<ProjectMutationResponse>(
      `${this.apiUrl}/projects/${encodeURIComponent(projectId)}/members`,
      {
        person_ids: personIds,
        role,
        from_group_id: fromGroupId || null
      },
      { headers: this.authService.getAuthHeaders() }
    ).pipe(
      tap((res) => {
        if (res?.overview) {
          this.applyOverview(res.overview);
        }
      })
    );
  }

  removeProjectMember(projectId: string, personId: string): Observable<ProjectMutationResponse> {
    return this.http.delete<ProjectMutationResponse>(
      `${this.apiUrl}/projects/${encodeURIComponent(projectId)}/members/${encodeURIComponent(personId)}`,
      { headers: this.authService.getAuthHeaders() }
    ).pipe(
      tap((res) => {
        if (res?.overview) {
          this.applyOverview(res.overview);
        }
      })
    );
  }

  filterMentions(query: string, limit = 8): MentionOption[] {
    const q = normalizeText(query.trim().replace(/^@/, ''));
    const all = this.mentionIndex();
    if (!q) {
      return all.slice(0, limit);
    }
    const projectMatches: MentionOption[] = [];
    const starts: MentionOption[] = [];
    const contains: MentionOption[] = [];
    for (const item of all) {
      const labelNorm = normalizeText(item.label);
      const isMatch = labelNorm.startsWith(q) || item.handle.startsWith(q) || item.search_text.includes(q);
      if (!isMatch) continue;
      if (item.in_project) {
        projectMatches.push(item);
      } else if (labelNorm.startsWith(q) || item.handle.startsWith(q)) {
        starts.push(item);
      } else {
        contains.push(item);
      }
      if (projectMatches.length + starts.length + contains.length >= limit * 3) {
        break;
      }
    }
    return [...projectMatches, ...starts, ...contains].slice(0, limit);
  }

  private buildMentionIndex(data: DirectoryOverview): MentionOption[] {
    const defaultProjId = data.default_project_id || 'megaproyecto-salud-metabolica';
    const inProjectOptions: MentionOption[] = [];
    const otherPeopleOptions: MentionOption[] = [];
    const groupOptions: MentionOption[] = [];

    for (const p of data.people || []) {
      const inProj = (p.project_ids || []).includes(defaultProjId);
      const groupNames = (p.groups || []).map(g => g.name).join(' ');
      const instNames = (p.institutions || []).map(i => i.name).join(' ');
      const opt: MentionOption = {
        type: 'person',
        id: p.id,
        handle: p.handle,
        label: p.full_name,
        sub: inProj
          ? `En el proyecto · ${p.institution_name || 'LNCC'}`
          : (p.institution_name || p.position || 'LNCC'),
        insert_text: `@${p.full_name}`,
        search_text: normalizeText(`${p.full_name} ${p.handle} ${p.email} ${p.position} ${instNames} ${groupNames}`),
        in_project: inProj
      };
      if (inProj) {
        inProjectOptions.push(opt);
      } else {
        otherPeopleOptions.push(opt);
      }
    }

    for (const g of data.groups || []) {
      if (!g.members_count) continue;
      groupOptions.push({
        type: 'group',
        id: g.id,
        handle: g.handle,
        label: g.name,
        sub: `${g.kind_label} · ${g.members_count} integrantes`,
        insert_text: `@${g.name}`,
        search_text: normalizeText(`${g.name} ${g.handle} ${g.kind_label} ${g.summary}`),
        in_project: g.id === defaultProjId
      });
    }

    return [...inProjectOptions, ...groupOptions.filter(g => g.in_project), ...otherPeopleOptions, ...groupOptions.filter(g => !g.in_project)];
  }
}
