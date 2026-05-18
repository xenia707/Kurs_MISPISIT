"""Поля поставщика (JSON) вместо связующих таблиц; удаление supplier_categories / supplier_cities.

Revision ID: f6_supplier_json
Revises: f5b2_supplier_scope
Create Date: 2026-05-10

Ранее ORM для M2M наследовал Base (id, timestamps), а в БД — только составной PK,
из-за чего INSERT ожидал несуществующие колонки.
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "f6_supplier_json"
down_revision: str | None = "f5b2_supplier_scope"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "suppliers",
        sa.Column("service_cities", sa.JSON(), nullable=False, server_default=sa.text("'[]'::json")),
    )
    op.add_column(
        "suppliers",
        sa.Column(
            "supplied_category_ids",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'[]'::json"),
        ),
    )
    op.execute(
        sa.text("""
        UPDATE suppliers s
        SET supplied_category_ids = COALESCE(
            (SELECT json_agg(sc.category_id ORDER BY sc.category_id)
             FROM supplier_categories sc
             WHERE sc.supplier_id = s.id),
            '[]'::json
        );
        """)
    )
    op.execute(
        sa.text("""
        UPDATE suppliers s
        SET service_cities = COALESCE(
            (SELECT json_agg(sc.city ORDER BY sc.city)
             FROM supplier_cities sc
             WHERE sc.supplier_id = s.id),
            '[]'::json
        );
        """)
    )
    op.drop_table("supplier_cities")
    op.drop_table("supplier_categories")


def downgrade() -> None:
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
    op.drop_column("suppliers", "supplied_category_ids")
    op.drop_column("suppliers", "service_cities")
