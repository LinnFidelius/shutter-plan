"""Pure decision logic, independent of Home Assistant."""

from __future__ import annotations

from datetime import datetime, timedelta

from .const import DAYS


def default_data() -> dict:
    """Initial settings. Automation starts disabled on purpose."""
    return {
        "enabled": False,
        "persons": [],
        "morning": {d: ["06:00", "08:00"] for d in DAYS},
        "evening": {d: ["17:00", "22:00"] for d in DAYS},
        "covers": {},
        "done": {"morning": None, "evening": None},
    }


def window(data: dict, part: str, now: datetime) -> list[str] | None:
    """Time window [from, to] of today or None."""
    return data[part].get(DAYS[now.weekday()])


def nobody_home(states: list[str | None]) -> bool:
    """True only if every person is known to be away. No persons: always True."""
    return all(s not in (None, "home", "unknown", "unavailable") for s in states)


def due(data: dict, event: str, now: datetime, sun_up: bool) -> str | None:
    """Return 'morning', 'evening', 'midnight' or None.

    event is 'tick' (full minute), 'sunrise' or 'sunset'.
    """
    hhmm = now.strftime("%H:%M")
    today = now.date().isoformat()
    if event == "tick" and hhmm == "00:00":
        yesterday = now - timedelta(days=1)
        return "midnight" if window(data, "evening", yesterday) else None
    for part, sun_event, sun_ok in (
        ("morning", "sunrise", sun_up),
        ("evening", "sunset", not sun_up),
    ):
        win = window(data, part, now)
        if not win or data["done"].get(part) == today:
            continue
        start, end = win
        if event == "tick" and (hhmm == end or (hhmm == start and sun_ok)):
            return part
        if event == sun_event and start <= hhmm < end:
            return part
    return None


def plan(covers: dict, action: str) -> dict:
    """Which covers to move. action: 'morning', 'evening', 'midnight', 'up', 'down'.

    'up'/'down' are the manual all-buttons of the card.
    """
    result: dict = {"open": [], "close": [], "position": {}}
    for entity_id, cfg in covers.items():
        if action in ("up", "down") and cfg.get("skip_all"):
            continue
        mode = cfg.get("evening", "manual")
        if action in ("morning", "up"):
            if cfg.get("open"):
                result["open"].append(entity_id)
        elif action == "midnight":
            if mode == "midnight":
                result["close"].append(entity_id)
        elif mode == "close":
            result["close"].append(entity_id)
        elif mode == "position":
            result["position"][entity_id] = int(cfg.get("position", 20))
    return result
