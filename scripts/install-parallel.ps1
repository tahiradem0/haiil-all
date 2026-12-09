# Installs the remaining apps in parallel. Each app gets its own npm process and
# log file, so one slow or flaky install does not block the others.
#
# Usage: powershell -ExecutionPolicy Bypass -File scripts/install-parallel.ps1

$root = Split-Path -Parent $PSScriptRoot
$nodeDir = "C:\Users\ademt\AppData\Local\Programs\nodejs"
$logDir = Join-Path $env:TEMP "haiil-install-logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$apps = @(
    @{ Path = "haiil-general-admin";            Marker = "node_modules\vite" },
    @{ Path = "haiil-nutrition-admin";          Marker = "node_modules\express" },
    @{ Path = "haiil-nutrition-admin\client";   Marker = "node_modules\vite" },
    @{ Path = "haiil-exercise-admin";           Marker = "node_modules\express" },
    @{ Path = "haiil-exercise-admin\client";    Marker = "node_modules\vite" },
    @{ Path = "haiil-landing\marketplace-source"; Marker = "node_modules\vite" },
    @{ Path = "haiil-landing\gym-os-source";    Marker = "node_modules\vite" },
    @{ Path = "haiil-user-app";                 Marker = "node_modules\expo" }
)

$jobs = @()
foreach ($app in $apps) {
    $dir = Join-Path $root $app.Path
    $marker = Join-Path $dir $app.Marker
    if (-not (Test-Path $dir)) { Write-Warning "Skipping missing $($app.Path)"; continue }
    if (Test-Path $marker) { Write-Host "[skip] $($app.Path) already installed"; continue }

    $safeName = ($app.Path -replace '[\\/:]', '_')
    $log = Join-Path $logDir "$safeName.log"
    $jobs += Start-Job -Name $app.Path -ScriptBlock {
        param($dir, $log, $nodeDir)
        $env:PATH = "$nodeDir;$env:PATH"
        $env:npm_config_maxsockets = "2"
        $env:npm_config_fetch_retries = "10"
        $env:npm_config_fetch_timeout = "600000"
        $env:npm_config_fetch_retry_maxtimeout = "120000"
        Set-Location $dir
        npm.cmd install --no-audit --no-fund --prefer-offline *>&1 | Out-File -FilePath $log -Encoding utf8
        exit $LASTEXITCODE
    } -ArgumentList $dir, $log, $nodeDir
    Write-Host "Queued install: $($app.Path)  (log: $log)"
}

if ($jobs.Count -eq 0) { Write-Host "Nothing to install."; exit 0 }

Wait-Job $jobs | Out-Null
$failed = @()
foreach ($job in $jobs) {
    $state = $job.State
    Receive-Job $job | Out-Null
    if ($state -ne "Completed") {
        $failed += $job.Name
        Write-Warning "FAILED: $($job.Name) ($state) - see $logDir"
    } else {
        Write-Host "OK: $($job.Name)"
    }
    Remove-Job $job -Force
}

if ($failed.Count -gt 0) {
    Write-Warning "Failed: $($failed -join ', ')"
    exit 1
}
Write-Host "All remaining dependencies installed."
