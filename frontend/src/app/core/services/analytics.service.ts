import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface ConsortiumMetrics {
  total_papers: intNumber;
  total_discussions: number;
  total_decisions: number;
  total_tasks_completed: number;
  total_tasks_in_progress: number;
  tasks_completion_rate: number;
  active_researchers: number;
  rag_indexed_chunks: number;
  resolved_annotations_percent: number;
  network_factors?: number;
  network_relations?: number;
  network_articles?: number;
  questionnaire_responses?: number;
  network_questions_logged?: number;
}
type intNumber = number;

export interface LineAnalytics {
  id: string;
  name: string;
  leader: string;
  color: string;
  advances_count: number;
  papers_count: number;
  decisions_count: number;
  tasks_progress_percent: number;
}

export interface TimelineActivity {
  period: string;
  advances: number;
  discussions: number;
  papers_uploaded: number;
  decisions_agreed: number;
}

export interface AnalyticsOverview {
  kpis: ConsortiumMetrics;
  lines_progress: LineAnalytics[];
  weekly_trend: TimelineActivity[];
}

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private http = inject(HttpClient);
  private apiUrl = 'api/v1/analytics/overview';

  getOverview(): Observable<AnalyticsOverview> {
    return this.http.get<AnalyticsOverview>(this.apiUrl).pipe(
      catchError(() => of({
        kpis: {
          total_papers: 249,
          total_discussions: 24,
          total_decisions: 6,
          total_tasks_completed: 11,
          total_tasks_in_progress: 6,
          tasks_completion_rate: 64.7,
          active_researchers: 38,
          rag_indexed_chunks: 340,
          resolved_annotations_percent: 81.0,
          network_factors: 125,
          network_relations: 318,
          network_articles: 249,
          questionnaire_responses: 0,
          network_questions_logged: 0
        },
        lines_progress: [
          {
            id: 'space-obesidad',
            name: 'Obesidad (40 relaciones)',
            leader: 'Grupo INSP',
            color: '#D9A21B',
            advances_count: 10,
            papers_count: 150,
            decisions_count: 2,
            tasks_progress_percent: 72
          },
          {
            id: 'space-diabetes-t2',
            name: 'Diabetes tipo 2 (42 relaciones)',
            leader: 'Grupo INCMNSZ',
            color: '#0E5A6B',
            advances_count: 9,
            papers_count: 107,
            decisions_count: 2,
            tasks_progress_percent: 68
          },
          {
            id: 'space-resistencia-insulina',
            name: 'Resistencia a la insulina (21 rels)',
            leader: 'Grupo INMEGEN',
            color: '#2E7D6F',
            advances_count: 6,
            papers_count: 56,
            decisions_count: 1,
            tasks_progress_percent: 60
          }
        ],
        weekly_trend: [
          { period: 'Oct · S3', advances: 4, discussions: 6, papers_uploaded: 35, decisions_agreed: 1 },
          { period: 'Oct · S4', advances: 6, discussions: 9, papers_uploaded: 68, decisions_agreed: 2 },
          { period: 'Nov · S1', advances: 8, discussions: 12, papers_uploaded: 84, decisions_agreed: 2 },
          { period: 'Nov · Actual', advances: 10, discussions: 15, papers_uploaded: 62, decisions_agreed: 1 }
        ]
      }))
    );
  }
}
