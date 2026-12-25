FROM node:22-bookworm-slim AS web
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV EXPO_PUBLIC_API_URL=/api CI=1
RUN npx expo export --platform web --max-workers 2

FROM python:3.11-slim-bookworm
WORKDIR /app/backend
ENV PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/download_models.py .
RUN python download_models.py
COPY backend/*.py ./
COPY --from=web /frontend/dist /app/frontend/dist
USER 10001
CMD ["sh", "-c", "exec uvicorn cloud:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
