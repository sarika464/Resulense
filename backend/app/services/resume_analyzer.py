import re
from typing import Dict, List

JOB_ROLES = {
    "Data Analyst": [
        "python",
        "sql",
        "excel",
        "power bi",
        "tableau",
        "statistics",
        "data visualization",
        "pandas",
        "numpy",
    ],
    "Data Scientist": [
        "python",
        "sql",
        "machine learning",
        "statistics",
        "pandas",
        "numpy",
        "scikit-learn",
        "data visualization",
    ],
    "Python Developer": [
        "python",
        "fastapi",
        "django",
        "flask",
        "rest api",
        "sql",
        "git",
        "testing",
    ],
    "Machine Learning Engineer": [
        "python",
        "machine learning",
        "deep learning",
        "pytorch",
        "tensorflow",
        "scikit-learn",
        "sql",
        "model deployment",
    ],
}
# Equivalent spellings and common abbreviations. Keep canonical skill names
# in JOB_ROLES so the API response remains consistent for the frontend.
SKILL_ALIASES = {
    "python": ["python"],
    "sql": ["sql", "structured query language"],
    "excel": ["excel", "microsoft excel", "ms excel"],
    "power bi": ["power bi", "powerbi", "microsoft power bi"],
    "tableau": ["tableau"],
    "statistics": ["statistics", "statistical analysis"],
    "data visualization": ["data visualization", "data visualisation"],
    "pandas": ["pandas"],
    "numpy": ["numpy"],
    "machine learning": ["machine learning", "ml"],
    "scikit-learn": ["scikit-learn", "scikit learn", "sklearn"],
    "fastapi": ["fastapi", "fast api"],
    "django": ["django"],
    "flask": ["flask"],
    "rest api": ["rest api", "restful api", "rest apis", "restful apis"],
    "git": ["git", "git version control"],
    "testing": ["testing", "unit testing", "software testing"],
    "deep learning": ["deep learning", "dl"],
    "pytorch": ["pytorch", "py torch"],
    "tensorflow": ["tensorflow", "tensor flow"],
    "model deployment": [
        "model deployment",
        "deploying models",
        "deployed models",
        "model serving",
    ],
}


def _normalize_text(text: str) -> str:
    """Normalize whitespace and case for consistent keyword matching."""
    return re.sub(r"\s+", " ", text).strip().lower()


def _contains_term(text: str, term: str) -> bool:
    """
    Match a term as a whole phrase, rather than as part of another word.
    The boundaries allow common punctuation around terms such as C++, .NET,
    and hyphenated technology names.
    """
    escaped_term = re.escape(term.lower())
    pattern = rf"(?<![a-z0-9]){escaped_term}(?![a-z0-9])"
    return re.search(pattern, text, flags=re.IGNORECASE) is not None


def _skill_is_present(normalized_text: str, skill: str) -> bool:
    aliases = SKILL_ALIASES.get(skill, [skill])
    return any(_contains_term(normalized_text, alias) for alias in aliases)


SECTION_HEADINGS = {
    "Professional summary": ("summary", "professional summary", "profile", "objective"),
    "Work experience": ("experience", "work experience", "professional experience", "employment history"),
    "Education": ("education", "academic background", "qualifications"),
    "Skills": ("skills", "technical skills", "core competencies", "skills and tools"),
    "Projects": ("projects", "personal projects", "selected projects"),
    "Certifications": ("certifications", "certificates", "licenses and certifications"),
}


def _content_checks(resume_text: str) -> list:
    lines = [re.sub(r"[^a-z0-9 ]", "", line.lower()).strip() for line in resume_text.splitlines()]
    checks = []

    if re.search(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", resume_text, re.IGNORECASE):
        checks.append({"label": "Email address", "passed": True, "detail": "An email address was found."})
    else:
        checks.append({"label": "Email address", "passed": False, "detail": "Add a clearly labeled email address if appropriate."})

    if re.search(r"(?<!\w)\+?\d[\d ().-]{7,}\d(?!\w)", resume_text):
        checks.append({"label": "Phone number", "passed": True, "detail": "A phone number was found."})
    else:
        checks.append({"label": "Phone number", "passed": False, "detail": "Consider adding a reachable phone number."})

    for label, headings in SECTION_HEADINGS.items():
        found = any(line in headings for line in lines)
        checks.append({
            "label": label,
            "passed": found,
            "detail": "Section heading found." if found else f"Consider adding a clear {label.lower()} section if relevant.",
        })

    impact_language = r"\b(increased|decreased|reduced|improved|saved|grew|delivered|generated|cut|raised)\b"
    measurable_result = re.search(r"\b\d+(?:\.\d+)?\s*(?:%|percent|k\+?|m\+?|million|thousand|hours?|days?|users?|customers?)\b", resume_text, re.IGNORECASE)
    quantified = bool(measurable_result and re.search(impact_language, resume_text, re.IGNORECASE))
    checks.append({
        "label": "Measurable impact",
        "passed": quantified,
        "detail": "A result with a number and impact verb was found." if quantified else "Where accurate, describe outcomes with a number and an action (for example, time saved or errors reduced).",
    })
    return checks


def analyze_resume(resume_text: str, job_role: str) -> dict:
    if job_role not in JOB_ROLES:
        raise ValueError("Unsupported job role.")

    source_text = resume_text or ""
    text = re.sub(r"\s+", " ", source_text).strip()
    normalized_text = _normalize_text(text)
    required_skills = JOB_ROLES[job_role]

    matched_skills: List[str] = []
    missing_skills: List[str] = []

    for skill in required_skills:
        if _skill_is_present(normalized_text, skill):
            matched_skills.append(skill)
        else:
            missing_skills.append(skill)

    # Coverage of the configured role keyword list, rounded to a whole percent.
    score = round((len(matched_skills) / len(required_skills)) * 100) if required_skills else 0

    return {
        "job_role": job_role,
        "match_score": score,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "word_count": len(text.split()),
        "character_count": len(text),
        "content_checks": _content_checks(source_text),
    }
