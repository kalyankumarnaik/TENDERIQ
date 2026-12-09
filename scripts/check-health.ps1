$endpoints = @(
  "http://localhost:8000/health",
  "http://localhost:4000/api/v1/health",
  "http://localhost:3000"
)

foreach ($url in $endpoints) {
  try {
    $res = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
    Write-Host "[OK] $url -> HTTP $($res.StatusCode)" -ForegroundColor Green
  } catch {
    Write-Host "[FAIL] $url -> $($_.Exception.Message)" -ForegroundColor Red
  }
}
