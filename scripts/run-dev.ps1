param(
  [switch]$Watch
)

$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\nodejs;C:\Program Files\Docker\Docker\resources\bin;" + $env:PATH
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
}

Get-Content ".env" | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]*)\s*=\s*"?(.*?)"?\s*$') {
    $k = $matches[1].Trim()
    $v = $matches[2].Trim()
    if ($k -ne 'NODE_ENV') {
      [Environment]::SetEnvironmentVariable($k, $v, "Process")
    }
  }
}

Write-Host "1/5 Cleaning up any stale listeners on ports 3000, 4000, 8000..." -ForegroundColor Cyan
foreach ($port in @(3000, 4000, 8000)) {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique |
    ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
}

Write-Host "2/5 Checking Docker Desktop & starting PostgreSQL (pgvector) + Redis..." -ForegroundColor Cyan
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "Docker Desktop is not running. Please open Docker Desktop and wait until it is ready, then re-run this script." -ForegroundColor Red
  exit 1
}
docker compose up -d postgres redis
if ($LASTEXITCODE -ne 0) {
  Write-Host "Failed to start Docker containers." -ForegroundColor Red
  exit 1
}

Write-Host "Waiting for PostgreSQL to become ready..." -ForegroundColor Gray
for ($i = 0; $i -lt 30; $i++) {
  docker exec tenderiq-postgres pg_isready -U tenderiq -d tenderiq *> $null
  if ($LASTEXITCODE -eq 0) { break }
  Start-Sleep -Seconds 2
}

Write-Host "3/5 Syncing Prisma schema & seeding demo data..." -ForegroundColor Cyan
pnpm db:generate
pnpm --filter "@tenderiq/database" exec prisma db push --schema=./prisma/schema.prisma
pnpm db:seed

$root = (Get-Location).Path
if ($Watch) {
  Write-Host "4/5 Starting in Watch/Dev mode (Turbopack)..." -ForegroundColor Cyan
  $apiCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:api"
  $workerCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:worker"
  $webCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:web"
} else {
  Write-Host "4/5 Building production bundles for fast local execution..." -ForegroundColor Cyan
  pnpm --filter "./packages/*" --filter "./integrations/*" --filter "@tenderiq/database" build
  pnpm --filter "@tenderiq/api" build
  pnpm --filter "@tenderiq/worker" build
  $env:NODE_ENV = "production"
  if (Test-Path "apps\web\.next") { Remove-Item -Recurse -Force "apps\web\.next" }
  pnpm --filter "@tenderiq/web" build
  $env:NODE_ENV = "development"
  $apiCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; `$env:NODE_ENV='development'; cd '$root'; pnpm --filter '@tenderiq/api' start"
  $workerCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; `$env:NODE_ENV='development'; cd '$root'; pnpm --filter '@tenderiq/worker' start"
  $webCmd = "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; `$env:NODE_ENV='production'; cd '$root'; pnpm --filter '@tenderiq/web' start"
}

Write-Host "5/5 Launching AI Service, API, Worker, and Web..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\apps\ai-service'; .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $apiCmd
Start-Process powershell -ArgumentList "-NoExit", "-Command", $workerCmd
Start-Process powershell -ArgumentList "-NoExit", "-Command", $webCmd

Write-Host "`nTenderIQ is starting in fast mode!" -ForegroundColor Green
Write-Host "Web App:      http://localhost:3000"
Write-Host "API Docs:     http://localhost:4000/api/docs"
Write-Host "AI Service:   http://localhost:8000/health"
Write-Host "Demo Login:   bidder@tenderiq.demo / TenderIQ@2026!"
