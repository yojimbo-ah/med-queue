FROM node:22-alpine AS build
WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --prefix backend --workspaces=false

COPY tsconfig.base.json ./tsconfig.base.json
COPY backend/tsconfig.json ./backend/tsconfig.json
COPY backend/src/ ./backend/src/
WORKDIR /app/backend
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --prefix backend --omit=dev --workspaces=false
COPY --from=build /app/backend/dist ./backend/dist

CMD ["npm", "--prefix", "backend", "start"]
