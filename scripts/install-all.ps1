# Installs dependencies for every app in the monorepo, one at a time so a
# flaky connection does not corrupt multiple installs at once.
#
# Usage: powershell -ExecutionPolicy Bypass -File scripts/install-all.ps1

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$nodeDir = "C:\Users\ademt\AppData\Local\Programs\nodejs"
$env:PATH = "$nodeDir;$env:PATH"
$env:npm_config_maxsockets = "3"
$env:npm_config_fetch_retries = "10"
$env:npm_config_fetch_timeout = "600000"
$env:npm_config_fetch_retry_maxtimeout = "120000"

$apps = @(
    @{ Path = "haiil-backend"; Marker = "node_modules\@nestjs\core" },
    @{ Path = "haiil-proxy"; Marker = "node_modules\express" },
    @{ Path = "haiil-general-admin"; Marker = "node_modules\vite" },
    @{ Path = "haiil-nutrition-admin"; Marker = "node_modules\express" },
    @{ Path = "haiil-nutrition-admin\client"; Marker = "node_modules\vite" },
    @{ Path = "haiil-exercise-admin"; Marker = "node_modules\express" },
    @{ Path = "haiil-exercise-admin\client"; Marker = "node_modules\vite" },
    @{ Path = "haiil-landing\marketplace-source"; Marker = "node_modules\vite" },
    @{ Path = "haiil-landing\gym-os-source"; Marker = "node_modules\vite" },
    @{ Path = "haiil-user-app"; Marker = "node_modules\expo" }
)

$failed = @()

foreach ($app in $apps) {
    $dir = Join-Path $root $app.Path
    $marker = Join-Path $dir $app.Marker
    if (-not (Test-Path $dir)) {
        Write-Warning "Skipping missing directory: $($app.Path)"
        continue
    }
    if (Test-Path $marker) {
        Write-Host "[skip] $($app.Path) already installed"
        continue
    }

    Write-Host ""
    Write-Host "=== Installing $($app.Path) ==="
    Push-Location $dir
    npm.cmd install --no-audit --no-fund --prefer-offline
    $code = $LASTEXITCODE
    Pop-Location

    if ($code -ne 0) {
        Write-Warning "Install failed for $($app.Path) (exit $code)"
        $failed += $app.Path
    } else {
        Write-Host "=== Installed $($app.Path) ==="
    }
}

Write-Host ""
if ($failed.Count -gt 0) {
    Write-Warning "Failed installs: $($failed -join ', ')"
    exit 1
}
Write-Host "All dependencies installed."
