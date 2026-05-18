FROM python:3.12-slim

WORKDIR /app
ENV PYTHONPATH=/app

RUN pip install --no-cache-dir poetry==1.8.5 \
    && poetry config virtualenvs.create false

COPY pyproject.toml poetry.lock* /app/

RUN poetry install --no-root --no-interaction --no-ansi || poetry install --no-root --no-interaction --no-ansi

COPY . /app/

EXPOSE 8000

# Схема БД должна совпасть с ORM до приёма запросов (иначе ответы типа relation "users" does not exist).
CMD ["sh", "-lc", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
