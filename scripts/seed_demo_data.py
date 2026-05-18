"""
Демо-наполнение БД: категории, склады (разные города), поставщики, товары, остатки.

Идемпотентность:
  * категории и товары — по уникальным имени/SKU (обновление описаний/полей при повторном запуске);
  * склады и поставщики — по уникальному имени в этом скрипте (повтор не дублирует);
  * остатки — пара (товар, склад): выставляется целевое количество.

Запуск из корня репозитория (локально):

  poetry run python scripts/seed_demo_data.py

В Docker (backend уже поднят, ``PYTHONPATH=/app`` в образе):

  docker compose exec backend python scripts/seed_demo_data.py

Переменная ``DATABASE_URL`` — как у приложения (``postgresql+asyncpg://...``).
"""
from __future__ import annotations

import asyncio
import sys
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.models.product import Product
from app.models.product_category import ProductCategory
from app.models.stock import Stock
from app.models.supplier import Supplier
from app.models.warehouse import Warehouse

# --- Категории ---
CATEGORIES: list[tuple[str, str]] = [
    (
        "Расходники",
        "Канцелярия, хозтовары и мелкие расходные материалы для офиса и склада "
        "(маркеры, бумага, скотч, расходники для упаковки).",
    ),
    (
        "Электроника и компьютеры",
        "Периферия, кабели, простые устройства ввода — для рабочих мест и тестовых стендов.",
    ),
    (
        "Упаковка",
        "Картон, плёнка, этикетки и всё, что нужно для комплектации и отгрузки заказов.",
    ),
    (
        "Спецодежда и СИЗ",
        "Средства индивидуальной защиты и сигнальная одежда для сотрудников склада.",
    ),
    (
        "Инструмент",
        "Ручной и измерительный инструмент для обслуживания стеллажей и техники.",
    ),
]

# --- Склады: название, адрес, вместимость (условные «паллетоместа» / единицы учёта) ---
WAREHOUSES: list[tuple[str, str, int]] = [
    ("Пермский склад", "614000, г. Пермь, ул. Попова, д. 19", 2200),
    ("Екатеринбург — Уралмаш", "620100, г. Екатеринбург, ул. Красных Борцов, д. 77", 3500),
    ("Москва — Южные ворота", "115088, г. Москва, 2-й Южнопортовый проезд, д. 12, стр. 1", 12000),
    ("Санкт-Петербург — Шушары", "196626, г. Санкт-Петербург, ул. Поселковая, д. 61", 9000),
    ("Новосибирск — Западный", "630088, г. Новосибирск, ул. Титова, д. 254", 4800),
    ("Казань — Логопарк", "420083, г. Казань, ул. Техническая, д. 5А", 4100),
    ("Краснодар — Тихорецкая", "350038, г. Краснодар, ул. Тихорецкая, д. 52/1", 5600),
    ("Нижний Новгород — Кстово", "607650, Нижегородская обл., рп. Кстово, ул. Зелёная, д. 8", 3200),
    ("Воронеж — Северный", "394088, г. Воронеж, ул. Димитрова, д. 110", 2800),
    ("Иркутск — Трактовая", "664003, г. Иркутск, ул. Трактовая, д. 2/2", 2100),
    ("Тюмень — Восточные ворота", "625023, г. Тюмень, Ямская ул., д. 101", 3600),
]

# --- Поставщики: имя, контакт, email, телефон, адрес ---
SUPPLIERS: list[tuple[str, str | None, str | None, str | None, str | None]] = [
    (
        "ООО «ПромСнаб Урал»",
        "Сидоров Пётр",
        "zakaz@promsnab-ural.example",
        "+7 (342) 200-11-22",
        "614000, г. Пермь, ул. Ленина, д. 50, оф. 301",
    ),
    (
        "ИП Козлов А.В.",
        "Козлов Алексей",
        "kozlov.tools@example",
        "+7 (912) 555-01-90",
        "620075, г. Екатеринбург, ул. Малышева, д. 15, кв. 12",
    ),
    (
        "ЗАО «Техноимпорт»",
        "Отдел продаж",
        "sales@technoimport.example",
        "+7 (495) 000-77-88",
        "115230, г. Москва, Нагатинская наб., д. 10",
    ),
    (
        "ООО «Упаковка Плюс»",
        "Менеджер Ирина",
        "info@upakovkaplus.example",
        "+7 (812) 333-44-55",
        "192007, г. Санкт-Петербург, ул. Садовая, д. 120, лит. А",
    ),
    (
        "ООО «ЛентаСклад»",
        "Логистика",
        "logistics@lentasklad.example",
        "+7 (383) 111-22-33",
        "630099, г. Новосибирск, ул. Складская, д. 7",
    ),
]

# --- Товары: SKU, название, категория (имя), ед., min_stock, price ---
PRODUCTS: list[tuple[str, str, str, str, int, str]] = [
    ("RSH-001", "Маркер перманентный чёрный 1–3 мм", "Расходники", "pcs", 120, "45.00"),
    ("RSH-002", "Бумага офисная А4, 500 л., 80 г/м²", "Расходники", "pcs", 40, "320.00"),
    ("RSH-003", "Скотч упаковочный 48 мм × 66 м", "Расходники", "pcs", 60, "189.90"),
    ("RSH-004", "Стяжки нейлоновые 200 × 3,6 мм (100 шт.)", "Расходники", "pcs", 30, "95.00"),
    ("EL-001", "Кабель USB Type-C — USB-A, 1 м", "Электроника и компьютеры", "pcs", 50, "290.00"),
    ("EL-002", "Мышь оптическая USB", "Электроника и компьютеры", "pcs", 25, "599.00"),
    ("EL-003", "Клавиатура мембранная USB, RU", "Электроника и компьютеры", "pcs", 15, "1290.00"),
    ("EL-004", "Сетевой фильтр 5 розеток, 3 м", "Электроника и компьютеры", "pcs", 20, "890.00"),
    ("PK-001", "Короб картонный 400×300×200 мм", "Упаковка", "pcs", 80, "55.00"),
    ("PK-002", "Стрейч-плёнка 500 мм, 17 мкм, 2,2 кг", "Упаковка", "pcs", 35, "780.00"),
    ("PK-003", "Этикетки термо 58×40 мм, рулон 700 шт.", "Упаковка", "pcs", 25, "420.00"),
    ("PPE-001", "Перчатки латексные, размер L (пара)", "Спецодежда и СИЗ", "pcs", 200, "12.50"),
    ("PPE-002", "Жилет сигнальный оранжевый класс 2", "Спецодежда и СИЗ", "pcs", 40, "450.00"),
    ("TL-001", "Рулетка измерительная 5 м", "Инструмент", "pcs", 10, "350.00"),
    ("TL-002", "Набор отвёрток 6 предметов", "Инструмент", "pcs", 12, "520.00"),
    ("TL-003", "Уровень пузырьковый 600 мм", "Инструмент", "pcs", 8, "680.00"),
]

# --- Остатки: SKU -> [(склад по имени, количество), ...] ---
STOCK_PLAN: dict[str, list[tuple[str, int]]] = {
    "RSH-001": [("Пермский склад", 400), ("Москва — Южные ворота", 600), ("Казань — Логопарк", 250)],
    "RSH-002": [("Москва — Южные ворота", 200), ("Санкт-Петербург — Шушары", 150)],
    "RSH-003": [("Пермский склад", 180), ("Екатеринбург — Уралмаш", 220), ("Новосибирск — Западный", 140)],
    "RSH-004": [("Краснодар — Тихорецкая", 90), ("Воронеж — Северный", 70)],
    "EL-001": [("Москва — Южные ворота", 300), ("Санкт-Петербург — Шушары", 200), ("Тюмень — Восточные ворота", 120)],
    "EL-002": [("Екатеринбург — Уралмаш", 80), ("Новосибирск — Западный", 60)],
    "EL-003": [("Москва — Южные ворота", 45)],
    "EL-004": [("Нижний Новгород — Кстово", 55), ("Иркутск — Трактовая", 40)],
    "PK-001": [("Москва — Южные ворота", 500), ("Краснодар — Тихорецкая", 350), ("Пермский склад", 200)],
    "PK-002": [("Санкт-Петербург — Шушары", 120), ("Казань — Логопарк", 90)],
    "PK-003": [("Москва — Южные ворота", 60)],
    "PPE-001": [("Пермский склад", 800), ("Екатеринбург — Уралмаш", 600), ("Воронеж — Северный", 400)],
    "PPE-002": [("Тюмень — Восточные ворота", 55), ("Иркутск — Трактовая", 30)],
    "TL-001": [("Пермский склад", 25), ("Новосибирск — Западный", 20)],
    "TL-002": [("Екатеринбург — Уралмаш", 18), ("Нижний Новгород — Кстово", 15)],
    "TL-003": [("Москва — Южные ворота", 22)],
}


async def _get_category_by_name(session: AsyncSession, name: str) -> ProductCategory | None:
    r = await session.execute(select(ProductCategory).where(ProductCategory.name == name))
    return r.scalar_one_or_none()


async def _upsert_category(session: AsyncSession, name: str, description: str) -> ProductCategory:
    row = await _get_category_by_name(session, name)
    if row is None:
        row = ProductCategory(name=name, description=description)
        session.add(row)
        await session.flush()
        return row
    row.description = description
    await session.flush()
    return row


async def _get_warehouse_by_name(session: AsyncSession, name: str) -> Warehouse | None:
    r = await session.execute(select(Warehouse).where(Warehouse.name == name))
    return r.scalar_one_or_none()


async def _ensure_warehouse(session: AsyncSession, name: str, address: str, capacity: int) -> Warehouse:
    row = await _get_warehouse_by_name(session, name)
    if row is None:
        row = Warehouse(name=name, address=address, capacity=capacity)
        session.add(row)
        await session.flush()
        return row
    row.address = address
    row.capacity = capacity
    await session.flush()
    return row


async def _get_supplier_by_name(session: AsyncSession, name: str) -> Supplier | None:
    r = await session.execute(select(Supplier).where(Supplier.name == name))
    return r.scalar_one_or_none()


async def _ensure_supplier(
    session: AsyncSession,
    name: str,
    contact: str | None,
    email: str | None,
    phone: str | None,
    address: str | None,
) -> Supplier:
    row = await _get_supplier_by_name(session, name)
    if row is None:
        row = Supplier(
            name=name,
            contact_name=contact,
            email=email,
            phone=phone,
            address=address,
            is_active=True,
        )
        session.add(row)
        await session.flush()
        return row
    row.contact_name = contact
    row.email = email
    row.phone = phone
    row.address = address
    row.is_active = True
    await session.flush()
    return row


async def _get_product_by_sku(session: AsyncSession, sku: str) -> Product | None:
    r = await session.execute(select(Product).where(Product.sku == sku))
    return r.scalar_one_or_none()


async def _upsert_product(
    session: AsyncSession,
    *,
    sku: str,
    name: str,
    category_id: int,
    unit: str,
    min_stock: int,
    price: Decimal,
) -> Product:
    row = await _get_product_by_sku(session, sku)
    if row is None:
        row = Product(
            sku=sku,
            name=name,
            category_id=category_id,
            unit=unit,
            min_stock=min_stock,
            price=price,
            is_active=True,
        )
        session.add(row)
        await session.flush()
        return row
    row.name = name
    row.category_id = category_id
    row.unit = unit
    row.min_stock = min_stock
    row.price = price
    row.is_active = True
    await session.flush()
    return row


async def _set_stock(session: AsyncSession, product_id: int, warehouse_id: int, quantity: int) -> None:
    r = await session.execute(
        select(Stock).where(Stock.product_id == product_id, Stock.warehouse_id == warehouse_id)
    )
    row = r.scalar_one_or_none()
    if row is None:
        session.add(Stock(product_id=product_id, warehouse_id=warehouse_id, quantity=quantity))
    else:
        row.quantity = quantity
    await session.flush()


async def main() -> None:
    settings = get_settings()
    engine = create_async_engine(settings.database_url, echo=False, pool_pre_ping=True)
    factory = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)

    async with factory() as session:
        cat_map: dict[str, int] = {}
        for name, desc in CATEGORIES:
            c = await _upsert_category(session, name, desc)
            cat_map[name] = c.id

        wh_map: dict[str, int] = {}
        for name, addr, cap in WAREHOUSES:
            w = await _ensure_warehouse(session, name, addr, cap)
            wh_map[name] = w.id

        for s in SUPPLIERS:
            await _ensure_supplier(session, s[0], s[1], s[2], s[3], s[4])

        for sku, title, cat_name, unit, min_stock, price_s in PRODUCTS:
            cid = cat_map[cat_name]
            await _upsert_product(
                session,
                sku=sku,
                name=title,
                category_id=cid,
                unit=unit,
                min_stock=min_stock,
                price=Decimal(price_s),
            )

        for sku, pairs in STOCK_PLAN.items():
            prod = await _get_product_by_sku(session, sku)
            if prod is None:
                continue
            for wh_name, qty in pairs:
                wid = wh_map.get(wh_name)
                if wid is None:
                    continue
                await _set_stock(session, prod.id, wid, qty)

        await session.commit()

    await engine.dispose()
    print("seed_demo_data: готово (категории, склады, поставщики, товары, остатки).")


if __name__ == "__main__":
    asyncio.run(main())
