FROM python:3.13-slim AS build

ENV UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/venv

WORKDIR /build
RUN pip install --no-cache-dir uv
COPY services/api/pyproject.toml services/api/uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

FROM python:3.13-slim AS runtime

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
RUN groupadd --system app && useradd --system --gid app --home-dir /home/app --create-home app \
    && mkdir -p /data /app/services/api /app/packages/shared \
    && chown -R app:app /data /app
COPY --from=build /opt/venv /opt/venv
COPY --chown=app:app services/api/app ./services/api/app
COPY --chown=app:app packages/shared ./packages/shared
WORKDIR /app/services/api

USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
