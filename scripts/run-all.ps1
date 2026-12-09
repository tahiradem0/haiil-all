# Starts every Haiil application in its own console window.
#
# Usage: powershell -ExecutionPolicy Bypass -File scripts/run-all.ps1
#
# Ports:
#   4000  Backend API
#   4001  Admin proxy       4002  Public proxy
#   3001  General admin     3002  Nutrition admin    3003  Exercise admin
#   5000  Nutrition server  5001  Exercise server
#   3004  Marketplace       3005  Gym OS             3006  Mobile app (web)
#   8080  Landing page

$root = Split-Path -Parent $PSScriptRoot
$nodeDir = "C:\Users\ademt\AppData\Local\Programs\nodejs"

$apps = @(
    @{ Name = "Backend API";       Dir = "haiil-backend";                    Cmd = "npm.cmd run dev"; Url = "http://localhost:4000/health" },
    @{ Name = "Admin proxy";        Dir = "haiil-proxy";                      Cmd = "npm.cmd run dev"; Url = "http://localhost:4001" },
    @{ Name = "General admin";      Dir = "haiil-general-admin";              Cmd = "npm.cmd run dev"; Url = "http://localhost:3001" },
    @{ Name = "Nutrition API";      Dir = "haiil-nutrition-admin";            Cmd = "npm.cmd run server"; Url = "http://localhost:5000/api/health" },
    @{ Name = "Nutrition admin";    Dir = "haiil-nutrition-admin\client";     Cmd = "npm.cmd run dev"; Url = "http://localhost:3002" },
    @{ Name = "Exercise API";       Dir = "haiil-exercise-admin";             Cmd = "npm.cmd run server"; Url = "http://localhost:5001/api/health" },
    @{ Name = "Exercise admin";     Dir = "haiil-exercise-admin\client";      Cmd = "npm.cmd run dev"; Url = "http://localhost:3003" },
    @{ Name = "Marketplace";        Dir = "haiil-landing\marketplace-source"; Cmd = "npm.cmd run dev"; Url = "http://localhost:3004" },
    @{ Name = "Gym OS";             Dir = "haiil-landing\gym-os-source";      Cmd = "npm.cmd run dev"; Url = "http://localhost:3005" },
    @{ Name = "Mobile app (web)";   Dir = "haiil-user-app";                   Cmd = "npm.cmd run web"; Url = "http://localhost:3006" }
)

$missing = @()
foreach ($app in $apps) {
    $dir = Join-Path $root $app.Dir
    if (-not (Test-Path (Join-Path $dir "node_modules"))) {
        $missing += $app.Name
    }
}

if ($missing.Count -gt 0) {
    Write-Warning "These apps have no node_modules: $($missing -join ', ')"
    Write-Warning "Run scripts/install-all.ps1 first."
}

foreach ($app in $apps) {
    $dir = Join-Path $root $app.Dir
    if (-not (Test-Path (Join-Path $dir "node_modules"))) { continue }

    $inner = "cd /d `"$dir`" && set `"PATH=$nodeDir;%PATH%`" && title Haiil - $($app.Name) && $($app.Cmd)"
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", $inner
    Write-Host "Started $($app.Name)  ->  $($app.Url)"
}

# Landing page (static)
$landingDir = Join-Path $root "haiil-landing"
if (Test-Path (Join-Path $landingDir "index.html")) {
    $inner = "cd /d `"$root`" && set `"PATH=$nodeDir;%PATH%`" && title Haiil - Landing && node scripts/static-server.mjs haiil-landing 8080"
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", $inner
    Write-Host "Started Landing page     ->  http://localhost:8080"
}

Write-Host ""
Write-Host "Haiil ecosystem is starting. Give each window a few seconds to compile."
Write-Host "Open http://localhost:8080 for the landing page."
