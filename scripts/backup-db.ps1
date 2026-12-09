# TenderIQ Database Backup Script (PostgreSQL)
# Usage: ./scripts/backup-db.sh
param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$OutDir = "./backups"
)

if (-not $DatabaseUrl) {
  Write-Error "DATABASE_URL is not set."
  exit 1
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$outFile = Join-Path $OutDir "tenderiq-$timestamp.sql"
pg_dump $DatabaseUrl -F p -f $outFile
Write-Output "Backup written to $outFile"
