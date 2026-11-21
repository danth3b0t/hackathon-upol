from datetime import date, datetime
from zoneinfo import ZoneInfo

from .settings import get_settings

PRAGUE = ZoneInfo("Europe/Prague")


def today() -> date:
    return get_settings().demo_today or datetime.now(PRAGUE).date()


def now() -> datetime:
    """Current Prague time; on the demo clock's date when DEMO_TODAY is set."""
    current = datetime.now(PRAGUE)
    demo = get_settings().demo_today
    return current.replace(year=demo.year, month=demo.month, day=demo.day) if demo else current
