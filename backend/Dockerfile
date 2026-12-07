FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY queue-server/package.json queue-server/package.json
RUN npm ci

COPY backend backend
RUN npm run build --workspace @dz-medqueue/backend

CMD ["npm", "run", "start", "--workspace", "@dz-medqueue/backend"]
