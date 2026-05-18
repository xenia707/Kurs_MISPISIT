"""
Корневой базовый класс ORM (SQLAlchemy 2). Все доменные таблицы наследуются от него.

Путь импорта: ``from app.core.orm_base import Base`` — в каталоге ``app/models``
лежат **только** классы сущностей без повторного определения ``Base``.
"""
import re
from datetime import datetime

from sqlalchemy import DateTime, Integer, func
from sqlalchemy.orm import DeclarativeBase, Mapped, declared_attr, mapped_column


class Base(DeclarativeBase):
    """
    Корневой базовый класс для всех ORM-моделей проекта.

    Все таблицы БД описываются через наследование от этого класса.

    Задачи:
      1. Автоматически генерирует имя таблицы из имени класса (snake_case + plural).
      2. Добавляет стандартный первичный ключ ``id`` (целое, SERIAL в PostgreSQL).
      3. Добавляет ``created_at`` и ``updated_at`` — не нужно дублировать в каждой модели.

    Пример: класс ``BroadcastLog`` автоматически получит таблицу ``broadcast_logs`` и поля
    ``id``, ``created_at``, ``updated_at``, если не переопределить ``__tablename__``.
    """

    __abstract__ = True

    @declared_attr.directive
    def __tablename__(cls) -> str:
        """
        Имя таблицы из имени класса.

        1. CamelCase → snake_case: ``BroadcastLog`` → ``broadcast_log``
        2. Множественное число:
           - на ``analysis`` → ``analyses``;
           - на ``y`` → ``ies`` (``Category`` → ``categories``);
           - иначе ``+ s`` → ``broadcast_log`` → ``broadcast_logs``

        Если автоимя не совпадает со схемой БД (например ``Stock`` → ``stocks``, а нужно ``stock``),
        в модели задают ``__tablename__ = \"...\"`` явно — он имеет приоритет.
        """
        table_name = re.sub(r"(?<!^)(?=[A-Z])", "_", cls.__name__).lower()

        if table_name.endswith("analysis"):
            return f"{table_name[:-2]}es"

        if table_name.endswith("y"):
            return f"{table_name[:-1]}ies"

        return f"{table_name}s"

    # sort_order=-10 — колонка идёт первой в DDL вне зависимости от порядка полей в классе-потомке.
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
        sort_order=-10,
    )

    # server_default — время задаёт PostgreSQL при INSERT (консистентно между воркерами).
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        sort_order=-9,
    )

    # В PostgreSQL нет ``ON UPDATE CURRENT_TIMESTAMP`` как в MySQL: при чистой записи через SQL
    # триггер/ручное обновление. Здесь ``onupdate`` обрабатывает **ORM** (session.flush/update).
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
        sort_order=-8,
    )
