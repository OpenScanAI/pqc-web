FROM node:22-alpine

WORKDIR /app

COPY scanner/package.json scanner/package-lock.json* ./
RUN npm ci

COPY src/lib ./src/lib
COPY scanner/server.ts ./

ENV PORT=8788
EXPOSE 8788

CMD ["npx", "tsx", "server.ts"]
