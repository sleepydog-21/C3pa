import copy
import json
import os
import re
import time
import unicodedata
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import UserProfileDTO, get_current_user
from app.db.session import AsyncSessionLocal, get_db

router = APIRouter(prefix="/directory", tags=["Directorio de Colaboradores y Grupos LNCC"])

LNCC_WEB_URL = os.environ.get("LNCC_WEB_URL", "").rstrip("/")
SEED_PATH = Path(__file__).resolve().parents[3] / "data" / "c3_lncc.json"

DEFAULT_PROJECT_ID = "megaproyecto-salud-metabolica"
DEFAULT_PROJECT_NAME = "Megaproyecto de Salud Metabólica"
DEFAULT_PROJECT_SUMMARY = (
    "Colaboradores vinculados al Megaproyecto de Salud Metabólica (INSP, INCMNSZ, INMEGEN, CENAPRECE y C3-UNAM)."
)

GROUP_TYPES = ("unit", "project", "institution", "topic", "program")
GROUP_TYPE_LABELS = {
    "unit": "Unidad",
    "project": "Proyecto",
    "institution": "Institución",
    "topic": "Tema",
    "program": "Programa",
}
CATEGORY_LABELS = {
    "researcher": "Investigador(a)",
    "associate": "Académico(a) asociado(a)",
    "technician": "Técnico(a) académico(a)",
    "postdoc": "Posdoctorante",
    "student": "Estudiante",
    "admin": "Personal administrativo",
    "collaborator": "Colaborador(a) externo(a)",
    "visitor": "Visitante",
    "alumni": "Egresado(a)",
}

_base_cache: Dict[str, Any] = {"ts": 0.0, "data": None}
_CACHE_TTL = 60.0
_tables_ready = False


class CreateProjectPayload(BaseModel):
    name: str
    summary: Optional[str] = ""
    source_group_id: Optional[str] = None


class AddProjectMembersPayload(BaseModel):
    person_ids: List[str] = []
    from_group_id: Optional[str] = None
    role: str = "Integrante"


def _norm(text_val: str) -> str:
    nfd = unicodedata.normalize("NFD", text_val or "")
    return "".join(c for c in nfd if unicodedata.category(c) != "Mn").lower()


def _slug_handle(text_val: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", ".", _norm(text_val)).strip(".")
    return cleaned or "miembro"


def _slug_id(text_val: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", _norm(text_val)).strip("-")
    return cleaned or "proyecto"


async def _ensure_project_tables(db: AsyncSession) -> None:
    global _tables_ready
    if _tables_ready:
        return
    await db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS sm_projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                summary TEXT NOT NULL DEFAULT '',
                is_default BOOLEAN NOT NULL DEFAULT FALSE,
                created_by TEXT NOT NULL DEFAULT '',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            """
        )
    )
    await db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS sm_project_members (
                project_id TEXT NOT NULL,
                person_id TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Integrante',
                status TEXT NOT NULL DEFAULT 'active',
                added_by TEXT NOT NULL DEFAULT '',
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                PRIMARY KEY (project_id, person_id)
            );
            """
        )
    )
    await db.execute(
        text(
            """
            INSERT INTO sm_projects (id, name, summary, is_default, created_by)
            VALUES (:id, :name, :summary, TRUE, 'system')
            ON CONFLICT (id) DO NOTHING;
            """
        ),
        {
            "id": DEFAULT_PROJECT_ID,
            "name": DEFAULT_PROJECT_NAME,
            "summary": DEFAULT_PROJECT_SUMMARY,
        },
    )
    await db.commit()
    _tables_ready = True


def _load_from_seed() -> Dict[str, Any]:
    if not SEED_PATH.exists():
        return {"source": "empty", "people": [], "groups": [], "stats": {"people_count": 0, "groups_count": 0}}

    raw = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    nodes = raw.get("nodes", [])
    edges = raw.get("edges", [])

    groups_map: Dict[str, Dict[str, Any]] = {}
    people_map: Dict[str, Dict[str, Any]] = {}

    for n in nodes:
        ntype = n.get("type")
        key = n.get("key") or ""
        if not key:
            continue
        if ntype in GROUP_TYPES:
            groups_map[key] = {
                "id": key,
                "slug": key,
                "handle": _slug_handle(key),
                "name": n.get("title") or key,
                "kind": ntype,
                "kind_label": GROUP_TYPE_LABELS.get(ntype, ntype),
                "summary": n.get("summary") or n.get("subtitle") or "",
                "lncc_url": f"/{ntype}/{key}/",
                "members": [],
            }
        elif ntype == "person":
            fields = n.get("fields") or {}
            full_name = n.get("title") or f"{fields.get('first_name', '')} {fields.get('last_name', '')}".strip()
            cat = fields.get("category") or "researcher"
            people_map[key] = {
                "id": key,
                "slug": key,
                "handle": _slug_handle(key),
                "full_name": full_name,
                "first_name": fields.get("first_name", ""),
                "last_name": fields.get("last_name", ""),
                "category": cat,
                "category_label": CATEGORY_LABELS.get(cat, cat),
                "position": fields.get("position") or CATEGORY_LABELS.get(cat, "Integrante LNCC"),
                "email": fields.get("email", ""),
                "phone": fields.get("phone", ""),
                "office": fields.get("office", ""),
                "orcid": fields.get("orcid", ""),
                "google_scholar": fields.get("google_scholar", ""),
                "avatar_url": None,
                "summary": n.get("summary") or "",
                "body": n.get("body") or "",
                "lncc_url": f"/persona/{key}/",
                "has_account": True,
                "username": key.replace("-", "."),
                "institutions": [],
                "groups": [],
                "topics": [],
            }

    seen_links = set()
    for e in edges:
        s, t = e.get("source"), e.get("target")
        if s in people_map and t in groups_map:
            p_key, g_key = s, t
        elif t in people_map and s in groups_map:
            p_key, g_key = t, s
        else:
            continue

        if (p_key, g_key) in seen_links:
            continue
        seen_links.add((p_key, g_key))

        person_entry = people_map[p_key]
        group_entry = groups_map[g_key]
        role = e.get("role") or ("Coordina" if e.get("kind") == "leads" else "")

        ref = {
            "id": group_entry["id"],
            "slug": group_entry["slug"],
            "name": group_entry["name"],
            "kind": group_entry["kind"],
            "kind_label": group_entry["kind_label"],
            "role": role,
        }
        if group_entry["kind"] == "institution":
            person_entry["institutions"].append(ref)
        elif group_entry["kind"] == "topic":
            person_entry["topics"].append(ref)
        else:
            person_entry["groups"].append(ref)

        group_entry["members"].append({
            "id": person_entry["id"],
            "slug": person_entry["slug"],
            "handle": person_entry["handle"],
            "full_name": person_entry["full_name"],
            "position": person_entry["position"],
            "avatar_url": person_entry["avatar_url"],
            "role": role,
        })

    people_list = sorted(people_map.values(), key=lambda p: _norm(p["full_name"]))
    for p in people_list:
        p["institution_name"] = p["institutions"][0]["name"] if p["institutions"] else "LNCC · C3-UNAM"

    groups_list = []
    for g in groups_map.values():
        g["members_count"] = len(g["members"])
        if g["members_count"] > 0 or g["kind"] in ("unit", "project", "program"):
            groups_list.append(g)
    groups_list.sort(key=lambda x: (-x["members_count"], _norm(x["name"])))

    return {
        "source": "lncc_seed_json",
        "people": people_list,
        "groups": groups_list,
        "stats": {
            "people_count": len(people_list),
            "groups_count": len(groups_list),
            "units_count": sum(1 for g in groups_list if g["kind"] == "unit"),
            "projects_count": sum(1 for g in groups_list if g["kind"] == "project"),
            "institutions_count": sum(1 for g in groups_list if g["kind"] == "institution"),
        },
    }


async def _get_base_directory() -> Dict[str, Any]:
    now = time.time()
    if _base_cache["data"] is not None and (now - _base_cache["ts"]) < _CACHE_TTL:
        return copy.deepcopy(_base_cache["data"])

    if LNCC_WEB_URL:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.get(f"{LNCC_WEB_URL}/api/sm-bridge/directory/", headers={"Host": "localhost"})
                if r.status_code == 200:
                    data = r.json()
                    if data.get("people"):
                        _base_cache["data"] = data
                        _base_cache["ts"] = now
                        return copy.deepcopy(data)
        except Exception:
            pass

    data = _load_from_seed()
    _base_cache["data"] = data
    _base_cache["ts"] = now
    return copy.deepcopy(data)


async def get_directory_data(db: Optional[AsyncSession] = None) -> Dict[str, Any]:
    data = await _get_base_directory()

    people_by_id: Dict[str, Dict[str, Any]] = {p["id"]: p for p in data.get("people", [])}
    groups_by_id: Dict[str, Dict[str, Any]] = {g["id"]: g for g in data.get("groups", [])}

    for p in people_by_id.values():
        p["project_ids"] = []

    # Load persisted platform projects & memberships from PostgreSQL
    db_projects: List[Dict[str, Any]] = []
    db_memberships: List[Dict[str, Any]] = []

    own_session = db is None
    session = db
    try:
        if own_session:
            session = AsyncSessionLocal()
        await _ensure_project_tables(session)
        proj_rows = (
            await session.execute(
                text("SELECT id, name, summary, is_default, created_by FROM sm_projects ORDER BY is_default DESC, created_at ASC")
            )
        ).mappings().all()
        db_projects = [dict(r) for r in proj_rows]

        mem_rows = (
            await session.execute(
                text("SELECT project_id, person_id, role, status FROM sm_project_members")
            )
        ).mappings().all()
        db_memberships = [dict(r) for r in mem_rows]
    except Exception as e:
        print(f"Aviso leyendo proyectos en DB: {e}")
        db_projects = [
            {
                "id": DEFAULT_PROJECT_ID,
                "name": DEFAULT_PROJECT_NAME,
                "summary": DEFAULT_PROJECT_SUMMARY,
                "is_default": True,
                "created_by": "system",
            }
        ]
    finally:
        if own_session and session is not None:
            await session.close()

    # Index membership overrides: (project_id, person_id) -> {role, status}
    overrides: Dict[tuple, Dict[str, str]] = {}
    members_by_project_override: Dict[str, List[Dict[str, str]]] = {}
    for m in db_memberships:
        key = (m["project_id"], m["person_id"])
        overrides[key] = {"role": m["role"] or "Integrante", "status": m["status"]}
        members_by_project_override.setdefault(m["project_id"], []).append(m)

    # Build active platform projects list (starting with Megaproyecto de Salud Metabólica)
    platform_projects: List[Dict[str, Any]] = []
    for proj in db_projects:
        pid = proj["id"]
        lncc_group = groups_by_id.get(pid)

        member_entries: Dict[str, Dict[str, Any]] = {}

        # 1. Start with existing LNCC seed/live edges for this project (unless explicitly removed)
        if lncc_group:
            for m in lncc_group.get("members", []):
                person_id = m["id"]
                ov = overrides.get((pid, person_id))
                if ov and ov["status"] == "removed":
                    continue
                person_full = people_by_id.get(person_id)
                role = (ov["role"] if ov else None) or m.get("role") or "Integrante"
                member_entries[person_id] = {
                    "id": person_id,
                    "slug": m.get("slug", person_id),
                    "handle": m.get("handle", _slug_handle(m.get("full_name", person_id))),
                    "full_name": m.get("full_name", ""),
                    "position": m.get("position", ""),
                    "institution_name": (person_full or {}).get("institution_name", "LNCC · C3-UNAM"),
                    "email": (person_full or {}).get("email", ""),
                    "avatar_url": m.get("avatar_url"),
                    "role": role,
                }

        # 2. Merge custom active associations from DB
        for m in members_by_project_override.get(pid, []):
            if m["status"] != "active":
                continue
            person_id = m["person_id"]
            person_full = people_by_id.get(person_id)
            if not person_full:
                continue
            member_entries[person_id] = {
                "id": person_id,
                "slug": person_full["slug"],
                "handle": person_full["handle"],
                "full_name": person_full["full_name"],
                "position": person_full["position"],
                "institution_name": person_full.get("institution_name", "LNCC · C3-UNAM"),
                "email": person_full.get("email", ""),
                "avatar_url": person_full.get("avatar_url"),
                "role": m["role"] or "Integrante",
            }

        sorted_members = sorted(member_entries.values(), key=lambda x: _norm(x["full_name"]))

        # Sync back into people[].project_ids, people[].groups, and groups[]
        for mem in sorted_members:
            person_full = people_by_id.get(mem["id"])
            if person_full:
                if pid not in person_full["project_ids"]:
                    person_full["project_ids"].append(pid)
                if not any(g["id"] == pid for g in person_full.get("groups", [])):
                    person_full["groups"].append({
                        "id": pid,
                        "slug": pid,
                        "name": proj["name"],
                        "kind": "project",
                        "kind_label": "Proyecto",
                        "role": mem["role"],
                    })

        # Remove dissociated people from groups_by_id if applicable
        if lncc_group:
            lncc_group["members"] = sorted_members
            lncc_group["members_count"] = len(sorted_members)
        else:
            new_group_entry = {
                "id": pid,
                "slug": pid,
                "handle": _slug_handle(pid),
                "name": proj["name"],
                "kind": "project",
                "kind_label": "Proyecto",
                "summary": proj["summary"] or "",
                "lncc_url": "",
                "members": sorted_members,
                "members_count": len(sorted_members),
            }
            data["groups"].insert(0, new_group_entry)
            groups_by_id[pid] = new_group_entry

        platform_projects.append({
            "id": pid,
            "slug": pid,
            "handle": _slug_handle(pid),
            "name": proj["name"],
            "summary": proj["summary"] or (lncc_group.get("summary", "") if lncc_group else ""),
            "is_default": bool(proj["is_default"]),
            "members_count": len(sorted_members),
            "members": sorted_members,
        })

    default_proj = next((p for p in platform_projects if p["id"] == DEFAULT_PROJECT_ID), None)

    data["default_project_id"] = DEFAULT_PROJECT_ID
    data["projects"] = platform_projects
    data["stats"] = {
        **(data.get("stats") or {}),
        "active_project_members_count": default_proj["members_count"] if default_proj else 0,
        "platform_projects_count": len(platform_projects),
        "people_count": len(data.get("people", [])),
        "groups_count": len(data.get("groups", [])),
    }
    return data


@router.get("/overview")
async def directory_overview(db: AsyncSession = Depends(get_db)):
    """Devuelve proyectos activos, personas, grupos y estadísticas del directorio LNCC."""
    return await get_directory_data(db)


@router.post("/projects")
async def create_project(
    payload: CreateProjectPayload,
    db: AsyncSession = Depends(get_db),
    current_user: UserProfileDTO = Depends(get_current_user),
):
    """Crea o activa un nuevo proyecto/grupo de trabajo para asociar colaboradores."""
    name = (payload.name or "").strip()
    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Escribe un nombre válido para el proyecto o grupo.")

    await _ensure_project_tables(db)
    pid = payload.source_group_id.strip() if payload.source_group_id else _slug_id(name)
    summary = (payload.summary or "").strip()

    await db.execute(
        text(
            """
            INSERT INTO sm_projects (id, name, summary, is_default, created_by)
            VALUES (:id, :name, :summary, FALSE, :created_by)
            ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, summary = EXCLUDED.summary;
            """
        ),
        {
            "id": pid,
            "name": name,
            "summary": summary,
            "created_by": current_user.email or current_user.full_name,
        },
    )

    # If created from an existing LNCC unit/group, import its members too
    if payload.source_group_id:
        base = await _get_base_directory()
        src_group = next((g for g in base.get("groups", []) if g["id"] == payload.source_group_id), None)
        if src_group:
            for m in src_group.get("members", []):
                await db.execute(
                    text(
                        """
                        INSERT INTO sm_project_members (project_id, person_id, role, status, added_by)
                        VALUES (:project_id, :person_id, :role, 'active', :added_by)
                        ON CONFLICT (project_id, person_id)
                        DO UPDATE SET status = 'active', role = EXCLUDED.role, updated_at = NOW();
                        """
                    ),
                    {
                        "project_id": pid,
                        "person_id": m["id"],
                        "role": m.get("role") or "Integrante",
                        "added_by": current_user.email or current_user.full_name,
                    },
                )

    await db.commit()
    return {"ok": True, "project_id": pid, "overview": await get_directory_data(db)}


@router.post("/projects/{project_id}/members")
async def add_project_members(
    project_id: str,
    payload: AddProjectMembersPayload,
    db: AsyncSession = Depends(get_db),
    current_user: UserProfileDTO = Depends(get_current_user),
):
    """Asocia una o varias personas de LNCC (o un grupo completo) a un proyecto."""
    await _ensure_project_tables(db)

    proj_exists = (
        await db.execute(text("SELECT id FROM sm_projects WHERE id = :id"), {"id": project_id})
    ).first()
    if not proj_exists:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")

    target_ids = list(dict.fromkeys(p.strip() for p in payload.person_ids if p and p.strip()))
    if payload.from_group_id:
        base = await _get_base_directory()
        src_group = next((g for g in base.get("groups", []) if g["id"] == payload.from_group_id), None)
        if src_group:
            for m in src_group.get("members", []):
                if m["id"] not in target_ids:
                    target_ids.append(m["id"])

    if not target_ids:
        raise HTTPException(status_code=400, detail="Selecciona al menos una persona o un grupo para asociar.")

    role = (payload.role or "Integrante").strip() or "Integrante"
    actor = current_user.email or current_user.full_name

    for person_id in target_ids:
        await db.execute(
            text(
                """
                INSERT INTO sm_project_members (project_id, person_id, role, status, added_by)
                VALUES (:project_id, :person_id, :role, 'active', :added_by)
                ON CONFLICT (project_id, person_id)
                DO UPDATE SET status = 'active', role = EXCLUDED.role, added_by = EXCLUDED.added_by, updated_at = NOW();
                """
            ),
            {
                "project_id": project_id,
                "person_id": person_id,
                "role": role,
                "added_by": actor,
            },
        )

    await db.commit()
    return {"ok": True, "added_count": len(target_ids), "overview": await get_directory_data(db)}


@router.delete("/projects/{project_id}/members/{person_id}")
async def remove_project_member(
    project_id: str,
    person_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: UserProfileDTO = Depends(get_current_user),
):
    """Desvincula a una persona de un proyecto."""
    await _ensure_project_tables(db)
    actor = current_user.email or current_user.full_name
    await db.execute(
        text(
            """
            INSERT INTO sm_project_members (project_id, person_id, role, status, added_by)
            VALUES (:project_id, :person_id, '', 'removed', :added_by)
            ON CONFLICT (project_id, person_id)
            DO UPDATE SET status = 'removed', added_by = EXCLUDED.added_by, updated_at = NOW();
            """
        ),
        {
            "project_id": project_id,
            "person_id": person_id,
            "added_by": actor,
        },
    )
    await db.commit()
    return {"ok": True, "overview": await get_directory_data(db)}


@router.get("/people")
async def search_people(
    q: Optional[str] = Query(None),
    group: Optional[str] = Query(None),
    project: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    data = await get_directory_data(db)
    people = data.get("people", [])

    if project and project != "all":
        people = [p for p in people if project in p.get("project_ids", [])]

    if group and group != "all":
        people = [
            p for p in people
            if any(g["id"] == group for g in (p.get("groups", []) + p.get("institutions", []) + p.get("topics", [])))
        ]

    if q and q.strip():
        qn = _norm(q.strip())
        people = [
            p for p in people
            if qn in _norm(p.get("full_name", ""))
            or qn in _norm(p.get("email", ""))
            or qn in _norm(p.get("position", ""))
            or qn in _norm(p.get("institution_name", ""))
            or qn in _norm(p.get("handle", ""))
            or any(qn in _norm(g["name"]) for g in (p.get("groups", []) + p.get("institutions", []) + p.get("topics", [])))
        ]

    return people


@router.get("/groups")
async def search_groups(
    kind: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    data = await get_directory_data(db)
    groups = data.get("groups", [])

    if kind and kind != "all":
        groups = [g for g in groups if g.get("kind") == kind]

    if q and q.strip():
        qn = _norm(q.strip())
        groups = [
            g for g in groups
            if qn in _norm(g.get("name", ""))
            or qn in _norm(g.get("summary", ""))
            or any(qn in _norm(m.get("full_name", "")) for m in g.get("members", []))
        ]

    return groups


@router.get("/mentions")
async def autocomplete_mentions(
    q: str = Query(""),
    project_id: str = Query(DEFAULT_PROJECT_ID),
    db: AsyncSession = Depends(get_db),
):
    """Autocompletado rápido para @menciones priorizando integrantes del proyecto activo."""
    data = await get_directory_data(db)
    qn = _norm(q.strip().lstrip("@"))

    project_results: List[Dict[str, Any]] = []
    other_results: List[Dict[str, Any]] = []

    for p in data.get("people", []):
        in_proj = project_id in p.get("project_ids", [])
        hay = _norm(f"{p['full_name']} {p['handle']} {p.get('email', '')} {p.get('institution_name', '')}")
        group_names = " ".join(g["name"] for g in p.get("groups", []))
        if not qn or qn in hay or qn in _norm(group_names):
            entry = {
                "type": "person",
                "id": p["id"],
                "handle": p["handle"],
                "label": p["full_name"],
                "sub": (f"En el proyecto · {p.get('institution_name') or 'LNCC'}" if in_proj else (p.get("institution_name") or p.get("position") or "LNCC")),
                "insert_text": f"@{p['full_name']}",
                "in_project": in_proj,
            }
            if in_proj:
                project_results.append(entry)
            else:
                other_results.append(entry)

    for g in data.get("groups", []):
        if g.get("members_count", 0) == 0:
            continue
        if not qn or qn in _norm(g["name"]) or qn in _norm(g["handle"]):
            other_results.append({
                "type": "group",
                "id": g["id"],
                "handle": g["handle"],
                "label": g["name"],
                "sub": f"{g['kind_label']} · {g['members_count']} integrantes",
                "insert_text": f"@{g['name']}",
                "in_project": g["id"] == project_id,
            })

    return (project_results + other_results)[:12]
