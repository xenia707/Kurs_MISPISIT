"""
Dev/bootstrap администратора из переменных окружения.

Сценарии:

1. Пользователь **уже есть** (например, зарегистрирован раньше): выставляется ``role=admin``.
   Если задан ``WMS_BOOTSTRAP_ADMIN_PASSWORD`` — пароль перезаписывается (удобно сбросить вход в dev).

2. Пользователя **нет**: при **непустом** ``WMS_BOOTSTRAP_ADMIN_PASSWORD`` создаётся строка ``users``
   с ролью ``admin`` и email из ``WMS_BOOTSTRAP_ADMIN_EMAIL`` или ``{username}@example.com``
   (домен из RFC 2606 — проходит ``EmailStr`` в DTO; ``*.local`` нельзя).

Пароль из ``.env`` **не** подставляется в ответы API; он только хэшируется как у обычной регистрации.

В продакшене переменные лучше не задавать.
"""

from sqlalchemy import select

from app.core.config import Settings
from app.core.security import hash_password
from app.models.enums import UserRole
from app.models.user import User
from app.storage.runtime import get_session_maker
from app.utils.logger import get_logger

logger = get_logger(__name__)


def _env_password(raw: str | None) -> str:
    """Убирает пробелы и внешние кавычки в значении из .env (частая причина рассинхрона с формой входа)."""
    if not raw:
        return ""
    t = raw.strip()
    if len(t) >= 2 and t[0] == t[-1] and t[0] in "\"'":
        t = t[1:-1].strip()
    return t


async def apply_bootstrap_admin(settings: Settings) -> None:
    name = (settings.wms_bootstrap_admin_username or "").strip()
    if not name:
        return
    pwd = _env_password(settings.wms_bootstrap_admin_password)
    email = (settings.wms_bootstrap_admin_email or "").strip() or f"{name}@example.com"

    sm = get_session_maker()
    async with sm() as session:
        res = await session.execute(select(User).where(User.username == name))
        user = res.scalar_one_or_none()

        if user is None:
            if not pwd:
                logger.warning(
                    "WMS_BOOTSTRAP_ADMIN_USERNAME=%r: пользователя нет в БД. "
                    "Задайте WMS_BOOTSTRAP_ADMIN_PASSWORD — тогда при старте будет создан admin.",
                    name,
                )
                return
            taken = await session.execute(select(User).where(User.email == email))
            if taken.scalar_one_or_none() is not None:
                logger.warning(
                    "bootstrap: email %r уже занят другой учёткой — создание %r пропущено",
                    email,
                    name,
                )
                return
            session.add(
                User(
                    username=name,
                    email=email,
                    hashed_password=hash_password(pwd),
                    role=UserRole.admin,
                    is_active=True,
                )
            )
            await session.commit()
            logger.info(
                "Создан bootstrap-admin username=%r email=%r (только dev)",
                name,
                email,
            )
            return

        changed = False
        # Ранний дефолт давал *.local — Pydantic EmailStr на /users/me отклоняет.
        if user.email.endswith("@wms-bootstrap.local"):
            user.email = f"{user.username}@example.com"
            changed = True
        if user.role != UserRole.admin:
            user.role = UserRole.admin
            changed = True
        if pwd:
            user.hashed_password = hash_password(pwd)
            changed = True
        if changed:
            await session.commit()
            logger.info(
                "Bootstrap-admin username=%r: роль admin%s",
                name,
                " и пароль из env" if pwd else "",
            )
