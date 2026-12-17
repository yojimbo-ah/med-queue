FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY common/package.json ./common/package.json
COPY backend/package.json ./backend/package.json
COPY queue-server/package.json ./queue-server/package.json
RUN npm ci --workspace=@dz-medqueue/backend --include-workspace-root=false

COPY tsconfig.base.json ./tsconfig.base.json
COPY common/tsconfig.json ./common/tsconfig.json
COPY common/src/ ./common/src/
COPY backend/tsconfig.json ./backend/tsconfig.json
COPY backend/src/ ./backend/src/
WORKDIR /app/backend
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY common/package.json ./common/package.json
COPY backend/package.json ./backend/package.json
COPY queue-server/package.json ./queue-server/package.json
RUN npm ci --workspace=@dz-medqueue/backend --omit=dev --include-workspace-root=false
COPY --from=build /app/common/dist ./common/dist
COPY --from=build /app/backend/dist ./backend/dist

CMD ["npm", "--prefix", "backend", "start"]
