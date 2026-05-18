from datetime import datetime

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import ENUM as PGEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base
from app.models.enums import PurchaseOrderStatus


class PurchaseOrder(Base):
    """Заказ поставщику (шапка). Позиции — ``purchase_items``."""

    supplier_id: Mapped[int] = mapped_column(
        ForeignKey("suppliers.id", ondelete="RESTRICT"), index=True
    )
    warehouse_id: Mapped[int] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"), index=True
    )
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[PurchaseOrderStatus] = mapped_column(
        PGEnum(PurchaseOrderStatus, name="purchase_order_status", create_type=True),
        default=PurchaseOrderStatus.draft,
    )
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
