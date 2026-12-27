
import json
import os
import urllib.error
import urllib.request
import uuid

from dotenv import load_dotenv

load_dotenv()

LOGIN_URL = "https://id.copyleaks.com/v3/account/login/api"
DETECT_URL = "https://api.copyleaks.com/v2/writer-detector"


def _post_json(url: str, payload: dict, token: str | None = None) -> dict:
    headers = {"Content-Type": "application/json"}

    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )

    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def detect_ai_text(text: str) -> dict:
    text = text.strip()

    if len(text) < 255:
        return {
            "status": "insufficient_text",
            "message": "At least 255 characters are required for AI detection.",
        }

    email = os.getenv("COPYLEAKS_EMAIL")
    api_key = os.getenv("COPYLEAKS_API_KEY")

    if not email or not api_key:
        return {
            "status": "not_configured",
            "message": "Copyleaks credentials are not configured.",
        }

    try:
        auth = _post_json(
            LOGIN_URL,
            {"email": email, "key": api_key},
        )

        token = auth.get("access_token")

        if not token:
            return {
                "status": "error",
                "message": "Copyleaks authentication did not return an access token.",
            }

        scan_id = f"resulense-{uuid.uuid4().hex[:24]}"

        result = _post_json(
            f"{DETECT_URL}/{scan_id}/check",
            {
                "text": text[:100000],
                "sandbox": True,
            },
            token=token,
        )

        return {
            "status": "success",
            "sandbox": True,
            "result": result,
            "message": "Sandbox response received. Results are simulated, not a real AI assessment.",
        }

    except urllib.error.HTTPError as error:
        return {
            "status": "error",
            "message": f"Copyleaks API returned HTTP {error.code}.",
        }

    except (urllib.error.URLError, TimeoutError):
        return {
            "status": "error",
            "message": "Could not connect to Copyleaks. Check your internet connection.",
        }

    except (ValueError, KeyError):
        return {
            "status": "error",
            "message": "Copyleaks returned an unexpected response.",
        }
