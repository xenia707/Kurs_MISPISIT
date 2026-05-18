"""Нормализация названий городов для сравнения и хранения (без лишних пробелов)."""


def norm_city_label(value: str) -> str:
    """Текст для отображения и API: один пробел между словами, trim."""
    return " ".join(value.split()).strip()


def norm_city_key(value: str) -> str:
    """Ключ для сопоставления без учёта регистра."""
    return norm_city_label(value).casefold()
