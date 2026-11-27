import json
import re
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.core.config import settings

router = APIRouter(prefix="/spaces", tags=["Líneas de Trabajo"])

SPACES_FILE = Path(settings.LOCAL_STORAGE_DIR) / "sm_spaces.json"


class MemberDTO(BaseModel):
    id: str
    full_name: str
    academic_title: Optional[str] = None
    avatar_url: Optional[str] = None
    institution_name: Optional[str] = None
    role: str


class SpaceDTO(BaseModel):
    id: str
    name: str
    slug: str
    description: str
    is_private: bool = False
    leader: Optional[MemberDTO] = None
    members_count: int = 1
    posts_count: int = 0
    color_accent: str = "#0E5A6B"


class CreateSpaceRequest(BaseModel):
    name: str
    description: str = ""
    color_accent: str = "#0E5A6B"
    leader_name: Optional[str] = None
    institution_name: Optional[str] = None


# Líneas de trabajo iniciales basadas en los nodos más grandes de la Red de Factores (red.json)
DEFAULT_SPACES: Dict[str, Dict[str, Any]] = {
    "space-general": {
        "id": "space-general",
        "name": "General del Megaproyecto",
        "slug": "general-megaproyecto",
        "description": "Coordinación transversal entre INSP, INCMNSZ, INMEGEN, CENAPRECE y C3-UNAM.",
        "is_private": False,
        "leader": {
            "id": "00000000-0000-0000-0000-000000000000",
            "full_name": "Coordinación LNCC",
            "academic_title": "Coordinación General",
            "institution_name": "C3-UNAM · LNCC",
            "role": "LEADER",
        },
        "members_count": 38,
        "posts_count": 12,
        "color_accent": "#0E5A6B",
    },
    "space-obesidad": {
        "id": "space-obesidad",
        "name": "Obesidad",
        "slug": "obesidad",
        "description": "Nodo principal de la red (40 relaciones · 150 artículos): adiposidad, determinantes sociales, entorno alimentario y prevención.",
        "is_private": False,
        "leader": {
            "id": "u-insp",
            "full_name": "Grupo INSP",
            "academic_title": "Salud Pública y Nutrición",
            "institution_name": "Instituto Nacional de Salud Pública (INSP)",
            "role": "LEADER",
        },
        "members_count": 24,
        "posts_count": 8,
        "color_accent": "#D9A21B",
    },
    "space-diabetes-t2": {
        "id": "space-diabetes-t2",
        "name": "Diabetes tipo 2",
        "slug": "diabetes-tipo-2",
        "description": "Nodo principal de la red (42 relaciones · 107 artículos): factores de riesgo, diagnóstico temprano y complicaciones.",
        "is_private": False,
        "leader": {
            "id": "u-incmnsz",
            "full_name": "Grupo INCMNSZ",
            "academic_title": "Endocrinología y Metabolismo",
            "institution_name": "INCMNSZ Salvador Zubirán",
            "role": "LEADER",
        },
        "members_count": 21,
        "posts_count": 7,
        "color_accent": "#0E5A6B",
    },
    "space-resistencia-insulina": {
        "id": "space-resistencia-insulina",
        "name": "Resistencia a la insulina y metabolismo",
        "slug": "resistencia-insulina",
        "description": "Eje fisiológico y molecular (21 relaciones · 56 artículos): glucosa, HbA1c, síndrome metabólico y biomarcadores.",
        "is_private": False,
        "leader": {
            "id": "u-inmegen",
            "full_name": "Grupo INMEGEN",
            "academic_title": "Genómica y Metabolómica",
            "institution_name": "Instituto Nacional de Medicina Genómica (INMEGEN)",
            "role": "LEADER",
        },
        "members_count": 17,
        "posts_count": 5,
        "color_accent": "#2E7D6F",
    },
    "space-control-glucemico": {
        "id": "space-control-glucemico",
        "name": "Control glucémico y atención en salud",
        "slug": "control-glucemico-atencion",
        "description": "Eje clínico y de sistema de salud (15 relaciones · 37 artículos): metas de tratamiento, acceso a servicios y seguimiento.",
        "is_private": False,
        "leader": {
            "id": "u-cenaprece",
            "full_name": "Grupo CENAPRECE",
            "academic_title": "Programas Preventivos",
            "institution_name": "CENAPRECE",
            "role": "LEADER",
        },
        "members_count": 15,
        "posts_count": 4,
        "color_accent": "#5B6E75",
    },
    "space-dieta-ambiente": {
        "id": "space-dieta-ambiente",
        "name": "Dieta, microbiota y exposiciones ambientales",
        "slug": "dieta-microbiota-ambiente",
        "description": "Interacción entre patrón de dieta (13 rels), ftalatos/bisfenoles (13 rels) y microbiota intestinal (12 rels).",
        "is_private": False,
        "leader": {
            "id": "u-c3",
            "full_name": "Grupo C3-UNAM",
            "academic_title": "Sistemas Complejos y Datos",
            "institution_name": "C3-UNAM · LNCC",
            "role": "LEADER",
        },
        "members_count": 19,
        "posts_count": 6,
        "color_accent": "#B86B2B",
    },
}


def _load_spaces() -> Dict[str, Dict[str, Any]]:
    spaces = dict(DEFAULT_SPACES)
    if SPACES_FILE.exists():
        try:
            custom = json.loads(SPACES_FILE.read_text(encoding="utf-8"))
            if isinstance(custom, list):
                for s in custom:
                    if s.get("id"):
                        spaces[s["id"]] = s
        except Exception:
            pass
    return spaces


def _save_custom_space(space: Dict[str, Any]) -> None:
    existing: List[Dict[str, Any]] = []
    if SPACES_FILE.exists():
        try:
            existing = json.loads(SPACES_FILE.read_text(encoding="utf-8"))
        except Exception:
            existing = []
    existing = [s for s in existing if s.get("id") != space["id"]]
    existing.append(space)
    SPACES_FILE.parent.mkdir(parents=True, exist_ok=True)
    SPACES_FILE.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")


mock_spaces_db = DEFAULT_SPACES


@router.get("", response_model=List[SpaceDTO])
async def list_spaces():
    """Lista todas las líneas de trabajo activas en Salud Metabólica."""
    return [SpaceDTO(**s) for s in _load_spaces().values()]


@router.post("", response_model=SpaceDTO)
async def create_space(payload: CreateSpaceRequest):
    """Permite agregar una nueva línea de trabajo al foro y al consorcio."""
    name = (payload.name or "").strip()
    if len(name) < 3:
        raise HTTPException(status_code=400, detail="Escribe un nombre de al menos 3 caracteres.")

    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "linea"
    space_id = f"space-{slug}"
    spaces = _load_spaces()
    if space_id in spaces:
        space_id = f"{space_id}-{len(spaces) + 1}"

    new_space = {
        "id": space_id,
        "name": name,
        "slug": slug,
        "description": (payload.description or "Línea de trabajo creada por integrantes del Megaproyecto de Salud Metabólica.").strip(),
        "is_private": False,
        "leader": {
            "id": "00000000-0000-0000-0000-000000000000",
            "full_name": payload.leader_name or "Integrante del Consorcio",
            "academic_title": "Línea de trabajo",
            "institution_name": payload.institution_name or "Megaproyecto de Salud Metabólica",
            "role": "LEADER",
        },
        "members_count": 1,
        "posts_count": 0,
        "color_accent": payload.color_accent or "#0E5A6B",
    }
    _save_custom_space(new_space)
    return SpaceDTO(**new_space)


@router.get("/{space_id}", response_model=SpaceDTO)
async def get_space_detail(space_id: str):
    """Obtiene el detalle de una línea de trabajo específica."""
    spaces = _load_spaces()
    if space_id not in spaces:
        raise HTTPException(status_code=404, detail="Línea de trabajo no encontrada.")
    return SpaceDTO(**spaces[space_id])
