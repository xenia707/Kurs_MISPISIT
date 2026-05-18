"""Профили пользователей: чтение по id и страница списка (доступ ограничен ролью в роутере)."""

from app.api.dto.user import MePatchRequest
from app.core.exceptions import NotFoundException
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from sqlalchemy.ext.asyncio import AsyncSession


class UserService:
    """Прослойка над ``UserRepository`` + обновление собственного профиля (логин, email, пароль)."""

    def __init__(self, *, session: AsyncSession, users: UserRepository) -> None:
        self._session = session
        self._users = users

    async def get_by_id(self, user_id: int) -> User:
        obj = await self._users.get_by_id(self._session, user_id, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def list_all(self, *, skip: int, limit: int) -> tuple[list[User], int]:
        return await self._users.get_paginated(
            self._session, skip=skip, limit=limit, order_by="id", order_desc=False
        )

    async def update_me(self, *, user: User, payload: MePatchRequest) -> User:
        """
        Проверяет ``current_password``, затем применяет непустые изменения.

        Коллизии ``username`` / ``email`` с другой учёткой — ``username_taken`` / ``email_taken``.
        """
        if not verify_password(payload.current_password, user.hashed_password):
            raise ValueError("wrong_password")

        new_username = payload.username
        new_email = str(payload.email) if payload.email is not None else None
        new_password = payload.new_password

        if new_username is not None and new_username == user.username:
            new_username = None
        if new_email is not None and new_email == user.email:
            new_email = None

        updates: dict[str, object] = {}
        if new_username is not None:
            other = await self._users.find_by_field(self._session, "username", new_username)
            if other is not None and other.id != user.id:
                raise ValueError("username_taken")
            updates["username"] = new_username
        if new_email is not None:
            other = await self._users.find_by_field(self._session, "email", new_email)
            if other is not None and other.id != user.id:
                raise ValueError("email_taken")
            updates["email"] = new_email
        if new_password is not None:
            updates["hashed_password"] = hash_password(new_password)

        if not updates:
            raise ValueError("no_profile_changes")

        for field, value in updates.items():
            setattr(user, field, value)
        await self._session.flush()
        await self._session.refresh(user)
        return user
