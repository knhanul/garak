# 웹과 작업자 이미지를 한 파일에서 만든다. --target web | worker
ARG NODE_IMAGE=node:24-alpine
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# 서버 메모리가 넉넉하지 않아 빌드가 쓰는 힙을 묶는다.
RUN NODE_OPTIONS=--max-old-space-size=1024 NEXT_TELEMETRY_DISABLED=1 npm run build && npm prune --omit=dev --no-audit --no-fund

FROM ${NODE_IMAGE} AS web
WORKDIR /app
ENV NODE_ENV=production PORT=3100 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/public ./public
COPY --from=build /app/.next/static ./.next/static
RUN mkdir -p /cache /inbox .next/cache && chown node:node /cache /inbox .next/cache
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=1s CMD ["node","-e","fetch('http://127.0.0.1:3100/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node","server.js"]

FROM ${NODE_IMAGE} AS worker
RUN apk add --no-cache ffmpeg
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY lib ./lib
COPY worker ./worker
COPY config ./config
COPY db ./db
COPY deploy/docker/first-import.sh deploy/docker/portal-import.sh ./deploy/docker/
RUN mkdir -p /inbox && chown node:node /inbox
USER node
CMD ["node","worker/cli.ts","daemon"]
