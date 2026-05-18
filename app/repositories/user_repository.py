"""Репозиторий доменной сущности ``User`` — все SQL-операции к таблице ``users``."""
from app.models.user import User
from app.repositories.base_repository import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self) -> None:
        super().__init__(User)
