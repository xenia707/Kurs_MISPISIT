"""Плановая дата отгрузки на шапке документа.

Revision ID: f4a1_planned_shipment_at
Revises: f3b2c1010001
Create Date: 2026-05-10

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f4a1_planned_shipment_at"
down_revision: str | None = "f3b2c1010001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "shipments",
        sa.Column(
            "planned_shipment_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("shipments", "planned_shipment_at")
