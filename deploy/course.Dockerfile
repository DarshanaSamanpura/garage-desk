# syntax=docker/dockerfile:1.6
#
# The Garage Desk course server, for the training deployment (docker-compose.training.yml).
#
# Built from the repository root: the course server serves docs/manual, and when a learner
# creates a practice company or plays a simulated week it runs docs/manual/practice/*.py with
# the backend's Python, which import the backend's agent package and run its scripts. So the
# image holds the backend's dependencies and code beside the manual, in the repository's own
# layout (/app/backend, /app/docs/manual), where the course server finds them.

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

COPY --from=ghcr.io/astral-sh/uv:0.12 /uv /usr/local/bin/uv

WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-install-project

COPY backend/agent/ ./agent/
COPY backend/scripts/ ./scripts/
COPY docs/manual/ /app/docs/manual/

# Unprivileged; it writes only the course's progress (a volume) and the backend's logs.
RUN useradd --system --uid 10001 --home-dir /app app \
    && mkdir -p /app/docs/manual/course/server/data /app/backend/logs \
    && chown -R app:app /app/docs/manual/course/server/data /app/backend/logs
USER app

WORKDIR /app
EXPOSE 8091

# The addresses come from the compose file (they differ per deployment).
ENTRYPOINT ["/app/backend/.venv/bin/python", "/app/docs/manual/course/server/course_server.py", \
            "--host", "0.0.0.0", "--port", "8091", \
            "--practice-python", "/app/backend/.venv/bin/python"]
