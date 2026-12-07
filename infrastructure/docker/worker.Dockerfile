FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* tsconfig.base.json ./
COPY packages ./packages
COPY integrations ./integrations
COPY database ./database
COPY apps/worker ./apps/worker

RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm --filter @tenderiq/database generate
RUN pnpm --filter "./packages/*" --filter "./integrations/*" --filter "@tenderiq/database" build
RUN pnpm --filter @tenderiq/worker build

CMD ["node", "apps/worker/dist/main.js"]
