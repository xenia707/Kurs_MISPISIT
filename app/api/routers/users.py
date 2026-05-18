"""
Профили пользователей.

- ``GET /me`` и ``PATCH /me`` доступны любой активной роли после JWT (своё тело профиля).
- Список и просмотр чужих id требует ``AdminUser``.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    AdminUser,
    CurrentUser,
    get_user_service,
    http_exc_from_value_error,
    rate_limit_dependencies,
)
from app.core.exceptions import NotFoundException
from app.api.dto.user import MePatchRequest, UserResponse
from app.api.services.user_service import UserService


router = APIRouter(dependencies=[*rate_limit_dependencies()])


@router.get("/me", response_model=UserResponse)
async def me(user: CurrentUser) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse)
async def patch_me(
    body: MePatchRequest,
    user: CurrentUser,
    service: Annotated[UserService, Depends(get_user_service)],
) -> UserResponse:
    try:
        updated = await service.update_me(user=user, payload=body)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return UserResponse.model_validate(updated)


@router.get("/", response_model=list[UserResponse])
async def list_users(
    _: AdminUser,
    service: Annotated[UserService, Depends(get_user_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[UserResponse]:
    items, _ = await service.list_all(skip=skip, limit=limit)
    return [UserResponse.model_validate(x) for x in items]


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    _: AdminUser,
    service: Annotated[UserService, Depends(get_user_service)],
) -> UserResponse:
    try:
        obj = await service.get_by_id(user_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserResponse.model_validate(obj)
