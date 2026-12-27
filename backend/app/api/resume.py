
import os
from io import BytesIO

import pdfplumber
from docx import Document
import requests
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from backend.app.services.resume_analyzer import analyze_resume, JOB_ROLES
from backend.app.services.grammar_checker import check_grammar as run_grammar_check

router = APIRouter(prefix="/resume", tags=["Resume Upload"])

MAX_FILE_SIZE = 5 * 1024 * 1024


def require_signed_in_user(authorization: str | None = Header(default=None)) -> dict:
    """Validate the caller's Supabase access token before processing a resume."""
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    public_key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY", "")
    if not supabase_url or not public_key:
        raise HTTPException(
            status_code=503,
            detail="Sign-in is not configured on the backend yet.",
        )
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in before analyzing a resume.")

    try:
        response = requests.get(
            f"{supabase_url}/auth/v1/user",
            headers={"apikey": public_key, "Authorization": authorization},
            timeout=6,
        )
    except requests.RequestException as error:
        raise HTTPException(status_code=503, detail="Could not verify your sign-in. Try again shortly.") from error
    if response.status_code == 401:
        raise HTTPException(status_code=401, detail="Your sign-in expired. Sign in again.")
    if not response.ok:
        raise HTTPException(status_code=503, detail="Sign-in verification is temporarily unavailable.")
    return response.json()


def _extract_resume_text(filename: str, content: bytes) -> str:
    if filename.endswith(".pdf"):
        with pdfplumber.open(BytesIO(content)) as pdf:
            return "\n".join(page.extract_text() or "" for page in pdf.pages)

    document = Document(BytesIO(content))
    parts = [paragraph.text for paragraph in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            parts.append(" ".join(cell.text for cell in row.cells))

    # Header/footer details often contain ATS-relevant contact information.
    for section in document.sections:
        parts.extend(paragraph.text for paragraph in section.header.paragraphs)
        parts.extend(paragraph.text for paragraph in section.footer.paragraphs)

    return "\n".join(part for part in parts if part.strip())


@router.post("/analyze")
async def upload_and_analyze_resume(
    file: UploadFile = File(...),
    job_role: str = Form(...),
    check_grammar: bool = Form(False),
    _user: dict = Depends(require_signed_in_user),
):
    if job_role not in JOB_ROLES:
        raise HTTPException(
            status_code=400,
            detail="Please select a supported job role.",
        )

    filename = (file.filename or "").lower()

    if not filename.endswith((".pdf", ".docx")):
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported.",
        )

    try:
        content = await file.read(MAX_FILE_SIZE + 1)
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size must not exceed 5 MB.",
            )
        if not content:
            raise HTTPException(status_code=400, detail="The uploaded file is empty.")
        resume_text = await run_in_threadpool(_extract_resume_text, filename, content)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail="Could not read this file. Please upload a valid PDF or DOCX.",
        ) from error
    finally:
        await file.close()

    if not resume_text.strip():
        raise HTTPException(
            status_code=400,
            detail="No readable text found. Scanned PDFs may need OCR.",
        )

    # The ATS keyword analysis stays local. Grammar checking is optional because
    # it sends resume text to LanguageTool when requested by the user.
    analysis = await run_in_threadpool(analyze_resume, resume_text, job_role)
    grammar = (
        await run_in_threadpool(run_grammar_check, resume_text)
        if check_grammar
        else {
            "status": "not_requested",
            "issue_count": 0,
            "issues": [],
            "message": "Grammar check was skipped. Resume text stays on this machine unless you opt in to the external check.",
        }
    )
    return {
        "filename": file.filename,
        "analysis": analysis,
        "grammar": grammar,
        "ai_detection": {
            "status": "disabled",
            "message": "AI detection is disabled because the configured sandbox returned simulated results.",
        },
    }
