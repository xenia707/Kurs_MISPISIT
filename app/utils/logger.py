"""
Простая фабрика логгеров стандартного модуля ``logging``.

Имя логгера обычно передают как ``__name__`` модуля — в логах видно, **какой файл**
сгенерировал сообщение (репозиторий, сервис, роутер).
"""
import logging
from typing import Literal


LEVELS: dict[str, int] = {
    "critical": logging.CRITICAL,
    "error": logging.ERROR,
    "warning": logging.WARNING,
    "info": logging.INFO,
    "debug": logging.DEBUG,
}


def get_logger(
    name: str,
    level: Literal["critical", "error", "warning", "info", "debug"] = "info",
) -> logging.Logger:
    """Возвращает логгер с одним ``StreamHandler`` (консоль), если ещё не настроен."""
    lg = logging.getLogger(name)
    if not lg.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s"))
        lg.addHandler(handler)
    lg.setLevel(LEVELS.get(level, logging.INFO))
    return lg
