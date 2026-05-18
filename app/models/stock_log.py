from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base


class StockLog(Base):
    """
    Журнал изменений количества (аудит).

    Записи добавляет :class:`~app.api.services.stock_service.StockService` при приёмке и отгрузке.
    Имя таблицы в БД — ``stock_log`` (зафиксировано явным ``__tablename__``).
    """

    __tablename__ = "stock_log"

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    warehouse_id: Mapped[int] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    change: Mapped[int] = mapped_column(Integer)
    quantity_before: Mapped[int] = mapped_column(Integer)
    quantity_after: Mapped[int] = mapped_column(Integer)
    operation: Mapped[str] = mapped_column(String(50))
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )
