# Backend image: FastAPI + spaCy fr_core_news_md.
# Build from the backend folder:  docker build -t project3-backend backend
# Run:  docker run -p 8000:8000 -v project3-data:/app/data project3-backend

# --- Stage 1: install dependencies with uv into /app/.venv ---
FROM python:3.14-slim AS builder
COPY --from=ghcr.io/astral-sh/uv:0.12.18 /uv /bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=0

WORKDIR /app
COPY pyproject.toml uv.lock .python-version ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project

# --- Stage 2: runtime, only Python + the venv + the code (no uv, no cache) ---
FROM python:3.14-slim

RUN useradd --create-home --uid 1000 app
WORKDIR /app

COPY --from=builder --chown=app:app /app/.venv /app/.venv
COPY --chown=app:app app ./app
COPY --chown=app:app grammar ./grammar
RUN mkdir -p data && chown app:app data

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    ENVIRONMENT=production \
    DEBUG=false \
    DATABASE_URL=sqlite:////app/data/language_tool.db

USER app
# SQLite database, uploads and dictionary / NLP caches.
VOLUME ["/app/data"]
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health')" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
