"""
Диагностический сценарий «приложение видит Postgres».

Сюда попадает **та же** ``AsyncSession`` REQUEST-scope Dishka (`InfrastructureProvider.db_session`).
Вызов ``SELECT 1`` не требует мигранных таблиц приложения и проверяет сеть/пул/авторизацию роли.

Почему возвращается ``dict``, а не Pydantic: сервис остаётся без зависимости от DTO; гранулярность
ответа задаёт роутер ``HealthResponse.model_validate``.
"""
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


class HealthService:
    def __init__(self, *, session: AsyncSession) -> None:
        # Одна транзакция на запрос: ``session`` жива только в рамках обработки этого HTTP-запроса.
        self._session = session

    async def check(self) -> dict[str, str]:
        # Лёгкий «пинг» БД без обращения к конкретной таблице приложения.
        await self._session.execute(text("SELECT 1"))
        return {"status": "ok"}
