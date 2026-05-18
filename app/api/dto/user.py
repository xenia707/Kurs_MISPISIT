"""
Профиль пользователя в ответе API.

Роль возвращается строкой литерала enum (``admin`` | ``manager`` | ``viewer``) для простого JSON-клиента.
"""

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    role: str
    is_active: bool


class MePatchRequest(BaseModel):
    """Смена логина, почты и/или пароля текущего пользователя (нужен действующий пароль)."""

    current_password: str = Field(min_length=1, max_length=128)
    username: str | None = Field(default=None, max_length=50)
    email: EmailStr | None = None
    new_password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("username", mode="before")
    @classmethod
    def _username_trim(cls, v: object) -> object:
        if v is None or v == "":
            return None
        if isinstance(v, str):
            s = v.strip()
            return s or None
        return v

    @field_validator("username")
    @classmethod
    def _username_len(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if len(v) < 2:
            raise ValueError("username_short")
        return v
