"""
Аутентификация: минимальный контракт регистрации и ответ с токеном.

``TokenResponse`` соответствует схеме Bearer: клиент кладёт ``access_token`` в заголовок
``Authorization`` (см. ``HTTPBearer`` в ``app.api.deps``).
"""

from pydantic import BaseModel, EmailStr, Field


class TokenResponse(BaseModel):
    """Тело ответа ``/auth/login`` и ``/auth/register`` (последний сразу возвращает рабочую сессию)."""

    access_token: str = Field(description="JWT; класть в заголовок Bearer.")
    token_type: str = Field(default="bearer", description='Всегда "bearer" для совместимости с OAuth2-терминологией.')


class RegisterRequest(BaseModel):
    """Создание учётки с ролью по умолчанию ``viewer`` на стороне ``AuthService.register``."""

    username: str = Field(min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128, description="Отправляется только по HTTPS в production; в БД не хранится.")
