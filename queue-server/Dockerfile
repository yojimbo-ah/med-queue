FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY common/package.json ./common/package.json
COPY backend/package.json ./backend/package.json
COPY queue-server/package.json ./queue-server/package.json
RUN npm ci --workspace=@dz-medqueue/queue-server --include-workspace-root=false

COPY tsconfig.base.json ./tsconfig.base.json
COPY common/tsconfig.json ./common/tsconfig.json
COPY common/src/ ./common/src/
COPY queue-server/tsconfig.json ./queue-server/tsconfig.json
COPY queue-server/src/ ./queue-server/src/
WORKDIR /app/queue-server
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY common/package.json ./common/package.json
COPY backend/package.json ./backend/package.json
COPY queue-server/package.json ./queue-server/package.json
RUN npm ci --workspace=@dz-medqueue/queue-server --omit=dev --include-workspace-root=false
COPY --from=build /app/common/dist ./common/dist
COPY --from=build /app/queue-server/dist ./queue-server/dist

CMD ["npm", "--prefix", "queue-server", "start"]
