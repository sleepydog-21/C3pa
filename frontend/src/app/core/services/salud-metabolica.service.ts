import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';

export interface SmCategory {
  id: string;
  nombre: string;
  orden?: number;
}

export interface SmScale {
  id: string;
  nombre: string;
}

export interface SmGrade {
  id: string;
  nombre: string;
  desc?: string;
}

export interface SmNode {
  id: string;
  nombre: string;
  name?: string;
  cat: string;
  escala: string;
  def?: string;
  n_art?: number;
  defs?: Array<[string, number[]]>;
  arts?: Array<[string, number, number[]]>;
  terminos?: string[];
}

export interface SmEdge {
  id: string;
  o: string;
  d: string;
  s: string;
  grado: string;
  txt?: string;
  nota?: string;
  apoyo?: Array<[string, number, number[]]>;
}

export interface SmArticle {
  id?: string;
  t: string;
  pa?: string;
  a?: string;
  r?: string;
  y?: number;
  doi?: string;
  c?: number;
  pdf?: number;
  tipo?: string;
}

export interface SmRedData {
  meta?: Record<string, any>;
  categorias: SmCategory[];
  escalas: SmScale[];
  grados: SmGrade[];
  nodos: SmNode[];
  aristas: SmEdge[];
  articulos: Record<string, SmArticle>;
}

export interface SmAskResponse {
  respuesta: string;
  nodos: string[];
  citas: string[];
  cadena: Array<{ o: string; d: string; grado?: string }>;
  desde_cache: boolean;
  usado_modelo: boolean;
}

export interface SmPortalData {
  cutoff: string;
  deadline: string;
  session: string;
  institutions: Array<{ siglas: string; nombre: string }>;
  engines: string[];
  cycle: string[];
  complexity: Array<{ titulo: string; items: string[] }>;
  phases: Array<{ tag: string; name: string; text: string }>;
  sources: Array<{ name: string; phases: number[] }>;
  new_sources: Array<{ group: string; items: string[] }>;
  software: Array<{ n: number; name: string; line: string; pct: number; more: string }>;
  next_steps: Array<{ area: string; items: string[] }>;
  summary: {
    nodos: number;
    aristas: number;
    articulos: number;
    categorias: number;
    responses_count: number;
    questions_count: number;
  };
}

export interface SmQuestionnaireRecord {
  id: number;
  folio: string;
  user_email: string;
  name: string;
  institution: string;
  discipline: string;
  attribution: string;
  data: any;
  submissions: number;
  created_at: string;
  updated_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class SaludMetabolicaService {
  private http = inject(HttpClient);
  private apiUrl = 'api/v1/sm';

  cachedRed = signal<SmRedData | null>(null);

  getPortalContent(): Observable<SmPortalData> {
    return this.http.get<SmPortalData>(`${this.apiUrl}/portal`);
  }

  getRedData(): Observable<SmRedData> {
    const existing = this.cachedRed();
    if (existing) {
      return of(existing);
    }
    return this.http.get<SmRedData>(`${this.apiUrl}/red`).pipe(
      tap(data => this.cachedRed.set(data))
    );
  }

  getRedExcelUrl(): string {
    return `${this.apiUrl}/red/base.xlsx`;
  }

  getAvailableBibliotecaPdfs(): Observable<{ available: string[] }> {
    return this.http.get<{ available: string[] }>(`${this.apiUrl}/red/pdfs-disponibles`).pipe(
      catchError(() => of({ available: [] }))
    );
  }

  askRed(pregunta: string): Observable<SmAskResponse> {
    return this.http.post<SmAskResponse>(`${this.apiUrl}/red/preguntar`, { pregunta });
  }

  getQuestionHistory(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/red/preguntas/historial`).pipe(
      catchError(() => of([]))
    );
  }

  getMyQuestionnaire(): Observable<{ has_response: boolean; response: SmQuestionnaireRecord | null }> {
    return this.http.get<{ has_response: boolean; response: SmQuestionnaireRecord | null }>(
      `${this.apiUrl}/cuestionario/mi-respuesta`
    );
  }

  saveQuestionnaire(payload: any): Observable<{ message: string; response: SmQuestionnaireRecord }> {
    return this.http.post<{ message: string; response: SmQuestionnaireRecord }>(
      `${this.apiUrl}/cuestionario`,
      payload
    );
  }

  listResponses(): Observable<SmQuestionnaireRecord[]> {
    return this.http.get<SmQuestionnaireRecord[]>(`${this.apiUrl}/respuestas`).pipe(
      catchError(() => of([]))
    );
  }

  getExportResponsesUrl(formato: 'csv' | 'json'): string {
    return `${this.apiUrl}/respuestas/export?formato=${formato}`;
  }
}
