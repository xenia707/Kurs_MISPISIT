from sqlalchemy import Boolean, String, Text
from sqlalchemy.dialects.postgresql import ENUM as PGEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base
from app.models.enums import UserRole


class User(Base):
    """
    Пользователь WMS — заказы на поставку/отгрузку, вход в API (таблица ``users`` по автогенерации).

    ``id``, ``created_at``, ``updated_at`` приходят из ``Base``.
    """

    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(Text)
    role: Mapped[UserRole] = mapped_column(
        PGEnum(UserRole, name="user_role", create_type=True),
        default=UserRole.viewer,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
