import csv
import hashlib
import io
import json
import os
import re
import unicodedata
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from pydantic import BaseModel

from app.core.config import settings
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/sm", tags=["Salud Metabólica"])

DATA_DIR = Path(__file__).resolve().parents[3] / "data"
RED_JSON_PATH = DATA_DIR / "red.json"
RED_XLSX_PATH = DATA_DIR / "Base_red_salud_metabolica.xlsx"
RED_HTML_PATH = DATA_DIR / "red_explorer.html"

UPLOADS_DIR = Path(settings.LOCAL_STORAGE_DIR)
RESPONSES_FILE = UPLOADS_DIR / "sm_questionnaire_responses.json"
QLOG_FILE = UPLOADS_DIR / "sm_question_logs.json"

# ============================================================================
# CONTENIDO EDITORIAL DEL PORTAL (de apps/saludmetabolica/content.py)
# ============================================================================
PORTAL_CONTENT: Dict[str, Any] = {
    "cutoff": "enero de 2026",
    "deadline": "viernes 27 de noviembre",
    "session": "2 de diciembre, 10:00 h, C3",
    "institutions": [
        {"siglas": "INSP", "nombre": "Instituto Nacional de Salud Pública"},
        {"siglas": "INCMNSZ", "nombre": "Instituto Nacional de Ciencias Médicas y Nutrición Salvador Zubirán"},
        {"siglas": "INMEGEN", "nombre": "Instituto Nacional de Medicina Genómica"},
        {"siglas": "CENAPRECE", "nombre": "Centro Nacional de Programas Preventivos y Control de Enfermedades"},
        {"siglas": "C3-UNAM", "nombre": "Centro de Ciencias de la Complejidad · Laboratorio Nacional de Ciencias de la Complejidad"},
    ],
    "engines": [
        "Naive Bayes",
        "Modelos lineales generalizados",
        "Información mutua",
        "UMAP",
        "Modelos de lenguaje (LLM)",
    ],
    "cycle": [
        "Recolección de datos",
        "Generación de hipótesis",
        "Predicción formal: P(C|X)",
        "Toma de decisión",
        "Acción",
        "Resultado",
        "Medición del resultado",
    ],
    "complexity": [
        {"titulo": "Escalas de tiempo", "items": ["de milisegundos…", "…a décadas"]},
        {"titulo": "Factores", "items": ["genéticos", "epigenéticos", "fisiológicos", "psicológicos", "sociales", "económicos", "políticos", "culturales"]},
        {"titulo": "Actores", "items": ["individuos", "familias", "comunidades", "escuelas", "medios", "institutos", "gobiernos"]},
    ],
    "phases": [
        {"tag": "Fase 1", "name": "Adquisición y metadatos", "text": "Identificar la fuente, a sus responsables y sus fechas de actualización; descargarla."},
        {"tag": "Fase 2", "name": "Limpieza y definición", "text": "Limpiar variables, definir transformaciones y construir el diccionario de datos."},
        {"tag": "Fase 3", "name": "Procesamiento y estructuración", "text": "Agrupar por ensambles geográficos y por intervalos hasta obtener una base conmensurable."},
        {"tag": "Fase 4", "name": "Despliegue del servicio", "text": "Publicar la base como servicio web: local, desarrollo, validación y producción."},
    ],
    "sources": [
        {"name": "DENUE (unidades económicas, INEGI)", "phases": [100, 80, 20, 0]},
        {"name": "Deforestación", "phases": [100, 80, 20, 0]},
        {"name": "Programas sociales", "phases": [100, 50, 0, 0]},
        {"name": "ENSANUT 2021", "phases": [100, 50, 0, 0]},
        {"name": "ENSANUT 2024", "phases": [100, 50, 0, 0]},
        {"name": "Censo de Población y Vivienda 2020", "phases": [100, 80, 20, 0]},
        {"name": "DGE · enfermedades respiratorias", "phases": [100, 80, 20, 0]},
        {"name": "WorldClim (clima)", "phases": [100, 80, 20, 20]},
    ],
    "new_sources": [
        {"group": "Generales", "items": ["Global Forest Watch", "Censo de Población y Vivienda 2010 (INEGI)", "CONEVAL", "Movilidad", "ENSANUT continua"]},
        {"group": "Salud y enfermedades", "items": ["Dirección General de Epidemiología (COVID-19)", "Red IRAG (infecciones respiratorias agudas graves)", "Atlas de enfermedades"]},
        {"group": "Medio ambiente y clima", "items": ["SNIB (biodiversidad de México)", "GBIF", "Contaminación atmosférica", "ENVIREM", "Climond", "USGS GTOPO/HYDRO1K", "WorldClim CC"]},
        {"group": "Cohortes", "items": ["Proyecto 42 · universitarios 2014", "Proyecto 42 · universitarios 2019", "Proyecto 42 · UNAM-IBERO"]},
    ],
    "software": [
        {
            "n": 1,
            "name": "Servicio de mallas",
            "line": "Información georreferenciada y consistente sobre las mallas «de lugares»: AGEB, municipios y mallas regulares.",
            "pct": 80,
            "more": "Servicio web que entrega los polígonos de cada celda y sus identificadores globales para los distintos ensambles geográficos. Se usa para la conmensurabilidad y para dibujar los mapas.",
        },
        {
            "n": 2,
            "name": "Pre/procesador de datos",
            "line": "Genera fuentes de datos conmensurables.",
            "pct": 50,
            "more": "Toma un conjunto de datos y su diccionario, lo agrupa por ensambles de lugares (conteos para variables categóricas, particiones para las numéricas) y deriva variables de presencia o de reducción y partición.",
        },
        {
            "n": 3,
            "name": "Servicio de datos",
            "line": "Servicio web que presenta una fuente de datos ya procesada.",
            "pct": 10,
            "more": "Lee la base generada por el procesador y la ofrece mediante interfaces programáticas uniformes, iguales para cualquier fuente.",
        },
        {
            "n": 4,
            "name": "Catálogo",
            "line": "Interfaz web para explorar las fuentes conmensurables.",
            "pct": 20,
            "more": "Presenta las variables en esquemas jerárquicos, su relación con los ensambles y la información detallada de cada una.",
        },
        {
            "n": 5,
            "name": "Middleware",
            "line": "Presentación y selección de variables, y construcción de modelos bayesianos ingenuos.",
            "pct": 50,
            "more": "Lee una lista configurable de fuentes, recibe la configuración de un modelo bayesiano ingenuo, lo construye y devuelve sus resultados: épsilons, scores y el modelo predictivo.",
        },
        {
            "n": 6,
            "name": "UI Workspace",
            "line": "Elementos gráficos reutilizables para construir interfaces web.",
            "pct": 20,
            "more": "Árboles, cajas de búsqueda, tablas, mapas y gráficas configurados para recibir la información del servicio de datos y del middleware.",
        },
    ],
    "next_steps": [
        {"area": "Interdisciplina", "items": ["Motivar a los embajadores de cada institución a participar activamente", "Talleres y mesas de trabajo"]},
        {"area": "Infraestructura", "items": ["Catálogos de las bases de datos disponibles", "Servicios (API) para usar los datos de forma segura y rápida"]},
        {"area": "Bases de datos", "items": ["Concentrar las bases", "Trabajar en hacerlas conmensurables"]},
        {"area": "Plataforma", "items": ["Definir casos de uso", "Aprovechar las plataformas que ya existen", "Recoger retroalimentación: ¿qué atributos, algoritmos y visualizaciones faltan?"]},
    ],
}

# ============================================================================
# CARGA Y UTILIDADES DE RED.JSON + MOTOR DE PREGUNTAS (preguntas.py)
# ============================================================================
MAX_FACTORS = 4
MAX_RELATIONS = 12
GRADE_ORDER = ["CE", "CQ", "LO", "ME", "MO", "AS", "HI", "DE", "CO"]
SIGNS = {"+": "aumenta", "-": "reduce", "±": "modifica (depende del contexto)", "0": "se relaciona con"}
STOP = {"otros", "otras", "sobre", "entre", "nivel", "salud", "grado", "tipos"}

SYSTEM_PROMPT = """Eres el asistente de la «Red de factores de la salud metabólica» del Megaproyecto de Salud Metabólica (LNCC / C3-UNAM).
Respondes en español, en un máximo de 170 palabras, y ÚNICAMENTE con el material que aparece en el mensaje del usuario bajo «MATERIAL DE LA RED». Reglas:
- Empieza por la respuesta directa a la pregunta y termina siempre la última frase.
- Texto corrido en uno a tres párrafos cortos: sin Markdown, sin asteriscos, sin listas ni encabezados. No menciones identificadores de relación; los de artículo sí.
- No añadas datos, cifras ni referencias que no estén en el material. Si el material no alcanza para responder, dilo con claridad.
- Cada afirmación lleva su cita entre corchetes con el identificador del artículo y, si se indica, una página: [B042 p. 5] o [B167].
- Di qué tan sólida es la evidencia de cada relación con el grado que trae el material. Habla de causalidad sólo cuando el grado sea «Causal»; en los demás casos usa «se asocia», «se propone», etc.
- Cuando dos factores sólo se conectan a través de otros, explica la cadena paso a paso y aclara que el vínculo es indirecto.
- Las relaciones son una primera propuesta pendiente de validación por especialistas: no las presentes como consenso ni des consejo médico individual."""


def _plano(text: str) -> str:
    text = unicodedata.normalize("NFD", text or "")
    return "".join(c for c in text if unicodedata.category(c) != "Mn").lower()


@lru_cache(maxsize=2)
def _load_red_cached(path_str: str, mtime: float) -> Dict[str, Any]:
    data = json.loads(Path(path_str).read_text(encoding="utf-8"))
    data["_n"] = {n["id"]: n for n in data.get("nodos", [])}
    data["_g"] = {g["id"]: g for g in data.get("grados", [])}
    return data


def load_red() -> Dict[str, Any]:
    if not RED_JSON_PATH.exists():
        raise HTTPException(status_code=404, detail="No se encontró red.json en el servidor.")
    return _load_red_cached(str(RED_JSON_PATH), RED_JSON_PATH.stat().st_mtime)


def _reconocer(pregunta: str, data: Dict[str, Any]):
    text = _plano(pregunta)
    strong, weak = [], []
    for n in data.get("nodos", []):
        names = [_plano(p).split(" (")[0] for p in (n.get("nombre", ""), n.get("name", ""))]
        where = min((text.find(p) for p in names if len(p) > 3 and p in text), default=-1)
        if where < 0:
            for term in n.get("terminos", []):
                if " " not in term and len(re.sub(r"\[[^\]]*\]|[^\w]", "", term)) < 9:
                    continue
                try:
                    found = re.search(term, text) or re.search(term, pregunta, re.I)
                except re.error:
                    continue
                if found:
                    where = found.start()
                    break
        if where >= 0:
            strong.append((where, n))
            continue
        words = [w for w in re.split(r"[ ,()]+", _plano(n.get("nombre", ""))) if len(w) >= 5 and w not in STOP]
        where = min((text.find(w) for w in words if w in text), default=-1)
        if where < 0 and n.get("rx"):
            try:
                found = re.search(n["rx"], pregunta, re.I)
            except re.error:
                found = None
            if found:
                where = found.start()
        if where >= 0:
            weak.append((where, -n.get("n_art", 0), n))
    return (
        [n for _w, n in sorted(strong, key=lambda t: t[0])],
        [n for _w, _a, n in sorted(weak, key=lambda t: t[:2])],
    )


def _factores_en(pregunta: str, data: Dict[str, Any]) -> List[Dict[str, Any]]:
    strong, weak = _reconocer(pregunta, data)
    return (strong + weak[:max(0, 2 - len(strong))])[:MAX_FACTORS]


def _cadena(nodes: List[Dict[str, Any]], data: Dict[str, Any], max_steps: int = 3) -> List[Dict[str, Any]]:
    if len(nodes) < 2:
        return []
    start, goal = nodes[0]["id"], nodes[1]["id"]
    edges = [a for a in data.get("aristas", []) if a.get("grado") != "CO"]
    if any({a["o"], a["d"]} == {start, goal} for a in edges):
        return []
    neighbours: Dict[str, List] = {}
    for a in sorted(edges, key=lambda a: GRADE_ORDER.index(a["grado"]) if a.get("grado") in GRADE_ORDER else 99):
        neighbours.setdefault(a["o"], []).append((a["d"], a))
        neighbours.setdefault(a["d"], []).append((a["o"], a))
    paths, seen = [(start, [])], {start}
    for _ in range(max_steps):
        nxt = []
        for node, path in paths:
            for other, edge in neighbours.get(node, []):
                if other in seen:
                    continue
                if other == goal:
                    return path + [edge]
                seen.add(other)
                nxt.append((other, path + [edge]))
        paths = nxt
    return []


def _format_cites(apoyo: List[Any], limit: int = 4) -> str:
    parts = []
    for item in apoyo[:limit]:
        if isinstance(item, list) and len(item) >= 1:
            bid = item[0]
            pages = item[2] if len(item) >= 3 and isinstance(item[2], list) else []
            if pages:
                parts.append(f"[{bid} p. {pages[0]}]")
            else:
                parts.append(f"[{bid}]")
    return " ".join(parts)


def _build_material(nodes: List[Dict[str, Any]], data: Dict[str, Any]):
    node_ids = {n["id"] for n in nodes}
    n_map = data["_n"]
    g_map = data["_g"]
    direct_edges = [
        a for a in data.get("aristas", [])
        if a["o"] in node_ids and a["d"] in node_ids
    ]
    chain_edges = _cadena(nodes, data) if not direct_edges and len(nodes) >= 2 else []
    incident_edges = [
        a for a in data.get("aristas", [])
        if (a["o"] in node_ids or a["d"] in node_ids) and a not in direct_edges and a not in chain_edges
    ]

    def _edge_rank(a):
        gr = GRADE_ORDER.index(a["grado"]) if a.get("grado") in GRADE_ORDER else 99
        return (gr, -len(a.get("apoyo", [])))

    selected = (
        sorted(direct_edges, key=_edge_rank)
        + chain_edges
        + sorted(incident_edges, key=_edge_rank)
    )[:MAX_RELATIONS]

    lines = ["MATERIAL DE LA RED:"]
    citas_set: List[str] = []

    for n in nodes:
        defs_cites = " ".join(
            f"[{d[0]} p. {d[1][0]}]" if len(d) >= 2 and d[1] else f"[{d[0]}]"
            for d in (n.get("defs") or [])[:3]
        )
        lines.append(f"- Factor «{n['nombre']}» ({n.get('n_art', 0)} artículos): {n.get('def', '')} {defs_cites}".strip())

    if chain_edges:
        lines.append("\nNo existe una relación directa en la red; cadena más corta encontrada:")

    for a in selected:
        o_name = n_map.get(a["o"], {}).get("nombre", a["o"])
        d_name = n_map.get(a["d"], {}).get("nombre", a["d"])
        grade_name = g_map.get(a.get("grado", ""), {}).get("nombre", a.get("grado", ""))
        verb = SIGNS.get(a.get("signo", a.get("s", "0")), "se relaciona con")
        cites = _format_cites(a.get("apoyo", []))
        for item in a.get("apoyo", [])[:4]:
            if isinstance(item, list) and item and item[0] not in citas_set:
                citas_set.append(item[0])
        desc = a.get("txt") or a.get("nota") or ""
        lines.append(f"- {o_name} -> ({verb}, grado: {grade_name}) -> {d_name}. {desc} {cites}".strip())

    return "\n".join(lines), selected, chain_edges, citas_set


def _deterministic_answer(nodes: List[Dict[str, Any]], selected: List[Dict[str, Any]], chain_edges: List[Dict[str, Any]], data: Dict[str, Any]) -> str:
    n_map = data["_n"]
    g_map = data["_g"]
    if not nodes:
        return "No encontré ningún factor de la red mencionado en tu pregunta. Prueba mencionando factores concretos como diabetes tipo 2, obesidad, bebidas azucaradas, plomo, microbiota o resistencia a la insulina."

    if not selected:
        n = nodes[0]
        return f"En la red aparece el factor «{n['nombre']}» (mencionado en {n.get('n_art', 0)} artículos): {n.get('def', 'sin definición registrada')}. Sin embargo, todavía no hay relaciones curadas suficientes para responder esa pregunta específica."

    sentences = []
    if chain_edges:
        names = [n_map.get(chain_edges[0]["o"], {}).get("nombre", "")]
        for e in chain_edges:
            names.append(n_map.get(e["d"], {}).get("nombre", ""))
        sentences.append(
            f"En la red actual no existe un vínculo directo; la conexión indirecta más corta sigue la cadena {' → '.join(names)}."
        )

    for a in selected[:3]:
        o_name = n_map.get(a["o"], {}).get("nombre", a["o"])
        d_name = n_map.get(a["d"], {}).get("nombre", a["d"])
        grade_name = g_map.get(a.get("grado", ""), {}).get("nombre", a.get("grado", ""))
        verb = SIGNS.get(a.get("signo", a.get("s", "0")), "se relaciona con")
        cites = _format_cites(a.get("apoyo", []), limit=2)
        if a.get("grado") == "CE":
            sentences.append(f"La evidencia clasificada como «{grade_name}» indica que {o_name} {verb} {d_name} {cites}.".strip())
        else:
            sentences.append(f"Con evidencia de grado «{grade_name}», {o_name} se asocia ({verb}) con {d_name} {cites}.".strip())

    sentences.append("Estas relaciones son una propuesta inicial de la biblioteca del proyecto pendiente de validación por especialistas.")
    return " ".join(sentences)


def _user_attr(user: Any, key: str, default: str = "") -> str:
    if user is None:
        return default
    if isinstance(user, dict):
        return str(user.get(key) or default)
    return str(getattr(user, key, None) or default)


def _read_json_list(path: Path) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return []


def _write_json_list(path: Path, data: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


# ============================================================================
# ENDPOINTS
# ============================================================================
@router.get("/portal")
async def get_portal_content():
    """Devuelve el contenido del Megaproyecto de Salud Metabólica y conteos en vivo."""
    red_summary = {"nodos": 0, "aristas": 0, "articulos": 0, "categorias": 0}
    if RED_JSON_PATH.exists():
        d = load_red()
        red_summary = {
            "nodos": len(d.get("nodos", [])),
            "aristas": len(d.get("aristas", [])),
            "articulos": len(d.get("articulos", {})),
            "categorias": len(d.get("categorias", [])),
        }
    responses = _read_json_list(RESPONSES_FILE)
    qlogs = _read_json_list(QLOG_FILE)
    return {
        **PORTAL_CONTENT,
        "summary": {
            **red_summary,
            "responses_count": len(responses),
            "questions_count": len(qlogs),
        },
    }


@router.get("/red/visor", response_class=HTMLResponse)
async def get_red_explorer_html():
    """Sirve el explorador interactivo original de la Red de factores (red.html)."""
    if not RED_HTML_PATH.exists():
        raise HTTPException(status_code=404, detail="Visor de la red no disponible.")
    return HTMLResponse(content=RED_HTML_PATH.read_text(encoding="utf-8"))


@router.get("/red/pdfs-disponibles")
async def list_available_biblioteca_pdfs():
    """Lista los códigos B### que tienen archivo PDF físico disponible en SM_PDF_DIR / /app/biblioteca."""
    pat = re.compile(r"(?<![A-Za-z0-9])B(\d{3})(?!\d)", re.I)
    found = set()
    candidates = [
        os.environ.get("SM_PDF_DIR", ""),
        "/app/biblioteca",
        str(UPLOADS_DIR / "sm_pdfs"),
    ]
    for folder in candidates:
        if folder and Path(folder).is_dir():
            for p in Path(folder).rglob("*.pdf"):
                m = pat.search(p.name)
                if m:
                    found.add(f"B{m.group(1)}")
    return {"available": sorted(found)}


@router.get("/red")
async def get_red_data():
    """Devuelve la red curada completa (125 factores, 318 relaciones, 249 artículos)."""
    d = load_red()
    return {k: v for k, v in d.items() if not k.startswith("_")}


@router.get("/red/base.xlsx")
async def download_red_excel():
    """Descarga el archivo Excel base de la red de factores."""
    if not RED_XLSX_PATH.exists():
        raise HTTPException(status_code=404, detail="Archivo Excel no disponible.")
    return FileResponse(
        path=str(RED_XLSX_PATH),
        filename="Base_red_salud_metabolica.xlsx",
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


class NetworkQuestionRequest(BaseModel):
    pregunta: str


@router.post("/red/preguntar")
async def ask_red(payload: NetworkQuestionRequest, current_user: Optional[dict] = Depends(get_current_user)):
    """Responde preguntas en lenguaje natural basadas exclusivamente en la red de factores."""
    pregunta = (payload.pregunta or "").strip()
    if len(pregunta) < 4:
        raise HTTPException(status_code=400, detail="Escribe una pregunta un poco más específica.")

    data = load_red()
    qhash = hashlib.sha1(_plano(pregunta).encode("utf-8")).hexdigest()
    logs = _read_json_list(QLOG_FILE)

    # Caché por pregunta equivalente (como QuestionLog.repeat_of)
    cached = next((item for item in logs if item.get("qhash") == qhash and item.get("respuesta") and "fuentes" in item), None)
    if cached:
        return {
            "respuesta": cached["respuesta"],
            "nodos": cached.get("nodos", []),
            "aristas": cached.get("aristas", []),
            "fuentes": cached.get("fuentes", []),
            "citas": cached.get("citas", []),
            "cadena": cached.get("cadena", []),
            "desde_cache": True,
            "usado_modelo": cached.get("usado_modelo", False),
        }

    nodes = _factores_en(pregunta, data)
    if not nodes:
        return {
            "respuesta": "No encontré ningún factor de la red en esa pregunta. Prueba nombrar factores como «diabetes tipo 2», «obesidad», «bebidas azucaradas», «plomo», «microbiota» o «resistencia a la insulina».",
            "nodos": [],
            "aristas": [],
            "fuentes": [],
            "citas": [],
            "cadena": [],
            "desde_cache": False,
            "usado_modelo": False,
        }

    material, selected, chain_edges, citas = _build_material(nodes, data)
    respuesta_text = ""
    used_model = False

    if settings.OPENAI_BASE_URL and settings.OPENAI_API_KEY:
        try:
            url = f"{settings.OPENAI_BASE_URL.rstrip('/')}/chat/completions"
            headers = {
                "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                "Content-Type": "application/json",
            }
            body = {
                "model": settings.OPENAI_CHAT_MODEL or "gptoss",
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"PREGUNTA:\n{pregunta}\n\n{material}"},
                ],
                "temperature": 0.2,
                "max_tokens": 500,
            }
            async with httpx.AsyncClient(timeout=20.0) as client:
                r = await client.post(url, headers=headers, json=body)
                if r.status_code == 200:
                    j = r.json()
                    content = (j.get("choices", [{}])[0].get("message", {}).get("content") or "").strip()
                    if content:
                        respuesta_text = content
                        used_model = True
        except Exception:
            respuesta_text = ""

    if not respuesta_text:
        respuesta_text = _deterministic_answer(nodes, selected, chain_edges, data)

    node_ids = [n["id"] for n in nodes]
    edge_ids = [a["id"] for a in selected if a.get("id")]
    chain_ids = [{"o": e["o"], "d": e["d"], "grado": e.get("grado")} for e in chain_edges]
    fuentes: List[Dict[str, Any]] = []
    for a in selected:
        for item in a.get("apoyo", [])[:4]:
            if isinstance(item, list) and item:
                bid = item[0]
                pages = item[2] if len(item) >= 3 and isinstance(item[2], list) else []
                if pages:
                    for p in pages[:3]:
                        fuentes.append({"bid": bid, "pagina": p})
                else:
                    fuentes.append({"bid": bid, "pagina": 1})

    entry = {
        "id": f"q-{len(logs) + 1:04d}",
        "qhash": qhash,
        "pregunta": pregunta,
        "respuesta": respuesta_text,
        "nodos": node_ids,
        "aristas": edge_ids,
        "fuentes": fuentes,
        "citas": citas,
        "cadena": chain_ids,
        "usado_modelo": used_model,
        "user_email": _user_attr(current_user, "email", "anonimo"),
        "user_name": _user_attr(current_user, "full_name", "Investigador"),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    logs.insert(0, entry)
    _write_json_list(QLOG_FILE, logs[:200])

    return {
        "respuesta": respuesta_text,
        "nodos": node_ids,
        "aristas": edge_ids,
        "fuentes": fuentes,
        "citas": citas,
        "cadena": chain_ids,
        "desde_cache": False,
        "usado_modelo": used_model,
    }


@router.get("/red/preguntas/historial")
async def list_question_logs():
    """Historial reciente de preguntas hechas a la red de factores."""
    logs = _read_json_list(QLOG_FILE)
    return logs[:30]


# ============================================================================
# CUESTIONARIO PREPARATORIO Y RESPUESTAS (cuestionario.html / respuestas.html)
# ============================================================================
class QuestionnaireSubmission(BaseModel):
    perfil: Dict[str, Any] = {}
    posturas: Dict[str, Any] = {}
    likert: Dict[str, Any] = {}
    medir_actuar: Dict[str, Any] = {}
    datos_colaboracion: Dict[str, Any] = {}
    preguntas: List[Dict[str, Any]] = []
    literatura: List[Dict[str, Any]] = []
    cierre: Dict[str, Any] = {}


@router.get("/cuestionario/mi-respuesta")
async def get_my_questionnaire(current_user: Any = Depends(get_current_user)):
    email = _user_attr(current_user, "email", "admin@c3pa.org").lower()
    items = _read_json_list(RESPONSES_FILE)
    found = next((r for r in items if (r.get("user_email") or "").lower() == email), None)
    return {"has_response": bool(found), "response": found}


@router.post("/cuestionario")
async def save_questionnaire(payload: QuestionnaireSubmission, current_user: Any = Depends(get_current_user)):
    email = _user_attr(current_user, "email", "admin@c3pa.org").lower()
    full_name = (payload.perfil.get("nombre") or _user_attr(current_user, "full_name", "Investigador")).strip()
    now = datetime.now(timezone.utc).isoformat()

    items = _read_json_list(RESPONSES_FILE)
    existing = next((r for r in items if (r.get("user_email") or "").lower() == email), None)

    if existing:
        existing["name"] = full_name
        existing["institution"] = payload.perfil.get("institucion") or _user_attr(current_user, "institution_name", "")
        existing["discipline"] = payload.perfil.get("disciplina", "")
        existing["attribution"] = payload.cierre.get("atribucion", "con_nombre")
        existing["data"] = payload.model_dump()
        existing["submissions"] = int(existing.get("submissions", 1)) + 1
        existing["updated_at"] = now
        saved = existing
    else:
        next_num = len(items) + 1
        saved = {
            "id": next_num,
            "folio": f"SM-{next_num:04d}",
            "user_email": email,
            "name": full_name,
            "institution": payload.perfil.get("institucion") or _user_attr(current_user, "institution_name", ""),
            "discipline": payload.perfil.get("disciplina", ""),
            "attribution": payload.cierre.get("atribucion", "con_nombre"),
            "data": payload.model_dump(),
            "submissions": 1,
            "created_at": now,
            "updated_at": now,
        }
        items.insert(0, saved)

    _write_json_list(RESPONSES_FILE, items)
    return {"message": "Respuestas guardadas.", "response": saved}


@router.get("/respuestas")
async def list_questionnaire_responses():
    """Lista todas las respuestas del cuestionario para coordinación."""
    return _read_json_list(RESPONSES_FILE)


@router.get("/respuestas/export")
async def export_questionnaire_responses(formato: str = Query("csv")):
    """Exporta las respuestas del cuestionario en CSV o JSON."""
    items = _read_json_list(RESPONSES_FILE)
    if formato == "json":
        buf = io.BytesIO(json.dumps(items, ensure_ascii=False, indent=2).encode("utf-8"))
        return StreamingResponse(
            buf,
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="respuestas_salud_metabolica.json"'},
        )

    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Folio", "Nombre", "Correo", "Institución", "Disciplina", "Atribución", "Envíos", "Última modificación", "Usos plataforma", "Aportes", "Comentarios"])
    for r in items:
        d = r.get("data") or {}
        dc = d.get("datos_colaboracion") or {}
        cierre = d.get("cierre") or {}
        writer.writerow([
            r.get("folio", ""),
            r.get("name", ""),
            r.get("user_email", ""),
            r.get("institution", ""),
            r.get("discipline", ""),
            r.get("attribution", ""),
            r.get("submissions", 1),
            r.get("updated_at", ""),
            "; ".join(dc.get("usos") or []),
            "; ".join(dc.get("aportes") or []),
            cierre.get("comentarios", ""),
        ])
    buf = io.BytesIO(out.getvalue().encode("utf-8-sig"))
    return StreamingResponse(
        buf,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="respuestas_salud_metabolica.csv"'},
    )
