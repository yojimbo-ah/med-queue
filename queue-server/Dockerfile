FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY queue-server/package.json queue-server/package.json
RUN npm ci

COPY queue-server queue-server
RUN npm run build --workspace @dz-medqueue/queue-server

CMD ["npm", "run", "start", "--workspace", "@dz-medqueue/queue-server"]
