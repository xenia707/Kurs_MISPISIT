"""
Общие утилиты DTO не привязанные к доменным сущностям.

При едином стандарте постраничного ответа можно оборачивать списки в структуру с ``PaginatedMeta`` + ``items``.
"""

from pydantic import BaseModel, Field


class PaginatedMeta(BaseModel):
    """``skip/limit/total``: классический offset-паттерн; ``total`` — число строк без учёта пагинации."""

    skip: int = Field(ge=0)
    limit: int = Field(ge=1, le=500)
    total: int = Field(ge=0)
