# Imagen de producción del catálogo (Next.js standalone + sharp).
#
# Se construye en GitHub Actions (.github/workflows/docker.yml) y la VM solo
# hace `docker compose pull`: `next build` necesita más de 1 GB de RAM y no
# conviene correrlo en la VM gratuita. También se puede construir a mano con
# `docker compose -f docker-compose.prod.yml build`.
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY scripts/copy-zxing-wasm.mjs ./scripts/copy-zxing-wasm.mjs
RUN pnpm install --frozen-lockfile

FROM base AS builder
# El seed (servicio "seed") dibuja portadas con texto vía sharp/librsvg: sin
# una tipografía instalada el texto sale como cuadros vacíos.
RUN apt-get update \
  && apt-get install -y --no-install-recommends fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
# migrador en un solo archivo (sin node_modules) para el servicio "migrate"
RUN pnpm migrate:bundle

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV UPLOAD_DIR=/app/data/uploads

RUN groupadd -r nodejs && useradd -r -g nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/dist/migrate.mjs ./migrate.mjs
COPY --from=builder /app/drizzle ./drizzle

RUN mkdir -p /app/data/uploads && chown -R nextjs:nodejs /app/data

USER nextjs
EXPOSE 3000

# La imagen no trae curl: el chequeo usa el fetch de Node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
