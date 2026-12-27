
import os

from urllib.parse import urlparse

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.app.services.resume_analyzer import analyze_resume, JOB_ROLES
from backend.app.api.resume import require_signed_in_user, router as resume_router

app = FastAPI(
    title="Resulense API",
    description="AI-Powered Resume Intelligence Platform",
    version="1.0.0",
)

# Allow the local React/Vite frontend to communicate with FastAPI.
local_origins = [
    "http://localhost:5175",
    "http://127.0.0.1:5175",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]
frontend_host = os.getenv("FRONTEND_HOST", "").strip()
configured_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
if frontend_host:
    parsed_host = urlparse(frontend_host if "://" in frontend_host else f"https://{frontend_host}")
    if parsed_host.scheme and parsed_host.netloc:
        configured_origins.append(f"{parsed_host.scheme}://{parsed_host.netloc}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(local_origins + configured_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(resume_router)


class ResumeAnalysisRequest(BaseModel):
    resume_text: str = Field(min_length=1)
    job_role: str


@app.get("/")
def home():
    return {
        "app": "Resulense",
        "status": "running",
        "message": "Resume analysis backend is ready",
    }


@app.get("/health")
def health():
    supabase_auth_enabled = bool(
        os.getenv("SUPABASE_URL")
        and (os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY"))
    )
    return {
        "app": "Resulense",
        "status": "healthy",
        "capabilities": {
            "offline_grammar_fallback": True,
            "supabase_auth": supabase_auth_enabled,
        },
    }


@app.get("/roles")
def get_roles():
    return {"available_roles": list(JOB_ROLES.keys())}


@app.post("/analyze")
def analyze(request: ResumeAnalysisRequest, _user: dict = Depends(require_signed_in_user)):
    if not request.resume_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Resume text cannot be empty.",
        )

    try:
        return analyze_resume(
            request.resume_text,
            request.job_role,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )
