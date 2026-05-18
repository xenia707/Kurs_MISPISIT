Сервисы прикладного слоя без импортов FastAPI: ``AsyncSession``, репозитории, ``app.api.dto``.

- **HealthService** может инжектироваться через Dishka (REQUEST scope).
- Остальные подключаются из роутеров через ``Depends(...)`` из ``app.api.deps``.
