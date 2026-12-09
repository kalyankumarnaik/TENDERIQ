FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm --filter "./packages/*" build
RUN pnpm --filter @tenderiq/web build

EXPOSE 3000
CMD ["pnpm", "--filter", "@tenderiq/web", "start"]
