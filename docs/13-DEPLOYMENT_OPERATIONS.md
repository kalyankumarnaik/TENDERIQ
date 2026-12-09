# TenderIQ — Deployment, Backup & Recovery Guide

## 1. Environments
- **Development:** `docker compose up -d postgres redis minio` + local `pnpm dev:*` & `uvicorn`.
- **Staging / Production:** Full containerized stack via `docker compose up --build -d` (using `infrastructure/docker/{api,worker,web,ai-service}.Dockerfile`), or deploy `apps/web` to Vercel with `NEXT_PUBLIC_API_URL` pointing to the containerized `apps/api`.

## 2. Database Migrations & Seeding
```bash
pnpm db:generate
pnpm --filter @tenderiq/database migrate:deploy
# Only seed demo records in non-production environments:
pnpm db:seed
```

## 3. Backup & Recovery
- **Automated Backup (Windows PowerShell):**
  ```powershell
  $env:DATABASE_URL = "postgresql://tenderiq:...@localhost:5432/tenderiq"
  .\scripts\backup-db.ps1
  ```
- **Restore from SQL Backup:**
  ```bash
  psql "$DATABASE_URL" -f backups/tenderiq-YYYYMMDD-HHMMSS.sql
  ```
- **Object Storage:** Back up private S3/MinIO buckets with bucket versioning enabled. Never enable public-read ACLs on vault buckets.

## 4. Security Checklist Before Production Launch
1. Rotate `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FIELD_ENCRYPTION_KEY`, and `AI_SERVICE_SECRET`.
2. Enforce HTTPS/TLS at reverse proxy (Nginx/ALB/Cloudflare).
3. Configure live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
4. Set `STORAGE_DRIVER=s3` with private bucket IAM credentials.
5. Enable 2FA on all `PLATFORM_ADMIN` and `SUPER_ADMIN` accounts.
