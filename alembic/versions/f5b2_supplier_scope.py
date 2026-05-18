"""Связи поставщика с категориями и городами; город склада.

Revision ID: f5b2_supplier_scope
Revises: f4a1_planned_shipment_at
Create Date: 2026-05-10

Примечание: идентификатор ревизии ≤ 32 символов (ограничение колонки ``alembic_version`` в БД).
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f5b2_supplier_scope"
down_revision: str | None = "f4a1_planned_shipment_at"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "supplier_categories",
        sa.Column("supplier_id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["category_id"], ["product_categories.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("supplier_id", "category_id"),
    )
    op.create_table(
        "supplier_cities",
        sa.Column("supplier_id", sa.Integer(), nullable=False),
        sa.Column("city", sa.String(length=120), nullable=False),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("supplier_id", "city"),
    )
    op.add_column(
        "warehouses",
        sa.Column("city", sa.String(length=120), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("warehouses", "city")
    op.drop_table("supplier_cities")
    op.drop_table("supplier_categories")
