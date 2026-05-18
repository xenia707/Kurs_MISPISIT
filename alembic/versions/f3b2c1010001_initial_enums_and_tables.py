"""
Начальная схема WMS.

Первичные ключи и внешние ключи — **целые** (SERIAL/BIGSERIAL-эквивалент через SERIAL).

Сначала создаются ENUM-типы, затем таблицы в топологическом порядке.
``Base`` в ORM добавляет ``created_at`` / ``updated_at`` каждой сущности — они отражены в DDL.

Триггеры из ТЗ выносятся отдельной ревизией через ``op.execute``.
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "f3b2c1010001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    for stmt in (
        """
        DO $$ BEGIN
            CREATE TYPE user_role AS ENUM ('admin', 'manager', 'viewer');
        EXCEPTION
            WHEN duplicate_object THEN NULL;
        END $$;
        """,
        """
        DO $$ BEGIN
            CREATE TYPE purchase_order_status AS ENUM ('draft', 'sent', 'received', 'cancelled');
        EXCEPTION
            WHEN duplicate_object THEN NULL;
        END $$;
        """,
        """
        DO $$ BEGIN
            CREATE TYPE shipment_status AS ENUM ('draft', 'confirmed', 'shipped', 'cancelled');
        EXCEPTION
            WHEN duplicate_object THEN NULL;
        END $$;
        """,
        """
CREATE TABLE product_categories (
    id SERIAL NOT NULL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
""",
        """
CREATE TABLE suppliers (
    id SERIAL NOT NULL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    contact_name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
""",
        """
CREATE TABLE users (
    id SERIAL NOT NULL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    hashed_password TEXT NOT NULL,
    role user_role NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
""",
        """
CREATE TABLE warehouses (
    id SERIAL NOT NULL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    address TEXT,
    capacity INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
""",
        """
CREATE TABLE products (
    id SERIAL NOT NULL PRIMARY KEY,
    sku VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    category_id INTEGER NOT NULL,
    unit VARCHAR(20) DEFAULT 'pcs' NOT NULL,
    min_stock INTEGER DEFAULT 0 NOT NULL,
    price NUMERIC(12, 2) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (category_id) REFERENCES product_categories (id) ON DELETE RESTRICT
);
""",
        """
CREATE TABLE purchase_orders (
    id SERIAL NOT NULL PRIMARY KEY,
    supplier_id INTEGER NOT NULL,
    warehouse_id INTEGER NOT NULL,
    created_by INTEGER,
    status purchase_order_status NOT NULL,
    received_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (supplier_id) REFERENCES suppliers (id) ON DELETE RESTRICT,
    FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
""",
        """
CREATE TABLE shipments (
    id SERIAL NOT NULL PRIMARY KEY,
    warehouse_id INTEGER NOT NULL,
    created_by INTEGER,
    recipient VARCHAR(200) NOT NULL,
    status shipment_status NOT NULL,
    shipped_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
""",
        """
CREATE TABLE purchase_items (
    id SERIAL NOT NULL PRIMARY KEY,
    purchase_order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    received_quantity INTEGER DEFAULT 0 NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_purchase_item_quantity_positive CHECK (quantity > 0),
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);
""",
        """
CREATE TABLE shipment_items (
    id SERIAL NOT NULL PRIMARY KEY,
    shipment_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_shipment_item_quantity_positive CHECK (quantity > 0),
    FOREIGN KEY (shipment_id) REFERENCES shipments (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);
""",
        """
CREATE TABLE stock (
    id SERIAL NOT NULL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    warehouse_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_stock_product_warehouse UNIQUE (product_id, warehouse_id),
    CONSTRAINT ck_stock_quantity_non_negative CHECK (quantity >= 0),
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT,
    FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT
);
""",
        """
CREATE TABLE stock_log (
    id SERIAL NOT NULL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    warehouse_id INTEGER NOT NULL,
    change INTEGER NOT NULL,
    quantity_before INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    operation VARCHAR(50) NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT,
    FOREIGN KEY (warehouse_id) REFERENCES warehouses (id) ON DELETE RESTRICT
);
""",
    ):
        op.execute(sa.text(stmt.strip()))


def downgrade() -> None:
    for table in (
        "stock_log",
        "stock",
        "shipment_items",
        "purchase_items",
        "shipments",
        "purchase_orders",
        "products",
        "users",
        "warehouses",
        "suppliers",
        "product_categories",
    ):
        op.drop_table(table)

    for enum_name in ("shipment_status", "purchase_order_status", "user_role"):
        op.execute(sa.text(f"DROP TYPE IF EXISTS {enum_name} CASCADE"))
