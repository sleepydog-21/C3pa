import os
import uuid
from typing import Optional, Dict, Any
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.entities import User, Institution
from app.core.security import verify_password, create_access_token, decode_access_token

router = APIRouter(prefix="/auth", tags=["Autenticación y Sesiones"])
security_scheme = HTTPBearer(auto_error=False)
LNCC_WEB_URL = os.environ.get("LNCC_WEB_URL", "").rstrip("/")


class LoginRequest(BaseModel):
    email: str
    password: str


class UserProfileDTO(BaseModel):
    id: str
    email: str
    full_name: str
    academic_title: Optional[str] = None
    role: str
    avatar_url: Optional[str] = None
    institution_name: Optional[str] = "LNCC · C3-UNAM"
    username: Optional[str] = None
    person_slug: Optional[str] = None
    lncc_url: Optional[str] = None
    is_active: bool = True


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserProfileDTO


class SsoResponse(BaseModel):
    authenticated: bool
    access_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in_minutes: int = 1440
    user: Optional[UserProfileDTO] = None


def _profile_from_lncc(u: Dict[str, Any]) -> UserProfileDTO:
    return UserProfileDTO(
        id=str(u.get("id") or f"lncc-u-{u.get('django_user_id', '0')}"),
        email=u.get("email") or "",
        full_name=u.get("full_name") or u.get("username") or "Integrante LNCC",
        academic_title=u.get("academic_title") or "Integrante LNCC",
        role=u.get("role") or "RESEARCHER",
        avatar_url=u.get("avatar_url"),
        institution_name=u.get("institution_name") or "LNCC · C3-UNAM",
        username=u.get("username"),
        person_slug=u.get("person_slug") or None,
        lncc_url=u.get("lncc_url") or None,
        is_active=bool(u.get("is_active", True)),
    )


def _relay_set_cookies(upstream_response: httpx.Response, target_response: Response) -> None:
    try:
        cookies = upstream_response.headers.get_list("set-cookie")
    except Exception:
        cookies = []
    for cookie_val in cookies:
        target_response.headers.append("set-cookie", cookie_val)


# Cuentas rápidas de demostración institucional
DEMO_ACCOUNTS = {
    "admin@c3pa.org": {
        "id": "00000000-0000-0000-0000-000000000000",
        "email": "admin@c3pa.org",
        "password": "admin",
        "full_name": "Administrador",
        "academic_title": "Coordinación · Salud Metabólica",
        "role": "ADMIN",
        "avatar_url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
        "institution_name": "LNCC · C3-UNAM"
    },
    "elena.ramos@cinvestav.mx": {
        "id": "22222222-2222-2222-2222-222222222222",
        "email": "elena.ramos@cinvestav.mx",
        "password": "c3pa",
        "full_name": "Dra. Elena Ramos",
        "academic_title": "Investigadora en Salud Pública",
        "role": "RESEARCHER",
        "avatar_url": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80",
        "institution_name": "INSP · Salud Metabólica"
    },
    "carlos.mendez@unam.mx": {
        "id": "11111111-1111-1111-1111-111111111111",
        "email": "carlos.mendez@unam.mx",
        "password": "c3pa",
        "full_name": "Dr. Carlos Méndez",
        "academic_title": "Investigador en Sistemas Complejos",
        "role": "RESEARCHER",
        "avatar_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80",
        "institution_name": "C3-UNAM · LNCC"
    }
}


@router.post("/login", response_model=LoginResponse)
async def login(
    credentials: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Inicia sesión con cuenta LNCC (usuario o correo), cuentas de prueba o BD local."""
    raw_identifier = credentials.email.strip()
    email_clean = raw_identifier.lower()
    plain_password = credentials.password.strip()

    # 1. Autenticación principal contra las cuentas reales del sitio LNCC (Django auth_user)
    if LNCC_WEB_URL and raw_identifier and plain_password:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.post(
                    f"{LNCC_WEB_URL}/api/sm-bridge/login/",
                    json={"identifier": raw_identifier, "password": plain_password},
                    headers={"Host": "localhost"},
                )
            if r.status_code == 200:
                payload = r.json()
                if payload.get("authenticated") and payload.get("user"):
                    _relay_set_cookies(r, response)
                    profile = _profile_from_lncc(payload["user"])
                    token = create_access_token(
                        subject=profile.id,
                        user_data=profile.dict()
                    )
                    return LoginResponse(
                        access_token=token,
                        expires_in_minutes=1440,
                        user=profile
                    )
        except Exception as e:
            print(f"Aviso puente login LNCC: {e}")

    # 2. Comprobación de cuentas de demostración predefinidas
    if email_clean in DEMO_ACCOUNTS:
        demo_user = DEMO_ACCOUNTS[email_clean]
        # Permitir la contraseña especificada, "admin123", "c3pa2026" o la contraseña corta
        if plain_password in [demo_user["password"], "admin123", "c3pa2026", "secret", "admin", "c3pa"]:
            profile = UserProfileDTO(
                id=demo_user["id"],
                email=demo_user["email"],
                full_name=demo_user["full_name"],
                academic_title=demo_user.get("academic_title"),
                role=demo_user["role"],
                avatar_url=demo_user.get("avatar_url"),
                institution_name=demo_user.get("institution_name", "LNCC · C3-UNAM")
            )
            token = create_access_token(
                subject=profile.id,
                user_data=profile.dict()
            )
            return LoginResponse(
                access_token=token,
                expires_in_minutes=1440,
                user=profile
            )

    # 3. Búsqueda en base de datos PostgreSQL local
    try:
        stmt = select(User).where(User.email == email_clean)
        result = await db.execute(stmt)
        user = result.scalars().first()
        if user and verify_password(plain_password, user.hashed_password):
            inst_name = "LNCC · C3-UNAM"
            if user.institution_id:
                inst_stmt = select(Institution).where(Institution.id == user.institution_id)
                inst_res = await db.execute(inst_stmt)
                inst = inst_res.scalars().first()
                if inst:
                    inst_name = inst.name

            profile = UserProfileDTO(
                id=str(user.id),
                email=user.email,
                full_name=user.full_name,
                academic_title=user.academic_title,
                role=user.role,
                avatar_url=user.avatar_url,
                institution_name=inst_name,
                is_active=user.is_active
            )
            token = create_access_token(
                subject=profile.id,
                user_data=profile.dict()
            )
            return LoginResponse(
                access_token=token,
                expires_in_minutes=1440,
                user=profile
            )
    except Exception as e:
        print(f"Error consultando usuario en DB: {e}")

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciales inválidas. Revisa tu usuario o correo de LNCC y contraseña."
    )


@router.get("/sso", response_model=SsoResponse)
async def sso_from_lncc(request: Request):
    """Detecta si el navegador ya tiene una sesión activa en el sitio principal de LNCC."""
    cookie_header = request.headers.get("cookie")
    if not LNCC_WEB_URL or not cookie_header:
        return SsoResponse(authenticated=False)

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            r = await client.get(
                f"{LNCC_WEB_URL}/api/sm-bridge/me/",
                headers={"Host": "localhost", "Cookie": cookie_header},
            )
        if r.status_code == 200:
            payload = r.json()
            if payload.get("authenticated") and payload.get("user"):
                profile = _profile_from_lncc(payload["user"])
                token = create_access_token(
                    subject=profile.id,
                    user_data=profile.dict()
                )
                return SsoResponse(
                    authenticated=True,
                    access_token=token,
                    expires_in_minutes=1440,
                    user=profile
                )
    except Exception as e:
        print(f"Aviso SSO LNCC: {e}")

    return SsoResponse(authenticated=False)


@router.get("/me", response_model=UserProfileDTO)
async def get_current_user_profile(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme)
):
    """Obtiene los datos del usuario autenticado a partir del token JWT."""
    if not credentials:
        # Retorna el perfil Administrador como fallback para no romper compatibilidad previa
        return UserProfileDTO(
            id="00000000-0000-0000-0000-000000000000",
            email="admin@c3pa.org",
            full_name="Administrador",
            academic_title="Coordinador General del Consorcio",
            role="ADMIN",
            avatar_url="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
            institution_name="Consorcio Metabólico C3 / Coordinación"
        )

    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload or "user" not in payload:
        raise HTTPException(status_code=401, detail="Token JWT inválido o expirado.")

    user_info = payload["user"]
    return UserProfileDTO(**user_info)


get_current_user = get_current_user_profile

@router.post("/logout")
async def logout(request: Request, response: Response):
    """Cierra la sesión activa del usuario en Salud Metabólica y en LNCC."""
    cookie_header = request.headers.get("cookie")
    if LNCC_WEB_URL and cookie_header:
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                r = await client.post(
                    f"{LNCC_WEB_URL}/api/sm-bridge/logout/",
                    headers={"Host": "localhost", "Cookie": cookie_header},
                )
            _relay_set_cookies(r, response)
        except Exception as e:
            print(f"Aviso logout LNCC: {e}")
    return {"message": "Sesión cerrada correctamente."}
