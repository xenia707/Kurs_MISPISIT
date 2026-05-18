"""
Регистрация пользователя и выдача JWT access-token.

Не называем это «OAuth2-сервером»: используется лишь **совместимая с Swagger** форма ``/login`` (username/password),
а токен — подписанный JWT с полем ``sub`` = строковое представление первичного ключа пользователя.

Про пароли:
  - В БД сохраняется только **bcrypt-хэш**, неplaintext.
  - Сравнение при логине — ``verify_password`` (константное время со стороны passlib как реализации).

Выдаётся один access-token без refresh — для курсового упрощения; боевая модель добавила бы ротацию/RT.

Роль новой учётки (см. ``get_settings().wms_register_default_role``) задаёт **только** право мутаций,
а не «ручную статистику» — см. :mod:`app.domain.wms_governance`.
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dto.auth import RegisterRequest
from app.core.config import get_settings
from app.core.exceptions import NotFoundException
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.utils.logger import get_logger

logger = get_logger(__name__)


class AuthService:
    """Сценарии «создать учётку» и «выдать токен по известному username»."""

    def __init__(self, *, session: AsyncSession, users: UserRepository) -> None:
        self._session = session
        self._users = users

    async def register(self, payload: RegisterRequest) -> User:
        """
        Создаёт строку ``users`` с ролью из настроек ``wms_register_default_role`` (по умолчанию ``viewer``).

        Коллизии по ``username`` / ``email`` — ``ValueError`` с ключами строк, которые депсы мапят на 409.
        """
        if await self._users.find_by_field(self._session, "username", payload.username):
            raise ValueError("username_taken")
        if await self._users.find_by_field(self._session, "email", payload.email):
            raise ValueError("email_taken")
        role = get_settings().wms_register_default_role
        return await self._users.create(
            self._session,
            username=payload.username,
            email=payload.email,
            hashed_password=hash_password(payload.password),
            role=role,
        )

    async def login_by_username(self, *, username: str, password: str) -> str:
        """
        По паре учётных данных возвращает **строку** JWT.

        При неверном пароле или username — одна ошибка ``invalid_credentials`` (не раскрывать, какая именно часть не совпала).
        ``inactive`` — отключённая учётка.
        """
        username = username.strip()
        user = await self._users.find_by_field(self._session, "username", username)
        if user is None:
            logger.warning("Вход: неизвестный логин %r", username)
            raise ValueError("invalid_credentials")
        if not verify_password(password, user.hashed_password):
            logger.warning(
                "Вход: неверный пароль или битый bcrypt-хэш для username=%r id=%s "
                "(если строка в БД вставлялась вручную — задайте WMS_BOOTSTRAP_ADMIN_PASSWORD и перезапустите backend)",
                username,
                user.id,
            )
            raise ValueError("invalid_credentials")
        if not user.is_active:
            raise ValueError("inactive")
        return create_access_token(subject=str(user.id))

    async def get_user_by_token_subject(self, user_id: int) -> User:
        """Подготовка под зависимости с повторным чтением пользователя после извлечения ``sub`` из JWT."""
        obj = await self._users.get_by_id(self._session, user_id, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj
