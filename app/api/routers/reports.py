"""
Агрегированные представления склада только для UI/аналитики.

Все маршруты **read-only**; при отсутствии записей в ``stock_log`` список журнала будет пуст без ошибки.

``/low-stock`` дублирует смысл ``GET …/products/low-stock``, но живёт под отчётным префиксом —
клиенты могут выбрать удобный entrypoint.

Семантика «ручной ввод vs авторасчёт» описана в ``app.domain.wms_governance``: эти эндпоинты
возвращают **только вычисленные** представления; клиент не может подменить итог POST-ом в этот модуль.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import CurrentUser, get_report_service, rate_limit_dependencies, require_reader
from app.api.dto.reports import LowStockAlert, StockLogPageResponse, StockSummaryRow
from app.api.services.report_service import ReportService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/stock-summary", response_model=list[StockSummaryRow])
async def stock_summary(
    _: CurrentUser,
    svc: Annotated[ReportService, Depends(get_report_service)],
) -> list[StockSummaryRow]:
    return await svc.stock_summary()


@router.get("/stock-log", response_model=StockLogPageResponse)
async def stock_log(
    _: CurrentUser,
    svc: Annotated[ReportService, Depends(get_report_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
    warehouse_id: Annotated[int | None, Query()] = None,
    product_id: Annotated[int | None, Query()] = None,
) -> StockLogPageResponse:
    items, total = await svc.stock_log_page(
        skip=skip,
        limit=limit,
        warehouse_id=warehouse_id,
        product_id=product_id,
    )
    return StockLogPageResponse(skip=skip, limit=limit, total=total, items=items)


@router.get("/low-stock", response_model=list[LowStockAlert])
async def low_stock(
    _: CurrentUser,
    svc: Annotated[ReportService, Depends(get_report_service)],
) -> list[LowStockAlert]:
    return await svc.low_stock_alerts()
