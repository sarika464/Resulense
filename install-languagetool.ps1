$ErrorActionPreference = 'Stop'

$installDirectory = Join-Path $PSScriptRoot 'tools\LanguageTool'
$archivePath = Join-Path $env:TEMP 'resulense-languagetool-snapshot.zip'
$downloadUrl = 'https://languagetool.org/download/snapshots/LanguageTool-latest-snapshot.zip'

$existingJar = Get-ChildItem -Path $installDirectory -Filter 'languagetool-server.jar' -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if ($null -ne $existingJar) {
    Write-Host "LanguageTool is already installed at $($existingJar.FullName)"
    exit 0
}

New-Item -ItemType Directory -Path $installDirectory -Force | Out-Null
try {
    Write-Host 'Downloading the official LanguageTool server snapshot...'
    Invoke-WebRequest -Uri $downloadUrl -OutFile $archivePath -TimeoutSec 120
    Expand-Archive -LiteralPath $archivePath -DestinationPath $installDirectory -Force

    $serverJar = Get-ChildItem -Path $installDirectory -Filter 'languagetool-server.jar' -File -Recurse | Select-Object -First 1
    if ($null -eq $serverJar) {
        throw 'The downloaded archive did not contain languagetool-server.jar.'
    }
    Write-Host "LanguageTool installed at $($serverJar.FullName)"
} finally {
    Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue
}
