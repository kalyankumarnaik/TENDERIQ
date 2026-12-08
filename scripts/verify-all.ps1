$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not $env:DATABASE_URL) {
  $env:DATABASE_URL = "postgresql://tenderiq:tenderiq_dev_password@localhost:5433/tenderiq?schema=public"
}

Write-Host "1/5 Validating Prisma schema..." -ForegroundColor Cyan
pnpm --filter "@tenderiq/database" validate

Write-Host "2/5 Running workspace typecheck..." -ForegroundColor Cyan
pnpm typecheck

Write-Host "3/5 Running package & integration tests..." -ForegroundColor Cyan
pnpm --filter "./packages/*" --filter "./integrations/*" test

Write-Host "4/5 Running NestJS API Jest tests..." -ForegroundColor Cyan
pnpm --filter "@tenderiq/api" test

Write-Host "5/5 Running FastAPI AI Pytest suite..." -ForegroundColor Cyan
.\apps\ai-service\.venv\Scripts\python.exe -m pytest apps/ai-service/tests -v

Write-Host "`nAll verification checks passed!" -ForegroundColor Green
