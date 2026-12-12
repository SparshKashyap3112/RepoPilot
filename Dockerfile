# Stage 1: Build React Frontend & TypeScript Backend
FROM node:22-slim AS node-builder

WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci

COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend ci

COPY backend ./backend
COPY frontend ./frontend

RUN npm --prefix backend run build
RUN npm --prefix frontend run build


# Stage 2: Production Runtime (Python 3.11 + Node.js 22 + RepoPilot Services)
FROM python:3.11-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    NODE_ENV=production \
    PORT=5000 \
    AI_SERVICE_URL=http://127.0.0.1:8000 \
    STORAGE_PATH=/app/backend/storage \
    AI_DATA_PATH=/app/ai-service/data \
    HF_HOME=/app/ai-service/data/.hf_cache

WORKDIR /app

# Install system dependencies + Node.js 22 runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-optimized Python AI dependencies
COPY ai-service/requirements.render.txt ./ai-service/requirements.render.txt
RUN pip install --upgrade pip && pip install -r ai-service/requirements.render.txt

# Install production Node.js dependencies for backend
COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev

# Copy built backend, built frontend SPA, and Python AI service
COPY --from=node-builder /app/backend/dist ./backend/dist
COPY --from=node-builder /app/frontend/dist ./frontend/dist
COPY ai-service ./ai-service
COPY start-render.sh ./start-render.sh

# Normalize line endings in case of Windows CRLF checkout and ensure executable
RUN sed -i 's/\r$//' /app/start-render.sh && chmod +x /app/start-render.sh

EXPOSE 5000

CMD ["/app/start-render.sh"]
