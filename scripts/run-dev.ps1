$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\nodejs;C:\Program Files\Docker\Docker\resources\bin;" + $env:PATH
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
}

Get-Content ".env" | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]*)\s*=\s*"?(.*?)"?\s*$') {
    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
  }
}

Write-Host "1/4 Checking Docker Desktop..." -ForegroundColor Cyan
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
  Write-Host "Docker Desktop is not running. Please open Docker Desktop and wait until it is ready, then re-run this script." -ForegroundColor Red
  exit 1
}

Write-Host "2/4 Starting PostgreSQL (pgvector) and Redis..." -ForegroundColor Cyan
docker compose up -d postgres redis
if ($LASTEXITCODE -ne 0) {
  Write-Host "Failed to start Docker containers. Check Docker output above." -ForegroundColor Red
  exit 1
}

Write-Host "Waiting for PostgreSQL to become ready..." -ForegroundColor Gray
for ($i = 0; $i -lt 30; $i++) {
  docker exec tenderiq-postgres pg_isready -U tenderiq -d tenderiq > $null 2>&1
  if ($LASTEXITCODE -eq 0) { break }
  Start-Sleep -Seconds 2
}

Write-Host "3/4 Applying Prisma schema & seeding demo data..." -ForegroundColor Cyan
pnpm db:generate
pnpm --filter "@tenderiq/database" exec prisma db push --schema=./prisma/schema.prisma
pnpm db:seed

Write-Host "4/4 Launching AI Service, API, Worker, and Web in separate windows..." -ForegroundColor Cyan
$root = (Get-Location).Path
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\apps\ai-service'; .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:api"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:worker"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; cd '$root'; pnpm dev:web"

Write-Host "`nTenderIQ is starting!" -ForegroundColor Green
Write-Host "Web App:      http://localhost:3000"
Write-Host "API Docs:     http://localhost:4000/api/docs"
Write-Host "AI Service:   http://localhost:8000/health"
Write-Host "Demo Login:   bidder@tenderiq.demo / TenderIQ@2026!"
