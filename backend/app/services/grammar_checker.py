
import os
import re
import requests
from urllib.parse import urlsplit
from dotenv import load_dotenv

load_dotenv()

LANGUAGETOOL_URL = os.getenv(
    "LANGUAGETOOL_URL",
    "http://127.0.0.1:8081/v2/check",
)
LANGUAGETOOL_USERNAME = os.getenv("LANGUAGETOOL_USERNAME", "")
LANGUAGETOOL_API_KEY = os.getenv("LANGUAGETOOL_API_KEY", "")

CHUNK_SIZE = 5000
MAX_TEXT_LENGTH = 5000
REQUEST_TIMEOUT = 10

# Common technical terms and resume-specific names that LanguageTool
# may incorrectly flag as spelling mistakes.
IGNORED_TERMS = {
    "sarika",
    "singh",
    "parihar",
    "leetcode",
    "github",
    "git",
    "fastapi",
    "streamlit",
    "pandas",
    "numpy",
    "powerbi",
    "tableau",
    "python",
    "sql",
    "sih",
    "nilm",
    "ipsecguard",
    "ipsec",
    "cgpa",
    "sgpa",
    "api",
    "apis",
    "scikit-learn",
    "sklearn",
    "pytorch",
    "tensorflow",
}

def _check_chunk(text: str, language: str) -> list:
    """Send one chunk to LanguageTool and normalize its issues."""

    form_data = {"text": text, "language": language}
    if LANGUAGETOOL_USERNAME and LANGUAGETOOL_API_KEY:
        form_data.update({"username": LANGUAGETOOL_USERNAME, "apiKey": LANGUAGETOOL_API_KEY})

    response = requests.post(LANGUAGETOOL_URL, data=form_data, timeout=REQUEST_TIMEOUT)
    response.raise_for_status()

    payload = response.json()
    issues = []

    for match in payload.get("matches", []):
        offset = match.get("offset", 0)
        length = match.get("length", 0)
        original_text = text[offset:offset + length]

        # Ignore known names and technical terms when flagged as spelling.
        category = match.get("rule", {}).get(
            "category", {}
        ).get("name", "Other")

        if (
            category.lower() in {"possible typo", "typos"}
            and original_text.strip().lower() in IGNORED_TERMS
        ):
            continue

        issues.append({
            "message": match.get(
                "message", "Possible writing issue."
            ),
            "short_message": match.get("shortMessage", ""),
            "context": match.get("context", {}).get("text", ""),
            "offset": offset,
            "length": length,
            "original_text": original_text,
            "suggestions": [
                item.get("value", "")
                for item in match.get("replacements", [])[:5]
            ],
            "category": category,
        })

    return issues


def _local_fallback(text: str) -> dict:
    """Return a small set of deterministic checks when LanguageTool is offline."""
    rules = [
        (r"\b(could|should|would|might|must)\s+of\b", lambda m: f"{m.group(1)} have", "Use a verb phrase with ‘have’ here."),
        (r"\balot\b", lambda _m: "a lot", "‘A lot’ is written as two words."),
        (r"\b([A-Za-z]{2,})\s+\1\b", lambda m: m.group(1), "This word appears twice in a row."),
        (r"\bi\b", lambda _m: "I", "Capitalize the pronoun ‘I’.", True),
        (r"\ba\s+(analyst|engineer|employee|intern|opportunity|application|error|award)\b", lambda m: f"an {m.group(1)}", "Use ‘an’ before this vowel sound."),
        (r"\ban\s+(role|team|company|candidate|manager|project|skill|resume|data|job)\b", lambda m: f"a {m.group(1)}", "Use ‘a’ before this consonant sound."),
        (r"([!?.,])\1+", lambda m: m.group(1), "Repeated punctuation may be unnecessary."),
        (r"\s+([,.;:!?])", lambda m: m.group(1), "Remove the space before this punctuation."),
    ]
    issues = []
    occupied = []
    for rule in rules:
        pattern, replacement, message = rule[:3]
        flags = 0 if len(rule) > 3 and rule[3] else re.IGNORECASE
        for match in re.finditer(pattern, text, flags=flags):
            start, end = match.span()
            if any(start < used_end and end > used_start for used_start, used_end in occupied):
                continue
            original = match.group(0)
            issues.append({
                "message": message,
                "short_message": "Local writing check",
                "context": text[max(0, start - 35):min(len(text), end + 35)],
                "offset": start,
                "length": end - start,
                "original_text": original,
                "suggestions": [replacement(match)],
                "category": "Basic grammar",
            })
            occupied.append((start, end))

    issues.sort(key=lambda issue: issue["offset"])
    return {
        "status": "completed",
        "engine": "basic_local",
        "issue_count": len(issues),
        "issues": issues,
        "checked_characters": len(text),
        "truncated": False,
        "message": "LanguageTool is not running. Basic offline checks completed; install the local LanguageTool server for broader grammar and spelling coverage.",
    }


def _is_local_endpoint() -> bool:
    hostname = (urlsplit(LANGUAGETOOL_URL).hostname or "").lower()
    return hostname in {"localhost", "127.0.0.1", "::1"}


def check_grammar(text: str, language: str = "en-US") -> dict:
    """Check grammar and spelling using LanguageTool."""

    cleaned_text = re.sub(r"\s+", " ", (text or "")).strip()

    if not cleaned_text:
        return {
            "status": "completed",
            "issue_count": 0,
            "issues": [],
            "message": "No text was available to check.",
        }

    text_to_check = cleaned_text[:MAX_TEXT_LENGTH]
    all_issues = []

    try:
        start = 0

        while start < len(text_to_check):
            end = min(start + CHUNK_SIZE, len(text_to_check))

            # Prefer ending a chunk at a nearby space so words aren't split.
            if end < len(text_to_check):
                boundary = text_to_check.rfind(" ", start, end)
                if boundary > start:
                    end = boundary

            chunk = text_to_check[start:end]
            chunk_issues = _check_chunk(chunk, language)

            for issue in chunk_issues:
                issue["offset"] += start

            all_issues.extend(chunk_issues)
            start = end

        truncated = len(cleaned_text) > MAX_TEXT_LENGTH

        return {
            "status": "completed",
            "issue_count": len(all_issues),
            "issues": all_issues,
            "checked_characters": len(text_to_check),
            "truncated": truncated,
            "message": (
                "Only the first 5,000 characters were checked."
                if truncated
                else "Grammar and spelling check completed."
            ),
        }

    except requests.HTTPError as error:
        status_code = error.response.status_code if error.response is not None else None
        print(
            f"LanguageTool returned HTTP {status_code}: {type(error).__name__}"
        )
        if status_code in {401, 403}:
            message = "The configured LanguageTool Premium endpoint rejected the request. Add a valid username and API key to .env, or use the local LanguageTool server."
        elif status_code == 429:
            if _is_local_endpoint():
                return _local_fallback(text_to_check)
            message = "LanguageTool rate-limited the request. Wait a minute and try again."
        else:
            message = f"LanguageTool returned HTTP {status_code}. Check its URL and server log."
        return {"status": "unavailable", "issue_count": 0, "issues": [], "message": message}

    except requests.Timeout as error:
        print(f"LanguageTool request timed out: {type(error).__name__}")
        if _is_local_endpoint():
            return _local_fallback(text_to_check)
        return {
            "status": "unavailable",
            "issue_count": 0,
            "issues": [],
            "message": "LanguageTool did not respond within 10 seconds. Start the local grammar server or check your Premium API configuration.",
        }

    except requests.RequestException as error:
        print(f"LanguageTool request failed: {type(error).__name__}: {error}")
        if _is_local_endpoint():
            return _local_fallback(text_to_check)
        return {
            "status": "unavailable",
            "issue_count": 0,
            "issues": [],
            "message": "Could not connect to LanguageTool. Start the local grammar server or check your Premium API configuration.",
        }

    except (ValueError, TypeError, KeyError, AttributeError) as error:
        print(f"LanguageTool response error: {error}")
        return {
            "status": "unavailable",
            "issue_count": 0,
            "issues": [],
            "message": (
                "The grammar service returned an unexpected response."
            ),
        }
