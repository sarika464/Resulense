# Resulense

Resulense is a local resume analysis app with a React/Vite frontend and FastAPI backend.

## Requirements

- Node.js 20.19+ or 22.12+
- Python 3.11+

## Run locally

From a PowerShell terminal at the repository root, start both services with:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\start-resulense.ps1
```

The script starts FastAPI, waits for its health endpoint, then starts Vite. It uses a free backend port in the 8001–8020 range and sets the frontend proxy to that port. Vite starts at port 5174 and moves to the next free port if needed. Open the exact `Local` URL printed by Vite. Keep this terminal open while using the app.

For the first setup, create the environment and install dependencies:

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
cd frontend
npm ci
```

The frontend `/api` proxy forwards to the FastAPI server started by the launcher. The analyzer retries its health check every five seconds and disables uploads while the backend is offline. The Vite `Local` URL printed in the terminal should display “Backend connected” before upload is enabled.

## Sign-in setup

Resume analysis requires a Supabase Auth session. The frontend supports email/password, Google, and GitHub sign-in. Resume files are not saved to user accounts; the backend verifies the access token with Supabase before processing an upload.

1. Create a Supabase project.
2. In **Authentication → URL Configuration**, add `http://127.0.0.1:5174/auth/callback` and `http://127.0.0.1:5175/auth/callback` to the redirect allow list. If Vite prints a different port, add that callback URL too.
3. In **Authentication → Providers**, enable Google and GitHub and enter the OAuth client credentials from those providers. The Supabase callback to register in each provider is `https://bcfujtwdwwmglhevdlgc.supabase.co/auth/v1/callback`. Email sign-in is enabled already.
4. Copy `frontend/.env.example` to `frontend/.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the Supabase project URL and publishable key.
5. Add the same project URL and publishable key to the root `.env` as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
6. Restart `start-resulense.ps1`, open the printed frontend URL, and test sign-up/sign-in before uploading a resume.

The Supabase publishable key is intended for browser use. Never put a Supabase secret/service-role key in the frontend or commit OAuth client secrets. After configuring each OAuth provider, change its matching `VITE_SUPABASE_GOOGLE_ENABLED` or `VITE_SUPABASE_GITHUB_ENABLED` flag to `true` in `frontend/.env.local`, then restart the app. Before using a custom domain, add its `/auth/callback` URL to Supabase's redirect allow list and set the production Site URL.

## Local grammar checker

The grammar option uses a local LanguageTool server by default, so resume text does not need to leave this computer. Basic offline checks run when the server is missing. Java 17 is already present on this machine. Install the LanguageTool server package for broader coverage:

```powershell
Set-Location D:\Resulense
.\install-languagetool.ps1
```

The launcher starts and stops the local grammar service with the app. In the analyzer, opt in with **Optional grammar check**. If you use a LanguageTool Premium API instead, set `LANGUAGETOOL_URL`, `LANGUAGETOOL_USERNAME`, and `LANGUAGETOOL_API_KEY` in `.env`; do not put keys in source control. The public free API is not used because LanguageTool prohibits automated requests to it.

To point the frontend proxy at a backend on another local address, set `RESULENSE_BACKEND_URL` before starting Vite (for example, `$env:RESULENSE_BACKEND_URL = 'http://127.0.0.1:8001'`).

## Checks

```powershell
cd frontend
npm run lint
npm run build
cd ..
backend/.venv/Scripts/python.exe -m compileall backend/app
```

For FastAPI/Starlette `TestClient` checks, install the development dependency set instead:

```powershell
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements-dev.txt
```

ATS extraction and keyword analysis stay on the local machine. Grammar review is opt-in; it uses the local LanguageTool service unless configured otherwise. Copyleaks sandbox detection is disabled because it returned simulated results.

## Deploy a public preview

The included `render.yaml` defines a Render Blueprint with a static frontend and a FastAPI service. The free backend may sleep after 15 minutes without requests and can take about a minute to wake. Free instances are intended for previews and hobby projects, not production.

1. Push this repository to GitHub.
2. In Render, create a new Blueprint and select this GitHub repository. Keep the two services on the Free plan for a preview.
3. When Render requests environment values, set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the API service and `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` on the web service. Use the project URL and publishable key from Supabase. Never use a secret or service-role key in the frontend.
4. Wait for both services to deploy. The Blueprint connects the site to the API and configures API CORS for the site hostname.
5. In Supabase **Authentication → URL Configuration**, set the production Site URL to the Render web URL and add its `/auth/callback` URL to the redirect allow list. Keep local callback URLs too if you still use local development.
6. Open the public site, create or sign into an account, and test a resume review. Confirm that `/health` on the API returns a healthy status.

Google and GitHub sign-in require their provider credentials configured in Supabase. Email sign-in can be used without enabling those OAuth providers. The public preview uses the same Supabase account service as local development.
