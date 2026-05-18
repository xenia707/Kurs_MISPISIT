"""
Liveness-проверка: выполняется **лёгкий SQL** через инжект ``HealthService`` из Dishka REQUEST-scope.

``DishkaRoute`` разрешает ``FromDishka[HealthService]`` автоматически; ``AsyncSession`` внутри
сервиса та же паттерном DI, что и для других сценариев Dishka на приложении.

Путь после монтирования агрегатора роутера: ``GET /api/health``.
"""
from dishka.integrations.fastapi import DishkaRoute, FromDishka
from fastapi import APIRouter

from app.api.services.health_service import HealthService
from app.api.dto.health import HealthResponse

router = APIRouter(route_class=DishkaRoute)


@router.get("/health", response_model=HealthResponse)
async def health_check(health_service: FromDishka[HealthService]) -> HealthResponse:
    payload = await health_service.check()
    return HealthResponse.model_validate(payload)
