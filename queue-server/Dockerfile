FROM node:22-alpine AS build
WORKDIR /app

COPY queue-server/package.json queue-server/package-lock.json ./queue-server/
RUN npm ci --prefix queue-server --workspaces=false

COPY tsconfig.base.json ./tsconfig.base.json
COPY queue-server/tsconfig.json ./queue-server/tsconfig.json
COPY queue-server/src/ ./queue-server/src/
WORKDIR /app/queue-server
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY queue-server/package.json queue-server/package-lock.json ./queue-server/
RUN npm ci --prefix queue-server --omit=dev --workspaces=false
COPY --from=build /app/queue-server/dist ./queue-server/dist

CMD ["npm", "--prefix", "queue-server", "start"]
