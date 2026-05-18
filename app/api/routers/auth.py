"""
Публичные эндпоинты аутентификации (**без** ``require_reader`` — JWT здесь не требуется).

- ``POST .../register`` — создаёт пользователя через ``AuthService.register`` (роль по умолчанию из
  ``WMS_REGISTER_DEFAULT_ROLE``, обычно ``viewer``), затем сразу логинит тем же паролем и возвращает
  ``TokenResponse``, чтобы клиент мог не делать второй запрос вручную.
- ``POST .../login`` — тело через ``OAuth2PasswordRequestForm``: поля ``username`` и ``password``
  совместимы со схемой «Authorize» в Swagger UI и с типичными OAuth2-примерами.

Ошибки домена (email занят и т.д.) приводятся к HTTP через ``http_exc_from_value_error``.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import get_auth_service, http_exc_from_value_error, rate_limit_dependencies
from app.api.dto.auth import RegisterRequest, TokenResponse
from app.api.services.auth_service import AuthService


router = APIRouter(dependencies=rate_limit_dependencies())


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=TokenResponse)
async def register(
    body: RegisterRequest,
    auth: Annotated[AuthService, Depends(get_auth_service)],
) -> TokenResponse:
    try:
        user = await auth.register(body)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    token = await auth.login_by_username(username=user.username, password=body.password)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    auth: Annotated[AuthService, Depends(get_auth_service)],
) -> TokenResponse:
    try:
        token = await auth.login_by_username(username=form.username, password=form.password)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return TokenResponse(access_token=token)
