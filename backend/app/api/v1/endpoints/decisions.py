import uuid
from datetime import datetime, date
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

router = APIRouter(prefix="/decisions", tags=["Acuerdos Formales y Tareas"])


class UserMiniDTO(BaseModel):
    id: str
    full_name: str
    academic_title: Optional[str] = None
    avatar_url: Optional[str] = None
    institution_name: Optional[str] = None


class TaskDTO(BaseModel):
    id: str
    decision_id: str
    space_id: str
    title: str
    description: Optional[str] = None
    assigned_to: UserMiniDTO
    status: str  # "TODO", "IN_PROGRESS", "DONE"
    due_date: Optional[str] = None
    created_at: str


class DecisionDTO(BaseModel):
    id: str
    space_id: str
    space_name: str
    title: str
    rationale: str
    status: str  # "PROPOSED", "APPROVED", "SUPERSEDED"
    recorded_by: UserMiniDTO
    origin_discussion_title: Optional[str] = None
    tasks_count: int
    tasks_done_count: int
    tasks: List[TaskDTO] = []
    resolved_at: str


class CreateTaskRequest(BaseModel):
    title: str
    description: Optional[str] = None
    assigned_to_id: str
    assigned_to_name: str
    due_date: Optional[str] = None


class CreateDecisionRequest(BaseModel):
    space_id: str
    title: str
    rationale: str
    origin_discussion_title: Optional[str] = None
    initial_tasks: List[CreateTaskRequest] = []


class UpdateTaskStatusRequest(BaseModel):
    status: str  # "TODO", "IN_PROGRESS", "DONE"


# Helper usuario autenticado
async def get_current_user_dummy() -> UserMiniDTO:
    return UserMiniDTO(
        id="00000000-0000-0000-0000-000000000000",
        full_name="Administrador",
        academic_title="Coordinador General",
        avatar_url="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
        institution_name="Consorcio Científico C3 / Coordinación"
    )


# Base de datos simulada de acuerdos y tareas
mock_decisions_db: Dict[str, Dict[str, Any]] = {
    "dec-1": {
        "id": "dec-1",
        "space_id": "space-obesidad",
        "space_name": "Obesidad",
        "title": "Estandarización de variables ENSANUT 2021 y 2024 sobre malla AGEB / municipal",
        "rationale": "Para hacer conmensurables las encuestas ENSANUT con DENUE y Censo 2020 en el Pre/procesador de datos, se acordó armonizar el diccionario de variables antropométricas y de entorno alimentario.",
        "status": "APPROVED",
        "recorded_by": {
            "id": "u-carlos",
            "full_name": "Dr. Carlos Méndez",
            "academic_title": "Sistemas Complejos y Datos",
            "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
            "institution_name": "C3-UNAM · LNCC"
        },
        "origin_discussion_title": "Plenaria de datos conmensurables (Fase 2)",
        "tasks": [
            {
                "id": "task-1",
                "decision_id": "dec-1",
                "space_id": "space-obesidad",
                "title": "Publicar el diccionario armonizado de variables ENSANUT 2024 en la Biblioteca",
                "description": "Subir el documento técnico para revisión de INSP y C3-UNAM.",
                "assigned_to": {
                    "id": "u-carlos",
                    "full_name": "Dr. Carlos Méndez",
                    "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                },
                "status": "DONE",
                "due_date": "2026-11-24",
                "created_at": "2026-11-10T10:00:00Z"
            },
            {
                "id": "task-2",
                "decision_id": "dec-1",
                "space_id": "space-obesidad",
                "title": "Completar agrupamiento geográfico (Fase 3) de DENUE y ENSANUT 2024",
                "description": "Integrar celdas AGEB y municipios en el Servicio de mallas.",
                "assigned_to": {
                    "id": "u-carlos",
                    "full_name": "Dr. Carlos Méndez",
                    "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                },
                "status": "IN_PROGRESS",
                "due_date": "2026-12-08",
                "created_at": "2026-11-10T10:00:00Z"
            }
        ],
        "resolved_at": "2026-11-12T12:00:00Z"
    },
    "dec-2": {
        "id": "dec-2",
        "space_id": "space-diabetes-t2",
        "space_name": "Diabetes tipo 2",
        "title": "Protocolo de validación por especialistas de las 318 relaciones de la Red de Factores",
        "rationale": "Las relaciones extraídas de los 249 artículos son una propuesta inicial. Se acordó clasificar cada vínculo en los 9 grados de evidencia (Causal a Correlacional) con revisión de INCMNSZ, INSP e INMEGEN.",
        "status": "APPROVED",
        "recorded_by": {
            "id": "u-elena",
            "full_name": "Dra. Elena Ramos",
            "academic_title": "Investigadora en Salud Pública",
            "avatar_url": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80",
            "institution_name": "INSP · Salud Metabólica"
        },
        "origin_discussion_title": "Mesa de trabajo sobre grados de evidencia causal",
        "tasks": [
            {
                "id": "task-3",
                "decision_id": "dec-2",
                "space_id": "space-diabetes-t2",
                "title": "Revisar los 42 vínculos de Diabetes tipo 2 y 21 de Resistencia a la insulina",
                "description": "Confirmar citas y páginas en la Red de Factores antes de la sesión presencial del 2 de diciembre.",
                "assigned_to": {
                    "id": "00000000-0000-0000-0000-000000000001",
                    "full_name": "Dra. Elena Ramos",
                    "avatar_url": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80"
                },
                "status": "TODO",
                "due_date": "2026-12-01",
                "created_at": "2026-11-15T15:00:00Z"
            }
        ],
        "resolved_at": "2026-11-15T15:00:00Z"
    }
}


@router.get("", response_model=List[DecisionDTO])
@router.get("/", response_model=List[DecisionDTO])
@router.get("/space/{space_id}", response_model=List[DecisionDTO])
@router.get("/spaces/{space_id}", response_model=List[DecisionDTO])
async def list_decisions(space_id: Optional[str] = None):
    """Retorna los acuerdos formales del consorcio con sus tareas derivadas y avance."""
    decisions = list(mock_decisions_db.values())
    if space_id and space_id != "all":
        decisions = [d for d in decisions if d["space_id"] == space_id]

    results = []
    for d in decisions:
        tasks_list = [TaskDTO(**t) for t in d.get("tasks", [])]
        tasks_done = len([t for t in tasks_list if t.status == "DONE"])
        dto = DecisionDTO(
            id=d["id"],
            space_id=d["space_id"],
            space_name=d["space_name"],
            title=d["title"],
            rationale=d["rationale"],
            status=d["status"],
            recorded_by=UserMiniDTO(**d["recorded_by"]),
            origin_discussion_title=d.get("origin_discussion_title"),
            tasks_count=len(tasks_list),
            tasks_done_count=tasks_done,
            tasks=tasks_list,
            resolved_at=d["resolved_at"]
        )
        results.append(dto)

    results.sort(key=lambda x: x.resolved_at, reverse=True)
    return results


@router.post("", response_model=DecisionDTO)
async def create_decision(
    request: CreateDecisionRequest,
    current_user: UserMiniDTO = Depends(get_current_user_dummy)
):
    """Formaliza un nuevo acuerdo consensuado y genera sus tareas derivadas."""
    space_names = {
        "space-general": "Consorcio General",
        "space-nanocelulosa": "Línea 1: Nanocelulosa y Síntesis",
        "space-biomateriales": "Línea 2: Biomateriales y Citotoxicidad",
        "space-farmacologia": "Línea 3: Farmacología y Liberación"
    }
    space_name = space_names.get(request.space_id, "Línea de Investigación")
    new_dec_id = f"dec-{uuid.uuid4().hex[:8]}"

    tasks_records = []
    now_iso = datetime.utcnow().isoformat() + "Z"

    for t in request.initial_tasks:
        task_id = f"task-{uuid.uuid4().hex[:8]}"
        tasks_records.append({
            "id": task_id,
            "decision_id": new_dec_id,
            "space_id": request.space_id,
            "title": t.title,
            "description": t.description,
            "assigned_to": {
                "id": t.assigned_to_id,
                "full_name": t.assigned_to_name,
                "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
            },
            "status": "TODO",
            "due_date": t.due_date,
            "created_at": now_iso
        })

    record = {
        "id": new_dec_id,
        "space_id": request.space_id,
        "space_name": space_name,
        "title": request.title,
        "rationale": request.rationale,
        "status": "APPROVED",
        "recorded_by": current_user.model_dump(),
        "origin_discussion_title": request.origin_discussion_title,
        "tasks": tasks_records,
        "resolved_at": now_iso
    }

    mock_decisions_db[new_dec_id] = record

    tasks_dto = [TaskDTO(**t) for t in tasks_records]
    return DecisionDTO(
        id=new_dec_id,
        space_id=request.space_id,
        space_name=space_name,
        title=request.title,
        rationale=request.rationale,
        status="APPROVED",
        recorded_by=current_user,
        origin_discussion_title=request.origin_discussion_title,
        tasks_count=len(tasks_dto),
        tasks_done_count=0,
        tasks=tasks_dto,
        resolved_at=now_iso
    )


@router.patch("/tasks/{task_id}/status", response_model=TaskDTO)
async def update_task_status(
    task_id: str,
    request: UpdateTaskStatusRequest
):
    """Actualiza el estado de una tarea derivada de un acuerdo (TODO, IN_PROGRESS, DONE)."""
    for d in mock_decisions_db.values():
        for t in d.get("tasks", []):
            if t["id"] == task_id:
                t["status"] = request.status.upper()
                return TaskDTO(**t)

    raise HTTPException(status_code=404, detail="Tarea no encontrada.")
