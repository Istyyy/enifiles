# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    ghostscript \
    qpdf \
    poppler-utils \
    fonts-liberation \
    fonts-noto-core \
    fonts-crosextra-carlito \
    fonts-crosextra-caladea \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

ENV NODE_ENV=production
ENV WORKER_PORT=4000
EXPOSE 4000

CMD ["npm", "start"]
