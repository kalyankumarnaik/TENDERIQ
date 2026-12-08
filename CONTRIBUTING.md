# Contributing to TenderIQ

1. Branch from `main` using conventional branch prefixes (`feat/...`, `fix/...`, `test/...`, `docs/...`, `chore/...`).
2. Keep commits focused and descriptive (`feat(api): ...`, `test(web): ...`).
3. Never commit `.env`, real API keys, DSC private keys, or customer documents.
4. Run `.\scripts\verify-all.ps1` before opening a Pull Request to confirm Prisma validation, TypeScript checks, package tests, Jest, and Pytest all pass.
