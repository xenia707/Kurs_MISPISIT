"""
Проверка живости приложения и соединения с БД (лёгкий ``SELECT 1`` внутри ``HealthService``).
"""

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Поле расширяем при появлении зависимостей (Redis, очередь, …)."""

    status: str = Field(examples=["ok"])
