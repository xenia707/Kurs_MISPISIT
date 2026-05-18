"""
Исключения домена/приложения.

Дальше их можно перехватывать в FastAPI ``exception_handler`` и превращать в
стабильные JSON-ответы (например ``NotFoundException`` → HTTP 404).
"""


class ApplicationException(Exception):
    """Базовая ошибка приложения (любые сценарии, не обязательно HTTP)."""


class NotFoundException(ApplicationException):
    """Сущность не найдена — обычно маппится на HTTP 404 в API-слое."""
