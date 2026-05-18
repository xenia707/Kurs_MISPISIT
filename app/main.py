"""
Точка входа ASGI — ``uvicorn app.main:app``.

Сборка приложения и регистрация сервисов: ``app.core.factory.create_app``.
"""

from app.core.factory import create_app

app = create_app()
