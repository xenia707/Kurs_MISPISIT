from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base


class ProductCategory(Base):
    """Категория номенклатуры (таблица ``product_categories``)."""

    name: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
