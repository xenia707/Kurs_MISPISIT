from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import ENUM as PGEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base
from app.models.enums import ShipmentStatus


class Shipment(Base):
    """Исходящая отгрузка (шапка); строки — ``shipment_items``."""

    warehouse_id: Mapped[int] = mapped_column(
        ForeignKey("warehouses.id", ondelete="RESTRICT"), index=True
    )
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    recipient: Mapped[str] = mapped_column(String(200))
    status: Mapped[ShipmentStatus] = mapped_column(
        PGEnum(ShipmentStatus, name="shipment_status", create_type=True),
        default=ShipmentStatus.draft,
    )
    shipped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    planned_shipment_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
        doc="Плановая дата/время отгрузки (задаётся при создании; до проведения можно править в черновике).",
    )
