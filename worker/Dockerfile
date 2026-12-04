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
    python3 \
    python3-venv \
    libglib2.0-0 \
  && rm -rf /var/lib/apt/lists/*

# PDF -> DOCX: pdf2docx menghasilkan paragraf/tabel asli. Venv terpisah dari apt.
RUN python3 -m venv /opt/pdf2docx \
  && /opt/pdf2docx/bin/pip install --no-cache-dir --upgrade pip \
  && /opt/pdf2docx/bin/pip install --no-cache-dir pdf2docx==0.5.13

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
