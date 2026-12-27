$ErrorActionPreference = 'Stop'

$repoRoot = $PSScriptRoot
$pythonExe = Join-Path $repoRoot 'backend\.venv\Scripts\python.exe'
$backendLog = Join-Path $env:TEMP 'resulense-backend.stdout.log'
$backendErrorLog = Join-Path $env:TEMP 'resulense-backend.stderr.log'
$backendProcess = $null
$startedBackend = $false
$grammarProcess = $null
$startedGrammar = $false
$backendPort = 8001
$frontendPort = 5174
$grammarPort = 8081
$dotenvGrammarUrl = $null
$dotenvSupabaseUrl = $null
$dotenvSupabaseKey = $null
$dotenvPath = Join-Path $repoRoot '.env'
if (Test-Path -LiteralPath $dotenvPath) {
    $grammarSetting = Select-String -Path $dotenvPath -Pattern '^\s*LANGUAGETOOL_URL\s*=\s*(.*)\s*$' | Select-Object -First 1
    if ($null -ne $grammarSetting) {
        $dotenvGrammarUrl = $grammarSetting.Matches[0].Groups[1].Value.Trim().Trim('"').Trim("'")
    }
    $supabaseUrlSetting = Select-String -Path $dotenvPath -Pattern '^\s*SUPABASE_URL\s*=\s*(.*)\s*$' | Select-Object -First 1
    $supabaseKeySetting = Select-String -Path $dotenvPath -Pattern '^\s*SUPABASE_(PUBLISHABLE_KEY|ANON_KEY)\s*=\s*(.*)\s*$' | Select-Object -First 1
    if ($null -ne $supabaseUrlSetting) {
        $dotenvSupabaseUrl = $supabaseUrlSetting.Matches[0].Groups[1].Value.Trim().Trim('"').Trim("'")
    }
    if ($null -ne $supabaseKeySetting) {
        $dotenvSupabaseKey = $supabaseKeySetting.Matches[0].Groups[2].Value.Trim().Trim('"').Trim("'")
    }
}
$supabaseAuthConfigured = [bool](($env:SUPABASE_URL -and ($env:SUPABASE_PUBLISHABLE_KEY -or $env:SUPABASE_ANON_KEY)) -or ($dotenvSupabaseUrl -and $dotenvSupabaseKey))
$grammarUrl = if ($env:RESULENSE_LANGUAGETOOL_URL) { $env:RESULENSE_LANGUAGETOOL_URL } elseif ($dotenvGrammarUrl) { $dotenvGrammarUrl } else { "http://127.0.0.1:$grammarPort/v2/check" }
$env:LANGUAGETOOL_URL = $grammarUrl
$grammarBaseUrl = $grammarUrl -replace '/v2/check/?$', ''

if (-not (Test-Path -LiteralPath $pythonExe)) {
    throw "Backend Python was not found at $pythonExe. Create the backend virtual environment and install backend/requirements.txt first."
}

try {
    function Test-GrammarHealthy([string]$BaseUrl) {
        try {
            $languages = Invoke-RestMethod -Uri "$BaseUrl/v2/languages" -TimeoutSec 2
            return $null -ne $languages -and @($languages).Count -gt 0
        } catch {
            return $false
        }
    }

    function Get-BackendHealth([int]$Port) {
        try {
            return Invoke-RestMethod -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 2
        } catch {
            return $null
        }
    }

    function Test-CurrentBackend($Health) {
        $baseHealthy = ($null -ne $Health -and $Health.app -eq 'Resulense' -and $Health.status -eq 'healthy' -and $Health.capabilities.offline_grammar_fallback -eq $true)
        if (-not $baseHealthy) { return $false }
        if ($supabaseAuthConfigured) { return $Health.capabilities.supabase_auth -eq $true }
        return $true
    }

    $grammarUri = [Uri]$grammarUrl
    if ($grammarUri.IsLoopback -and $grammarUri.Port -eq $grammarPort -and -not (Test-GrammarHealthy $grammarBaseUrl)) {
        $grammarJar = Get-ChildItem -Path (Join-Path $repoRoot 'tools\LanguageTool') -Filter 'languagetool-server.jar' -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $grammarJar) {
            $grammarLog = Join-Path $env:TEMP 'resulense-languagetool.stdout.log'
            $grammarErrorLog = Join-Path $env:TEMP 'resulense-languagetool.stderr.log'
            $grammarProcess = Start-Process `
                -FilePath 'java' `
                -ArgumentList @('-cp', "`"$($grammarJar.FullName)`"", 'org.languagetool.server.HTTPServer', '--port', "$grammarPort") `
                -WorkingDirectory $grammarJar.DirectoryName `
                -WindowStyle Hidden `
                -PassThru `
                -RedirectStandardOutput $grammarLog `
                -RedirectStandardError $grammarErrorLog
            $startedGrammar = $true
            $grammarDeadline = (Get-Date).AddSeconds(45)
            do {
                Start-Sleep -Milliseconds 750
                $grammarReady = Test-GrammarHealthy $grammarBaseUrl
                $grammarProcess.Refresh()
            } while (-not $grammarReady -and -not $grammarProcess.HasExited -and (Get-Date) -lt $grammarDeadline)
            if (-not $grammarReady) {
                Write-Warning 'Local LanguageTool did not start. Grammar checking will be unavailable; see the LanguageTool logs in the temporary folder.'
            } else {
                Write-Host "Local LanguageTool is ready at $grammarBaseUrl"
            }
        } else {
            Write-Warning 'Local LanguageTool is not installed; basic offline grammar checks will still work. Run .\install-languagetool.ps1 for broader coverage.'
        }
    }

    $health = Get-BackendHealth $backendPort

    if (-not (Test-CurrentBackend $health)) {
        # Try a short range of local ports. Some Windows environments prevent
        # port-owner queries, so a real bind attempt is the reliable check.
        for ($attempt = 0; $attempt -lt 20 -and -not (Test-CurrentBackend $health); $attempt++) {
            $backendPort = 8001 + $attempt
            $backendProcess = Start-Process `
                -FilePath $pythonExe `
                -ArgumentList @('-m', 'uvicorn', 'backend.app.main:app', '--host', '127.0.0.1', '--port', "$backendPort") `
                -WorkingDirectory $repoRoot `
                -WindowStyle Hidden `
                -PassThru `
                -RedirectStandardOutput $backendLog `
                -RedirectStandardError $backendErrorLog
            $startedBackend = $true

            $deadline = (Get-Date).AddSeconds(15)
            do {
                Start-Sleep -Milliseconds 500
                $health = Get-BackendHealth $backendPort
                $backendProcess.Refresh()
            } while (-not (Test-CurrentBackend $health) -and -not $backendProcess.HasExited -and (Get-Date) -lt $deadline)

            if ($health.status -ne 'healthy') {
                $backendProcess.Refresh()
                if (-not $backendProcess.HasExited) {
                    Stop-Process -Id $backendProcess.Id -Force
                }
                $details = if (Test-Path -LiteralPath $backendErrorLog) {
                    (Get-Content -LiteralPath $backendErrorLog -Tail 20) -join [Environment]::NewLine
                } else {
                    'No backend log was produced.'
                }
                if ($details -notmatch '10048|address already in use|Only one usage of each socket address') {
                    throw "FastAPI did not become healthy on port $backendPort. $details"
                }
                $health = $null
            }
            if (Test-CurrentBackend $health) { break }
        }

        if (-not (Test-CurrentBackend $health)) {
            throw 'FastAPI could not start on ports 8001–8020. Close an old Resulense backend or review the backend error log.'
        }
    }

    $env:RESULENSE_BACKEND_URL = "http://127.0.0.1:$backendPort"
    $env:RESULENSE_FRONTEND_PORT = "$frontendPort"
    Write-Host "FastAPI is healthy at $env:RESULENSE_BACKEND_URL"
    Write-Host "Starting the frontend at port $frontendPort (Vite will choose the next free port if needed)."
    Push-Location (Join-Path $repoRoot 'frontend')
    try {
        npm run dev
        if ($LASTEXITCODE -ne 0) {
            throw 'Vite exited with an error.'
        }
    } finally {
        Pop-Location
    }
} finally {
    if ($startedGrammar -and $null -ne $grammarProcess) {
        $grammarProcess.Refresh()
        if (-not $grammarProcess.HasExited) {
            Stop-Process -Id $grammarProcess.Id -Force
        }
    }
    if ($startedBackend -and $null -ne $backendProcess) {
        $backendProcess.Refresh()
        if (-not $backendProcess.HasExited) {
            Stop-Process -Id $backendProcess.Id -Force
        }
    }
}
