import json
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.core.config import settings

router = APIRouter(prefix="/analytics", tags=["Métricas y Analítica"])

DATA_DIR = Path(__file__).resolve().parents[3] / "data"
RED_JSON_PATH = DATA_DIR / "red.json"
UPLOADS_DIR = Path(settings.LOCAL_STORAGE_DIR)


class ConsortiumMetricsDTO(BaseModel):
    total_papers: int
    total_discussions: int
    total_decisions: int
    total_tasks_completed: int
    total_tasks_in_progress: int
    tasks_completion_rate: float
    active_researchers: int
    rag_indexed_chunks: int
    resolved_annotations_percent: float
    # Métricas de Salud Metabólica
    network_factors: int = 125
    network_relations: int = 318
    network_articles: int = 249
    questionnaire_responses: int = 0
    network_questions_logged: int = 0


class LineAnalyticsDTO(BaseModel):
    id: str
    name: str
    leader: str
    color: str
    advances_count: int
    papers_count: int
    decisions_count: int
    tasks_progress_percent: int


class TimelineActivityDTO(BaseModel):
    period: str
    advances: int
    discussions: int
    papers_uploaded: int
    decisions_agreed: int


class AnalyticsOverviewResponse(BaseModel):
    kpis: ConsortiumMetricsDTO
    lines_progress: List[LineAnalyticsDTO]
    weekly_trend: List[TimelineActivityDTO]


def _safe_json_len(path: Path) -> int:
    if not path.exists():
        return 0
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return len(data) if isinstance(data, (list, dict)) else 0
    except Exception:
        return 0


@router.get("/overview", response_model=AnalyticsOverviewResponse)
async def get_analytics_overview(db: AsyncSession = Depends(get_db)):
    """Retorna métricas consolidadas de Salud Metabólica (consorcio + red de factores + cuestionario)."""
    n_factors, n_relations, n_articles = 125, 318, 249
    if RED_JSON_PATH.exists():
        try:
            d = json.loads(RED_JSON_PATH.read_text(encoding="utf-8"))
            n_factors = len(d.get("nodos", []))
            n_relations = len(d.get("aristas", []))
            n_articles = len(d.get("articulos", {}))
        except Exception:
            pass

    q_responses = _safe_json_len(UPLOADS_DIR / "sm_questionnaire_responses.json")
    q_logs = _safe_json_len(UPLOADS_DIR / "sm_question_logs.json")

    return AnalyticsOverviewResponse(
        kpis=ConsortiumMetricsDTO(
            total_papers=n_articles,
            total_discussions=24,
            total_decisions=6,
            total_tasks_completed=11,
            total_tasks_in_progress=6,
            tasks_completion_rate=64.7,
            active_researchers=38,
            rag_indexed_chunks=340,
            resolved_annotations_percent=81.0,
            network_factors=n_factors,
            network_relations=n_relations,
            network_articles=n_articles,
            questionnaire_responses=q_responses,
            network_questions_logged=q_logs,
        ),
        lines_progress=[
            LineAnalyticsDTO(
                id="space-obesidad",
                name="Obesidad (40 relaciones)",
                leader="Grupo INSP",
                color="#D9A21B",
                advances_count=10,
                papers_count=150,
                decisions_count=2,
                tasks_progress_percent=72,
            ),
            LineAnalyticsDTO(
                id="space-diabetes-t2",
                name="Diabetes tipo 2 (42 relaciones)",
                leader="Grupo INCMNSZ",
                color="#0E5A6B",
                advances_count=9,
                papers_count=107,
                decisions_count=2,
                tasks_progress_percent=68,
            ),
            LineAnalyticsDTO(
                id="space-resistencia-insulina",
                name="Resistencia a la insulina (21 rels)",
                leader="Grupo INMEGEN",
                color="#2E7D6F",
                advances_count=6,
                papers_count=56,
                decisions_count=1,
                tasks_progress_percent=60,
            ),
            LineAnalyticsDTO(
                id="space-control-glucemico",
                name="Control glucémico y atención (15 rels)",
                leader="Grupo CENAPRECE",
                color="#5B6E75",
                advances_count=5,
                papers_count=37,
                decisions_count=1,
                tasks_progress_percent=55,
            ),
        ],
        weekly_trend=[
            TimelineActivityDTO(period="Oct · S3", advances=4, discussions=6, papers_uploaded=35, decisions_agreed=1),
            TimelineActivityDTO(period="Oct · S4", advances=6, discussions=9, papers_uploaded=68, decisions_agreed=2),
            TimelineActivityDTO(period="Nov · S1", advances=8, discussions=12, papers_uploaded=84, decisions_agreed=2),
            TimelineActivityDTO(period="Nov · Actual", advances=10, discussions=15, papers_uploaded=62, decisions_agreed=1),
        ],
    )
